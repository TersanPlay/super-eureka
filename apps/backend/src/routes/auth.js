const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/connection');
const { auth, createAccessToken } = require('../middleware/auth');
const { REGISTRATION_ROLES, USER_ROLES } = require('@pj-02/contracts');
const recovery = require('../services/offlineRecovery');
const { inspectEmail, requireValidEmail, normalizeEmail, isValidEmailFormat } = require('../services/emailValidation');

const router = express.Router();

router.post('/validate-email', async (req, res) => {
  try {
    const result = await inspectEmail(db, req.body?.email, {
      checkDuplicate: req.body?.checkDuplicate !== false,
      allowProfessorLink: req.body?.allowProfessorLink === true,
      excludeUserId: req.body?.excludeUserId ? Number(req.body.excludeUserId) : null,
      excludeTeacherId: req.body?.excludeTeacherId ? Number(req.body.excludeTeacherId) : null,
    });
    return res.set('Cache-Control', 'no-store').json(result);
  } catch (error) {
    console.error('Falha ao validar email:', error.message);
    return res.status(503).json({ error: 'Não foi possível verificar o email agora.' });
  }
});

router.post('/login', (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Email e senha são obrigatórios' });
    }

    const normalizedEmail = normalizeEmail(email);
    if (!isValidEmailFormat(normalizedEmail)) return res.status(400).json({ error: 'Informe um endereço de email válido.' });

    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(normalizedEmail);
    if (!user || !user.active || user.deleted_at || user.role === USER_ROLES.ARCHIVED) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const valid = bcrypt.compareSync(password, user.password);
    if (!valid) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    db.prepare('UPDATE users SET last_login_at = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    const token = createAccessToken(user);

    const { password: _, ...userWithoutPassword } = user;
    res.json({ token, user: userWithoutPassword });
  } catch (err) {
    console.error('Falha no login:', err.message);
    res.status(500).json({ error: 'Não foi possível concluir o login' });
  }
});

// Registro de novo usuário
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role } = req.body || {};

    if (typeof name !== 'string' || !name.trim() || typeof email !== 'string' || !email.trim() || typeof password !== 'string' || !password) {
      return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });
    }

    if (password.length < 12) {
      return res.status(400).json({ error: 'A senha deve ter pelo menos 12 caracteres' });
    }
    if (password.length > 128) return res.status(400).json({ error: 'A senha excede o tamanho permitido' });
    const emailValidation = await requireValidEmail(db, email);
    const normalizedEmail = emailValidation.email;

    const userRole = REGISTRATION_ROLES.includes(role) ? role : USER_ROLES.ALUNO;

    // Verificar se email já existe
    const hashedPassword = bcrypt.hashSync(password, 10);

    const result = db.prepare(
      'INSERT INTO users (name, email, password, role, active) VALUES (?, ?, ?, ?, 1)'
    ).run(name.trim(), normalizedEmail, hashedPassword, userRole);

    const newUser = db.prepare('SELECT id, name, email, role, active, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({ message: 'Conta criada com sucesso', user: newUser });
  } catch (err) {
    if (err.emailValidation) return res.status(err.status).json({ error: err.message, emailValidation: err.emailValidation });
    if (err.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Este email já está cadastrado' });
    console.error('Falha no cadastro:', err.message);
    res.status(500).json({ error: 'Não foi possível criar a conta' });
  }
});

router.post('/forgot-password', (req, res) => {
  try {
    const { name, email: submittedEmail, code } = req.body || {};
    const email = normalizeEmail(submittedEmail);
    if (typeof name !== 'string' || !name.trim() || name.length > 200 || !isValidEmailFormat(email) || typeof code !== 'string' || !/^\d{8,12}$/.test(code)) {
      return res.status(400).json({ error: recovery.invalidMessage });
    }
    if (!recovery.config.enabled) return res.status(503).json({ error: 'Recuperação indisponível no momento' });
    const result = recovery.verifyRecovery({ name, email, code, ip: req.ip });
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.set('Cache-Control', 'no-store');
    return res.json({ resetToken: result.resetToken, expiresInSeconds: recovery.config.sessionMinutes * 60 });
  } catch (error) {
    console.error('Falha na recuperação offline:', error.message);
    return res.status(503).json({ error: 'Recuperação indisponível no momento' });
  }
});

router.get('/recovery/today', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ date: recovery.dayNow(), timezone: recovery.zone, enabled: recovery.config.enabled, codeLength: recovery.config.codeLength, validityDays: recovery.config.codeValidityDays });
});

router.get('/recovery/config', (req, res) => {
  res.set('Cache-Control', 'no-store').json({ enabled: recovery.config.enabled, codeLength: recovery.config.codeLength, validityDays: recovery.config.codeValidityDays, timezone: recovery.zone });
});

router.post('/reset-password', (req, res) => {
  try {
    const { resetToken, newPassword, confirmPassword } = req.body || {};
    if (typeof resetToken !== 'string' || resetToken.length > 200 || typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128 || newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Dados de redefinição inválidos' });
    }
    if (!recovery.resetPassword(resetToken, newPassword)) return res.status(400).json({ error: 'Sessão de redefinição inválida ou expirada' });
    return res.json({ message: 'Senha alterada. Entre novamente com a nova senha.' });
  } catch (error) {
    console.error('Falha ao redefinir senha:', error.message);
    return res.status(500).json({ error: 'Não foi possível redefinir a senha' });
  }
});

router.post('/change-password', auth, (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};
    if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128
      || typeof newPassword !== 'string' || newPassword.length < 12 || newPassword.length > 128
      || newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Confira os campos. A nova senha deve ter de 12 a 128 caracteres e as confirmações devem ser iguais.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user || !bcrypt.compareSync(currentPassword, user.password)) {
      return res.status(403).json({ error: 'A senha atual está incorreta.' });
    }
    if (bcrypt.compareSync(newPassword, user.password)) {
      return res.status(400).json({ error: 'Escolha uma senha diferente da atual.' });
    }

    db.prepare('UPDATE users SET password = ?, must_change_password = 0, session_version = session_version + 1 WHERE id = ?')
      .run(bcrypt.hashSync(newPassword, 12), user.id);
    const updated = db.prepare('SELECT id, name, email, role, avatar, active, session_version, must_change_password, created_at FROM users WHERE id = ?').get(user.id);

    res.set('Cache-Control', 'no-store');
    return res.json({
      message: 'Senha alterada. As outras sessões foram encerradas.',
      token: createAccessToken(updated),
      user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, avatar: updated.avatar, active: updated.active, must_change_password: updated.must_change_password, created_at: updated.created_at },
    });
  } catch (error) {
    console.error('Falha ao alterar senha autenticada:', error.message);
    return res.status(500).json({ error: 'Não foi possível alterar a senha.' });
  }
});

router.get('/recovery/status', auth, (req, res) => {
  try { return res.json(recovery.status(req.user)); }
  catch (error) { return res.status(503).json({ error: 'Recuperação indisponível no momento' }); }
});

router.get('/recovery/history', auth, (req, res) => {
  try { return res.json(recovery.history(req.user.id)); }
  catch (error) { return res.status(503).json({ error: 'Não foi possível carregar o histórico de recuperação' }); }
});

function confirmCurrentPassword(req, res, next) {
  const currentPassword = req.body?.currentPassword;
  if (typeof currentPassword !== 'string' || !currentPassword || currentPassword.length > 128) return res.status(400).json({ error: 'Informe a senha atual' });
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!bcrypt.compareSync(currentPassword, user.password)) {
    recovery.audit(user.id, 'reauth_rejected');
    return res.status(403).json({ error: 'Senha atual incorreta' });
  }
  req.recoveryUser = user;
  return next();
}

router.post('/recovery/document', auth, confirmCurrentPassword, (req, res) => {
  const password = req.body?.documentPassword;
  if (recovery.config.pdfEncryption && (typeof password !== 'string' || password.length < 12 || password.length > 128)) return res.status(400).json({ error: 'A senha do documento deve ter entre 12 e 128 caracteres' });
  const cycle = req.body?.cycle || 'current';
  if (!['current', 'next'].includes(cycle)) return res.status(400).json({ error: 'Ciclo inválido' });
  try { return recovery.renderDocument(req.recoveryUser, password, res, cycle); }
  catch (error) { console.error('Falha ao gerar documento de recuperação:', error.message); return res.status(503).json({ error: 'Não foi possível gerar o documento' }); }
});

router.post('/recovery/rotate', auth, confirmCurrentPassword, (req, res) => {
  try {
    const cycle = recovery.renewCycleNow(req.recoveryUser);
    return res.json({ message: 'Ciclo renovado. Baixe o novo documento.', startsOn: cycle.starts_on, endsBefore: cycle.ends_before });
  } catch (error) { console.error('Falha ao renovar códigos de recuperação:', error.message); return res.status(503).json({ error: 'Não foi possível renovar os códigos' }); }
});

router.post('/recovery/revoke', auth, confirmCurrentPassword, (req, res) => {
  try {
    const cycle = recovery.revokeCycleForIncident(req.recoveryUser);
    return res.json({ message: 'Códigos anteriores revogados por segurança. Baixe o novo documento.', startsOn: cycle.starts_on, endsBefore: cycle.ends_before });
  } catch (error) { console.error('Falha ao revogar códigos de recuperação:', error.message); return res.status(503).json({ error: 'Não foi possível revogar os códigos' }); }
});

router.get('/me', auth, (req, res) => {
  try {
    const user = db.prepare('SELECT id, name, email, role, avatar, active, must_change_password, created_at FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'Usuário não encontrado' });
    }
    res.json(user);
  } catch (err) {
    console.error('Falha ao consultar usuário autenticado:', err.message);
    res.status(500).json({ error: 'Não foi possível consultar a conta' });
  }
});

module.exports = router;

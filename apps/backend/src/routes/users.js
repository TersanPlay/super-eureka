const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../database/connection');
const { auth, createAccessToken } = require('../middleware/auth');
const { MANAGEMENT_ROLES, USER_ROLES, ROLE_VALUES } = require('@pj-02/contracts');
const { checkPermission } = require('../middleware/permissions');
const { revokeCycles, rotateCycle } = require('../services/offlineRecovery');
const { requireValidEmail, normalizeEmail } = require('../services/emailValidation');

const router = express.Router();

router.use(auth);

router.get('/me', (req, res) => {
  try {
    const user = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    return res.json(user);
  } catch (error) {
    return res.status(500).json({ error: 'Não foi possível carregar seu perfil.' });
  }
});

router.put('/me', (req, res) => {
  try {
    const body = req.body || {};
    if (Object.keys(body).some((key) => !['name', 'currentPassword'].includes(key))) {
      return res.status(400).json({ error: 'O perfil aceita apenas a alteração do nome nesta etapa.' });
    }

    const name = typeof body.name === 'string' ? body.name.trim() : '';
    if (name.length < 2 || name.length > 120) {
      return res.status(400).json({ error: 'O nome deve ter entre 2 e 120 caracteres.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });

    if (name === user.name) {
      const current = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users WHERE id = ?').get(user.id);
      return res.json({ user: current, token: null, recoveryCodesRotated: false });
    }

    if (typeof body.currentPassword !== 'string' || !body.currentPassword || body.currentPassword.length > 128
      || !bcrypt.compareSync(body.currentPassword, user.password)) {
      return res.status(403).json({ error: 'Confirme sua senha atual para alterar o nome.' });
    }

    db.transaction(() => {
      db.prepare('UPDATE users SET name = ?, session_version = session_version + 1 WHERE id = ?').run(name, user.id);
      rotateCycle({ ...user, name, active: user.active });
    })();

    const updated = db.prepare('SELECT id, name, email, role, avatar, active, session_version, created_at FROM users WHERE id = ?').get(user.id);
    res.set('Cache-Control', 'no-store');
    return res.json({
      user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, avatar: updated.avatar, active: updated.active, created_at: updated.created_at },
      token: createAccessToken(updated),
      recoveryCodesRotated: true,
    });
  } catch (error) {
    console.error('Falha ao atualizar o próprio perfil:', error.message);
    return res.status(500).json({ error: 'Não foi possível atualizar seu perfil.' });
  }
});

router.put('/me/credentials', async (req, res) => {
  try {
    const body = req.body || {};
    if (Object.keys(body).some((key) => !['email', 'currentPassword', 'confirmed'].includes(key)) || body.confirmed !== true) {
      return res.status(400).json({ error: 'Confirme a alteração e envie apenas email e senha atual.' });
    }
    const email = normalizeEmail(body.email);
    if (typeof body.currentPassword !== 'string' || !body.currentPassword || body.currentPassword.length > 128) {
      return res.status(400).json({ error: 'Informe sua senha atual para alterar o email.' });
    }

    const user = db.prepare('SELECT * FROM users WHERE id = ? AND active = 1').get(req.user.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    if (!bcrypt.compareSync(body.currentPassword, user.password)) {
      return res.status(403).json({ error: 'A senha atual está incorreta.' });
    }
    if (email === user.email.toLowerCase()) return res.status(400).json({ error: 'O novo email é igual ao email atual.' });
    const teacher = user.role === USER_ROLES.PROFESSOR ? db.prepare('SELECT id FROM teachers WHERE user_id = ?').get(user.id) : null;
    await requireValidEmail(db, email, { excludeUserId: user.id, excludeTeacherId: teacher?.id || null });

    db.transaction(() => {
      db.prepare('UPDATE users SET email = ?, session_version = session_version + 1 WHERE id = ?').run(email, user.id);
      if (user.role === USER_ROLES.PROFESSOR) {
        const teacher = db.prepare('SELECT id FROM teachers WHERE user_id = ?').get(user.id);
        if (teacher) {
          db.prepare('UPDATE teachers SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?').run(email, user.id);
          db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
            .run(teacher.id, user.id, 'access_email_updated_by_owner', JSON.stringify({ email }));
        }
      }
      rotateCycle({ ...user, email, active: user.active });
    })();

    const updated = db.prepare('SELECT id, name, email, role, avatar, active, session_version, must_change_password, created_at FROM users WHERE id = ?').get(user.id);
    res.set('Cache-Control', 'no-store');
    return res.json({
      message: 'Email de acesso atualizado. As outras sessões foram encerradas.',
      token: createAccessToken(updated),
      user: { id: updated.id, name: updated.name, email: updated.email, role: updated.role, avatar: updated.avatar, active: updated.active, must_change_password: updated.must_change_password, created_at: updated.created_at },
    });
  } catch (error) {
    if (error.emailValidation) return res.status(error.status).json({ error: error.message, emailValidation: error.emailValidation });
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Este email já está em uso.' });
    console.error('Falha ao atualizar email da própria conta:', error.message);
    return res.status(500).json({ error: 'Não foi possível atualizar o email de acesso.' });
  }
});

const manageUsers = checkPermission('manage_users');
const activeRoles = ROLE_VALUES;

router.get('/options', manageUsers, (req, res) => {
  const teachers = db.prepare(`SELECT t.id,t.name,t.email,u.id AS account_id,u.role AS account_role
    FROM teachers t LEFT JOIN users u ON lower(u.email)=lower(t.email) AND u.deleted_at IS NULL
    WHERE t.user_id IS NULL ORDER BY t.name`).all();
  const roles = req.user.role === USER_ROLES.COORDENACAO ? activeRoles.filter((role) => role !== USER_ROLES.ADMIN) : activeRoles;
  return res.json({ roles, teachers });
});

router.get('/', manageUsers, (req, res) => {
  try {
    const search = String(req.query.search || '').trim().slice(0, 120);
    const role = String(req.query.role || '');
    const status = String(req.query.status || 'active');
    const clauses = [];
    const values = [];
    if (search) { clauses.push('(name LIKE ? OR email LIKE ?)'); values.push(`%${search}%`, `%${search}%`); }
    if (role && activeRoles.includes(role)) { clauses.push('role = ?'); values.push(role); }
    if (status === 'active') clauses.push('active = 1 AND deleted_at IS NULL');
    else if (status === 'inactive') { clauses.push('active = 0 AND deleted_at IS NULL AND role <> ?'); values.push(USER_ROLES.ARCHIVED); }
    else if (status === 'deleted') clauses.push('deleted_at IS NOT NULL');
    else { clauses.push('role <> ?'); values.push(USER_ROLES.ARCHIVED); }
    const users = db.prepare(`SELECT id, name, email, role, avatar, active, created_at, last_login_at, deleted_at
      FROM users WHERE ${clauses.join(' AND ')} ORDER BY name COLLATE NOCASE`).all(...values);
    res.json(users);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    if (!MANAGEMENT_ROLES.includes(req.user.role) && Number(req.params.id) !== Number(req.user.id)) {
      return res.status(403).json({ error: 'Acesso negado' });
    }
    const user = db.prepare(`SELECT u.id,u.name,u.email,u.role,u.avatar,u.active,u.created_at,u.last_login_at,u.deleted_at,
      t.id AS teacher_id,t.name AS teacher_name FROM users u LEFT JOIN teachers t ON t.user_id=u.id WHERE u.id = ?`).get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', manageUsers, async (req, res) => {
  try {
    const { name, role } = req.body || {};
    const teacherId = req.body?.teacherId ? Number(req.body.teacherId) : null;
    if (!name || !role || !activeRoles.includes(role)) {
      return res.status(400).json({ error: 'Informe nome e um perfil de acesso válido.' });
    }
    if (req.user.role === USER_ROLES.COORDENACAO && role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Apenas um administrador pode criar outra conta administradora.' });
    if ((role === USER_ROLES.PROFESSOR) !== Boolean(teacherId)) return res.status(400).json({ error: 'Vincule um professor existente para criar uma conta Professor.' });
    const teacher = teacherId ? db.prepare('SELECT * FROM teachers WHERE id = ? AND user_id IS NULL').get(teacherId) : null;
    if (teacherId && !teacher) return res.status(409).json({ error: 'O cadastro de professor não está disponível para vínculo.' });
    const email = normalizeEmail(req.body?.email || teacher?.email || '');
    if (!email) return res.status(400).json({ error: 'Informe um email de acesso.' });
    const matchingUser = role === USER_ROLES.PROFESSOR ? db.prepare('SELECT * FROM users WHERE lower(email)=? AND deleted_at IS NULL').get(email) : null;
    if (matchingUser && (matchingUser.role !== USER_ROLES.PROFESSOR || db.prepare('SELECT 1 FROM teachers WHERE user_id=?').get(matchingUser.id))) {
      return res.status(409).json({ error: 'Esse email já pertence a outra conta. Revise a conta ou o email profissional antes de vincular.' });
    }
    const emailValidation = await requireValidEmail(db, email, { excludeUserId: matchingUser?.id || null, excludeTeacherId: teacher?.id || null });
    const autoGeneratePassword = req.body?.auto_generate_password === true;
    let initialPassword = null;
    let temporaryPassword = null;
    if (!matchingUser) {
      if (autoGeneratePassword) {
        const generatedPassword = typeof req.body?.generated_password === 'string' ? req.body.generated_password : '';
        if (!/^[A-Za-z0-9_-]{24}$/.test(generatedPassword)) {
          return res.status(400).json({ error: 'Gere uma senha temporária aleatória antes de salvar.' });
        }
        initialPassword = generatedPassword;
        temporaryPassword = generatedPassword;
      } else {
        const suppliedPassword = typeof req.body?.password === 'string' ? req.body.password : '';
        const confirmedPassword = typeof req.body?.confirm_password === 'string' ? req.body.confirm_password : '';
        if (suppliedPassword.length < 8 || suppliedPassword.length > 128 || suppliedPassword !== confirmedPassword) {
          return res.status(400).json({ error: 'Use uma senha de 8 a 128 caracteres e confirme-a.' });
        }
        initialPassword = suppliedPassword;
      }
    }
    const save = db.transaction(() => {
      let id = matchingUser?.id;
      if (!id) {
        const result = db.prepare(`INSERT INTO users (name,email,password,role,active,must_change_password)
          VALUES (?,?,?,?,1,?)`).run(name.trim(), emailValidation.email, bcrypt.hashSync(initialPassword, 12), role, autoGeneratePassword ? 1 : 0);
        id = Number(result.lastInsertRowid);
      } else {
        db.prepare('UPDATE users SET name=? WHERE id=?').run(name.trim(), id);
      }
      if (teacher) {
        const linked = db.prepare('UPDATE teachers SET user_id=?,name=?,email=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id IS NULL')
          .run(id, name.trim(), emailValidation.email, teacher.id);
        if (!linked.changes) throw Object.assign(new Error('O cadastro de professor foi vinculado por outra conta. Atualize a lista e tente novamente.'), { status: 409 });
      }
      return id;
    });
    const id = save();
    const user = db.prepare('SELECT id,name,email,role,avatar,active,created_at,last_login_at FROM users WHERE id=?').get(id);
    res.set('Cache-Control', 'no-store').status(201).json({ user, temporaryPassword, linkedExisting: Boolean(matchingUser) });
  } catch (err) {
    if (err.emailValidation) return res.status(err.status).json({ error: err.message, emailValidation: err.emailValidation });
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }
    res.status(err.status || 500).json({ error: err.message || 'Não foi possível criar a conta.' });
  }
});

router.put('/:id', (req, res, next) => {
  if (MANAGEMENT_ROLES.includes(req.user.role)) return next();
  if (Number(req.params.id) !== Number(req.user.id)) return res.status(403).json({ error: 'Acesso negado' });
  return next();
}, async (req, res) => {
  try {
    const { name, currentPassword } = req.body;
    const privileged = MANAGEMENT_ROLES.includes(req.user.role);
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Acesso negado' });
    const nextName = typeof name === 'string' && name.trim() ? name.trim() : user.name;
    if (user.role === USER_ROLES.PROFESSOR && nextName !== user.name) {
      return res.status(400).json({ error: 'Altere o nome do professor pelo cadastro profissional.' });
    }
    if (!privileged && (!currentPassword || !bcrypt.compareSync(currentPassword, user.password))) {
      return res.status(403).json({ error: 'Confirme sua senha atual para alterar o nome.' });
    }
    db.transaction(() => {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(nextName, req.params.id);
    })();

    const updated = db.prepare('SELECT id,name,email,role,avatar,active,created_at,last_login_at FROM users WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    if (err.emailValidation) return res.status(err.status).json({ error: err.message, emailValidation: err.emailValidation });
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.patch('/:id/access', manageUsers, async (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id=? AND deleted_at IS NULL').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado.' });
    if (req.body?.confirmed !== true) return res.status(400).json({ error: 'Confirme a alteração das credenciais.' });
    if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Acesso negado.' });
    const role = req.body.role ?? user.role;
    const active = req.body.active === undefined ? Number(user.active) : Number(Boolean(req.body.active));
    if (!activeRoles.includes(role)) return res.status(400).json({ error: 'Perfil inválido.' });
    if (req.user.role === USER_ROLES.COORDENACAO && role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Apenas um administrador pode conceder perfil Administrador.' });
    const teacher = db.prepare('SELECT id FROM teachers WHERE user_id=?').get(user.id);
    if (role === USER_ROLES.PROFESSOR && !teacher) return res.status(400).json({ error: 'Vincule uma ficha de professor antes de atribuir esse perfil.' });
    let linkedTeacher = teacher;
    if (role === USER_ROLES.PROFESSOR && !linkedTeacher) {
      const teacherId = Number(req.body.teacherId);
      linkedTeacher = teacherId ? db.prepare('SELECT id,name,email FROM teachers WHERE id=? AND user_id IS NULL').get(teacherId) : null;
      if (!linkedTeacher) return res.status(400).json({ error: 'Selecione um cadastro de professor sem conta para vincular.' });
    }
    let email = req.body.email === undefined ? user.email : normalizeEmail(req.body.email);
    if (role === USER_ROLES.PROFESSOR && linkedTeacher.email) email = normalizeEmail(linkedTeacher.email);
    if (!email) return res.status(400).json({ error: 'Informe um email válido.' });
    if (email !== user.email.toLowerCase() || (role === USER_ROLES.PROFESSOR && !teacher)) {
      await requireValidEmail(db, email, { excludeUserId: user.id, excludeTeacherId: role === USER_ROLES.PROFESSOR ? linkedTeacher.id : null });
    }
    const activeAdmins = db.prepare('SELECT COUNT(*) AS count FROM users WHERE role=? AND active=1 AND deleted_at IS NULL').get(USER_ROLES.ADMIN).count;
    if (user.role === USER_ROLES.ADMIN && (role !== USER_ROLES.ADMIN || !active) && activeAdmins <= 1) return res.status(409).json({ error: 'Não é possível remover o último administrador ativo.' });
    db.transaction(() => {
      db.prepare('UPDATE users SET role=?,email=?,active=?,name=?,session_version=session_version+1 WHERE id=?')
        .run(role,email,active,role === USER_ROLES.PROFESSOR && !teacher ? linkedTeacher.name : user.name,user.id);
      if (teacher && role !== USER_ROLES.PROFESSOR) db.prepare('UPDATE teachers SET user_id=NULL,updated_at=CURRENT_TIMESTAMP WHERE user_id=?').run(user.id);
      if (role === USER_ROLES.PROFESSOR && !teacher) db.prepare('UPDATE teachers SET user_id=?,email=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND user_id IS NULL').run(user.id,email,linkedTeacher.id);
      else if (teacher && email !== user.email) db.prepare('UPDATE teachers SET email=?,updated_at=CURRENT_TIMESTAMP WHERE user_id=?').run(email,user.id);
      if (!active) revokeCycles(user.id, 'account_deactivated');
      else if (email !== user.email) rotateCycle({ ...user, email, active });
    })();
    const updated = db.prepare('SELECT id,name,email,role,active,created_at,last_login_at FROM users WHERE id=?').get(user.id);
    res.set('Cache-Control','no-store').json(updated);
  } catch (error) {
    if (error.emailValidation) return res.status(error.status).json({ error:error.message,emailValidation:error.emailValidation });
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error:'Este email já está cadastrado.' });
    return res.status(error.status || 500).json({ error:error.message || 'Não foi possível alterar o acesso.' });
  }
});

router.post('/:id/reset-password', manageUsers, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=? AND deleted_at IS NULL').get(req.params.id);
  if (!user) return res.status(404).json({ error:'Usuário não encontrado.' });
  if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error:'Acesso negado.' });
  const temporaryPassword = crypto.randomBytes(18).toString('base64url');
  db.prepare('UPDATE users SET password=?,must_change_password=1,session_version=session_version+1 WHERE id=?')
    .run(bcrypt.hashSync(temporaryPassword,12),user.id);
  res.set('Cache-Control','no-store').json({ message:'Senha temporária gerada. Ela será exibida uma única vez.',temporaryPassword });
});

router.patch('/:id/status', manageUsers, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=? AND deleted_at IS NULL').get(req.params.id);
  if (!user) return res.status(404).json({ error:'Usuário não encontrado.' });
  if (req.body?.active !== true && req.body?.active !== false) return res.status(400).json({ error:'Informe o novo estado da conta.' });
  if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error:'Acesso negado.' });
  const nextActive = Number(req.body.active);
  const admins = db.prepare('SELECT COUNT(*) AS count FROM users WHERE role=? AND active=1 AND deleted_at IS NULL').get(USER_ROLES.ADMIN).count;
  if (user.role === USER_ROLES.ADMIN && !nextActive && admins <= 1) return res.status(409).json({ error:'Não é possível desativar o último administrador ativo.' });
  db.transaction(() => {
    db.prepare('UPDATE users SET active=?,session_version=session_version+1 WHERE id=?').run(nextActive,user.id);
    if (!nextActive) revokeCycles(user.id,'account_deactivated');
  })();
  return res.json(db.prepare('SELECT id,name,email,role,active,created_at,last_login_at FROM users WHERE id=?').get(user.id));
});

router.post('/:id/restore', manageUsers, (req, res) => {
  const user = db.prepare('SELECT * FROM users WHERE id=? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!user) return res.status(404).json({ error:'Conta excluída não encontrada.' });
  if (req.body?.confirmed !== true) return res.status(400).json({ error:'Confirme a restauração da conta.' });
  if (user.role === USER_ROLES.ARCHIVED) return res.status(409).json({ error:'Essa conta arquivada não pode ser reativada.' });
  if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error:'Acesso negado.' });
  db.prepare('UPDATE users SET active=1,deleted_at=NULL,session_version=session_version+1 WHERE id=?').run(user.id);
  return res.json(db.prepare('SELECT id,name,email,role,active,created_at,last_login_at,deleted_at FROM users WHERE id=?').get(user.id));
});

router.delete('/:id', manageUsers, (req, res) => {
  try {
    if (req.body?.confirmed !== true) return res.status(400).json({ error:'Confirme a exclusão da conta.' });
    const user = db.prepare('SELECT * FROM users WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    if (Number(req.user.id) === Number(user.id)) return res.status(400).json({ error:'Você não pode excluir sua própria conta.' });
    if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Acesso negado' });
    const admins = db.prepare('SELECT COUNT(*) AS count FROM users WHERE role=? AND active=1 AND deleted_at IS NULL').get(USER_ROLES.ADMIN).count;
    if (user.role === USER_ROLES.ADMIN && admins <= 1) return res.status(409).json({ error:'Não é possível excluir o último administrador ativo.' });
    db.transaction(() => {
      db.prepare('UPDATE users SET active=0,deleted_at=CURRENT_TIMESTAMP,session_version=session_version+1 WHERE id=?').run(user.id);
      revokeCycles(user.id,'account_deleted');
    })();
    res.json({ message: 'Conta excluída. Os dados acadêmicos e profissionais relacionados foram preservados.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

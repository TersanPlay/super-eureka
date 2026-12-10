const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../database/connection');
const { auth, authorize, createAccessToken } = require('../middleware/auth');
const { MANAGEMENT_ROLES, USER_ROLES } = require('@pj-02/contracts');
const { revokeCycles, rotateCycle } = require('../services/offlineRecovery');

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

router.get('/', authorize(...MANAGEMENT_ROLES), (req, res) => {
  try {
    const users = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users').all();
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
    const user = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    res.json(user);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', authorize(...MANAGEMENT_ROLES), (req, res) => {
  try {
    const { name, email, password, role, avatar } = req.body;
    if (!name || !email || !password || !role) {
      return res.status(400).json({ error: 'Nome, email, senha e papel são obrigatórios' });
    }
    const hashed = bcrypt.hashSync(password, 10);
    const result = db.prepare('INSERT INTO users (name, email, password, role, avatar) VALUES (?, ?, ?, ?, ?)').run(name, email, hashed, role, avatar || null);
    const user = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(user);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res, next) => {
  if (MANAGEMENT_ROLES.includes(req.user.role)) return next();
  if (Number(req.params.id) !== Number(req.user.id)) return res.status(403).json({ error: 'Acesso negado' });
  return next();
}, (req, res) => {
  try {
    const { name, email, role, avatar, active, currentPassword } = req.body;
    const privileged = MANAGEMENT_ROLES.includes(req.user.role);
    if (!privileged && (role !== undefined || active !== undefined)) {
      return res.status(403).json({ error: 'Você não pode alterar perfil ou situação da conta' });
    }
    if (req.user.role === USER_ROLES.COORDENACAO && role === USER_ROLES.ADMIN) {
      return res.status(403).json({ error: 'Acesso negado' });
    }
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Acesso negado' });

    const nextName = typeof name === 'string' && name.trim() ? name.trim() : user.name;
    const nextEmail = typeof email === 'string' && email.trim() ? email.trim().toLowerCase() : user.email;
    const nextRole = role || user.role;
    const nextActive = active !== undefined ? Number(Boolean(active)) : user.active;
    const identityChanged = nextName !== user.name || nextEmail !== user.email;
    if (identityChanged && Number(req.user.id) === Number(user.id) && (!currentPassword || !bcrypt.compareSync(currentPassword, user.password))) {
      return res.status(403).json({ error: 'Confirme a senha atual para alterar nome ou email' });
    }
    db.transaction(() => {
      db.prepare('UPDATE users SET name = ?, email = ?, role = ?, avatar = ?, active = ?, session_version = session_version + ? WHERE id = ?')
        .run(nextName, nextEmail, nextRole, avatar !== undefined ? avatar : user.avatar, nextActive, identityChanged || nextRole !== user.role || nextActive !== user.active ? 1 : 0, req.params.id);
      if (!nextActive) revokeCycles(user.id, 'identity_changed_or_deactivated');
      else if (identityChanged) rotateCycle({ ...user, name: nextName, email: nextEmail, active: nextActive });
    })();

    const updated = db.prepare('SELECT id, name, email, role, avatar, active, created_at FROM users WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', authorize(...MANAGEMENT_ROLES), (req, res) => {
  try {
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    if (req.user.role === USER_ROLES.COORDENACAO && user.role === USER_ROLES.ADMIN) return res.status(403).json({ error: 'Acesso negado' });
    db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
    res.json({ message: 'Usuário removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

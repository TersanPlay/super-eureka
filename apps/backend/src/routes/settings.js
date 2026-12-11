const express = require('express');
const db = require('../database/connection');
const { auth, authorize } = require('../middleware/auth');
const { requireValidEmail, normalizeEmail } = require('../services/emailValidation');
const { MANAGEMENT_ROLES, USER_ROLES } = require('@pj-02/contracts');

const router = express.Router();

// Obter todas as configurações (admin e coordenacao)
router.get('/', auth, authorize(...MANAGEMENT_ROLES), (req, res) => {
  try {
    const settings = db.prepare('SELECT * FROM system_settings ORDER BY category, setting_key').all();
    
    // Agrupar por categoria
    const grouped = {};
    settings.forEach(setting => {
      if (!grouped[setting.category]) {
        grouped[setting.category] = [];
      }
      grouped[setting.category].push(setting);
    });
    
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obter configurações públicas (sem necessidade de autorização especial)
router.get('/public', (req, res) => {
  try {
    const settings = db.prepare(`
      SELECT setting_key, setting_value, setting_type 
      FROM system_settings 
      WHERE setting_key IN ('school_name', 'school_email', 'school_phone', 'school_address')
    `).all();
    
    const result = {};
    settings.forEach(setting => {
      result[setting.setting_key] = setting.setting_value;
    });
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Todas as rotas abaixo exigem autenticação; /public foi registrado antes.
router.use(auth);

// Atualizar múltiplas configurações (apenas admin)
router.put('/batch', authorize(USER_ROLES.ADMIN), async (req, res) => {
  try {
    const { settings } = req.body;
    
    if (!settings || typeof settings !== 'object') {
      return res.status(400).json({ error: 'Formato inválido. Esperado: { settings: { key: value } }' });
    }

    if (Object.prototype.hasOwnProperty.call(settings, 'school_email')) {
      const email = normalizeEmail(settings.school_email);
      const current = db.prepare("SELECT setting_value FROM system_settings WHERE setting_key = 'school_email'").get()?.setting_value || '';
      if (email && email !== normalizeEmail(current)) {
        const validation = await requireValidEmail(db, email, { checkDuplicate: false });
        settings.school_email = validation.email;
      }
    }
    
    const updateStmt = db.prepare('UPDATE system_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?');
    
    db.transaction(() => {
      for (const [key, value] of Object.entries(settings)) {
        updateStmt.run(value, key);
      }
    })();
    
    const updated = db.prepare('SELECT * FROM system_settings ORDER BY category, setting_key').all();
    res.json({ message: 'Configurações atualizadas com sucesso', settings: updated });
  } catch (err) {
    if (err.emailValidation) return res.status(err.status).json({ error: err.message, emailValidation: err.emailValidation });
    res.status(500).json({ error: err.message });
  }
});

// Obter permissões de um role
router.get('/permissions/:role', (req, res, next) => {
  const isStaff = MANAGEMENT_ROLES.includes(req.user.role);
  if (isStaff || req.params.role === req.user.role) return next();
  return res.status(403).json({ error: 'Acesso negado' });
}, (req, res) => {
  try {
    const permissions = db.prepare('SELECT * FROM role_permissions WHERE role = ? ORDER BY permission').all(req.params.role);
    if (permissions.length === 0) return res.status(404).json({ error: 'Perfil não encontrado' });
    res.json(permissions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obter todas as permissões agrupadas por role
router.get('/permissions', authorize(USER_ROLES.ADMIN), (req, res) => {
  try {
    const permissions = db.prepare('SELECT * FROM role_permissions ORDER BY role, permission').all();
    
    // Agrupar por role
    const grouped = {};
    permissions.forEach(perm => {
      if (!grouped[perm.role]) {
        grouped[perm.role] = [];
      }
      grouped[perm.role].push({
        permission: perm.permission,
        allowed: perm.allowed === 1
      });
    });
    
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Atualizar permissão de um role (apenas admin)
router.put('/permissions', authorize(USER_ROLES.ADMIN), (req, res) => {
  try {
    const { role, permission, allowed } = req.body;
    
    if (!role || !permission || allowed === undefined) {
      return res.status(400).json({ error: 'Role, permission e allowed são obrigatórios' });
    }
    
    const existing = db.prepare('SELECT * FROM role_permissions WHERE role = ? AND permission = ?').get(role, permission);
    
    if (!existing) {
      return res.status(404).json({ error: 'Permissão não encontrada para este perfil' });
    }
    
    db.prepare('UPDATE role_permissions SET allowed = ? WHERE role = ? AND permission = ?')
      .run(allowed ? 1 : 0, role, permission);
    
    const updated = db.prepare('SELECT * FROM role_permissions WHERE role = ? AND permission = ?').get(role, permission);
    res.json({ ...updated, allowed: updated.allowed === 1 });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Atualizar múltiplas permissões (apenas admin)
router.put('/permissions/batch', authorize(USER_ROLES.ADMIN), (req, res) => {
  try {
    const { permissions } = req.body;
    
    if (!permissions || !Array.isArray(permissions)) {
      return res.status(400).json({ error: 'Formato inválido. Esperado: { permissions: [{ role, permission, allowed }] }' });
    }
    
    const updateStmt = db.prepare('UPDATE role_permissions SET allowed = ? WHERE role = ? AND permission = ?');
    
    db.transaction(() => {
      for (const { role, permission, allowed } of permissions) {
        updateStmt.run(allowed ? 1 : 0, role, permission);
      }
    })();
    
    res.json({ message: 'Permissões atualizadas com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obter preferências do usuário atual
router.get('/preferences', (req, res) => {
  try {
    const preferences = db.prepare('SELECT * FROM user_preferences WHERE user_id = ?').all(req.user.id);
    
    const result = {};
    preferences.forEach(pref => {
      result[pref.preference_key] = pref.preference_value;
    });
    
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Atualizar preferência do usuário
router.put('/preferences', (req, res) => {
  try {
    const { preference_key, preference_value } = req.body;
    
    if (!preference_key) {
      return res.status(400).json({ error: 'Chave da preferência é obrigatória' });
    }
    
    const existing = db.prepare('SELECT * FROM user_preferences WHERE user_id = ? AND preference_key = ?')
      .get(req.user.id, preference_key);
    
    if (existing) {
      db.prepare('UPDATE user_preferences SET preference_value = ? WHERE user_id = ? AND preference_key = ?')
        .run(preference_value, req.user.id, preference_key);
    } else {
      db.prepare('INSERT INTO user_preferences (user_id, preference_key, preference_value) VALUES (?, ?, ?)')
        .run(req.user.id, preference_key, preference_value);
    }
    
    res.json({ message: 'Preferência atualizada com sucesso', preference_key, preference_value });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Atualizar múltiplas preferências do usuário
router.put('/preferences/batch', (req, res) => {
  try {
    const { preferences } = req.body;
    
    if (!preferences || typeof preferences !== 'object') {
      return res.status(400).json({ error: 'Formato inválido. Esperado: { preferences: { key: value } }' });
    }
    
    const upsertStmt = db.prepare(`
      INSERT INTO user_preferences (user_id, preference_key, preference_value) 
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, preference_key) 
      DO UPDATE SET preference_value = excluded.preference_value
    `);
    
    db.transaction(() => {
      for (const [key, value] of Object.entries(preferences)) {
        upsertStmt.run(req.user.id, key, value);
      }
    })();
    
    res.json({ message: 'Preferências atualizadas com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Obter configuração específica
router.get('/:key', authorize(...MANAGEMENT_ROLES), (req, res) => {
  try {
    const setting = db.prepare('SELECT * FROM system_settings WHERE setting_key = ?').get(req.params.key);
    if (!setting) return res.status(404).json({ error: 'Configuração não encontrada' });
    res.json(setting);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Atualizar configuração (apenas admin)
router.put('/:key', authorize(USER_ROLES.ADMIN), async (req, res) => {
  try {
    const { setting_value } = req.body;
    const setting = db.prepare('SELECT * FROM system_settings WHERE setting_key = ?').get(req.params.key);
    
    if (!setting) {
      return res.status(404).json({ error: 'Configuração não encontrada' });
    }

    let settingValue = setting_value;
    if (req.params.key === 'school_email') {
      const email = normalizeEmail(setting_value);
      if (email && email !== normalizeEmail(setting.setting_value)) {
        const validation = await requireValidEmail(db, email, { checkDuplicate: false });
        settingValue = validation.email;
      }
    }
    
    db.prepare('UPDATE system_settings SET setting_value = ?, updated_at = CURRENT_TIMESTAMP WHERE setting_key = ?')
      .run(settingValue, req.params.key);
    
    const updated = db.prepare('SELECT * FROM system_settings WHERE setting_key = ?').get(req.params.key);
    res.json(updated);
  } catch (err) {
    if (err.emailValidation) return res.status(err.status).json({ error: err.message, emailValidation: err.emailValidation });
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

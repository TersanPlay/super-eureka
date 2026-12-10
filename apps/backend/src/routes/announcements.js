const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const { target_role, target_class_id } = req.query;
    let sql = `
      SELECT a.*, u.name as author_name
      FROM announcements a
      LEFT JOIN users u ON a.author_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (target_role) { sql += ' AND a.target_role = ?'; params.push(target_role); }
    if (target_class_id) { sql += ' AND a.target_class_id = ?'; params.push(target_class_id); }
    sql += ' ORDER BY a.created_at DESC';
    const announcements = db.prepare(sql).all(...params);
    res.json(announcements);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const announcement = db.prepare(`
      SELECT a.*, u.name as author_name
      FROM announcements a
      LEFT JOIN users u ON a.author_id = u.id
      WHERE a.id = ?
    `).get(req.params.id);
    if (!announcement) return res.status(404).json({ error: 'Aviso não encontrado' });
    res.json(announcement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { title, content, author_id, target_role, target_class_id } = req.body;
    const result = db.prepare(`
      INSERT INTO announcements (title, content, author_id, target_role, target_class_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(title, content, author_id, target_role || null, target_class_id || null);
    const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(announcement);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id);
    if (!announcement) return res.status(404).json({ error: 'Aviso não encontrado' });
    const fields = ['title','content','author_id','target_role','target_class_id'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    values.push(req.params.id);
    db.prepare(`UPDATE announcements SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const announcement = db.prepare('SELECT * FROM announcements WHERE id = ?').get(req.params.id);
    if (!announcement) return res.status(404).json({ error: 'Aviso não encontrado' });
    db.prepare('DELETE FROM announcements WHERE id = ?').run(req.params.id);
    res.json({ message: 'Aviso removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

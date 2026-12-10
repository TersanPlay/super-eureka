const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const teachers = db.prepare(`
      SELECT t.*, u.name, u.email 
      FROM teachers t 
      JOIN users u ON t.user_id = u.id
    `).all();
    res.json(teachers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const teacher = db.prepare(`
      SELECT t.*, u.name, u.email 
      FROM teachers t 
      JOIN users u ON t.user_id = u.id 
      WHERE t.id = ?
    `).get(req.params.id);
    if (!teacher) return res.status(404).json({ error: 'Professor não encontrado' });
    res.json(teacher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { user_id, specialization } = req.body;
    const result = db.prepare('INSERT INTO teachers (user_id, specialization) VALUES (?, ?)')
      .run(user_id, specialization);
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(teacher);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { specialization } = req.body;
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    if (!teacher) return res.status(404).json({ error: 'Professor não encontrado' });
    db.prepare('UPDATE teachers SET specialization = ? WHERE id = ?')
      .run(specialization !== undefined ? specialization : teacher.specialization, req.params.id);
    const updated = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const teacher = db.prepare('SELECT * FROM teachers WHERE id = ?').get(req.params.id);
    if (!teacher) return res.status(404).json({ error: 'Professor não encontrado' });
    db.prepare('DELETE FROM teachers WHERE id = ?').run(req.params.id);
    res.json({ message: 'Professor removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/classes', (req, res) => {
  try {
    const classes = db.prepare(`
      SELECT DISTINCT c.* 
      FROM classes c
      JOIN class_subjects cs ON c.id = cs.class_id
      JOIN teachers t ON cs.teacher_id = t.user_id
      WHERE t.id = ?
    `).all(req.params.id);
    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

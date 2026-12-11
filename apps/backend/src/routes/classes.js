const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const classes = db.prepare('SELECT * FROM classes').all();
    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
    if (!cls) return res.status(404).json({ error: 'Turma não encontrada' });
    res.json(cls);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { name, grade, year, period, max_students } = req.body;
    const result = db.prepare('INSERT INTO classes (name, grade, year, period, max_students) VALUES (?, ?, ?, ?, ?)')
      .run(name, grade, year, period, max_students || 40);
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(cls);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const { name, grade, year, period, max_students, active } = req.body;
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
    if (!cls) return res.status(404).json({ error: 'Turma não encontrada' });
    db.prepare('UPDATE classes SET name = ?, grade = ?, year = ?, period = ?, max_students = ?, active = ? WHERE id = ?')
      .run(name || cls.name, grade || cls.grade, year || cls.year, period || cls.period, max_students !== undefined ? max_students : cls.max_students, active !== undefined ? active : cls.active, req.params.id);
    const updated = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const cls = db.prepare('SELECT * FROM classes WHERE id = ?').get(req.params.id);
    if (!cls) return res.status(404).json({ error: 'Turma não encontrada' });
    db.prepare('DELETE FROM classes WHERE id = ?').run(req.params.id);
    res.json({ message: 'Turma removida com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/students', (req, res) => {
  try {
    const students = db.prepare(`
      SELECT s.*, u.name, u.email 
      FROM students s 
      JOIN users u ON s.user_id = u.id 
      WHERE s.class_id = ?
    `).all(req.params.id);
    res.json(students);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/subjects', (req, res) => {
  try {
    const subjects = db.prepare(`
      SELECT cs.*, s.name as subject_name, s.code, s.workload, u.name as teacher_name 
      FROM class_subjects cs 
      JOIN subjects s ON cs.subject_id = s.id 
      LEFT JOIN users u ON cs.teacher_id = u.id 
      WHERE cs.class_id = ?
    `).all(req.params.id);
    const profiles = db.prepare(`
      SELECT l.id, l.class_id, l.subject_id, t.user_id AS teacher_id, t.id AS teacher_profile_id,
        t.name AS teacher_name, s.name AS subject_name, s.code, COALESCE(l.workload,s.workload) AS workload
      FROM teacher_academic_links l
      JOIN teachers t ON t.id = l.teacher_id
      JOIN subjects s ON s.id = l.subject_id
      WHERE l.class_id = ? AND l.status = 'active' AND t.user_id IS NULL
    `).all(req.params.id);
    res.json([...subjects, ...profiles]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

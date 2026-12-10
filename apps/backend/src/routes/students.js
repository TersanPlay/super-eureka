const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/permissions');
const { MANAGEMENT_ROLES, TEACHING_ROLES, USER_ROLES } = require('@pj-02/contracts');

const router = express.Router();

router.use(auth);
const staff = requireRole(...TEACHING_ROLES);
const managers = requireRole(...MANAGEMENT_ROLES);

function canViewStudent(user, student) {
  if (MANAGEMENT_ROLES.includes(user.role)) return true;
  if (user.role === USER_ROLES.ALUNO) return Number(student.user_id) === Number(user.id);
  if (user.role === USER_ROLES.RESPONSAVEL) {
    return Boolean(db.prepare('SELECT 1 FROM guardians WHERE id = ? AND user_id = ?').get(student.guardian_id, user.id));
  }
  if (user.role === USER_ROLES.PROFESSOR) {
    return Boolean(db.prepare('SELECT 1 FROM class_subjects WHERE class_id = ? AND teacher_id = ?').get(student.class_id, user.id));
  }
  return false;
}

router.get('/', requireRole(...TEACHING_ROLES), (req, res) => {
  try {
    const students = db.prepare(`
      SELECT s.*, u.name, u.email, c.name as class_name 
      FROM students s 
      JOIN users u ON s.user_id = u.id 
      LEFT JOIN classes c ON s.class_id = c.id
    `).all();
    const visible = req.user.role === USER_ROLES.PROFESSOR
      ? students.filter((student) => canViewStudent(req.user, student))
      : students;
    res.json(visible);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const student = db.prepare(`
      SELECT s.*, u.name, u.email, c.name as class_name 
      FROM students s 
      JOIN users u ON s.user_id = u.id 
      LEFT JOIN classes c ON s.class_id = c.id 
      WHERE s.id = ?
    `).get(req.params.id);
    if (!student || !canViewStudent(req.user, student)) return res.status(404).json({ error: 'Aluno não encontrado' });
    res.json(student);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', managers, (req, res) => {
  try {
    const { user_id, class_id, enrollment, birth_date, guardian_id } = req.body;
    const result = db.prepare('INSERT INTO students (user_id, class_id, enrollment, birth_date, guardian_id) VALUES (?, ?, ?, ?, ?)')
      .run(user_id, class_id, enrollment, birth_date, guardian_id);
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(student);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Matrícula já cadastrada' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', managers, (req, res) => {
  try {
    const { class_id, enrollment, birth_date, guardian_id } = req.body;
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    if (!student) return res.status(404).json({ error: 'Aluno não encontrado' });
    db.prepare('UPDATE students SET class_id = ?, enrollment = ?, birth_date = ?, guardian_id = ? WHERE id = ?')
      .run(class_id !== undefined ? class_id : student.class_id, enrollment || student.enrollment, birth_date || student.birth_date, guardian_id !== undefined ? guardian_id : student.guardian_id, req.params.id);
    const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    if (err.message.includes('UNIQUE constraint failed')) {
      return res.status(409).json({ error: 'Matrícula já cadastrada' });
    }
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', managers, (req, res) => {
  try {
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    if (!student) return res.status(404).json({ error: 'Aluno não encontrado' });
    db.prepare('DELETE FROM students WHERE id = ?').run(req.params.id);
    res.json({ message: 'Aluno removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/grades', (req, res) => {
  try {
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    if (!student || !canViewStudent(req.user, student)) return res.status(404).json({ error: 'Aluno não encontrado' });
    const grades = db.prepare(`
      SELECT g.*, a.title as assessment_title, a.type as assessment_type, a.max_score, s.name as subject_name
      FROM grades g
      JOIN assessments a ON g.assessment_id = a.id
      JOIN subjects s ON a.subject_id = s.id
      WHERE g.student_id = ?
    `).all(req.params.id);
    res.json(grades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/attendance', (req, res) => {
  try {
    const student = db.prepare('SELECT * FROM students WHERE id = ?').get(req.params.id);
    if (!student || !canViewStudent(req.user, student)) return res.status(404).json({ error: 'Aluno não encontrado' });
    const attendance = db.prepare(`
      SELECT a.*, s.name as subject_name
      FROM attendance a
      LEFT JOIN subjects s ON a.subject_id = s.id
      WHERE a.student_id = ?
      ORDER BY a.date DESC
    `).all(req.params.id);
    res.json(attendance);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

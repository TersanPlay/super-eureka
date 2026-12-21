const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { latestGradeCondition } = require('../database/gradeQueries');

const router = express.Router();

router.use(auth);

router.get('/grades', (req, res) => {
  try {
    const { class_id, subject_id, period } = req.query;
    let sql = `
      SELECT 
        g.id,
        u.name as student_name,
        s.enrollment,
        c.name as class_name,
        sub.name as subject_name,
        a.title as assessment_title,
        a.type as assessment_type,
        g.score,
        a.max_score,
        g.feedback,
        g.status
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      JOIN assessments a ON g.assessment_id = a.id
      JOIN subjects sub ON a.subject_id = sub.id
      WHERE 1=1
        AND ${latestGradeCondition('g')}
    `;
    const params = [];
    if (class_id) { sql += ' AND s.class_id = ?'; params.push(class_id); }
    if (subject_id) { sql += ' AND a.subject_id = ?'; params.push(subject_id); }
    sql += ' ORDER BY u.name, a.due_date';
    const rows = db.prepare(sql).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/attendance', (req, res) => {
  try {
    const { class_id, student_id, start_date, end_date } = req.query;
    let sql = `
      SELECT 
        a.id,
        u.name as student_name,
        s.enrollment,
        c.name as class_name,
        sub.name as subject_name,
        a.date,
        a.status,
        a.observation
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects sub ON a.subject_id = sub.id
      WHERE 1=1
    `;
    const params = [];
    if (class_id) { sql += ' AND a.class_id = ?'; params.push(class_id); }
    if (student_id) { sql += ' AND a.student_id = ?'; params.push(student_id); }
    if (start_date) { sql += ' AND a.date >= ?'; params.push(start_date); }
    if (end_date) { sql += ' AND a.date <= ?'; params.push(end_date); }
    sql += ' ORDER BY a.date DESC';
    const rows = db.prepare(sql).all(...params);
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/performance', (req, res) => {
  try {
    const { student_id } = req.query;
    if (!student_id) {
      return res.status(400).json({ error: 'student_id é obrigatório' });
    }

    const student = db.prepare(`
      SELECT s.*, u.name, u.email, c.name as class_name
      FROM students s
      JOIN users u ON s.user_id = u.id
      LEFT JOIN classes c ON s.class_id = c.id
      WHERE s.id = ?
    `).get(student_id);

    const grades = db.prepare(`
      SELECT 
        sub.name as subject_name,
        a.title as assessment_title,
        a.type,
        a.weight,
        g.score,
        a.max_score,
        g.status
      FROM grades g
      JOIN assessments a ON g.assessment_id = a.id
      JOIN subjects sub ON a.subject_id = sub.id
      WHERE g.student_id = ?
        AND ${latestGradeCondition('g')}
      ORDER BY sub.name, a.due_date
    `).all(student_id);

    const attendanceSummary = db.prepare(`
      SELECT status, COUNT(*) as count
      FROM attendance
      WHERE student_id = ?
      GROUP BY status
    `).all(student_id);

    const averageGrade = db.prepare(`
      SELECT AVG(g.score) as average
      FROM grades g
      WHERE g.student_id = ? AND g.score IS NOT NULL
        AND ${latestGradeCondition('g')}
    `).get(student_id);

    res.json({
      student,
      grades,
      attendance_summary: attendanceSummary,
      average_grade: averageGrade?.average || 0,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

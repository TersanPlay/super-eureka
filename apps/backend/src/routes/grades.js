const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/permissions');
const { ROLE_VALUES, USER_ROLES } = require('@pj-02/contracts');

const router = express.Router();

router.use(auth);
const canManageGrades = requireRole(USER_ROLES.ADMIN, USER_ROLES.COORDENACAO, USER_ROLES.PROFESSOR);
const canViewGrades = requireRole(...ROLE_VALUES);

router.get('/', canViewGrades, (req, res) => {
  try {
    const { student_id, assessment_id } = req.query;
    let sql = `
      SELECT g.*, u.name as student_name, a.title as assessment_title, a.max_score, s.name as subject_name
      FROM grades g
      JOIN students st ON g.student_id = st.id
      JOIN users u ON st.user_id = u.id
      JOIN assessments a ON g.assessment_id = a.id
      JOIN subjects s ON a.subject_id = s.id
      WHERE 1=1
    `;
    const params = [];
    if (student_id) { sql += ' AND g.student_id = ?'; params.push(student_id); }
    if (assessment_id) { sql += ' AND g.assessment_id = ?'; params.push(assessment_id); }
    if (req.user.role === USER_ROLES.ALUNO) {
      sql += ' AND st.user_id = ?'; params.push(req.user.id);
    } else if (req.user.role === USER_ROLES.RESPONSAVEL) {
      sql += ' AND EXISTS (SELECT 1 FROM guardians g WHERE g.user_id = ? AND g.id = st.guardian_id)'; params.push(req.user.id);
    }
    sql += ' ORDER BY g.graded_at DESC';
    const grades = db.prepare(sql).all(...params);
    res.json(grades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', canViewGrades, (req, res) => {
  try {
    const grade = db.prepare(`
      SELECT g.*, u.name as student_name, a.title as assessment_title, a.max_score
      FROM grades g
      JOIN students st ON g.student_id = st.id
      JOIN users u ON st.user_id = u.id
      JOIN assessments a ON g.assessment_id = a.id
      WHERE g.id = ?
    `).get(req.params.id);
    if (!grade) return res.status(404).json({ error: 'Nota não encontrada' });
    if (req.user.role === USER_ROLES.ALUNO || req.user.role === USER_ROLES.RESPONSAVEL) {
      const owner = db.prepare(`SELECT st.user_id, st.guardian_id FROM grades g JOIN students st ON st.id = g.student_id WHERE g.id = ?`).get(req.params.id);
      const allowed = req.user.role === USER_ROLES.ALUNO ? owner.user_id === req.user.id : Boolean(db.prepare('SELECT 1 FROM guardians WHERE id = ? AND user_id = ?').get(owner.guardian_id, req.user.id));
      if (!allowed) return res.status(404).json({ error: 'Nota não encontrada' });
    }
    res.json(grade);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', canManageGrades, (req, res) => {
  try {
    const { student_id, assessment_id, score, feedback, status, submitted_at } = req.body;
    const graded_at = new Date().toISOString();
    const result = db.prepare(`
      INSERT INTO grades (student_id, assessment_id, score, feedback, status, submitted_at, graded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(student_id, assessment_id, score, feedback, status || 'aprovado', submitted_at, graded_at);
    const grade = db.prepare('SELECT * FROM grades WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(grade);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', canManageGrades, (req, res) => {
  try {
    const grade = db.prepare('SELECT * FROM grades WHERE id = ?').get(req.params.id);
    if (!grade) return res.status(404).json({ error: 'Nota não encontrada' });
    const { score, feedback, status } = req.body;
    const graded_at = new Date().toISOString();
    db.prepare('UPDATE grades SET score = ?, feedback = ?, status = ?, graded_at = ? WHERE id = ?')
      .run(score !== undefined ? score : grade.score, feedback !== undefined ? feedback : grade.feedback, status || grade.status, graded_at, req.params.id);
    const updated = db.prepare('SELECT * FROM grades WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', canManageGrades, (req, res) => {
  try {
    const grade = db.prepare('SELECT * FROM grades WHERE id = ?').get(req.params.id);
    if (!grade) return res.status(404).json({ error: 'Nota não encontrada' });
    db.prepare('DELETE FROM grades WHERE id = ?').run(req.params.id);
    res.json({ message: 'Nota removida com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/batch', canManageGrades, (req, res) => {
  try {
    const { grades: gradesList } = req.body;
    if (!Array.isArray(gradesList) || gradesList.length === 0) {
      return res.status(400).json({ error: 'Lista de notas é obrigatória' });
    }
    const insert = db.prepare(`
      INSERT INTO grades (student_id, assessment_id, score, feedback, status, graded_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const graded_at = new Date().toISOString();
    const inserted = db.transaction(() => {
      const rows = [];
      for (const g of gradesList) {
        const result = insert.run(g.student_id, g.assessment_id, g.score, g.feedback || null, g.status || 'aprovado', graded_at);
        rows.push(db.prepare('SELECT * FROM grades WHERE id = ?').get(result.lastInsertRowid));
      }
      return rows;
    })();
    res.status(201).json(inserted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/permissions');
const { ROLE_VALUES, USER_ROLES } = require('@pj-02/contracts');
const { latestGradeCondition } = require('../database/gradeQueries');
const { createGradeService } = require('../services/gradeService');

const router = express.Router();

router.use(auth);
const canManageGrades = requireRole(USER_ROLES.ADMIN, USER_ROLES.COORDENACAO, USER_ROLES.PROFESSOR);
const canViewGrades = requireRole(...ROLE_VALUES);
const gradeService = createGradeService(db);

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
    sql += ` AND ${latestGradeCondition('g')}`;
    if (student_id) { sql += ' AND g.student_id = ?'; params.push(student_id); }
    if (assessment_id) { sql += ' AND g.assessment_id = ?'; params.push(assessment_id); }
    if (req.user.role === USER_ROLES.ALUNO) {
      sql += ' AND st.user_id = ?'; params.push(req.user.id);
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
      WHERE g.id = ? AND ${latestGradeCondition('g')}
    `).get(req.params.id);
    if (!grade) return res.status(404).json({ error: 'Nota não encontrada' });
    if (req.user.role === USER_ROLES.ALUNO) {
      const owner = db.prepare(`SELECT st.user_id, st.guardian_id FROM grades g JOIN students st ON st.id = g.student_id WHERE g.id = ?`).get(req.params.id);
      const allowed = owner.user_id === req.user.id;
      if (!allowed) return res.status(404).json({ error: 'Nota não encontrada' });
    }
    res.json(grade);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', canManageGrades, (req, res) => {
  try {
    const result = gradeService.saveGrades([req.body]);
    res.status(result.created ? 201 : 200).json(result.rows[0]);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.put('/:id', canManageGrades, (req, res) => {
  try {
    const grade = db.prepare('SELECT * FROM grades WHERE id = ?').get(req.params.id);
    if (!grade) return res.status(404).json({ error: 'Nota não encontrada' });
    const { score, feedback, status } = req.body;
    const result = gradeService.saveGrades([{
      student_id: grade.student_id,
      assessment_id: grade.assessment_id,
      score: score !== undefined ? score : grade.score,
      feedback: feedback !== undefined ? feedback : grade.feedback,
      status: status || grade.status,
      submitted_at: req.body.submitted_at !== undefined ? req.body.submitted_at : grade.submitted_at,
    }]);
    res.json(result.rows[0]);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.delete('/:id', canManageGrades, (req, res) => {
  try {
    const result = gradeService.deleteGrade(req.params.id);
    res.json({ message: 'Nota removida com sucesso', ...result });
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

router.post('/batch', canManageGrades, (req, res) => {
  try {
    const { grades: gradesList } = req.body;
    if (!Array.isArray(gradesList) || gradesList.length === 0) {
      return res.status(400).json({ error: 'Lista de notas é obrigatória' });
    }
    const result = gradeService.saveGrades(gradesList);
    res.status(result.created ? 201 : 200).json(result.rows);
  } catch (err) {
    res.status(err.statusCode || 500).json({ error: err.message });
  }
});

module.exports = router;

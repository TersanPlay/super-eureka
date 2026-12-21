const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { latestGradeCondition } = require('../database/gradeQueries');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const { subject_id, class_id, teacher_id, status } = req.query;
    let sql = `
      WITH grade_summary AS (
        SELECT latest.assessment_id,
          SUM(CASE WHEN latest.status = 'reprovado' THEN 1 ELSE 0 END) as reproved_count,
          SUM(CASE WHEN latest.score IS NOT NULL THEN 1 ELSE 0 END) as graded_count,
          SUM(CASE WHEN latest.score IS NOT NULL AND latest.status IN ('aprovado', 'reprovado') THEN 1 ELSE 0 END) as complete_count
        FROM grades latest
        WHERE ${latestGradeCondition('latest')}
        GROUP BY latest.assessment_id
      ), roster_summary AS (
        SELECT class_id, COUNT(*) AS roster_count
        FROM students
        GROUP BY class_id
      )
      SELECT a.*, s.name as subject_name, c.name as class_name, u.name as teacher_name,
        COALESCE(grade_summary.reproved_count, 0) as reproved_count,
        COALESCE(grade_summary.graded_count, 0) as graded_count,
        COALESCE(grade_summary.complete_count, 0) as complete_count,
        COALESCE(roster_summary.roster_count, 0) as roster_count,
        CASE
          WHEN a.status IN ('finalizada', 'concluida') THEN 'finalizada'
          WHEN COALESCE(roster_summary.roster_count, 0) > 0
            AND COALESCE(grade_summary.complete_count, 0) = roster_summary.roster_count
            THEN 'finalizada'
          ELSE a.status
        END as effective_status
      FROM assessments a
      LEFT JOIN subjects s ON a.subject_id = s.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN users u ON a.teacher_id = u.id
      LEFT JOIN grade_summary ON grade_summary.assessment_id = a.id
      LEFT JOIN roster_summary ON roster_summary.class_id = a.class_id
      WHERE 1=1
    `;
    const params = [];
    if (subject_id) { sql += ' AND a.subject_id = ?'; params.push(subject_id); }
    if (class_id) { sql += ' AND a.class_id = ?'; params.push(class_id); }
    if (teacher_id) { sql += ' AND a.teacher_id = ?'; params.push(teacher_id); }
    if (status === 'finalizada') {
      // Compatibilidade legada e conclusão inferida quando todos os alunos têm nota final.
      sql += ` AND (
        a.status IN ('finalizada', 'concluida')
        OR (COALESCE(roster_summary.roster_count, 0) > 0
          AND COALESCE(grade_summary.complete_count, 0) = roster_summary.roster_count)
      )`;
    } else if (status) {
      sql += ' AND a.status = ?';
      params.push(status);
      // A avaliação concluída deixa de aparecer em abas anteriores mesmo que o
      // status gravado ainda seja pendente ou em andamento por dados legados.
      sql += ` AND NOT (COALESCE(roster_summary.roster_count, 0) > 0
        AND COALESCE(grade_summary.complete_count, 0) = roster_summary.roster_count)`;
    }
    sql += ' ORDER BY a.due_date DESC';
    const assessments = db.prepare(sql).all(...params);
    res.json(assessments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const assessment = db.prepare(`
      SELECT a.*, s.name as subject_name, c.name as class_name, u.name as teacher_name
      FROM assessments a
      LEFT JOIN subjects s ON a.subject_id = s.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN users u ON a.teacher_id = u.id
      WHERE a.id = ?
    `).get(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Avaliação não encontrada' });
    res.json(assessment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { title, type, subject_id, class_id, teacher_id, weight, max_score, due_date, status, description, questions_json } = req.body;
    const result = db.prepare(`
      INSERT INTO assessments (title, type, subject_id, class_id, teacher_id, weight, max_score, due_date, status, description, questions_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, type, subject_id, class_id, teacher_id, weight || 1, max_score || 10, due_date, status || 'pendente', description, questions_json);
    const assessment = db.prepare('SELECT * FROM assessments WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(assessment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const assessment = db.prepare('SELECT * FROM assessments WHERE id = ?').get(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Avaliação não encontrada' });
    const fields = ['title','type','subject_id','class_id','teacher_id','weight','max_score','due_date','status','description','questions_json'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    }
    if (req.body.status !== undefined) updates.push('completion_managed = 0');
    if (updates.length === 0) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    values.push(req.params.id);
    db.prepare(`UPDATE assessments SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM assessments WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const assessment = db.prepare('SELECT * FROM assessments WHERE id = ?').get(req.params.id);
    if (!assessment) return res.status(404).json({ error: 'Avaliação não encontrada' });
    db.prepare('DELETE FROM assessments WHERE id = ?').run(req.params.id);
    res.json({ message: 'Avaliação removida com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/grades', (req, res) => {
  try {
    const grades = db.prepare(`
      SELECT g.*, u.name as student_name, s.enrollment
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN users u ON s.user_id = u.id
      WHERE g.assessment_id = ?
        AND ${latestGradeCondition('g')}
    `).all(req.params.id);
    res.json(grades);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

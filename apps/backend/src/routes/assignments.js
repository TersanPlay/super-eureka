const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const { subject_id, class_id, teacher_id, status } = req.query;
    let sql = `
      SELECT a.*, s.name as subject_name, c.name as class_name, u.name as teacher_name
      FROM assignments a
      LEFT JOIN subjects s ON a.subject_id = s.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN users u ON a.teacher_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (subject_id) { sql += ' AND a.subject_id = ?'; params.push(subject_id); }
    if (class_id) { sql += ' AND a.class_id = ?'; params.push(class_id); }
    if (teacher_id) { sql += ' AND a.teacher_id = ?'; params.push(teacher_id); }
    if (status) { sql += ' AND a.status = ?'; params.push(status); }
    sql += ' ORDER BY a.due_date DESC';
    const assignments = db.prepare(sql).all(...params);
    res.json(assignments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const assignment = db.prepare(`
      SELECT a.*, s.name as subject_name, c.name as class_name, u.name as teacher_name
      FROM assignments a
      LEFT JOIN subjects s ON a.subject_id = s.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN users u ON a.teacher_id = u.id
      WHERE a.id = ?
    `).get(req.params.id);
    if (!assignment) return res.status(404).json({ error: 'Trabalho não encontrado' });
    res.json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { title, description, subject_id, class_id, teacher_id, due_date, type, file_url } = req.body;
    const result = db.prepare(`
      INSERT INTO assignments (title, description, subject_id, class_id, teacher_id, due_date, type, file_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, description, subject_id, class_id, teacher_id, due_date, type, file_url || null);
    const assignment = db.prepare('SELECT * FROM assignments WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(assignment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const assignment = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: 'Trabalho não encontrado' });
    const fields = ['title','description','subject_id','class_id','teacher_id','due_date','type','status','file_url'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    values.push(req.params.id);
    db.prepare(`UPDATE assignments SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const assignment = db.prepare('SELECT * FROM assignments WHERE id = ?').get(req.params.id);
    if (!assignment) return res.status(404).json({ error: 'Trabalho não encontrado' });
    db.prepare('DELETE FROM assignments WHERE id = ?').run(req.params.id);
    res.json({ message: 'Trabalho removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/submissions', (req, res) => {
  try {
    const submissions = db.prepare(`
      SELECT sub.*, u.name as student_name, s.enrollment
      FROM assignment_submissions sub
      JOIN students s ON sub.student_id = s.id
      JOIN users u ON s.user_id = u.id
      WHERE sub.assignment_id = ?
    `).all(req.params.id);
    res.json(submissions);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/submissions', (req, res) => {
  try {
    const { student_id, content, file_url } = req.body;
    const result = db.prepare(`
      INSERT INTO assignment_submissions (assignment_id, student_id, content, file_url)
      VALUES (?, ?, ?, ?)
    `).run(req.params.id, student_id, content, file_url || null);
    const submission = db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(submission);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id/submissions/:subId', (req, res) => {
  try {
    const submission = db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(req.params.subId);
    if (!submission) return res.status(404).json({ error: 'Submissão não encontrada' });
    const { content, file_url, score, feedback, status } = req.body;
    db.prepare(`
      UPDATE assignment_submissions SET content = ?, file_url = ?, score = ?, feedback = ?, status = ? WHERE id = ?
    `).run(
      content !== undefined ? content : submission.content,
      file_url !== undefined ? file_url : submission.file_url,
      score !== undefined ? score : submission.score,
      feedback !== undefined ? feedback : submission.feedback,
      status || submission.status,
      req.params.subId
    );
    const updated = db.prepare('SELECT * FROM assignment_submissions WHERE id = ?').get(req.params.subId);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

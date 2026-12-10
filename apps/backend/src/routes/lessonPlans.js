const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const { teacher_id, subject_id, class_id, period_type } = req.query;
    let sql = `
      SELECT lp.*, u.name as teacher_name, s.name as subject_name, c.name as class_name
      FROM lesson_plans lp
      LEFT JOIN users u ON lp.teacher_id = u.id
      LEFT JOIN subjects s ON lp.subject_id = s.id
      LEFT JOIN classes c ON lp.class_id = c.id
      WHERE 1=1
    `;
    const params = [];
    if (teacher_id) { sql += ' AND lp.teacher_id = ?'; params.push(teacher_id); }
    if (subject_id) { sql += ' AND lp.subject_id = ?'; params.push(subject_id); }
    if (class_id) { sql += ' AND lp.class_id = ?'; params.push(class_id); }
    if (period_type) { sql += ' AND lp.period_type = ?'; params.push(period_type); }
    sql += ' ORDER BY lp.date DESC';
    const plans = db.prepare(sql).all(...params);
    res.json(plans);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const plan = db.prepare(`
      SELECT lp.*, u.name as teacher_name, s.name as subject_name, c.name as class_name
      FROM lesson_plans lp
      LEFT JOIN users u ON lp.teacher_id = u.id
      LEFT JOIN subjects s ON lp.subject_id = s.id
      LEFT JOIN classes c ON lp.class_id = c.id
      WHERE lp.id = ?
    `).get(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plano de aula não encontrado' });
    res.json(plan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { teacher_id, subject_id, class_id, period_type, title, objectives, skills, content, methodology, resources, evaluation, observations, date } = req.body;
    const result = db.prepare(`
      INSERT INTO lesson_plans (teacher_id, subject_id, class_id, period_type, title, objectives, skills, content, methodology, resources, evaluation, observations, date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(teacher_id, subject_id, class_id, period_type, title, objectives, skills, content, methodology, resources, evaluation, observations, date);
    const plan = db.prepare('SELECT * FROM lesson_plans WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(plan);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const plan = db.prepare('SELECT * FROM lesson_plans WHERE id = ?').get(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plano de aula não encontrado' });
    const fields = ['teacher_id','subject_id','class_id','period_type','title','objectives','skills','content','methodology','resources','evaluation','observations','date'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    values.push(req.params.id);
    db.prepare(`UPDATE lesson_plans SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM lesson_plans WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const plan = db.prepare('SELECT * FROM lesson_plans WHERE id = ?').get(req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plano de aula não encontrado' });
    db.prepare('DELETE FROM lesson_plans WHERE id = ?').run(req.params.id);
    res.json({ message: 'Plano de aula removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

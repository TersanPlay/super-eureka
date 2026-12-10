const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const { student_id, class_id, subject_id, date, status } = req.query;
    let sql = `
      SELECT a.*, u.name as student_name, c.name as class_name, s.name as subject_name
      FROM attendance a
      JOIN students st ON a.student_id = st.id
      JOIN users u ON st.user_id = u.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects s ON a.subject_id = s.id
      WHERE 1=1
    `;
    const params = [];
    if (student_id) { sql += ' AND a.student_id = ?'; params.push(student_id); }
    if (class_id) { sql += ' AND a.class_id = ?'; params.push(class_id); }
    if (subject_id) { sql += ' AND a.subject_id = ?'; params.push(subject_id); }
    if (date) { sql += ' AND a.date = ?'; params.push(date); }
    if (status) { sql += ' AND a.status = ?'; params.push(status); }
    sql += ' ORDER BY a.date DESC';
    const records = db.prepare(sql).all(...params);
    res.json(records);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const record = db.prepare(`
      SELECT a.*, u.name as student_name, c.name as class_name, s.name as subject_name
      FROM attendance a
      JOIN students st ON a.student_id = st.id
      JOIN users u ON st.user_id = u.id
      LEFT JOIN classes c ON a.class_id = c.id
      LEFT JOIN subjects s ON a.subject_id = s.id
      WHERE a.id = ?
    `).get(req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado' });
    res.json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { student_id, class_id, subject_id, date, status, observation } = req.body;
    const result = db.prepare(`
      INSERT INTO attendance (student_id, class_id, subject_id, date, status, observation)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(student_id, class_id, subject_id, date, status, observation || null);
    const record = db.prepare('SELECT * FROM attendance WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const record = db.prepare('SELECT * FROM attendance WHERE id = ?').get(req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado' });
    const { student_id, class_id, subject_id, date, status, observation } = req.body;
    db.prepare('UPDATE attendance SET student_id = ?, class_id = ?, subject_id = ?, date = ?, status = ?, observation = ? WHERE id = ?')
      .run(
        student_id !== undefined ? student_id : record.student_id,
        class_id !== undefined ? class_id : record.class_id,
        subject_id !== undefined ? subject_id : record.subject_id,
        date || record.date,
        status || record.status,
        observation !== undefined ? observation : record.observation,
        req.params.id
      );
    const updated = db.prepare('SELECT * FROM attendance WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const record = db.prepare('SELECT * FROM attendance WHERE id = ?').get(req.params.id);
    if (!record) return res.status(404).json({ error: 'Registro não encontrado' });
    db.prepare('DELETE FROM attendance WHERE id = ?').run(req.params.id);
    res.json({ message: 'Registro removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/batch', (req, res) => {
  try {
    const { records } = req.body;
    if (!Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ error: 'Lista de registros é obrigatória' });
    }
    const insert = db.prepare(`
      INSERT INTO attendance (student_id, class_id, subject_id, date, status, observation)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const inserted = db.transaction(() => {
      const rows = [];
      for (const r of records) {
        const result = insert.run(r.student_id, r.class_id, r.subject_id, r.date, r.status, r.observation || null);
        rows.push(db.prepare('SELECT * FROM attendance WHERE id = ?').get(result.lastInsertRowid));
      }
      return rows;
    })();
    res.status(201).json(inserted);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/report/summary', (req, res) => {
  try {
    const { class_id, student_id, start_date, end_date } = req.query;
    let sql = `
      SELECT 
        a.status,
        COUNT(*) as count
      FROM attendance a
      WHERE 1=1
    `;
    const params = [];
    if (class_id) { sql += ' AND a.class_id = ?'; params.push(class_id); }
    if (student_id) { sql += ' AND a.student_id = ?'; params.push(student_id); }
    if (start_date) { sql += ' AND a.date >= ?'; params.push(start_date); }
    if (end_date) { sql += ' AND a.date <= ?'; params.push(end_date); }
    sql += ' GROUP BY a.status';
    const summary = db.prepare(sql).all(...params);
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

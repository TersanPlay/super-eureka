const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/', (req, res) => {
  try {
    const messages = db.prepare(`
      SELECT m.*, sender.name as sender_name, receiver.name as receiver_name
      FROM messages m
      JOIN users sender ON m.sender_id = sender.id
      JOIN users receiver ON m.receiver_id = receiver.id
      WHERE m.sender_id = ? OR m.receiver_id = ?
      ORDER BY m.created_at DESC
    `).all(req.user.id, req.user.id);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/inbox', (req, res) => {
  try {
    const messages = db.prepare(`
      SELECT m.*, u.name as sender_name
      FROM messages m
      JOIN users u ON m.sender_id = u.id
      WHERE m.receiver_id = ?
      ORDER BY m.created_at DESC
    `).all(req.user.id);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/sent', (req, res) => {
  try {
    const messages = db.prepare(`
      SELECT m.*, u.name as receiver_name
      FROM messages m
      JOIN users u ON m.receiver_id = u.id
      WHERE m.sender_id = ?
      ORDER BY m.created_at DESC
    `).all(req.user.id);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    const message = db.prepare(`
      SELECT m.*, sender.name as sender_name, receiver.name as receiver_name
      FROM messages m
      JOIN users sender ON m.sender_id = sender.id
      JOIN users receiver ON m.receiver_id = receiver.id
      WHERE m.id = ? AND (m.sender_id = ? OR m.receiver_id = ?)
    `).get(req.params.id, req.user.id, req.user.id);
    if (!message) return res.status(404).json({ error: 'Mensagem não encontrada' });
    res.json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', (req, res) => {
  try {
    const { receiver_id, subject, content } = req.body;
    const result = db.prepare(`
      INSERT INTO messages (sender_id, receiver_id, subject, content)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, receiver_id, subject, content);
    const message = db.prepare('SELECT * FROM messages WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(message);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', (req, res) => {
  try {
    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND (sender_id = ? OR receiver_id = ?)').get(req.params.id, req.user.id, req.user.id);
    if (!message) return res.status(404).json({ error: 'Mensagem não encontrada' });
    const { subject, content, read } = req.body;
    if (req.user.id !== message.sender_id && (subject !== undefined || content !== undefined)) {
      return res.status(403).json({ error: 'Somente o remetente pode editar o conteúdo' });
    }
    db.prepare('UPDATE messages SET subject = ?, content = ?, read = ? WHERE id = ? AND (sender_id = ? OR receiver_id = ?)')
      .run(subject !== undefined ? subject : message.subject, content !== undefined ? content : message.content, req.user.id === message.receiver_id && read !== undefined ? (read ? 1 : 0) : message.read, req.params.id, req.user.id, req.user.id);
    const updated = db.prepare('SELECT * FROM messages WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', (req, res) => {
  try {
    const message = db.prepare('SELECT * FROM messages WHERE id = ? AND (sender_id = ? OR receiver_id = ?)').get(req.params.id, req.user.id, req.user.id);
    if (!message) return res.status(404).json({ error: 'Mensagem não encontrada' });
    if (req.user.id !== message.sender_id) return res.status(403).json({ error: 'Somente o remetente pode remover a mensagem' });
    db.prepare('DELETE FROM messages WHERE id = ? AND sender_id = ?').run(req.params.id, req.user.id);
    res.json({ message: 'Mensagem removida com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

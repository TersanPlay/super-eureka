const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');
const { requireRole } = require('../middleware/permissions');
const { MANAGEMENT_ROLES, TEACHING_ROLES, USER_ROLES } = require('@pj-02/contracts');

const router = express.Router();
router.use(auth);
const managers = requireRole(...MANAGEMENT_ROLES);
const teachingStaff = requireRole(...TEACHING_ROLES);

function canAccessClass(user, onlineClass) {
  if (!onlineClass) return false;
  if (MANAGEMENT_ROLES.includes(user.role)) return true;
  if (user.role === USER_ROLES.PROFESSOR) {
    return Number(onlineClass.teacher_id) === Number(user.id) || Boolean(db.prepare(
      'SELECT 1 FROM class_subjects WHERE class_id = ? AND teacher_id = ?'
    ).get(onlineClass.class_id, user.id));
  }
  if (user.role === USER_ROLES.ALUNO) {
    return Boolean(db.prepare('SELECT 1 FROM students WHERE user_id = ? AND class_id = ?').get(user.id, onlineClass.class_id));
  }
  if (user.role === USER_ROLES.RESPONSAVEL) {
    return Boolean(db.prepare(`SELECT 1 FROM students s JOIN guardians g ON g.id = s.guardian_id WHERE g.user_id = ? AND s.class_id = ?`).get(user.id, onlineClass.class_id));
  }
  return false;
}

function loadClass(id) {
  return db.prepare('SELECT * FROM online_classes WHERE id = ?').get(id);
}

function autoUpdateStatus(onlineClass) {
  if (!onlineClass) return onlineClass;
  const now = new Date();
  const scheduled = new Date(onlineClass.scheduled_at);
  const end = new Date(scheduled.getTime() + (onlineClass.duration || 60) * 60000);
  let newStatus = onlineClass.status;
  if (onlineClass.status === 'agendada' && scheduled <= now) newStatus = 'ao_vivo';
  if (onlineClass.status !== 'finalizada' && end <= now) newStatus = 'finalizada';
  if (newStatus !== onlineClass.status) {
    db.prepare('UPDATE online_classes SET status = ? WHERE id = ?').run(newStatus, onlineClass.id);
    onlineClass.status = newStatus;
  }
  return onlineClass;
}

router.get('/', (req, res) => {
  try {
    const { subject_id, class_id, teacher_id, status } = req.query;
    let sql = `
      SELECT o.*, s.name as subject_name, c.name as class_name, u.name as teacher_name
      FROM online_classes o
      LEFT JOIN subjects s ON o.subject_id = s.id
      LEFT JOIN classes c ON o.class_id = c.id
      LEFT JOIN users u ON o.teacher_id = u.id
      WHERE 1=1
    `;
    const params = [];
    if (subject_id) { sql += ' AND o.subject_id = ?'; params.push(subject_id); }
    if (class_id) { sql += ' AND o.class_id = ?'; params.push(class_id); }
    if (teacher_id) { sql += ' AND o.teacher_id = ?'; params.push(teacher_id); }
    if (status) { sql += ' AND o.status = ?'; params.push(status); }
    sql += ' ORDER BY o.scheduled_at ASC';
    let classes = db.prepare(sql).all(...params);
    classes = classes.filter((item) => canAccessClass(req.user, item));
    classes = classes.map(autoUpdateStatus);
    res.json(classes);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id', (req, res) => {
  try {
    let oc = db.prepare(`
      SELECT o.*, s.name as subject_name, c.name as class_name, u.name as teacher_name
      FROM online_classes o
      LEFT JOIN subjects s ON o.subject_id = s.id
      LEFT JOIN classes c ON o.class_id = c.id
      LEFT JOIN users u ON o.teacher_id = u.id
      WHERE o.id = ?
    `).get(req.params.id);
    if (!oc) return res.status(404).json({ error: 'Aula online não encontrada' });
    if (!canAccessClass(req.user, oc)) return res.status(404).json({ error: 'Aula online não encontrada' });
    oc = autoUpdateStatus(oc);
    res.json(oc);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/', teachingStaff, (req, res) => {
  try {
    const { title, subject_id, class_id, teacher_id, scheduled_at, duration, meeting_url, description } = req.body;
    if (!teacher_id) return res.status(400).json({ error: 'Professor moderador é obrigatório' });
    if (req.user.role === USER_ROLES.PROFESSOR && Number(teacher_id) !== Number(req.user.id)) return res.status(403).json({ error: 'Professor só pode criar aulas próprias' });
    const result = db.prepare(`
      INSERT INTO online_classes (title, subject_id, class_id, teacher_id, scheduled_at, duration, meeting_url, description)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(title, subject_id, class_id, teacher_id, scheduled_at, duration || 60, meeting_url, description || null);
    const onlineClass = db.prepare('SELECT * FROM online_classes WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(onlineClass);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put('/:id', teachingStaff, (req, res) => {
  try {
    const onlineClass = db.prepare('SELECT * FROM online_classes WHERE id = ?').get(req.params.id);
    if (!onlineClass) return res.status(404).json({ error: 'Aula online não encontrada' });
    if (!canAccessClass(req.user, onlineClass) || (req.user.role === USER_ROLES.PROFESSOR && Number(onlineClass.teacher_id) !== Number(req.user.id))) return res.status(404).json({ error: 'Aula online não encontrada' });
    if (req.user.role === USER_ROLES.PROFESSOR && req.body.teacher_id !== undefined && Number(req.body.teacher_id) !== Number(req.user.id)) return res.status(403).json({ error: 'Professor não pode transferir a moderação da aula' });
    const fields = ['title','subject_id','class_id','teacher_id','scheduled_at','duration','meeting_url','status','description'];
    const updates = [];
    const values = [];
    for (const f of fields) {
      if (req.body[f] !== undefined) { updates.push(`${f} = ?`); values.push(req.body[f]); }
    }
    if (updates.length === 0) return res.status(400).json({ error: 'Nenhum campo para atualizar' });
    values.push(req.params.id);
    db.prepare(`UPDATE online_classes SET ${updates.join(', ')} WHERE id = ?`).run(...values);
    const updated = db.prepare('SELECT * FROM online_classes WHERE id = ?').get(req.params.id);
    res.json(updated);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id', managers, (req, res) => {
  try {
    const onlineClass = db.prepare('SELECT * FROM online_classes WHERE id = ?').get(req.params.id);
    if (!onlineClass) return res.status(404).json({ error: 'Aula online não encontrada' });
    db.prepare('DELETE FROM online_class_messages WHERE online_class_id = ?').run(req.params.id);
    db.prepare('DELETE FROM online_class_materials WHERE online_class_id = ?').run(req.params.id);
    db.prepare('DELETE FROM online_class_attendance WHERE online_class_id = ?').run(req.params.id);
    db.prepare('DELETE FROM online_classes WHERE id = ?').run(req.params.id);
    res.json({ message: 'Aula online removida com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/attendance', (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass)) return res.status(404).json({ error: 'Aula online não encontrada' });
    const classId = req.params.id;
    const studentId = req.user.role === USER_ROLES.ALUNO
      ? db.prepare('SELECT id FROM students WHERE user_id = ? AND class_id = ?').get(req.user.id, onlineClass.class_id)?.id
      : req.body.student_id;
    if (!studentId || ![...TEACHING_ROLES, USER_ROLES.ALUNO].includes(req.user.role)) return res.status(403).json({ error: 'Acesso negado' });
    const student = db.prepare('SELECT id, class_id FROM students WHERE id = ?').get(studentId);
    if (!student || Number(student.class_id) !== Number(onlineClass.class_id)) return res.status(403).json({ error: 'Aluno não pertence à turma desta aula' });
    const existing = db.prepare(
      'SELECT id FROM online_class_attendance WHERE online_class_id = ? AND student_id = ?'
    ).get(classId, studentId);
    if (existing) {
      return res.status(409).json({ error: 'Presença já registrada para este aluno nesta aula' });
    }
    const result = db.prepare(`
      INSERT INTO online_class_attendance (online_class_id, student_id, joined_at, left_at)
      VALUES (?, ?, ?, ?)
    `).run(classId, studentId, req.user.role === USER_ROLES.ALUNO ? new Date().toISOString() : (req.body.joined_at || new Date().toISOString()), req.user.role === USER_ROLES.ALUNO ? null : (req.body.left_at || null));
    const record = db.prepare('SELECT * FROM online_class_attendance WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(record);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/messages', (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass)) return res.status(404).json({ error: 'Aula online não encontrada' });
    const messages = db.prepare(`
      SELECT m.*, u.name as user_name
      FROM online_class_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.online_class_id = ?
      ORDER BY m.created_at ASC
    `).all(req.params.id);
    res.json(messages);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/messages', (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass)) return res.status(404).json({ error: 'Aula online não encontrada' });
    const { message } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ error: 'Mensagem é obrigatória' });
    const result = db.prepare(`
      INSERT INTO online_class_messages (online_class_id, user_id, message)
      VALUES (?, ?, ?)
    `).run(req.params.id, req.user.id, message.trim());
    const msg = db.prepare(`
      SELECT m.*, u.name as user_name
      FROM online_class_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(result.lastInsertRowid);
    const io = req.app.get('io');
    if (io) io.to(`aula-${req.params.id}`).emit('chat:message', msg);
    res.status(201).json(msg);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/:id/materials', (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass)) return res.status(404).json({ error: 'Aula online não encontrada' });
    const materials = db.prepare(
      'SELECT * FROM online_class_materials WHERE online_class_id = ? ORDER BY created_at ASC'
    ).all(req.params.id);
    res.json(materials);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/:id/materials', teachingStaff, (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass) || (req.user.role === USER_ROLES.PROFESSOR && Number(onlineClass.teacher_id) !== Number(req.user.id))) return res.status(404).json({ error: 'Aula online não encontrada' });
    const { title, url } = req.body;
    if (!title || !url) return res.status(400).json({ error: 'Título e URL são obrigatórios' });
    const result = db.prepare(`
      INSERT INTO online_class_materials (online_class_id, title, url)
      VALUES (?, ?, ?)
    `).run(req.params.id, title.trim(), url.trim());
    const material = db.prepare('SELECT * FROM online_class_materials WHERE id = ?').get(result.lastInsertRowid);
    res.status(201).json(material);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete('/:id/materials/:materialId', teachingStaff, (req, res) => {
  try {
    const onlineClass = loadClass(req.params.id);
    if (!canAccessClass(req.user, onlineClass) || (req.user.role === USER_ROLES.PROFESSOR && Number(onlineClass.teacher_id) !== Number(req.user.id))) return res.status(404).json({ error: 'Aula online não encontrada' });
    const material = db.prepare(
      'SELECT * FROM online_class_materials WHERE id = ? AND online_class_id = ?'
    ).get(req.params.materialId, req.params.id);
    if (!material) return res.status(404).json({ error: 'Material não encontrado' });
    db.prepare('DELETE FROM online_class_materials WHERE id = ?').run(req.params.materialId);
    res.json({ message: 'Material removido com sucesso' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

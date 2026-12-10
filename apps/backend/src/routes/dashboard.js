const express = require('express');
const db = require('../database/connection');
const { auth } = require('../middleware/auth');

const router = express.Router();

router.use(auth);

router.get('/stats', (req, res) => {
  try {
    const totalStudents = db.prepare("SELECT COUNT(*) as count FROM students").get().count;
    const totalClasses = db.prepare("SELECT COUNT(*) as count FROM classes WHERE active = 1").get().count;
    const totalTeachers = db.prepare("SELECT COUNT(*) as count FROM teachers").get().count;
    const pendingAssessments = db.prepare("SELECT COUNT(*) as count FROM assessments WHERE status = 'pendente'").get().count;

    const attendanceStats = db.prepare(`
      SELECT status, COUNT(*) as count FROM attendance GROUP BY status
    `).all();
    const totalAttendance = attendanceStats.reduce((sum, s) => sum + s.count, 0);
    const presentCount = attendanceStats.find(s => s.status === 'presente')?.count || 0;
    const attendanceRate = totalAttendance > 0 ? ((presentCount / totalAttendance) * 100).toFixed(2) : 0;

    const upcomingAssessments = db.prepare(`
      SELECT a.*, s.name as subject_name, c.name as class_name
      FROM assessments a
      LEFT JOIN subjects s ON a.subject_id = s.id
      LEFT JOIN classes c ON a.class_id = c.id
      WHERE a.due_date >= date('now')
      ORDER BY a.due_date ASC
      LIMIT 5
    `).all();

    const recentAnnouncements = db.prepare(`
      SELECT a.*, u.name as author_name
      FROM announcements a
      LEFT JOIN users u ON a.author_id = u.id
      ORDER BY a.created_at DESC
      LIMIT 5
    `).all();

    res.json({
      total_students: totalStudents,
      total_classes: totalClasses,
      total_teachers: totalTeachers,
      pending_assessments: pendingAssessments,
      attendance_rate: parseFloat(attendanceRate),
      upcoming_assessments: upcomingAssessments,
      recent_announcements: recentAnnouncements,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

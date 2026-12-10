require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { offlineRecoveryConfig } = require('./config/offlineRecovery');

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const http = require('http');
const { Server } = require('socket.io');
const { MANAGEMENT_ROLES, USER_ROLES } = require('@pj-02/contracts');
const db = require('./database/connection');
const { verifyAccessToken } = require('./middleware/auth');

const { initSchema } = require('./database/schema');
const { seedData } = require('./database/seed');
const { masterKey, renewExpiredCycles } = require('./services/offlineRecovery');

const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const classesRoutes = require('./routes/classes');
const subjectsRoutes = require('./routes/subjects');
const studentsRoutes = require('./routes/students');
const teachersRoutes = require('./routes/teachers');
const lessonPlansRoutes = require('./routes/lessonPlans');
const assessmentsRoutes = require('./routes/assessments');
const gradesRoutes = require('./routes/grades');
const attendanceRoutes = require('./routes/attendance');
const assignmentsRoutes = require('./routes/assignments');
const onlineClassesRoutes = require('./routes/onlineClasses');
const announcementsRoutes = require('./routes/announcements');
const messagesRoutes = require('./routes/messages');
const notificationsRoutes = require('./routes/notifications');
const reportsRoutes = require('./routes/reports');
const dashboardRoutes = require('./routes/dashboard');
const settingsRoutes = require('./routes/settings');

const app = express();
const server = http.createServer(app);
const PORT = Number(process.env.PORT || 3001);
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

if (!Number.isInteger(PORT) || PORT < 1 || PORT > 65535) {
  throw new Error('PORT deve ser um número entre 1 e 65535');
}

if (offlineRecoveryConfig.enabled) masterKey();

const io = new Server(server, {
  cors: { origin: allowedOrigins }
});

io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (!token) return next(new Error('Não autenticado'));

  try {
    const claims = verifyAccessToken(token);
    const user = db.prepare('SELECT id, role, active, session_version FROM users WHERE id = ?').get(claims.id);
    if (!user || !user.active || user.role !== claims.role || user.session_version !== claims.sv) return next(new Error('Não autenticado'));
    socket.data.user = user;
    socket.data.sessionVersion = claims.sv;
    next();
  } catch {
    next(new Error('Não autenticado'));
  }
});

app.set('io', io);

io.on('connection', (socket) => {
  socket.use((packet, next) => {
    const current = db.prepare('SELECT active, session_version FROM users WHERE id = ?').get(socket.data.user.id);
    if (!current?.active || current.session_version !== socket.data.sessionVersion) {
      socket.disconnect(true);
      return next(new Error('Sessão expirada'));
    }
    return next();
  });
  socket.on('join:aula', (aulaId) => {
    const onlineClass = db.prepare('SELECT id, class_id, teacher_id FROM online_classes WHERE id = ?').get(aulaId);
    const user = socket.data.user;
    if (!onlineClass || !user) return;

    let canJoin = MANAGEMENT_ROLES.includes(user.role);
    if (user.role === USER_ROLES.PROFESSOR) canJoin = onlineClass.teacher_id === user.id;
    if (user.role === USER_ROLES.ALUNO) {
      canJoin = Boolean(db.prepare('SELECT id FROM students WHERE user_id = ? AND class_id = ?').get(user.id, onlineClass.class_id));
    }
    if (user.role === USER_ROLES.RESPONSAVEL) {
      canJoin = Boolean(db.prepare(`
        SELECT s.id FROM students s JOIN guardians g ON s.guardian_id = g.id
        WHERE g.user_id = ? AND s.class_id = ?
      `).get(user.id, onlineClass.class_id));
    }
    if (canJoin) socket.join(`aula-${onlineClass.id}`);
  });
  socket.on('leave:aula', (aulaId) => {
    if (/^\d+$/.test(String(aulaId))) socket.leave(`aula-${aulaId}`);
  });
});

app.use(cors({ origin: allowedOrigins }));
app.use(morgan('dev'));
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/classes', classesRoutes);
app.use('/api/subjects', subjectsRoutes);
app.use('/api/students', studentsRoutes);
app.use('/api/teachers', teachersRoutes);
app.use('/api/lesson-plans', lessonPlansRoutes);
app.use('/api/assessments', assessmentsRoutes);
app.use('/api/grades', gradesRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/online-classes', onlineClassesRoutes);
app.use('/api/announcements', announcementsRoutes);
app.use('/api/messages', messagesRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/settings', settingsRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

initSchema();
seedData();
renewExpiredCycles();
setInterval(renewExpiredCycles, 24 * 60 * 60 * 1000).unref();
setInterval(() => {
  for (const socket of io.sockets.sockets.values()) {
    const current = db.prepare('SELECT active, session_version FROM users WHERE id = ?').get(socket.data.user?.id);
    if (!current?.active || current.session_version !== socket.data.sessionVersion) socket.disconnect(true);
  }
}, 30 * 1000).unref();

server.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});

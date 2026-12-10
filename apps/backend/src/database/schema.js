const db = require('./connection');
const { ROLE_VALUES } = require('@pj-02/contracts');

function initSchema() {
  const allowedRoles = ROLE_VALUES.map((role) => `'${role}'`).join(',');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN (${allowedRoles})),
      avatar TEXT,
      active INTEGER DEFAULT 1,
      session_version INTEGER NOT NULL DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      grade TEXT,
      year INTEGER,
      period TEXT,
      max_students INTEGER DEFAULT 40,
      active INTEGER DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT,
      code TEXT UNIQUE,
      workload INTEGER,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS class_subjects (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      class_id INTEGER REFERENCES classes(id) ON DELETE CASCADE,
      subject_id INTEGER REFERENCES subjects(id) ON DELETE CASCADE,
      teacher_id INTEGER REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
      enrollment TEXT UNIQUE,
      birth_date TEXT,
      guardian_id INTEGER
    );

    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      specialization TEXT
    );

    CREATE TABLE IF NOT EXISTS guardians (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      phone TEXT,
      relationship TEXT
    );

    CREATE TABLE IF NOT EXISTS lesson_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER,
      subject_id INTEGER,
      class_id INTEGER,
      period_type TEXT,
      title TEXT,
      objectives TEXT,
      skills TEXT,
      content TEXT,
      methodology TEXT,
      resources TEXT,
      evaluation TEXT,
      observations TEXT,
      date TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      type TEXT CHECK(type IN ('prova_objetiva','prova_discursiva','trabalho','participacao','atividade','comportamento')),
      subject_id INTEGER,
      class_id INTEGER,
      teacher_id INTEGER,
      weight REAL DEFAULT 1,
      max_score REAL DEFAULT 10,
      due_date TEXT,
      status TEXT DEFAULT 'pendente',
      description TEXT,
      questions_json TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      assessment_id INTEGER,
      score REAL,
      feedback TEXT,
      status TEXT DEFAULT 'pendente',
      submitted_at TEXT,
      graded_at TEXT
    );

    CREATE TABLE IF NOT EXISTS attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      class_id INTEGER,
      subject_id INTEGER,
      date TEXT,
      status TEXT CHECK(status IN ('presente','ausente','justificado','atrasado')),
      observation TEXT
    );

    CREATE TABLE IF NOT EXISTS assignments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      description TEXT,
      subject_id INTEGER,
      class_id INTEGER,
      teacher_id INTEGER,
      due_date TEXT,
      type TEXT,
      status TEXT DEFAULT 'aberto',
      file_url TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS assignment_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      assignment_id INTEGER,
      student_id INTEGER,
      content TEXT,
      file_url TEXT,
      submitted_at TEXT DEFAULT CURRENT_TIMESTAMP,
      score REAL,
      feedback TEXT,
      status TEXT DEFAULT 'pendente'
    );

    CREATE TABLE IF NOT EXISTS online_classes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      subject_id INTEGER,
      class_id INTEGER,
      teacher_id INTEGER,
      scheduled_at TEXT,
      duration INTEGER DEFAULT 60,
      meeting_url TEXT,
      status TEXT DEFAULT 'agendada',
      description TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS online_class_attendance (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      online_class_id INTEGER,
      student_id INTEGER,
      joined_at TEXT,
      left_at TEXT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_attendance_unique
      ON online_class_attendance(online_class_id, student_id);

    CREATE TABLE IF NOT EXISTS online_class_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      online_class_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS online_class_materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      online_class_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      url TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS announcements (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT,
      content TEXT,
      author_id INTEGER,
      target_role TEXT,
      target_class_id INTEGER,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_id INTEGER,
      receiver_id INTEGER,
      subject TEXT,
      content TEXT,
      read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      title TEXT,
      content TEXT,
      type TEXT,
      read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS academic_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      subject_id INTEGER,
      period TEXT,
      descriptive_report TEXT,
      teacher_notes TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS system_settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      setting_key TEXT UNIQUE NOT NULL,
      setting_value TEXT,
      setting_type TEXT DEFAULT 'string',
      description TEXT,
      category TEXT DEFAULT 'geral',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      role TEXT NOT NULL,
      permission TEXT NOT NULL,
      allowed INTEGER DEFAULT 1,
      UNIQUE(role, permission)
    );

    CREATE TABLE IF NOT EXISTS user_preferences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
      preference_key TEXT NOT NULL,
      preference_value TEXT,
      UNIQUE(user_id, preference_key)
    );
  `);

  if (!db.prepare('PRAGMA table_info(users)').all().some((column) => column.name === 'session_version')) {
    db.exec('ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0');
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS recovery_cycles (
      id TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      starts_on TEXT NOT NULL,
      ends_before TEXT NOT NULL,
      code_length INTEGER NOT NULL DEFAULT 8,
      code_validity_days INTEGER NOT NULL DEFAULT 1,
      encrypted_secret TEXT NOT NULL,
      identity_name TEXT NOT NULL,
      identity_email TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_recovery_cycles_user ON recovery_cycles(user_id, revoked_at, ends_before);
    CREATE TABLE IF NOT EXISTS recovery_codes (
      cycle_id TEXT NOT NULL REFERENCES recovery_cycles(id) ON DELETE CASCADE,
      day TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      counter INTEGER NOT NULL DEFAULT 0,
      used_at TEXT,
      PRIMARY KEY(cycle_id, day)
    );
    CREATE TABLE IF NOT EXISTS recovery_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      identity_hash TEXT NOT NULL,
      ip_hash TEXT NOT NULL,
      attempted_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_recovery_attempts_time ON recovery_attempts(attempted_at);
    CREATE INDEX IF NOT EXISTS idx_recovery_attempts_identity ON recovery_attempts(identity_hash, attempted_at);
    CREATE INDEX IF NOT EXISTS idx_recovery_attempts_ip ON recovery_attempts(ip_hash, attempted_at);
    CREATE TABLE IF NOT EXISTS password_reset_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      used_at INTEGER,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS recovery_audit (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      event TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  if (!db.prepare('PRAGMA table_info(recovery_codes)').all().some((column) => column.name === 'counter')) {
    db.exec('ALTER TABLE recovery_codes ADD COLUMN counter INTEGER NOT NULL DEFAULT 0');
  }
  if (!db.prepare('PRAGMA table_info(recovery_cycles)').all().some((column) => column.name === 'code_length')) {
    db.exec('ALTER TABLE recovery_cycles ADD COLUMN code_length INTEGER NOT NULL DEFAULT 8');
  }
  if (!db.prepare('PRAGMA table_info(recovery_cycles)').all().some((column) => column.name === 'code_validity_days')) {
    db.exec('ALTER TABLE recovery_cycles ADD COLUMN code_validity_days INTEGER NOT NULL DEFAULT 1');
  }

  console.log('Schema initialized successfully');
}

module.exports = { initSchema };

const db = require('./connection');
const { ROLE_VALUES, USER_ROLES } = require('@pj-02/contracts');

function initSchema() {
  const allowedRoles = [...ROLE_VALUES, USER_ROLES.ARCHIVED].map((role) => `'${role}'`).join(',');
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

    CREATE INDEX IF NOT EXISTS idx_grades_student_assessment_latest
      ON grades(student_id, assessment_id, graded_at DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_grades_assessment_student_latest
      ON grades(assessment_id, student_id, graded_at DESC, id DESC);

    -- Existing databases may contain legacy duplicate rows, so retain them and
    -- enforce parent/status/score integrity for future writes with triggers.
    CREATE TRIGGER IF NOT EXISTS grades_validate_insert
    BEFORE INSERT ON grades
    BEGIN
      SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM students WHERE id = NEW.student_id)
        THEN RAISE(ABORT, 'Aluno da nota não encontrado') END;
      SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM assessments WHERE id = NEW.assessment_id)
        THEN RAISE(ABORT, 'Avaliação da nota não encontrada') END;
      SELECT CASE WHEN NEW.status IS NULL OR NEW.status NOT IN ('pendente', 'aprovado', 'reprovado')
        THEN RAISE(ABORT, 'Situação da nota inválida') END;
      SELECT CASE WHEN EXISTS (
        SELECT 1 FROM assessments assessment
        JOIN students student ON student.id = NEW.student_id
        WHERE assessment.id = NEW.assessment_id
          AND assessment.class_id IS NOT NULL
          AND student.class_id != assessment.class_id
      ) THEN RAISE(ABORT, 'Aluno não pertence à turma desta avaliação') END;
      SELECT CASE WHEN EXISTS (
        SELECT 1 FROM grades existing
        WHERE existing.student_id = NEW.student_id AND existing.assessment_id = NEW.assessment_id
      ) THEN RAISE(ABORT, 'Já existe uma nota para este aluno e avaliação') END;
      SELECT CASE WHEN NEW.score IS NOT NULL AND (NEW.score < 0 OR NEW.score > (SELECT max_score FROM assessments WHERE id = NEW.assessment_id))
        THEN RAISE(ABORT, 'Nota fora do intervalo permitido') END;
      SELECT CASE WHEN NEW.score IS NULL AND NEW.status != 'pendente'
        THEN RAISE(ABORT, 'Nota sem valor deve permanecer pendente') END;
    END;

    CREATE TRIGGER IF NOT EXISTS grades_validate_update
    BEFORE UPDATE ON grades
    BEGIN
      SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM students WHERE id = NEW.student_id)
        THEN RAISE(ABORT, 'Aluno da nota não encontrado') END;
      SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM assessments WHERE id = NEW.assessment_id)
        THEN RAISE(ABORT, 'Avaliação da nota não encontrada') END;
      SELECT CASE WHEN NEW.status IS NULL OR NEW.status NOT IN ('pendente', 'aprovado', 'reprovado')
        THEN RAISE(ABORT, 'Situação da nota inválida') END;
      SELECT CASE WHEN EXISTS (
        SELECT 1 FROM assessments assessment
        JOIN students student ON student.id = NEW.student_id
        WHERE assessment.id = NEW.assessment_id
          AND assessment.class_id IS NOT NULL
          AND student.class_id != assessment.class_id
      ) THEN RAISE(ABORT, 'Aluno não pertence à turma desta avaliação') END;
      SELECT CASE WHEN EXISTS (
        SELECT 1 FROM grades existing
        WHERE existing.student_id = NEW.student_id AND existing.assessment_id = NEW.assessment_id
          AND existing.id != OLD.id
          AND (NEW.student_id != OLD.student_id OR NEW.assessment_id != OLD.assessment_id)
      ) THEN RAISE(ABORT, 'Já existe uma nota para este aluno e avaliação') END;
      SELECT CASE WHEN NEW.score IS NOT NULL AND (NEW.score < 0 OR NEW.score > (SELECT max_score FROM assessments WHERE id = NEW.assessment_id))
        THEN RAISE(ABORT, 'Nota fora do intervalo permitido') END;
      SELECT CASE WHEN NEW.score IS NULL AND NEW.status != 'pendente'
        THEN RAISE(ABORT, 'Nota sem valor deve permanecer pendente') END;
    END;

    CREATE TRIGGER IF NOT EXISTS grades_delete_with_student
    AFTER DELETE ON students
    BEGIN
      DELETE FROM grades WHERE student_id = OLD.id;
    END;

    CREATE TRIGGER IF NOT EXISTS grades_delete_with_assessment
    AFTER DELETE ON assessments
    BEGIN
      DELETE FROM grades WHERE assessment_id = OLD.id;
    END;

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
  const ensureColumn = (table, name, definition) => {
    if (!db.prepare(`PRAGMA table_info(${table})`).all().some((column) => column.name === name)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
    }
  };
  ensureColumn('teachers', 'name', 'TEXT');
  ensureColumn('assessments', 'completion_managed', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('teachers', 'email', 'TEXT');
  ensureColumn('teachers', 'cpf', 'TEXT');
  ensureColumn('teachers', 'birth_date', 'TEXT');
  ensureColumn('teachers', 'phone', 'TEXT');
  ensureColumn('teachers', 'address', 'TEXT');
  ensureColumn('teachers', 'employee_number', 'TEXT');
  ensureColumn('teachers', 'admission_date', 'TEXT');
  ensureColumn('teachers', 'employment_type', 'TEXT');
  ensureColumn('teachers', 'weekly_workload', 'INTEGER');
  ensureColumn('teachers', 'education', 'TEXT');
  ensureColumn('teachers', 'degree', 'TEXT');
  ensureColumn('teachers', 'employment_status', "TEXT NOT NULL DEFAULT 'active'");
  ensureColumn('teachers', 'photo_mime', 'TEXT');
  ensureColumn('teachers', 'photo_data', 'BLOB');
  ensureColumn('teachers', 'updated_at', 'TEXT');
  ensureColumn('users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  ensureColumn('users', 'last_login_at', 'TEXT');
  ensureColumn('users', 'deleted_at', 'TEXT');

  const usersSchema = db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'users'").get()?.sql || '';
  if (/['\"]responsavel['\"]/i.test(usersSchema)) {
    const roleList = [...ROLE_VALUES, USER_ROLES.ARCHIVED].map((role) => `'${role}'`).join(',');
    db.pragma('foreign_keys = OFF');
    try {
      db.transaction(() => {
        db.exec(`
          CREATE TABLE users_migration (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN (${roleList})),
            avatar TEXT,
            active INTEGER DEFAULT 1,
            session_version INTEGER NOT NULL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            must_change_password INTEGER NOT NULL DEFAULT 0,
            last_login_at TEXT,
            deleted_at TEXT
          );
          INSERT INTO users_migration (id,name,email,password,role,avatar,active,session_version,created_at,must_change_password,last_login_at,deleted_at)
          SELECT id,name,email,password,
            CASE WHEN role = 'responsavel' THEN 'archived' ELSE role END,
            avatar,
            CASE WHEN role = 'responsavel' THEN 0 ELSE active END,
            session_version + CASE WHEN role = 'responsavel' THEN 1 ELSE 0 END,
            created_at,must_change_password,last_login_at,deleted_at
          FROM users;
          DROP TABLE users;
          ALTER TABLE users_migration RENAME TO users;
        `);
      })();
    } finally {
      db.pragma('foreign_keys = ON');
    }
    const violations = db.pragma('foreign_key_check');
    if (violations.length) throw new Error(`Migração de usuários encontrou ${violations.length} vínculo(s) inválido(s)`);
  }
  db.prepare("DELETE FROM role_permissions WHERE role = 'responsavel'").run();
  db.exec(`
    UPDATE teachers SET name = (SELECT name FROM users WHERE users.id = teachers.user_id)
      WHERE name IS NULL AND user_id IS NOT NULL;
    UPDATE teachers SET email = (SELECT email FROM users WHERE users.id = teachers.user_id)
      WHERE email IS NULL AND user_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teachers_email ON teachers(email) WHERE email IS NOT NULL AND email <> '';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teachers_user_id ON teachers(user_id) WHERE user_id IS NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teachers_cpf ON teachers(cpf) WHERE cpf IS NOT NULL AND cpf <> '';
    CREATE UNIQUE INDEX IF NOT EXISTS idx_teachers_employee_number ON teachers(employee_number) WHERE employee_number IS NOT NULL AND employee_number <> '';

    CREATE TABLE IF NOT EXISTS teacher_specializations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      specialization TEXT NOT NULL,
      UNIQUE(teacher_id, specialization)
    );
    CREATE TABLE IF NOT EXISTS teacher_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      shift TEXT NOT NULL,
      start_time TEXT,
      end_time TEXT,
      CHECK(start_time IS NULL OR end_time IS NULL OR start_time < end_time),
      UNIQUE(teacher_id, day_of_week, shift, start_time, end_time)
    );
    CREATE TABLE IF NOT EXISTS teacher_academic_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE,
      class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
      academic_year INTEGER NOT NULL,
      workload INTEGER,
      shift TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active','inactive')),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT,
      UNIQUE(teacher_id, subject_id, class_id, academic_year)
    );
    CREATE TABLE IF NOT EXISTS teacher_link_schedules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      link_id INTEGER NOT NULL REFERENCES teacher_academic_links(id) ON DELETE CASCADE,
      day_of_week INTEGER NOT NULL CHECK(day_of_week BETWEEN 0 AND 6),
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      CHECK(start_time < end_time),
      UNIQUE(link_id, day_of_week, start_time, end_time)
    );
    CREATE TABLE IF NOT EXISTS teacher_documents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size INTEGER NOT NULL,
      content BLOB NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS teacher_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      teacher_id INTEGER NOT NULL REFERENCES teachers(id) ON DELETE CASCADE,
      actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
      event TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_teacher_links_class ON teacher_academic_links(class_id, subject_id, status);
    INSERT OR IGNORE INTO teacher_specializations (teacher_id, specialization)
      SELECT id, specialization FROM teachers WHERE specialization IS NOT NULL AND trim(specialization) <> '';
    INSERT OR IGNORE INTO teacher_academic_links (teacher_id, subject_id, class_id, academic_year, workload, shift, status)
      SELECT t.id, cs.subject_id, cs.class_id, COALESCE(c.year, strftime('%Y','now')), s.workload, c.period, 'active'
      FROM teachers t JOIN class_subjects cs ON cs.teacher_id = t.user_id
      JOIN classes c ON c.id = cs.class_id JOIN subjects s ON s.id = cs.subject_id
      WHERE cs.subject_id IS NOT NULL;
  `);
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

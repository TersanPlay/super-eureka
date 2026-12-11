const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const db = require('../database/connection');
const { auth, authorize } = require('../middleware/auth');
const { USER_ROLES } = require('@pj-02/contracts');
const { revokeCycles, rotateCycle } = require('../services/offlineRecovery');
const { requireValidEmail, normalizeEmail } = require('../services/emailValidation');

const router = express.Router();
router.use(auth, authorize(USER_ROLES.ADMIN, USER_ROLES.COORDENACAO));

function clean(value) {
  return typeof value === 'string' ? value.trim() : value;
}

function validCpf(value) {
  if (!value) return true;
  const digits = String(value).replace(/\D/g, '');
  if (!/^\d{11}$/.test(digits) || /^(\d)\1+$/.test(digits)) return false;
  const check = (length) => {
    const sum = digits.slice(0, length).split('').reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const remainder = (sum * 10) % 11;
    return (remainder === 10 ? 0 : remainder) === Number(digits[length]);
  };
  return check(9) && check(10);
}

function validationError(fieldErrors) {
  const error = new Error('Revise os campos destacados.');
  error.fieldErrors = fieldErrors;
  return error;
}

function validateProfile(body, currentId = null) {
  const fieldErrors = {};
  const name = clean(body.name);
  const email = normalizeEmail(body.email);
  if (!name || name.length < 2 || name.length > 120) fieldErrors.name = 'Informe o nome completo (2 a 120 caracteres).';
  if (body.cpf && !validCpf(body.cpf)) fieldErrors.cpf = 'Informe um CPF válido.';
  const digits = body.cpf ? String(body.cpf).replace(/\D/g, '') : '';
  if (email) {
    const duplicateUser = db.prepare('SELECT id FROM users WHERE lower(email) = ? AND (? IS NULL OR id <> ?)').get(email, body.user_id || null, body.user_id || null);
    const duplicateTeacher = db.prepare('SELECT id FROM teachers WHERE lower(email) = ? AND (? IS NULL OR id <> ?)').get(email, currentId, currentId);
    if (duplicateUser || duplicateTeacher) fieldErrors.email = 'Este email já está em uso.';
  }
  if (digits) {
    const duplicate = db.prepare('SELECT id FROM teachers WHERE cpf = ? AND (? IS NULL OR id <> ?)').get(digits, currentId, currentId);
    if (duplicate) fieldErrors.cpf = 'Este CPF já está cadastrado.';
  }
  const employeeNumber = clean(body.employee_number);
  if (employeeNumber) {
    const duplicate = db.prepare('SELECT id FROM teachers WHERE employee_number = ? AND (? IS NULL OR id <> ?)').get(employeeNumber, currentId, currentId);
    if (duplicate) fieldErrors.employee_number = 'Esta matrícula funcional já está cadastrada.';
  }
  const workload = body.weekly_workload;
  if (workload !== '' && workload != null && (!Number.isInteger(Number(workload)) || Number(workload) < 1 || Number(workload) > 60)) {
    fieldErrors.weekly_workload = 'A carga horária deve ficar entre 1 e 60 horas.';
  }
  if (Object.keys(fieldErrors).length) throw validationError(fieldErrors);
  return { name, email, cpf: digits || null, employeeNumber: employeeNumber || null };
}

function getTeacher(id, includePrivate = true) {
  const teacher = db.prepare(`
    SELECT t.*, COALESCE(t.name, u.name) AS name, COALESCE(t.email, u.email) AS email,
      u.active AS account_active, u.role AS account_role, u.must_change_password
    FROM teachers t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?
  `).get(id);
  if (!teacher) return null;
  teacher.specializations = db.prepare('SELECT specialization FROM teacher_specializations WHERE teacher_id = ? ORDER BY specialization').all(id).map((row) => row.specialization);
  teacher.availability = db.prepare('SELECT day_of_week, shift, start_time, end_time FROM teacher_availability WHERE teacher_id = ? ORDER BY day_of_week, start_time').all(id);
  teacher.links = db.prepare(`
    SELECT l.*, s.name AS subject_name, s.code AS subject_code, c.name AS class_name, c.grade, c.period AS class_period
    FROM teacher_academic_links l JOIN subjects s ON s.id = l.subject_id JOIN classes c ON c.id = l.class_id
    WHERE l.teacher_id = ? ORDER BY l.academic_year DESC, c.name, s.name
  `).all(id).map((link) => ({ ...link, schedule: db.prepare('SELECT day_of_week, start_time, end_time FROM teacher_link_schedules WHERE link_id = ? ORDER BY day_of_week, start_time').all(link.id) }));
  teacher.documents = db.prepare('SELECT id, filename, mime_type, size, created_at FROM teacher_documents WHERE teacher_id = ? ORDER BY created_at DESC').all(id);
  teacher.history = db.prepare('SELECT id, actor_user_id, event, snapshot_json, created_at FROM teacher_history WHERE teacher_id = ? ORDER BY id DESC LIMIT 50').all(id);
  if (includePrivate && teacher.photo_data) teacher.photo = `data:${teacher.photo_mime};base64,${teacher.photo_data.toString('base64')}`;
  delete teacher.photo_data;
  delete teacher.photo_mime;
  return teacher;
}

function conflictsWithExisting(teacherId, link, linkId, day, slot) {
  const rows = db.prepare(`
    SELECT l.id, l.class_id, l.academic_year, l.shift, s.day_of_week, s.start_time, s.end_time
    FROM teacher_academic_links l JOIN teacher_link_schedules s ON s.link_id = l.id
    WHERE l.status = 'active' AND l.academic_year = ? AND l.id <> ?
      AND (l.teacher_id = ? OR l.class_id = ?) AND s.day_of_week = ?
  `).all(Number(link.academic_year), linkId || -1, teacherId || -1, Number(link.class_id), Number(day));
  return rows.some((row) => slot.start_time < row.end_time && slot.end_time > row.start_time);
}

async function saveTeacher(body, id, actorId) {
  const existing = id ? db.prepare('SELECT * FROM teachers WHERE id = ?').get(id) : null;
  if (id && !existing) throw Object.assign(new Error('Professor não encontrado.'), { status: 404 });
  const linkedUser = existing?.user_id ? db.prepare('SELECT id, email FROM users WHERE id = ?').get(existing.user_id) : null;
  const submittedEmail = normalizeEmail(body.email);
  if (linkedUser && submittedEmail && submittedEmail !== linkedUser.email.toLowerCase()) {
    throw validationError({ email: 'Altere o email de acesso pela aba Acesso ao sistema.' });
  }
  const profileBody = existing && linkedUser
    ? { ...body, email: linkedUser.email, user_id: linkedUser.id }
    : { ...body, user_id: null };
  const accountEnabled = !id && Boolean(body.account_enabled);
  const currentEmail = normalizeEmail(linkedUser?.email || existing?.email);
  const canonicalEmail = normalizeEmail(profileBody.email);
  const matchingAccount = accountEnabled
    ? db.prepare('SELECT id,role FROM users WHERE lower(email)=? AND deleted_at IS NULL').get(canonicalEmail)
    : null;
  const linkedExistingAccount = matchingAccount?.role === USER_ROLES.PROFESSOR
    && !db.prepare('SELECT 1 FROM teachers WHERE user_id=?').get(matchingAccount.id)
    ? matchingAccount
    : null;
  if (!currentEmail || canonicalEmail !== currentEmail) {
    const emailValidation = await requireValidEmail(db, profileBody.email, {
      excludeUserId: linkedUser?.id || null,
      excludeTeacherId: existing?.id || null,
      allowProfessorLink: accountEnabled,
    });
    profileBody.email = emailValidation.email;
  }
  const data = validateProfile(profileBody, id);
  const linkRows = Array.isArray(body.links) ? body.links : [];
  const specialties = Array.isArray(body.specializations) ? [...new Set(body.specializations.map(clean).filter(Boolean))] : [];
  const availability = Array.isArray(body.availability) ? body.availability : [];
  const invalidAvailability = availability.some((slot) => !Number.isInteger(Number(slot.day_of_week))
    || Number(slot.day_of_week) < 0 || Number(slot.day_of_week) > 6
    || !['morning', 'afternoon', 'evening', 'custom'].includes(slot.shift)
    || (Boolean(slot.start_time) !== Boolean(slot.end_time))
    || (slot.start_time && (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.start_time)
      || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.end_time) || slot.start_time >= slot.end_time)));
  if (invalidAvailability) throw validationError({ availability: 'Confira o dia, turno e período de cada disponibilidade.' });
  const validatedLinks = linkRows.map((link, index) => {
    const classId = Number(link.class_id);
    const subjectId = Number(link.subject_id);
    const year = Number(link.academic_year);
    if (!Number.isInteger(classId) || !Number.isInteger(subjectId) || !Number.isInteger(year)) {
      throw validationError({ links: `Complete disciplina, turma e ano no vínculo ${index + 1}.` });
    }
    if (!db.prepare('SELECT id FROM classes WHERE id = ?').get(classId) || !db.prepare('SELECT id FROM subjects WHERE id = ?').get(subjectId)) {
      throw validationError({ links: `A turma ou disciplina do vínculo ${index + 1} não existe.` });
    }
    const schedule = Array.isArray(link.schedule) ? link.schedule : [];
    for (const slot of schedule) {
      if (!Number.isInteger(Number(slot.day_of_week)) || Number(slot.day_of_week) < 0 || Number(slot.day_of_week) > 6 || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.start_time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.end_time) || slot.start_time >= slot.end_time) {
        throw validationError({ links: `Horário inválido no vínculo ${index + 1}.` });
      }
    }
    return { ...link, class_id: classId, subject_id: subjectId, academic_year: year, schedule };
  });

  const insert = db.transaction(() => {
    let userId = existing?.user_id || null;
    let temporaryPassword = null;
    if (accountEnabled) {
      if (linkedExistingAccount) {
        userId = linkedExistingAccount.id;
        db.prepare('UPDATE users SET name=? WHERE id=?').run(data.name, userId);
      } else {
        const manualPassword = typeof body.password === 'string' ? body.password : '';
        const confirmPassword = typeof body.confirm_password === 'string' ? body.confirm_password : '';
        const auto = Boolean(body.auto_generate_password);
        if (!auto && (manualPassword.length < 12 || manualPassword.length > 128 || manualPassword !== confirmPassword)) {
          throw validationError({ password: 'Use uma senha de 12 a 128 caracteres e confirme-a.' });
        }
        const providedTemporaryPassword = typeof body.generated_password === 'string' ? body.generated_password : '';
        if (auto && providedTemporaryPassword && !/^[A-Za-z0-9_-]{24}$/.test(providedTemporaryPassword)) {
          throw validationError({ password: 'Gere novamente a senha temporária para continuar.' });
        }
        temporaryPassword = auto ? (providedTemporaryPassword || crypto.randomBytes(18).toString('base64url')) : null;
        const password = auto ? temporaryPassword : manualPassword;
        const result = db.prepare('INSERT INTO users (name,email,password,role,active,must_change_password) VALUES (?,?,?, ?,1,?)')
          .run(data.name, data.email, bcrypt.hashSync(password, 12), USER_ROLES.PROFESSOR, auto ? 1 : 0);
        userId = Number(result.lastInsertRowid);
      }
    }

    if (id && userId) db.prepare('UPDATE users SET name = ? WHERE id = ?').run(data.name, userId);

    const values = [userId, data.name, data.email, data.cpf, body.birth_date || null, clean(body.phone) || null,
      clean(body.address) || null, data.employeeNumber, body.admission_date || null, clean(body.employment_type) || null,
      body.weekly_workload ? Number(body.weekly_workload) : null, clean(body.education) || null, clean(body.degree) || null,
      ['active', 'inactive', 'away', 'leave'].includes(body.employment_status) ? body.employment_status : 'active',
      clean(specialties[0]) || null, new Date().toISOString()];
    let teacherId = id;
    if (id) {
      db.prepare(`UPDATE teachers SET user_id=?,name=?,email=?,cpf=?,birth_date=?,phone=?,address=?,employee_number=?,admission_date=?,employment_type=?,weekly_workload=?,education=?,degree=?,employment_status=?,specialization=?,updated_at=? WHERE id=?`).run(...values, id);
    } else {
      teacherId = Number(db.prepare(`INSERT INTO teachers (user_id,name,email,cpf,birth_date,phone,address,employee_number,admission_date,employment_type,weekly_workload,education,degree,employment_status,specialization,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(...values).lastInsertRowid);
    }

    db.prepare('DELETE FROM teacher_specializations WHERE teacher_id = ?').run(teacherId);
    const addSpecialization = db.prepare('INSERT OR IGNORE INTO teacher_specializations (teacher_id,specialization) VALUES (?,?)');
    specialties.forEach((specialization) => addSpecialization.run(teacherId, specialization));
    db.prepare('DELETE FROM teacher_availability WHERE teacher_id = ?').run(teacherId);
    const addAvailability = db.prepare('INSERT INTO teacher_availability (teacher_id,day_of_week,shift,start_time,end_time) VALUES (?,?,?,?,?)');
    availability.forEach((slot) => {
      if (Number.isInteger(Number(slot.day_of_week)) && Number(slot.day_of_week) >= 0 && Number(slot.day_of_week) <= 6 && ['morning','afternoon','evening','custom'].includes(slot.shift)) {
        addAvailability.run(teacherId, Number(slot.day_of_week), slot.shift, slot.start_time || null, slot.end_time || null);
      }
    });

    const priorLinks = db.prepare('SELECT * FROM teacher_academic_links WHERE teacher_id = ?').all(teacherId);
    db.prepare("UPDATE teacher_academic_links SET status = 'inactive', updated_at = CURRENT_TIMESTAMP WHERE teacher_id = ?").run(teacherId);
    const findLink = db.prepare('SELECT id FROM teacher_academic_links WHERE teacher_id=? AND subject_id=? AND class_id=? AND academic_year=?');
    const upsertLink = db.prepare(`INSERT INTO teacher_academic_links (teacher_id,subject_id,class_id,academic_year,workload,shift,status,updated_at)
      VALUES (?,?,?,?,?,?,?,CURRENT_TIMESTAMP) ON CONFLICT(teacher_id,subject_id,class_id,academic_year) DO UPDATE SET workload=excluded.workload,shift=excluded.shift,status=excluded.status,updated_at=CURRENT_TIMESTAMP`);
    for (const link of validatedLinks) {
      const status = link.status === 'inactive' ? 'inactive' : 'active';
      if (status === 'active') {
        const availabilityRows = db.prepare('SELECT * FROM teacher_availability WHERE teacher_id = ?').all(teacherId);
        const linkId = findLink.get(teacherId, link.subject_id, link.class_id, link.academic_year)?.id;
        const seenSlots = [];
        for (const slot of link.schedule) {
          if (seenSlots.some((other) => Number(other.day_of_week) === Number(slot.day_of_week) && slot.start_time < other.end_time && slot.end_time > other.start_time)
            || conflictsWithExisting(teacherId, link, linkId, slot.day_of_week, slot)) {
            throw validationError({ links: `Conflito de horário na turma ${link.class_id}, dia ${Number(slot.day_of_week) + 1}.` });
          }
          seenSlots.push(slot);
          const unavailable = availabilityRows.length && !availabilityRows.some((window) => window.day_of_week === Number(slot.day_of_week)
            && (window.shift === link.shift || window.shift === 'custom')
            && (!window.start_time || (slot.start_time >= window.start_time && slot.end_time <= window.end_time)));
          if (unavailable) throw validationError({ links: 'Um dos horários está fora da disponibilidade informada.' });
        }
      }
      upsertLink.run(teacherId, link.subject_id, link.class_id, link.academic_year, Number(link.workload) || null, clean(link.shift) || null, status);
      const linkId = findLink.get(teacherId, link.subject_id, link.class_id, link.academic_year).id;
      db.prepare('DELETE FROM teacher_link_schedules WHERE link_id = ?').run(linkId);
      const addSlot = db.prepare('INSERT INTO teacher_link_schedules (link_id,day_of_week,start_time,end_time) VALUES (?,?,?,?)');
      if (status === 'active') link.schedule.forEach((slot) => addSlot.run(linkId, Number(slot.day_of_week), slot.start_time, slot.end_time));
    }

    if (userId) {
      db.prepare('DELETE FROM class_subjects WHERE teacher_id = ?').run(userId);
      const activeLinks = db.prepare("SELECT subject_id,class_id FROM teacher_academic_links WHERE teacher_id=? AND status='active'").all(teacherId);
      const addLegacy = db.prepare('INSERT INTO class_subjects (class_id,subject_id,teacher_id) VALUES (?,?,?)');
      activeLinks.forEach((link) => addLegacy.run(link.class_id, link.subject_id, userId));
    }

    const currentProfile = getTeacher(teacherId);
    delete currentProfile.history;
    delete currentProfile.photo;
    db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
      .run(teacherId, actorId, id ? 'profile_updated' : 'profile_created', JSON.stringify(currentProfile));
    return { teacherId, temporaryPassword, linkedExistingAccount: Boolean(linkedExistingAccount) };
  });

  return insert();
}

router.get('/options', (req, res) => {
  res.json({
    classes: db.prepare('SELECT id,name,grade,year,period,active FROM classes ORDER BY year DESC,name').all(),
    subjects: db.prepare('SELECT id,name,code,workload FROM subjects ORDER BY name').all(),
    specializations: db.prepare('SELECT DISTINCT specialization FROM teacher_specializations ORDER BY specialization').all().map((row) => row.specialization),
  });
});

router.get('/', (req, res) => {
  try {
    res.json(db.prepare(`SELECT t.id,t.user_id,COALESCE(t.name,u.name) AS name,COALESCE(t.email,u.email) AS email,t.specialization,t.employment_status,t.employee_number,t.weekly_workload,u.active
      FROM teachers t LEFT JOIN users u ON u.id=t.user_id ORDER BY name`).all());
  } catch (error) { res.status(500).json({ error: 'Não foi possível carregar os professores.' }); }
});

router.get('/:id', (req, res) => {
  const teacher = getTeacher(req.params.id);
  if (!teacher) return res.status(404).json({ error: 'Professor não encontrado.' });
  return res.json(teacher);
});

router.patch('/:id/access', authorize(USER_ROLES.ADMIN), async (req, res) => {
  try {
    const body = req.body || {};
    if (body.confirmed !== true || typeof body.account_enabled !== 'boolean') {
      return res.status(400).json({ error: 'Confirme a alteração e informe se a conta deve ficar ativa.' });
    }
    const email = normalizeEmail(body.email);
    if (!email) return res.status(400).json({ error: 'Informe um email válido.' });
    if (body.reset_password !== undefined && typeof body.reset_password !== 'boolean') {
      return res.status(400).json({ error: 'A opção de redefinir a senha é inválida.' });
    }

    const teacherId = Number(req.params.id);
    const teacher = db.prepare(`SELECT t.id, t.user_id, t.name, t.email, u.id AS account_id,
      u.email AS account_email, u.active AS account_active, u.role AS account_role,u.deleted_at AS account_deleted_at
      FROM teachers t LEFT JOIN users u ON u.id = t.user_id WHERE t.id = ?`).get(teacherId);
    if (!teacher) return res.status(404).json({ error: 'Professor não encontrado.' });
    if (teacher.account_deleted_at) return res.status(409).json({ error: 'Esta conta foi excluída. Restaure-a pelo módulo Usuários antes de alterar o acesso.' });
    if (teacher.account_id && teacher.account_role !== USER_ROLES.PROFESSOR) {
      return res.status(409).json({ error: 'A conta vinculada não possui o perfil de professor.' });
    }

    const userId = teacher.account_id || null;
    const currentEmail = normalizeEmail(teacher.account_email || teacher.email);
    if (email !== currentEmail) {
      await requireValidEmail(db, email, { excludeUserId: userId, excludeTeacherId: teacherId });
    }

    const resetPassword = body.reset_password === true;
    const suppliedPassword = typeof body.generated_password === 'string' ? body.generated_password : '';
    if (body.generated_password !== undefined && typeof body.generated_password !== 'string') {
      return res.status(400).json({ error: 'A senha temporária informada é inválida.' });
    }
    if (suppliedPassword && !/^[A-Za-z0-9_-]{24}$/.test(suppliedPassword)) {
      return res.status(400).json({ error: 'Gere novamente a senha temporária para continuar.' });
    }
    if (resetPassword && !body.account_enabled) return res.status(400).json({ error: 'Ative a conta para definir uma nova senha temporária.' });
    if (userId && suppliedPassword && !resetPassword) {
      return res.status(400).json({ error: 'Confirme a redefinição de senha para usar a senha gerada.' });
    }

    let temporaryPassword = null;
    const nextActive = body.account_enabled ? 1 : 0;
    db.transaction(() => {
      if (userId) {
        const emailChanged = teacher.account_email.toLowerCase() !== email;
        const statusChanged = Number(teacher.account_active) !== nextActive;
        const currentUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
        if (resetPassword) temporaryPassword = suppliedPassword || crypto.randomBytes(18).toString('base64url');
        const passwordHash = temporaryPassword ? bcrypt.hashSync(temporaryPassword, 12) : null;
        const sessionIncrement = emailChanged || statusChanged || resetPassword ? 1 : 0;
        db.prepare(`UPDATE users SET email = ?, active = ?,
          password = COALESCE(?, password),
          must_change_password = CASE WHEN ? = 1 THEN 1 ELSE must_change_password END,
          session_version = session_version + ? WHERE id = ?`)
          .run(email, nextActive, passwordHash, resetPassword ? 1 : 0, sessionIncrement, userId);
        if (!nextActive) revokeCycles(userId, 'teacher_access_disabled');
        else if (emailChanged || statusChanged) rotateCycle({ ...currentUser, email, active: nextActive });
      } else if (body.account_enabled) {
        temporaryPassword = suppliedPassword || crypto.randomBytes(18).toString('base64url');
        const result = db.prepare(`INSERT INTO users (name, email, password, role, active, must_change_password)
          VALUES (?, ?, ?, ?, 1, 1)`).run(teacher.name, email, bcrypt.hashSync(temporaryPassword, 12), USER_ROLES.PROFESSOR);
        db.prepare('UPDATE teachers SET user_id = ? WHERE id = ?').run(Number(result.lastInsertRowid), teacherId);
      }

      db.prepare('UPDATE teachers SET email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?').run(email, teacherId);
      const snapshot = getTeacher(teacherId);
      delete snapshot.history;
      delete snapshot.photo;
      db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
        .run(teacherId, req.user.id, 'access_credentials_updated', JSON.stringify(snapshot));
    })();

    res.set('Cache-Control', 'no-store');
    return res.json({ teacher: getTeacher(teacherId), temporaryPassword });
  } catch (error) {
    if (error.emailValidation) return res.status(error.status).json({ error: error.message, emailValidation: error.emailValidation });
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Este email já está em uso.' });
    console.error('Falha ao atualizar acesso do professor:', error.message);
    return res.status(500).json({ error: 'Não foi possível atualizar o acesso do professor.' });
  }
});

router.post('/', async (req, res) => {
  try {
    const body = req.body || {};
    if (body.account_enabled && req.user.role !== USER_ROLES.ADMIN) {
      return res.status(403).json({ error: 'Somente um administrador pode criar uma conta de acesso para o professor.' });
    }
    const result = await saveTeacher(body, null, req.user.id);
    res.set('Cache-Control', 'no-store');
    return res.status(201).json({ teacher: getTeacher(result.teacherId), temporaryPassword: result.temporaryPassword, linkedExistingAccount: result.linkedExistingAccount });
  } catch (error) {
    if (error.emailValidation) return res.status(error.status).json({ error: error.message, emailValidation: error.emailValidation });
    if (error.fieldErrors) return res.status(400).json({ error: error.message, fieldErrors: error.fieldErrors });
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Email, CPF ou matrícula já cadastrado.' });
    return res.status(error.status || 500).json({ error: error.message || 'Não foi possível salvar o professor.' });
  }
});

router.put('/:id', async (req, res) => {
  try {
    const result = await saveTeacher(req.body || {}, Number(req.params.id), req.user.id);
    res.set('Cache-Control', 'no-store');
    return res.json({ teacher: getTeacher(result.teacherId), temporaryPassword: result.temporaryPassword, linkedExistingAccount: result.linkedExistingAccount });
  } catch (error) {
    if (error.emailValidation) return res.status(error.status).json({ error: error.message, emailValidation: error.emailValidation });
    if (error.fieldErrors) return res.status(400).json({ error: error.message, fieldErrors: error.fieldErrors });
    if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') return res.status(409).json({ error: 'Email, CPF ou matrícula já cadastrado.' });
    return res.status(error.status || 500).json({ error: error.message || 'Não foi possível salvar o professor.' });
  }
});

router.delete('/:id', (req, res) => {
  const teacher = db.prepare('SELECT user_id FROM teachers WHERE id = ?').get(req.params.id);
  if (!teacher) return res.status(404).json({ error: 'Professor não encontrado.' });
  if (teacher.user_id && req.user.role !== USER_ROLES.ADMIN) {
    return res.status(403).json({ error: 'Somente um administrador pode desativar o acesso da conta vinculada.' });
  }
  const deactivate = db.transaction(() => {
    if (teacher.user_id) db.prepare('UPDATE users SET active=0,session_version=session_version+1 WHERE id=?').run(teacher.user_id);
    if (teacher.user_id) db.prepare('DELETE FROM class_subjects WHERE teacher_id=?').run(teacher.user_id);
    db.prepare("UPDATE teacher_academic_links SET status='inactive',updated_at=CURRENT_TIMESTAMP WHERE teacher_id=?").run(req.params.id);
    db.prepare("UPDATE teachers SET employment_status='inactive',updated_at=CURRENT_TIMESTAMP WHERE id=?").run(req.params.id);
    db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
      .run(req.params.id, req.user.id, 'profile_deactivated', JSON.stringify(getTeacher(req.params.id)));
  });
  deactivate();
  return res.json({ message: 'Professor inativado. O histórico acadêmico foi preservado.' });
});

router.get('/:id/classes', (req, res) => {
  const classes = db.prepare(`SELECT DISTINCT c.* FROM classes c JOIN teacher_academic_links l ON l.class_id=c.id WHERE l.teacher_id=? AND l.status='active'
    UNION SELECT DISTINCT c.* FROM classes c JOIN class_subjects cs ON c.id=cs.class_id JOIN teachers t ON cs.teacher_id=t.user_id WHERE t.id=?`).all(req.params.id, req.params.id);
  return res.json(classes);
});

router.post('/:id/photo', express.raw({ type: 'application/octet-stream', limit: '2mb' }), (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Envie uma imagem.' });
  const mime = req.get('x-file-type');
  if (!['image/jpeg','image/png','image/webp'].includes(mime)) return res.status(415).json({ error: 'Use uma imagem JPG, PNG ou WebP.' });
  const validSignature = mime === 'image/jpeg' ? req.body[0] === 0xff && req.body[1] === 0xd8 && req.body[2] === 0xff
    : mime === 'image/png' ? req.body.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))
      : req.body.toString('ascii', 0, 4) === 'RIFF' && req.body.toString('ascii', 8, 12) === 'WEBP';
  if (!validSignature) return res.status(415).json({ error: 'O arquivo não corresponde ao tipo de imagem informado.' });
  const exists = db.prepare('SELECT id FROM teachers WHERE id=?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Professor não encontrado.' });
  const result = db.prepare('UPDATE teachers SET photo_mime=?,photo_data=?,updated_at=CURRENT_TIMESTAMP WHERE id=?').run(mime, req.body, req.params.id);
  db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
    .run(req.params.id, req.user.id, 'photo_updated', JSON.stringify({ mime_type: mime, size: req.body.length }));
  if (!result.changes) return res.status(404).json({ error: 'Professor não encontrado.' });
  return res.json({ message: 'Foto atualizada.' });
});

router.post('/:id/documents', express.raw({ type: 'application/octet-stream', limit: '8mb' }), (req, res) => {
  if (!Buffer.isBuffer(req.body) || req.body.length === 0) return res.status(400).json({ error: 'Envie um arquivo.' });
  const mime = req.get('x-file-type');
  if (!['application/pdf','image/jpeg','image/png'].includes(mime)) return res.status(415).json({ error: 'Use PDF, JPG ou PNG.' });
  const validSignature = mime === 'application/pdf' ? req.body.toString('ascii', 0, 5) === '%PDF-'
    : mime === 'image/jpeg' ? req.body[0] === 0xff && req.body[1] === 0xd8 && req.body[2] === 0xff
      : req.body.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]));
  if (!validSignature) return res.status(415).json({ error: 'O arquivo não corresponde ao tipo informado.' });
  const filename = String(req.get('x-file-name') || 'documento').replace(/[\\/\0-\x1f]/g, '').slice(0, 160) || 'documento';
  const exists = db.prepare('SELECT id FROM teachers WHERE id=?').get(req.params.id);
  if (!exists) return res.status(404).json({ error: 'Professor não encontrado.' });
  const result = db.prepare('INSERT INTO teacher_documents (teacher_id,filename,mime_type,size,content) VALUES (?,?,?,?,?)').run(req.params.id, filename, mime, req.body.length, req.body);
  db.prepare('INSERT INTO teacher_history (teacher_id,actor_user_id,event,snapshot_json) VALUES (?,?,?,?)')
    .run(req.params.id, req.user.id, 'document_added', JSON.stringify({ filename, mime_type: mime, size: req.body.length }));
  return res.status(201).json({ id: Number(result.lastInsertRowid), filename, mime_type: mime, size: req.body.length });
});

router.get('/:id/documents/:documentId', (req, res) => {
  const document = db.prepare('SELECT filename,mime_type,content FROM teacher_documents WHERE id=? AND teacher_id=?').get(req.params.documentId, req.params.id);
  if (!document) return res.status(404).json({ error: 'Documento não encontrado.' });
  res.set('Content-Type', document.mime_type).set('Content-Disposition', `attachment; filename="${encodeURIComponent(document.filename)}"`).set('Cache-Control', 'no-store');
  return res.send(document.content);
});

module.exports = router;

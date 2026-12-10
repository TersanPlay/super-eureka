const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const PDFDocument = require('pdfkit');
const db = require('../database/connection');
const { offlineRecoveryConfig: config } = require('../config/offlineRecovery');

const zone = config.timezone;
const formatter = new Intl.DateTimeFormat('en-US', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const invalidMessage = 'Não foi possível confirmar os dados de recuperação';

function assertEnabled() {
  if (!config.enabled) throw new Error('A recuperação offline está desativada');
}

function assertPdfEnabled() {
  assertEnabled();
  if (!config.pdfEnabled) throw new Error('A emissão de documentos de recuperação está desativada');
}

function masterKey() {
  const value = process.env.RECOVERY_MASTER_KEY || '';
  if (!/^[a-f\d]{64}$/i.test(value)) throw new Error('RECOVERY_MASTER_KEY deve conter 64 caracteres hexadecimais');
  return Buffer.from(value, 'hex');
}

function dayNow() {
  const parts = Object.fromEntries(formatter.formatToParts(new Date()).map((part) => [part.type, part.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function addYears(day, years = config.cycleValidityYears) {
  const [year, month, date] = day.split('-').map(Number);
  const targetYear = year + years;
  const lastDay = new Date(Date.UTC(targetYear, month, 0)).getUTCDate();
  const next = new Date(Date.UTC(targetYear, month - 1, Math.min(date, lastDay)));
  return next.toISOString().slice(0, 10);
}

function daysBetween(start, end) {
  const days = [];
  for (let cursor = new Date(`${start}T12:00:00Z`); cursor.toISOString().slice(0, 10) < end; cursor.setUTCDate(cursor.getUTCDate() + 1)) {
    days.push(cursor.toISOString().slice(0, 10));
  }
  return days;
}

function addDays(day, amount) {
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

function formatDate(day) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeZone: 'UTC' }).format(new Date(`${day}T12:00:00Z`));
}

function encrypt(secret) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', masterKey(), iv);
  const payload = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), payload]).toString('base64');
}

function decrypt(value) {
  const payload = Buffer.from(value, 'base64');
  const decipher = crypto.createDecipheriv('aes-256-gcm', masterKey(), payload.subarray(0, 12));
  decipher.setAuthTag(payload.subarray(12, 28));
  return Buffer.concat([decipher.update(payload.subarray(28)), decipher.final()]);
}

function codeFor(cycle, day, secret, counter = 0) {
  const message = JSON.stringify([cycle.user_id, cycle.identity_name, cycle.identity_email, day, cycle.id, counter]);
  const digest = crypto.createHmac('sha256', secret).update(message).digest();
  const length = cycle.code_length || config.codeLength;
  const modulus = 10n ** BigInt(length);
  return String(digest.readBigUInt64BE(0) % modulus).padStart(length, '0');
}

function hashCode(cycleId, day, code) {
  return crypto.createHmac('sha256', masterKey()).update(`${cycleId}:${day}:${code}`).digest('hex');
}

function audit(userId, event) {
  if (!config.auditLogEnabled) return;
  db.prepare('INSERT INTO recovery_audit (user_id, event) VALUES (?, ?)').run(userId, event);
}

function revokeCycles(userId, event = 'revoked') {
  const result = db.prepare('UPDATE recovery_cycles SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL').run(userId);
  db.prepare('DELETE FROM password_reset_sessions WHERE user_id = ?').run(userId);
  if (result.changes) audit(userId, event);
}

function priorCodes(cycle) {
  const used = new Set();
  const earlierCycles = db.prepare('SELECT * FROM recovery_cycles WHERE user_id = ? AND id <> ? ORDER BY starts_on DESC, created_at DESC LIMIT 1').all(cycle.user_id, cycle.id);
  for (const earlier of earlierCycles) {
    const earlierSecret = decrypt(earlier.encrypted_secret);
    const rows = db.prepare('SELECT day, counter FROM recovery_codes WHERE cycle_id = ?').all(earlier.id);
    for (const row of rows) used.add(codeFor(earlier, row.day, earlierSecret, row.counter));
  }
  return used;
}

function createCycle(user, start = dayNow()) {
  assertEnabled();
  masterKey();
  const end = addYears(start);
  const secret = crypto.randomBytes(32);
  const cycle = { id: crypto.randomUUID(), user_id: user.id, identity_name: user.name, identity_email: user.email, starts_on: start, ends_before: end, code_length: config.codeLength, code_validity_days: config.codeValidityDays };
  db.prepare('INSERT INTO recovery_cycles (id, user_id, starts_on, ends_before, code_length, code_validity_days, encrypted_secret, identity_name, identity_email) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(cycle.id, user.id, start, end, cycle.code_length, cycle.code_validity_days, encrypt(secret), user.name, user.email);
  const insert = db.prepare('INSERT INTO recovery_codes (cycle_id, day, code_hash, counter) VALUES (?, ?, ?, ?)');
  const used = priorCodes(cycle);
  for (const day of daysBetween(start, end)) {
    let counter = 0;
    let code;
    do { code = codeFor(cycle, day, secret, counter++); } while (used.has(code));
    used.add(code);
    insert.run(cycle.id, day, hashCode(cycle.id, day, code), counter - 1);
  }
  audit(user.id, 'cycle_created');
  return cycle;
}

function activeCycle(userId, day = dayNow()) {
  return db.prepare('SELECT * FROM recovery_cycles WHERE user_id = ? AND revoked_at IS NULL AND starts_on <= ? AND ends_before > ? ORDER BY starts_on DESC LIMIT 1').get(userId, day, day);
}

function nextCycle(userId, day = dayNow()) {
  return db.prepare('SELECT * FROM recovery_cycles WHERE user_id = ? AND revoked_at IS NULL AND starts_on > ? ORDER BY starts_on LIMIT 1').get(userId, day);
}

const ensureCycle = db.transaction((user) => {
  assertEnabled();
  masterKey();
  const today = dayNow();
  let cycle = activeCycle(user.id);
  const latestCycle = db.prepare('SELECT * FROM recovery_cycles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(user.id);
  const identityChanged = Boolean(latestCycle && (latestCycle.identity_name !== user.name || latestCycle.identity_email !== user.email));
  if ((cycle && (identityChanged || !user.active)) || (identityChanged && latestCycle)) revokeCycles(user.id, 'identity_changed_or_deactivated');
  if (cycle && (identityChanged || !user.active)) cycle = null;
  if (!user.active) return null;
  const existing = latestCycle;
  if (config.revokePreviousCycle) {
    db.prepare('UPDATE recovery_cycles SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL AND ends_before <= ?').run(user.id, today);
  }
  if (!config.autoRenewal) {
    const future = db.prepare('UPDATE recovery_cycles SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ? AND revoked_at IS NULL AND starts_on > ?').run(user.id, today);
    if (future.changes) audit(user.id, 'future_cycle_revoked_auto_renewal_disabled');
    if (!existing || identityChanged) return cycle || createCycle(user);
    return cycle || null;
  }
  cycle = activeCycle(user.id);
  return cycle || createCycle(user);
});

const ensureNextCycle = db.transaction((user) => {
  assertEnabled();
  if (!config.autoRenewal) return null;
  const current = ensureCycle(user);
  if (!current) return null;
  const noticeStart = new Date(`${current.ends_before}T12:00:00Z`);
  noticeStart.setUTCDate(noticeStart.getUTCDate() - config.renewalNoticeDays);
  if (dayNow() < noticeStart.toISOString().slice(0, 10)) return null;
  const existing = nextCycle(user.id);
  if (existing) return existing;
  return createCycle(user, current.ends_before);
});

const rotateCycle = db.transaction((user) => {
  if (!config.enabled) {
    revokeCycles(user.id, 'identity_changed_while_recovery_disabled');
    return null;
  }
  masterKey();
  revokeCycles(user.id, 'cycle_rotated');
  return createCycle(user);
});

const revokeCycleForIncident = db.transaction((user) => {
  assertEnabled();
  masterKey();
  const current = activeCycle(user.id);
  if (!current) throw new Error('Não há ciclo ativo para revogar');
  revokeCycles(user.id, 'cycle_revoked_lost_or_stolen_document');
  const replacement = createCycle(user);
  audit(user.id, 'cycle_reissued_after_emergency_revocation');
  return replacement;
});

const renewCycleNow = db.transaction((user) => {
  assertEnabled();
  masterKey();
  const current = activeCycle(user.id);
  const future = nextCycle(user.id);
  if (future) revokeCycles(user.id, 'future_cycle_replaced_by_manual_renewal');
  if (current) db.prepare('UPDATE recovery_cycles SET ends_before = ? WHERE id = ?').run(dayNow(), current.id);
  else revokeCycles(user.id, 'expired_cycle_renewed');
  const replacement = createCycle(user);
  audit(user.id, 'cycle_renewed_manually');
  return replacement;
});

function status(user) {
  if (!config.enabled) {
    return { available: false, enabled: false, autoRenewal: config.autoRenewal, revokePreviousCycle: config.revokePreviousCycle, auditLogEnabled: config.auditLogEnabled, hasDocument: false, cycleStatus: 'disabled', totalCodes: 0, usedCodes: 0, startsOn: null, endsBefore: null, nextRenewal: null, renewalNotice: false, nextDocumentAvailable: false, nextStartsOn: null, nextEndsBefore: null, timezone: zone, codeLength: config.codeLength, validityDays: config.codeValidityDays, pdfEnabled: config.pdfEnabled, pdfEncryption: config.pdfEncryption };
  }
  masterKey();
  ensureCycle(user);
  if (config.autoRenewal) ensureNextCycle(user);
  const cycle = activeCycle(user.id);
  const valid = Boolean(cycle && cycle.identity_name === user.name && cycle.identity_email === user.email);
  const next = valid ? nextCycle(user.id) : null;
  const noticeStart = valid ? new Date(`${cycle.ends_before}T12:00:00Z`) : null;
  if (noticeStart) noticeStart.setUTCDate(noticeStart.getUTCDate() - config.renewalNoticeDays);
  const renewalNotice = Boolean(noticeStart && dayNow() >= noticeStart.toISOString().slice(0, 10));
  const counts = valid ? db.prepare('SELECT COUNT(*) total, COUNT(used_at) used FROM recovery_codes WHERE cycle_id = ?').get(cycle.id) : { total: 0, used: 0 };
  const lastCycle = db.prepare('SELECT revoked_at, ends_before FROM recovery_cycles WHERE user_id = ? ORDER BY created_at DESC LIMIT 1').get(user.id);
  const cycleStatus = !valid ? (lastCycle?.revoked_at ? 'revoked' : lastCycle ? 'expired' : 'not_issued') : (renewalNotice ? 'renewal_due' : 'active');
  return { available: true, enabled: true, autoRenewal: config.autoRenewal, revokePreviousCycle: config.revokePreviousCycle, auditLogEnabled: config.auditLogEnabled, hasDocument: valid, cycleStatus, totalCodes: counts.total, usedCodes: counts.used, startsOn: valid ? cycle.starts_on : null, endsBefore: valid ? cycle.ends_before : null, nextRenewal: valid ? cycle.ends_before : null, renewalNotice, nextDocumentAvailable: Boolean(next), nextStartsOn: next?.starts_on || null, nextEndsBefore: next?.ends_before || null, timezone: zone, codeLength: valid ? cycle.code_length : config.codeLength, validityDays: valid ? cycle.code_validity_days : config.codeValidityDays, pdfEnabled: config.pdfEnabled, pdfEncryption: config.pdfEncryption };
}

function history(userId) {
  if (!config.enabled || !config.auditLogEnabled) return [];
  return db.prepare(`
    SELECT event, created_at AS createdAt
    FROM recovery_audit
    WHERE user_id = ?
    ORDER BY id DESC
    LIMIT 20
  `).all(userId);
}

function renderDocument(user, password, res, cycleChoice = 'current') {
  assertPdfEnabled();
  const cycle = cycleChoice === 'next' ? ensureNextCycle(user) : ensureCycle(user);
  if (!cycle) throw new Error('Próximo ciclo ainda não disponível');
  const cycleValidityDays = cycle.code_validity_days || config.codeValidityDays;
  const secret = decrypt(db.prepare('SELECT encrypted_secret FROM recovery_cycles WHERE id = ?').get(cycle.id).encrypted_secret);
  const pdfSecurity = config.pdfEncryption
    ? { userPassword: password, ownerPassword: crypto.randomBytes(24).toString('hex'), permissions: { printing: 'lowResolution' } }
    : {};
  const doc = new PDFDocument({ pdfVersion: '1.7ext3', bufferPages: true, size: 'A4', margin: 42, ...pdfSecurity });
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="codigos-recuperacao.pdf"', 'Cache-Control': 'no-store, private', Pragma: 'no-cache' });
  doc.pipe(res);
  const rows = db.prepare('SELECT day, counter FROM recovery_codes WHERE cycle_id = ? ORDER BY day').all(cycle.id);
  let month = '';
  let rowIndex = 0;
  let pageNumber = 0;
  let gridTop = 0;
  const pageContentEnds = [];
  const pageWidth = doc.page.width;
  const contentWidth = pageWidth - 84;
  const cellWidth = contentWidth / 4;
  const cellHeight = 52;
  const cycleId = `REC-${cycle.starts_on.slice(0, 4)}-${String(user.id).padStart(6, '0')}`;

  const drawPageHeading = () => {
    const iconX = 44;
    const iconY = 43;
    doc.save().lineWidth(1.5).strokeColor('#193b3a');
    doc.moveTo(iconX + 9, iconY).lineTo(iconX + 17, iconY + 4).lineTo(iconX + 16, iconY + 13)
      .bezierCurveTo(iconX + 15, iconY + 18, iconX + 11, iconY + 21, iconX + 9, iconY + 22)
      .bezierCurveTo(iconX + 6, iconY + 21, iconX + 2, iconY + 18, iconX + 1, iconY + 13)
      .lineTo(iconX, iconY + 4).closePath().stroke();
    doc.moveTo(iconX + 5, iconY + 11).lineTo(iconX + 8, iconY + 14).lineTo(iconX + 13, iconY + 8).stroke();
    doc.restore();
    doc.fillColor('#193b3a').font('Helvetica-Bold').fontSize(14).text('Códigos de recuperação de senha', 70, 43, { width: contentWidth - 28 });
    doc.fillColor('#0f766e').font('Helvetica').fontSize(8).text('DOCUMENTO INDIVIDUAL E CONFIDENCIAL', 70, 62);
    doc.strokeColor('#c9e2d9').lineWidth(0.8).moveTo(42, 79).lineTo(pageWidth - 42, 79).stroke();
    const top = 94;
    const leftWidth = contentWidth / 2 - 12;
    const rightX = 42 + contentWidth / 2 + 12;
    const fields = [
      ['Usuário', user.name, 42, top],
      ['Identificação do documento', cycleId, rightX, top],
      ['Início da vigência', formatDate(cycle.starts_on), 42, top + 34],
      ['Fim da vigência', formatDate(addDays(cycle.ends_before, -1)), rightX, top + 34],
      ['Email cadastrado', user.email, 42, top + 68],
      ['Fuso horário', zone, rightX, top + 68],
    ];
    for (const [label, value, x, y] of fields) {
      doc.fillColor('#66716e').font('Helvetica').fontSize(8).text(label, x, y, { width: leftWidth });
      doc.fillColor('#193b3a').font('Helvetica-Bold').fontSize(9).text(String(value), x, y + 11, { width: leftWidth });
    }
    doc.strokeColor('#c9e2d9').lineWidth(0.8).moveTo(42, top + 98).lineTo(pageWidth - 42, top + 98).stroke();
    return top + 108;
  };

  for (const row of rows) {
    if (row.day.slice(0, 7) !== month) {
      if (pageNumber > 0) pageContentEnds[pageNumber - 1] = gridTop + Math.ceil(rowIndex / 4) * cellHeight;
      month = row.day.slice(0, 7);
      if (pageNumber > 0) doc.addPage();
      pageNumber += 1;
      rowIndex = 0;
      let y = drawPageHeading();
      if (pageNumber === 1) {
        const priorDays = cycleValidityDays - 1;
        const validityHint = priorDays === 0
          ? 'A data impressa é o único dia válido para o código. Cada código pode ser usado uma vez.'
          : `A data impressa inicia a validade. Use cada código até a data “Válido até”; uma única vez. A extensão respeita o vencimento do ciclo (máximo de ${priorDays} dia(s) após a data impressa).`;
        doc.fillColor('#66716e').font('Helvetica').fontSize(8).text(validityHint, 42, y, { width: contentWidth });
        y = doc.y + 10;
      }
      doc.roundedRect(42, y, contentWidth, 25, 4).fill('#e9f1ee');
      const monthName = new Intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(`${row.day}T12:00:00Z`)).toLocaleUpperCase('pt-BR');
      doc.fillColor('#193b3a').font('Helvetica-Bold').fontSize(10).text(`${monthName} — ${row.day.slice(0, 4)}`, 42, y + 7, { width: contentWidth, align: 'center' });
      doc.y = y + 32;
      gridTop = doc.y;
    }
    const x = 42 + (rowIndex % 4) * cellWidth;
    const y = gridTop + Math.floor(rowIndex / 4) * cellHeight;
    const date = row.day.slice(8, 10) + '/' + row.day.slice(5, 7);
    doc.lineWidth(0.6).fillColor('#ffffff').strokeColor('#dce7e1').rect(x, y, cellWidth - 3, cellHeight - 3).fillAndStroke();
    doc.fillColor('#0f766e').font('Helvetica').fontSize(8).text(date, x + 4, y + 7, { width: cellWidth - 11, align: 'center' });
    doc.fillColor('#193b3a').font('Helvetica-Bold').fontSize(10).text(codeFor(cycle, row.day, secret, row.counter), x + 4, y + 21, { width: cellWidth - 11, align: 'center' });
    if (cycleValidityDays > 1) {
      const codeLastDay = addDays(row.day, cycleValidityDays - 1);
      const cycleLastDay = addDays(cycle.ends_before, -1);
      const validThrough = codeLastDay < cycleLastDay ? codeLastDay : cycleLastDay;
      doc.fillColor('#66716e').font('Helvetica').fontSize(6).text(`Válido até ${validThrough.slice(8, 10)}/${validThrough.slice(5, 7)}`, x + 3, y + 36, { width: cellWidth - 9, align: 'center' });
    }
    rowIndex += 1;
    if (rowIndex % 4 === 0 || row === rows[rows.length - 1]) doc.y = y + cellHeight;
  }
  if (pageNumber > 0) pageContentEnds[pageNumber - 1] = gridTop + Math.ceil(rowIndex / 4) * cellHeight;
  const range = doc.bufferedPageRange();
  for (let page = range.start; page < range.start + range.count; page += 1) {
    doc.switchToPage(page);
    const footerY = Math.min(pageContentEnds[page] + 14, doc.page.height - 104);
    doc.strokeColor('#c9e2d9').moveTo(42, footerY).lineTo(doc.page.width - 42, footerY).stroke();
    doc.fillColor('#0f766e').font('Helvetica-Bold').fontSize(7).text('ORIENTAÇÕES DE SEGURANÇA', 42, footerY + 9);
    const validityText = cycleValidityDays === 1
      ? 'Cada código vale somente na data impressa.'
      : `A data impressa inicia a validade; “Válido até” marca o último dia de uso, limitado ao vencimento do ciclo.`;
    doc.fillColor('#66716e').font('Helvetica').fontSize(7).text(`${validityText} Cada código pode ser usado uma única vez. Guarde este documento em local seguro e não compartilhe.`, 42, footerY + 21, { width: contentWidth });
    doc.fillColor('#66716e').fontSize(8).text(`Documento confidencial — Página ${page + 1} de ${range.count}`, 42, footerY + 39, { width: contentWidth, align: 'center' });
  }
  doc.end();
  audit(user.id, 'document_downloaded');
}

function identityHash(email) {
  return crypto.createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}

const verifyRecovery = db.transaction(({ name, email, code, ip }) => {
  if (!config.enabled) return { error: invalidMessage, status: 503 };
  const now = Date.now();
  const identity = identityHash(email);
  const ipHash = crypto.createHash('sha256').update(ip || '').digest('hex');
  const cutoff = now - config.lockoutMinutes * 60 * 1000;
  db.prepare('DELETE FROM recovery_attempts WHERE attempted_at < ?').run(cutoff);
  const limits = db.prepare('SELECT COUNT(*) total, SUM(CASE WHEN identity_hash = ? THEN 1 ELSE 0 END) identity_count, SUM(CASE WHEN ip_hash = ? THEN 1 ELSE 0 END) ip_count FROM recovery_attempts WHERE attempted_at >= ?').get(identity, ipHash, cutoff);
  if (limits.identity_count >= config.maxAttempts || limits.ip_count >= config.maxAttempts || limits.total >= 100) {
    audit(null, 'rate_limited');
    return { error: invalidMessage, status: 429 };
  }
  const user = db.prepare('SELECT * FROM users WHERE email = ? AND active = 1').get(email.trim().toLowerCase());
  const day = dayNow();
  const cycle = user && activeCycle(user.id, day);
  let matchedRow = null;
  if (cycle) {
    const validityDays = cycle.code_validity_days || config.codeValidityDays;
    for (let offset = 0; offset < validityDays; offset += 1) {
      const codeDay = addDays(day, -offset);
      const withinCycle = codeDay >= cycle.starts_on && codeDay < cycle.ends_before;
      const row = withinCycle && db.prepare('SELECT code_hash, used_at, day FROM recovery_codes WHERE cycle_id = ? AND day = ?').get(cycle.id, codeDay);
      const codeHasExpectedLength = code.length === (cycle.code_length || config.codeLength);
      const candidate = row && codeHasExpectedLength ? hashCode(cycle.id, codeDay, code) : crypto.createHash('sha256').update(code).digest('hex');
      const expected = row?.code_hash || '0'.repeat(64);
      const matches = crypto.timingSafeEqual(Buffer.from(candidate, 'hex'), Buffer.from(expected, 'hex'));
      if (row && codeHasExpectedLength && !row.used_at && matches) matchedRow = row;
    }
  }
  const valid = user && user.name.trim().toLocaleLowerCase('pt-BR') === name.trim().toLocaleLowerCase('pt-BR') && cycle && cycle.identity_name === user.name && cycle.identity_email === user.email && matchedRow;
  if (!valid) {
    db.prepare('INSERT INTO recovery_attempts (identity_hash, ip_hash, attempted_at) VALUES (?, ?, ?)').run(identity, ipHash, now);
    audit(user?.id || null, 'code_rejected');
    return { error: invalidMessage, status: 400 };
  }
  const resetToken = crypto.randomBytes(32).toString('base64url');
  db.prepare('UPDATE recovery_codes SET used_at = CURRENT_TIMESTAMP WHERE cycle_id = ? AND day = ? AND used_at IS NULL').run(cycle.id, matchedRow.day);
  db.prepare('INSERT INTO password_reset_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .run(crypto.createHash('sha256').update(resetToken).digest('hex'), user.id, now + config.sessionMinutes * 60 * 1000, now);
  audit(user.id, 'code_accepted');
  return { resetToken };
});

const resetPassword = db.transaction((resetToken, newPassword) => {
  if (!config.enabled) return false;
  const now = Date.now();
  const hash = crypto.createHash('sha256').update(resetToken).digest('hex');
  const session = db.prepare('SELECT * FROM password_reset_sessions WHERE token_hash = ?').get(hash);
  if (!session || session.used_at || session.expires_at <= now) return false;
  const user = db.prepare('SELECT id, active FROM users WHERE id = ?').get(session.user_id);
  if (!user?.active) return false;
  db.prepare('UPDATE users SET password = ?, session_version = session_version + 1 WHERE id = ?').run(bcrypt.hashSync(newPassword, 12), user.id);
  db.prepare('DELETE FROM password_reset_sessions WHERE user_id = ?').run(user.id);
  audit(user.id, 'password_reset');
  return true;
});

function renewExpiredCycles() {
  if (!config.enabled) return;
  if (!process.env.RECOVERY_MASTER_KEY) return;
  const users = db.prepare(`SELECT DISTINCT u.* FROM users u JOIN recovery_cycles c ON c.user_id = u.id WHERE u.active = 1 AND c.revoked_at IS NULL`).all();
  for (const user of users) {
    try { ensureCycle(user); ensureNextCycle(user); } catch (error) { console.error('Falha ao renovar ciclo de recuperação:', error.message); }
  }
}

module.exports = { masterKey, dayNow, zone, status, history, renderDocument, rotateCycle, renewCycleNow, revokeCycleForIncident, revokeCycles, verifyRecovery, resetPassword, renewExpiredCycles, audit, invalidMessage, config };

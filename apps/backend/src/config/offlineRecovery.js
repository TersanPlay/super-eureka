const DEFAULTS = Object.freeze({
  enabled: true,
  codeLength: 8,
  codeValidityDays: 1,
  cycleValidityYears: 1,
  autoRenewal: true,
  renewalNoticeDays: 30,
  revokePreviousCycle: true,
  maxAttempts: 5,
  lockoutMinutes: 30,
  sessionMinutes: 5,
  timezone: 'America/Belem',
  algorithm: 'HMAC-SHA256',
  pdfEnabled: true,
  pdfEncryption: true,
  auditLogEnabled: true,
});

function booleanValue(name, fallback) {
  const value = process.env[name];
  if (value === undefined || value.trim() === '') return fallback;
  if (value.trim().toLowerCase() === 'true') return true;
  if (value.trim().toLowerCase() === 'false') return false;
  throw new Error(`${name} deve ser true ou false`);
}

function integerValue(name, fallback, minimum, maximum) {
  const raw = process.env[name];
  if (raw === undefined || raw.trim() === '') return fallback;
  if (!/^\d+$/.test(raw.trim())) throw new Error(`${name} deve ser um número inteiro entre ${minimum} e ${maximum}`);
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} deve ser um número inteiro entre ${minimum} e ${maximum}`);
  }
  return value;
}

function stringValue(name, fallback) {
  const value = process.env[name];
  return value === undefined || value.trim() === '' ? fallback : value.trim();
}

function loadOfflineRecoveryConfig() {
  const config = Object.freeze({
    enabled: booleanValue('OFFLINE_RECOVERY_ENABLED', DEFAULTS.enabled),
    codeLength: integerValue('RECOVERY_CODE_LENGTH', DEFAULTS.codeLength, 8, 12),
    codeValidityDays: integerValue('RECOVERY_CODE_VALIDITY_DAYS', DEFAULTS.codeValidityDays, 1, 7),
    cycleValidityYears: integerValue('RECOVERY_CYCLE_VALIDITY_YEARS', DEFAULTS.cycleValidityYears, 1, 5),
    autoRenewal: booleanValue('RECOVERY_AUTO_RENEWAL', DEFAULTS.autoRenewal),
    renewalNoticeDays: integerValue('RECOVERY_RENEWAL_NOTICE_DAYS', DEFAULTS.renewalNoticeDays, 0, 180),
    revokePreviousCycle: booleanValue('RECOVERY_REVOKE_PREVIOUS_CYCLE', DEFAULTS.revokePreviousCycle),
    maxAttempts: integerValue('RECOVERY_MAX_ATTEMPTS', DEFAULTS.maxAttempts, 1, 100),
    lockoutMinutes: integerValue('RECOVERY_LOCKOUT_MINUTES', DEFAULTS.lockoutMinutes, 1, 1440),
    sessionMinutes: integerValue('RECOVERY_SESSION_MINUTES', DEFAULTS.sessionMinutes, 1, 60),
    timezone: stringValue('RECOVERY_TIMEZONE', DEFAULTS.timezone),
    algorithm: stringValue('RECOVERY_ALGORITHM', DEFAULTS.algorithm),
    pdfEnabled: booleanValue('RECOVERY_PDF_ENABLED', DEFAULTS.pdfEnabled),
    pdfEncryption: booleanValue('RECOVERY_PDF_ENCRYPTION', DEFAULTS.pdfEncryption),
    auditLogEnabled: booleanValue('RECOVERY_AUDIT_LOG_ENABLED', DEFAULTS.auditLogEnabled),
  });

  try {
    new Intl.DateTimeFormat('en-US', { timeZone: config.timezone });
  } catch {
    throw new Error('RECOVERY_TIMEZONE deve ser um fuso IANA válido');
  }
  if (config.algorithm !== 'HMAC-SHA256') {
    throw new Error('RECOVERY_ALGORITHM aceita somente HMAC-SHA256');
  }

  return config;
}

const offlineRecoveryConfig = loadOfflineRecoveryConfig();

module.exports = { DEFAULTS, offlineRecoveryConfig, loadOfflineRecoveryConfig };

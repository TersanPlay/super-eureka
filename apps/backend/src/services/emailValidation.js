const dns = require('node:dns').promises;
const { domainToASCII } = require('node:url');

const PROVIDER_DOMAINS = [
  'gmail.com', 'googlemail.com', 'outlook.com', 'outlook.com.br', 'hotmail.com',
  'hotmail.com.br', 'live.com', 'yahoo.com', 'yahoo.com.br', 'icloud.com',
  'me.com', 'proton.me', 'protonmail.com', 'uol.com.br', 'bol.com.br',
  'terra.com.br', 'icloud.com.br',
];

function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isValidEmailFormat(email) {
  if (!email || email.length > 254 || /\s/.test(email)) return false;
  const at = email.lastIndexOf('@');
  if (at < 1 || at > 64 || at === email.length - 1) return false;
  const local = email.slice(0, at);
  const domain = domainToASCII(email.slice(at + 1));
  if (!domain || domain.length > 253 || !domain.includes('.')) return false;
  if (local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  if (!/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)) return false;
  return domain.split('.').every((label) => label.length > 0 && label.length <= 63
    && /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/i.test(label));
}

function levenshtein(left, right) {
  const previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let row = 1; row <= left.length; row += 1) {
    let diagonal = previous[0];
    previous[0] = row;
    for (let column = 1; column <= right.length; column += 1) {
      const above = previous[column];
      previous[column] = Math.min(
        previous[column] + 1,
        previous[column - 1] + 1,
        diagonal + (left[row - 1] === right[column - 1] ? 0 : 1),
      );
      diagonal = above;
    }
  }
  return previous[right.length];
}

function suggestProvider(email) {
  const at = email.lastIndexOf('@');
  if (at < 1) return null;
  const local = email.slice(0, at);
  const domain = domainToASCII(email.slice(at + 1)).toLowerCase();
  let best = null;
  for (const provider of PROVIDER_DOMAINS) {
    const distance = levenshtein(domain, provider);
    const similarity = 1 - distance / Math.max(domain.length, provider.length);
    const maxDistance = provider.length <= 9 ? 1 : 2;
    if (distance > 0 && distance <= maxDistance && similarity >= 0.82 && (!best || distance < best.distance)) {
      best = { suggestion: `${local}@${provider}`, distance };
    }
  }
  return best?.suggestion || null;
}

const DNS_METHODS = {
  MX: 'resolveMx',
  A: 'resolve4',
  AAAA: 'resolve6',
  NS: 'resolveNs',
  SOA: 'resolveSoa',
};
const DNS_TYPES = { A: 1, NS: 2, SOA: 6, MX: 15, AAAA: 28 };

async function resolveDns(type, domain) {
  try {
    const records = await withTimeout(dns[DNS_METHODS[type]](domain), 1500);
    return { verified: true, rcode: 0, records };
  } catch (error) {
    if (error.code === 'ENODATA') return { verified: true, rcode: 0, records: [] };
    if (error.code === 'ENOTFOUND' || error.code === 'ENONAME') return { verified: true, rcode: 3, records: [] };
  }

  const resolvers = [
    (name) => `https://cloudflare-dns.com/dns-query?${new URLSearchParams({ name, type })}`,
    (name) => `https://dns.google/resolve?${new URLSearchParams({ name, type })}`,
  ];
  const dohResults = await Promise.allSettled(resolvers.map(async (makeUrl) => {
      const response = await fetch(makeUrl(domain), {
        headers: { Accept: 'application/dns-json' },
        signal: AbortSignal.timeout(3000),
        cache: 'no-store',
      });
      if (!response.ok) return null;
      const payload = await response.json();
      if (![0, 3].includes(payload.Status)) return null;
      const answers = (payload.Answer || []).filter((answer) => answer.type === DNS_TYPES[type]);
      return { verified: true, rcode: payload.Status, records: answers };
  }));
  const verified = dohResults.find((result) => result.status === 'fulfilled' && result.value);
  if (verified) return verified.value;
  return { verified: false, rcode: null, records: [] };
}

function mxExchange(record) {
  if (typeof record?.exchange === 'string') return record.exchange.replace(/\.$/, '');
  const data = String(record?.data || '');
  return data.replace(/^\d+\s+/, '').replace(/\.$/, '');
}

async function withTimeout(promise, timeoutMs) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(Object.assign(new Error('DNS lookup timed out'), { code: 'ETIMEOUT' })), timeoutMs);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function inspectDomain(domain) {
  const mx = await resolveDns('MX', domain);
  if (!mx.verified) return { exists: null, canReceiveEmail: null, verified: false };
  if (mx.rcode === 3) return { exists: false, canReceiveEmail: false, verified: true };
  if (mx.records.length) {
    if (mx.records.some((record) => mxExchange(record) === '')) return { exists: true, canReceiveEmail: false, verified: true };
    return { exists: true, canReceiveEmail: true, verified: true };
  }

  const records = await Promise.all(['A', 'AAAA', 'NS', 'SOA'].map((type) => resolveDns(type, domain)));
  const addressRecords = records.slice(0, 2);
  if (addressRecords.some((result) => result.verified && result.rcode === 0 && result.records.length)) {
    return { exists: true, canReceiveEmail: true, verified: true, implicitMx: true };
  }
  if (records.slice(2).some((result) => result.verified && result.rcode === 0 && result.records.length)) {
    return { exists: true, canReceiveEmail: false, verified: true };
  }
  if (records.every((result) => result.verified) && records.some((result) => result.rcode === 0)) {
    return { exists: true, canReceiveEmail: false, verified: true };
  }
  if (records.every((result) => result.verified && result.rcode === 3)) {
    return { exists: false, canReceiveEmail: false, verified: true };
  }
  return { exists: null, canReceiveEmail: null, verified: false };
}

function isDuplicate(db, email, { excludeUserId = null, excludeTeacherId = null } = {}) {
  const user = db.prepare('SELECT id FROM users WHERE lower(email) = ? AND (? IS NULL OR id <> ?) LIMIT 1')
    .get(email, excludeUserId, excludeUserId);
  const teacher = db.prepare("SELECT id FROM teachers WHERE lower(email) = ? AND email <> '' AND (? IS NULL OR id <> ?) LIMIT 1")
    .get(email, excludeTeacherId, excludeTeacherId);
  return Boolean(user || teacher);
}

async function inspectEmail(db, value, options = {}) {
  const email = normalizeEmail(value);
  const validFormat = isValidEmailFormat(email);
  if (!validFormat) {
    return { email, valid: false, validFormat: false, domainExists: false, canReceiveEmail: false, duplicate: false, suggestion: null, error: 'Informe um endereço de email válido.' };
  }

  const domain = domainToASCII(email.slice(email.lastIndexOf('@') + 1)).toLowerCase();
  const [dnsResult, duplicate] = await Promise.all([
    inspectDomain(domain),
    Promise.resolve(options.checkDuplicate === false ? false : isDuplicate(db, email, options)),
  ]);
  const linkableProfessor = Boolean(duplicate && options.allowProfessorLink && db.prepare(`
    SELECT u.id FROM users u WHERE lower(u.email)=? AND u.role='professor' AND u.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM teachers t WHERE t.user_id=u.id)
      AND NOT EXISTS (SELECT 1 FROM teachers t WHERE lower(t.email)=lower(u.email))
    LIMIT 1
  `).get(email));
  const suggestion = suggestProvider(email);
  const result = {
    email,
    validFormat: true,
    domainExists: dnsResult.exists,
    canReceiveEmail: dnsResult.canReceiveEmail,
    dnsVerified: dnsResult.verified,
    duplicate,
    linkableProfessor,
    suggestion,
    valid: dnsResult.verified && dnsResult.exists && dnsResult.canReceiveEmail && (!duplicate || linkableProfessor),
  };
  if (!dnsResult.verified) result.error = 'Não foi possível verificar o domínio agora. Tente novamente.';
  else if (!dnsResult.exists) result.error = 'O domínio do email não existe.';
  else if (!dnsResult.canReceiveEmail) result.error = 'O domínio não possui configuração para receber emails.';
  else if (duplicate && !linkableProfessor) result.error = 'Este email já está cadastrado.';
  if (linkableProfessor) result.warning = 'Uma conta Professor existente será vinculada e manterá a senha atual.';
  if (suggestion && suggestion.toLowerCase() !== email) {
    result.warning = `Confira se você quis dizer ${suggestion}.${linkableProfessor ? ' A conta Professor existente será vinculada e manterá a senha atual.' : ''}`;
  }
  return result;
}

function emailValidationError(result) {
  const error = new Error(result.error || 'Não foi possível validar o email.');
  error.status = !result.dnsVerified ? 503 : (result.duplicate ? 409 : 400);
  error.emailValidation = result;
  return error;
}

async function requireValidEmail(db, value, options = {}) {
  const result = await inspectEmail(db, value, options);
  if (!result.valid) throw emailValidationError(result);
  return result;
}

module.exports = { normalizeEmail, isValidEmailFormat, inspectEmail, requireValidEmail, emailValidationError };

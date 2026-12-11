const jwt = require('jsonwebtoken');
const db = require('../database/connection');
const { USER_ROLES } = require('@pj-02/contracts');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET || Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
  throw new Error('Configuração inválida: defina JWT_SECRET com pelo menos 32 bytes antes de iniciar o backend');
}

function verifyAccessToken(token) {
  return jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });
}

function createAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, role: user.role, name: user.name, sv: user.session_version },
    JWT_SECRET,
    { expiresIn: '24h', algorithm: 'HS256' }
  );
}

function auth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token não fornecido' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = verifyAccessToken(token);
    if (!Number.isInteger(Number(decoded.id))) {
      return res.status(401).json({ error: 'Token inválido ou expirado' });
    }
    const user = db.prepare('SELECT id, email, role, name, active, session_version, must_change_password, deleted_at FROM users WHERE id = ?').get(decoded.id);
    if (!user || !user.active || user.deleted_at || user.role === USER_ROLES.ARCHIVED || decoded.sv !== user.session_version || decoded.role !== user.role) {
      return res.status(401).json({ error: 'Conta indisponível' });
    }
    req.user = user;
    if (user.must_change_password && !['/me', '/change-password'].includes(req.path)) {
      return res.status(403).json({ error: 'Altere sua senha temporária antes de continuar.', code: 'PASSWORD_CHANGE_REQUIRED' });
    }
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token inválido ou expirado' });
  }
}

function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Não autenticado' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Acesso negado' });
    }
    next();
  };
}

module.exports = { auth, authorize, JWT_SECRET, verifyAccessToken, createAccessToken };

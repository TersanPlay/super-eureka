const Database = require('better-sqlite3');
const path = require('path');

const dbPath = process.env.PJ02_DB_PATH || path.join(__dirname, '..', '..', 'escola.db');
const db = new Database(dbPath);

// Enable WAL mode for better concurrency
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

module.exports = db;

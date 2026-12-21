const test = require('node:test');
const assert = require('node:assert/strict');
const Database = require('better-sqlite3');
const { createGradeService } = require('../src/services/gradeService');
const { latestGradeCondition } = require('../src/database/gradeQueries');

function createTestDatabase() {
  const db = new Database(':memory:');
  db.exec(`
    CREATE TABLE assessments (id INTEGER PRIMARY KEY, class_id INTEGER, max_score REAL, status TEXT DEFAULT 'pendente', completion_managed INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE students (id INTEGER PRIMARY KEY, class_id INTEGER);
    CREATE TABLE grades (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      assessment_id INTEGER,
      score REAL,
      feedback TEXT,
      status TEXT,
      submitted_at TEXT,
      graded_at TEXT
    );
    INSERT INTO assessments (id, class_id, max_score) VALUES (10, 2, 10);
    INSERT INTO students (id, class_id) VALUES (20, 2), (21, 3);
  `);
  return db;
}

test('batch save updates the existing student-assessment row and persists reprovado', () => {
  const db = createTestDatabase();
  try {
    const service = createGradeService(db);
    const payload = [{ student_id: 20, assessment_id: 10, score: 4, status: 'reprovado' }];

    const firstSave = service.saveGrades(payload);
    const secondSave = service.saveGrades(payload);
    const latest = db.prepare(`SELECT g.* FROM grades g WHERE ${latestGradeCondition('g')}`).get();

    assert.equal(firstSave.created, true);
    assert.equal(secondSave.created, false);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM grades').get().count, 1);
    assert.equal(latest.status, 'reprovado');
    assert.equal(latest.score, 4);
  } finally {
    db.close();
  }
});

test('latest-grade selection resolves duplicate legacy rows using the newest saved record', () => {
  const db = createTestDatabase();
  try {
    db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status, graded_at) VALUES
      (20, 10, 8, 'aprovado', '2026-01-01T10:00:00.000Z'),
      (20, 10, 4, 'reprovado', '2026-01-02T10:00:00.000Z')`).run();
    const latest = db.prepare(`SELECT g.* FROM grades g WHERE ${latestGradeCondition('g')}`).get();
    assert.equal(latest.status, 'reprovado');
    assert.equal(latest.score, 4);
  } finally {
    db.close();
  }
});

test('batch validation prevents out-of-class students and out-of-range scores', () => {
  const db = createTestDatabase();
  try {
    const service = createGradeService(db);
    assert.throws(
      () => service.saveGrades([{ student_id: 21, assessment_id: 10, score: 5, status: 'reprovado' }]),
      /Aluno não pertence à turma/
    );
    assert.throws(
      () => service.saveGrades([{ student_id: 20, assessment_id: 10, score: 11, status: 'reprovado' }]),
      /não pode ultrapassar 10/
    );
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM grades').get().count, 0);
  } finally {
    db.close();
  }
});

test('assessment finalizes only after every enrolled student has a terminal grade', () => {
  const db = createTestDatabase();
  try {
    db.prepare('INSERT INTO students (id, class_id) VALUES (22, 2)').run();
    const service = createGradeService(db);
    const first = service.saveGrades([{ student_id: 20, assessment_id: 10, score: 4, status: 'reprovado' }]);

    assert.equal(first.assessmentFinalized, false);
    assert.equal(db.prepare('SELECT status FROM assessments WHERE id = 10').get().status, 'pendente');

    const second = service.saveGrades([{ student_id: 22, assessment_id: 10, score: 8, status: 'aprovado' }]);
    assert.equal(second.assessmentFinalized, true);
    assert.equal(db.prepare('SELECT status FROM assessments WHERE id = 10').get().status, 'finalizada');

    const deleted = service.deleteGrade(second.rows[0].id);
    assert.equal(deleted.assessmentReopened, true);
    assert.equal(db.prepare('SELECT status FROM assessments WHERE id = 10').get().status, 'pendente');

    const finalSave = service.saveGrades([{ student_id: 22, assessment_id: 10, score: 8, status: 'aprovado' }]);
    assert.equal(finalSave.assessmentFinalized, true);
    assert.equal(db.prepare('SELECT status FROM assessments WHERE id = 10').get().status, 'finalizada');

    const reopened = service.saveGrades([{ student_id: 22, assessment_id: 10, score: null, status: 'pendente' }]);
    assert.equal(reopened.assessmentReopened, true);
    assert.equal(db.prepare('SELECT status FROM assessments WHERE id = 10').get().status, 'pendente');
  } finally {
    db.close();
  }
});

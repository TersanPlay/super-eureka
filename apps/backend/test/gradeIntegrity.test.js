const test = require('node:test');
const assert = require('node:assert/strict');

process.env.PJ02_DB_PATH = ':memory:';
const db = require('../src/database/connection');
const { initSchema } = require('../src/database/schema');

test('grade database rules enforce links, class membership, status, score and parent cleanup', () => {
  try {
    initSchema();
    const userId = db.prepare("INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, 'admin')")
      .run('Test Admin', 'grade-integrity@example.test', 'test-password').lastInsertRowid;
    const classId = db.prepare('INSERT INTO classes (name) VALUES (?)').run('Turma de teste').lastInsertRowid;
    const otherClassId = db.prepare('INSERT INTO classes (name) VALUES (?)').run('Outra turma').lastInsertRowid;
    const studentId = db.prepare('INSERT INTO students (user_id, class_id, enrollment) VALUES (?, ?, ?)')
      .run(userId, classId, 'TEST-001').lastInsertRowid;
    const assessmentId = db.prepare(`
      INSERT INTO assessments (title, type, class_id, max_score)
      VALUES ('Avaliação de teste', 'prova_objetiva', ?, 10)
    `).run(classId).lastInsertRowid;
    const secondAssessmentId = db.prepare(`
      INSERT INTO assessments (title, type, class_id, max_score)
      VALUES ('Segunda avaliação', 'prova_objetiva', ?, 10)
    `).run(classId).lastInsertRowid;
    const otherAssessmentId = db.prepare(`
      INSERT INTO assessments (title, type, class_id, max_score)
      VALUES ('Outra avaliação', 'prova_objetiva', ?, 10)
    `).run(otherClassId).lastInsertRowid;

    db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, 4, 'reprovado')`)
      .run(studentId, assessmentId);
    assert.throws(
      () => db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, 4, 'reprovado')`).run(studentId, assessmentId),
      /Já existe uma nota/
    );
    assert.throws(
      () => db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, 11, 'reprovado')`).run(studentId, otherAssessmentId),
      /não pertence à turma/
    );
    assert.throws(
      () => db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, 11, 'aprovado')`).run(studentId, secondAssessmentId),
      /Nota fora do intervalo/
    );
    assert.throws(
      () => db.prepare(`INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, NULL, 'aprovado')`).run(studentId, secondAssessmentId),
      /deve permanecer pendente/
    );

    db.exec('DROP TRIGGER grades_validate_insert');
    const legacyDuplicateId = db.prepare(`
      INSERT INTO grades (student_id, assessment_id, score, status) VALUES (?, ?, 5, 'aprovado')
    `).run(studentId, assessmentId).lastInsertRowid;
    db.prepare("UPDATE grades SET score = 4, status = 'reprovado' WHERE id = ?").run(legacyDuplicateId);
    assert.equal(db.prepare('SELECT status FROM grades WHERE id = ?').get(legacyDuplicateId).status, 'reprovado');

    db.prepare('DELETE FROM assessments WHERE id = ?').run(assessmentId);
    assert.equal(db.prepare('SELECT COUNT(*) AS count FROM grades WHERE assessment_id = ?').get(assessmentId).count, 0);
  } finally {
    db.close();
  }
});

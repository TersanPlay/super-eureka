const { latestGradeCondition } = require('../database/gradeQueries');

function createValidationError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeGrade(grade) {
  if (!grade || typeof grade !== 'object' || Array.isArray(grade)) {
    throw createValidationError('Cada nota deve ser um objeto válido');
  }

  const student_id = Number(grade.student_id);
  const assessment_id = Number(grade.assessment_id);
  const score = grade.score === '' || grade.score === undefined ? null : grade.score;
  const status = grade.status || (score === null ? 'pendente' : 'aprovado');
  if (!Number.isInteger(student_id) || student_id <= 0 || !Number.isInteger(assessment_id) || assessment_id <= 0) {
    throw createValidationError('Aluno e avaliação são obrigatórios');
  }
  if (!['pendente', 'aprovado', 'reprovado'].includes(status)) {
    throw createValidationError('Situação da nota inválida');
  }
  if (score !== null && (typeof score !== 'number' || !Number.isFinite(score) || score < 0)) {
    throw createValidationError('A nota deve ser um número igual ou maior que zero');
  }
  if (score === null && status !== 'pendente') {
    throw createValidationError('Uma nota sem valor deve permanecer pendente');
  }

  return {
    student_id,
    assessment_id,
    score,
    feedback: grade.feedback == null || grade.feedback === '' ? null : String(grade.feedback),
    status,
    submitted_at: grade.submitted_at || null,
  };
}

function createGradeService(db) {
  function synchronizeAssessmentCompletion(assessment) {
    const getRosterCount = db.prepare('SELECT COUNT(*) AS count FROM students WHERE class_id = ?');
    const getCompleteCount = db.prepare(`
      SELECT COUNT(*) AS count
      FROM students roster
      WHERE roster.class_id = ?
        AND EXISTS (
          SELECT 1 FROM grades current_grade
          WHERE current_grade.student_id = roster.id
            AND current_grade.assessment_id = ?
            AND current_grade.score IS NOT NULL
            AND current_grade.status IN ('aprovado', 'reprovado')
            AND ${latestGradeCondition('current_grade')}
        )
    `);
    const rosterCount = assessment.class_id ? getRosterCount.get(assessment.class_id).count : 0;
    const completeCount = assessment.class_id
      ? getCompleteCount.get(assessment.class_id, assessment.id).count
      : 0;
    const isComplete = rosterCount > 0 && rosterCount === completeCount;

    if (isComplete && !['finalizada', 'concluida'].includes(assessment.status)) {
      db.prepare("UPDATE assessments SET status = 'finalizada', completion_managed = 1 WHERE id = ?")
        .run(assessment.id);
      return { finalized: true, reopened: false };
    }
    if (!isComplete && assessment.completion_managed === 1) {
      db.prepare("UPDATE assessments SET status = 'pendente', completion_managed = 0 WHERE id = ?")
        .run(assessment.id);
      return { finalized: false, reopened: true };
    }
    return { finalized: false, reopened: false };
  }

  function saveGrades(inputGrades) {
    const grades = inputGrades.map(normalizeGrade);
    const assessmentIds = new Set(grades.map((grade) => grade.assessment_id));
    if (assessmentIds.size !== 1) {
      throw createValidationError('Todas as notas devem pertencer à mesma avaliação');
    }
    if (new Set(grades.map((grade) => grade.student_id)).size !== grades.length) {
      throw createValidationError('A lista contém mais de uma nota para o mesmo aluno');
    }

    const assessment = db.prepare('SELECT id, class_id, max_score, status, completion_managed FROM assessments WHERE id = ?').get(grades[0].assessment_id);
    if (!assessment) throw createValidationError('Avaliação não encontrada', 404);
    const findStudent = db.prepare('SELECT id, class_id FROM students WHERE id = ?');
    for (const grade of grades) {
      const student = findStudent.get(grade.student_id);
      if (!student || (assessment.class_id && student.class_id !== assessment.class_id)) {
        throw createValidationError('Aluno não pertence à turma desta avaliação');
      }
      if (grade.score !== null && grade.score > assessment.max_score) {
        throw createValidationError(`A nota não pode ultrapassar ${assessment.max_score}`);
      }
    }

    const findLatest = db.prepare(`
      SELECT id FROM grades
      WHERE student_id = ? AND assessment_id = ?
      ORDER BY COALESCE(graded_at, submitted_at, '') DESC, id DESC
      LIMIT 1
    `);
    const insert = db.prepare(`
      INSERT INTO grades (student_id, assessment_id, score, feedback, status, submitted_at, graded_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    const update = db.prepare(`
      UPDATE grades
      SET score = ?, feedback = ?, status = ?, submitted_at = COALESCE(?, submitted_at), graded_at = ?
      WHERE id = ?
    `);
    const getSaved = db.prepare('SELECT * FROM grades WHERE id = ?');
    const graded_at = new Date().toISOString();

    return db.transaction(() => {
      let created = false;
      const rows = grades.map((grade) => {
        const existing = findLatest.get(grade.student_id, grade.assessment_id);
        let id;
        if (existing) {
          id = existing.id;
          update.run(grade.score, grade.feedback, grade.status, grade.submitted_at, graded_at, id);
        } else {
          const result = insert.run(grade.student_id, grade.assessment_id, grade.score, grade.feedback, grade.status, grade.submitted_at, graded_at);
          id = result.lastInsertRowid;
          created = true;
        }
        return getSaved.get(id);
      });
      const completion = synchronizeAssessmentCompletion(assessment);

      return {
        rows,
        created,
        assessmentFinalized: completion.finalized,
        assessmentReopened: completion.reopened,
      };
    })();
  }

  function deleteGrade(gradeId) {
    const grade = db.prepare('SELECT id, student_id, assessment_id FROM grades WHERE id = ?').get(gradeId);
    if (!grade) throw createValidationError('Nota não encontrada', 404);
    const assessment = db.prepare('SELECT id, class_id, status, completion_managed FROM assessments WHERE id = ?').get(grade.assessment_id);
    if (!assessment) throw createValidationError('Avaliação não encontrada', 404);

    return db.transaction(() => {
      const result = db.prepare('DELETE FROM grades WHERE student_id = ? AND assessment_id = ?')
        .run(grade.student_id, grade.assessment_id);
      const completion = synchronizeAssessmentCompletion(assessment);
      return { deleted: result.changes, assessmentReopened: completion.reopened };
    })();
  }

  return { saveGrades, deleteGrade };
}

module.exports = { createGradeService };

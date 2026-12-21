/**
 * A grade is logically unique per student and assessment. Older database
 * versions may contain repeated rows, so reads resolve the most recent one.
 */
function latestGradeCondition(alias = 'g') {
  return `${alias}.id = (
    SELECT latest_grade.id
    FROM grades latest_grade
    WHERE latest_grade.student_id = ${alias}.student_id
      AND latest_grade.assessment_id = ${alias}.assessment_id
    ORDER BY COALESCE(latest_grade.graded_at, latest_grade.submitted_at, '') DESC, latest_grade.id DESC
    LIMIT 1
  )`;
}

module.exports = { latestGradeCondition };

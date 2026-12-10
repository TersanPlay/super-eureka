const { USER_ROLES } = require('@pj-02/contracts');

const DEFAULT_ROLE_PERMISSIONS = Object.freeze({
  [USER_ROLES.ADMIN]: [
    ['manage_users', 1], ['manage_settings', 1], ['manage_classes', 1],
    ['manage_subjects', 1], ['manage_students', 1], ['manage_teachers', 1],
    ['manage_grades', 1], ['manage_attendance', 1], ['manage_announcements', 1],
    ['manage_messages', 1], ['view_reports', 1], ['manage_permissions', 1],
  ],
  [USER_ROLES.COORDENACAO]: [
    ['manage_users', 1], ['manage_settings', 0], ['manage_classes', 1],
    ['manage_subjects', 1], ['manage_students', 1], ['manage_teachers', 1],
    ['manage_grades', 1], ['manage_attendance', 1], ['manage_announcements', 1],
    ['manage_messages', 1], ['view_reports', 1], ['manage_permissions', 0],
  ],
  [USER_ROLES.PROFESSOR]: [
    ['manage_users', 0], ['manage_settings', 0], ['manage_classes', 0],
    ['manage_subjects', 0], ['manage_students', 0], ['manage_teachers', 0],
    ['manage_grades', 1], ['manage_attendance', 1], ['manage_announcements', 1],
    ['manage_messages', 1], ['view_reports', 1], ['manage_permissions', 0],
  ],
  [USER_ROLES.ALUNO]: [
    ['manage_users', 0], ['manage_settings', 0], ['manage_classes', 0],
    ['manage_subjects', 0], ['manage_students', 0], ['manage_teachers', 0],
    ['manage_grades', 0], ['manage_attendance', 0], ['manage_announcements', 0],
    ['manage_messages', 1], ['view_reports', 0], ['manage_permissions', 0],
  ],
  [USER_ROLES.RESPONSAVEL]: [
    ['manage_users', 0], ['manage_settings', 0], ['manage_classes', 0],
    ['manage_subjects', 0], ['manage_students', 0], ['manage_teachers', 0],
    ['manage_grades', 0], ['manage_attendance', 0], ['manage_announcements', 0],
    ['manage_messages', 1], ['view_reports', 0], ['manage_permissions', 0],
  ],
});

function seedDefaultRolePermissions(db) {
  const insertPermission = db.prepare(`
    INSERT OR IGNORE INTO role_permissions (role, permission, allowed)
    VALUES (?, ?, ?)
  `);

  for (const [role, permissions] of Object.entries(DEFAULT_ROLE_PERMISSIONS)) {
    for (const [permission, allowed] of permissions) {
      insertPermission.run(role, permission, allowed);
    }
  }
}

module.exports = { DEFAULT_ROLE_PERMISSIONS, seedDefaultRolePermissions };

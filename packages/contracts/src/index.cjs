const USER_ROLES = Object.freeze({
  ADMIN: 'admin',
  COORDENACAO: 'coordenacao',
  PROFESSOR: 'professor',
  ALUNO: 'aluno',
  ARCHIVED: 'archived',
});

const ROLE_VALUES = Object.freeze(Object.values(USER_ROLES).filter((role) => role !== USER_ROLES.ARCHIVED));
const MANAGEMENT_ROLES = Object.freeze([USER_ROLES.ADMIN, USER_ROLES.COORDENACAO]);
const TEACHING_ROLES = Object.freeze([...MANAGEMENT_ROLES, USER_ROLES.PROFESSOR]);
const REGISTRATION_ROLES = Object.freeze([
  USER_ROLES.ALUNO,
  USER_ROLES.PROFESSOR,
]);
const ROLE_HIERARCHY = Object.freeze({
  [USER_ROLES.ADMIN]: 5,
  [USER_ROLES.COORDENACAO]: 4,
  [USER_ROLES.PROFESSOR]: 3,
  [USER_ROLES.ALUNO]: 2,
});

module.exports = {
  USER_ROLES,
  ROLE_VALUES,
  MANAGEMENT_ROLES,
  TEACHING_ROLES,
  REGISTRATION_ROLES,
  ROLE_HIERARCHY,
};

// Script para popular as tabelas de configurações e permissões
const db = require('./src/database/connection');

console.log('🔧 populando configurações e permissões...\n');

// Inserir configurações do sistema
const insertSetting = db.prepare(`
  INSERT OR IGNORE INTO system_settings (setting_key, setting_value, setting_type, description, category) 
  VALUES (?, ?, ?, ?, ?)
`);

const settings = [
  ['school_name', 'Escola Municipal de Ensino Fundamental', 'string', 'Nome da escola', 'geral'],
  ['school_email', 'contato@escola.com', 'string', 'Email de contato', 'geral'],
  ['school_phone', '(11) 3456-7890', 'string', 'Telefone de contato', 'geral'],
  ['school_address', 'Rua da Educação, 123 - São Paulo/SP', 'string', 'Endereço da escola', 'geral'],
  ['max_classes_per_student', '8', 'number', 'Número máximo de disciplinas por aluno', 'academico'],
  ['grading_scale', '0-10', 'string', 'Escala de notas', 'academico'],
  ['min_passing_grade', '6.0', 'number', 'Nota mínima para aprovação', 'academico'],
  ['allow_student_registration', 'true', 'boolean', 'Permitir cadastro de alunos', 'cadastro'],
  ['allow_teacher_registration', 'true', 'boolean', 'Permitir cadastro de professores', 'cadastro'],
  ['enable_online_classes', 'true', 'boolean', 'Habilitar aulas online', 'funcionalidades'],
  ['enable_messaging', 'true', 'boolean', 'Habilitar sistema de mensagens', 'funcionalidades'],
  ['enable_announcements', 'true', 'boolean', 'Habilitar avisos', 'funcionalidades'],
  ['enable_grade_management', 'true', 'boolean', 'Habilitar gestão de notas', 'funcionalidades'],
  ['enable_attendance_tracking', 'true', 'boolean', 'Habilitar controle de presença', 'funcionalidades'],
];

let settingsInserted = 0;
for (const s of settings) {
  try {
    insertSetting.run(...s);
    settingsInserted++;
  } catch (err) {
    // Ignorar erros de duplicata
  }
}
console.log(`✅ Configurações inseridas: ${settingsInserted}`);

// Inserir permissões de roles
const insertPermission = db.prepare(`
  INSERT OR IGNORE INTO role_permissions (role, permission, allowed) 
  VALUES (?, ?, ?)
`);

const permissions = [
  // Admin - acesso total
  ['admin', 'manage_users', 1],
  ['admin', 'manage_settings', 1],
  ['admin', 'manage_classes', 1],
  ['admin', 'manage_subjects', 1],
  ['admin', 'manage_students', 1],
  ['admin', 'manage_teachers', 1],
  ['admin', 'manage_grades', 1],
  ['admin', 'manage_attendance', 1],
  ['admin', 'manage_announcements', 1],
  ['admin', 'manage_messages', 1],
  ['admin', 'view_reports', 1],
  ['admin', 'manage_permissions', 1],
  
  // Coordenação - acesso gerencial
  ['coordenacao', 'manage_users', 1],
  ['coordenacao', 'manage_settings', 0],
  ['coordenacao', 'manage_classes', 1],
  ['coordenacao', 'manage_subjects', 1],
  ['coordenacao', 'manage_students', 1],
  ['coordenacao', 'manage_teachers', 1],
  ['coordenacao', 'manage_grades', 1],
  ['coordenacao', 'manage_attendance', 1],
  ['coordenacao', 'manage_announcements', 1],
  ['coordenacao', 'manage_messages', 1],
  ['coordenacao', 'view_reports', 1],
  ['coordenacao', 'manage_permissions', 0],
  
  // Professor - acesso limitado
  ['professor', 'manage_users', 0],
  ['professor', 'manage_settings', 0],
  ['professor', 'manage_classes', 0],
  ['professor', 'manage_subjects', 0],
  ['professor', 'manage_students', 0],
  ['professor', 'manage_teachers', 0],
  ['professor', 'manage_grades', 1],
  ['professor', 'manage_attendance', 1],
  ['professor', 'manage_announcements', 1],
  ['professor', 'manage_messages', 1],
  ['professor', 'view_reports', 1],
  ['professor', 'manage_permissions', 0],
  
  // Aluno - acesso de leitura
  ['aluno', 'manage_users', 0],
  ['aluno', 'manage_settings', 0],
  ['aluno', 'manage_classes', 0],
  ['aluno', 'manage_subjects', 0],
  ['aluno', 'manage_students', 0],
  ['aluno', 'manage_teachers', 0],
  ['aluno', 'manage_grades', 0],
  ['aluno', 'manage_attendance', 0],
  ['aluno', 'manage_announcements', 0],
  ['aluno', 'manage_messages', 1],
  ['aluno', 'view_reports', 0],
  ['aluno', 'manage_permissions', 0],
  
  // Responsável - acesso de leitura
  ['responsavel', 'manage_users', 0],
  ['responsavel', 'manage_settings', 0],
  ['responsavel', 'manage_classes', 0],
  ['responsavel', 'manage_subjects', 0],
  ['responsavel', 'manage_students', 0],
  ['responsavel', 'manage_teachers', 0],
  ['responsavel', 'manage_grades', 0],
  ['responsavel', 'manage_attendance', 0],
  ['responsavel', 'manage_announcements', 0],
  ['responsavel', 'manage_messages', 1],
  ['responsavel', 'view_reports', 0],
  ['responsavel', 'manage_permissions', 0],
];

let permissionsInserted = 0;
for (const p of permissions) {
  try {
    insertPermission.run(...p);
    permissionsInserted++;
  } catch (err) {
    // Ignorar erros de duplicata
  }
}
console.log(`✅ Permissões inseridas: ${permissionsInserted}`);

// Verificar totais
const settingsCount = db.prepare('SELECT COUNT(*) as count FROM system_settings').get();
const permissionsCount = db.prepare('SELECT COUNT(*) as count FROM role_permissions').get();

console.log('\n📊 Totais no banco de dados:');
console.log(`   - Configurações: ${settingsCount.count}`);
console.log(`   - Permissões: ${permissionsCount.count}`);

console.log('\n✨ Concluído!');

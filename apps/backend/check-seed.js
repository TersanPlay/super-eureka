// Script para forçar o seed das novas tabelas
const db = require('./src/database/connection');

console.log('Verificando tabelas...');

// Verificar se as tabelas existem
const tables = db.prepare(`
  SELECT name FROM sqlite_master WHERE type='table' AND name IN ('system_settings', 'role_permissions', 'user_preferences')
`).all();

console.log('Tabelas encontradas:', tables.map(t => t.name).join(', '));

// Verificar se há dados
const settingsCount = db.prepare('SELECT COUNT(*) as count FROM system_settings').get();
const permissionsCount = db.prepare('SELECT COUNT(*) as count FROM role_permissions').get();
const preferencesCount = db.prepare('SELECT COUNT(*) as count FROM user_preferences').get();

console.log('\nContagem de registros:');
console.log('- system_settings:', settingsCount.count);
console.log('- role_permissions:', permissionsCount.count);
console.log('- user_preferences:', preferencesCount.count);

if (settingsCount.count === 0) {
  console.log('\n⚠️  Tabelas vazias! É necessário executar o seed novamente.');
  console.log('Para isso, delete o arquivo escola.db e reinicie o servidor.');
} else {
  console.log('\n✅ Dados já existem nas tabelas!');
  
  // Mostrar algumas configurações
  const settings = db.prepare('SELECT setting_key, setting_value FROM system_settings LIMIT 5').all();
  console.log('\nExemplo de configurações:');
  settings.forEach(s => {
    console.log(`  ${s.setting_key}: ${s.setting_value}`);
  });
  
  // Mostrar permissões de admin
  const adminPerms = db.prepare('SELECT permission, allowed FROM role_permissions WHERE role = ? LIMIT 5').all('admin');
  console.log('\nExemplo de permissões do admin:');
  adminPerms.forEach(p => {
    console.log(`  ${p.permission}: ${p.allowed === 1 ? 'Sim' : 'Não'}`);
  });
}

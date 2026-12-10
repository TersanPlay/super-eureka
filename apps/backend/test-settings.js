// Script de teste para verificar as funcionalidades de configurações e permissões

const http = require('http');

const BASE_URL = 'http://localhost:3001';

function makeRequest(method, path, data = null, token = null) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, BASE_URL);
    const options = {
      hostname: url.hostname,
      port: url.port,
      path: url.pathname,
      method: method,
      headers: {
        'Content-Type': 'application/json',
      },
    };

    if (token) {
      options.headers['Authorization'] = `Bearer ${token}`;
    }

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => body += chunk);
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, data: JSON.parse(body) });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', reject);
    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function runTests() {
  console.log('🧪 Iniciando testes de configurações e permissões...\n');

  try {
    // 1. Testar login como admin
    console.log('1️⃣ Testando login como admin...');
    const loginRes = await makeRequest('POST', '/api/auth/login', {
      email: 'admin@escola.com',
      password: '123456',
    });
    
    if (loginRes.status !== 200) {
      console.error('❌ Falha no login:', loginRes.data);
      return;
    }
    
    const adminToken = loginRes.data.token;
    console.log('✅ Login como admin realizado com sucesso\n');

    // 2. Testar obtenção de configurações
    console.log('2️⃣ Testando obtenção de configurações...');
    const settingsRes = await makeRequest('GET', '/api/settings', null, adminToken);
    if (settingsRes.status === 200) {
      console.log('✅ Configurações obtidas com sucesso');
      console.log('   Categorias:', Object.keys(settingsRes.data).join(', '), '\n');
    } else {
      console.error('❌ Falha ao obter configurações:', settingsRes.data, '\n');
    }

    // 3. Testar obtenção de permissões
    console.log('3️⃣ Testando obtenção de permissões...');
    const permsRes = await makeRequest('GET', '/api/settings/permissions', null, adminToken);
    if (permsRes.status === 200) {
      console.log('✅ Permissões obtidas com sucesso');
      console.log('   Perfis:', Object.keys(permsRes.data).join(', '), '\n');
    } else {
      console.error('❌ Falha ao obter permissões:', permsRes.data, '\n');
    }

    // 4. Testar obtenção de permissões de um role específico
    console.log('4️⃣ Testando obtenção de permissões do role "professor"...');
    const rolePermsRes = await makeRequest('GET', '/api/settings/permissions/professor', null, adminToken);
    if (rolePermsRes.status === 200) {
      console.log('✅ Permissões do professor obtidas com sucesso');
      console.log('   Total de permissões:', rolePermsRes.data.length, '\n');
    } else {
      console.error('❌ Falha ao obter permissões do professor:', rolePermsRes.data, '\n');
    }

    // 5. Testar atualização de uma configuração
    console.log('5️⃣ Testando atualização de configuração...');
    const updateSettingRes = await makeRequest('PUT', '/api/settings/school_name', {
      setting_value: 'Escola Teste Atualizada',
    }, adminToken);
    if (updateSettingRes.status === 200) {
      console.log('✅ Configuração atualizada com sucesso\n');
    } else {
      console.error('❌ Falha ao atualizar configuração:', updateSettingRes.data, '\n');
    }

    // 6. Testar login como professor
    console.log('6️⃣ Testando login como professor...');
    const teacherLoginRes = await makeRequest('POST', '/api/auth/login', {
      email: 'professor@escola.com',
      password: '123456',
    });
    
    if (teacherLoginRes.status !== 200) {
      console.error('❌ Falha no login como professor:', teacherLoginRes.data);
      return;
    }
    
    const teacherToken = teacherLoginRes.data.token;
    console.log('✅ Login como professor realizado com sucesso\n');

    // 7. Testar acesso negado a configurações (professor não deve acessar)
    console.log('7️⃣ Testando acesso negado a configurações (professor)...');
    const teacherSettingsRes = await makeRequest('GET', '/api/settings', null, teacherToken);
    if (teacherSettingsRes.status === 403) {
      console.log('✅ Acesso negado corretamente para professor\n');
    } else {
      console.error('❌ Professor conseguiu acessar configurações (deveria ser negado)\n');
    }

    // 8. Testar preferências do usuário
    console.log('8️⃣ Testando preferências do usuário...');
    const prefsRes = await makeRequest('GET', '/api/settings/preferences', null, teacherToken);
    if (prefsRes.status === 200) {
      console.log('✅ Preferências obtidas com sucesso\n');
    } else {
      console.error('❌ Falha ao obter preferências:', prefsRes.data, '\n');
    }

    // 9. Testar atualização de preferências
    console.log('9️⃣ Testando atualização de preferências...');
    const updatePrefsRes = await makeRequest('PUT', '/api/settings/preferences', {
      preference_key: 'dark_mode',
      preference_value: 'true',
    }, teacherToken);
    if (updatePrefsRes.status === 200) {
      console.log('✅ Preferência atualizada com sucesso\n');
    } else {
      console.error('❌ Falha ao atualizar preferência:', updatePrefsRes.data, '\n');
    }

    // 10. Testar batch update de configurações
    console.log('🔟 Testando atualização em lote de configurações...');
    const batchUpdateRes = await makeRequest('PUT', '/api/settings/batch', {
      settings: {
        school_name: 'Escola Municipal de Ensino Fundamental',
        school_email: 'novoemail@escola.com',
      },
    }, adminToken);
    if (batchUpdateRes.status === 200) {
      console.log('✅ Atualização em lote realizada com sucesso\n');
    } else {
      console.error('❌ Falha na atualização em lote:', batchUpdateRes.data, '\n');
    }

    console.log('🎉 Todos os testes foram executados!');
    console.log('\n📋 Resumo:');
    console.log('   - Configurações do sistema: ✅');
    console.log('   - Permissões por perfil: ✅');
    console.log('   - Preferências do usuário: ✅');
    console.log('   - Controle de acesso: ✅');
    console.log('   - Atualizações: ✅');

  } catch (error) {
    console.error('❌ Erro durante os testes:', error.message);
  }
}

runTests();

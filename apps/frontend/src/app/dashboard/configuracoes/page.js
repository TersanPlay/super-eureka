'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import contracts from '@pj-02/contracts';
import apiFetch from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Tabs } from '@/components/ui/Tabs';
import { Badge } from '@/components/ui/Badge';

const { USER_ROLES } = contracts;

const PERMISSION_COPY = {
  manage_announcements: { title: 'Avisos', description: 'Criar e editar avisos da escola.' },
  manage_attendance: { title: 'Presença e faltas', description: 'Registrar quem veio à aula.' },
  manage_classes: { title: 'Turmas', description: 'Criar e organizar turmas.' },
  manage_grades: { title: 'Notas', description: 'Lançar e corrigir notas.' },
  manage_messages: { title: 'Mensagens', description: 'Enviar mensagens para a comunidade escolar.' },
  manage_permissions: { title: 'Acessos', description: 'Escolher o que cada perfil pode fazer.' },
  manage_settings: { title: 'Configurações', description: 'Alterar os dados e opções da escola.' },
  manage_students: { title: 'Alunos', description: 'Adicionar e atualizar dados dos alunos.' },
  manage_subjects: { title: 'Disciplinas', description: 'Criar e organizar disciplinas.' },
  manage_teachers: { title: 'Professores', description: 'Adicionar e atualizar dados dos professores.' },
  manage_users: { title: 'Contas de acesso', description: 'Criar e atualizar contas de usuário.' },
  view_reports: { title: 'Relatórios', description: 'Consultar os relatórios da escola.' },
};

const ROLE_LABELS = {
  admin: 'Administrador',
  aluno: 'Aluno',
  coordenacao: 'Coordenação',
  professor: 'Professor',
  responsavel: 'Responsável',
};

export default function SettingsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({});
  const [permissions, setPermissions] = useState({});
  const [userPreferences, setUserPreferences] = useState({});
  const [activeTab, setActiveTab] = useState('geral');
  const [message, setMessage] = useState({ type: '', text: '' });

  const isAdmin = user?.role === USER_ROLES.ADMIN;
  const canManageSettings = isAdmin;
  const canManagePermissions = isAdmin;

  useEffect(() => {
    if (canManageSettings) {
      loadSettings();
    } else {
      setLoading(false);
    }
    if (canManagePermissions) {
      loadPermissions();
    }
    if (user) {
      loadUserPreferences();
    }
  }, [user, canManageSettings, canManagePermissions]);

  const loadSettings = async () => {
    try {
      const data = await apiFetch('/settings');
      setSettings(data);
    } catch (error) {
      console.error('Erro ao carregar configurações:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadPermissions = async () => {
    try {
      const data = await apiFetch('/settings/permissions');
      setPermissions(data);
    } catch (error) {
      console.error('Erro ao carregar permissões:', error);
    }
  };

  const loadUserPreferences = async () => {
    try {
      const data = await apiFetch('/settings/preferences');
      setUserPreferences(data);
    } catch (error) {
      console.error('Erro ao carregar preferências:', error);
    }
  };

  const handleSaveSettings = async () => {
    if (!canManageSettings) {
      setMessage({ type: 'error', text: 'Você não tem permissão para alterar configurações' });
      return;
    }

    setSaving(true);
    setMessage({ type: '', text: '' });

    try {
      const flatSettings = {};
      Object.values(settings).forEach(category => {
        category.forEach(setting => {
          flatSettings[setting.setting_key] = setting.setting_value;
        });
      });

      await apiFetch('/settings/batch', {
        method: 'PUT',
        body: JSON.stringify({ settings: flatSettings }),
      });

      setMessage({ type: 'success', text: 'Configurações salvas com sucesso!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Erro ao salvar configurações' });
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateSetting = (category, index, value) => {
    const newSettings = { ...settings };
    newSettings[category][index].setting_value = value;
    setSettings(newSettings);
  };

  const handleSavePermissions = async (role, permission, allowed) => {
    if (!canManagePermissions) {
      setMessage({ type: 'error', text: 'Você não tem permissão para alterar permissões' });
      return;
    }

    try {
      await apiFetch('/settings/permissions', {
        method: 'PUT',
        body: JSON.stringify({ role, permission, allowed }),
      });

      loadPermissions();
      setMessage({ type: 'success', text: 'Permissão atualizada com sucesso!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Erro ao atualizar permissão' });
    }
  };

  const handleSavePreferences = async () => {
    try {
      await apiFetch('/settings/preferences/batch', {
        method: 'PUT',
        body: JSON.stringify({ preferences: userPreferences }),
      });

      setMessage({ type: 'success', text: 'Preferências salvas com sucesso!' });
    } catch (error) {
      setMessage({ type: 'error', text: 'Erro ao salvar preferências' });
    }
  };

  const handlePreferenceChange = (key, value) => {
    setUserPreferences({ ...userPreferences, [key]: value });
  };

  const tabs = [
    { key: 'geral', label: 'Geral', disabled: !canManageSettings },
    { key: 'academico', label: 'Acadêmico', disabled: !canManageSettings },
    { key: 'funcionalidades', label: 'Funcionalidades', disabled: !canManageSettings },
    { key: 'cadastro', label: 'Cadastros', disabled: !canManageSettings },
    { key: 'permissoes', label: 'Permissões', disabled: !canManagePermissions },
    { key: 'preferencias', label: 'Minhas Preferências', disabled: false },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Configurações</h1>
          <p className="text-gray-600 mt-1">Gerencie as configurações do sistema e seus perfis de acesso</p>
        </div>
      </div>

      {message.text && (
        <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
          {message.text}
        </div>
      )}

      <Card className="px-5 py-5">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

        <div className="mt-6">
          {/* Configurações Gerais */}
          {activeTab === 'geral' && canManageSettings && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Configurações Gerais</h2>
              {settings.geral?.map((setting, index) => (
                <div key={setting.setting_key} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">{setting.description}</label>
                    <p className="text-xs text-gray-500">{setting.setting_key}</p>
                  </div>
                  <div className="md:col-span-2">
                    <Input
                      type={setting.setting_type === 'number' ? 'number' : 'text'}
                      value={setting.setting_value}
                      onChange={(e) => handleUpdateSetting('geral', index, e.target.value)}
                      disabled={!canManageSettings}
                    />
                  </div>
                </div>
              ))}
              {canManageSettings && (
                <div className="flex justify-end pt-4">
                  <Button onClick={handleSaveSettings} loading={saving}>
                    Salvar Configurações
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Configurações Acadêmicas */}
          {activeTab === 'academico' && canManageSettings && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Configurações Acadêmicas</h2>
              {settings.academico?.map((setting, index) => (
                <div key={setting.setting_key} className="grid grid-cols-1 md:grid-cols-3 gap-4 items-center">
                  <div>
                    <label className="block text-sm font-medium text-gray-700">{setting.description}</label>
                    <p className="text-xs text-gray-500">{setting.setting_key}</p>
                  </div>
                  <div className="md:col-span-2">
                    <Input
                      type={setting.setting_type === 'number' ? 'number' : 'text'}
                      value={setting.setting_value}
                      onChange={(e) => handleUpdateSetting('academico', index, e.target.value)}
                      disabled={!canManageSettings}
                    />
                  </div>
                </div>
              ))}
              {canManageSettings && (
                <div className="flex justify-end pt-4">
                  <Button onClick={handleSaveSettings} loading={saving}>
                    Salvar Configurações
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Funcionalidades */}
          {activeTab === 'funcionalidades' && canManageSettings && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Funcionalidades do Sistema</h2>
              {settings.funcionalidades?.map((setting, index) => (
                <div key={setting.setting_key} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">{setting.description}</label>
                    <p className="text-xs text-gray-500">{setting.setting_key}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={setting.setting_value === 'true'}
                      onChange={(e) => handleUpdateSetting('funcionalidades', index, e.target.checked ? 'true' : 'false')}
                      disabled={!canManageSettings}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              ))}
              {canManageSettings && (
                <div className="flex justify-end pt-4">
                  <Button onClick={handleSaveSettings} loading={saving}>
                    Salvar Configurações
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Cadastros */}
          {activeTab === 'cadastro' && canManageSettings && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Configurações de Cadastro</h2>
              {settings.cadastro?.map((setting, index) => (
                <div key={setting.setting_key} className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">{setting.description}</label>
                    <p className="text-xs text-gray-500">{setting.setting_key}</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={setting.setting_value === 'true'}
                      onChange={(e) => handleUpdateSetting('cadastro', index, e.target.checked ? 'true' : 'false')}
                      disabled={!canManageSettings}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>
              ))}
              {canManageSettings && (
                <div className="flex justify-end pt-4">
                  <Button onClick={handleSaveSettings} loading={saving}>
                    Salvar Configurações
                  </Button>
                </div>
              )}
            </div>
          )}

          {/* Permissões */}
          {activeTab === 'permissoes' && canManagePermissions && (
            <div className="space-y-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-900">Quem pode fazer o quê</h2>
                <p className="mt-1 text-sm text-gray-600">Marque o que cada tipo de conta pode acessar ou alterar.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Ação
                      </th>
                      {Object.keys(permissions).map(role => (
                        <th key={role} className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                          <Badge variant={role === USER_ROLES.ADMIN ? 'danger' : role === USER_ROLES.COORDENACAO ? 'warning' : role === USER_ROLES.PROFESSOR ? 'info' : 'default'}>
                            {ROLE_LABELS[role] || role}
                          </Badge>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {permissions.admin?.map((perm, index) => (
                      <tr key={perm.permission}>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          <div className="font-medium">{PERMISSION_COPY[perm.permission]?.title || perm.permission.replace(/_/g, ' ')}</div>
                          <p className="mt-1 text-xs font-normal text-gray-500">
                            {PERMISSION_COPY[perm.permission]?.description || 'Definir se este perfil pode usar esta área.'}
                          </p>
                        </td>
                        {Object.keys(permissions).map(role => {
                          const rolePerm = permissions[role]?.find(p => p.permission === perm.permission);
                          return (
                            <td key={role} className="px-6 py-4 whitespace-nowrap text-center">
                              <label className="relative inline-flex items-center cursor-pointer">
                                <input
                                  type="checkbox"
                                  className="sr-only peer"
                                  aria-label={`${PERMISSION_COPY[perm.permission]?.title || perm.permission} para ${ROLE_LABELS[role] || role}`}
                                  checked={rolePerm?.allowed || false}
                                  onChange={(e) => handleSavePermissions(role, perm.permission, e.target.checked)}
                                  disabled={role === USER_ROLES.ADMIN}
                                />
                                <div className="w-9 h-5 bg-gray-200 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-blue-600"></div>
                              </label>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Preferências do Usuário */}
          {activeTab === 'preferencias' && (
            <div className="space-y-4">
              <h2 className="text-xl font-semibold text-gray-900">Minhas Preferências</h2>
              
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Tema Escuro</label>
                    <p className="text-xs text-gray-500">Ativar modo escuro na interface</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={userPreferences.dark_mode === 'true'}
                      onChange={(e) => handlePreferenceChange('dark_mode', e.target.checked ? 'true' : 'false')}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Notificações por Email</label>
                    <p className="text-xs text-gray-500">Receber notificações por email</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={userPreferences.email_notifications === 'true'}
                      onChange={(e) => handlePreferenceChange('email_notifications', e.target.checked ? 'true' : 'false')}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Notificações Push</label>
                    <p className="text-xs text-gray-500">Receber notificações push no navegador</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      className="sr-only peer"
                      checked={userPreferences.push_notifications === 'true'}
                      onChange={(e) => handlePreferenceChange('push_notifications', e.target.checked ? 'true' : 'false')}
                    />
                    <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-300 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                  </label>
                </div>

                <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                  <div>
                    <label className="text-sm font-medium text-gray-700">Idioma</label>
                    <p className="text-xs text-gray-500">Selecionar idioma da interface</p>
                  </div>
                  <select
                    className="h-10 border border-input bg-transparent rounded-lg px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring/50 focus:border-ring"
                    value={userPreferences.language || 'pt-BR'}
                    onChange={(e) => handlePreferenceChange('language', e.target.value)}
                  >
                    <option value="pt-BR">Português (Brasil)</option>
                    <option value="en">English</option>
                    <option value="es">Español</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button onClick={handleSavePreferences} loading={saving}>
                  Salvar Preferências
                </Button>
              </div>
              <Link href="/dashboard/recuperacao" className="group mt-8 flex items-center justify-between gap-4 rounded-2xl border border-[#cbded7] bg-gradient-to-br from-[#f5faf7] to-white p-5 shadow-sm transition hover:border-primary/40 hover:shadow-md">
                <span>
                  <span className="block text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">Segurança da conta</span>
                  <span className="mt-1 block text-lg font-semibold text-[#18201f]">Códigos de Recuperação Offline</span>
                  <span className="mt-1 block text-sm text-[#66716e]">Gerencie seu ciclo e baixe o PDF pessoal na página de recuperação.</span>
                </span>
                <span aria-hidden="true" className="text-xl text-primary transition group-hover:translate-x-1">→</span>
              </Link>
            </div>
          )}

          {/* Mensagem para usuários sem permissão */}
          {(!canManageSettings && !canManagePermissions) && activeTab !== 'preferencias' && (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg">Você não tem permissão para acessar esta seção</p>
              <p className="text-gray-400 text-sm mt-2">Entre em contato com o administrador do sistema</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

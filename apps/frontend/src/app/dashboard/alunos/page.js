'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import contracts from '@pj-02/contracts';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDate, classNames } from '@/lib/utils';
import {
  UserCheck,
  Search,
  Plus,
  Pencil,
  Eye,
  Trash2,
  BookOpen,
  Calendar,
} from 'lucide-react';

const { USER_ROLES } = contracts;

export default function AlunosPage() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);

  const [profileModal, setProfileModal] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const [profileLoading, setProfileLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    enrollment: '',
    birth_date: '',
    class_id: '',
    guardian_id: '',
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [studentsData, classesData] = await Promise.all([
        api.get('/students'),
        api.get('/classes'),
      ]);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setClasses(Array.isArray(classesData) ? classesData : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar dados');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const openCreate = () => {
    setEditingStudent(null);
    setForm({ name: '', email: '', password: '', enrollment: '', birth_date: '', class_id: '', guardian_id: '' });
    setModalOpen(true);
  };

  const openEdit = (student) => {
    setEditingStudent(student);
    setForm({
      name: student.name || '',
      email: student.email || '',
      password: '',
      enrollment: student.enrollment || '',
      birth_date: student.birth_date ? student.birth_date.slice(0, 10) : '',
      class_id: student.class_id || '',
      guardian_id: student.guardian_id || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingStudent) {
        // Atualiza user
        if (form.name || form.email) {
          await api.put(`/users/${editingStudent.user_id}`, {
            name: form.name,
            email: form.email,
          });
        }
        // Atualiza student
        await api.put(`/students/${editingStudent.id}`, {
          class_id: form.class_id ? parseInt(form.class_id) : null,
          enrollment: form.enrollment,
          birth_date: form.birth_date,
          guardian_id: form.guardian_id ? parseInt(form.guardian_id) : null,
        });
        alert('Aluno atualizado com sucesso!');
      } else {
        // Cria user
        const userData = await api.post('/users', {
          name: form.name,
          email: form.email,
          password: form.password || '123456',
          role: USER_ROLES.ALUNO,
        });
        // Cria student
        await api.post('/students', {
          user_id: userData.id,
          class_id: form.class_id ? parseInt(form.class_id) : null,
          enrollment: form.enrollment,
          birth_date: form.birth_date,
          guardian_id: form.guardian_id ? parseInt(form.guardian_id) : null,
        });
        alert('Aluno criado com sucesso!');
      }
      setModalOpen(false);
      fetchData();
    } catch (err) {
      alert(err.message || 'Erro ao salvar aluno');
    }
  };

  const openProfile = async (student) => {
    setProfileLoading(true);
    setProfileModal(true);
    try {
      const [gradesRes, attendanceRes] = await Promise.all([
        api.get(`/students/${student.id}/grades`).catch(() => []),
        api.get(`/students/${student.id}/attendance`).catch(() => []),
      ]);
      setProfileData({
        ...student,
        grades: Array.isArray(gradesRes) ? gradesRes : [],
        attendance: Array.isArray(attendanceRes) ? attendanceRes : [],
      });
    } catch (err) {
      alert(err.message || 'Erro ao carregar perfil');
    } finally {
      setProfileLoading(false);
    }
  };

  const filteredStudents = students.filter((s) => {
    const matchSearch = !search || (s.name || '').toLowerCase().includes(search.toLowerCase());
    const matchClass = !classFilter || String(s.class_id) === classFilter;
    return matchSearch && matchClass;
  });

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const columns = [
    { key: 'name', label: 'Nome' },
    { key: 'enrollment', label: 'Matrícula' },
    { key: 'class_name', label: 'Turma' },
    {
      key: 'birth_date',
      label: 'Data de Nascimento',
      render: (val) => formatDate(val),
    },
    {
      key: 'active',
      label: 'Status',
      render: (val) => (
        <Badge variant={val === 1 || val === true ? 'success' : 'neutral'}>
          {val === 1 || val === true ? 'Ativo' : 'Inativo'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      label: 'Ações',
      className: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => openEdit(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
            title="Editar"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => openProfile(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-accent hover:bg-accent/10 transition-colors"
            title="Ver Perfil"
          >
            <Eye className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader eyebrow="Acadêmico" title="Alunos" description="Consulte os estudantes e mantenha os cadastros atualizados." action={<Button onClick={openCreate} icon={Plus}>Novo Aluno</Button>} />

      {/* Filtros */}
      <FilterPanel title="Filtrar alunos" count={`${filteredStudents.length} ${filteredStudents.length === 1 ? 'aluno' : 'alunos'}`} onClear={() => { setSearch(''); setClassFilter(''); }}>
          <Input
            label="Buscar por nome"
            icon={Search}
            placeholder="Nome do aluno..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Turma"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={classOptions}
          />
      </FilterPanel>

      {/* Tabela */}
      <Card className="px-5 py-5">
        <DataTable columns={columns} data={filteredStudents} loading={loading} />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingStudent ? 'Editar Aluno' : 'Novo Aluno'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingStudent ? 'Salvar' : 'Criar'}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Nome"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <Input
            label="Email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            required
          />
          {!editingStudent && (
            <Input
              label="Senha"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Padrão: 123456"
            />
          )}
          <Input
            label="Matrícula"
            value={form.enrollment}
            onChange={(e) => setForm({ ...form, enrollment: e.target.value })}
          />
          <Input
            label="Data de Nascimento"
            type="date"
            value={form.birth_date}
            onChange={(e) => setForm({ ...form, birth_date: e.target.value })}
          />
          <Select
            label="Turma"
            value={form.class_id}
            onChange={(e) => setForm({ ...form, class_id: e.target.value })}
            options={[{ value: '', label: 'Selecione...' }, ...classes.map((c) => ({ value: String(c.id), label: c.name }))]}
          />
          <Input
            label="ID Responsável (opcional)"
            type="number"
            value={form.guardian_id}
            onChange={(e) => setForm({ ...form, guardian_id: e.target.value })}
          />
        </div>
      </Modal>

      {/* Modal Perfil */}
      <Modal
        isOpen={profileModal}
        onClose={() => setProfileModal(false)}
        title="Perfil do Aluno"
        size="lg"
      >
        {profileLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : profileData ? (
          <div className="space-y-6">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary text-white flex items-center justify-center text-xl font-bold">
                {profileData.name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{profileData.name}</h3>
                <p className="text-sm text-gray-500">{profileData.email}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="info">{profileData.class_name || 'Sem turma'}</Badge>
                  <Badge variant="neutral">Matrícula: {profileData.enrollment || '-'}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Card title="Notas" icon={BookOpen} className="px-4">
                {profileData.grades.length > 0 ? (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {profileData.grades.map((g) => (
                      <div key={g.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{g.assessment_title}</p>
                          <p className="text-xs text-gray-500">{g.subject_name}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-900">{g.score}</p>
                          <p className="text-xs text-gray-400">/{g.max_score}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="Sem notas" description="Nenhuma nota registrada." />
                )}
              </Card>

              <Card title="Frequência" icon={Calendar} className="px-4">
                {profileData.attendance.length > 0 ? (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {profileData.attendance.map((a) => (
                      <div key={a.id} className="flex items-center justify-between p-2 rounded-lg bg-gray-50">
                        <div>
                          <p className="text-sm font-medium text-gray-900">{formatDate(a.date)}</p>
                          <p className="text-xs text-gray-500">{a.subject_name || 'Geral'}</p>
                        </div>
                        <Badge
                          variant={
                            a.status === 'presente'
                              ? 'success'
                              : a.status === 'ausente'
                              ? 'danger'
                              : a.status === 'justificado'
                              ? 'info'
                              : 'warning'
                          }
                          size="sm"
                        >
                          {a.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState title="Sem frequência" description="Nenhum registro de frequência." />
                )}
              </Card>
            </div>
          </div>
        ) : (
          <EmptyState title="Erro" description="Não foi possível carregar o perfil." />
        )}
      </Modal>
    </div>
  );
}

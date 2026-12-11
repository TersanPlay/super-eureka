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
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDate } from '@/lib/utils';
import {
  UserCheck,
  Search,
  Plus,
  Pencil,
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

  const [profileDrawerOpen, setProfileDrawerOpen] = useState(false);
  const [profileDrawerMode, setProfileDrawerMode] = useState('profile');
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
    let active = true;
    const load = async () => {
      try {
        const [studentsData, classesData] = await Promise.all([
          api.get('/students'),
          api.get('/classes'),
        ]);
        if (!active) return;
        setStudents(Array.isArray(studentsData) ? studentsData : []);
        setClasses(Array.isArray(classesData) ? classesData : []);
      } catch (err) {
        if (active) alert(err.message || 'Erro ao carregar dados');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const openCreate = () => {
    setEditingStudent(null);
    setForm({ name: '', email: '', password: '', enrollment: '', birth_date: '', class_id: '', guardian_id: '' });
    setModalOpen(true);
  };

  const openEdit = (student) => {
    const studentToEdit = student || profileData;
    if (!studentToEdit) return;

    setEditingStudent(studentToEdit);
    setForm({
      name: studentToEdit.name || '',
      email: studentToEdit.email || '',
      password: '',
      enrollment: studentToEdit.enrollment || '',
      birth_date: studentToEdit.birth_date ? studentToEdit.birth_date.slice(0, 10) : '',
      class_id: studentToEdit.class_id || '',
      guardian_id: studentToEdit.guardian_id || '',
    });
    setProfileDrawerMode('edit');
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
      if (editingStudent && profileDrawerMode === 'edit') {
        const updatedClassName = classes.find((classItem) => String(classItem.id) === String(form.class_id))?.name || 'Sem turma';
        setProfileData((current) => current ? {
          ...current,
          name: form.name,
          email: form.email,
          enrollment: form.enrollment,
          birth_date: form.birth_date,
          class_id: form.class_id ? parseInt(form.class_id) : null,
          class_name: updatedClassName,
        } : current);
        setProfileDrawerMode('profile');
        setEditingStudent(null);
      } else {
        setModalOpen(false);
      }
      fetchData();
    } catch (err) {
      alert(err.message || 'Erro ao salvar aluno');
    }
  };

  const openProfile = async (student) => {
    setProfileLoading(true);
    setProfileData(null);
    setProfileDrawerMode('profile');
    setEditingStudent(null);
    setProfileDrawerOpen(true);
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
        <DataTable columns={columns} data={filteredStudents} loading={loading} onRowClick={openProfile} />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Novo Aluno"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Criar</Button>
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
            emailExcludeUserId={editingStudent?.user_id}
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

      {/* Painel lateral do perfil do aluno */}
      <Drawer
        isOpen={profileDrawerOpen}
        onClose={() => setProfileDrawerOpen(false)}
        title={profileDrawerMode === 'edit' ? 'Editar aluno' : profileData?.name ? `Perfil de ${profileData.name}` : 'Perfil do Aluno'}
        footer={profileDrawerMode === 'edit' ? (
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => { setProfileDrawerMode('profile'); setEditingStudent(null); }}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Salvar alterações</Button>
          </div>
        ) : profileData ? (
          <div className="flex justify-end">
            <Button icon={Pencil} onClick={() => openEdit(profileData)}>Editar aluno</Button>
          </div>
        ) : null}
      >
        {profileDrawerMode === 'edit' ? (
          <div className="space-y-5">
            <Input label="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} emailExcludeUserId={editingStudent?.user_id} required />
            <Input label="Matrícula" value={form.enrollment} onChange={(e) => setForm({ ...form, enrollment: e.target.value })} />
            <Input label="Data de Nascimento" type="date" value={form.birth_date} onChange={(e) => setForm({ ...form, birth_date: e.target.value })} />
            <Select
              label="Turma"
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              options={[{ value: '', label: 'Sem turma' }, ...classes.map((classItem) => ({ value: String(classItem.id), label: classItem.name }))]}
            />
            <Input label="ID Responsável (opcional)" type="number" value={form.guardian_id} onChange={(e) => setForm({ ...form, guardian_id: e.target.value })} />
          </div>
        ) : profileLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : profileData ? (
          <div className="space-y-5 sm:space-y-6">
            <div className="flex min-w-0 items-start gap-3 sm:items-center sm:gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-bold text-white sm:size-16">
                {profileData.name?.split(' ').map((n) => n[0]).join('').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-gray-900">{profileData.name}</h3>
                <p className="break-all text-sm text-gray-500">{profileData.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge variant="info">{profileData.class_name || 'Sem turma'}</Badge>
                  <Badge variant="neutral">Matrícula: {profileData.enrollment || '-'}</Badge>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:gap-6">
              <Card title="Notas" icon={BookOpen} className="px-3 sm:px-4">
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

              <Card title="Frequência" icon={Calendar} className="px-3 sm:px-4">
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
      </Drawer>
    </div>
  );
}

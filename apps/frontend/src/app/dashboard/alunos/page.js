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
import { Tabs } from '@/components/ui/Tabs';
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
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

const { USER_ROLES } = contracts;
const ATTENDANCE_PAGE_SIZE = 10;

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
  const [attendancePage, setAttendancePage] = useState(1);
  const [selectedAttendanceSubjectKey, setSelectedAttendanceSubjectKey] = useState(null);
  const [academicTab, setAcademicTab] = useState('grades');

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
        const updatedClassId = form.class_id ? parseInt(form.class_id, 10) : null;
        const classChanged = String(updatedClassId) !== String(profileData?.class_id ?? null);
        const updatedSubjects = classChanged
          ? updatedClassId
            ? await api.get(`/classes/${updatedClassId}/subjects`).catch(() => [])
            : []
          : profileData?.subjects || [];
        setProfileData((current) => current ? {
          ...current,
          name: form.name,
          email: form.email,
          enrollment: form.enrollment,
          birth_date: form.birth_date,
          class_id: updatedClassId,
          class_name: updatedClassName,
          subjects: Array.isArray(updatedSubjects) ? updatedSubjects : [],
        } : current);
        setSelectedAttendanceSubjectKey(null);
        setAttendancePage(1);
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
    setAttendancePage(1);
    setSelectedAttendanceSubjectKey(null);
    setAcademicTab('grades');
    setProfileData(null);
    setProfileDrawerMode('profile');
    setEditingStudent(null);
    setProfileDrawerOpen(true);
    try {
      const [gradesRes, attendanceRes, subjectsRes] = await Promise.all([
        api.get(`/students/${student.id}/grades`).catch(() => []),
        api.get(`/students/${student.id}/attendance`).catch(() => []),
        student.class_id ? api.get(`/classes/${student.class_id}/subjects`).catch(() => []) : Promise.resolve([]),
      ]);
      setProfileData({
        ...student,
        grades: Array.isArray(gradesRes) ? gradesRes : [],
        attendance: Array.isArray(attendanceRes) ? attendanceRes : [],
        subjects: Array.isArray(subjectsRes) ? subjectsRes : [],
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

  const attendanceRecords = profileData?.attendance || [];
  const attendanceGroupsByKey = new Map();
  const subjectNameKey = (value) => (value || '').trim().toLocaleLowerCase('pt-BR');
  const getGroupKey = (subjectId, subjectName) => subjectId != null
    ? `subject-${subjectId}`
    : subjectNameKey(subjectName)
      ? `name-${subjectNameKey(subjectName)}`
      : 'unassigned';

  (profileData?.subjects || []).forEach((subject) => {
    const subjectId = subject.subject_id ?? subject.id;
    const name = subject.subject_name?.trim() || subject.name?.trim() || 'Matéria sem nome';
    const key = getGroupKey(subjectId, name);
    if (!attendanceGroupsByKey.has(key)) {
      attendanceGroupsByKey.set(key, { key, subjectId, name, code: subject.code || '', records: [], present: 0, absent: 0, excused: 0 });
    }
  });

  attendanceRecords.forEach((record) => {
    const name = record.subject_name?.trim() || '';
    const directKey = record.subject_id != null ? getGroupKey(record.subject_id, name) : null;
    let group = directKey ? attendanceGroupsByKey.get(directKey) : null;
    if (!group && name) {
      group = [...attendanceGroupsByKey.values()].find((item) => subjectNameKey(item.name) === subjectNameKey(name));
    }
    if (!group) {
      const key = getGroupKey(record.subject_id, name);
      group = attendanceGroupsByKey.get(key);
      if (!group) {
        const subjectName = name || 'Sem matéria vinculada';
        group = { key, subjectId: record.subject_id, name: subjectName, code: '', records: [], present: 0, absent: 0, excused: 0 };
        attendanceGroupsByKey.set(key, group);
      }
    }
    group.records.push(record);
    if (record.status === 'presente') group.present += 1;
    if (record.status === 'ausente') group.absent += 1;
    if (record.status === 'justificado') group.excused += 1;
  });

  const attendanceGroups = [...attendanceGroupsByKey.values()].sort((first, second) => first.name.localeCompare(second.name, 'pt-BR'));
  const selectedAttendanceGroup = attendanceGroups.find((group) => group.key === selectedAttendanceSubjectKey) || null;
  const selectedAttendanceRecords = selectedAttendanceGroup?.records || [];
  const attendancePageCount = Math.max(1, Math.ceil(selectedAttendanceRecords.length / ATTENDANCE_PAGE_SIZE));
  const attendanceStartIndex = (attendancePage - 1) * ATTENDANCE_PAGE_SIZE;
  const visibleAttendance = selectedAttendanceRecords.slice(attendanceStartIndex, attendanceStartIndex + ATTENDANCE_PAGE_SIZE);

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
        headerActions={profileDrawerMode === 'profile' && profileData ? <Button type="button" size="sm" icon={Pencil} aria-label="Editar aluno" title="Editar aluno" onClick={() => openEdit(profileData)}>
          <span className="hidden sm:inline">Editar aluno</span>
        </Button> : null}
        footer={profileDrawerMode === 'edit' ? (
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => { setProfileDrawerMode('profile'); setEditingStudent(null); }}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Salvar alterações</Button>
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

            <section aria-labelledby="student-academic-heading" className="space-y-4">
              <div>
                <h3 id="student-academic-heading" className="text-base font-semibold text-foreground">Acompanhamento acadêmico</h3>
                <p className="mt-1 text-sm text-muted-foreground">Consulte notas e registros de frequência do aluno.</p>
              </div>
              <Tabs
                tabs={[
                  { key: 'grades', label: `Notas (${profileData.grades.length})`, icon: BookOpen },
                  { key: 'attendance', label: `Matérias (${attendanceGroups.length})`, icon: Calendar },
                ]}
                activeTab={academicTab}
                onChange={setAcademicTab}
              />
              {academicTab === 'grades' ? (
                profileData.grades.length > 0 ? (
                  <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
                    {profileData.grades.map((g) => (
                      <div key={g.id} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/40 p-3">
                        <div className="min-w-0">
                          <p className="break-words text-sm font-medium text-foreground">{g.assessment_title}</p>
                          <p className="text-xs text-muted-foreground">{g.subject_name}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="text-sm font-bold text-foreground">{g.score}</p>
                          <p className="text-xs text-muted-foreground">/{g.max_score}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : <EmptyState title="Sem notas" description="Nenhuma nota registrada." />
              ) : selectedAttendanceGroup ? (
                <div className="space-y-4">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={ChevronLeft}
                    onClick={() => {
                      setSelectedAttendanceSubjectKey(null);
                      setAttendancePage(1);
                    }}
                  >
                    Voltar às matérias
                  </Button>

                  <section aria-labelledby="selected-attendance-subject" className="space-y-3">
                    <div className="flex flex-col gap-2 border-b border-border pb-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <h4 id="selected-attendance-subject" className="text-base font-semibold text-foreground">{selectedAttendanceGroup.name}</h4>
                        {selectedAttendanceGroup.code ? <p className="mt-0.5 text-sm text-muted-foreground">Código {selectedAttendanceGroup.code}</p> : null}
                      </div>
                      <Badge variant="neutral">{selectedAttendanceRecords.length} {selectedAttendanceRecords.length === 1 ? 'registro' : 'registros'}</Badge>
                    </div>

                    {selectedAttendanceRecords.length > 0 ? (
                      <>
                        <div className="flex flex-wrap gap-1.5" aria-label={`Resumo de frequência em ${selectedAttendanceGroup.name}`}>
                          <Badge variant="success" size="sm">{selectedAttendanceGroup.present} presentes</Badge>
                          <Badge variant="danger" size="sm">{selectedAttendanceGroup.absent} ausentes</Badge>
                          <Badge variant="info" size="sm">{selectedAttendanceGroup.excused} justificadas</Badge>
                        </div>
                        <div className="overflow-hidden rounded-xl border border-border divide-y divide-border">
                          {visibleAttendance.map((record) => (
                            <div key={record.id} className="flex items-center justify-between gap-3 px-3 py-3 sm:px-4">
                              <p className="text-sm font-medium text-foreground">{formatDate(record.date)}</p>
                              <Badge
                                variant={
                                  record.status === 'presente'
                                    ? 'success'
                                    : record.status === 'ausente'
                                    ? 'danger'
                                    : record.status === 'justificado'
                                    ? 'info'
                                    : 'warning'
                                }
                                size="sm"
                              >
                                {record.status}
                              </Badge>
                            </div>
                          ))}
                        </div>
                        <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:items-center sm:justify-between">
                          <p className="text-sm text-muted-foreground" aria-live="polite">
                            Exibindo {attendanceStartIndex + 1}–{Math.min(attendanceStartIndex + ATTENDANCE_PAGE_SIZE, selectedAttendanceRecords.length)} de {selectedAttendanceRecords.length} registros
                          </p>
                          <div className="flex items-center gap-2">
                            <Button type="button" variant="outline" size="sm" icon={ChevronLeft} disabled={attendancePage <= 1} onClick={() => setAttendancePage((page) => Math.max(1, page - 1))}>
                              Anterior
                            </Button>
                            <span className="min-w-16 text-center text-sm text-muted-foreground">{attendancePage} de {attendancePageCount}</span>
                            <Button type="button" variant="outline" size="sm" icon={ChevronRight} disabled={attendancePage >= attendancePageCount} onClick={() => setAttendancePage((page) => Math.min(attendancePageCount, page + 1))}>
                              Próxima
                            </Button>
                          </div>
                        </div>
                      </>
                    ) : <EmptyState title="Sem frequência registrada" description="Ainda não há registros para esta matéria." />}
                  </section>
                </div>
              ) : attendanceGroups.length > 0 ? (
                <section aria-labelledby="student-subjects-heading" className="space-y-3">
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                      <h4 id="student-subjects-heading" className="text-sm font-semibold text-foreground">Matérias da turma</h4>
                      <p className="mt-1 text-sm text-muted-foreground">Escolha uma matéria para consultar a frequência.</p>
                    </div>
                    <Badge variant="neutral">{attendanceGroups.length} {attendanceGroups.length === 1 ? 'matéria' : 'matérias'}</Badge>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-border divide-y divide-border">
                    {attendanceGroups.map((group) => (
                      <button
                        key={group.key}
                        type="button"
                        aria-label={`Ver frequência de ${group.name}`}
                        onClick={() => {
                          setSelectedAttendanceSubjectKey(group.key);
                          setAttendancePage(1);
                        }}
                        className="group flex w-full items-center justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset sm:px-4"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium text-foreground">{group.name}</span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {group.records.length > 0
                              ? `${group.records.length} ${group.records.length === 1 ? 'registro de frequência' : 'registros de frequência'}`
                              : 'Sem registros de frequência'}
                          </span>
                        </span>
                        <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                      </button>
                    ))}
                  </div>
                </section>
              ) : <EmptyState title="Sem matérias" description="Não há matérias vinculadas à turma deste aluno." />}
            </section>
          </div>
        ) : (
          <EmptyState title="Erro" description="Não foi possível carregar o perfil." />
        )}
      </Drawer>
    </div>
  );
}

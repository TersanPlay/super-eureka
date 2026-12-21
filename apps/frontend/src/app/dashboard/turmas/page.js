'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  UserCheck,
} from 'lucide-react';

export default function TurmasPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  const [classDrawerOpen, setClassDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('create');
  const [editingClass, setEditingClass] = useState(null);
  const [selectedClass, setSelectedClass] = useState(null);
  const [activeDetailsTab, setActiveDetailsTab] = useState('subjects');
  const detailRequestId = useRef(0);

  const [classStudents, setClassStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  const [classSubjects, setClassSubjects] = useState([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    grade: '',
    year: '',
    period: 'Manhã',
    max_students: 40,
  });

  const fetchClasses = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/classes');
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar turmas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
  }, [fetchClasses]);

  const openCreate = () => {
    setDrawerMode('create');
    setEditingClass(null);
    setSelectedClass(null);
    setForm({ name: '', grade: '', year: '', period: 'Manhã', max_students: 40 });
    setClassDrawerOpen(true);
  };

  const openEdit = (cls) => {
    const classToEdit = cls || selectedClass;
    if (!classToEdit) return;
    setDrawerMode('edit');
    setEditingClass(classToEdit);
    setForm({
      name: classToEdit.name || '',
      grade: classToEdit.grade || '',
      year: classToEdit.year || '',
      period: classToEdit.period || 'Manhã',
      max_students: classToEdit.max_students || 40,
    });
    setClassDrawerOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingClass) {
        await api.put(`/classes/${editingClass.id}`, form);
        alert('Turma atualizada com sucesso!');
      } else {
        await api.post('/classes', form);
        alert('Turma criada com sucesso!');
      }
      setClassDrawerOpen(false);
      fetchClasses();
    } catch (err) {
      alert(err.message || 'Erro ao salvar turma');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir esta turma?')) return;
    try {
      await api.delete(`/classes/${id}`);
      alert('Turma excluída com sucesso!');
      setClassDrawerOpen(false);
      setSelectedClass(null);
      fetchClasses();
    } catch (err) {
      alert(err.message || 'Erro ao excluir turma');
    }
  };

  const openClassDetails = async (cls) => {
    const requestId = detailRequestId.current + 1;
    detailRequestId.current = requestId;
    setSelectedClass(cls);
    setActiveDetailsTab('subjects');
    setDrawerMode('details');
    setEditingClass(null);
    setClassStudents([]);
    setClassSubjects([]);
    setStudentsLoading(true);
    setSubjectsLoading(true);
    setClassDrawerOpen(true);

    const [studentsResult, subjectsResult] = await Promise.allSettled([
      api.get(`/classes/${cls.id}/students`),
      api.get(`/classes/${cls.id}/subjects`),
    ]);

    if (detailRequestId.current !== requestId) return;

    if (studentsResult.status === 'fulfilled') {
      setClassStudents(Array.isArray(studentsResult.value) ? studentsResult.value : []);
    } else {
      alert(studentsResult.reason?.message || 'Erro ao carregar alunos');
    }
    if (subjectsResult.status === 'fulfilled') {
      setClassSubjects(Array.isArray(subjectsResult.value) ? subjectsResult.value : []);
    } else {
      alert(subjectsResult.reason?.message || 'Erro ao carregar disciplinas');
    }
    setStudentsLoading(false);
    setSubjectsLoading(false);
  };

  const filteredClasses = classes.filter((c) => {
    const matchSearch = !search || (c.name || '').toLowerCase().includes(search.toLowerCase());
    const matchYear = !yearFilter || String(c.year) === yearFilter;
    const matchPeriod = !periodFilter || (c.period || '').toLowerCase() === periodFilter.toLowerCase();
    return matchSearch && matchYear && matchPeriod;
  });

  const years = [...new Set(classes.map((c) => String(c.year)).filter(Boolean))];

  const columns = [
    { key: 'name', label: 'Nome' },
    { key: 'grade', label: 'Série' },
    { key: 'year', label: 'Ano' },
    { key: 'period', label: 'Período' },
    { key: 'max_students', label: 'Máx. Alunos' },
    {
      key: 'active',
      label: 'Status',
      render: (val) => (
        <Badge variant={val === 1 || val === true ? 'success' : 'danger'}>
          {val === 1 || val === true ? 'Ativa' : 'Inativa'}
        </Badge>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader eyebrow="Acadêmico" title="Turmas" description="Organize as turmas e acompanhe seus alunos e disciplinas." action={<Button onClick={openCreate} icon={Plus}>Nova Turma</Button>} />

      {/* Filtros */}
      <FilterPanel title="Filtrar turmas" count={`${filteredClasses.length} ${filteredClasses.length === 1 ? 'turma' : 'turmas'}`} onClear={() => { setSearch(''); setYearFilter(''); setPeriodFilter(''); }} contentClassName="md:grid-cols-3">
          <Input
            label="Buscar por nome"
            icon={Search}
            placeholder="Nome da turma..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Select
            label="Ano Letivo"
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            options={[{ value: '', label: 'Todos' }, ...years.map((y) => ({ value: y, label: y }))]}
          />
          <Select
            label="Período"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            options={[
              { value: '', label: 'Todos' },
              { value: 'Manhã', label: 'Manhã' },
              { value: 'Tarde', label: 'Tarde' },
              { value: 'Noite', label: 'Noite' },
            ]}
          />
      </FilterPanel>

      {/* Tabela */}
      <Card className="px-5 py-5">
        <DataTable columns={columns} data={filteredClasses} loading={loading} onRowClick={openClassDetails} />
      </Card>

      {/* Painel lateral de detalhes, criação e edição */}
      <Drawer
        isOpen={classDrawerOpen}
        onClose={() => setClassDrawerOpen(false)}
        title={drawerMode === 'details' ? selectedClass?.name || 'Detalhes da Turma' : drawerMode === 'edit' ? 'Editar Turma' : 'Nova Turma'}
        headerActions={drawerMode === 'details' && selectedClass ? <>
          <Button type="button" variant="destructive" size="sm" icon={Trash2} aria-label="Excluir turma" title="Excluir turma" onClick={() => handleDelete(selectedClass.id)}>
            <span className="hidden sm:inline">Excluir turma</span>
          </Button>
          <Button type="button" variant="outline" size="sm" icon={Pencil} className="font-semibold text-foreground" aria-label="Editar turma" title="Editar turma" onClick={() => openEdit(selectedClass)}>
            <span className="hidden sm:inline">Editar turma</span>
          </Button>
        </> : null}
        footer={drawerMode !== 'details' ? (
            <div className="flex justify-end gap-3">
              <Button variant="ghost" onClick={() => setClassDrawerOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSave}>{drawerMode === 'edit' ? 'Salvar' : 'Criar'}</Button>
            </div>
        ) : null}
      >
        {drawerMode === 'details' && selectedClass ? (
          <div className="space-y-6">
            <section aria-labelledby="class-summary-heading">
              <h3 id="class-summary-heading" className="mb-3 text-sm font-semibold text-foreground">Informações da turma</h3>
              <dl className="grid grid-cols-2 gap-3">
                {[
                  ['Série', selectedClass.grade || '—'],
                  ['Ano letivo', selectedClass.year || '—'],
                  ['Período', selectedClass.period || '—'],
                  ['Limite de alunos', selectedClass.max_students ?? '—'],
                  ['Situação', selectedClass.active === 1 || selectedClass.active === true ? 'Ativa' : 'Inativa'],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-xl border border-border bg-muted/40 p-3">
                    <dt className="text-xs text-muted-foreground">{label}</dt>
                    <dd className="mt-1 text-sm font-medium text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <Tabs
              tabs={[
                { key: 'subjects', label: `Disciplinas (${subjectsLoading ? '…' : classSubjects.length})`, icon: BookOpen },
                { key: 'students', label: `Alunos (${studentsLoading ? '…' : classStudents.length})`, icon: UserCheck },
              ]}
              activeTab={activeDetailsTab}
              onChange={setActiveDetailsTab}
            />

            {activeDetailsTab === 'subjects' ? (
              <section aria-label="Disciplinas vinculadas" className="space-y-3">
                {subjectsLoading ? <div className="flex justify-center py-8"><LoadingSpinner /></div> : classSubjects.length ? (
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {classSubjects.map((subject) => (
                      <div key={subject.id} className="flex items-start justify-between gap-3 p-3 sm:p-4">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{subject.subject_name}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{subject.code || 'Sem código'}{subject.workload ? ` · ${subject.workload}h` : ''}</p>
                        </div>
                        <p className="shrink-0 text-right text-xs text-muted-foreground">{subject.teacher_name || 'Sem professor'}</p>
                      </div>
                    ))}
                  </div>
                ) : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Nenhuma disciplina vinculada a esta turma.</p>}
              </section>
            ) : (
              <section aria-label="Alunos matriculados" className="space-y-3">
                {studentsLoading ? <div className="flex justify-center py-8"><LoadingSpinner /></div> : classStudents.length ? (
                  <div className="divide-y divide-border rounded-xl border border-border">
                    {classStudents.map((student) => (
                      <div key={student.id} className="flex min-w-0 items-center justify-between gap-3 p-3 sm:p-4">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">{student.name}</p>
                          <p className="truncate text-xs text-muted-foreground">{student.email || 'Sem e-mail'}</p>
                        </div>
                        <p className="shrink-0 text-right text-xs text-muted-foreground">{student.enrollment || 'Sem matrícula'}</p>
                      </div>
                    ))}
                  </div>
                ) : <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">Nenhum aluno matriculado nesta turma.</p>}
              </section>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <Input label="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Série" value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} required />
            <Input label="Ano Letivo" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} required />
            <Select label="Período" value={form.period} onChange={(e) => setForm({ ...form, period: e.target.value })} options={[
              { value: 'Manhã', label: 'Manhã' },
              { value: 'Tarde', label: 'Tarde' },
              { value: 'Noite', label: 'Noite' },
            ]} />
            <Input label="Máximo de Alunos" type="number" value={form.max_students} onChange={(e) => setForm({ ...form, max_students: parseInt(e.target.value) || 40 })} />
          </div>
        )}
      </Drawer>
    </div>
  );
}

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Pencil,
  Trash2,
  FileText,
  Search,
  Award,
  ClipboardCheck,
} from 'lucide-react';

const typeOptions = [
  { value: '', label: 'Todos' },
  { value: 'prova_objetiva', label: 'Prova Objetiva' },
  { value: 'prova_discursiva', label: 'Prova Discursiva' },
  { value: 'trabalho', label: 'Trabalho' },
  { value: 'participacao', label: 'Participação' },
  { value: 'atividade', label: 'Atividade' },
  { value: 'comportamento', label: 'Comportamento' },
];

const typeBadgeVariant = {
  prova_objetiva: 'info',
  prova_discursiva: 'info',
  trabalho: 'warning',
  participacao: 'success',
  atividade: 'neutral',
  comportamento: 'danger',
};

const typeLabel = (val) => typeOptions.find((o) => o.value === val)?.label || val;

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'pendente', label: 'Pendente' },
  { value: 'em_andamento', label: 'Em Andamento' },
  { value: 'finalizada', label: 'Finalizada' },
];

const statusBadgeVariant = {
  pendente: 'warning',
  em_andamento: 'info',
  finalizada: 'success',
  concluida: 'success',
};

const statusLabel = (val) => val === 'concluida'
  ? 'Finalizada'
  : statusOptions.find((o) => o.value === val)?.label || val;

const tabItems = [
  { key: 'todas', label: 'Todas', icon: ClipboardCheck },
  { key: 'pendente', label: 'Pendentes', icon: FileText },
  { key: 'em_andamento', label: 'Em Andamento', icon: ClipboardCheck },
  { key: 'finalizada', label: 'Finalizadas', icon: Award },
];

const emptyForm = {
  title: '',
  type: 'prova_objetiva',
  class_id: '',
  subject_id: '',
  weight: 1,
  max_score: 10,
  due_date: '',
  description: '',
  status: 'pendente',
};

export default function AvaliacoesPage() {
  const { user } = useAuth();

  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [activeTab, setActiveTab] = useState('todas');
  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const [assessmentDrawerOpen, setAssessmentDrawerOpen] = useState(false);
  const [editingAssessment, setEditingAssessment] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [gradesDrawerOpen, setGradesDrawerOpen] = useState(false);
  const [currentAssessment, setCurrentAssessment] = useState(null);
  const [students, setStudents] = useState([]);
  const [gradesMap, setGradesMap] = useState({});
  const [gradesLoading, setGradesLoading] = useState(false);
  const [savingGrades, setSavingGrades] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const data = await api.get('/classes');
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const data = await api.get('/subjects');
      setSubjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (classFilter) params.append('class_id', classFilter);
      if (subjectFilter) params.append('subject_id', subjectFilter);
      if (activeTab !== 'todas') params.append('status', activeTab);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/assessments${query}`);
      setAssessments(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar avaliações');
    } finally {
      setLoading(false);
    }
  }, [classFilter, subjectFilter, activeTab]);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
  }, [fetchClasses, fetchSubjects]);

  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  const openCreate = () => {
    setEditingAssessment(null);
    setForm(emptyForm);
    setAssessmentDrawerOpen(true);
  };

  const openEdit = (assessment) => {
    setEditingAssessment(assessment);
    setForm({
      title: assessment.title || '',
      type: assessment.type || 'prova_objetiva',
      class_id: assessment.class_id ? String(assessment.class_id) : '',
      subject_id: assessment.subject_id ? String(assessment.subject_id) : '',
      weight: assessment.weight ?? 1,
      max_score: assessment.max_score ?? 10,
      due_date: assessment.due_date ? assessment.due_date.slice(0, 10) : '',
      description: assessment.description || '',
      status: assessment.status || 'pendente',
    });
    setAssessmentDrawerOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        class_id: parseInt(form.class_id) || null,
        subject_id: parseInt(form.subject_id) || null,
        teacher_id: user?.id || null,
        weight: Number(form.weight) || 1,
        max_score: Number(form.max_score) || 10,
      };
      if (editingAssessment) {
        await api.put(`/assessments/${editingAssessment.id}`, payload);
        alert('Avaliação atualizada com sucesso!');
      } else {
        await api.post('/assessments', payload);
        alert('Avaliação criada com sucesso!');
      }
      setAssessmentDrawerOpen(false);
      fetchAssessments();
    } catch (err) {
      alert(err.message || 'Erro ao salvar avaliação');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir esta avaliação?')) return;
    try {
      await api.delete(`/assessments/${id}`);
      alert('Avaliação excluída com sucesso!');
      fetchAssessments();
    } catch (err) {
      alert(err.message || 'Erro ao excluir avaliação');
    }
  };

  const openGradesModal = async (assessment) => {
    setCurrentAssessment(assessment);
    setGradesDrawerOpen(true);
    setGradesLoading(true);
    try {
      const [studentsData, gradesData] = await Promise.all([
        api.get(`/classes/${assessment.class_id}/students`).catch(() => []),
        api.get(`/assessments/${assessment.id}/grades`).catch(() => []),
      ]);
      const studentsList = Array.isArray(studentsData) ? studentsData : [];
      const gradesList = Array.isArray(gradesData) ? gradesData : [];
      setStudents(studentsList);

      const map = {};
      studentsList.forEach((s) => {
        const existing = gradesList.find((g) => g.student_id === s.id);
        map[s.id] = {
          student_id: s.id,
          assessment_id: assessment.id,
          score: existing ? existing.score : '',
          feedback: existing ? existing.feedback || '' : '',
          status: existing && existing.score != null ? existing.status || 'pendente' : 'pendente',
          gradeId: existing ? existing.id : null,
        };
      });
      setGradesMap(map);
    } catch (err) {
      alert(err.message || 'Erro ao carregar dados para lançamento de notas');
    } finally {
      setGradesLoading(false);
    }
  };

  const handleSaveGrades = async () => {
    setSavingGrades(true);
    try {
      const gradesList = Object.values(gradesMap).map((g) => ({
        student_id: g.student_id,
        assessment_id: g.assessment_id,
        score: g.score === '' || g.score == null ? null : Number(g.score),
        feedback: g.feedback || null,
        status: g.status || 'aprovado',
      }));
      await api.post('/grades/batch', { grades: gradesList });
      alert('Notas salvas com sucesso!');
      await Promise.all([fetchAssessments(), openGradesModal(currentAssessment)]);
    } catch (err) {
      alert(err.message || 'Erro ao salvar notas');
    } finally {
      setSavingGrades(false);
    }
  };

  const updateGrade = (studentId, field, value) => {
    setGradesMap((prev) => ({
      ...prev,
      [studentId]: { ...prev[studentId], [field]: value },
    }));
  };

  const classAverage = useMemo(() => {
    const values = Object.values(gradesMap)
      .map((g) => g.score)
      .filter((score) => score !== '' && score !== null && score !== undefined)
      .map(Number)
      .filter(Number.isFinite);
    if (values.length === 0) return 0;
    return Number((values.reduce((a, b) => a + b, 0) / values.length).toFixed(2));
  }, [gradesMap]);

  const filteredAssessments = useMemo(() => {
    return assessments.filter((a) => {
      const matchType = !typeFilter || a.type === typeFilter;
      return matchType;
    });
  }, [assessments, typeFilter]);

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Todas' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const columns = [
    { key: 'title', label: 'Título' },
    {
      key: 'type',
      label: 'Tipo',
      render: (val) => (
        <Badge variant={typeBadgeVariant[val] || 'neutral'} size="sm">
          {typeLabel(val)}
        </Badge>
      ),
    },
    { key: 'subject_name', label: 'Disciplina' },
    { key: 'class_name', label: 'Turma' },
    { key: 'weight', label: 'Peso' },
    { key: 'max_score', label: 'Nota Máxima' },
    {
      key: 'due_date',
      label: 'Data',
      render: (val) => formatDate(val),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val, row) => {
        const displayStatus = row.effective_status || val;
        return (
          <Badge variant={statusBadgeVariant[displayStatus] || 'neutral'} size="sm">
            {statusLabel(displayStatus)}
          </Badge>
        );
      },
    },
    ...(activeTab === 'finalizada' ? [{
      key: 'reproved_count',
      label: 'Alunos reprovados',
      render: (value) => (
        value > 0
          ? <Badge variant="danger" size="sm">{value} {value === 1 ? 'reprovado' : 'reprovados'}</Badge>
          : <span className="text-sm text-muted-foreground">Nenhum</span>
      ),
    }] : []),
    {
      key: 'actions',
      label: 'Ações',
      className: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={(event) => {
              event.stopPropagation();
              handleDelete(row.id);
            }}
            className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
            title="Excluir"
            aria-label={`Excluir ${row.title}`}
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader eyebrow="Pedagógico" title="Avaliações" description="Organize avaliações por turma, disciplina, tipo e situação." action={<Button onClick={openCreate} icon={Plus}>Nova Avaliação</Button>} />

      {/* Tabs */}
      <Card className="p-0 overflow-hidden">
        <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
      </Card>

      {/* Filtros */}
      <FilterPanel title="Filtrar avaliações" count={`${filteredAssessments.length} ${filteredAssessments.length === 1 ? 'avaliação' : 'avaliações'}`} onClear={() => { setClassFilter(''); setSubjectFilter(''); setTypeFilter(''); }} contentClassName="md:grid-cols-3">
          <Select
            label="Turma"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            options={classOptions}
          />
          <Select
            label="Disciplina"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            options={subjectOptions}
          />
          <Select
            label="Tipo"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            options={typeOptions}
          />
      </FilterPanel>

      {/* Tabela */}
      <Card className="px-5 py-5">
        <DataTable
          columns={columns}
          data={filteredAssessments}
          loading={loading}
          emptyMessage="Nenhuma avaliação encontrada"
          onRowClick={openGradesModal}
          selectedRowId={currentAssessment?.id ?? null}
          rowInteractionClassName="hover:bg-primary/5 active:bg-primary/10"
          selectedRowClassName="bg-primary/10 hover:bg-primary/10"
        />
      </Card>

      {/* Drawer de criação e edição */}
      <Drawer
        isOpen={assessmentDrawerOpen}
        onClose={() => setAssessmentDrawerOpen(false)}
        title={editingAssessment ? 'Editar Avaliação' : 'Nova Avaliação'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setAssessmentDrawerOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingAssessment ? 'Salvar' : 'Criar'}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Título"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            required
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Tipo"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              options={typeOptions.filter((o) => o.value !== '')}
              required
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={statusOptions.filter((o) => o.value !== '')}
              required
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Turma"
              value={form.class_id}
              onChange={(e) => setForm({ ...form, class_id: e.target.value })}
              options={[{ value: '', label: 'Selecione...' }, ...classes.map((c) => ({ value: String(c.id), label: c.name }))]}
              required
            />
            <Select
              label="Disciplina"
              value={form.subject_id}
              onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
              options={[{ value: '', label: 'Selecione...' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]}
              required
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <Input
              label="Peso"
              type="number"
              value={form.weight}
              onChange={(e) => setForm({ ...form, weight: e.target.value })}
              required
            />
            <Input
              label="Nota Máxima"
              type="number"
              value={form.max_score}
              onChange={(e) => setForm({ ...form, max_score: e.target.value })}
              required
            />
            <Input
              label="Data de Entrega"
              type="date"
              value={form.due_date}
              onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Descrição</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
      </Drawer>

      {/* Drawer para lançamento de notas */}
      <Drawer
        isOpen={gradesDrawerOpen}
        onClose={() => setGradesDrawerOpen(false)}
        title="Lançar Notas"
        desktopWidth="seventy"
        headerActions={currentAssessment && (
          <Button
            variant="outline"
            size="sm"
            icon={Pencil}
            onClick={() => {
              openEdit(currentAssessment);
              setGradesDrawerOpen(false);
            }}
            aria-label={`Editar avaliação ${currentAssessment.title}`}
          >
            <span className="hidden sm:inline">Editar avaliação</span>
          </Button>
        )}
      >
        {currentAssessment && (
          <div className="mb-4 rounded-xl border border-border bg-muted/40 p-4">
            <p className="text-sm font-semibold text-foreground">{currentAssessment.title}</p>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1 text-sm text-foreground">
                <p className="font-medium">
                  {currentAssessment.class_name} <span aria-hidden="true">•</span> {currentAssessment.subject_name} <span aria-hidden="true">•</span> Nota máxima: {currentAssessment.max_score}
                </p>
                <p className="text-muted-foreground">
                  Média da turma:{' '}
                  <span className="font-semibold text-foreground">{classAverage}</span>
                </p>
              </div>
              <div className="flex justify-end gap-2 sm:shrink-0">
                  <Button variant="ghost" onClick={() => setGradesDrawerOpen(false)}>
                    Cancelar
                  </Button>
                  <Button onClick={handleSaveGrades} loading={savingGrades}>
                    Salvar Notas
                  </Button>
              </div>
            </div>
          </div>
        )}
        {gradesLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : students.length > 0 ? (
          <>
          <div className="space-y-3 md:hidden">
            {students.map((student) => (
              <section key={student.id} className="space-y-4 rounded-xl border border-border bg-card p-4">
                <h3 className="text-sm font-semibold text-foreground">{student.name}</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block text-sm font-medium text-foreground">
                    Nota
                    <input
                      type="number"
                      min={0}
                      max={currentAssessment?.max_score || 10}
                      step="0.1"
                      className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                      value={gradesMap[student.id]?.score ?? ''}
                      onChange={(event) => updateGrade(student.id, 'score', event.target.value)}
                      aria-label={`Nota de ${student.name}`}
                    />
                  </label>
                  <label className="block text-sm font-medium text-foreground">
                    Status
                    <select
                      className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                      value={gradesMap[student.id]?.status || 'aprovado'}
                      onChange={(event) => updateGrade(student.id, 'status', event.target.value)}
                      aria-label={`Status da nota de ${student.name}`}
                    >
                      <option value="aprovado">Aprovado</option>
                      <option value="reprovado">Reprovado</option>
                      <option value="pendente">Pendente</option>
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-foreground sm:col-span-2">
                    Feedback
                    <input
                      type="text"
                      className="mt-1 h-10 w-full rounded-lg border border-input bg-background px-3 text-sm font-normal outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                      placeholder="Feedback..."
                      value={gradesMap[student.id]?.feedback || ''}
                      onChange={(event) => updateGrade(student.id, 'feedback', event.target.value)}
                      aria-label={`Feedback para ${student.name}`}
                    />
                  </label>
                </div>
              </section>
            ))}
          </div>
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[620px] divide-y divide-border">
              <thead className="bg-muted/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Aluno</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-28">Nota</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Feedback</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-muted-foreground uppercase w-32">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border bg-card">
                {students.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-sm text-gray-900">{s.name}</td>
                    <td className="px-4 py-3">
                      <input
                        type="number"
                        min={0}
                        max={currentAssessment?.max_score || 10}
                        step="0.1"
                        className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                        value={gradesMap[s.id]?.score ?? ''}
                        onChange={(e) => updateGrade(s.id, 'score', e.target.value)}
                        aria-label={`Nota de ${s.name}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="text"
                        className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                        placeholder="Feedback..."
                        value={gradesMap[s.id]?.feedback || ''}
                        onChange={(e) => updateGrade(s.id, 'feedback', e.target.value)}
                        aria-label={`Feedback para ${s.name}`}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <select
                        className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                        value={gradesMap[s.id]?.status || 'aprovado'}
                        onChange={(e) => updateGrade(s.id, 'status', e.target.value)}
                        aria-label={`Status da nota de ${s.name}`}
                      >
                        <option value="aprovado">Aprovado</option>
                        <option value="reprovado">Reprovado</option>
                        <option value="pendente">Pendente</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        ) : (
          <EmptyState title="Nenhum aluno" description="Esta turma não possui alunos matriculados." />
        )}
      </Drawer>
    </div>
  );
}

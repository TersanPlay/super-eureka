'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Pencil,
  Trash2,
  FolderOpen,
  ClipboardCheck,
  FileText,
  CheckCircle,
  XCircle,
  Award,
  Eye,
  Search,
} from 'lucide-react';

const typeOptions = [
  { value: 'trabalho_individual', label: 'Trabalho Individual' },
  { value: 'trabalho_grupo', label: 'Trabalho em Grupo' },
  { value: 'pesquisa', label: 'Pesquisa' },
  { value: 'projeto', label: 'Projeto' },
  { value: 'exercicio', label: 'Exercício' },
];

const typeLabel = (val) => typeOptions.find((o) => o.value === val)?.label || val;

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'aberto', label: 'Aberto' },
  { value: 'encerrado', label: 'Encerrado' },
];

const statusBadgeVariant = {
  aberto: 'info',
  encerrado: 'neutral',
};

const submissionStatusOptions = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'entregue', label: 'Entregue' },
  { value: 'corrigido', label: 'Corrigido' },
  { value: 'atrasado', label: 'Atrasado' },
];

const submissionStatusBadgeVariant = {
  pendente: 'warning',
  entregue: 'info',
  corrigido: 'success',
  atrasado: 'danger',
};

const tabItems = [
  { key: 'todos', label: 'Todos', icon: FolderOpen },
  { key: 'aberto', label: 'Abertos', icon: ClipboardCheck },
  { key: 'encerrado', label: 'Encerrados', icon: XCircle },
];

const emptyForm = {
  title: '',
  description: '',
  class_id: '',
  subject_id: '',
  type: 'trabalho_individual',
  due_date: '',
  status: 'aberto',
};

export default function TrabalhosPage() {
  const { user } = useAuth();

  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [activeTab, setActiveTab] = useState('todos');
  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [submissionsModalOpen, setSubmissionsModalOpen] = useState(false);
  const [currentAssignment, setCurrentAssignment] = useState(null);
  const [submissions, setSubmissions] = useState([]);
  const [studentsCount, setStudentsCount] = useState(0);
  const [submissionsLoading, setSubmissionsLoading] = useState(false);

  const [correctionModalOpen, setCorrectionModalOpen] = useState(false);
  const [currentSubmission, setCurrentSubmission] = useState(null);
  const [correctionForm, setCorrectionForm] = useState({ score: '', feedback: '', status: 'corrigido' });
  const [savingCorrection, setSavingCorrection] = useState(false);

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

  const fetchAssignments = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (classFilter) params.append('class_id', classFilter);
      if (subjectFilter) params.append('subject_id', subjectFilter);
      if (activeTab !== 'todos') params.append('status', activeTab);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/assignments${query}`);
      setAssignments(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar trabalhos');
    } finally {
      setLoading(false);
    }
  }, [classFilter, subjectFilter, activeTab]);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
  }, [fetchClasses, fetchSubjects]);

  useEffect(() => {
    fetchAssignments();
  }, [fetchAssignments]);

  const openCreate = () => {
    setEditingAssignment(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (assignment) => {
    setEditingAssignment(assignment);
    setForm({
      title: assignment.title || '',
      description: assignment.description || '',
      class_id: assignment.class_id ? String(assignment.class_id) : '',
      subject_id: assignment.subject_id ? String(assignment.subject_id) : '',
      type: assignment.type || 'trabalho_individual',
      due_date: assignment.due_date ? assignment.due_date.slice(0, 10) : '',
      status: assignment.status || 'aberto',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        class_id: parseInt(form.class_id) || null,
        subject_id: parseInt(form.subject_id) || null,
        teacher_id: user?.id || null,
      };
      if (editingAssignment) {
        await api.put(`/assignments/${editingAssignment.id}`, payload);
        alert('Trabalho atualizado com sucesso!');
      } else {
        await api.post('/assignments', payload);
        alert('Trabalho criado com sucesso!');
      }
      setModalOpen(false);
      fetchAssignments();
    } catch (err) {
      alert(err.message || 'Erro ao salvar trabalho');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este trabalho?')) return;
    try {
      await api.delete(`/assignments/${id}`);
      alert('Trabalho excluído com sucesso!');
      fetchAssignments();
    } catch (err) {
      alert(err.message || 'Erro ao excluir trabalho');
    }
  };

  const openSubmissionsModal = async (assignment) => {
    setCurrentAssignment(assignment);
    setSubmissionsModalOpen(true);
    setSubmissionsLoading(true);
    try {
      const [submissionsData, studentsData] = await Promise.all([
        api.get(`/assignments/${assignment.id}/submissions`).catch(() => []),
        api.get(`/classes/${assignment.class_id}/students`).catch(() => []),
      ]);
      const subs = Array.isArray(submissionsData) ? submissionsData : [];
      const studs = Array.isArray(studentsData) ? studentsData : [];
      setSubmissions(subs);
      setStudentsCount(studs.length);
    } catch (err) {
      alert(err.message || 'Erro ao carregar entregas');
    } finally {
      setSubmissionsLoading(false);
    }
  };

  const openCorrection = (submission) => {
    setCurrentSubmission(submission);
    setCorrectionForm({
      score: submission.score !== null && submission.score !== undefined ? String(submission.score) : '',
      feedback: submission.feedback || '',
      status: submission.status || 'corrigido',
    });
    setCorrectionModalOpen(true);
  };

  const handleSaveCorrection = async () => {
    if (!currentSubmission) return;
    setSavingCorrection(true);
    try {
      await api.put(`/assignments/${currentAssignment.id}/submissions/${currentSubmission.id}`, {
        score: correctionForm.score === '' ? null : Number(correctionForm.score),
        feedback: correctionForm.feedback || null,
        status: correctionForm.status,
      });
      alert('Correção salva com sucesso!');
      setCorrectionModalOpen(false);
      // Recarregar submissions
      const data = await api.get(`/assignments/${currentAssignment.id}/submissions`).catch(() => []);
      setSubmissions(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao salvar correção');
    } finally {
      setSavingCorrection(false);
    }
  };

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
    { key: 'subject_name', label: 'Disciplina' },
    { key: 'class_name', label: 'Turma' },
    {
      key: 'type',
      label: 'Tipo',
      render: (val) => <span className="text-sm text-gray-600">{typeLabel(val)}</span>,
    },
    {
      key: 'due_date',
      label: 'Data de Entrega',
      render: (val) => formatDate(val),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <Badge variant={statusBadgeVariant[val] || 'neutral'} size="sm">
          {val === 'aberto' ? 'Aberto' : 'Encerrado'}
        </Badge>
      ),
    },
    {
      key: 'submissions_count',
      label: 'Entregas',
      render: (_, row) => {
        // Contagem real será feita no modal; aqui mostramos placeholder se necessário
        return <span className="text-sm text-gray-600">-</span>;
      },
    },
    {
      key: 'actions',
      label: 'Ações',
      className: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => openSubmissionsModal(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
            title="Ver Entregas"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            onClick={() => openEdit(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
            title="Editar"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(row.id)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
            title="Excluir"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const submissionColumns = [
    { key: 'student_name', label: 'Aluno' },
    {
      key: 'submitted_at',
      label: 'Data de Entrega',
      render: (val) => (val ? formatDate(val) : '-'),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <Badge variant={submissionStatusBadgeVariant[val] || 'neutral'} size="sm">
          {submissionStatusOptions.find((o) => o.value === val)?.label || val}
        </Badge>
      ),
    },
    {
      key: 'score',
      label: 'Nota',
      render: (val) => (val !== null && val !== undefined ? val : '-'),
    },
    {
      key: 'actions',
      label: 'Ações',
      className: 'text-right',
      render: (_, row) => (
        <Button size="sm" variant="outline" onClick={() => openCorrection(row)}>
          Corrigir
        </Button>
      ),
    },
  ];

  const submissionsSummary = useMemo(() => {
    const total = studentsCount;
    const entregues = submissions.filter((s) => s.status === 'entregue' || s.status === 'corrigido').length;
    const pendentes = total - submissions.length;
    const corrigidos = submissions.filter((s) => s.status === 'corrigido').length;
    return { total, entregues, pendentes, corrigidos };
  }, [submissions, studentsCount]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Trabalhos Escolares</h1>
        <Button onClick={openCreate} icon={Plus}>
          Novo Trabalho
        </Button>
      </div>

      <Card className="p-0 overflow-hidden">
        <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
      </Card>

      <Card className="px-5 py-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
        </div>
      </Card>

      <Card className="px-5 py-5">
        <DataTable
          columns={columns}
          data={assignments}
          loading={loading}
          emptyMessage="Nenhum trabalho encontrado"
        />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAssignment ? 'Editar Trabalho' : 'Novo Trabalho'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingAssignment ? 'Salvar' : 'Criar'}</Button>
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
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Descrição</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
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
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Tipo"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              options={typeOptions}
              required
            />
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={[
                { value: 'aberto', label: 'Aberto' },
                { value: 'encerrado', label: 'Encerrado' },
              ]}
              required
            />
          </div>
          <Input
            label="Data de Entrega"
            type="date"
            value={form.due_date}
            onChange={(e) => setForm({ ...form, due_date: e.target.value })}
            required
          />
        </div>
      </Modal>

      {/* Modal Ver Entregas */}
      <Modal
        isOpen={submissionsModalOpen}
        onClose={() => setSubmissionsModalOpen(false)}
        title="Entregas do Trabalho"
        size="xl"
      >
        {currentAssignment && (
          <div className="mb-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm font-semibold text-gray-900">{currentAssignment.title}</p>
            <p className="text-xs text-gray-500">
              {currentAssignment.class_name} • {currentAssignment.subject_name} • Prazo: {formatDate(currentAssignment.due_date)}
            </p>
            {currentAssignment.description && (
              <p className="text-xs text-gray-600 mt-1">{currentAssignment.description}</p>
            )}
          </div>
        )}

        <div className="grid grid-cols-3 gap-4 mb-4">
          <div className="p-3 rounded-lg bg-blue-50 text-center">
            <p className="text-xl font-bold text-blue-600">{submissionsSummary.entregues}</p>
            <p className="text-xs text-blue-700">Entregues</p>
          </div>
          <div className="p-3 rounded-lg bg-yellow-50 text-center">
            <p className="text-xl font-bold text-yellow-600">{submissionsSummary.pendentes}</p>
            <p className="text-xs text-yellow-700">Pendentes</p>
          </div>
          <div className="p-3 rounded-lg bg-green-50 text-center">
            <p className="text-xl font-bold text-green-600">{submissionsSummary.corrigidos}</p>
            <p className="text-xs text-green-700">Corrigidos</p>
          </div>
        </div>

        {submissionsLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : (
          <DataTable
            columns={submissionColumns}
            data={submissions}
            loading={false}
            emptyMessage="Nenhuma entrega encontrada"
          />
        )}
      </Modal>

      {/* Modal Correção */}
      <Modal
        isOpen={correctionModalOpen}
        onClose={() => setCorrectionModalOpen(false)}
        title="Corrigir Entrega"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setCorrectionModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSaveCorrection} loading={savingCorrection}>
              Salvar Correção
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          {currentSubmission && (
            <p className="text-sm text-gray-700">
              Aluno: <span className="font-semibold">{currentSubmission.student_name}</span>
            </p>
          )}
          <Input
            label="Nota"
            type="number"
            min={0}
            max={10}
            step="0.1"
            value={correctionForm.score}
            onChange={(e) => setCorrectionForm({ ...correctionForm, score: e.target.value })}
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Feedback</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={3}
              value={correctionForm.feedback}
              onChange={(e) => setCorrectionForm({ ...correctionForm, feedback: e.target.value })}
            />
          </div>
          <Select
            label="Status"
            value={correctionForm.status}
            onChange={(e) => setCorrectionForm({ ...correctionForm, status: e.target.value })}
            options={submissionStatusOptions.filter((o) => o.value !== 'pendente')}
          />
        </div>
      </Modal>
    </div>
  );
}

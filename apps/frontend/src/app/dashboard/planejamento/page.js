'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Drawer } from '@/components/ui/Drawer';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  ClipboardList,
  Search,
  X,
} from 'lucide-react';

const periodOptions = [
  { value: '', label: 'Todos' },
  { value: '1º Bimestre', label: '1º Bimestre' },
  { value: '2º Bimestre', label: '2º Bimestre' },
  { value: '3º Bimestre', label: '3º Bimestre' },
  { value: '4º Bimestre', label: '4º Bimestre' },
  { value: '1º Trimestre', label: '1º Trimestre' },
  { value: '2º Trimestre', label: '2º Trimestre' },
  { value: '3º Trimestre', label: '3º Trimestre' },
  { value: '1º Semestre', label: '1º Semestre' },
  { value: '2º Semestre', label: '2º Semestre' },
  { value: 'Anual', label: 'Anual' },
];

const emptyForm = {
  title: '',
  class_id: '',
  subject_id: '',
  period_type: '1º Bimestre',
  date: '',
  objectives: '',
  skills: '',
  content: '',
  methodology: '',
  resources: '',
  evaluation: '',
  observations: '',
};

export default function PlanejamentoPage() {
  const { user } = useAuth();

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('details');
  const [viewPlan, setViewPlan] = useState(null);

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

  const fetchPlans = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (classFilter) params.append('class_id', classFilter);
      if (subjectFilter) params.append('subject_id', subjectFilter);
      if (periodFilter) params.append('period_type', periodFilter);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/lesson-plans${query}`);
      setPlans(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar planos de aula');
    } finally {
      setLoading(false);
    }
  }, [classFilter, subjectFilter, periodFilter]);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
  }, [fetchClasses, fetchSubjects]);

  useEffect(() => {
    fetchPlans();
  }, [fetchPlans]);

  const openCreate = () => {
    setEditingPlan(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (plan) => {
    setEditingPlan(plan);
    setViewPlan(plan);
    setForm({
      title: plan.title || '',
      class_id: plan.class_id ? String(plan.class_id) : '',
      subject_id: plan.subject_id ? String(plan.subject_id) : '',
      period_type: plan.period_type || '1º Bimestre',
      date: plan.date ? plan.date.slice(0, 10) : '',
      objectives: plan.objectives || '',
      skills: plan.skills || '',
      content: plan.content || '',
      methodology: plan.methodology || '',
      resources: plan.resources || '',
      evaluation: plan.evaluation || '',
      observations: plan.observations || '',
    });
    setDrawerMode('edit');
    setDrawerOpen(true);
  };

  const openView = (plan) => {
    setEditingPlan(null);
    setViewPlan(plan);
    setDrawerMode('details');
    setDrawerOpen(true);
  };

  const closeDrawer = () => setDrawerOpen(false);

  const returnToDetails = () => {
    setForm(emptyForm);
    setEditingPlan(null);
    setDrawerMode('details');
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        class_id: parseInt(form.class_id) || null,
        subject_id: parseInt(form.subject_id) || null,
        teacher_id: user?.id || null,
      };
      if (editingPlan) {
        await api.put(`/lesson-plans/${editingPlan.id}`, payload);
        alert('Plano de aula atualizado com sucesso!');
        const updatedPlan = await api.get(`/lesson-plans/${editingPlan.id}`);
        setViewPlan(updatedPlan);
        setEditingPlan(null);
        setDrawerMode('details');
      } else {
        await api.post('/lesson-plans', payload);
        alert('Plano de aula criado com sucesso!');
      }
      if (!editingPlan) setModalOpen(false);
      await fetchPlans();
    } catch (err) {
      alert(err.message || 'Erro ao salvar plano de aula');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este plano de aula?')) return;
    try {
      await api.delete(`/lesson-plans/${id}`);
      alert('Plano de aula excluído com sucesso!');
      fetchPlans();
    } catch (err) {
      alert(err.message || 'Erro ao excluir plano de aula');
    }
  };

  const filteredPlans = plans.filter((p) => {
    const matchSearch = !search || (p.title || '').toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Todas' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const periodTypeLabel = (val) => periodOptions.find((o) => o.value === val)?.label || val;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Planejamento Pedagógico</h1>
        <Button onClick={openCreate} icon={Plus}>
          Novo Plano de Aula
        </Button>
      </div>

      {/* Filtros */}
      <Card className="px-5 py-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          <Input
            label="Buscar por título"
            icon={Search}
            placeholder="Título do plano..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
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
            label="Período"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            options={periodOptions}
          />
        </div>
      </Card>

      {/* Lista de Planos */}
      <Card className="px-5 py-5">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : filteredPlans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredPlans.map((plan) => (
              <div
                key={plan.id}
                className="overflow-hidden rounded-xl border border-gray-200 bg-white hover:border-primary/40 hover:shadow-md transition-all"
              >
                <button
                  type="button"
                  onClick={() => openView(plan)}
                  className="block w-full p-5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
                  aria-label={`Ver detalhes do plano ${plan.title}`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        <ClipboardList className="w-4 h-4" />
                      </div>
                      <h3 className="font-semibold text-gray-900 line-clamp-1">{plan.title}</h3>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Disciplina:</span>
                      <span className="font-medium text-gray-700">{plan.subject_name || '-'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Turma:</span>
                      <span className="font-medium text-gray-700">{plan.class_name || '-'}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Data:</span>
                      <span className="font-medium text-gray-700">{formatLessonPlanDate(plan.date)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-400">Período:</span>
                      <Badge variant="info" size="sm">{periodTypeLabel(plan.period_type)}</Badge>
                    </div>
                  </div>
                </button>
                <div className="flex items-center justify-end gap-2 border-t border-gray-100 px-5 py-3">
                  <button
                    onClick={(event) => { event.stopPropagation(); openView(plan); }}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Ver Detalhes"
                    aria-label={`Ver detalhes de ${plan.title}`}
                  >
                    <Eye className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(event) => { event.stopPropagation(); openEdit(plan); }}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Editar"
                    aria-label={`Editar ${plan.title}`}
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(event) => { event.stopPropagation(); handleDelete(plan.id); }}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
                    title="Excluir"
                    aria-label={`Excluir ${plan.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="Nenhum plano de aula"
            description="Não há planos de aula cadastrados. Clique em 'Novo Plano de Aula' para criar."
          />
        )}
      </Card>

      {/* Modal de criação */}
      <Modal
        isOpen={modalOpen && !editingPlan}
        onClose={() => setModalOpen(false)}
        title="Novo Plano de Aula"
        size="lg"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Criar</Button>
          </div>
        }
      >
        <PlanFormFields
          form={form}
          setForm={setForm}
          classes={classes}
          subjects={subjects}
          periodOptions={periodOptions}
        />
      </Modal>

      <Drawer
        isOpen={drawerOpen}
        onClose={closeDrawer}
        title={drawerMode === 'edit' ? 'Editar Plano de Aula' : 'Detalhes do Plano de Aula'}
        headerActions={drawerMode === 'details' ? (
          <Button size="sm" icon={Pencil} onClick={() => openEdit(viewPlan)} disabled={!viewPlan}>
            <span className="hidden sm:inline">Editar</span>
          </Button>
        ) : null}
        footer={drawerMode === 'edit' ? (
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={returnToDetails}>Cancelar</Button>
            <Button onClick={handleSave}>Salvar alterações</Button>
          </div>
        ) : null}
      >
        {viewPlan && drawerMode === 'details' && (
          <div className="space-y-6">
            <section className="rounded-xl border border-border bg-muted/30 p-4 sm:p-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Título</span>
                <p className="text-sm text-gray-900 mt-0.5">{viewPlan.title}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Data</span>
                <p className="text-sm text-gray-900 mt-0.5">{formatLessonPlanDate(viewPlan.date)}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Turma</span>
                <p className="text-sm text-gray-900 mt-0.5">{viewPlan.class_name || '-'}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Disciplina</span>
                <p className="text-sm text-gray-900 mt-0.5">{viewPlan.subject_name || '-'}</p>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Período</span>
                <p className="text-sm text-gray-900 mt-0.5">
                  <Badge variant="info" size="sm">{periodTypeLabel(viewPlan.period_type)}</Badge>
                </p>
              </div>
              <div>
                <span className="text-xs font-semibold text-gray-500 uppercase">Professor</span>
                <p className="text-sm text-gray-900 mt-0.5">{viewPlan.teacher_name || '-'}</p>
              </div>
            </div>
            </section>
            <section className="rounded-xl border border-border p-4 sm:p-5 space-y-4">
              <h3 className="text-sm font-semibold text-foreground">Conteúdo do planejamento</h3>
              <DetailSection title="Objetivos" content={viewPlan.objectives} />
              <DetailSection title="Habilidades e Competências" content={viewPlan.skills} />
              <DetailSection title="Conteúdo Programático" content={viewPlan.content} />
              <DetailSection title="Metodologia" content={viewPlan.methodology} />
              <DetailSection title="Recursos Didáticos" content={viewPlan.resources} />
              <DetailSection title="Avaliação" content={viewPlan.evaluation} />
              <DetailSection title="Observações" content={viewPlan.observations} />
            </section>
          </div>
        )}
        {drawerMode === 'edit' && (
          <PlanFormFields
            form={form}
            setForm={setForm}
            classes={classes}
            subjects={subjects}
            periodOptions={periodOptions}
          />
        )}
      </Drawer>
    </div>
  );
}

function DetailSection({ title, content }) {
  if (!content) return null;
  return (
    <div>
      <h4 className="text-sm font-semibold text-gray-900 mb-1">{title}</h4>
      <p className="text-sm text-gray-600 whitespace-pre-line">{content}</p>
    </div>
  );
}

function formatLessonPlanDate(value) {
  if (!value) return '-';
  const dateOnly = String(value).slice(0, 10);
  const date = new Date(`${dateOnly}T12:00:00`);
  return Number.isNaN(date.getTime()) ? '-' : date.toLocaleDateString('pt-BR');
}

function PlanFormFields({ form, setForm, classes, subjects, periodOptions }) {
  const update = (field, value) => setForm((current) => ({ ...current, [field]: value }));
  const textareaClass = "w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50";

  return (
    <div className="space-y-4">
      <Input label="Título" value={form.title} onChange={(e) => update('title', e.target.value)} required />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Select label="Turma" value={form.class_id} onChange={(e) => update('class_id', e.target.value)} options={[{ value: '', label: 'Selecione...' }, ...classes.map((c) => ({ value: String(c.id), label: c.name }))]} required />
        <Select label="Disciplina" value={form.subject_id} onChange={(e) => update('subject_id', e.target.value)} options={[{ value: '', label: 'Selecione...' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]} required />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Select label="Tipo de Período" value={form.period_type} onChange={(e) => update('period_type', e.target.value)} options={periodOptions.filter((o) => o.value !== '')} required />
        <Input label="Data" type="date" value={form.date} onChange={(e) => update('date', e.target.value)} required />
      </div>
      <FormTextarea title="Objetivos" value={form.objectives} onChange={(value) => update('objectives', value)} className={textareaClass} />
      <FormTextarea title="Habilidades e Competências" value={form.skills} onChange={(value) => update('skills', value)} className={textareaClass} />
      <FormTextarea title="Conteúdo Programático" value={form.content} onChange={(value) => update('content', value)} className={textareaClass} />
      <FormTextarea title="Metodologia" value={form.methodology} onChange={(value) => update('methodology', value)} className={textareaClass} />
      <FormTextarea title="Recursos Didáticos" value={form.resources} onChange={(value) => update('resources', value)} className={textareaClass} />
      <FormTextarea title="Avaliação" value={form.evaluation} onChange={(value) => update('evaluation', value)} className={textareaClass} />
      <FormTextarea title="Observações" value={form.observations} onChange={(value) => update('observations', value)} className={textareaClass} />
    </div>
  );
}

function FormTextarea({ title, value, onChange, className }) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-medium text-foreground">{title}</label>
      <textarea className={className} rows={3} value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

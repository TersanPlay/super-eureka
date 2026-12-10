'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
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
  Users,
  Search,
  Plus,
  Pencil,
  Trash2,
  BookOpen,
  UserCheck,
  X,
} from 'lucide-react';

export default function TurmasPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);

  const [studentsModal, setStudentsModal] = useState(false);
  const [classStudents, setClassStudents] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);

  const [subjectsModal, setSubjectsModal] = useState(false);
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
    setEditingClass(null);
    setForm({ name: '', grade: '', year: '', period: 'Manhã', max_students: 40 });
    setModalOpen(true);
  };

  const openEdit = (cls) => {
    setEditingClass(cls);
    setForm({
      name: cls.name || '',
      grade: cls.grade || '',
      year: cls.year || '',
      period: cls.period || 'Manhã',
      max_students: cls.max_students || 40,
    });
    setModalOpen(true);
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
      setModalOpen(false);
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
      fetchClasses();
    } catch (err) {
      alert(err.message || 'Erro ao excluir turma');
    }
  };

  const openStudents = async (cls) => {
    setStudentsLoading(true);
    setStudentsModal(true);
    try {
      const data = await api.get(`/classes/${cls.id}/students`);
      setClassStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar alunos');
    } finally {
      setStudentsLoading(false);
    }
  };

  const openSubjects = async (cls) => {
    setSubjectsLoading(true);
    setSubjectsModal(true);
    try {
      const data = await api.get(`/classes/${cls.id}/subjects`);
      setClassSubjects(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar disciplinas');
    } finally {
      setSubjectsLoading(false);
    }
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
            onClick={() => openStudents(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-accent hover:bg-accent/10 transition-colors"
            title="Ver Alunos"
          >
            <UserCheck className="w-4 h-4" />
          </button>
          <button
            onClick={() => openSubjects(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-purple-600 hover:bg-purple-50 transition-colors"
            title="Ver Disciplinas"
          >
            <BookOpen className="w-4 h-4" />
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
        <DataTable columns={columns} data={filteredClasses} loading={loading} />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClass ? 'Editar Turma' : 'Nova Turma'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingClass ? 'Salvar' : 'Criar'}</Button>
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
            label="Série"
            value={form.grade}
            onChange={(e) => setForm({ ...form, grade: e.target.value })}
            required
          />
          <Input
            label="Ano Letivo"
            type="number"
            value={form.year}
            onChange={(e) => setForm({ ...form, year: e.target.value })}
            required
          />
          <Select
            label="Período"
            value={form.period}
            onChange={(e) => setForm({ ...form, period: e.target.value })}
            options={[
              { value: 'Manhã', label: 'Manhã' },
              { value: 'Tarde', label: 'Tarde' },
              { value: 'Noite', label: 'Noite' },
            ]}
          />
          <Input
            label="Máximo de Alunos"
            type="number"
            value={form.max_students}
            onChange={(e) => setForm({ ...form, max_students: parseInt(e.target.value) || 40 })}
          />
        </div>
      </Modal>

      {/* Modal Alunos */}
      <Modal
        isOpen={studentsModal}
        onClose={() => setStudentsModal(false)}
        title="Alunos da Turma"
        size="lg"
      >
        {studentsLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : classStudents.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Nome</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Matrícula</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {classStudents.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-sm text-gray-900">{s.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{s.email}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{s.enrollment}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nenhum aluno" description="Esta turma não possui alunos matriculados." />
        )}
      </Modal>

      {/* Modal Disciplinas */}
      <Modal
        isOpen={subjectsModal}
        onClose={() => setSubjectsModal(false)}
        title="Disciplinas da Turma"
        size="lg"
      >
        {subjectsLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : classSubjects.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Disciplina</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Código</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Professor</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {classSubjects.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 text-sm text-gray-900">{s.subject_name}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{s.code}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{s.teacher_name || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nenhuma disciplina" description="Esta turma não possui disciplinas cadastradas." />
        )}
      </Modal>
    </div>
  );
}

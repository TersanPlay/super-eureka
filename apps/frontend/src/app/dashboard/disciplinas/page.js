'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { classNames } from '@/lib/utils';
import {
  BookOpen,
  Search,
  Plus,
  Pencil,
  Trash2,
} from 'lucide-react';

export default function DisciplinasPage() {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);

  const [form, setForm] = useState({
    name: '',
    code: '',
    workload: '',
    description: '',
  });

  const fetchSubjects = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/subjects');
      setSubjects(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar disciplinas');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSubjects();
  }, [fetchSubjects]);

  const openCreate = () => {
    setEditingSubject(null);
    setForm({ name: '', code: '', workload: '', description: '' });
    setModalOpen(true);
  };

  const openEdit = (subject) => {
    setEditingSubject(subject);
    setForm({
      name: subject.name || '',
      code: subject.code || '',
      workload: subject.workload || '',
      description: subject.description || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingSubject) {
        await api.put(`/subjects/${editingSubject.id}`, form);
        alert('Disciplina atualizada com sucesso!');
      } else {
        await api.post('/subjects', form);
        alert('Disciplina criada com sucesso!');
      }
      setModalOpen(false);
      fetchSubjects();
    } catch (err) {
      alert(err.message || 'Erro ao salvar disciplina');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir esta disciplina?')) return;
    try {
      await api.delete(`/subjects/${id}`);
      alert('Disciplina excluída com sucesso!');
      fetchSubjects();
    } catch (err) {
      alert(err.message || 'Erro ao excluir disciplina');
    }
  };

  const filteredSubjects = subjects.filter((s) => {
    const term = search.toLowerCase();
    return (
      !search ||
      (s.name || '').toLowerCase().includes(term) ||
      (s.code || '').toLowerCase().includes(term)
    );
  });

  const columns = [
    { key: 'name', label: 'Nome' },
    { key: 'code', label: 'Código' },
    { key: 'workload', label: 'Carga Horária' },
    {
      key: 'description',
      label: 'Descrição',
      render: (val) => (
        <span className="truncate max-w-xs block" title={val}>
          {val || '-'}
        </span>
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
      <PageHeader eyebrow="Acadêmico" title="Disciplinas" description="Gerencie as disciplinas disponíveis para as turmas." action={<Button onClick={openCreate} icon={Plus}>Nova Disciplina</Button>} />

      {/* Filtros */}
      <FilterPanel title="Filtrar disciplinas" count={`${filteredSubjects.length} ${filteredSubjects.length === 1 ? 'disciplina' : 'disciplinas'}`} onClear={() => setSearch('')}>
          <Input
            label="Buscar"
            icon={Search}
            placeholder="Nome ou código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
      </FilterPanel>

      {/* Tabela */}
      <Card className="px-5 py-5">
        <DataTable columns={columns} data={filteredSubjects} loading={loading} />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSubject ? 'Editar Disciplina' : 'Nova Disciplina'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingSubject ? 'Salvar' : 'Criar'}</Button>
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
            label="Código"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            required
          />
          <Input
            label="Carga Horária"
            type="number"
            value={form.workload}
            onChange={(e) => setForm({ ...form, workload: e.target.value })}
          />
          <div className="w-full">
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Descrição</label>
            <textarea
              className={classNames(
                'block w-full rounded-lg border-gray-300 bg-white text-gray-900 shadow-sm',
                'placeholder:text-gray-400',
                'focus:border-primary focus:ring-primary',
                'px-4 py-2.5 text-sm'
              )}
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

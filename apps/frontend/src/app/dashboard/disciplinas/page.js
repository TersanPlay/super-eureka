'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Drawer } from '@/components/ui/Drawer';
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

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState('view');
  const [selectedSubject, setSelectedSubject] = useState(null);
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
    setSelectedSubject(null);
    setEditingSubject(null);
    setForm({ name: '', code: '', workload: '', description: '' });
    setDrawerMode('edit');
    setDrawerOpen(true);
  };

  const openProfile = (subject) => {
    setSelectedSubject(subject);
    setEditingSubject(null);
    setDrawerMode('view');
    setDrawerOpen(true);
  };

  const openEdit = (subject) => {
    setSelectedSubject(subject);
    setEditingSubject(subject);
    setForm({
      name: subject.name || '',
      code: subject.code || '',
      workload: subject.workload || '',
      description: subject.description || '',
    });
    setDrawerMode('edit');
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setEditingSubject(null);
    setSelectedSubject(null);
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
      setDrawerOpen(false);
      setSelectedSubject(null);
      setEditingSubject(null);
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
      setDrawerOpen(false);
      setSelectedSubject(null);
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
        <DataTable columns={columns} data={filteredSubjects} loading={loading} onRowClick={openProfile} selectedRowId={drawerOpen ? selectedSubject?.id : null} rowInteractionClassName="hover:bg-primary/5 active:bg-primary/10 focus-visible:bg-primary/5" />
      </Card>

      <Drawer
        isOpen={drawerOpen}
        onClose={closeDrawer}
        title={drawerMode === 'edit' ? (editingSubject ? 'Editar disciplina' : 'Nova disciplina') : `Disciplina · ${selectedSubject?.name || ''}`}
        headerActions={drawerMode === 'view' && selectedSubject ? <>
          <Button type="button" variant="destructive" size="sm" icon={Trash2} aria-label="Excluir disciplina" title="Excluir disciplina" onClick={() => handleDelete(selectedSubject.id)}>
            <span className="hidden sm:inline">Excluir</span>
          </Button>
          <Button type="button" variant="outline" size="sm" icon={Pencil} className="font-semibold text-foreground" aria-label="Editar disciplina" title="Editar disciplina" onClick={() => openEdit(selectedSubject)}>
            <span className="hidden sm:inline">Editar</span>
          </Button>
        </> : null}
        footer={drawerMode === 'edit' ? (
          <div className="flex justify-end gap-3">
            <Button type="button" variant="outline" className="font-semibold text-foreground" onClick={closeDrawer}>Cancelar</Button>
            <Button type="button" className="font-semibold" onClick={handleSave}>{editingSubject ? 'Salvar alterações' : 'Criar disciplina'}</Button>
          </div>
        ) : null}
      >
        {drawerMode === 'edit' ? (
          <div className="space-y-4">
            <Input label="Nome" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            <Input label="Código" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <Input label="Carga Horária" type="number" value={form.workload} onChange={(e) => setForm({ ...form, workload: e.target.value })} />
            <div className="w-full">
              <label className="mb-1.5 block text-sm font-medium text-foreground">Descrição</label>
              <textarea
                className={classNames(
                  'block w-full rounded-lg border border-input bg-background text-foreground shadow-sm',
                  'placeholder:text-muted-foreground',
                  'focus:border-primary focus:ring-primary',
                  'px-4 py-2.5 text-sm'
                )}
                rows={4}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
          </div>
        ) : selectedSubject ? (
          <div className="space-y-5">
            <section className="flex items-center gap-4 rounded-xl border border-border bg-muted/30 p-4">
              <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><BookOpen className="size-5" /></span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold text-foreground">{selectedSubject.name}</h2>
                <p className="text-sm text-muted-foreground">Código {selectedSubject.code || 'não informado'}</p>
              </div>
            </section>
            <dl className="grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2">
              <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Carga horária</dt><dd className="mt-1 text-sm font-medium text-foreground">{selectedSubject.workload ? `${selectedSubject.workload} horas` : 'Não informada'}</dd></div>
              <div><dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Descrição</dt><dd className="mt-1 break-words text-sm text-foreground">{selectedSubject.description || 'Sem descrição'}</dd></div>
            </dl>
          </div>
        ) : null}
      </Drawer>
    </div>
  );
}

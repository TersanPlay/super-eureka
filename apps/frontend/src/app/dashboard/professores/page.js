'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import contracts from '@pj-02/contracts';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { formatDate, classNames } from '@/lib/utils';
import {
  GraduationCap,
  Search,
  Plus,
  Pencil,
  Eye,
  Users,
} from 'lucide-react';

const { USER_ROLES } = contracts;

export default function ProfessoresPage() {
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);

  const [classesModal, setClassesModal] = useState(false);
  const [teacherClasses, setTeacherClasses] = useState([]);
  const [classesLoading, setClassesLoading] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    specialization: '',
  });

  const fetchTeachers = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/teachers');
      setTeachers(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar professores');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTeachers();
  }, [fetchTeachers]);

  const openCreate = () => {
    setEditingTeacher(null);
    setForm({ name: '', email: '', password: '', specialization: '' });
    setModalOpen(true);
  };

  const openEdit = (teacher) => {
    setEditingTeacher(teacher);
    setForm({
      name: teacher.name || '',
      email: teacher.email || '',
      password: '',
      specialization: teacher.specialization || '',
    });
    setModalOpen(true);
  };

  const handleSave = async () => {
    try {
      if (editingTeacher) {
        // Atualiza user
        if (form.name || form.email) {
          await api.put(`/users/${editingTeacher.user_id}`, {
            name: form.name,
            email: form.email,
          });
        }
        // Atualiza teacher
        await api.put(`/teachers/${editingTeacher.id}`, {
          specialization: form.specialization,
        });
        alert('Professor atualizado com sucesso!');
      } else {
        // Cria user
        const userData = await api.post('/users', {
          name: form.name,
          email: form.email,
          password: form.password || '123456',
          role: USER_ROLES.PROFESSOR,
        });
        // Cria teacher
        await api.post('/teachers', {
          user_id: userData.id,
          specialization: form.specialization,
        });
        alert('Professor criado com sucesso!');
      }
      setModalOpen(false);
      fetchTeachers();
    } catch (err) {
      alert(err.message || 'Erro ao salvar professor');
    }
  };

  const openClasses = async (teacher) => {
    setClassesLoading(true);
    setClassesModal(true);
    try {
      const data = await api.get(`/teachers/${teacher.id}/classes`);
      setTeacherClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar turmas');
    } finally {
      setClassesLoading(false);
    }
  };

  const filteredTeachers = teachers.filter((t) => {
    const matchSearch = !search || (t.name || '').toLowerCase().includes(search.toLowerCase());
    const matchSpec = !specFilter || (t.specialization || '').toLowerCase().includes(specFilter.toLowerCase());
    return matchSearch && matchSpec;
  });

  const columns = [
    { key: 'name', label: 'Nome' },
    { key: 'email', label: 'Email' },
    { key: 'specialization', label: 'Especialização' },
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
            onClick={() => openClasses(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-accent hover:bg-accent/10 transition-colors"
            title="Ver Turmas"
          >
            <Users className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader eyebrow="Acadêmico" title="Professores" description="Consulte os docentes e suas áreas de especialização." action={<Button onClick={openCreate} icon={Plus}>Novo Professor</Button>} />

      {/* Filtros */}
      <FilterPanel title="Filtrar professores" count={`${filteredTeachers.length} ${filteredTeachers.length === 1 ? 'professor' : 'professores'}`} onClear={() => { setSearch(''); setSpecFilter(''); }}>
          <Input
            label="Buscar por nome"
            icon={Search}
            placeholder="Nome do professor..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Input
            label="Especialização"
            icon={GraduationCap}
            placeholder="Filtrar por especialização..."
            value={specFilter}
            onChange={(e) => setSpecFilter(e.target.value)}
          />
      </FilterPanel>

      {/* Tabela */}
      <Card className="px-5 py-5">
        <DataTable columns={columns} data={filteredTeachers} loading={loading} />
      </Card>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTeacher ? 'Editar Professor' : 'Novo Professor'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingTeacher ? 'Salvar' : 'Criar'}</Button>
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
          {!editingTeacher && (
            <Input
              label="Senha"
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder="Padrão: 123456"
            />
          )}
          <Input
            label="Especialização"
            value={form.specialization}
            onChange={(e) => setForm({ ...form, specialization: e.target.value })}
          />
        </div>
      </Modal>

      {/* Modal Turmas */}
      <Modal
        isOpen={classesModal}
        onClose={() => setClassesModal(false)}
        title="Turmas do Professor"
        size="lg"
      >
        {classesLoading ? (
          <div className="flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : teacherClasses.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Nome</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Série</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Ano</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Período</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {teacherClasses.map((c) => (
                  <tr key={c.id}>
                    <td className="px-4 py-3 text-sm text-gray-900">{c.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{c.grade}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{c.year}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{c.period}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="Nenhuma turma" description="Este professor não está associado a nenhuma turma." />
        )}
      </Modal>
    </div>
  );
}

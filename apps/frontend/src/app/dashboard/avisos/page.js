'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Pencil,
  Trash2,
  Megaphone,
  Users,
  GraduationCap,
  UserCheck,
  Globe,
} from 'lucide-react';

const targetRoleOptions = [
  { value: 'todos', label: 'Todos' },
  { value: 'professores', label: 'Professores' },
  { value: 'alunos', label: 'Alunos' },
  { value: 'responsaveis', label: 'Responsáveis' },
];

const targetRoleBadgeVariant = {
  todos: 'info',
  professores: 'warning',
  alunos: 'success',
  responsaveis: 'neutral',
};

const targetRoleIcon = {
  todos: Globe,
  professores: GraduationCap,
  alunos: Users,
  responsaveis: UserCheck,
};

const emptyForm = {
  title: '',
  content: '',
  target_role: 'todos',
  target_class_id: '',
};

export default function AvisosPage() {
  const { user } = useAuth();

  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAnnouncement, setEditingAnnouncement] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [currentAnnouncement, setCurrentAnnouncement] = useState(null);

  const fetchClasses = useCallback(async () => {
    try {
      const data = await api.get('/classes');
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchAnnouncements = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.get('/announcements');
      setAnnouncements(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar avisos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    fetchAnnouncements();
  }, [fetchClasses, fetchAnnouncements]);

  const openCreate = () => {
    setEditingAnnouncement(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (announcement) => {
    setEditingAnnouncement(announcement);
    setForm({
      title: announcement.title || '',
      content: announcement.content || '',
      target_role: announcement.target_role || 'todos',
      target_class_id: announcement.target_class_id ? String(announcement.target_class_id) : '',
    });
    setModalOpen(true);
  };

  const openView = (announcement) => {
    setCurrentAnnouncement(announcement);
    setViewModalOpen(true);
  };

  const handleSave = async () => {
    try {
      const payload = {
        ...form,
        author_id: user?.id || null,
        target_class_id: form.target_class_id ? parseInt(form.target_class_id) : null,
      };
      if (editingAnnouncement) {
        await api.put(`/announcements/${editingAnnouncement.id}`, payload);
        alert('Aviso atualizado com sucesso!');
      } else {
        await api.post('/announcements', payload);
        alert('Aviso criado com sucesso!');
      }
      setModalOpen(false);
      fetchAnnouncements();
    } catch (err) {
      alert(err.message || 'Erro ao salvar aviso');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir este aviso?')) return;
    try {
      await api.delete(`/announcements/${id}`);
      alert('Aviso excluído com sucesso!');
      fetchAnnouncements();
    } catch (err) {
      alert(err.message || 'Erro ao excluir aviso');
    }
  };

  const classOptions = [
    { value: '', label: 'Todas as turmas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Mural de Avisos</h1>
        <Button onClick={openCreate} icon={Plus}>
          Novo Aviso
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : announcements.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={Megaphone}
              title="Nenhum aviso"
              description="Não há avisos no mural."
            />
          </div>
        ) : (
          announcements.map((item) => {
            const TargetIcon = targetRoleIcon[item.target_role] || Globe;
            return (
              <Card
                key={item.id}
                className="px-5 py-5 cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => openView(item)}
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-base font-semibold text-gray-900 line-clamp-2">{item.title}</h3>
                  <Badge variant={targetRoleBadgeVariant[item.target_role] || 'neutral'} size="sm">
                    {targetRoleOptions.find((o) => o.value === item.target_role)?.label || item.target_role}
                  </Badge>
                </div>
                <p className="text-sm text-gray-600 line-clamp-3 mb-4">{item.content}</p>
                <div className="flex items-center justify-between text-xs text-gray-400 pt-3 border-t border-gray-100">
                  <div className="flex items-center gap-1.5">
                    <TargetIcon className="w-3.5 h-3.5" />
                    <span>{item.author_name || '-'}</span>
                  </div>
                  <span>{formatDate(item.created_at)}</span>
                </div>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      openEdit(item);
                    }}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                    title="Editar"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(item.id);
                    }}
                    className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
                    title="Excluir"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingAnnouncement ? 'Editar Aviso' : 'Novo Aviso'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingAnnouncement ? 'Salvar' : 'Criar'}</Button>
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
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Conteúdo</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={6}
              value={form.content}
              onChange={(e) => setForm({ ...form, content: e.target.value })}
              required
            />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Destinatários"
              value={form.target_role}
              onChange={(e) => setForm({ ...form, target_role: e.target.value })}
              options={targetRoleOptions}
              required
            />
            <Select
              label="Turma específica (opcional)"
              value={form.target_class_id}
              onChange={(e) => setForm({ ...form, target_class_id: e.target.value })}
              options={classOptions}
            />
          </div>
        </div>
      </Modal>

      {/* Modal Ver Detalhes */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Aviso"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setViewModalOpen(false)}>
              Fechar
            </Button>
          </div>
        }
      >
        {currentAnnouncement && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Badge variant={targetRoleBadgeVariant[currentAnnouncement.target_role] || 'neutral'} size="sm">
                {targetRoleOptions.find((o) => o.value === currentAnnouncement.target_role)?.label || currentAnnouncement.target_role}
              </Badge>
              {currentAnnouncement.target_class_id && (
                <Badge variant="neutral" size="sm">
                  Turma: {classes.find((c) => c.id === currentAnnouncement.target_class_id)?.name || currentAnnouncement.target_class_id}
                </Badge>
              )}
            </div>
            <h3 className="text-lg font-bold text-gray-900">{currentAnnouncement.title}</h3>
            <p className="text-sm text-gray-700 whitespace-pre-line">{currentAnnouncement.content}</p>
            <div className="flex items-center justify-between text-xs text-gray-400 pt-3 border-t border-gray-100">
              <span>Por: {currentAnnouncement.author_name || '-'}</span>
              <span>{formatDate(currentAnnouncement.created_at)}</span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

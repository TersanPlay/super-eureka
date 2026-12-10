'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/lib/utils';
import {
  Plus,
  Pencil,
  Trash2,
  Video,
  ExternalLink,
  Eye,
  BookOpen,
  UserCheck,
  Calendar,
  Clock,
  Users,
} from 'lucide-react';

const statusBadgeVariant = {
  agendada: 'info',
  ao_vivo: 'success',
  finalizada: 'neutral',
};

const tabItems = [
  { key: 'agendada', label: 'Agendadas', icon: Calendar },
  { key: 'ao_vivo', label: 'Ao Vivo', icon: Video },
  { key: 'finalizada', label: 'Finalizadas', icon: Clock },
];

const emptyForm = {
  title: '',
  class_id: '',
  subject_id: '',
  scheduled_at: '',
  duration: 60,
  meeting_url: '',
  description: '',
  status: 'agendada',
};

export default function AulaOnlinePage() {
  const router = useRouter();
  const { user } = useAuth();

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [onlineClasses, setOnlineClasses] = useState([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('agendada');
  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [currentClass, setCurrentClass] = useState(null);
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [studentsLoading, setStudentsLoading] = useState(false);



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

  const fetchOnlineClasses = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (classFilter) params.append('class_id', classFilter);
      if (subjectFilter) params.append('subject_id', subjectFilter);
      params.append('status', activeTab);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/online-classes${query}`);
      setOnlineClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar aulas online');
    } finally {
      setLoading(false);
    }
  }, [classFilter, subjectFilter, activeTab]);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
  }, [fetchClasses, fetchSubjects]);

  useEffect(() => {
    fetchOnlineClasses();
  }, [fetchOnlineClasses]);

  const openCreate = () => {
    setEditingClass(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingClass(item);
    setForm({
      title: item.title || '',
      class_id: item.class_id ? String(item.class_id) : '',
      subject_id: item.subject_id ? String(item.subject_id) : '',
      scheduled_at: item.scheduled_at ? item.scheduled_at.slice(0, 16) : '',
      duration: item.duration || 60,
      meeting_url: item.meeting_url || '',
      description: item.description || '',
      status: item.status || 'agendada',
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
        duration: Number(form.duration) || 60,
      };
      if (editingClass) {
        await api.put(`/online-classes/${editingClass.id}`, payload);
        alert('Aula atualizada com sucesso!');
      } else {
        await api.post('/online-classes', payload);
        alert('Aula agendada com sucesso!');
      }
      setModalOpen(false);
      fetchOnlineClasses();
    } catch (err) {
      alert(err.message || 'Erro ao salvar aula');
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Tem certeza que deseja excluir esta aula?')) return;
    try {
      await api.delete(`/online-classes/${id}`);
      alert('Aula excluída com sucesso!');
      fetchOnlineClasses();
    } catch (err) {
      alert(err.message || 'Erro ao excluir aula');
    }
  };

  const openDetails = async (item) => {
    setCurrentClass(item);
    setDetailsModalOpen(true);
    setAttendanceMap({});
    if (item.class_id) {
      setStudentsLoading(true);
      try {
        const data = await api.get(`/classes/${item.class_id}/students`).catch(() => []);
        const list = Array.isArray(data) ? data : [];
        setStudents(list);
        const map = {};
        list.forEach((s) => { map[s.id] = false; });
        setAttendanceMap(map);
      } catch (err) {
        console.error(err);
      } finally {
        setStudentsLoading(false);
      }
    }
  };

  const toggleAttendance = (studentId) => {
    setAttendanceMap((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  };

  const handleRegisterAttendance = async () => {
    if (!currentClass) return;
    const presentIds = Object.entries(attendanceMap)
      .filter(([, v]) => v)
      .map(([k]) => parseInt(k));
    if (presentIds.length === 0) return alert('Selecione pelo menos um aluno.');
    let ok = 0, dup = 0;
    for (const student_id of presentIds) {
      try {
        await api.post(`/online-classes/${currentClass.id}/attendance`, {
          student_id,
          joined_at: new Date().toISOString(),
        });
        ok++;
      } catch (err) {
        if (err.message?.includes('409') || err.message?.includes('já registrada')) dup++;
        else alert(err.message || 'Erro ao registrar presença');
      }
    }
    const msg = ok > 0 ? `${ok} presença(s) registrada(s)` : '';
    const msgDup = dup > 0 ? `${dup} já registrada(s)` : '';
    alert([msg, msgDup].filter(Boolean).join('. ') || 'Nenhuma presença registrada.');
  };

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Todas' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const statusOptions = [
    { value: 'agendada', label: 'Agendada' },
    { value: 'ao_vivo', label: 'Ao Vivo' },
    { value: 'finalizada', label: 'Finalizada' },
  ];

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Aulas Online</h1>
        <Button onClick={openCreate} icon={Plus}>
          Agendar Aula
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full flex items-center justify-center py-12">
            <LoadingSpinner size="lg" />
          </div>
        ) : onlineClasses.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={Video}
              title="Nenhuma aula encontrada"
              description="Não há aulas online para os filtros selecionados."
            />
          </div>
        ) : (
          onlineClasses.map((item) => (
            <Card key={item.id} className="px-5 py-5 flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <h3 className="text-base font-semibold text-gray-900 line-clamp-2">{item.title}</h3>
                <Badge variant={statusBadgeVariant[item.status] || 'neutral'} size="sm">
                  {item.status === 'agendada' ? 'Agendada' : item.status === 'ao_vivo' ? 'Ao Vivo' : 'Finalizada'}
                </Badge>
              </div>
              <div className="space-y-2 text-sm text-gray-600 mb-4 flex-1">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-gray-400" />
                  <span>{item.subject_name || '-'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-400" />
                  <span>{item.class_name || '-'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <span>{formatDateTime(item.scheduled_at)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-400" />
                  <span>{item.duration || 60} min</span>
                </div>
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-gray-400" />
                  <span className="font-medium text-gray-700">{item.teacher_name || user?.name || '-'}</span>
                  <span className="text-xs text-gray-400">(Moderador)</span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 pt-3 border-t border-gray-100">
                <Button
                  size="sm"
                  onClick={() => router.push(`/dashboard/aula-online/${item.id}`)}
                  icon={Video}
                >
                  Entrar na Sala
                </Button>
                <Button size="sm" variant="outline" onClick={() => openDetails(item)} icon={Eye}>
                  Ver Detalhes
                </Button>
                <button
                  onClick={() => openEdit(item)}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
                  title="Editar"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => handleDelete(item.id)}
                  className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
                  title="Excluir"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Modal Criar/Editar */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingClass ? 'Editar Aula' : 'Agendar Aula'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingClass ? 'Salvar' : 'Agendar'}</Button>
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
          
          {/* Professor Moderador - Automático */}
          <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-blue-600" />
              <div>
                <p className="text-sm font-medium text-blue-900">Professor Moderador</p>
                <p className="text-sm text-blue-700 font-semibold">{user?.name || 'Carregando...'}</p>
                <p className="text-xs text-blue-600 mt-1">O professor logado será automaticamente o moderador desta aula</p>
              </div>
            </div>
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
            <Input
              label="Data e Hora"
              type="datetime-local"
              value={form.scheduled_at}
              onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
              required
            />
            <Input
              label="Duração (minutos)"
              type="number"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              required
            />
          </div>
          <Input
            label="Link da Sala"
            type="url"
            value={form.meeting_url}
            onChange={(e) => setForm({ ...form, meeting_url: e.target.value })}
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
          {editingClass && (
            <Select
              label="Status"
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              options={statusOptions}
              required
            />
          )}
        </div>
      </Modal>

      {/* Modal Ver Detalhes */}
      <Modal
        isOpen={detailsModalOpen}
        onClose={() => setDetailsModalOpen(false)}
        title="Detalhes da Aula"
        size="lg"
      >
        {currentClass && (
          <div className="space-y-6">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm font-semibold text-gray-900">{currentClass.title}</p>
              <p className="text-xs text-gray-500">
                {currentClass.class_name} • {currentClass.subject_name} • {formatDateTime(currentClass.scheduled_at)} • {currentClass.duration || 60} min
              </p>
              {currentClass.meeting_url && (
                <a href={currentClass.meeting_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1">
                  <ExternalLink className="w-3 h-3" /> Acessar Sala
                </a>
              )}
              {currentClass.description && (
                <p className="text-xs text-gray-600 mt-2">{currentClass.description}</p>
              )}
            </div>

            <div>
              <Button size="sm" onClick={() => { setDetailsModalOpen(false); router.push(`/dashboard/aula-online/${currentClass.id}`); }} icon={Video}>
                Abrir Página Completa
              </Button>
            </div>

            {/* Presença */}
            <div>
              <h4 className="text-sm font-semibold text-gray-900 mb-2 flex items-center gap-2">
                <UserCheck className="w-4 h-4" /> Presença
              </h4>
              {studentsLoading ? (
                <div className="flex items-center justify-center py-8"><LoadingSpinner size="md" /></div>
              ) : students.length === 0 ? (
                <EmptyState title="Nenhum aluno" description="Esta turma não possui alunos matriculados." />
              ) : (
                <>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {students.map((s) => (
                      <label key={s.id} className="flex items-center gap-3 p-2 rounded-lg border border-gray-200 bg-white cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary" checked={attendanceMap[s.id] || false} onChange={() => toggleAttendance(s.id)} />
                        <span className="text-sm text-gray-700">{s.name}</span>
                      </label>
                    ))}
                  </div>
                  <Button className="mt-3" size="sm" onClick={handleRegisterAttendance}>Registrar Presença</Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

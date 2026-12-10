'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { io } from 'socket.io-client';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Badge } from '@/components/ui/Badge';
import { Modal } from '@/components/ui/Modal';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/lib/utils';
import {
  ArrowLeft,
  Video,
  ExternalLink,
  BookOpen,
  UserCheck,
  Calendar,
  Clock,
  Users,
  FileText,
  Send,
  Trash2,
  Plus,
} from 'lucide-react';

function getEmbedUrl(url) {
  if (!url) return null;
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;
  const driveMatch = url.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
  if (url.includes('/embed/') || url.includes('embed=true')) return url;
  return null;
}

const statusBadgeVariant = {
  agendada: 'info',
  ao_vivo: 'success',
  finalizada: 'neutral',
};

export default function AulaDetalhesPage() {
  const router = useRouter();
  const params = useParams();
  const { user, token } = useAuth();
  const aulaId = params?.id;
  const chatEndRef = useRef(null);
  const socketRef = useRef(null);

  const [aula, setAula] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [embedUrl, setEmbedUrl] = useState(null);

  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const chatInputRef = useRef(null);

  const [materials, setMaterials] = useState([]);
  const [materialModal, setMaterialModal] = useState(false);
  const [materialForm, setMaterialForm] = useState({ title: '', url: '' });

  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [studentsLoading, setStudentsLoading] = useState(false);

  const fetchAula = useCallback(async () => {
    if (!aulaId) return;
    setLoading(true);
    setError(null);
    try {
      const data = await api.get(`/online-classes/${aulaId}`);
      setAula(data);
      setEmbedUrl(getEmbedUrl(data.meeting_url));
    } catch (err) {
      setError(err.message || 'Erro ao carregar detalhes da aula');
    } finally {
      setLoading(false);
    }
  }, [aulaId]);

  const fetchMessages = useCallback(async () => {
    if (!aulaId) return;
    try {
      const data = await api.get(`/online-classes/${aulaId}/messages`);
      setChatMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, [aulaId]);

  const fetchMaterials = useCallback(async () => {
    if (!aulaId) return;
    try {
      const data = await api.get(`/online-classes/${aulaId}/materials`);
      setMaterials(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, [aulaId]);

  useEffect(() => {
    fetchAula();
    fetchMessages();
    fetchMaterials();
  }, [fetchAula, fetchMessages, fetchMaterials]);

  useEffect(() => {
    if (!aulaId || !token) return;
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
    const socketUrl = apiUrl.replace(/\/api\/?$/, '');
    const socket = io(socketUrl, {
      auth: { token },
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;
    socket.emit('join:aula', aulaId);
    socket.on('chat:message', (msg) => {
      setChatMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
    });
    return () => {
      socket.emit('leave:aula', aulaId);
      socket.disconnect();
    };
  }, [aulaId, token]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  useEffect(() => {
    if (aula?.class_id) {
      setStudentsLoading(true);
      api.get(`/classes/${aula.class_id}/students`)
        .then((data) => {
          const list = Array.isArray(data) ? data : [];
          setStudents(list);
          const map = {};
          list.forEach((s) => { map[s.id] = false; });
          setAttendanceMap(map);
        })
        .catch(console.error)
        .finally(() => setStudentsLoading(false));
    }
  }, [aula]);

  const handleSendChat = async () => {
    if (!chatInput.trim()) return;
    const text = chatInput.trim();
    setChatInput('');
    try {
      await api.post(`/online-classes/${aulaId}/messages`, { message: text });
    } catch (err) {
      alert(err.message || 'Erro ao enviar mensagem');
      setChatInput(text);
    }
  };

  const handleAddMaterial = async () => {
    if (!materialForm.title.trim() || !materialForm.url.trim()) return;
    try {
      await api.post(`/online-classes/${aulaId}/materials`, materialForm);
      setMaterialForm({ title: '', url: '' });
      setMaterialModal(false);
      fetchMaterials();
    } catch (err) {
      alert(err.message || 'Erro ao adicionar material');
    }
  };

  const handleDeleteMaterial = async (materialId) => {
    if (!confirm('Remover este material?')) return;
    try {
      await api.delete(`/online-classes/${aulaId}/materials/${materialId}`);
      fetchMaterials();
    } catch (err) {
      alert(err.message || 'Erro ao remover material');
    }
  };

  const toggleAttendance = (studentId) => {
    setAttendanceMap((prev) => ({ ...prev, [studentId]: !prev[studentId] }));
  };

  const handleRegisterAttendance = async () => {
    if (!aula) return;
    const presentIds = Object.entries(attendanceMap)
      .filter(([, v]) => v)
      .map(([k]) => parseInt(k));
    if (presentIds.length === 0) return alert('Selecione pelo menos um aluno.');
    let ok = 0, dup = 0;
    for (const student_id of presentIds) {
      try {
        await api.post(`/online-classes/${aula.id}/attendance`, {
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

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto flex items-center justify-center py-24">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (error || !aula) {
    return (
      <div className="max-w-7xl mx-auto">
        <EmptyState icon={Video} title="Aula não encontrada" description={error || 'Não foi possível carregar.'}>
          <Button onClick={() => router.push('/dashboard/aula-online')} icon={ArrowLeft}>Voltar</Button>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/aula-online')} icon={ArrowLeft}>Voltar</Button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{aula.title}</h1>
            <p className="text-sm text-gray-500 mt-1">{aula.class_name} • {aula.subject_name}</p>
          </div>
        </div>
        <Badge variant={statusBadgeVariant[aula.status] || 'neutral'} size="lg">
          {aula.status === 'agendada' ? 'Agendada' : aula.status === 'ao_vivo' ? 'Ao Vivo' : 'Finalizada'}
        </Badge>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {embedUrl ? (
            <div className="aspect-video rounded-lg overflow-hidden bg-black">
              <iframe src={embedUrl} className="w-full h-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen title="Vídeo da Aula" />
            </div>
          ) : aula.meeting_url ? (
            <Card className="px-5 py-5">
              <div className="flex items-center gap-4">
                <Video className="w-8 h-8 text-gray-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-600 truncate">{aula.meeting_url}</p>
                </div>
                <a href={aula.meeting_url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-white text-sm font-medium hover:bg-primary/90 transition-colors flex-shrink-0">
                  <ExternalLink className="w-4 h-4" /> Abrir
                </a>
              </div>
            </Card>
          ) : (
            <Card className="px-5 py-5">
              <p className="text-sm text-gray-400 text-center">Nenhum link de sala configurado.</p>
            </Card>
          )}

          <Card className="px-5 py-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Informações da Aula</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-start gap-3">
                <Calendar className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Data e Hora</p>
                  <p className="text-sm text-gray-500">{formatDateTime(aula.scheduled_at)}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Clock className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Duração</p>
                  <p className="text-sm text-gray-500">{aula.duration || 60} minutos</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Users className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Professor Moderador</p>
                  <p className="text-sm text-gray-500 font-semibold">{aula.teacher_name || '-'}</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <BookOpen className="w-5 h-5 text-primary mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-gray-700">Disciplina</p>
                  <p className="text-sm text-gray-500">{aula.subject_name || '-'}</p>
                </div>
              </div>
            </div>
            {aula.description && (
              <div className="mt-4 pt-4 border-t border-gray-100">
                <p className="text-sm font-medium text-gray-700 mb-2">Descrição</p>
                <p className="text-sm text-gray-600">{aula.description}</p>
              </div>
            )}
          </Card>

          <Card className="px-5 py-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <Send className="w-5 h-5" /> Chat da Aula
            </h3>
            <div className="border border-gray-200 rounded-lg p-4 h-64 overflow-y-auto bg-gray-50 space-y-3">
              {chatMessages.length === 0 ? (
                <p className="text-sm text-gray-400 text-center py-8">Nenhuma mensagem. Seja o primeiro!</p>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} className="bg-white p-3 rounded-lg border border-gray-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-sm text-gray-700">{msg.user_name || 'Usuário'}</span>
                      <span className="text-xs text-gray-400">{msg.created_at ? new Date(msg.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : ''}</span>
                    </div>
                    <p className="text-sm text-gray-800">{msg.message}</p>
                  </div>
                ))
              )}
              <div ref={chatEndRef} />
            </div>
            <div className="flex gap-2 mt-4">
              <input
                ref={chatInputRef}
                type="text"
                className="flex-1 h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                placeholder="Digite uma mensagem..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
              />
              <Button onClick={handleSendChat} icon={Send}>Enviar</Button>
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="px-5 py-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5" /> Materiais
              </h3>
              <Button size="sm" variant="outline" onClick={() => setMaterialModal(true)} icon={Plus}>Adicionar</Button>
            </div>
            {materials.length === 0 ? (
              <p className="text-sm text-gray-400 text-center py-4">Nenhum material adicionado.</p>
            ) : (
              <div className="space-y-2">
                {materials.map((m) => (
                  <div key={m.id} className="flex items-center justify-between p-3 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 transition-colors group">
                    <a href={m.url} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 flex-1 min-w-0">
                      <FileText className="w-5 h-5 text-primary flex-shrink-0" />
                      <span className="text-sm text-gray-700 truncate">{m.title}</span>
                    </a>
                    <button onClick={() => handleDeleteMaterial(m.id)} className="p-1.5 rounded-lg text-gray-400 hover:text-danger hover:bg-red-50 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0" title="Remover">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="px-5 py-5">
            <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
              <UserCheck className="w-5 h-5" /> Controle de Presença
            </h3>
            {studentsLoading ? (
              <div className="flex items-center justify-center py-8"><LoadingSpinner size="md" /></div>
            ) : students.length === 0 ? (
              <EmptyState title="Nenhum aluno" description="Esta turma não possui alunos matriculados." />
            ) : (
              <>
                <div className="space-y-2 max-h-80 overflow-y-auto">
                  {students.map((s) => (
                    <label key={s.id} className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 bg-white cursor-pointer hover:bg-gray-50 transition-colors">
                      <input type="checkbox" className="w-4 h-4 rounded border-gray-300 text-primary focus:ring-primary" checked={attendanceMap[s.id] || false} onChange={() => toggleAttendance(s.id)} />
                      <span className="text-sm text-gray-700">{s.name}</span>
                    </label>
                  ))}
                </div>
                <Button className="mt-4 w-full" onClick={handleRegisterAttendance}>Registrar Presença</Button>
              </>
            )}
          </Card>
        </div>
      </div>

      <Modal isOpen={materialModal} onClose={() => setMaterialModal(false)} title="Adicionar Material" footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={() => setMaterialModal(false)}>Cancelar</Button>
          <Button onClick={handleAddMaterial}>Adicionar</Button>
        </div>
      }>
        <div className="space-y-4">
          <Input label="Título" value={materialForm.title} onChange={(e) => setMaterialForm({ ...materialForm, title: e.target.value })} placeholder="Ex: Slides da Aula" required />
          <Input label="URL" type="url" value={materialForm.url} onChange={(e) => setMaterialForm({ ...materialForm, url: e.target.value })} placeholder="https://drive.google.com/..." required />
        </div>
      </Modal>
    </div>
  );
}

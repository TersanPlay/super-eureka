'use client';

import { useState, useEffect, useCallback } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDateTime } from '@/lib/utils';
import {
  Plus,
  Inbox,
  Send,
  MailOpen,
  Mail,
  ArrowLeft,
  Reply,
  Search,
  User,
} from 'lucide-react';

export default function MensagensPage() {
  const { user } = useAuth();

  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);

  const [activeBox, setActiveBox] = useState('inbox'); // inbox | sent
  const [selectedMessage, setSelectedMessage] = useState(null);

  const [composeModalOpen, setComposeModalOpen] = useState(false);
  const [composeForm, setComposeForm] = useState({ receiver_id: '', subject: '', content: '' });
  const [sending, setSending] = useState(false);

  const [replyForm, setReplyForm] = useState({ content: '' });
  const [replying, setReplying] = useState(false);

  const [isMobileView, setIsMobileView] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobileView(window.innerWidth < 768);
    handleResize();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const data = await api.get('/users');
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchMessages = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = activeBox === 'inbox' ? '/messages/inbox' : '/messages/sent';
      const data = await api.get(endpoint);
      setMessages(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar mensagens');
    } finally {
      setLoading(false);
    }
  }, [activeBox]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  useEffect(() => {
    fetchMessages();
    setSelectedMessage(null);
  }, [fetchMessages]);

  const handleSelectMessage = async (msg) => {
    setSelectedMessage(msg);
    if (activeBox === 'inbox' && !msg.read) {
      try {
        await api.put(`/messages/${msg.id}`, { read: 1 });
        setMessages((prev) =>
          prev.map((m) => (m.id === msg.id ? { ...m, read: 1 } : m))
        );
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleSendMessage = async () => {
    if (!composeForm.receiver_id || !composeForm.subject.trim() || !composeForm.content.trim()) {
      alert('Preencha todos os campos obrigatórios.');
      return;
    }
    setSending(true);
    try {
      await api.post('/messages', {
        receiver_id: parseInt(composeForm.receiver_id),
        subject: composeForm.subject,
        content: composeForm.content,
      });
      alert('Mensagem enviada com sucesso!');
      setComposeModalOpen(false);
      setComposeForm({ receiver_id: '', subject: '', content: '' });
      if (activeBox === 'sent') {
        fetchMessages();
      }
    } catch (err) {
      alert(err.message || 'Erro ao enviar mensagem');
    } finally {
      setSending(false);
    }
  };

  const handleReply = async () => {
    if (!replyForm.content.trim() || !selectedMessage) return;
    setReplying(true);
    try {
      await api.post('/messages', {
        receiver_id:
          activeBox === 'inbox' ? selectedMessage.sender_id : selectedMessage.receiver_id,
        subject: `Re: ${selectedMessage.subject}`,
        content: replyForm.content,
      });
      alert('Resposta enviada com sucesso!');
      setReplyForm({ content: '' });
    } catch (err) {
      alert(err.message || 'Erro ao enviar resposta');
    } finally {
      setReplying(false);
    }
  };

  const userOptions = [
    { value: '', label: 'Selecione o destinatário...' },
    ...users
      .filter((u) => u.id !== user?.id)
      .map((u) => ({ value: String(u.id), label: u.name || u.email })),
  ];

  const inboxUnreadCount = messages.filter((m) => !m.read).length;

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="p-4">
        <Button onClick={() => setComposeModalOpen(true)} icon={Plus} className="w-full">
          Nova Mensagem
        </Button>
      </div>
      <nav className="flex-1 px-3 space-y-1">
        <button
          onClick={() => {
            setActiveBox('inbox');
            setSelectedMessage(null);
          }}
          className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            activeBox === 'inbox'
              ? 'bg-primary text-white'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Inbox className="w-5 h-5" />
          <span className="flex-1 text-left">Caixa de Entrada</span>
          {inboxUnreadCount > 0 && (
            <Badge variant="danger" size="sm">
              {inboxUnreadCount}
            </Badge>
          )}
        </button>
        <button
          onClick={() => {
            setActiveBox('sent');
            setSelectedMessage(null);
          }}
          className={`flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            activeBox === 'sent'
              ? 'bg-primary text-white'
              : 'text-gray-700 hover:bg-gray-100'
          }`}
        >
          <Send className="w-5 h-5" />
          <span className="flex-1 text-left">Enviadas</span>
        </button>
      </nav>
    </div>
  );

  const messageListContent = (
    <div className="flex flex-col h-full">
      {loading ? (
        <div className="flex items-center justify-center flex-1">
          <LoadingSpinner size="lg" />
        </div>
      ) : messages.length === 0 ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState
            icon={activeBox === 'inbox' ? Inbox : Send}
            title={activeBox === 'inbox' ? 'Caixa de entrada vazia' : 'Nenhuma mensagem enviada'}
            description={
              activeBox === 'inbox'
                ? 'Você não recebeu nenhuma mensagem ainda.'
                : 'Você ainda não enviou nenhuma mensagem.'
            }
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto">
          {messages.map((msg) => {
            const isUnread = activeBox === 'inbox' && !msg.read;
            const contactName =
              activeBox === 'inbox' ? msg.sender_name || 'Desconhecido' : msg.receiver_name || 'Desconhecido';
            return (
              <button
                key={msg.id}
                onClick={() => handleSelectMessage(msg)}
                className={`w-full text-left px-4 py-3 border-b border-gray-100 transition-colors ${
                  selectedMessage?.id === msg.id
                    ? 'bg-blue-50'
                    : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-2">
                    {isUnread && <span className="w-2 h-2 rounded-full bg-primary flex-shrink-0" />}
                    <span className={`text-sm ${isUnread ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}`}>
                      {contactName}
                    </span>
                  </div>
                  <span className="text-xs text-gray-400">{formatDateTime(msg.created_at)}</span>
                </div>
                <p className={`text-sm truncate ${isUnread ? 'font-semibold text-gray-800' : 'text-gray-600'}`}>
                  {msg.subject}
                </p>
                <p className="text-xs text-gray-500 truncate mt-0.5">{msg.content}</p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  const messageDetailContent = selectedMessage ? (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        {isMobileView && (
          <button
            onClick={() => setSelectedMessage(null)}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
        )}
        <h2 className="text-base font-semibold text-gray-900 truncate">{selectedMessage.subject}</h2>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <User className="w-5 h-5 text-primary" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="font-medium text-gray-900">
                De: {activeBox === 'inbox' ? selectedMessage.sender_name || '-' : user?.name || '-'}
              </span>
              <span className="text-gray-400">
                Para: {activeBox === 'inbox' ? user?.name || '-' : selectedMessage.receiver_name || '-'}
              </span>
            </div>
            <p className="text-xs text-gray-400 mt-0.5">{formatDateTime(selectedMessage.created_at)}</p>
          </div>
        </div>
        <div className="bg-gray-50 rounded-lg p-4">
          <p className="text-sm text-gray-800 whitespace-pre-line">{selectedMessage.content}</p>
        </div>
        <div className="border-t border-gray-100 pt-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-accent/10 flex items-center justify-center flex-shrink-0">
              <Reply className="w-5 h-5 text-accent" />
            </div>
            <div className="flex-1">
              <textarea
                className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                rows={4}
                placeholder="Escreva uma resposta..."
                value={replyForm.content}
                onChange={(e) => setReplyForm({ content: e.target.value })}
              />
              <div className="flex justify-end mt-2">
                <Button onClick={handleReply} loading={replying} icon={Send}>
                  Responder
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  ) : (
    <div className="flex-1 flex items-center justify-center">
      <EmptyState
        icon={MailOpen}
        title="Selecione uma mensagem"
        description="Clique em uma mensagem para visualizar o conteúdo completo."
      />
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto h-[calc(100vh-8rem)]">
      <div className="flex flex-col h-full bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        {/* Header mobile */}
        <div className="md:hidden flex items-center justify-between px-4 py-3 border-b border-gray-100">
          <h1 className="text-lg font-bold text-gray-900">Mensagens</h1>
          <Button size="sm" onClick={() => setComposeModalOpen(true)} icon={Plus}>
            Nova
          </Button>
        </div>

        {/* Tabs mobile */}
        <div className="md:hidden flex border-b border-gray-100">
          <button
            onClick={() => {
              setActiveBox('inbox');
              setSelectedMessage(null);
            }}
            className={`flex-1 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeBox === 'inbox'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500'
            }`}
          >
            Entrada {inboxUnreadCount > 0 && `(${inboxUnreadCount})`}
          </button>
          <button
            onClick={() => {
              setActiveBox('sent');
              setSelectedMessage(null);
            }}
            className={`flex-1 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              activeBox === 'sent'
                ? 'border-primary text-primary'
                : 'border-transparent text-gray-500'
            }`}
          >
            Enviadas
          </button>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Sidebar desktop */}
          <div className="hidden md:flex w-64 border-r border-gray-100 flex-shrink-0">
            {sidebarContent}
          </div>

          {/* Lista de mensagens */}
          <div
            className={`${
              isMobileView
                ? selectedMessage
                  ? 'hidden'
                  : 'flex-1'
                : 'w-80 border-r border-gray-100 flex-shrink-0'
            }`}
          >
            {messageListContent}
          </div>

          {/* Detalhe da mensagem */}
          <div
            className={`${
              isMobileView
                ? selectedMessage
                  ? 'flex-1'
                  : 'hidden'
                : 'flex-1'
            }`}
          >
            {messageDetailContent}
          </div>
        </div>
      </div>

      {/* Modal Nova Mensagem */}
      <Modal
        isOpen={composeModalOpen}
        onClose={() => setComposeModalOpen(false)}
        title="Nova Mensagem"
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setComposeModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSendMessage} loading={sending} icon={Send}>
              Enviar
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Destinatário"
            value={composeForm.receiver_id}
            onChange={(e) => setComposeForm({ ...composeForm, receiver_id: e.target.value })}
            options={userOptions}
            required
          />
          <Input
            label="Assunto"
            value={composeForm.subject}
            onChange={(e) => setComposeForm({ ...composeForm, subject: e.target.value })}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Conteúdo</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={5}
              value={composeForm.content}
              onChange={(e) => setComposeForm({ ...composeForm, content: e.target.value })}
              required
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

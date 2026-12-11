'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, CalendarDays, Check, KeyRound, LockKeyhole, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import apiFetch from '@/lib/api';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { Modal } from '@/components/ui/Modal';

const ROLE_LABELS = {
  admin: 'Administrador',
  aluno: 'Aluno',
  coordenacao: 'Coordenação',
  professor: 'Professor',
};

function initials(name) {
  return (name || 'Usuário')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

function dateLabel(value) {
  if (!value) return 'Não informado';
  const date = new Date(value.replace(' ', 'T'));
  if (Number.isNaN(date.getTime())) return 'Não informado';
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(date);
}

function Feedback({ feedback }) {
  if (!feedback) return null;
  const success = feedback.type === 'success';
  return (
    <p
      role={success ? 'status' : 'alert'}
      className={`rounded-xl border px-4 py-3 text-sm leading-6 ${success ? 'border-emerald-200 bg-emerald-50 text-emerald-900' : 'border-red-200 bg-red-50 text-red-800'}`}
    >
      {feedback.text}
    </p>
  );
}

export default function MeuPerfilPage() {
  const { user, updateSession } = useAuth();
  const [name, setName] = useState(user?.name || '');
  const [profilePassword, setProfilePassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null);
  const [passwordFeedback, setPasswordFeedback] = useState(null);
  const [emailDraft, setEmailDraft] = useState(user?.email || '');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [emailSaving, setEmailSaving] = useState(false);
  const [emailModalOpen, setEmailModalOpen] = useState(false);
  const [emailConfirming, setEmailConfirming] = useState(false);
  const [emailFeedback, setEmailFeedback] = useState(null);

  const currentName = user?.name || '';

  if (!user) {
    return <div className="flex min-h-[320px] items-center justify-center"><LoadingSpinner size="xl" /></div>;
  }

  const nameChanged = name.trim() !== currentName;

  async function saveProfile(event) {
    event.preventDefault();
    if (!nameChanged) return;
    setProfileSaving(true);
    setProfileFeedback(null);
    try {
      const result = await apiFetch('/users/me', {
        method: 'PUT',
        body: JSON.stringify({ name: name.trim(), currentPassword: profilePassword }),
      });
      updateSession({ token: result.token, user: result.user });
      setName(result.user.name);
      setProfilePassword('');
      setProfileFeedback({
        type: 'success',
        text: 'Nome atualizado. Se você usa os códigos de recuperação offline, emita e baixe um novo documento.',
      });
    } catch (error) {
      setProfileFeedback({ type: 'error', text: error.message || 'Não foi possível atualizar o nome.' });
    } finally {
      setProfileSaving(false);
    }
  }

  async function changePassword(event) {
    event.preventDefault();
    setPasswordSaving(true);
    setPasswordFeedback(null);
    try {
      const result = await apiFetch('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword, confirmPassword }),
      });
      updateSession({ token: result.token, user: result.user });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordFeedback({ type: 'success', text: 'Senha alterada. As outras sessões da sua conta foram encerradas.' });
    } catch (error) {
      setPasswordFeedback({ type: 'error', text: error.message || 'Não foi possível alterar a senha.' });
    } finally {
      setPasswordSaving(false);
    }
  }

  async function saveEmail() {
    setEmailSaving(true);
    setEmailFeedback(null);
    try {
      const result = await apiFetch('/users/me/credentials', {
        method: 'PUT',
        body: JSON.stringify({ email: emailDraft.trim(), currentPassword: emailCurrentPassword, confirmed: true }),
      });
      updateSession({ token: result.token, user: result.user });
      setEmailDraft(result.user.email);
      setEmailCurrentPassword('');
      setEmailModalOpen(false);
      setEmailConfirming(false);
      setEmailFeedback({ type: 'success', text: 'Email de acesso atualizado. As outras sessões da sua conta foram encerradas.' });
    } catch (error) {
      setEmailConfirming(false);
      setEmailFeedback({ type: 'error', text: error.message || 'Não foi possível atualizar o email de acesso.' });
    } finally {
      setEmailSaving(false);
    }
  }

  function openEmailChange() {
    setEmailDraft(user.email || '');
    setEmailCurrentPassword('');
    setEmailFeedback(null);
    setEmailConfirming(false);
    setEmailModalOpen(true);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="space-y-2">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-primary">Conta</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">Meu Perfil</h1>
        <p className="max-w-2xl text-base leading-7 text-muted-foreground">Consulte seus dados e cuide da segurança do seu acesso.</p>
      </header>

      {user.must_change_password && (
        <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-950">
          Esta é uma senha temporária. Defina uma senha pessoal para liberar o restante do sistema.
        </div>
      )}

      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm" aria-label="Resumo da conta">
        <div className="flex flex-col gap-5 bg-gradient-to-br from-primary/10 via-card to-card p-5 sm:flex-row sm:items-center sm:px-7 sm:py-6">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-xl font-semibold text-primary-foreground shadow-sm shadow-primary/20" aria-hidden="true">
            {initials(user.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-muted-foreground">Sua conta escolar</p>
            <h2 className="mt-1 break-words text-2xl font-semibold text-foreground">{user.name}</h2>
            <p className="mt-1 break-all text-sm text-muted-foreground">{user.email}</p>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-sm font-medium text-primary">
              <UserRound className="h-4 w-4" aria-hidden="true" />
              {ROLE_LABELS[user.role] || 'Usuário'}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-800">
              <Check className="h-4 w-4" aria-hidden="true" />
              Conta ativa
            </span>
          </div>
        </div>
        <div className="grid border-t border-border/70 sm:grid-cols-2">
          <div className="flex items-center gap-3 px-5 py-4 sm:px-7">
            <CalendarDays className="h-5 w-5 text-primary" aria-hidden="true" />
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Conta criada</p>
              <p className="mt-0.5 text-sm font-medium text-foreground">{dateLabel(user.created_at)}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 border-t border-border/70 px-5 py-4 sm:border-l sm:border-t-0 sm:px-7">
            <Mail className="h-5 w-5 text-primary" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Email cadastrado</p>
              <p className="mt-0.5 break-all text-sm font-medium text-foreground">{user.email}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Dados pessoais" icon={UserRound} className="rounded-2xl border-border/70 bg-card p-5 sm:p-6">
          <p className="px-4 text-sm leading-6 text-muted-foreground">O email também é usado para entrar. A troca exige sua senha atual e entra em vigor imediatamente, sem confirmação por mensagem.</p>
          <form onSubmit={saveProfile} className="space-y-4 px-4 pb-2">
            <Input id="profile-name" label="Nome completo" autoComplete="name" maxLength={120} required value={name} onChange={(event) => setName(event.target.value)} />
            <div className="space-y-1.5">
              <label htmlFor="profile-email" className="block text-sm font-medium text-foreground">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
                <input id="profile-email" type="email" readOnly value={user.email || ''} className="h-10 w-full rounded-lg border border-input bg-muted/40 py-2 pl-9 pr-3 text-sm text-foreground" />
              </div>
              <p className="text-xs leading-5 text-muted-foreground">Esse é o email usado para entrar e recuperar sua conta.</p>
            </div>
            <Feedback feedback={emailFeedback} />
            {nameChanged && <Input id="profile-current-password" label="Senha atual para confirmar a mudança" type="password" autoComplete="current-password" required value={profilePassword} onChange={(event) => setProfilePassword(event.target.value)} />}
            <Feedback feedback={profileFeedback} />
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Button type="submit" loading={profileSaving} disabled={!nameChanged || name.trim().length < 2 || !profilePassword}>Salvar nome</Button>
              <Button type="button" variant="outline" className="font-semibold text-foreground" icon={KeyRound} onClick={openEmailChange}>Alterar credenciais de acesso</Button>
              {nameChanged && <button type="button" onClick={() => { setName(currentName); setProfilePassword(''); setProfileFeedback(null); }} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted">Cancelar</button>}
            </div>
          </form>
        </Card>

        <Card title="Segurança da conta" icon={ShieldCheck} className="rounded-2xl border-border/70 bg-card p-5 sm:p-6">
          <p className="px-4 text-sm leading-6 text-muted-foreground">Use uma senha exclusiva. Ao trocá-la, as outras sessões abertas serão encerradas.</p>
          <form onSubmit={changePassword} className="space-y-4 px-4 pb-2">
            <Input id="password-current" label="Senha atual" type="password" autoComplete="current-password" required maxLength={128} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
            <Input id="password-new" label="Nova senha" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} />
            <p className="-mt-2 text-xs leading-5 text-muted-foreground">A senha deve ter entre 12 e 128 caracteres.</p>
            <Input id="password-confirm" label="Confirme a nova senha" type="password" autoComplete="new-password" required minLength={12} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} />
            <Feedback feedback={passwordFeedback} />
            <Button type="submit" icon={passwordSaving ? undefined : LockKeyhole} loading={passwordSaving} disabled={!currentPassword || newPassword.length < 12 || newPassword.length > 128 || newPassword !== confirmPassword}>Confirmar alteração de senha</Button>
          </form>
        </Card>
      </div>

      <section className="flex flex-col gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-2 text-primary"><KeyRound className="h-5 w-5" aria-hidden="true" /></div>
          <div>
            <h2 className="font-semibold text-foreground">Códigos de recuperação offline</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">Acesse seu documento pessoal e acompanhe a validade dos códigos de recuperação.</p>
          </div>
        </div>
        <Link href="/dashboard/recuperacao" className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg border border-border bg-background px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          Abrir recuperação <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" />
        </Link>
      </section>

      <p className="flex items-center gap-2 text-xs leading-5 text-muted-foreground"><LockKeyhole className="h-3.5 w-3.5" aria-hidden="true" /> Seus dados são protegidos. Apenas você pode alterar seu nome, email e senha por esta página.</p>

      <Modal
        isOpen={emailModalOpen}
        onClose={() => { if (!emailSaving) { setEmailModalOpen(false); setEmailConfirming(false); setEmailCurrentPassword(''); } }}
        title={emailConfirming ? 'Confirmar alteração de email' : 'Alterar credenciais de acesso'}
        footer={emailConfirming ? <div className="flex justify-end gap-3"><Button type="button" variant="outline" className="font-semibold text-foreground" disabled={emailSaving} onClick={() => setEmailConfirming(false)}>Voltar</Button><Button type="button" className="font-semibold" loading={emailSaving} onClick={saveEmail}>Confirmar alteração</Button></div> : <div className="flex justify-end gap-3"><Button type="button" variant="outline" className="font-semibold text-foreground" onClick={() => { setEmailModalOpen(false); setEmailCurrentPassword(''); }}>Cancelar</Button><Button type="button" className="font-semibold" disabled={!emailDraft.trim() || !emailCurrentPassword || emailDraft.trim().toLowerCase() === user.email.toLowerCase()} onClick={() => setEmailConfirming(true)}>Revisar alteração</Button></div>}
      >
        {emailConfirming ? <div className="space-y-3 text-sm leading-6 text-foreground"><p>O email usado para entrar mudará de <strong>{user.email}</strong> para <strong className="break-all">{emailDraft.trim()}</strong>.</p><p>O novo endereço valerá imediatamente. Você confirmou sua senha atual; não será enviado email de verificação. As outras sessões serão encerradas.</p></div> : <div className="space-y-4"><p className="text-sm leading-6 text-muted-foreground">Informe o novo email de acesso e confirme sua senha atual. O endereço será alterado sem envio de uma mensagem de verificação.</p><Input label="Novo email de acesso" type="email" required maxLength={254} autoComplete="email" value={emailDraft} emailExcludeUserId={user.id} onChange={(event) => setEmailDraft(event.target.value)} /><Input label="Senha atual" type="password" required maxLength={128} autoComplete="current-password" value={emailCurrentPassword} onChange={(event) => setEmailCurrentPassword(event.target.value)} />{emailFeedback && <Feedback feedback={emailFeedback} />}</div>}
      </Modal>
    </div>
  );
}

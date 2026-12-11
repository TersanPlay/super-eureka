'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useEmailValidation, EmailValidationMessage, normalizeEmail } from '@/lib/emailValidation';
import { RefreshCw } from 'lucide-react';

const ROLE_LABELS = { admin: 'Administrador', coordenacao: 'Coordenação', professor: 'Professor', aluno: 'Aluno' };

function generateTemporaryPassword() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(18));
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

export function UserForm({ initialUser = null, onSaved }) {
  const [options, setOptions] = useState({ roles: [], teachers: [] });
  const [name, setName] = useState(initialUser?.name || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [role, setRole] = useState(initialUser?.role || 'aluno');
  const [teacherId, setTeacherId] = useState('');
  const [autoGeneratePassword, setAutoGeneratePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const teacher = options.teachers.find((item) => String(item.id) === String(teacherId));
  const formName = role === 'professor' && teacher ? teacher.name || '' : name;
  const formEmail = role === 'professor' && teacher?.email ? teacher.email : email;
  const hasExistingProfessorAccount = role === 'professor' && Boolean(teacher?.account_id);
  const emailCheck = useEmailValidation(formEmail, {
    enabled: !initialUser || normalizeEmail(email) !== normalizeEmail(initialUser.email),
    excludeUserId: initialUser?.id || teacher?.account_id,
    excludeTeacherId: teacher?.id,
  });
  const emailNeedsValidation = !initialUser || normalizeEmail(email) !== normalizeEmail(initialUser.email);
  const emailCanSave = !emailCheck.localError && !emailCheck.checking && !emailCheck.requestError
    && (!emailNeedsValidation || emailCheck.result?.valid === true);
  const passwordCanSave = hasExistingProfessorAccount || (autoGeneratePassword
    ? /^[A-Za-z0-9_-]{24}$/.test(generatedPassword)
    : password.length >= 8 && password.length <= 128 && password === confirmPassword);

  useEffect(() => {
    api.get('/users/options').then(setOptions).catch((cause) => setError(cause.message || 'Não foi possível carregar os perfis.'));
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    if (!emailCanSave) {
      setError('Resolva a validação do email antes de salvar.');
      return;
    }
    if (!initialUser && !passwordCanSave) {
      setError(autoGeneratePassword
        ? 'Gere uma senha aleatória antes de salvar.'
        : 'Use uma senha de 8 a 128 caracteres e confirme-a.');
      return;
    }
    setSaving(true);
    try {
      if (initialUser) {
        await api.put(`/users/${initialUser.id}`, { name: formName });
        onSaved?.();
      } else {
        const result = await api.post('/users', {
          name: formName,
          email: normalizeEmail(formEmail),
          role,
          teacherId: role === 'professor' ? Number(teacherId) : null,
          auto_generate_password: autoGeneratePassword,
          password: autoGeneratePassword ? generatedPassword : password,
          confirm_password: autoGeneratePassword ? generatedPassword : confirmPassword,
          generated_password: autoGeneratePassword ? generatedPassword : undefined,
        });
        if (result.temporaryPassword) setTemporaryPassword(result.temporaryPassword);
        else if (result.linkedExisting) setSuccessMessage('Conta existente vinculada ao cadastro profissional. As credenciais foram preservadas.');
        else setSuccessMessage('Conta criada. A senha definida foi salva com segurança.');
        onSaved?.(result);
      }
    } catch (cause) {
      setError(cause.message || 'Não foi possível salvar a conta.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5 rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {successMessage && <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"><strong>{successMessage}</strong><Link className="mt-3 block font-semibold underline" href="/dashboard/usuarios">Voltar à lista de usuários</Link></div>}
      {temporaryPassword && <div role="status" className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950">
        <strong className="block">Conta criada. Senha temporária (exibida uma vez)</strong>
        <code className="mt-2 block select-all rounded bg-white p-3 text-base">{temporaryPassword}</code>
        <p className="mt-2 text-sm">Entregue esta senha ao titular com segurança. A troca será exigida no primeiro acesso.</p>
        <Link className="mt-3 inline-block font-semibold underline" href="/dashboard/usuarios">Voltar à lista de usuários</Link>
      </div>}
      {!temporaryPassword && !successMessage && <>
        <label className="block space-y-1.5 text-sm font-medium">Nome completo
          <input required minLength={2} maxLength={120} value={formName} readOnly={initialUser?.role === 'professor' || role === 'professor'} onChange={(event) => setName(event.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal read-only:bg-muted" />
        </label>
        {!initialUser && <>
          <label className="block space-y-1.5 text-sm font-medium">Perfil de acesso
            <select required value={role} onChange={(event) => { setRole(event.target.value); setTeacherId(''); }} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal">
              {options.roles.filter((item) => item !== 'archived').map((item) => <option key={item} value={item}>{ROLE_LABELS[item] || item}</option>)}
            </select>
          </label>
          {role === 'professor' && <label className="block space-y-1.5 text-sm font-medium">Vincular cadastro de professor
            <select required value={teacherId} onChange={(event) => setTeacherId(event.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal">
              <option value="">Selecione um professor sem conta</option>
              {options.teachers.map((item) => <option key={item.id} value={item.id}>{item.name}{item.email ? ` — ${item.email}` : ''}{item.account_id ? ' — conta existente' : ''}</option>)}
            </select>
            {!options.teachers.length && <p className="mt-2 text-sm text-muted-foreground">Não há professores disponíveis para vincular. <Link className="font-semibold text-primary underline" href="/dashboard/professores?novo=1">Cadastrar professor completo</Link></p>}
          </label>}
          <label className="block space-y-1.5 text-sm font-medium">Email de acesso
            <input required type="email" autoComplete="email" value={formEmail} readOnly={role === 'professor' && Boolean(teacher?.email)} onChange={(event) => setEmail(event.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal read-only:bg-muted" />
          </label>
          <EmailValidationMessage value={formEmail} excludeUserId={teacher?.account_id} excludeTeacherId={teacher?.id} onApplySuggestion={role === 'professor' && teacher?.email ? undefined : setEmail} />
          {role === 'professor' && <p className="-mt-4 text-sm text-muted-foreground">O email vem do cadastro profissional vinculado.</p>}
          {!hasExistingProfessorAccount && <section className="space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" checked={autoGeneratePassword} onChange={(event) => {
                const enabled = event.target.checked;
                setAutoGeneratePassword(enabled);
                if (enabled && !generatedPassword) {
                  try { setGeneratedPassword(generateTemporaryPassword()); }
                  catch { setError('Este navegador não disponibiliza geração segura de senha.'); }
                }
                setError('');
              }} className="mt-1 size-4 accent-primary" />
              <span><strong>Usar senha temporária aleatória</strong><span className="mt-1 block text-muted-foreground">A senha gerada será mostrada uma vez e a troca será exigida no primeiro acesso.</span></span>
            </label>
            {autoGeneratePassword ? <div className="space-y-3 rounded-lg border border-border bg-card p-3">
              <button type="button" onClick={() => { try { setGeneratedPassword(generateTemporaryPassword()); setError(''); } catch { setError('Este navegador não disponibiliza geração segura de senha.'); } }} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm font-semibold"><RefreshCw className="size-4" />Gerar senha aleatória</button>
              <label className="block space-y-1.5 text-sm font-medium">Senha temporária que será salva
                <input readOnly value={generatedPassword} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-mono font-normal" />
              </label>
            </div> : <div className="grid gap-4 sm:grid-cols-2">
              <label className="block space-y-1.5 text-sm font-medium">Senha inicial
                <input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={password} onChange={(event) => setPassword(event.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal" />
                <span className="font-normal text-muted-foreground">Use entre 8 e 128 caracteres.</span>
              </label>
              <label className="block space-y-1.5 text-sm font-medium">Confirmar senha
                <input required type="password" autoComplete="new-password" minLength={8} maxLength={128} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="w-full rounded-lg border border-input bg-background px-3 py-2.5 font-normal" />
                {confirmPassword && password !== confirmPassword && <span className="font-normal text-red-700" role="alert">As senhas não coincidem.</span>}
              </label>
            </div>}
          </section>}
        </>}
        {initialUser && <p className="text-sm text-muted-foreground">Email, perfil e senha são gerenciados em “Acesso e credenciais” no painel da conta.{initialUser.role === 'professor' && <> O nome do professor é atualizado no <Link href="/dashboard/professores" className="font-semibold text-primary underline">cadastro profissional</Link>.</>}</p>}
        <div className="flex flex-wrap justify-end gap-3 border-t border-border pt-4">
          <Link href={initialUser ? `/dashboard/usuarios/${initialUser.id}` : '/dashboard/usuarios'} className="rounded-lg border border-border px-4 py-2.5 text-sm font-semibold">Cancelar</Link>
          <button disabled={saving || (!initialUser && (!emailCanSave || !passwordCanSave))} className="rounded-lg bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50">
            {saving ? 'Salvando…' : initialUser ? 'Salvar alterações' : 'Criar conta'}
          </button>
        </div>
      </>}
    </form>
  );
}

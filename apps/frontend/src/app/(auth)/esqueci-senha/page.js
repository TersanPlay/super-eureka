'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, CalendarDays, CheckCircle, Info, KeyRound } from 'lucide-react';
import apiFetch from '@/lib/api';
import { GlassCard, GlassCardHeader, GlassCardContent } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';

export default function EsqueciSenhaPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [complete, setComplete] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [referenceDate, setReferenceDate] = useState('');
  const [recoveryConfig, setRecoveryConfig] = useState(null);
  const [recoveryConfigStatus, setRecoveryConfigStatus] = useState('loading');

  useEffect(() => {
    apiFetch('/auth/recovery/today').then((result) => {
      const codeLength = Number(result?.codeLength);
      const validityDays = Number(result?.validityDays);
      if (typeof result?.enabled !== 'boolean' || !Number.isInteger(codeLength) || codeLength < 8 || codeLength > 12 || !Number.isInteger(validityDays) || validityDays < 1 || validityDays > 7 || typeof result?.timezone !== 'string') {
        throw new Error('A configuração de recuperação retornada pelo servidor é inválida.');
      }
      setRecoveryConfig({ enabled: result.enabled, codeLength, validityDays, timezone: result.timezone });
      setRecoveryConfigStatus('ready');
      if (/^\d{4}-\d{2}-\d{2}$/.test(result?.date || '')) setReferenceDate(result.date);
    }).catch((err) => {
      setRecoveryConfigStatus('error');
      setError(err.message || 'Não foi possível carregar a recuperação de senha.');
    });
  }, []);

  const codeLength = recoveryConfig?.codeLength;

  async function handleCode(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const result = await apiFetch('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), code }),
      });
      if (!result?.resetToken) throw new Error('Não foi possível validar o código. Tente novamente.');
      setResetToken(result.resetToken);
      setCode('');
    } catch (err) {
      setError(err.message || 'Não foi possível validar o código.');
    } finally {
      setLoading(false);
    }
  }

  async function handleReset(e) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ resetToken, newPassword, confirmPassword }),
      });
      setResetToken('');
      setNewPassword('');
      setConfirmPassword('');
      setComplete(true);
    } catch (err) {
      setError(err.message || 'Não foi possível trocar a senha.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-[fadeInUp_0.5s_ease-out]">
      <GlassCard variant="light" className="p-8">
        <GlassCardHeader className="p-0 pb-6">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-[#0f766e]/15 bg-[#e8f2ee]">
              {complete ? <CheckCircle className="h-8 w-8 text-[#0f766e]" /> : <KeyRound className="h-8 w-8 text-[#0f766e]" />}
            </div>
            <h1 className="text-2xl font-bold text-[#18201f]">{complete ? 'Senha alterada' : resetToken ? 'Defina uma nova senha' : 'Recuperar senha com CRO'}</h1>
            <p className="mt-2 text-sm text-[#66716e]">
              {complete ? 'Entre com sua nova senha para continuar.' : resetToken ? 'O código foi validado. Escolha uma senha para sua conta.' : 'CRO significa Códigos de Recuperação Offline. Consulte no documento o código cuja validade inclui a data de hoje.'}
            </p>
          </div>
        </GlassCardHeader>
        <GlassCardContent className="p-0">
          {!complete && (
            <form onSubmit={resetToken ? handleReset : handleCode} className="space-y-5">
              {resetToken ? (
                <>
                  <Field id="new-password" label="Nova senha (mínimo de 12 caracteres)" type="password" value={newPassword} onChange={setNewPassword} autoComplete="new-password" minLength={12} maxLength={128} />
                  <Field id="confirm-password" label="Confirme a nova senha" type="password" value={confirmPassword} onChange={setConfirmPassword} autoComplete="new-password" minLength={12} maxLength={128} />
                </>
              ) : (
                <>
                  <Field id="recovery-name" label="Nome cadastrado" value={name} onChange={setName} autoComplete="name" placeholder="Como aparece na sua conta" />
                  <Field id="recovery-email" label="Email cadastrado" type="email" value={email} onChange={setEmail} autoComplete="email" emailCheckDuplicate={false} />
                  {recoveryConfig?.enabled && codeLength && (
                  <Field id="recovery-code" label="Código de recuperação válido para hoje" value={code} onChange={(value) => setCode(value.replace(/\D/g, '').slice(0, 12))} inputMode="numeric" pattern="[0-9]{8,12}" maxLength={12} autoComplete="one-time-code" placeholder="8 a 12 dígitos" />
                  )}
                  {!recoveryConfig?.enabled && recoveryConfig && <p className="rounded-lg bg-[#f2f4f4] p-3 text-sm text-[#66716e]">A recuperação offline está desativada no momento. Entre em contato com a administração da escola.</p>}
                  {recoveryConfigStatus === 'loading' && <p role="status" className="rounded-lg bg-[#f2f4f4] p-3 text-sm text-[#66716e]">Carregando as opções de recuperação...</p>}
                  {recoveryConfigStatus === 'error' && <p role="status" className="rounded-lg bg-[#f2f4f4] p-3 text-sm text-[#66716e]">Não foi possível consultar as opções de recuperação. Tente novamente mais tarde.</p>}
                  <div className="space-y-2 rounded-lg bg-[#f2f4f4] p-3 text-xs text-[#66716e]">
                    <p className="flex items-center gap-2 font-medium text-[#36413e]"><CalendarDays className="h-4 w-4" />Data de referência ({recoveryConfig?.timezone || 'servidor'}): {referenceDate ? new Date(`${referenceDate}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : 'consultando o servidor...'}</p>
                    <p className="flex items-start gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" />Use a quantidade de dígitos impressa no seu PDF (8 a 12). Ciclos já emitidos mantêm o tamanho e a duração de validade originais; novos documentos usarão as configurações atuais ({recoveryConfig?.codeLength || '8'} dígitos e {recoveryConfig?.validityDays || '1'} dia(s)). Para saber se o código serve hoje, siga a data inicial e a última data válida impressas no seu PDF.</p>
                  </div>
                </>
              )}
              {error && <p role="alert" className="rounded-md border border-[#b42318]/20 bg-[#b42318]/5 p-3 text-sm text-[#b42318]">{error}</p>}
              <GlassButton type="submit" disabled={loading || (!resetToken && (recoveryConfigStatus !== 'ready' || !recoveryConfig?.enabled || !name.trim() || !email.trim() || code.length < 8 || code.length > 12))} variant="institutional" size="lg" className="w-full">
                {loading ? 'Aguarde...' : resetToken ? 'Alterar senha' : 'Validar código'}
                {!loading && <ArrowRight className="h-4 w-4" />}
              </GlassButton>
            </form>
          )}
          <div className="mt-6 border-t border-[#dbe5e1] pt-6 text-center">
            <Link href="/login" className="inline-flex items-center gap-2 text-sm text-[#66716e] transition-colors hover:text-[#0f766e]"><ArrowLeft className="h-4 w-4" />Voltar ao login</Link>
          </div>
        </GlassCardContent>
      </GlassCard>
    </div>
  );
}

function Field({ id, label, onChange, ...props }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium text-[#36413e]">{label}</label>
      <GlassInput variant="light" id={id} required onChange={(e) => onChange(e.target.value)} {...props} />
    </div>
  );
}

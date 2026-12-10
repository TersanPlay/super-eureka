'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Ban, ChevronRight, Clock3, Download, FileKey2, History, RefreshCw } from 'lucide-react';
import apiFetch from '@/lib/api';
import { Button } from '@/components/ui/Button';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api').replace(/\/$/, '');
const CYCLE_STATUS_LABELS = {
  active: 'Ativo',
  renewal_due: 'Renovação próxima',
  expired: 'Vencido',
  revoked: 'Revogado',
  not_issued: 'Não emitido',
};
const HISTORY_LABELS = {
  cycle_created: 'Ciclo de códigos criado',
  document_downloaded: 'Documento de recuperação baixado',
  cycle_renewed_manually: 'Ciclo renovado manualmente',
  cycle_reissued_after_emergency_revocation: 'Ciclo reemitido após revogação de emergência',
  cycle_revoked_lost_or_stolen_document: 'Códigos revogados por perda ou roubo do documento',
  cycle_rotated: 'Ciclo renovado após alteração cadastral',
  code_accepted: 'Código de recuperação validado',
  code_rejected: 'Tentativa de recuperação recusada',
  password_reset: 'Senha redefinida',
  reauth_rejected: 'Confirmação de identidade recusada',
  rate_limited: 'Limite de tentativas atingido',
};

function displayDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return '—';
  return new Date(`${value}T12:00:00Z`).toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function displayDateTime(value, timezone = 'America/Belem') {
  const normalized = String(value || '').includes('T') ? value : String(value || '').replace(' ', 'T') + 'Z';
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return 'Data indisponível';
  return date.toLocaleString('pt-BR', { timeZone: timezone || 'America/Belem', dateStyle: 'short', timeStyle: 'short' });
}

export function RecoveryCodesPanel() {
  const router = useRouter();
  const [status, setStatus] = useState(null);
  const [history, setHistory] = useState([]);
  const [currentPassword, setCurrentPassword] = useState('');
  const [documentPassword, setDocumentPassword] = useState('');
  const [activeAction, setActiveAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function refreshHistory() {
    try {
      setHistory(await apiFetch('/auth/recovery/history'));
    } catch {
      setHistory([]);
    }
  }

  useEffect(() => {
    let mounted = true;
    apiFetch('/auth/recovery/status').then((nextStatus) => {
      if (typeof nextStatus?.pdfEnabled !== 'boolean' || typeof nextStatus?.pdfEncryption !== 'boolean' || typeof nextStatus?.auditLogEnabled !== 'boolean') {
        throw new Error('Não foi possível confirmar a configuração de segurança do documento.');
      }
      setStatus(nextStatus);
    }).catch((err) => setError(err.message));
    apiFetch('/auth/recovery/history').then((items) => { if (mounted) setHistory(items); }).catch(() => { if (mounted) setHistory([]); });
    return () => { mounted = false; };
  }, []);

  function toggleAction(action) {
    setError('');
    setMessage('');
    setActiveAction((current) => current === action ? null : action);
  }

  async function downloadDocument(cycle = 'current') {
    setError('');
    setMessage('');
    setBusy(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/auth/recovery/document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword, documentPassword, cycle }),
      });
      if (response.status === 401) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.replace('/login');
        return;
      }
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || data.error || 'Não foi possível gerar o documento.');
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `CRO-${cycle === 'next' ? 'proximo-ciclo' : 'ciclo-atual'}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setCurrentPassword('');
      setDocumentPassword('');
      setActiveAction(null);
      setMessage(cycle === 'next'
        ? 'Documento do próximo ciclo baixado. Ele só valerá após a renovação.'
        : status?.pdfEncryption
          ? 'Documento protegido gerado. Guarde o PDF e sua senha em locais separados.'
          : 'Documento gerado sem senha. Guarde o PDF em local seguro; qualquer pessoa com acesso ao arquivo poderá consultar os códigos.');
      setStatus(await apiFetch('/auth/recovery/status'));
      await refreshHistory();
    } catch (err) {
      setError(err.message || 'Não foi possível gerar o documento.');
    } finally {
      setBusy(false);
    }
  }

  async function renew() {
    const confirmation = status?.hasDocument
      ? 'Iniciar um novo ciclo agora? Os códigos atuais serão invalidados imediatamente.'
      : 'Criar um novo ciclo de recuperação agora?';
    if (!window.confirm(confirmation)) return;
    setError(''); setMessage(''); setBusy(true);
    try {
      await apiFetch('/auth/recovery/rotate', { method: 'POST', body: JSON.stringify({ currentPassword }) });
      setStatus(await apiFetch('/auth/recovery/status'));
      setCurrentPassword('');
      setActiveAction(null);
      setMessage(status?.pdfEnabled ? 'Novo ciclo criado. Baixe o documento e guarde-o com segurança.' : 'Novo ciclo criado, mas a emissão do PDF está desativada. Solicite à administração que habilite o documento para poder consultar os códigos.');
      await refreshHistory();
    } catch (err) { setError(err.message || 'Não foi possível renovar os códigos.'); }
    finally { setBusy(false); }
  }

  async function revokeForIncident() {
    if (!window.confirm('Revogar agora os códigos atuais? O PDF anterior deixará de funcionar. Depois, baixe o novo documento.')) return;
    setError('');
    setMessage('');
    setBusy(true);
    try {
      await apiFetch('/auth/recovery/revoke', { method: 'POST', body: JSON.stringify({ currentPassword }) });
      setStatus(await apiFetch('/auth/recovery/status'));
      setCurrentPassword('');
      setActiveAction(null);
      setMessage('Códigos anteriores revogados. Baixe e guarde o novo documento agora.');
      await refreshHistory();
    } catch (err) {
      setError(err.message || 'Não foi possível revogar os códigos.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-[#dce4e2] bg-white shadow-sm" aria-labelledby="recovery-heading">
      <header className="border-b border-[#e4e9e8] px-5 py-5 sm:px-6">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#0f766e]">CRO — Códigos de Recuperação Offline</p>
        <h2 id="recovery-heading" className="mt-1 text-xl font-semibold text-[#18201f]">Segurança e recuperação de senha</h2>
        <div className="mt-4 max-w-3xl rounded-xl border border-[#b8cdc5] bg-[#f1f7f4] px-4 py-4 sm:px-5 sm:py-5">
          <h3 className="text-base font-semibold text-[#1f332d]">Como usar seus códigos</h3>
          <p className="mt-1 text-base font-medium leading-7 text-[#263b34]">Digite o código cuja data inicial e última data válida, impressas no PDF, incluem hoje.</p>
          <div className="mt-4 grid gap-4 border-t border-[#cbdad4] pt-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-[#29483d]">Ciclo atual</p>
              <p className="mt-1 text-base font-semibold leading-6 text-[#263b34]">{status?.hasDocument ? `${status.codeLength} dígitos · validade de ${status.validityDays} dia(s)` : 'Novos ciclos usarão as configurações atuais.'}</p>
              <p className="mt-1 text-base leading-6 text-[#364640]">Ciclos emitidos mantêm o tamanho e o prazo originais. As mudanças valem para ciclos novos.</p>
            </div>
            <div>
              <p className="text-sm font-bold uppercase tracking-wide text-[#29483d]">Fuso e segurança</p>
              <p className="mt-1 text-base font-semibold leading-6 text-[#263b34]">As datas seguem {status?.timezone || 'America/Belem'}.</p>
              <p className="mt-1 text-base leading-6 text-[#364640]">Este recurso ajuda na recuperação da conta e não substitui uma segunda etapa de autenticação.</p>
            </div>
          </div>
        </div>
      </header>

      {status && (
        <div className="grid grid-cols-2 border-b border-[#e4e9e8] sm:grid-cols-4" aria-label="Situação dos códigos de recuperação">
          <Metric label="Situação do ciclo" value={CYCLE_STATUS_LABELS[status.cycleStatus] || 'Não emitido'} />
          <Metric label="Códigos gerados" value={status.totalCodes ?? '—'} />
          <Metric label="Códigos utilizados" value={status.usedCodes ?? '—'} />
          <Metric label="Próxima renovação" value={displayDate(status.nextRenewal || status.endsBefore)} />
        </div>
      )}

      {status?.renewalNotice && <p role="status" className="mx-5 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-6">{status.autoRenewal === false ? 'A renovação automática está desativada. Crie manualmente um novo ciclo antes do vencimento.' : 'A renovação se aproxima. Baixe o documento do próximo ciclo e guarde-o antes do vencimento.'}</p>}
      {status?.enabled && status.autoRenewal && status.revokePreviousCycle === false && <p className="mx-5 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-6">Na renovação automática, o ciclo anterior não será revogado explicitamente; os códigos deixam de valer na data de vencimento original. Uma renovação manual invalida os códigos anteriores imediatamente.</p>}
      {status?.enabled && status.autoRenewal === false && ['expired', 'not_issued'].includes(status.cycleStatus) && <p role="status" className="mx-5 mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-6">{status.cycleStatus === 'expired' ? 'O ciclo venceu e a renovação automática está desativada. Crie um novo ciclo manualmente para voltar a usar a recuperação offline.' : 'A recuperação está habilitada, mas ainda não há um ciclo. Crie um novo ciclo manualmente para começar.'}</p>}

      <div className="divide-y divide-[#e4e9e8] px-5 sm:px-6">
        {status?.pdfEnabled && <>
        <ActionRow icon={FileKey2} title="Documento de recuperação" description={status?.hasDocument ? `PDF individual · ciclo iniciado em ${displayDate(status.startsOn)}${status.pdfEncryption ? ' · protegido por senha' : ' · sem senha'}` : status.pdfEncryption ? 'Gerar seu documento pessoal protegido.' : 'Gerar seu documento pessoal sem senha.'} expanded={activeAction === 'download'} onClick={() => toggleAction('download')} />
        {activeAction === 'download' && (
          <form onSubmit={(event) => { event.preventDefault(); downloadDocument('current'); }} className="grid gap-4 bg-[#f8faf9] py-4 sm:grid-cols-2">
            <PasswordField label="Senha atual da conta" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
            {status.pdfEncryption && <PasswordField label="Senha para proteger o PDF" value={documentPassword} onChange={setDocumentPassword} autoComplete="new-password" minLength={12} />}
            <p className="text-xs leading-5 text-[#66716e] sm:col-span-2">{status.pdfEncryption ? 'O PDF reúne os códigos do ciclo e só abre com a senha definida aqui. Guarde o arquivo e a senha separadamente.' : 'A criptografia do PDF está desativada. O arquivo será gerado sem senha e qualquer pessoa que o obtenha poderá consultar os códigos.'}</p>
            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <Button type="submit" disabled={busy || !status || (status.pdfEncryption && documentPassword.length < 12)}>{busy ? 'Gerando...' : status.pdfEncryption ? 'Baixar PDF protegido' : 'Baixar PDF sem senha'}</Button>
              {status?.nextDocumentAvailable && <Button type="button" disabled={busy || !currentPassword || (status.pdfEncryption && documentPassword.length < 12)} onClick={() => downloadDocument('next')}>Baixar PDF do próximo ciclo</Button>}
            </div>
          </form>
        )}
        </>}
        {status && !status.pdfEnabled && <p className="py-4 text-sm text-[#66716e]">A emissão de PDFs está desativada pela administração.</p>}

        {status?.enabled && <>
          <ActionRow icon={RefreshCw} title={status?.hasDocument ? 'Gerar novo ciclo' : 'Criar ciclo de recuperação'} description={status?.hasDocument ? 'Invalidar os códigos atuais e gerar uma nova lista.' : 'Gerar uma nova lista de códigos para sua conta.'} expanded={activeAction === 'renew'} onClick={() => toggleAction('renew')} />
          {activeAction === 'renew' && (
            <form onSubmit={(event) => { event.preventDefault(); renew(); }} className="grid gap-3 bg-[#f8faf9] py-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <PasswordField label="Confirme sua senha atual" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
              <Button type="submit" disabled={busy || !currentPassword}>Confirmar renovação</Button>
              <p className="text-xs text-[#66716e] sm:col-span-2">A renovação invalida imediatamente os códigos atuais. Baixe o novo PDF depois de concluir.</p>
            </form>
          )}
          {['active', 'renewal_due'].includes(status?.cycleStatus) && <>
          <ActionRow icon={Ban} title="Revogar códigos de recuperação" description="Invalidar imediatamente todos os códigos em caso de perda ou roubo do PDF." expanded={activeAction === 'revoke'} onClick={() => toggleAction('revoke')} />
          {activeAction === 'revoke' && (
            <form onSubmit={(event) => { event.preventDefault(); revokeForIncident(); }} className="grid gap-3 bg-[#f8faf9] py-4 sm:grid-cols-[1fr_auto] sm:items-end">
              <PasswordField label="Confirme sua senha atual" value={currentPassword} onChange={setCurrentPassword} autoComplete="current-password" />
              <Button type="submit" disabled={busy || !currentPassword}>Confirmar revogação</Button>
              <p className="text-xs text-[#66716e] sm:col-span-2">O PDF anterior deixa de funcionar. A confirmação final explicará a emissão de um novo ciclo.</p>
            </form>
          )}
          </>}
        </>}

        <ActionRow icon={History} title="Histórico de recuperação" description={status?.auditLogEnabled === false ? 'Auditoria desativada; novos eventos não são registrados.' : 'Consultar downloads, tentativas e alterações de senha.'} expanded={activeAction === 'history'} onClick={() => toggleAction('history')} />
        {activeAction === 'history' && (
          <div className="bg-[#f8faf9] py-3">
            {status?.auditLogEnabled === false && <p className="mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">A auditoria de recuperação está desativada. Novos eventos não são gravados; os registros abaixo, se houver, são anteriores à desativação.</p>}
            {history.length ? history.map((item, index) => (
              <div key={`${item.event}-${item.createdAt}-${index}`} className="flex items-start justify-between gap-4 border-b border-[#e4e9e8] py-3 last:border-b-0">
                <span className="text-sm text-[#36413e]">{HISTORY_LABELS[item.event] || 'Atividade de recuperação'}</span>
                <time className="shrink-0 text-xs text-[#66716e]">{displayDateTime(item.createdAt, status?.timezone)}</time>
              </div>
            )) : <p className="py-3 text-sm text-[#66716e]">{status?.auditLogEnabled === false ? 'Nenhum registro anterior disponível.' : 'Nenhum evento de recuperação registrado ainda.'}</p>}
          </div>
        )}
      </div>

      {error && <p role="alert" className="mx-5 mb-4 rounded-lg bg-[#b42318]/5 p-3 text-sm text-[#b42318] sm:mx-6">{error}</p>}
      {message && <p role="status" className="mx-5 mb-4 rounded-lg bg-[#0f766e]/5 p-3 text-sm text-[#0f766e] sm:mx-6">{message}</p>}
      {status?.nextDocumentAvailable && activeAction !== 'download' && <p className="mx-5 mb-4 rounded-lg bg-[#0f766e]/5 p-3 text-sm text-[#0f766e] sm:mx-6">O PDF do próximo ciclo já está disponível e começará a valer em {displayDate(status.nextStartsOn)}.</p>}
    </section>
  );
}

function Metric({ label, value }) {
  return <div className="border-r border-[#e4e9e8] px-4 py-4 last:border-r-0 sm:px-5"><p className="text-xs text-[#66716e]">{label}</p><p className="mt-1 text-lg font-semibold text-[#18201f]">{value}</p></div>;
}

function ActionRow({ icon: Icon, title, description, expanded, onClick }) {
  return (
    <button type="button" aria-expanded={expanded} onClick={onClick} className="flex w-full items-center gap-3 py-4 text-left transition hover:bg-[#f8faf9]">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#f5f7f6] text-[#36413e]"><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-[#18201f]">{title}</span><span className="mt-0.5 block text-xs leading-5 text-[#66716e]">{description}</span></span>
      {title === 'Documento de recuperação' ? <Download className="h-4 w-4 shrink-0 text-[#66716e]" aria-hidden="true" /> : title === 'Histórico de recuperação' ? <Clock3 className="h-4 w-4 shrink-0 text-[#66716e]" aria-hidden="true" /> : <ChevronRight className={`h-4 w-4 shrink-0 text-[#66716e] transition-transform ${expanded ? 'rotate-90' : ''}`} aria-hidden="true" />}
    </button>
  );
}

function PasswordField({ label, value, onChange, ...props }) {
  return (
    <label className="block text-sm font-medium text-[#36413e]">{label}
      <input type="password" required value={value} onChange={(event) => onChange(event.target.value)} className="mt-1 block w-full rounded-lg border border-[#cbd8d3] bg-white px-3 py-2" {...props} />
    </label>
  );
}

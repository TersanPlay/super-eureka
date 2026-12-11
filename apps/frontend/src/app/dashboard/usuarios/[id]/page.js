'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useEmailValidation, EmailValidationMessage, normalizeEmail } from '@/lib/emailValidation';
import { useAuth } from '@/contexts/AuthContext';

const ROLE_LABELS = { admin:'Administrador', coordenacao:'Coordenação', professor:'Professor', aluno:'Aluno' };
const dateLabel=(value)=>value?new Intl.DateTimeFormat('pt-BR',{dateStyle:'long',timeStyle:'short'}).format(new Date(value)):'Nunca acessou';

export default function UsuarioDetalhePage() {
  const { id } = useParams();
  const router = useRouter();
  const { user: currentUser } = useAuth();
  const [user,setUser]=useState(null);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [tempPassword,setTempPassword]=useState('');
  const [email,setEmail]=useState('');
  const [role,setRole]=useState('');
  const [teachers,setTeachers]=useState([]);
  const [teacherId,setTeacherId]=useState('');
  const [accessOpen,setAccessOpen]=useState(false);
  const emailCheck=useEmailValidation(email,{enabled:accessOpen && normalizeEmail(email)!==normalizeEmail(user?.email),excludeUserId:user?.id,excludeTeacherId:user?.teacher_id});
  const emailChanged=normalizeEmail(email)!==normalizeEmail(user?.email);
  const emailReady=!emailCheck.localError&&!emailCheck.checking&&!emailCheck.requestError&&(!emailChanged||emailCheck.result?.valid===true);
  const refresh=useCallback(()=>api.get(`/users/${id}`).then((value)=>{setUser(value);setEmail(value.email);setRole(value.role);}).catch((cause)=>setError(cause.message)),[id]);
  useEffect(()=>{refresh();},[refresh]);
  const run=async(action)=>{setBusy(true);setError('');try{await action();await refresh();}catch(cause){setError(cause.message||'A operação não foi concluída.');}finally{setBusy(false);}};
  const changeAccess=()=>{if(!emailReady){setError('Resolva a validação do email antes de salvar.');return;}run(async()=>{await api.patch(`/users/${id}/access`,{confirmed:true,email:normalizeEmail(email),role,active:user.active,teacherId:teacherId||undefined});setAccessOpen(false);});};
  const openAccess=async()=>{const open=!accessOpen;setAccessOpen(open);if(open){try{const options=await api.get('/users/options');setTeachers(options.teachers||[]);}catch(cause){setError(cause.message||'Não foi possível carregar os professores disponíveis.');}}};
  const toggle=()=>run(async()=>{await api.patch(`/users/${id}/status`,{active:!user.active});});
  const restore=()=>run(async()=>{await api.post(`/users/${id}/restore`,{confirmed:true});});
  const reset=()=>run(async()=>{const result=await api.post(`/users/${id}/reset-password`,{});setTempPassword(result.temporaryPassword);});
  const remove=()=>{if(window.confirm(`Excluir a conta de ${user.name}? O cadastro acadêmico ou profissional relacionado será preservado.`))run(async()=>{await api.delete(`/users/${id}`,{confirmed:true});router.push('/dashboard/usuarios');});};
  if(!user)return <main className="mx-auto max-w-4xl p-6">{error?<p role="alert" className="text-red-800">{error}</p>:<p role="status">Carregando conta…</p>}</main>;
  return <main className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8"><Link href="/dashboard/usuarios" className="text-sm font-semibold text-primary underline">← Usuários</Link><header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="mt-4 text-xs font-bold uppercase tracking-[.18em] text-primary">Conta do sistema</p><h1 className="mt-2 text-3xl font-semibold">{user.name}</h1><p className="mt-2 text-muted-foreground">{user.email}</p></div><Link href={`/dashboard/usuarios/${id}/editar`} className="rounded-lg border border-border px-4 py-2.5 text-center font-semibold">Editar dados</Link></header>
    {error&&<p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {tempPassword&&<section className="rounded-xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"><strong>Senha temporária — copie agora, ela não será exibida novamente</strong><code className="mt-2 block select-all rounded bg-white p-3">{tempPassword}</code><p className="mt-2 text-sm">A troca será obrigatória no próximo acesso.</p></section>}
    <section className="grid gap-4 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2"><div><p className="text-sm text-muted-foreground">Perfil de acesso</p><p className="mt-1 font-semibold">{ROLE_LABELS[user.role]||user.role}</p></div><div><p className="text-sm text-muted-foreground">Situação</p><p className="mt-1 font-semibold">{user.deleted_at?'Excluída':user.active?'Ativa':'Desativada'}</p></div><div><p className="text-sm text-muted-foreground">Criada em</p><p className="mt-1 font-semibold">{dateLabel(user.created_at)}</p></div><div><p className="text-sm text-muted-foreground">Último acesso</p><p className="mt-1 font-semibold">{dateLabel(user.last_login_at)}</p></div>{user.teacher_id&&<div className="sm:col-span-2"><p className="text-sm text-muted-foreground">Cadastro profissional vinculado</p><Link href="/dashboard/professores" className="mt-1 inline-block font-semibold text-primary underline">{user.teacher_name}</Link></div>}</section>
    {user.deleted_at&&<section className="rounded-2xl border border-amber-300 bg-amber-50 p-5"><h2 className="font-semibold text-amber-950">Conta excluída logicamente</h2><p className="mt-1 text-sm text-amber-900">Os registros relacionados foram preservados. Você pode restaurar a conta para devolver acesso ao titular.</p><button disabled={busy} onClick={()=>{if(window.confirm(`Restaurar a conta de ${user.name}?`))restore();}} className="mt-4 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground">Restaurar conta</button></section>}
    {!user.deleted_at&&<section className="rounded-2xl border border-border bg-card p-5"><h2 className="text-lg font-semibold">Acesso e credenciais</h2><p className="mt-1 text-sm text-muted-foreground">Alterações de email e perfil exigem confirmação. Senhas são redefinidas separadamente.</p>{accessOpen&&<div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="space-y-1 text-sm">Email<input type="email" value={email} onChange={(event)=>setEmail(event.target.value)} className="block w-full rounded-lg border border-input bg-background px-3 py-2" /></label><label className="space-y-1 text-sm">Perfil<select value={role} onChange={(event)=>{setRole(event.target.value);setTeacherId('');}} className="block w-full rounded-lg border border-input bg-background px-3 py-2">{Object.entries(ROLE_LABELS).filter(([key])=>currentUser?.role!=='coordenacao'||key!=='admin').map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>{role==='professor'&&user.role!=='professor'&&<label className="space-y-1 text-sm sm:col-span-2">Vincular cadastro profissional<select required value={teacherId} onChange={(event)=>{const selected=teachers.find((item)=>String(item.id)===event.target.value);setTeacherId(event.target.value);if(selected?.email)setEmail(selected.email);}} className="block w-full rounded-lg border border-input bg-background px-3 py-2"><option value="">Selecione um professor sem conta</option>{teachers.map((item)=><option key={item.id} value={item.id}>{item.name}{item.email?` — ${item.email}`:''}</option>)}</select></label>}<div className="sm:col-span-2"><EmailValidationMessage value={email} excludeUserId={user.id} excludeTeacherId={user.teacher_id||teacherId} /></div><div className="flex gap-2 sm:col-span-2"><button disabled={busy||!emailReady||(role==='professor'&&user.role!=='professor'&&!teacherId)} onClick={changeAccess} className="rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground disabled:opacity-50">Confirmar alterações</button><button onClick={()=>setAccessOpen(false)} className="rounded-lg border border-border px-4 py-2">Cancelar</button></div></div>}<div className="mt-4 flex flex-wrap gap-2"><button disabled={busy} onClick={openAccess} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Alterar email ou perfil</button><button disabled={busy} onClick={()=>{if(window.confirm('Gerar uma nova senha temporária e encerrar as sessões atuais?'))reset();}} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">Redefinir senha</button><button disabled={busy} onClick={toggle} className="rounded-lg border border-border px-4 py-2 text-sm font-semibold">{user.active?'Desativar conta':'Ativar conta'}</button><button disabled={busy} onClick={remove} className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-800">Excluir conta</button></div></section>}
  </main>;
}

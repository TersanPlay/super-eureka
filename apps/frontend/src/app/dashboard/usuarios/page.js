'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';

const ROLE_LABELS = { admin: 'Administrador', coordenacao: 'Coordenação', professor: 'Professor', aluno: 'Aluno' };
const dateLabel = (value) => value ? new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)) : 'Nunca acessou';

export default function UsuariosPage() {
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('active');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ search, status });
      if (role) query.set('role', role);
      setUsers(await api.get(`/users?${query}`));
      setError('');
    } catch (cause) { setError(cause.message || 'Não foi possível carregar os usuários.'); }
    finally { setLoading(false); }
  }, [search, role, status]);
  useEffect(() => { const timer = setTimeout(refresh, 250); return () => clearTimeout(timer); }, [refresh]);

  return <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">
    <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-xs font-bold uppercase tracking-[.18em] text-primary">Gestão de acesso</p><h1 className="mt-2 text-3xl font-semibold text-foreground">Usuários</h1><p className="mt-2 text-muted-foreground">Gerencie contas, perfis de acesso e situação. Cadastros profissionais permanecem em Professores.</p></div><Link href="/dashboard/usuarios/novo" className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2.5 font-semibold text-primary-foreground">Novo usuário</Link></header>
    <section className="rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="grid gap-3 md:grid-cols-[1fr_220px_200px]"><label className="sr-only" htmlFor="users-search">Pesquisar</label><input id="users-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar por nome ou email" className="rounded-lg border border-input bg-background px-3 py-2.5"/><select aria-label="Filtrar por perfil" value={role} onChange={(event) => setRole(event.target.value)} className="rounded-lg border border-input bg-background px-3 py-2.5"><option value="">Todos os perfis</option>{Object.entries(ROLE_LABELS).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><select aria-label="Filtrar por situação" value={status} onChange={(event)=>setStatus(event.target.value)} className="rounded-lg border border-input bg-background px-3 py-2.5"><option value="active">Ativos</option><option value="inactive">Desativados</option><option value="all">Todas as contas</option><option value="deleted">Excluídos</option></select></div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      <div className="mt-5 overflow-x-auto"><table className="w-full min-w-[760px] border-collapse text-left text-sm"><thead><tr className="border-b border-border text-muted-foreground"><th className="px-3 py-3 font-medium">Usuário</th><th className="px-3 py-3 font-medium">Perfil</th><th className="px-3 py-3 font-medium">Situação</th><th className="px-3 py-3 font-medium">Último acesso</th><th className="px-3 py-3 font-medium">Ação</th></tr></thead><tbody>{users.map((item)=><tr key={item.id} className="border-b border-border/70 last:border-0 hover:bg-muted/50"><td className="px-3 py-4"><strong className="block text-foreground">{item.name}</strong><span className="text-muted-foreground">{item.email}</span></td><td className="px-3 py-4">{ROLE_LABELS[item.role] || item.role}</td><td className="px-3 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.deleted_at?'bg-red-100 text-red-800':item.active?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-900'}`}>{item.deleted_at?'Excluído':item.active?'Ativo':'Desativado'}</span></td><td className="px-3 py-4">{dateLabel(item.last_login_at)}</td><td className="px-3 py-4"><Link href={`/dashboard/usuarios/${item.id}`} className="font-semibold text-primary underline underline-offset-2">Ver conta</Link></td></tr>)}</tbody></table>{!loading && users.length===0 && <p className="py-10 text-center text-muted-foreground">Nenhuma conta encontrada para esses filtros.</p>}{loading && <p role="status" className="py-10 text-center text-muted-foreground">Carregando usuários…</p>}</div>
    </section>
  </main>;
}

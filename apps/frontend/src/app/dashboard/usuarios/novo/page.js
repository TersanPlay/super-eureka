'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { UserForm } from '../_components/UserForm';

export default function NovoUsuarioPage() {
  const router = useRouter();
  return <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8"><div><Link href="/dashboard/usuarios" className="text-sm font-semibold text-primary underline">← Usuários</Link><p className="mt-6 text-xs font-bold uppercase tracking-[.18em] text-primary">Nova conta</p><h1 className="mt-2 text-3xl font-semibold">Cadastrar usuário</h1><p className="mt-2 text-muted-foreground">O sistema cria uma senha temporária e pede que o titular a altere ao entrar.</p></div><UserForm onSaved={()=>router.refresh()} /></main>;
}

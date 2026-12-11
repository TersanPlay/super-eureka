'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { UserForm } from '../../_components/UserForm';

export default function EditarUsuarioPage() {
  const { id } = useParams();
  const router = useRouter();
  const [user,setUser] = useState(null);
  const [error,setError] = useState('');
  useEffect(()=>{api.get(`/users/${id}`).then(setUser).catch((cause)=>setError(cause.message));},[id]);
  return <main className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6 lg:p-8"><Link href={`/dashboard/usuarios/${id}`} className="text-sm font-semibold text-primary underline">← Detalhes da conta</Link><div><p className="mt-5 text-xs font-bold uppercase tracking-[.18em] text-primary">Dados cadastrais</p><h1 className="mt-2 text-3xl font-semibold">Editar usuário</h1></div>{error&&<p role="alert" className="text-red-800">{error}</p>}{user&&<UserForm initialUser={user} onSaved={()=>router.push(`/dashboard/usuarios/${id}`)} />}</main>;
}

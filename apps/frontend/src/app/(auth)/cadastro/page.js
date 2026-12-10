'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import contracts from '@pj-02/contracts';
import Link from 'next/link';
import { GraduationCap, Mail, Lock, Eye, EyeOff, User, ArrowRight, ArrowLeft } from 'lucide-react';
import apiFetch from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { GlassCard, GlassCardHeader, GlassCardContent } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';

const { REGISTRATION_ROLES, USER_ROLES } = contracts;
const REGISTRATION_ROLE_LABELS = {
  [USER_ROLES.ALUNO]: 'Aluno',
  [USER_ROLES.RESPONSAVEL]: 'Responsável',
  [USER_ROLES.PROFESSOR]: 'Professor',
};

export default function CadastroPage() {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: USER_ROLES.ALUNO,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const { login } = useAuth();
  const router = useRouter();

  function handleChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (formData.password !== formData.confirmPassword) {
      setError('As senhas não coincidem.');
      return;
    }

    if (formData.password.length < 12) {
      setError('A senha deve ter pelo menos 12 caracteres.');
      return;
    }

    setLoading(true);

    try {
      await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role,
        }),
      });

      setSuccess(true);

      // Auto-login após cadastro
      setTimeout(async () => {
        try {
          await login(formData.email, formData.password);
        } catch {
          router.push('/login');
        }
      }, 1500);
    } catch (err) {
      setError(err.message || 'Erro ao criar conta. Tente novamente.');
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <div className="animate-[fadeInUp_0.5s_ease-out]">
        <GlassCard variant="light" className="p-8 text-center">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[#0f766e]/20 bg-[#0f766e]/10">
            <svg className="h-8 w-8 text-[#0f766e]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="mb-2 text-xl font-bold text-[#18201f]">Conta criada!</h2>
          <p className="text-sm text-[#66716e]">Redirecionando para o painel...</p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="animate-[fadeInUp_0.5s_ease-out]">
      <GlassCard variant="light" className="p-8">
        <GlassCardHeader className="p-0 pb-6">
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-[#0f766e]/15 bg-[#e8f2ee]">
              <GraduationCap className="h-8 w-8 text-[#0f766e]" />
            </div>
            <h1 id="register-title" className="text-2xl font-bold text-[#18201f]">
              Criar conta
            </h1>
            <p className="mt-1 text-sm text-[#66716e]">
              Preencha seus dados para começar
            </p>
          </div>
        </GlassCardHeader>

        <GlassCardContent className="p-0">
          <form onSubmit={handleSubmit} className="space-y-4" role="form" aria-labelledby="register-title">
            {/* Nome */}
            <div className="space-y-1.5">
              <label htmlFor="register-name" className="block text-sm font-medium text-[#36413e]">
                Nome completo
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="register-name"
                  type="text"
                  name="name"
                  required
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Seu nome completo"
                  className="pl-10"
                  autoComplete="name"
                  aria-required="true"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="register-email" className="block text-sm font-medium text-[#36413e]">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="register-email"
                  type="email"
                  name="email"
                  required
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="seu@email.com"
                  className="pl-10"
                  autoComplete="email"
                  aria-required="true"
                />
              </div>
            </div>

            {/* Perfil */}
            <div className="space-y-1.5">
              <label htmlFor="register-role" className="block text-sm font-medium text-[#36413e]">
                Perfil
              </label>
              <select
                id="register-role"
                name="role"
                value={formData.role}
                onChange={handleChange}
                className="h-11 w-full appearance-none rounded-md border border-[#dbe5e1] bg-white/80 px-3 py-2 text-sm text-[#18201f] outline-none transition-colors focus-visible:border-[#0f766e] focus-visible:ring-2 focus-visible:ring-[#0f766e]/10"
              >
                {REGISTRATION_ROLES.map((role) => (
                  <option key={role} value={role} className="bg-white text-[#18201f]">
                    {REGISTRATION_ROLE_LABELS[role]}
                  </option>
                ))}
              </select>
            </div>

            {/* Senha */}
            <div className="space-y-1.5">
              <label htmlFor="register-password" className="block text-sm font-medium text-[#36413e]">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="register-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  required
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Mínimo 12 caracteres"
                  minLength={12}
                  maxLength={128}
                  className="pl-10 pr-10"
                  autoComplete="new-password"
                  aria-required="true"
                  aria-describedby="password-hint"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#82918b] transition-colors hover:text-[#0f766e]"
                  aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {showPassword ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                </button>
              </div>
              <p id="password-hint" className="text-xs text-[#66716e]">Mínimo de 12 caracteres</p>
            </div>

            {/* Confirmar Senha */}
            <div className="space-y-1.5">
              <label htmlFor="register-confirm" className="block text-sm font-medium text-[#36413e]">
                Confirmar senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="register-confirm"
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  required
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  placeholder="Repita a senha"
                  className="pl-10"
                  autoComplete="new-password"
                  aria-required="true"
                />
              </div>
            </div>

            {/* Erro */}
            {error && (
              <div
                role="alert"
                aria-live="polite"
                className="rounded-md border border-[#b42318]/20 bg-[#b42318]/5 p-3 text-center text-sm text-[#b42318]"
              >
                {error}
              </div>
            )}

            {/* Botão */}
            <GlassButton
              type="submit"
              disabled={loading}
              variant="institutional"
              size="lg"
              className="w-full"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  Criando conta...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Criar conta
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </GlassButton>
          </form>

          {/* Link para login */}
          <div className="mt-6 border-t border-[#dbe5e1] pt-6 text-center">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 text-sm text-[#66716e] transition-colors hover:text-[#0f766e]"
            >
              <ArrowLeft className="h-4 w-4" />
              Já tem uma conta? Faça login
            </Link>
          </div>
        </GlassCardContent>
      </GlassCard>
    </div>
  );
}

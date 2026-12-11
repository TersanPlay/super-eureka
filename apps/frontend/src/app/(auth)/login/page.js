'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, Mail, Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { GlassCard, GlassCardHeader, GlassCardContent } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassInput } from '@/components/glass/GlassInput';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login } = useAuth();
  const router = useRouter();

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(email, password);
    } catch (err) {
      setError(err.message || 'Email ou senha incorretos.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="animate-[fadeInUp_0.5s_ease-out]">
      <GlassCard variant="light" className="p-8">
        <GlassCardHeader className="p-0 pb-6">
          {/* Logo */}
          <div className="flex flex-col items-center text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-xl border border-[#0f766e]/15 bg-[#e8f2ee]">
              <GraduationCap className="h-8 w-8 text-[#0f766e]" />
            </div>
            <h1 id="login-title" className="text-2xl font-bold text-[#18201f]">
              Bem-vindo de volta
            </h1>
            <p className="mt-1 text-sm text-[#66716e]">
              Acesse sua conta para continuar
            </p>
          </div>
        </GlassCardHeader>

        <GlassCardContent className="p-0">
          <form onSubmit={handleSubmit} className="space-y-5" role="form" aria-labelledby="login-title">
            {/* Email */}
            <div className="space-y-1.5">
              <label htmlFor="login-email" className="block text-sm font-medium text-[#36413e]">
                Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  emailCheckDuplicate={false}
                  placeholder="seu@email.com"
                  className="pl-10"
                  autoComplete="email"
                  aria-required="true"
                />
              </div>
            </div>

            {/* Senha */}
            <div className="space-y-1.5">
              <label htmlFor="login-password" className="block text-sm font-medium text-[#36413e]">
                Senha
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-[#82918b]" />
                <GlassInput
                  variant="light"
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="pl-10 pr-10"
                  autoComplete="current-password"
                  aria-required="true"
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
            </div>

            {/* Link esqueci senha */}
            <div className="flex justify-end">
              <Link
                href="/esqueci-senha"
                className="text-xs text-[#0f766e] underline underline-offset-4 transition-colors hover:text-[#115e59]"
              >
                Esqueceu a senha?
              </Link>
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
                  Entrando...
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  Entrar
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </GlassButton>
          </form>

          {/* Separador */}
          <div className="mt-6 border-t border-[#dbe5e1] pt-6 text-center">
            <p className="text-sm text-[#66716e]">
              Não tem uma conta?{' '}
              <Link
                href="/cadastro"
                className="font-medium text-[#0f766e] underline underline-offset-4 transition-colors hover:text-[#115e59]"
              >
                Cadastre-se
              </Link>
            </p>
          </div>
        </GlassCardContent>
      </GlassCard>

      {/* Footer */}
      <p className="mt-6 text-center text-xs text-[#66716e]">
        Sistema de Gestão Escolar &copy; {new Date().getFullYear()}
      </p>
    </div>
  );
}

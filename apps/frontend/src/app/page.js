'use client';

import { useEffect, useState, useRef } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  GraduationCap,
  BookOpen,
  Users,
  BarChart3,
  MessageSquare,
  ArrowRight,
  ChevronDown,
  Shield,
  Zap,
  Globe,
} from 'lucide-react';
import { GlassCard } from '@/components/glass/GlassCard';
import { GlassButton } from '@/components/glass/GlassButton';

const ParticlesBackground = dynamic(
  () => import('@/components/landing/ParticlesBackground'),
  { ssr: false }
);

export default function LandingPage() {
  const [scrollY, setScrollY] = useState(0);
  const heroRef = useRef(null);

  useEffect(() => {
    function handleScroll() {
      setScrollY(window.scrollY);
    }
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const features = [
    {
      icon: <Users className="w-6 h-6" />,
      title: 'Gestão de Turmas',
      description: 'Organize turmas, alunos e professores em um só lugar com controle total.',
    },
    {
      icon: <BookOpen className="w-6 h-6" />,
      title: 'Notas e Avaliações',
      description: 'Gerencie notas, faltas e avaliações com relatórios automatizados.',
    },
    {
      icon: <MessageSquare className="w-6 h-6" />,
      title: 'Comunicação',
      description: 'Mensagens e avisos integrados entre escola, professores e responsáveis.',
    },
    {
      icon: <BarChart3 className="w-6 h-6" />,
      title: 'Relatórios Inteligentes',
      description: 'Dashboards e análises em tempo real para tomada de decisões.',
    },
  ];

  const featureGlassAccents = [
    'landing-feature-accent--amber',
    'landing-feature-accent--emerald',
    'landing-feature-accent--violet',
    'landing-feature-accent--sky',
  ];
  const featureIconTones = ['amber', 'emerald', 'violet', 'sky'];

  const stats = [
    { value: '500+', label: 'Alunos atendidos' },
    { value: '50+', label: 'Professores' },
    { value: '98%', label: 'Satisfação' },
    { value: '24/7', label: 'Disponibilidade' },
  ];

  return (
    <div className="landing-page relative min-h-screen overflow-hidden">
      <div aria-hidden="true" className="landing-grid pointer-events-none absolute inset-x-0 top-0 z-0 h-[52rem]" />
      {/* Animated background orbs with parallax */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div
          className="absolute -top-[20%] -left-[10%] w-[60%] h-[60%] rounded-full bg-[#0f766e]/10 blur-[120px] animate-[pulse_8s_ease-in-out_infinite]"
          style={{ transform: `translateY(${scrollY * 0.1}px)` }}
        />
        <div
          className="absolute -bottom-[20%] -right-[10%] w-[50%] h-[50%] rounded-full bg-[#b7791f]/10 blur-[120px] animate-[pulse_10s_ease-in-out_infinite_2s]"
          style={{ transform: `translateY(${-scrollY * 0.05}px)` }}
        />
        <div
          className="absolute top-[50%] left-[40%] w-[30%] h-[30%] rounded-full bg-[#0f766e]/5 blur-[100px] animate-[pulse_6s_ease-in-out_infinite_4s]"
          style={{ transform: `translateY(${-scrollY * 0.08}px)` }}
        />
      </div>

      {/* Particles */}
      <ParticlesBackground count={24} opacity={0.11} />

      {/* Navigation */}
      <nav className="relative z-20 flex items-center justify-between px-6 sm:px-10 py-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#0f766e] flex items-center justify-center shadow-lg shadow-teal-900/15">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <span className="text-[#193b3a] font-semibold text-lg hidden sm:block">EduGestão</span>
        </div>
        <div className="flex items-center gap-3">
          <Link href="/login">
            <GlassButton variant="ghost" size="sm" className="landing-nav-button">
              Entrar
            </GlassButton>
          </Link>
          <Link href="/cadastro">
            <GlassButton variant="primary" size="sm" className="landing-nav-button">
              Começar grátis
            </GlassButton>
          </Link>
        </div>
      </nav>

      {/* Hero Section - Z pattern: top-left to top-right */}
      <section ref={heroRef} className="relative z-10 px-6 sm:px-10 pt-16 sm:pt-24 pb-20 max-w-6xl mx-auto">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left: Text content */}
          <div className="animate-[fadeInUp_0.6s_ease-out]">
            <div className="landing-badge inline-flex items-center gap-2 px-3 py-1.5 rounded-full border mb-6">
              <Zap className="w-3.5 h-3.5 text-[#0f766e]" />
              <span className="text-xs font-medium">Plataforma completa de gestão escolar</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-[#193b3a] leading-tight mb-6 tracking-tight">
              Transforme a gestão da sua{' '}
              <span className="bg-gradient-to-r from-[#0f766e] to-[#b7791f] bg-clip-text text-transparent">
                escola
              </span>
            </h1>

            <p className="text-lg text-[#66716e] mb-8 max-w-lg leading-relaxed">
              Uma plataforma moderna e intuitiva para gerenciar turmas, alunos, avaliações e comunicação escolar em um único sistema.
            </p>

            {/* CTA - Single clear action */}
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Link href="/cadastro">
                <GlassButton variant="accent" size="lg" className="landing-cta text-base px-8">
                  Começar gratuitamente
                  <ArrowRight className="w-5 h-5" />
                </GlassButton>
              </Link>
              <a href="#features" className="text-sm text-[#66716e] hover:text-[#0f766e] transition-colors flex items-center gap-1">
                Saiba mais
                <ChevronDown className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Right: 3D floating glass card preview */}
          <div className="hidden lg:block animate-[fadeInUp_0.8s_ease-out_0.2s_both]">
            <div
              className="relative"
              style={{
                perspective: '1000px',
              }}
            >
              <div
                className="glass-surface glass-surface--light landing-preview relative p-6"
                style={{
                  transform: `rotateY(-5deg) rotateX(3deg) translateY(${-scrollY * 0.03}px)`,
                  transition: 'transform 0.3s ease-out',
                }}
              >
                {/* Mini dashboard mockup */}
                <div className="flex items-center gap-2 mb-4">
                  <div className="w-3 h-3 rounded-full bg-red-400/60" />
                  <div className="w-3 h-3 rounded-full bg-yellow-400/60" />
                  <div className="w-3 h-3 rounded-full bg-green-400/60" />
                </div>
                <div className="space-y-3">
                  <div className="mock-line h-4 w-40 rounded" />
                  <div className="grid grid-cols-3 gap-3">
                    <div className="mock-tile h-20 rounded-lg border p-3">
                      <div className="h-2 w-12 rounded bg-[#04B07E]/40 mb-2" />
                      <div className="h-5 w-8 rounded bg-white/20" />
                    </div>
                    <div className="mock-tile h-20 rounded-lg border p-3">
                      <div className="h-2 w-12 rounded bg-[#0f766e]/45 mb-2" />
                      <div className="h-5 w-8 rounded bg-white/20" />
                    </div>
                    <div className="mock-tile h-20 rounded-lg border p-3">
                      <div className="h-2 w-12 rounded bg-[#F39C12]/40 mb-2" />
                      <div className="h-5 w-8 rounded bg-white/20" />
                    </div>
                  </div>
                  <div className="mock-chart h-24 rounded-lg border p-3">
                    <div className="flex gap-2 h-full items-end">
                      {[40, 60, 35, 80, 55, 70, 90].map((h, i) => (
                        <div
                          key={i}
                          className="mock-bar flex-1 rounded-t bg-gradient-to-t from-[#0f766e]/25 to-[#b7791f]/30 border"
                          style={{ height: `${h}%` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating badge */}
              <div className="absolute -top-4 -right-4 px-3 py-1.5 rounded-full bg-[#e8f2ee] border border-[#c9e2d9] text-xs text-[#31544e] font-medium animate-[bounce_3s_ease-in-out_infinite]">
                Tempo real
              </div>
            </div>
          </div>
        </div>

        {/* Stats row */}
        <div className="mt-20 grid grid-cols-2 md:grid-cols-4 gap-4 animate-[fadeInUp_0.8s_ease-out_0.4s_both]">
          {stats.map((stat, index) => (
            <div
              key={index}
              className="glass-surface glass-surface--light landing-metric text-center px-4 py-5 rounded-xl border"
            >
              <strong className="block text-2xl sm:text-3xl font-bold mb-1">{stat.value}</strong>
              <span className="text-xs">{stat.label}</span>
            </div>
          ))}
        </div>
      </section>

        {/* Features Section - varied bento composition */}
      <section id="features" className="relative z-10 px-6 sm:px-10 py-20 max-w-6xl mx-auto">
        <div className="text-center mb-14 animate-[fadeInUp_0.6s_ease-out]">
          <h2 className="landing-section-title text-3xl sm:text-4xl font-bold mb-4">
            Tudo que sua escola precisa
          </h2>
          <p className="landing-section-copy max-w-2xl mx-auto">
            Funcionalidades completas para simplificar a gestão escolar do dia a dia.
          </p>
        </div>

        <div className="grid gap-4 sm:gap-5 md:grid-cols-6 md:auto-rows-[12rem] lg:grid-cols-12">
          {features.map((feature, index) => (
            <GlassCard
              key={index}
              variant="light"
              hover
              className={`landing-feature group ${featureGlassAccents[index]} relative cursor-default overflow-hidden ${index === 0 ? 'p-5 sm:p-6' : 'p-4 sm:p-5'} ${
                index === 0
                  ? 'min-h-[17rem] md:col-span-4 md:row-span-2 lg:col-span-6'
                  : index === 1
                    ? 'min-h-[12rem] md:col-span-2 lg:col-span-6'
                    : index === 2
                      ? 'min-h-[12rem] md:col-span-2 lg:col-span-3'
                      : 'min-h-[12rem] md:col-span-6 lg:col-span-3'
              }`}
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {index === 0 && (
                  <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-12 h-56 w-56 rounded-full border border-[#0f766e]/10 bg-gradient-to-br from-[#dcece5]/60 to-transparent sm:h-64 sm:w-64">
                  <div className="absolute inset-7 rounded-full border border-[#0f766e]/10" />
                  <div className="absolute inset-14 rounded-full border border-[#0f766e]/10" />
                  <div className="absolute bottom-10 left-1/2 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[#dbe5e1] bg-white/90 px-3 py-2">
                    <span className="h-2 w-2 rounded-full bg-[#0f766e]" />
                    <span className="h-2 w-8 rounded-full bg-[#8db6a8]" />
                    <span className="h-2 w-5 rounded-full bg-[#d2dfd8]" />
                  </div>
                </div>
              )}

              <div className={`relative z-10 flex h-full flex-col ${index === 0 ? 'justify-between' : 'justify-between gap-3'}`}>
                <div className={`flex ${index === 0 ? 'flex-col items-start gap-6' : 'items-start justify-between gap-3'}`}>
                  <div className={`landing-feature-icon landing-feature-icon--${featureIconTones[index]} flex shrink-0 items-center justify-center rounded-2xl border transition-[transform,filter] duration-300 group-hover:-translate-y-0.5 group-hover:brightness-105 ${
                    index === 0
                      ? 'h-14 w-14'
                      : 'h-11 w-11'
                  }`}>
                    {feature.icon}
                  </div>
                  {index === 1 && (
                    <div aria-hidden="true" className="flex h-11 items-end gap-1.5 rounded-xl border border-[#dbe5e1] bg-[#f4f8f5] px-3 py-2">
                      {[35, 60, 45, 80, 55].map((height, barIndex) => (
                        <span key={barIndex} className={`w-1.5 rounded-full ${barIndex === 3 ? 'bg-[#b7791f]' : 'bg-[#0f766e]'}`} style={{ height: `${height}%` }} />
                      ))}
                    </div>
                  )}
                  {index === 2 && (
                    <div aria-hidden="true" className="flex items-center gap-1.5 pt-1">
                      <span className="h-2.5 w-7 rounded-full rounded-bl-sm bg-[#9ec8bc]" />
                      <span className="h-2.5 w-4 rounded-full rounded-br-sm bg-[#e4c995]" />
                    </div>
                  )}
                </div>

                <div className={index === 0 ? 'max-w-md' : ''}>
                  <h3 className={`mb-1.5 font-semibold ${index === 0 ? 'text-xl sm:text-2xl' : 'text-base'}`}>
                    {feature.title}
                  </h3>
                  <p className={`leading-relaxed ${index === 0 ? 'max-w-sm text-sm sm:text-base' : 'text-sm'}`}>
                    {feature.description}
                  </p>
                </div>

                {index === 3 && (
                  <div aria-hidden="true" className="flex h-10 items-end gap-1.5 border-b border-[#dbe5e1] px-1">
                    {[32, 52, 42, 76, 58, 92, 70, 100, 78, 88, 62, 96].map((height, barIndex) => (
                    <span key={barIndex} className="flex-1 rounded-t-sm bg-gradient-to-t from-[#0f766e] to-[#9acabd]" style={{ height: `${height}%` }} />
                    ))}
                  </div>
                )}
              </div>
            </GlassCard>
          ))}
        </div>
      </section>

      {/* Trust / Security Section */}
      <section className="relative z-10 px-6 sm:px-10 py-20 max-w-6xl mx-auto">
        <div className="grid gap-4 sm:grid-cols-3">
          <GlassCard variant="light" hover className="landing-feature landing-feature-accent--blue group relative min-h-56 overflow-hidden p-6 sm:p-7">
            <div aria-hidden="true" className="absolute -right-8 -top-10 h-32 w-32 rounded-full border border-[#0f766e]/10 bg-[#dcece5]/35" />
            <div className="relative flex h-full flex-col items-start">
              <div className="landing-trust-icon landing-trust-icon--security flex h-14 w-14 items-center justify-center rounded-2xl border transition-transform duration-300 group-hover:-translate-y-0.5">
                <Shield className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-base font-semibold">Seguro</h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed">Dados protegidos com criptografia e controle de acesso</p>
              <div aria-hidden="true" className="mt-auto w-full pt-5"><span className="landing-trust-accent block h-1 w-16 rounded-full" /></div>
            </div>
          </GlassCard>

          <GlassCard variant="light" hover className="landing-feature landing-feature-accent--emerald group relative min-h-56 overflow-hidden p-6 sm:p-7">
            <div aria-hidden="true" className="absolute -right-8 -top-10 h-32 w-32 rounded-full border border-[#0f766e]/10 bg-[#dcece5]/35" />
            <div className="relative flex h-full flex-col items-start">
              <div className="landing-trust-icon landing-trust-icon--speed flex h-14 w-14 items-center justify-center rounded-[1.25rem] border transition-transform duration-300 group-hover:-translate-y-0.5">
                <Zap className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-base font-semibold">Rápido</h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed">Interface otimizada para uso no dia a dia escolar</p>
              <div aria-hidden="true" className="mt-auto w-full pt-5"><span className="landing-trust-accent block h-1 w-20 rounded-full" /></div>
            </div>
          </GlassCard>

          <GlassCard variant="light" hover className="landing-feature landing-feature-accent--amber group relative min-h-56 overflow-hidden p-6 sm:p-7">
            <div aria-hidden="true" className="absolute -right-8 -top-10 h-32 w-32 rounded-full border border-[#b7791f]/10 bg-[#f5ead5]/45" />
            <div className="relative flex h-full flex-col items-start">
              <div className="landing-trust-icon landing-trust-icon--access flex h-14 w-14 items-center justify-center rounded-full border transition-transform duration-300 group-hover:-translate-y-0.5">
                <Globe className="h-6 w-6" />
              </div>
              <h3 className="mt-6 text-base font-semibold">Acessível</h3>
              <p className="mt-2 max-w-xs text-sm leading-relaxed">Acesse de qualquer dispositivo, em qualquer lugar</p>
              <div aria-hidden="true" className="mt-auto w-full pt-5"><span className="landing-trust-accent block h-1 w-12 rounded-full" /></div>
            </div>
          </GlassCard>
        </div>
      </section>

      {/* Final CTA Section */}
      <section className="relative z-10 px-6 sm:px-10 py-20 max-w-4xl mx-auto text-center">
        <h2 className="landing-section-title text-3xl sm:text-4xl font-bold mb-4">
          Pronto para começar?
        </h2>
        <p className="landing-section-copy mb-8 max-w-lg mx-auto">
          Crie sua conta gratuitamente e descubra como simplificar a gestão escolar.
        </p>
        <Link href="/cadastro">
          <GlassButton variant="accent" size="lg" className="landing-cta text-base px-10">
            Criar conta gratuita
            <ArrowRight className="w-5 h-5" />
          </GlassButton>
        </Link>
      </section>

      {/* Footer */}
      <footer className="landing-footer relative z-10 border-t px-6 sm:px-10 py-8">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <GraduationCap className="landing-footer-icon w-5 h-5" />
            <span className="text-sm">
              Sistema de Gestão Escolar &copy; {new Date().getFullYear()}
            </span>
          </div>
          <div className="flex gap-6 text-sm">
            <Link href="/login" className="transition-colors">Entrar</Link>
            <Link href="/cadastro" className="transition-colors">Cadastro</Link>
          </div>
        </div>
      </footer>

      {/* CSS Animations */}
      <style jsx global>{`
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

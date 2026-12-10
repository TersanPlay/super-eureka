# Analise: Implementacao de Landing Page com Glass UI + Autenticacao

## 1. Diagnostico do Estado Atual

### 1.1 Frontend (Next.js 16.2.4)

- **Framework:** Next.js com App Router, Tailwind CSS v4, shadcn/ui
- **Pagina inicial (`/`):** Atualmente e a pagina de login (formulario simples sem glassmorphism)
- **Rotas existentes:** Apenas `/dashboard/*` e `/` (login)
- **Autenticacao:** `AuthContext` gerencia token JWT via `localStorage`, login unico (`/auth/login`)
- **Estilo atual:** Card branco sobre gradiente azul, sem efeitos glassmorphism

### 1.2 Backend (Express + SQLite)

- **Rotas de auth:** Apenas `POST /auth/login` e `GET /auth/me`
- **Faltam no backend:** Registro de usuario publico, recuperacao de senha, verificacao de email
- **Nota:** Antes de criar paginas de cadastro/forgot-password no frontend, o backend precisara de endpoints correspondentes.

---

## 2. O que e Glass UI

Glass UI e um registry de componentes shadcn/ui com variantes glassmorphism. Em vez de cards solidos e botoes planos, todos os componentes podem assumir uma aparencia de vidro fosco (translucido com backdrop-blur).

### 2.1 Instalacao

```bash
# Adicionar componentes individualmente
pnpm dlx shadcn@latest add @glass-ui/card
pnpm dlx shadcn@latest add @glass-ui/button
pnpm dlx shadcn@latest add @glass-ui/input
pnpm dlx shadcn@latest add @glass-ui/label

# Ou adicionar blocos prontos
pnpm dlx shadcn@latest add @glass-ui/authentication
```

### 2.2 Variaveis CSS Globais

O Glass UI utiliza variaveis CSS que devem ser adicionadas ao `globals.css`:

```css
:root {
  --glass-bg: rgba(255, 255, 255, 0.25);
  --glass-border: rgba(255, 255, 255, 0.18);
  --blur: 30px;
  --blur-sm: 15px;
  --blur-lg: 50px;
  --glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.1), 0 2px 8px rgba(0, 0, 0, 0.06);
}

.dark {
  --glass-bg: rgba(255, 255, 255, 0.1);
  --glass-border: rgba(255, 255, 255, 0.2);
  --glass-shadow: 0 8px 32px rgba(0, 0, 0, 0.4), 0 2px 8px rgba(0, 0, 0, 0.2);
}
```

### 2.3 Uso Basico

```jsx
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

<Card variant="glass">
  <CardHeader>
    <CardTitle>Login</CardTitle>
  </CardHeader>
  <CardContent>
    <p>Conteudo com efeito vidro</p>
  </CardContent>
</Card>
```

---

## 3. Proposta de Arquitetura

### 3.1 Estrutura de Rotas Proposta

```
/                    -> Landing Page (nova, Glass UI + animacoes)
/login               -> Pagina de Login (Glass UI, migrada de /)
/cadastro            -> Pagina de Cadastro (Glass UI, nova)
/esqueci-senha       -> Recuperacao de Senha (Glass UI, nova)
/dashboard/*         -> Area logada (existente, sem alteracao)
```

### 3.2 Estrutura de Arquivos

```
apps/frontend/src/
  app/
    page.js                 -> Landing page
    layout.js               -> Layout raiz (sem AuthProvider na landing)
    (auth)/
      layout.js             -> Layout compartilhado das paginas de auth (fundo animado)
      login/
        page.js             -> Login com Glass UI
      cadastro/
        page.js             -> Cadastro com Glass UI
      esqueci-senha/
        page.js             -> Recuperacao de senha
    dashboard/
      layout.js             -> Layout do painel (com sidebar)
      page.js               -> Dashboard home
      ...
  components/
    landing/
      HeroSection.jsx       -> Secao hero com glassmorphism
      FeaturesSection.jsx   -> Cards de recursos em vidro
      ParticlesBackground.jsx -> Fundo com particulas sutis
    auth/
      AuthLayout.jsx        -> Fundo compartilhado (gradiente + blur)
      LoginForm.jsx         -> Formulario de login
      RegisterForm.jsx      -> Formulario de cadastro
      ForgotPasswordForm.jsx -> Formulario de recuperacao
  lib/
    glass-ui.js             -> Configuracoes/tokens do Glass UI
```

---

## 4. Analise por Area de Foco

### 4.1 User Flow - Requer Redesenho

**Avaliacao:** A pagina inicial atual e o proprio login. Isso bloqueia usuarios nao autenticados de entender o produto antes de se comprometer.

**Recomendacao:**

1. **Separe landing page de login:** A rota `/` deve apresentar o produto com CTA claro para "Acessar" ou "Cadastrar".
2. **Remova barreiras desnecessarias:** O convite/verificacao de email pode ser opcional no primeiro acesso; ative-a apenas para funcoes administrativas.
3. **Fluxo proposto:**
   - Visitante chega em `/` -> ve valor do produto -> clica "Acessar Plataforma" -> `/login`
   - Nao tem conta -> clica "Criar conta" -> `/cadastro`
   - Esqueceu senha -> `/esqueci-senha`
   - Login bem-sucedido -> `/dashboard`

### 4.2 Visual Design - Pronto para Aplicar

**Avaliacao:** O projeto ja possui identidade visual com cores definidas (`#3778F9`, `#34495F`, `#04B07E`). O Glass UI complementa essa identidade com sofisticacao.

**Recomendacao:**

1. **Layout Z-pattern na landing:**
   - Hero (topo, esquerda->direita): Titulo + descricao + CTA
   - Features (meio, zig-zag): Cards glass com icones
   - Social proof (baixo): Depoimentos ou estatisticas
2. **Um CTA por tela:** Na landing, o CTA primario e "Acessar Plataforma". Na pagina de login, o CTA e "Entrar".
3. **Grid de 8px:** Ja e o padrao do Tailwind; manter consistencia.
4. **Efeito 3D sutil:** Use `perspective` e `rotateX/Y` apenas em cards de destaque, com hover suave.

### 4.3 Motion Design - Adicionar Camada Moderada

**Recomendacao:**

1. **Particulas sutis no fundo:** Canvas leve com pontos conectados (max 50 particulas, opacidade baixa), apenas nas paginas publicas (`/`, `/login`, `/cadastro`).
2. **Parallax leve:** As camadas de fundo (gradiente) movem-se 10% mais devagar que o conteudo ao scrollar.
3. **Transicoes suaves:**
   - Entre `/login` e `/cadastro`, use uma transicao de deslizamento horizontal (300ms, ease-out).
   - Cards glassmorphism devem ter `hover:scale-[1.02]` com `transition-transform duration-300`.
4. **Microinteracoes:**
   - Inputs com foco: borda brilhante sutil (`box-shadow: 0 0 0 2px rgba(55, 120, 249, 0.3)`).
   - Botoes: ripple effect suave no click.
5. **Respeitar `prefers-reduced-motion`:** Todas as animacoes devem ser desativadas quando o usuario optar por reducao de movimento.

### 4.4 Accessibility - Necessita Revisao

**Recomendacao:**

1. **Labels visiveis:** Todos os inputs devem ter `<Label>` associado via `htmlFor`.
2. **ARIA attributes:**
   - Formularios: `role="form"`, `aria-labelledby` no titulo.
   - Erros: `aria-live="polite"` na area de mensagens de erro.
   - Senha: botao de olho com `aria-label="Mostrar senha"`.
3. **Contraste:** O fundo gradiente azul + texto branco pode ter contraste insuficiente sobre glass. Verificar com WCAG 4.5:1 para textos normais.
4. **Navegacao por teclado:** Todos os elementos interativos precisam de `tabindex` logico e estilos `:focus-visible` ja existentes no projeto.
5. **Reduced motion:** Adicionar media query que desativa particulas e parallax.

### 4.5 Research - Precisa Validar

**Recomendacao:**

1. **Teste de 5 usuarios:** Peca a 5 pessoas que nunca viram o sistema para tentar fazer login e explorar a landing.
2. **Perguntas chave:**
   - "Voce entendeu o que esse sistema faz antes de logar?"
   - "Onde voce clicaria para criar uma conta?"
   - "O efeito de vidro ajudou ou atrapalhou a leitura?"
3. **Heatmap (futuro):** Quando em producao, use ferramentas como Hotjar para ver onde usuarios clicam na landing.

---

## 5. Implementacao Passo a Passo

### Fase 1: Preparacao do Glass UI (1-2h)

1. Adicionar variaveis CSS do Glass UI ao `globals.css`.
2. Instalar componentes base: `@glass-ui/card`, `@glass-ui/button`, `@glass-ui/input`, `@glass-ui/label`.
3. Criar grupo de rotas `(auth)` com layout compartilhado.
4. Criar middleware/redirect: se usuario logado tentar acessar `/login`, redirecionar para `/dashboard`.

### Fase 2: Paginas de Autenticacao (4-6h)

1. **Migrar login:** Mover o conteudo atual de `/page.js` para `/login/page.js`. Refatorar para usar Card `variant="glass"`.
2. **Criar cadastro:** Nova pagina `/cadastro/page.js` com formulario (nome, email, senha, confirmar senha, role).
3. **Criar esqueci-senha:** Pagina simples com apenas email.
4. **Layout compartilhado:** Fundo gradiente animado + particulas leves aplicado em `(auth)/layout.js`.
5. **Transicoes:** Adicionar animacao de transicao entre as paginas de auth.

### Fase 3: Landing Page (6-8h)

1. **HeroSection:** Titulo impactante, subtitulo, CTA primario ("Acessar Plataforma") e secundario ("Saiba mais").
2. **FeaturesSection:** 3-4 cards glass destacando funcionalidades (Turmas, Notas, Comunicacao, Relatorios).
3. **ParticlesBackground:** Componente canvas reutilizavel, leve, com fallback para gradiente estatico.
4. **Footer:** Links para login/cadastro, copyright.
5. **Responsividade:** Mobile-first, cards empilhados em telas pequenas.

### Fase 4: Backend (4-6h)

1. **`POST /auth/register`** - Aceitar nome, email, senha, role. Validar duplicidade de email.
2. **`POST /auth/forgot-password`** - Gerar token de reset, enviar email (ou mockar no MVP).
3. **`POST /auth/reset-password`** - Validar token e atualizar senha.
4. **Validacoes:** Senha minima 6 caracteres, email valido, role permitida.

### Fase 5: Polimento (2-4h)

1. Adicionar `prefers-reduced-motion`.
2. Testar contraste de cores.
3. Verificar navegacao por teclado.
4. Otimizar performance das particulas (throttle no resize, limitar FPS).

---

## 6. Exemplo de Codigo: Auth Layout com Glass UI

```jsx
// app/(auth)/layout.js
'use client';

import { Suspense } from 'react';
import ParticlesBackground from '@/components/landing/ParticlesBackground';

export default function AuthLayout({ children }) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-gradient-to-br from-[#1e3a8a] via-[#3778F9] to-[#04B07E]">
      {/* Fundo com particulas */}
      <Suspense fallback={null}>
        <ParticlesBackground count={40} opacity={0.3} />
      </Suspense>

      {/* Camada de blur decorativa */}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-white/5 blur-[100px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-[#04B07E]/10 blur-[100px]" />
      </div>

      {/* Conteudo */}
      <main className="relative z-10 flex items-center justify-center min-h-screen px-4 py-8">
        {children}
      </main>
    </div>
  );
}
```

---

## 7. Exemplo de Codigo: Login com Glass UI

```jsx
// app/(auth)/login/page.js
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { GraduationCap, Mail, Lock, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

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
    <Card variant="glass" className="w-full max-w-md">
      <CardHeader className="text-center">
        <div className="mx-auto w-16 h-16 rounded-2xl bg-white/20 flex items-center justify-center mb-4 backdrop-blur-sm">
          <GraduationCap className="w-8 h-8 text-white" />
        </div>
        <CardTitle className="text-2xl font-bold text-white">
          Sistema de Gestao Escolar
        </CardTitle>
        <p className="text-sm text-white/70 mt-1">
          Acesse sua conta para continuar
        </p>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Label htmlFor="email" className="text-white/90">Email</Label>
            <div className="relative mt-1.5">
              <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/50" />
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seu@email.com"
                className="pl-10 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-white/40 focus:ring-white/30"
              />
            </div>
          </div>

          <div>
            <Label htmlFor="password" className="text-white/90">Senha</Label>
            <div className="relative mt-1.5">
              <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-white/50" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="pl-10 pr-10 bg-white/10 border-white/20 text-white placeholder:text-white/40 focus:border-white/40 focus:ring-white/30"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-white/50 hover:text-white/80"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {error && (
            <div role="alert" aria-live="polite" className="rounded-lg bg-red-500/20 border border-red-400/30 p-3 text-sm text-white text-center">
              {error}
            </div>
          )}

          <Button type="submit" disabled={loading} className="w-full bg-white/20 hover:bg-white/30 text-white border border-white/30 backdrop-blur-sm">
            {loading ? 'Entrando...' : 'Entrar'}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm space-y-2">
          <Link href="/esqueci-senha" className="text-white/70 hover:text-white underline underline-offset-4">
            Esqueceu a senha?
          </Link>
          <p className="text-white/60">
            Nao tem conta?{' '}
            <Link href="/cadastro" className="text-white/90 hover:text-white font-medium underline underline-offset-4">
              Cadastre-se
            </Link>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
```

---

## 8. Exemplo de Codigo: Particulas Sensiveis a Performance

```jsx
// components/landing/ParticlesBackground.jsx
'use client';

import { useEffect, useRef } from 'react';

export default function ParticlesBackground({ count = 40, opacity = 0.3 }) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const rafRef = useRef(null);
  const mouseRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    let width, height;

    function resize() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }

    function initParticles() {
      particlesRef.current = [];
      for (let i = 0; i < count; i++) {
        particlesRef.current.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          radius: Math.random() * 2 + 1,
        });
      }
    }

    function draw() {
      ctx.clearRect(0, 0, width, height);
      const particles = particlesRef.current;

      // Desenhar particulas
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
        ctx.fill();
      }

      // Conectar proximas
      for (let i = 0; i < particles.length; i++) {
        for (let j = i + 1; j < particles.length; j++) {
          const dx = particles[i].x - particles[j].x;
          const dy = particles[i].y - particles[j].y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 120) {
            ctx.beginPath();
            ctx.moveTo(particles[i].x, particles[i].y);
            ctx.lineTo(particles[j].x, particles[j].y);
            ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.3 * (1 - dist / 120)})`;
            ctx.stroke();
          }
        }
      }

      rafRef.current = requestAnimationFrame(draw);
    }

    resize();
    initParticles();
    rafRef.current = requestAnimationFrame(draw);

    window.addEventListener('resize', resize);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, [count, opacity]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 pointer-events-none"
      style={{ opacity: 0.6 }}
      aria-hidden="true"
    />
  );
}
```

---

## 9. Checklist de Implementacao

- [ ] Fase 1: Instalar Glass UI e configurar variaveis CSS
- [ ] Fase 1: Criar grupo de rotas `(auth)` com layout compartilhado
- [ ] Fase 2: Criar pagina `/login` com Card glass
- [ ] Fase 2: Criar pagina `/cadastro` com validacao de formulario
- [ ] Fase 2: Criar pagina `/esqueci-senha`
- [ ] Fase 2: Adicionar animacoes de transicao entre paginas de auth
- [ ] Fase 3: Criar Landing Page em `/` com Hero, Features, Footer
- [ ] Fase 3: Implementar componente ParticlesBackground
- [ ] Fase 3: Adicionar efeitos 3D sutis nos cards de destaque
- [ ] Fase 4: Criar endpoint `POST /auth/register` no backend
- [ ] Fase 4: Criar endpoint `POST /auth/forgot-password` no backend
- [ ] Fase 4: Criar endpoint `POST /auth/reset-password` no backend
- [ ] Fase 5: Adicionar suporte a `prefers-reduced-motion`
- [ ] Fase 5: Verificar contraste WCAG nos textos sobre glass
- [ ] Fase 5: Testar navegacao completa por teclado
- [ ] Fase 5: Testar em mobile (responsivo)

---

## 10. Riscos e Mitigacoes

| Risco | Impacto | Mitigacao |
|-------|---------|-----------|
| Particulas pesam em mobile | Alto | Reduzir count para 15 em touch devices, usar `matchMedia` |
| Glassmorphism dificulta leitura | Medio | Testar contraste, usar `rgba` mais opaco em textos importantes |
| Blur lento em GPUs antigas | Medio | Usar `@supports (backdrop-filter: blur(10px))` com fallback solido |
| Blocos Glass UI nao compativel com Tailwind v4 | Alto | Verificar versao do shadcn CLI; fallback: copiar codigo manualmente |
| Backend nao tem endpoints de registro | Alto | Implementar backend antes ou usar mock no frontend |

---

## 11. Conclusao

A implementacao da landing page com Glass UI e viavel e agrega valor visual significativo ao projeto. O ponto critico e a separacao entre **apresentacao** (`/`) e **autenticacao** (`/login`, `/cadastro`, `/esqueci-senha`), algo que o sistema atual nao possui.

A ordem recomendada de execucao e:

1. Preparar Glass UI no frontend
2. Criar as rotas de autenticacao com glassmorphism
3. Desenvolver a landing page com particulas e efeitos 3D sutis
4. Implementar os endpoints faltantes no backend
5. Polir acessibilidade e performance

Tempo estimado total: **16 a 26 horas** de trabalho focado.

# Instruções do repositório

Sistema de Gestão Escolar organizado como monorepo npm. Aplicativos em `apps/`, contratos compartilhados em `packages/contracts`, documentação em `docs/`, infraestrutura em `infra/` e automações gerais em `scripts/`. Não há testes automatizados no projeto.

## Caminhos rápidos

- Leia `apps/frontend/AGENTS.md` antes de tocar no frontend. O projeto usa Next.js 16.5.1; consulte a documentação instalada em `apps/frontend/node_modules/next/dist/docs/`.
- API e rotas do frontend: `apps/frontend/src/lib/api.js`, `apps/frontend/src/lib/utils.js` e `apps/frontend/jsconfig.json`.
- Entrada e rotas do backend: `apps/backend/src/server.js`; esquema e dados iniciais: `apps/backend/src/database/schema.js` e `seed.js`.
- Os aplicativos são workspaces definidos pelo `package.json` da raiz. Use os atalhos da raiz sempre que possível.

## Comandos

Execute a partir da raiz:

```bash
npm install
npm run dev               # API + interface em paralelo
npm run build             # build da interface Next.js
npm run start             # API + interface de produção (após o build)
npm run lint              # lint da interface
npm run dev:backend       # API na porta 3001
npm run dev:frontend      # interface na porta 3000
npm run build:frontend
npm run lint:frontend
```

O backend também oferece os scripts `start` e `dev`; o frontend oferece `dev`, `build`, `start` e `lint`. Não existe framework de testes no repositório.

## Stack

- **Backend**: Express 4, `better-sqlite3` síncrono, JWT e Socket.IO. CommonJS.
- **Frontend**: Next.js 16.5.1, React 19, App Router, Tailwind v4, JSX sem TypeScript e alias `@/*` para `src/*`.
- **Contrato compartilhado**: `@pj-02/contracts` define códigos e listas de perfis utilizados pelos dois aplicativos; cada workspace importa a mesma dependência local.

## Banco de dados

- O banco local fica em `apps/backend/escola.db` e usa WAL. Não o versione nem o apague para recriar dados.
- O servidor inicia o esquema e os dados iniciais automaticamente. A criação de dados demonstrativos exige `SEED_DEMO_DATA=true` em ambiente local; esse modo é bloqueado em produção.
- Perfis: `admin`, `coordenacao`, `professor`, `aluno`, `responsavel`.
- Scripts de manutenção local: `apps/backend/seed-settings.js`, `check-seed.js` e `test-settings.js`.

## Autenticação e permissões

- `apps/frontend/src/contexts/AuthContext.jsx` guarda token e usuário em `localStorage`.
- O backend oferece `/api/auth/login`, `/register`, `/forgot-password`, `/reset-password` e `/me`. A recuperação de senha ainda está indisponível até ser integrado um fluxo seguro de email.
- `apps/backend/src/server.js` carrega `apps/backend/.env` automaticamente. Crie esse arquivo a partir de `.env.example` e defina `JWT_SECRET` com pelo menos 32 bytes; `.env` é local e não deve ser commitado.
- `apps/backend/src/middleware/permissions.js` contém os controles por perfil. A autorização no backend é a fonte de segurança; os controles do frontend servem apenas à interface.

## Frontend

- Rotas públicas: landing (`src/app/page.js`) e grupo `(auth)` para login, cadastro e recuperação de senha.
- O dashboard fica em `src/app/dashboard/`, organizado por funcionalidade.
- `src/components/glass/` contém componentes Glass customizados; não é o registry `@glass-ui` do shadcn.
- `src/lib/api.js` expõe `api.get/post/put/delete`.

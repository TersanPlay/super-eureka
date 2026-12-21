# Sistema de Gestão Escolar (PJ-02)

Aplicação web para apoiar a gestão acadêmica, pedagógica e administrativa de uma escola. O monorepo reúne uma interface Next.js, uma API Express com Socket.IO, um banco SQLite e contratos compartilhados entre frontend e backend.

## Funcionalidades

- Dashboard e relatórios escolares.
- Gestão de turmas, alunos, professores e disciplinas.
- Planejamento, avaliações, presença, notas, trabalhos e aulas online.
- Avisos, mensagens, configurações e permissões por perfil.
- Recuperação de senha por códigos offline (CRO), com documento PDF individual.

Os perfis disponíveis são `admin`, `coordenacao`, `professor`, `aluno` e `responsavel`.

## Capturas de tela

As telas estão agrupadas por fluxo. Selecione uma imagem para abri-la em tamanho original.

### Aplicação pública e acesso

<table>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><strong>Landing page</strong></p>
      <a href="docs/screenshots/landing.png"><img src="docs/screenshots/landing.png" width="100%" alt="Página inicial do EduGestão" /></a>
    </td>
    <td width="50%" valign="top">
      <p align="center"><strong>Login</strong></p>
      <a href="docs/screenshots/login.png"><img src="docs/screenshots/login.png" width="100%" alt="Tela de login" /></a>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><strong>Cadastro</strong></p>
      <a href="docs/screenshots/registration.png"><img src="docs/screenshots/registration.png" width="100%" alt="Tela de criação de conta" /></a>
    </td>
    <td width="50%" valign="top">
      <p align="center"><strong>Recuperação de senha com CRO</strong></p>
      <a href="docs/screenshots/password-recovery-cro.png"><img src="docs/screenshots/password-recovery-cro.png" width="100%" alt="Formulário de recuperação de senha por código offline" /></a>
    </td>
  </tr>
</table>

### Gestão da escola

<table>
  <tr>
    <td width="50%" valign="top">
      <p align="center"><strong>Dashboard</strong></p>
      <a href="docs/screenshots/dashboard.png"><img src="docs/screenshots/dashboard.png" width="100%" alt="Dashboard com indicadores escolares" /></a>
    </td>
    <td width="50%" valign="top">
      <p align="center"><strong>Meu Perfil</strong></p>
      <a href="docs/screenshots/profile.png"><img src="docs/screenshots/profile.png" width="100%" alt="Página Meu Perfil com dados da conta e segurança" /></a>
    </td>
  </tr>
</table>

### Design System

<p align="center"><strong>Tokens, componentes e padrões de interface</strong></p>
<p align="center"><a href="docs/screenshots/design-system.png"><img src="docs/screenshots/design-system.png" width="80%" alt="Página Design System com tokens de cor e padrões visuais" /></a></p>

## Estrutura do repositório

```text
apps/
  backend/       API Express, Socket.IO e SQLite
  frontend/      Interface Next.js com App Router
packages/
  contracts/     Contratos compartilhados entre os aplicativos
docs/            Documentação funcional e técnica
infra/           Arquivos de infraestrutura
scripts/         Scripts auxiliares do projeto
```

Cada aplicativo mantém suas dependências no próprio workspace. O `package.json` e o `package-lock.json` da raiz coordenam instalação, comandos e dependências compartilhadas.

### Aplicativos e pacotes

- `apps/backend`: API Express, Socket.IO, autenticação, regras de negócio e persistência SQLite. Os comandos locais ficam em `apps/backend/package.json` e podem ser executados pelo workspace npm.
- `apps/frontend`: interface Next.js com App Router. As rotas ficam em `src/app`, os componentes reutilizáveis em `src/components`, a autenticação em `src/contexts` e a integração HTTP em `src/lib`.
- `packages/contracts`: pacote `@pj-02/contracts`, com valores de domínio compartilhados pelos aplicativos, como perfis de usuário e opções de cadastro. Regras que acessam o SQLite pertencem ao backend. Componentes React e estado da interface pertencem ao frontend.
- `infra`: área para configurações de implantação, ambientes e serviços. A hospedagem e o pipeline ainda dependem da configuração do ambiente de destino.
- `scripts`: automações que atendem ao repositório inteiro. Os comandos locais dos aplicativos ficam nos respectivos `package.json` e possuem atalhos na raiz.

## Requisitos

- Node.js 20.9 ou superior.
- npm compatível com a versão instalada do Node.js.

## Iniciar em ambiente local

### 1. Instalar dependências

Execute os comandos na raiz do repositório:

```bash
npm install
```

### 2. Configurar o backend

Crie o arquivo local de ambiente a partir do exemplo.

PowerShell:

```powershell
Copy-Item apps/backend/.env.example apps/backend/.env
```

macOS, Linux ou Git Bash:

```bash
cp apps/backend/.env.example apps/backend/.env
```

Gere valores diferentes para `JWT_SECRET` e `RECOVERY_MASTER_KEY`. Execute o comando abaixo duas vezes e cole cada resultado na variável correspondente em `apps/backend/.env`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

O exemplo habilita a recuperação CRO. `RECOVERY_MASTER_KEY` deve conter 64 caracteres hexadecimais para que a geração e a validação dos códigos funcionem. Consulte [a documentação da recuperação offline](docs/cro-recuperacao-offline.md) para conhecer as regras e configurações.

Se o banco estiver vazio e você quiser carregar dados de demonstração, defina `SEED_DEMO_DATA=true` no arquivo `.env` antes da primeira inicialização. As contas de demonstração usam a senha compartilhada `123456`; use-as somente em uma base local isolada. Não habilite essa opção em produção. Se já existir uma base com usuários, mantenha a opção desativada.

O frontend já aponta para `http://localhost:3001/api` por padrão. Se alterar a porta ou o endereço da API, atualize `NEXT_PUBLIC_API_URL` em `apps/frontend/.env.local` e ajuste `CORS_ORIGINS` no `.env` do backend.

### 3. Iniciar a aplicação

```bash
npm run dev
```

Esse comando inicia a API e a interface em paralelo. Acesse:

- Interface: <http://localhost:3000>
- Base da API usada pela interface: `http://localhost:3001/api`
- Verificação da API: <http://localhost:3001/api/health>

Pressione `Ctrl+C` no terminal para encerrar os dois processos.

## Comandos disponíveis

Execute os atalhos na raiz do monorepo.

| Comando | Uso |
| --- | --- |
| `npm run dev` | Inicia API e interface para desenvolvimento. |
| `npm run dev:backend` | Inicia somente a API na porta 3001. |
| `npm run dev:frontend` | Inicia somente a interface na porta 3000. |
| `npm run lint` | Executa o ESLint do frontend. |
| `npm run build` | Gera o build de produção do frontend. |
| `npm run start` | Inicia API e frontend em modo de produção após o build. |

O backend também oferece `start` e `dev`; o frontend oferece `dev`, `build`, `start` e `lint`. O repositório ainda não configura uma suíte automatizada de testes.

## Banco de dados e arquivos locais

- O SQLite fica em `apps/backend/escola.db` e usa WAL.
- O servidor inicializa o esquema automaticamente.
- A base local e os arquivos de ambiente são dados locais. Não os apague para reinicializar o projeto e não os versione.
- O `.gitignore` já exclui arquivos `.env`, bancos `.db` e arquivos WAL.

## Build e execução de produção

Antes do build, configure as variáveis da API e do frontend para o ambiente de destino. Se a URL pública da API for diferente, defina `NEXT_PUBLIC_API_URL` em `apps/frontend/.env.local` antes de compilar. O Next.js incorpora essa variável ao build do frontend.

Use chaves próprias de produção, mantenha `SEED_DEMO_DATA=false` e configure `CORS_ORIGINS` para aceitar apenas a origem publicada da interface. Na raiz do repositório, gere o frontend e inicie os dois aplicativos:

```bash
npm run build
npm run start
```

A pasta `infra/` contém arquivos de infraestrutura; o processo de hospedagem depende da configuração do ambiente de destino.

## Como contribuir

Contribuições são bem-vindas. Para propor uma mudança:

1. Abra uma issue para relatar um problema ou discutir uma mudança maior.
2. Faça um fork do repositório e clone sua cópia.
3. Instale as dependências com `npm install` e configure o ambiente seguindo [Iniciar em ambiente local](#iniciar-em-ambiente-local).
4. Crie uma branch com um nome descritivo, como `feat/filtro-de-turmas`, `fix/validacao-de-notas` ou `docs/guia-de-instalacao`.
5. Faça a alteração, execute `npm run build` e rode o ESLint nos arquivos frontend modificados com `npm run lint --workspace apps/frontend -- <caminho-do-arquivo>`.
6. Abra um pull request para `main`, descrevendo o problema, a solução e as verificações feitas. Para mudanças visuais, inclua capturas de tela.

O projeto não tem uma suíte de testes automatizados configurada. Inclua no pull request os passos manuais usados para conferir a mudança. Não envie arquivos `.env`, bancos SQLite, senhas, chaves ou dados reais.

O lint global (`npm run lint`) atualmente relata 31 erros e um aviso em outras páginas do dashboard. Informe essa limitação se ela impedir a verificação da sua contribuição.

O repositório ainda não declara uma licença. Até que ela seja definida, não presuma que a publicação pública autoriza reutilizar ou redistribuir o código.

## Documentação

- [Códigos de Recuperação Offline (CRO)](docs/cro-recuperacao-offline.md): fluxo, regras, segurança e interface.
- [Plano de configuração da CRO](docs/plano-configuracao-cro.md): parâmetros centralizados e decisões de configuração.
- [Plano de gerenciamento de usuários](docs/plano-gerenciamento-usuarios.md): escopo e decisões da gestão de contas.
- [Proteção de credenciais de professores](docs/plano-protecao-credenciais-professores.md): regras para preservar e alterar credenciais.
- [Análise da landing page e do Glass UI](docs/analise-landing-glassui.md): avaliação da interface pública.
- [Resumo da tarefa 7](docs/TASK7-RESUMO.md): registro resumido da implementação relacionada à CRO.

Esta página é o único arquivo `README.md` do repositório. Consulte os documentos em `docs/` para detalhes funcionais e técnicos específicos.

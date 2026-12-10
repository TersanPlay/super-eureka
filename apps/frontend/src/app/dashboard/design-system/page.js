'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, BookOpen, Check, Clipboard, GraduationCap, Layers3, Palette, Users } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { EmptyState } from '@/components/ui/EmptyState';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { Input } from '@/components/ui/Input';
import { PageHeader } from '@/components/ui/PageHeader';
import { Select } from '@/components/ui/Select';
import { StatCard } from '@/components/ui/StatCard';
import { Tabs } from '@/components/ui/Tabs';

const palette = [
  { name: 'Paper', hex: '#fdfdfb', role: 'Fundo e superfícies amplas' },
  { name: 'Grafite', hex: '#18201f', role: 'Texto principal' },
  { name: 'Teal', hex: '#0f766e', role: 'Ações e foco' },
  { name: 'Âmbar', hex: '#b7791f', role: 'Atenção e destaque' },
  { name: 'Linha', hex: '#dbe5e1', role: 'Bordas e divisores' },
  { name: 'Muted', hex: '#66716e', role: 'Texto auxiliar' },
];

const classes = [
  { id: 1, name: '6º Ano A', year: '2026', period: 'Manhã', students: 32, status: 'Ativa' },
  { id: 2, name: '7º Ano B', year: '2026', period: 'Tarde', students: 29, status: 'Ativa' },
  { id: 3, name: '8º Ano A', year: '2025', period: 'Manhã', students: 34, status: 'Ativa' },
];

function Section({ id, number, title, description, children }) {
  return (
    <section id={id} className="scroll-mt-24 space-y-5 py-8">
      <div className="max-w-3xl">
        <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-primary">{number}</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-[#193b3a] sm:text-3xl">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground sm:text-base">{description}</p>
      </div>
      {children}
    </section>
  );
}

function CodeExample({ title, code }) {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="overflow-hidden rounded-xl border border-[#284440] bg-[#14201f]">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <span className="font-mono text-[11px] uppercase tracking-wide text-white/60">{title}</span>
        <button type="button" onClick={copyCode} className="inline-flex items-center gap-1.5 text-xs text-white/70 transition hover:text-white" aria-label={`Copiar exemplo: ${title}`}>
          {copied ? <Check className="h-3.5 w-3.5" /> : <Clipboard className="h-3.5 w-3.5" />}
          {copied ? 'Copiado' : 'Copiar'}
        </button>
      </div>
      <pre className="overflow-x-auto p-4 text-xs leading-6 text-[#d8f3ec]"><code>{code}</code></pre>
    </div>
  );
}

export default function DesignSystemPage() {
  const [search, setSearch] = useState('');
  const [year, setYear] = useState('');
  const [activeTab, setActiveTab] = useState('geral');
  const filteredClasses = classes.filter((item) => (
    (!search || item.name.toLowerCase().includes(search.toLowerCase())) &&
    (!year || item.year === year)
  ));

  const tableColumns = [
    { key: 'name', label: 'Turma' },
    { key: 'year', label: 'Ano' },
    { key: 'period', label: 'Período' },
    { key: 'students', label: 'Alunos' },
    { key: 'status', label: 'Status', render: (status) => <Badge variant="success">{status}</Badge> },
  ];

  const tabItems = [
    { key: 'geral', label: 'Geral', icon: Layers3 },
    { key: 'academico', label: 'Acadêmico', icon: GraduationCap },
    { key: 'equipe', label: 'Equipe', icon: Users },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        eyebrow="Padrões da interface"
        title="Design System"
        description="Cores, componentes e regras visuais usados no Sistema de Gestão Escolar."
        action={<Link href="/dashboard"><Button variant="outline" icon={ArrowUpRight}>Voltar ao dashboard</Button></Link>}
      />

      <div className="grid gap-5 xl:grid-cols-[1fr_280px]">
        <Card className="relative overflow-hidden gap-5 p-6 sm:p-8">
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full border border-[#0f766e]/10 bg-[#e8f2ee]/45" />
          <div className="relative max-w-3xl">
            <Badge variant="success" className="mb-4"><Palette className="mr-1.5 h-3 w-3" /> Linguagem visual compartilhada</Badge>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-[#193b3a] sm:text-4xl">Uma interface consistente para cada rotina escolar.</h2>
            <p className="mt-4 max-w-2xl leading-7 text-muted-foreground">Use os mesmos tokens, componentes e estados em todas as áreas. Os exemplos abaixo mostram os componentes ativos do projeto e a forma recomendada de compô-los.</p>
          </div>
          <div className="relative grid gap-3 sm:grid-cols-3">
            {[
              ['Tokens', 'Paleta, tipografia e superfícies'],
              ['Componentes', 'Controles reutilizáveis'],
              ['Padrões', 'Composição de telas e estados'],
            ].map(([title, description]) => (
              <div key={title} className="rounded-xl border border-[#dbe5e1] bg-white/75 p-4">
                <p className="text-sm font-semibold text-[#193b3a]">{title}</p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">{description}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="gap-4 p-5">
          <h2 className="text-sm font-semibold text-[#193b3a]">Navegação rápida</h2>
          <nav aria-label="Seções do Design System" className="grid gap-1">
            {[
              ['tokens', 'Tokens visuais'],
              ['tipografia', 'Tipografia'],
              ['componentes', 'Componentes'],
              ['padroes', 'Padrões de tela'],
            ].map(([id, label], index) => (
              <a key={id} href={`#${id}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-[#52615b] transition hover:bg-[#edf4f0] hover:text-primary">
                <span className="font-mono text-[11px] text-primary">0{index + 1}</span>{label}
              </a>
            ))}
          </nav>
          <div className="mt-auto rounded-xl bg-[#f2f6f3] p-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#193b3a]"><BookOpen className="h-4 w-4 text-primary" /> Como usar</div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">Prefira os componentes compartilhados antes de criar uma variação local.</p>
          </div>
        </Card>
      </div>

      <Section id="tokens" number="01 · Base visual" title="Tokens de cor e superfície" description="Uma paleta clara com teal para ações, âmbar para atenção e neutros de alto contraste.">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {palette.map((color) => (
            <Card key={color.name} className="flex-row items-center gap-4 p-4">
              <span className="h-14 w-14 shrink-0 rounded-xl border border-black/5 shadow-inner" style={{ backgroundColor: color.hex }} />
              <div className="min-w-0">
                <p className="font-semibold text-[#193b3a]">{color.name}</p>
                <code className="font-mono text-xs text-primary">{color.hex}</code>
                <p className="mt-1 text-xs text-muted-foreground">{color.role}</p>
              </div>
            </Card>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            ['Raio', '12–16 px', 'Cartões, controles e menus'],
            ['Borda', '1 px', 'Separar sem pesar visualmente'],
            ['Sombra', 'Suave', 'Profundidade em superfícies claras'],
          ].map(([label, value, note]) => (
            <Card key={label} className="gap-2 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
              <p className="text-xl font-semibold text-[#193b3a]">{value}</p>
              <p className="text-xs text-muted-foreground">{note}</p>
            </Card>
          ))}
        </div>
      </Section>

      <Section id="tipografia" number="02 · Tipografia" title="Hierarquia textual" description="Use títulos compactos e claros, texto auxiliar legível e rótulos pequenos para metadados.">
        <Card className="divide-y divide-[#e5ebe7] overflow-hidden p-0">
          {[
            ['Título de página', 'text-2xl / 30 px', 'Dashboard e páginas de módulo'],
            ['Título de seção', 'text-xl / 24 px', 'Grupos de conteúdo e painéis'],
            ['Texto de leitura', 'text-sm–base', 'Descrições, formulários e ajuda'],
            ['Rótulo', 'text-xs uppercase', 'Categorias, status e metadados'],
          ].map(([name, size, use]) => (
            <div key={name} className="grid gap-2 p-4 sm:grid-cols-[1fr_160px_1.2fr] sm:items-center">
              <p className={name === 'Título de página' ? 'text-2xl font-semibold tracking-tight text-[#193b3a]' : name === 'Título de seção' ? 'text-xl font-semibold text-[#193b3a]' : 'text-sm font-medium text-[#52615b]'}>{name}</p>
              <code className="font-mono text-xs text-primary">{size}</code>
              <p className="text-sm text-muted-foreground">{use}</p>
            </div>
          ))}
        </Card>
      </Section>

      <Section id="componentes" number="03 · Biblioteca" title="Componentes reutilizáveis" description="As variantes compartilham o mesmo sistema de foco, espaçamento e linguagem visual.">
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="gap-4 p-5">
            <div><h3 className="font-semibold text-[#193b3a]">Botões e estados</h3><p className="mt-1 text-sm text-muted-foreground">Ação primária, alternativa e feedback de status.</p></div>
            <div className="flex flex-wrap items-center gap-2">
              <Button>Salvar</Button><Button variant="outline">Cancelar</Button><Button variant="ghost">Ver detalhes</Button>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="success">Ativa</Badge><Badge variant="warning">Pendente</Badge><Badge variant="info">Em andamento</Badge><Badge variant="danger">Atenção</Badge>
            </div>
          </Card>

          <Card className="gap-4 p-5">
            <div><h3 className="font-semibold text-[#193b3a]">Campos de formulário</h3><p className="mt-1 text-sm text-muted-foreground">Rótulo e controle devem permanecer associados.</p></div>
            <Input label="Nome da turma" placeholder="Ex.: 6º Ano A" />
            <Select label="Período" value="manha" onChange={() => {}} options={[{ value: 'manha', label: 'Manhã' }, { value: 'tarde', label: 'Tarde' }]} />
          </Card>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-3">
            <StatCard label="Turmas ativas" value="12" icon={GraduationCap} tone="primary" helper="Indicador resumido" />
            <CodeExample title="StatCard" code={'<StatCard label="Turmas ativas" value={12} icon={GraduationCap} tone="primary" />'} />
          </div>
          <div className="space-y-3">
            <Card className="gap-3 p-5">
              <h3 className="font-semibold text-[#193b3a]">Navegação por abas</h3>
              <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
              <p className="text-sm text-muted-foreground">Conteúdo da aba: {tabItems.find((tab) => tab.key === activeTab)?.label}</p>
            </Card>
            <CodeExample title="Tabs" code={'<Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />'} />
          </div>
        </div>
      </Section>

      <Section id="padroes" number="04 · Composição" title="Padrões de tela" description="Cabeçalho, filtros, tabela e estados compõem a base de listagens administrativas.">
        <div className="space-y-5">
          <FilterPanel
            title="Filtrar turmas"
            description="Os filtros exibem o resultado atual e oferecem uma ação para limpar os campos."
            count={`${filteredClasses.length} ${filteredClasses.length === 1 ? 'resultado' : 'resultados'}`}
            onClear={() => { setSearch(''); setYear(''); }}
            contentClassName="md:grid-cols-2"
          >
            <Input label="Buscar turma" icon={Users} placeholder="Nome da turma..." value={search} onChange={(event) => setSearch(event.target.value)} />
            <Select label="Ano letivo" value={year} onChange={(event) => setYear(event.target.value)} options={[{ value: '', label: 'Todos os anos' }, { value: '2026', label: '2026' }, { value: '2025', label: '2025' }]} />
          </FilterPanel>
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between gap-4 p-5">
              <div><h3 className="font-semibold text-[#193b3a]">Tabela de exemplo</h3><p className="mt-1 text-sm text-muted-foreground">A tabela mantém os cabeçalhos legíveis em telas menores.</p></div>
              <Badge variant="neutral">{filteredClasses.length} itens</Badge>
            </div>
            <DataTable columns={tableColumns} data={filteredClasses} emptyMessage="Nenhuma turma encontrada com esses filtros." />
          </Card>
          <CodeExample title="PageHeader + FilterPanel" code={'<PageHeader eyebrow="Acadêmico" title="Turmas" action={<Button>Nova turma</Button>} />\n<FilterPanel title="Filtrar turmas" count={count} onClear={clearFilters}>\n  <Input label="Buscar turma" />\n  <Select label="Ano letivo" />\n</FilterPanel>'} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card className="gap-2 p-5"><h3 className="font-semibold text-[#193b3a]">Sem resultados</h3><EmptyState icon={BookOpen} title="Nenhuma turma encontrada" description="Ajuste os filtros e tente novamente." /></Card>
          <Card className="gap-2 p-5"><h3 className="font-semibold text-[#193b3a]">Rota para voltar</h3><p className="text-sm leading-6 text-muted-foreground">Mantenha a ação principal no cabeçalho, próxima do título, e preserve a ordem dos campos ao adaptar a tela para dispositivos menores.</p><Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-medium text-primary hover:underline">Ver dashboard <ArrowUpRight className="h-4 w-4" /></Link></Card>
        </div>
      </Section>

      <footer className="border-t border-[#dbe5e1] py-6 text-xs text-muted-foreground">
        SGE · Documentação interna de interface
      </footer>
    </div>
  );
}

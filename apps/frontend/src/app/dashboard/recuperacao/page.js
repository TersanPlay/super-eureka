import Link from 'next/link';
import { ArrowRight, CalendarClock, FileDown, KeyRound, ShieldCheck } from 'lucide-react';
import { PageHeader } from '@/components/ui/PageHeader';
import { RecoveryCodesPanel } from '@/components/RecoveryCodesPanel';

const steps = [
  { icon: FileDown, title: 'Prepare seu documento', description: 'Baixe o PDF protegido e guarde o arquivo e a senha em locais separados.' },
  { icon: CalendarClock, title: 'Consulte o código do dia', description: 'Cada código vale apenas na data indicada no PDF, pelo horário de Belém.' },
  { icon: KeyRound, title: 'Redefina sua senha', description: 'Na tela de recuperação, informe seu nome, email cadastrado e o código de hoje.' },
];

export default function RecoveryPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-7">
      <PageHeader
        eyebrow="Segurança da conta"
        title="Códigos de Recuperação Offline"
        description="Prepare e administre seu documento pessoal para recuperar o acesso à conta sem depender de email ou serviços externos."
        action={(
          <Link href="/esqueci-senha" className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:brightness-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2">
            Abrir recuperação de senha <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      />

      <RecoveryCodesPanel />

      <section aria-labelledby="recovery-steps-heading" className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Como funciona</p>
          <h2 id="recovery-steps-heading" className="mt-1 text-xl font-semibold text-[#193b3a]">Três passos para recuperar sua conta</h2>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {steps.map(({ icon: Icon, title, description }, index) => (
            <article key={title} className="rounded-2xl border border-[#dce8e3] bg-white p-5 shadow-sm">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-4 text-xs font-semibold uppercase tracking-wide text-[#6b7773]">Passo {index + 1}</p>
              <h3 className="mt-1 font-semibold text-[#193b3a]">{title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#66716e]">{description}</p>
            </article>
          ))}
        </div>
      </section>

      <aside className="flex gap-3 rounded-2xl border border-[#c9dfd8] bg-[#f2faf7] p-4 text-sm leading-6 text-[#365a52]" aria-label="Orientação de segurança">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <p><strong>Guarde o PDF como uma credencial.</strong> Cada código é de uso único e vale por um dia. O CRO ajuda na recuperação da senha e não é um segundo fator de autenticação.</p>
      </aside>
    </div>
  );
}

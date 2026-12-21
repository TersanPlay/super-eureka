'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Drawer } from '@/components/ui/Drawer';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { FilterPanel } from '@/components/ui/FilterPanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { useAuth } from '@/contexts/AuthContext';
import { BookOpen, CalendarDays, ChevronLeft, ChevronRight, FileUp, GraduationCap, KeyRound, PanelRightClose, Pencil, Plus, RefreshCw, Search, ShieldCheck, Trash2, UserRound, Users } from 'lucide-react';

const TABS = [
  { id: 'personal', label: 'Dados pessoais', icon: UserRound },
  { id: 'professional', label: 'Dados profissionais', icon: GraduationCap },
  { id: 'links', label: 'Vínculos acadêmicos', icon: BookOpen },
  { id: 'access', label: 'Acesso ao sistema', icon: ShieldCheck },
];
const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
const EMPTY_LINK = () => ({ subject_id: '', class_id: '', academic_year: String(new Date().getFullYear()), workload: '', shift: '', status: 'active', schedule: [] });

function blankForm() {
  return {
    name: '', email: '', cpf: '', birth_date: '', phone: '', address: '', employee_number: '', admission_date: '',
    employment_type: '', weekly_workload: '', education: '', degree: '', employment_status: 'active', specializations: [],
    availability: [], links: [], account_enabled: true, auto_generate_password: true, password: '', confirm_password: '',
  };
}

function generateTemporaryPassword() {
  const bytes = window.crypto.getRandomValues(new Uint8Array(18));
  return btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(''))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

function cpfMask(value) {
  return value.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
}

function shiftValue(value) {
  const normalized = String(value || '').toLowerCase();
  if (normalized.includes('manhã') || normalized.includes('manha') || normalized === 'morning') return 'morning';
  if (normalized.includes('tarde') || normalized === 'afternoon') return 'afternoon';
  if (normalized.includes('noite') || normalized === 'evening') return 'evening';
  return '';
}

function FieldError({ children }) {
  return children ? <p className="mt-1 text-sm text-red-700" role="alert">{children}</p> : null;
}

export default function ProfessoresPage() {
  const { user: currentUser } = useAuth();
  const canManageTeacherAccess = currentUser?.role === 'admin';
  const [teachers, setTeachers] = useState([]);
  const [options, setOptions] = useState({ classes: [], subjects: [], specializations: [] });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [specFilter, setSpecFilter] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mode, setMode] = useState('view');
  const [tab, setTab] = useState('personal');
  const [teacher, setTeacher] = useState(null);
  const [form, setForm] = useState(blankForm);
  const [fieldErrors, setFieldErrors] = useState({});
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [specializationInput, setSpecializationInput] = useState('');
  const [subjectSearch, setSubjectSearch] = useState('');
  const [classSearch, setClassSearch] = useState('');
  const [pendingPhoto, setPendingPhoto] = useState(null);
  const [pendingDocuments, setPendingDocuments] = useState([]);
  const [temporaryPassword, setTemporaryPassword] = useState('');
  const [generatedPassword, setGeneratedPassword] = useState('');
  const [accessDraftEmail, setAccessDraftEmail] = useState('');
  const [accessDraftEnabled, setAccessDraftEnabled] = useState(false);
  const [accessResetPassword, setAccessResetPassword] = useState(false);
  const [accessEditorOpen, setAccessEditorOpen] = useState(false);
  const [confirmAccessOpen, setConfirmAccessOpen] = useState(false);
  const [accessSaving, setAccessSaving] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [notice, setNotice] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [teacherList, metadata] = await Promise.all([api.get('/teachers'), api.get('/teachers/options')]);
      setTeachers(Array.isArray(teacherList) ? teacherList : []);
      setOptions(metadata || { classes: [], subjects: [], specializations: [] });
    } catch (error) {
      setNotice(error.message || 'Não foi possível carregar os professores.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const [teacherList, metadata] = await Promise.all([api.get('/teachers'), api.get('/teachers/options')]);
        if (!active) return;
        setTeachers(Array.isArray(teacherList) ? teacherList : []);
        setOptions(metadata || { classes: [], subjects: [], specializations: [] });
      } catch (error) {
        if (active) setNotice(error.message || 'Não foi possível carregar os professores.');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => { active = false; };
  }, []);

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const openCreate = useCallback(() => {
    setTeacher(null);
    setForm({ ...blankForm(), account_enabled: canManageTeacherAccess });
    setTab('personal');
    setMode('edit');
    setPendingPhoto(null);
    setPendingDocuments([]);
    setTemporaryPassword('');
    setGeneratedPassword('');
    setAccessDraftEmail('');
    setAccessDraftEnabled(false);
    setAccessResetPassword(false);
    setAccessEditorOpen(false);
    setConfirmAccessOpen(false);
    setAccessError('');
    setFieldErrors({});
    setNotice('');
    setDrawerOpen(true);
  }, [canManageTeacherAccess]);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('novo') !== '1') return;
    url.searchParams.delete('novo');
    window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`);
    const timer = window.setTimeout(openCreate, 0);
    return () => window.clearTimeout(timer);
  }, [openCreate]);

  const openProfile = async (row, edit = false) => {
    setDrawerOpen(true);
    setMode(edit ? 'edit' : 'view');
    setTab('personal');
    setLoadingDetail(true);
    setTeacher(row);
    setFieldErrors({});
    setNotice('');
    try {
      const data = await api.get(`/teachers/${row.id}`);
      setTeacher(data);
      setForm({ ...blankForm(), ...data, links: (data.links || []).map((link) => ({ ...link, shift: shiftValue(link.shift) || shiftValue(link.class_period) || '' })), account_enabled: Boolean(data.user_id && data.account_active), auto_generate_password: true, password: '', confirm_password: '' });
      setPendingPhoto(null);
      setPendingDocuments([]);
      setTemporaryPassword('');
      setGeneratedPassword('');
      setAccessDraftEmail(data.email || '');
      setAccessDraftEnabled(Boolean(data.user_id && data.account_active));
      setAccessResetPassword(false);
      setAccessEditorOpen(false);
      setConfirmAccessOpen(false);
      setAccessError('');
    } catch (error) {
      setMode('view');
      setNotice(error.message || 'Não foi possível carregar o cadastro.');
    } finally {
      setLoadingDetail(false);
    }
  };

  const addSpecialization = (value = specializationInput) => {
    const specialization = value.trim();
    if (!specialization) return;
    setForm((current) => ({ ...current, specializations: [...new Set([...current.specializations, specialization])] }));
    setSpecializationInput('');
  };

  const save = async () => {
    const requiredErrors = {};
    if (!form.name.trim() || form.name.trim().length < 2) requiredErrors.name = 'Informe o nome completo.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) requiredErrors.email = 'Informe um email válido.';
    if (Object.keys(requiredErrors).length) {
      setFieldErrors(requiredErrors);
      setTab('personal');
      setNotice('O cadastro não foi salvo. Informe nome e email válidos na aba Dados pessoais.');
      return;
    }
    setSaving(true);
    setFieldErrors({});
    setNotice('');
    try {
      const payload = {
        ...form,
        cpf: form.cpf.replace(/\D/g, ''),
      };
      if (teacher) {
        delete payload.account_enabled;
        delete payload.auto_generate_password;
        delete payload.password;
        delete payload.confirm_password;
        delete payload.generated_password;
        delete payload.reset_password;
        payload.user_id = teacher.user_id || null;
      } else {
        payload.generated_password = form.auto_generate_password ? generatedPassword : undefined;
        if (!canManageTeacherAccess) {
          payload.account_enabled = false;
          payload.auto_generate_password = false;
          delete payload.password;
          delete payload.confirm_password;
          delete payload.generated_password;
        }
      }
      const response = teacher ? await api.put(`/teachers/${teacher.id}`, payload) : await api.post('/teachers', payload);
      const saved = response.teacher;
      setTeacher(saved);
      setTemporaryPassword(response.temporaryPassword || '');
      setGeneratedPassword('');
      setMode('view');
      setNotice(response.linkedExistingAccount
        ? 'Professor salvo e vinculado à conta existente. A senha atual foi preservada.'
        : 'Cadastro salvo com sucesso.');
      try {
        if (pendingPhoto) await api.upload(`/teachers/${saved.id}/photo`, pendingPhoto);
        for (const file of pendingDocuments) await api.upload(`/teachers/${saved.id}/documents`, file);
        const refreshedTeacher = await api.get(`/teachers/${saved.id}`);
        setTeacher(refreshedTeacher);
        setForm({ ...blankForm(), ...refreshedTeacher, links: (refreshedTeacher.links || []).map((link) => ({ ...link, shift: shiftValue(link.shift) || shiftValue(link.class_period) || '' })), account_enabled: Boolean(refreshedTeacher.user_id && refreshedTeacher.account_active), auto_generate_password: true, password: '', confirm_password: '' });
        setPendingPhoto(null);
        setPendingDocuments([]);
      } catch (error) {
        setNotice(`Cadastro salvo, mas não foi possível enviar os anexos: ${error.message}`);
      }
      await refresh();
    } catch (error) {
      if (error.fieldErrors) {
        setFieldErrors(error.fieldErrors);
        const firstInvalidField = Object.keys(error.fieldErrors)[0];
        const fieldTab = {
          name: 'personal', email: 'personal', cpf: 'personal', birth_date: 'personal', phone: 'personal', address: 'personal',
          employee_number: 'professional', admission_date: 'professional', employment_type: 'professional', weekly_workload: 'professional',
          education: 'professional', degree: 'professional', availability: 'professional', links: 'links', password: 'access',
        }[firstInvalidField];
        if (fieldTab) setTab(fieldTab);
        setNotice('O cadastro não foi salvo. Corrija o campo destacado e tente novamente.');
      } else setNotice(error.message || 'Não foi possível salvar o cadastro.');
    } finally {
      setSaving(false);
    }
  };

  const saveAccessChanges = async () => {
    if (!teacher) return;
    setAccessSaving(true);
    setAccessError('');
    setNotice('');
    try {
      const response = await api.patch(`/teachers/${teacher.id}/access`, {
        email: accessDraftEmail.trim(),
        account_enabled: accessDraftEnabled,
        reset_password: Boolean(teacher.user_id && accessDraftEnabled && accessResetPassword),
        generated_password: generatedPassword || undefined,
        confirmed: true,
      });
      setTeacher(response.teacher);
      setForm((current) => ({ ...current, email: response.teacher.email, account_enabled: Boolean(response.teacher.user_id && response.teacher.account_active) }));
      setAccessDraftEmail(response.teacher.email || '');
      setAccessDraftEnabled(Boolean(response.teacher.user_id && response.teacher.account_active));
      setAccessResetPassword(false);
      setGeneratedPassword('');
      setTemporaryPassword(response.temporaryPassword || '');
      setAccessEditorOpen(false);
      setConfirmAccessOpen(false);
      setNotice('Acesso do professor atualizado com sucesso.');
      await refresh();
    } catch (error) {
      setAccessError(error.message || 'Não foi possível atualizar o acesso do professor.');
      setConfirmAccessOpen(false);
    } finally {
      setAccessSaving(false);
    }
  };

  const downloadDocument = async (document) => {
    try {
      const blob = await api.download(`/teachers/${teacher.id}/documents/${document.id}`);
      const url = URL.createObjectURL(blob);
      const anchor = window.document.createElement('a');
      anchor.href = url;
      anchor.download = document.filename;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (error) { setNotice(error.message || 'Não foi possível baixar o arquivo.'); }
  };

  const filtered = teachers.filter((item) => (!search || (item.name || '').toLowerCase().includes(search.toLowerCase()))
    && (!specFilter || (item.specialization || '').toLowerCase().includes(specFilter.toLowerCase())));
  const columns = [
    { key: 'name', label: 'Nome' },
    { key: 'email', label: 'Email' },
    { key: 'specialization', label: 'Especialização' },
    { key: 'employment_status', label: 'Situação', render: (value) => <Badge variant={value === 'active' ? 'success' : 'neutral'}>{({ active: 'Ativo', inactive: 'Inativo', away: 'Afastado', leave: 'Em licença' })[value] || value || '-'}</Badge> },
    { key: 'active', label: 'Acesso', render: (value, row) => <Badge variant={row.user_id && (value === 1 || value === true) ? 'info' : 'neutral'}>{row.user_id && (value === 1 || value === true) ? 'Liberado' : 'Sem acesso'}</Badge> },
  ];

  const currentTabIndex = TABS.findIndex((item) => item.id === tab);
  const nextTab = () => setTab(TABS[Math.min(currentTabIndex + 1, TABS.length - 1)].id);
  const previousTab = () => setTab(TABS[Math.max(currentTabIndex - 1, 0)].id);
  const optionList = (items, idKey, labelKey) => (items || []).map((item) => ({ value: String(item[idKey]), label: item[labelKey] }));

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <PageHeader eyebrow="Acadêmico" title="Professores" description="Gerencie os dados profissionais, vínculos acadêmicos e acessos dos docentes." action={<Button onClick={openCreate} icon={Plus}>Novo professor</Button>} />
      <FilterPanel title="Filtrar professores" count={`${filtered.length} ${filtered.length === 1 ? 'professor' : 'professores'}`} onClear={() => { setSearch(''); setSpecFilter(''); }}>
        <Input label="Buscar por nome" icon={Search} placeholder="Nome do professor..." value={search} onChange={(event) => setSearch(event.target.value)} />
        <Input label="Especialização" icon={GraduationCap} placeholder="Filtrar por especialização..." value={specFilter} onChange={(event) => setSpecFilter(event.target.value)} />
      </FilterPanel>
      {notice && !drawerOpen && <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">{notice}</p>}
      <Card className="px-5 py-5"><DataTable columns={columns} data={filtered} loading={loading} onRowClick={openProfile} selectedRowId={drawerOpen ? teacher?.id : null} rowInteractionClassName="hover:bg-primary/5 active:bg-primary/10 focus-visible:bg-primary/5" /></Card>

      <Drawer
        isOpen={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={teacher ? (mode === 'edit' ? `Editar ${teacher.name}` : `Perfil de ${teacher.name}`) : 'Novo professor'}
        desktopWidth="seventy"
        headerActions={mode === 'view' && teacher ? <>
          <Button type="button" variant="outline" size="sm" icon={PanelRightClose} className="font-semibold text-foreground" aria-label="Fechar painel do professor" title="Fechar painel do professor" onClick={() => setDrawerOpen(false)}>
            <span className="hidden sm:inline">Fechar</span>
          </Button>
          <Button type="button" size="sm" icon={Pencil} className="font-semibold" aria-label="Editar cadastro do professor" title="Editar cadastro do professor" onClick={() => { setMode('edit'); setTab('personal'); setTemporaryPassword(''); }}>
            <span className="hidden sm:inline">Editar cadastro</span>
          </Button>
        </> : null}
        footer={mode === 'edit' ? <div className="flex items-center justify-between gap-3"><Button variant="outline" className="h-11 px-4 font-semibold text-foreground" onClick={() => currentTabIndex ? previousTab() : setDrawerOpen(false)}>{currentTabIndex ? <><ChevronLeft className="mr-1 size-4" />Voltar</> : 'Cancelar'}</Button>{currentTabIndex < TABS.length - 1 ? <Button className="h-11 px-5 font-semibold" onClick={nextTab}>Continuar<ChevronRight className="ml-1 size-4" /></Button> : <Button className="h-11 px-5 font-semibold" loading={saving} onClick={save}>Salvar cadastro</Button>}</div> : null}
      >
        {loadingDetail ? <div className="py-16 text-center text-sm text-muted-foreground">Carregando dados do professor…</div> : (
          <div className="space-y-5">
            {notice && <p role={fieldErrors && Object.keys(fieldErrors).length ? 'alert' : 'status'} className={`rounded-xl border p-3 text-sm leading-6 ${fieldErrors && Object.keys(fieldErrors).length ? 'border-red-300 bg-red-50 text-red-900' : 'border-primary/20 bg-primary/5 text-foreground'}`}>{notice}</p>}
            {temporaryPassword && <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950"><p className="font-semibold">Senha temporária — copie agora</p><p className="mt-1 font-mono text-base">{temporaryPassword}</p><p className="mt-1">Será solicitada a troca de senha no primeiro acesso.</p></div>}
            {mode === 'edit' ? <>
              <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Etapas do cadastro">
                {TABS.map(({ id, label, icon: Icon }, index) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`flex min-h-12 items-center justify-center gap-2 rounded-lg border px-2 text-center text-xs font-semibold sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${tab === id ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-card text-foreground hover:bg-muted'}`}><Icon className="hidden size-4 shrink-0 sm:block" />{index + 1}. {label}</button>)}
              </div>

              {tab === 'personal' && <section className="space-y-4" aria-label="Dados pessoais">
                <div className="rounded-xl border border-dashed border-border p-4">
                  <label className="block text-sm font-medium">Foto do professor <span className="font-normal text-muted-foreground">(opcional)</span></label>
                  <Input type="file" accept="image/jpeg,image/png,image/webp" className="mt-2" onChange={(event) => setPendingPhoto(event.target.files?.[0] || null)} />
                  {pendingPhoto && <p className="mt-2 text-xs text-muted-foreground">Selecionada: {pendingPhoto.name}</p>}
                </div>
                <div><Input label="Nome completo" required maxLength={120} value={form.name} error={fieldErrors.name} onChange={(event) => updateForm('name', event.target.value)} /></div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Input label="CPF" inputMode="numeric" maxLength={14} value={cpfMask(form.cpf || '')} error={fieldErrors.cpf} placeholder="000.000.000-00" onChange={(event) => updateForm('cpf', cpfMask(event.target.value))} /></div>
                  <Input label="Data de nascimento" type="date" value={form.birth_date || ''} onChange={(event) => updateForm('birth_date', event.target.value)} />
                </div>
                <div><Input label="E-mail" type="email" required maxLength={254} autoComplete="email" value={form.email} readOnly={Boolean(teacher?.user_id)} emailExcludeUserId={teacher?.user_id} emailExcludeTeacherId={teacher?.id} emailAllowProfessorLink={canManageTeacherAccess && form.account_enabled && !teacher} error={fieldErrors.email} onChange={(event) => updateForm('email', event.target.value)} />{teacher?.user_id && <p className="mt-1 text-xs leading-5 text-muted-foreground">Este email também é usado para entrar. Altere-o pela aba Acesso ao sistema.</p>}</div>
                <Input label="Telefone / WhatsApp" type="tel" autoComplete="tel" value={form.phone || ''} placeholder="(00) 00000-0000" onChange={(event) => updateForm('phone', event.target.value)} />
                <Input label="Endereço" autoComplete="street-address" value={form.address || ''} onChange={(event) => updateForm('address', event.target.value)} />
              </section>}

              {tab === 'professional' && <section className="space-y-4" aria-label="Dados profissionais">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div><Input label="Matrícula funcional" value={form.employee_number || ''} error={fieldErrors.employee_number} onChange={(event) => updateForm('employee_number', event.target.value)} /></div>
                  <Input label="Data de admissão" type="date" value={form.admission_date || ''} onChange={(event) => updateForm('admission_date', event.target.value)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Select label="Tipo de vínculo" value={form.employment_type || ''} onChange={(event) => updateForm('employment_type', event.target.value)} options={[{ value: 'efetivo', label: 'Efetivo' }, { value: 'temporario', label: 'Temporário' }, { value: 'substituto', label: 'Substituto' }, { value: 'horista', label: 'Horista' }]} />
                  <div><Input label="Carga horária semanal" type="number" min="1" max="60" value={form.weekly_workload || ''} error={fieldErrors.weekly_workload} onChange={(event) => updateForm('weekly_workload', event.target.value)} /></div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Formação acadêmica" value={form.education || ''} onChange={(event) => updateForm('education', event.target.value)} />
                  <Input label="Titulação" value={form.degree || ''} onChange={(event) => updateForm('degree', event.target.value)} />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium">Especializações</label>
                  <div className="flex gap-2"><Input value={specializationInput} placeholder="Digite e adicione" onChange={(event) => setSpecializationInput(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSpecialization(); } }} /><Button type="button" variant="outline" className="font-semibold text-foreground" icon={Plus} onClick={() => addSpecialization()}>Adicionar</Button></div>
                  <div className="mt-2 flex flex-wrap gap-2">{(form.specializations || []).map((item) => <button key={item} type="button" onClick={() => updateForm('specializations', form.specializations.filter((value) => value !== item))} className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-sm text-primary">{item} ×</button>)}</div>
                  {options.specializations?.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{options.specializations.filter((item) => !form.specializations?.includes(item)).map((item) => <button type="button" key={item} onClick={() => addSpecialization(item)} className="rounded-full border border-border px-3 py-1 text-xs font-medium text-foreground hover:border-primary hover:text-primary">+ {item}</button>)}</div>}
                </div>
                <Select label="Situação funcional" value={form.employment_status || 'active'} onChange={(event) => updateForm('employment_status', event.target.value)} options={[{ value: 'active', label: 'Ativo' }, { value: 'inactive', label: 'Inativo' }, { value: 'away', label: 'Afastado' }, { value: 'leave', label: 'Em licença' }]} />
                <div className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between gap-3"><div><h3 className="font-medium">Disponibilidade semanal</h3><p className="mt-1 text-sm text-muted-foreground">Informe dias, turnos e, se necessário, a janela de horário.</p></div><Button type="button" variant="outline" className="font-semibold text-foreground" icon={Plus} onClick={() => updateForm('availability', [...(form.availability || []), { day_of_week: 1, shift: 'morning', start_time: '', end_time: '' }])}>Adicionar horário</Button></div>
                  <FieldError>{fieldErrors.availability}</FieldError>
                  <div className="mt-4 space-y-3">{(form.availability || []).map((slot, index) => <div key={`${index}-availability`} className="grid gap-2 rounded-lg bg-muted/40 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
                    <Select aria-label="Dia da semana" value={String(slot.day_of_week)} onChange={(event) => updateForm('availability', form.availability.map((item, i) => i === index ? { ...item, day_of_week: Number(event.target.value) } : item))} options={WEEKDAYS.map((day, value) => ({ value: String(value), label: day }))} />
                    <Select aria-label="Turno disponível" value={slot.shift} onChange={(event) => updateForm('availability', form.availability.map((item, i) => i === index ? { ...item, shift: event.target.value } : item))} options={[{ value: 'morning', label: 'Manhã' }, { value: 'afternoon', label: 'Tarde' }, { value: 'evening', label: 'Noite' }, { value: 'custom', label: 'Personalizado' }]} />
                    <Input aria-label="Início da disponibilidade" type="time" value={slot.start_time || ''} onChange={(event) => updateForm('availability', form.availability.map((item, i) => i === index ? { ...item, start_time: event.target.value } : item))} />
                    <Input aria-label="Fim da disponibilidade" type="time" value={slot.end_time || ''} onChange={(event) => updateForm('availability', form.availability.map((item, i) => i === index ? { ...item, end_time: event.target.value } : item))} />
                    <button type="button" aria-label="Remover disponibilidade" onClick={() => updateForm('availability', form.availability.filter((_, i) => i !== index))} className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button>
                  </div>)}</div>
                </div>
                <div className="rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between gap-3"><div><h3 className="font-medium">Diplomas e certificados</h3><p className="mt-1 text-sm text-muted-foreground">Arquivos PDF, JPG ou PNG de até 8 MB.</p></div><label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted focus-within:outline-none focus-within:ring-2 focus-within:ring-ring"><FileUp className="size-4" />Anexar<input className="sr-only" type="file" multiple accept="application/pdf,image/jpeg,image/png" onChange={(event) => setPendingDocuments((current) => [...current, ...Array.from(event.target.files || [])])} /></label></div>
                  <ul className="mt-3 space-y-2">{(teacher?.documents || []).map((file) => <li key={file.id} className="flex items-center justify-between gap-3 text-sm"><span className="truncate">{file.filename}</span><button type="button" onClick={() => downloadDocument(file)} className="shrink-0 text-primary hover:underline">Baixar</button></li>)}{pendingDocuments.map((file, index) => <li key={`${file.name}-${index}`} className="flex items-center justify-between gap-3 text-sm text-muted-foreground"><span className="truncate">{file.name}</span><button type="button" aria-label={`Remover ${file.name}`} onClick={() => setPendingDocuments((current) => current.filter((_, i) => i !== index))} className="text-red-700"><Trash2 className="size-4" /></button></li>)}</ul>
                </div>
              </section>}

              {tab === 'links' && <section className="space-y-4" aria-label="Vínculos acadêmicos">
                  <div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">Disciplinas e turmas</h3><p className="mt-1 text-sm leading-6 text-muted-foreground">O professor pode ter mais de um vínculo. Horários sobrepostos são bloqueados.</p></div><Button type="button" variant="outline" className="font-semibold text-foreground" icon={Plus} onClick={() => updateForm('links', [...(form.links || []), EMPTY_LINK()])}>Adicionar vínculo</Button></div>
                <FieldError>{fieldErrors.links}</FieldError>
                {(form.links || []).length > 0 && <div className="grid gap-3 sm:grid-cols-2"><Input label="Buscar disciplina" icon={Search} value={subjectSearch} onChange={(event) => setSubjectSearch(event.target.value)} placeholder="Digite o nome da disciplina" /><Input label="Buscar turma" icon={Search} value={classSearch} onChange={(event) => setClassSearch(event.target.value)} placeholder="Digite o nome da turma" /></div>}
                {(form.links || []).length === 0 && <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">Nenhum vínculo adicionado. O professor poderá ser cadastrado sem turma ou disciplina.</div>}
                {(form.links || []).map((link, index) => <article key={`link-${index}`} className="space-y-4 rounded-xl border border-border p-4">
                  <div className="flex items-center justify-between"><h4 className="font-medium">Vínculo {index + 1}</h4><button type="button" onClick={() => updateForm('links', form.links.filter((_, i) => i !== index))} className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-700" aria-label={`Remover vínculo ${index + 1}`}><Trash2 className="size-4" /></button></div>
                  <div className="grid gap-4 sm:grid-cols-2"><Select label="Disciplina" value={String(link.subject_id || '')} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, subject_id: event.target.value } : item))} options={optionList((options.subjects || []).filter((item) => !subjectSearch || String(item.name || '').toLowerCase().includes(subjectSearch.toLowerCase())), 'id', 'name')} placeholder="Selecione a disciplina" /><Select label="Turma" value={String(link.class_id || '')} onChange={(event) => { const found = options.classes.find((item) => String(item.id) === event.target.value); updateForm('links', form.links.map((item, i) => i === index ? { ...item, class_id: event.target.value, shift: item.shift || shiftValue(found?.period) } : item)); }} options={optionList((options.classes || []).filter((item) => !classSearch || String(item.name || '').toLowerCase().includes(classSearch.toLowerCase())), 'id', 'name')} placeholder="Selecione a turma" /></div>
                  <div className="grid gap-4 sm:grid-cols-4"><Input label="Ano letivo" type="number" min="2000" max="2100" value={link.academic_year} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, academic_year: event.target.value } : item))} /><Input label="Carga horária" type="number" min="1" value={link.workload || ''} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, workload: event.target.value } : item))} /><Select label="Turno" value={link.shift || ''} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, shift: event.target.value } : item))} options={[{ value: 'morning', label: 'Manhã' }, { value: 'afternoon', label: 'Tarde' }, { value: 'evening', label: 'Noite' }]} /><Select label="Situação do vínculo" value={link.status} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, status: event.target.value } : item))} options={[{ value: 'active', label: 'Ativo' }, { value: 'inactive', label: 'Inativo' }]} /></div>
                  <div className="rounded-lg bg-muted/40 p-3"><div className="flex items-center justify-between"><p className="text-sm font-medium">Horários da turma</p><Button type="button" variant="outline" className="font-semibold text-foreground" onClick={() => updateForm('links', form.links.map((item, i) => i === index ? { ...item, schedule: [...(item.schedule || []), { day_of_week: 1, start_time: '08:00', end_time: '09:00' }] } : item))}>Adicionar horário</Button></div>
                    <div className="mt-2 space-y-2">{(link.schedule || []).map((slot, slotIndex) => <div key={`${index}-${slotIndex}`} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_auto]"><Select aria-label="Dia do horário" value={String(slot.day_of_week)} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, schedule: item.schedule.map((entry, j) => j === slotIndex ? { ...entry, day_of_week: Number(event.target.value) } : entry) } : item))} options={WEEKDAYS.map((day, value) => ({ value: String(value), label: day }))} /><Input aria-label="Hora inicial" type="time" value={slot.start_time} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, schedule: item.schedule.map((entry, j) => j === slotIndex ? { ...entry, start_time: event.target.value } : entry) } : item))} /><Input aria-label="Hora final" type="time" value={slot.end_time} onChange={(event) => updateForm('links', form.links.map((item, i) => i === index ? { ...item, schedule: item.schedule.map((entry, j) => j === slotIndex ? { ...entry, end_time: event.target.value } : entry) } : item))} /><button type="button" aria-label="Remover horário" onClick={() => updateForm('links', form.links.map((item, i) => i === index ? { ...item, schedule: item.schedule.filter((_, j) => j !== slotIndex) } : item))} className="rounded-lg p-2 text-muted-foreground hover:bg-red-50 hover:text-red-700"><Trash2 className="size-4" /></button></div>)}</div>
                  </div>
                </article>)}
              </section>}

              {tab === 'access' && <section className="space-y-4" aria-label="Acesso ao sistema">
                {!teacher && <>
                  {canManageTeacherAccess ? <>
                    <div className="flex items-start gap-3 rounded-xl border border-border p-4"><input id="teacher-access-enabled" type="checkbox" checked={Boolean(form.account_enabled)} onChange={(event) => updateForm('account_enabled', event.target.checked)} className="mt-1 size-4 accent-primary" /><div><label htmlFor="teacher-access-enabled" className="font-medium">Criar uma conta de acesso</label><p className="mt-1 text-sm leading-6 text-muted-foreground">A conta inicial será criada junto com o novo cadastro do professor. Se o email já pertencer a uma conta Professor sem ficha vinculada, ela será associada e sua senha será preservada.</p></div></div>
                    {form.account_enabled && <div className="space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex items-center gap-2 font-medium text-primary"><ShieldCheck className="size-4" />Perfil de acesso: Professor</div>
                  <p className="text-sm leading-6 text-muted-foreground">O acesso usa as permissões configuradas para o perfil Professor nas Configurações do sistema.</p>
                    <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={Boolean(form.auto_generate_password)} onChange={(event) => updateForm('auto_generate_password', event.target.checked)} className="mt-1 size-4 accent-primary" /><span><strong>Usar senha temporária aleatória</strong><span className="mt-1 block text-muted-foreground">Gere e confira a senha aqui. Ela será vinculada ao salvar e o professor deverá trocá-la no primeiro acesso.</span></span></label>
                    {form.auto_generate_password && <div className="space-y-3 rounded-lg border border-border bg-card p-3">
                      <Button type="button" variant="outline" className="font-semibold text-foreground" icon={RefreshCw} onClick={() => { try { setGeneratedPassword(generateTemporaryPassword()); setNotice(''); } catch { setNotice('Este navegador não disponibiliza geração segura de senha.'); } }}>Gerar senha aleatória</Button>
                      {generatedPassword && <Input label="Senha temporária que será salva" value={generatedPassword} readOnly className="font-mono" />}
                    </div>}
                    {!form.auto_generate_password && <div className="grid gap-4 sm:grid-cols-2"><div><Input label="Senha inicial" type="password" minLength={12} maxLength={128} value={form.password} error={fieldErrors.password} onChange={(event) => updateForm('password', event.target.value)} /><FieldError>{fieldErrors.password}</FieldError></div><Input label="Confirmar senha" type="password" minLength={12} maxLength={128} value={form.confirm_password} onChange={(event) => updateForm('confirm_password', event.target.value)} /></div>}
                  <p className="flex items-center gap-2 text-xs text-muted-foreground"><KeyRound className="size-4" />Email e senha são definidos para este professor, sem usar as credenciais do administrador autenticado.</p>
                    </div>}
                  </> : <p className="rounded-xl border border-border bg-muted/30 p-4 text-sm leading-6 text-muted-foreground">Um administrador poderá criar a conta de acesso após salvar o cadastro.</p>}
                </>}
                {teacher && <div className="space-y-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
                  <div className="flex items-start justify-between gap-4"><div><div className="flex items-center gap-2 font-medium text-primary"><ShieldCheck className="size-4" />Acesso ao sistema</div><p className="mt-1 text-sm leading-6 text-muted-foreground">Email de login: <strong className="break-all text-foreground">{teacher.email}</strong></p><p className="text-sm text-muted-foreground">Situação: {teacher.user_id && teacher.account_active ? 'Conta ativa' : 'Sem acesso ativo'}</p></div><Badge variant={teacher.user_id && teacher.account_active ? 'success' : 'neutral'}>{teacher.user_id && teacher.account_active ? 'Ativo' : 'Inativo'}</Badge></div>
                  {canManageTeacherAccess ? (!accessEditorOpen ? <Button type="button" className="font-semibold" icon={KeyRound} onClick={() => { setAccessDraftEmail(teacher.email || ''); setAccessDraftEnabled(Boolean(teacher.user_id && teacher.account_active)); setAccessResetPassword(false); setGeneratedPassword(''); setAccessError(''); setAccessEditorOpen(true); }}>{teacher.user_id ? 'Alterar credenciais de acesso' : 'Configurar acesso ao sistema'}</Button> : <div className="space-y-4 rounded-lg border border-border bg-card p-4">
                    <Input label="Email usado para entrar" type="email" required maxLength={254} autoComplete="email" value={accessDraftEmail} emailExcludeUserId={teacher.user_id} emailExcludeTeacherId={teacher.id} onChange={(event) => setAccessDraftEmail(event.target.value)} />
                    <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={accessDraftEnabled} onChange={(event) => { setAccessDraftEnabled(event.target.checked); if (!event.target.checked) { setAccessResetPassword(false); setGeneratedPassword(''); } }} className="mt-1 size-4 accent-primary" /><span><strong>Liberar acesso ao sistema</strong><span className="mt-1 block text-muted-foreground">Desativar encerra as sessões abertas do professor.</span></span></label>
                    {teacher.user_id && accessDraftEnabled && <label className="flex items-start gap-3 text-sm"><input type="checkbox" checked={accessResetPassword} onChange={(event) => { setAccessResetPassword(event.target.checked); setGeneratedPassword(''); }} className="mt-1 size-4 accent-primary" /><span><strong>Redefinir senha e gerar uma senha temporária</strong><span className="mt-1 block text-muted-foreground">A senha atual será substituída e o professor deverá criar uma nova no próximo acesso.</span></span></label>}
                    {accessDraftEnabled && (!teacher.user_id || accessResetPassword) && <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3">
                      <Button type="button" variant="outline" className="font-semibold text-foreground" icon={RefreshCw} onClick={() => { try { setGeneratedPassword(generateTemporaryPassword()); setAccessError(''); } catch { setAccessError('Este navegador não disponibiliza geração segura de senha.'); } }}>Gerar senha temporária</Button>
                      {generatedPassword && <Input label="Prévia da senha temporária" value={generatedPassword} readOnly className="font-mono" />}
                      <p className="text-xs leading-5 text-amber-900">A senha só será aplicada após confirmar a alteração.</p>
                    </div>}
                    {accessError && <p role="alert" className="rounded-lg border border-red-300 bg-red-50 p-3 text-sm text-red-900">{accessError}</p>}
                    <div className="flex flex-wrap gap-2"><Button type="button" className="font-semibold" disabled={!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(accessDraftEmail.trim())} onClick={() => { setAccessError(''); setConfirmAccessOpen(true); }}>Revisar e confirmar</Button><Button type="button" variant="outline" className="font-semibold text-foreground" onClick={() => { setAccessEditorOpen(false); setAccessError(''); setGeneratedPassword(''); }}>Cancelar</Button></div>
                  </div>) : <p className="rounded-lg border border-border bg-card p-4 text-sm leading-6 text-muted-foreground">Somente um administrador pode alterar as credenciais ou a situação desta conta.</p>}
                </div>}
              </section>}
            </> : teacher ? <>
              <section className="flex items-center gap-4 rounded-xl border border-border bg-muted/30 p-4">{teacher.photo ? <Image src={teacher.photo} alt={`Foto de ${teacher.name}`} width={56} height={56} unoptimized className="size-14 shrink-0 rounded-2xl object-cover" /> : <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-xl font-semibold text-primary">{teacher.name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</div>}<div className="min-w-0 flex-1"><h2 className="break-words text-lg font-semibold">{teacher.name}</h2><p className="break-all text-sm text-muted-foreground">{teacher.email}</p></div><Badge variant={teacher.employment_status === 'active' ? 'success' : 'neutral'}>{teacher.employment_status === 'active' ? 'Ativo' : teacher.employment_status === 'away' ? 'Afastado' : teacher.employment_status === 'leave' ? 'Em licença' : 'Inativo'}</Badge></section>
              <Card title="Dados pessoais" icon={UserRound} className="px-4"><dl className="grid gap-3 sm:grid-cols-2">{[['CPF', teacher.cpf], ['Nascimento', teacher.birth_date], ['Telefone', teacher.phone], ['Endereço', teacher.address]].map(([label, value]) => <div key={label}><dt className="text-xs uppercase text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{value || 'Não informado'}</dd></div>)}</dl></Card>
              <Card title="Dados profissionais" icon={GraduationCap} className="px-4"><dl className="grid gap-3 sm:grid-cols-2">{[['Matrícula', teacher.employee_number], ['Admissão', teacher.admission_date], ['Vínculo', teacher.employment_type], ['Carga semanal', teacher.weekly_workload ? `${teacher.weekly_workload} horas` : 'Não informada'], ['Formação', teacher.education], ['Titulação', teacher.degree]].map(([label, value]) => <div key={label}><dt className="text-xs uppercase text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{value || 'Não informado'}</dd></div>)}</dl><div className="mt-4 flex flex-wrap gap-2">{(teacher.specializations || []).map((item) => <Badge key={item} variant="info">{item}</Badge>)}</div></Card>
              <Card title="Vínculos acadêmicos" icon={Users} className="px-4">{teacher.links?.length ? <div className="space-y-3">{teacher.links.map((link) => <div key={link.id} className="rounded-lg border border-border p-3"><div className="flex flex-wrap justify-between gap-2"><strong>{link.subject_name} · {link.class_name}</strong><Badge variant={link.status === 'active' ? 'success' : 'neutral'}>{link.status === 'active' ? 'Ativo' : 'Inativo'}</Badge></div><p className="mt-1 text-sm text-muted-foreground">{link.academic_year} · {link.workload || 'Carga não informada'}h · {link.shift || link.class_period || 'Turno não informado'}</p>{link.schedule?.length > 0 && <p className="mt-1 text-xs text-muted-foreground">{link.schedule.map((slot) => `${WEEKDAYS[slot.day_of_week]} ${slot.start_time}–${slot.end_time}`).join(' · ')}</p>}</div>)}</div> : <p className="text-sm text-muted-foreground">Nenhuma disciplina ou turma vinculada.</p>}</Card>
              <Card title="Disponibilidade" icon={CalendarDays} className="px-4">{teacher.availability?.length ? <ul className="space-y-2 text-sm">{teacher.availability.map((slot, index) => <li key={index}>{WEEKDAYS[slot.day_of_week]} · {slot.shift}{slot.start_time ? ` · ${slot.start_time}–${slot.end_time}` : ''}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhuma disponibilidade informada.</p>}</Card>
              <Card title="Documentos e histórico" icon={FileUp} className="px-4"><ul className="space-y-3">{teacher.documents?.map((file) => <li key={file.id} className="flex justify-between gap-3 text-sm"><span className="truncate">{file.filename}</span><button type="button" onClick={() => downloadDocument(file)} className="shrink-0 text-primary hover:underline">Baixar</button></li>)}</ul><div className="mt-4 border-t border-border pt-4"><p className="mb-2 text-sm font-medium">Alterações registradas</p>{teacher.history?.length ? <ul className="space-y-2 text-xs text-muted-foreground">{teacher.history.slice(0, 10).map((entry) => <li key={entry.id}>{new Date(entry.created_at).toLocaleString('pt-BR')} · {entry.event.replaceAll('_', ' ')}</li>)}</ul> : <p className="text-sm text-muted-foreground">Nenhuma alteração anterior.</p>}</div></Card>
            </> : <div className="py-16 text-center text-sm text-muted-foreground">{mode === 'edit' ? 'Preencha os dados para iniciar o cadastro.' : 'Não foi possível carregar o perfil.'}</div>}
          </div>
        )}
      </Drawer>
      <Modal
        isOpen={confirmAccessOpen}
        onClose={() => { if (!accessSaving) setConfirmAccessOpen(false); }}
        title="Confirmar alteração de acesso"
        footer={<div className="flex justify-end gap-3"><Button type="button" variant="outline" className="font-semibold text-foreground" disabled={accessSaving} onClick={() => setConfirmAccessOpen(false)}>Voltar</Button><Button type="button" className="font-semibold" loading={accessSaving} onClick={saveAccessChanges}>Confirmar alteração</Button></div>}
      >
        <div className="space-y-3 text-sm leading-6 text-foreground">
          <p>Confirme as mudanças abaixo para <strong>{teacher?.name}</strong>:</p>
          <ul className="list-disc space-y-1 pl-5">
            {accessDraftEmail.trim() !== teacher?.email && <li>O email de login e o email do cadastro serão alterados para <strong>{accessDraftEmail.trim()}</strong>.</li>}
            {accessDraftEnabled !== Boolean(teacher?.user_id && teacher?.account_active) && <li>A conta ficará <strong>{accessDraftEnabled ? 'ativa' : 'inativa'}</strong>.</li>}
            {accessResetPassword && <li>A senha atual será substituída por uma senha temporária e as sessões abertas serão encerradas.</li>}
            {!teacher?.user_id && accessDraftEnabled && <li>Será criada uma conta de professor com senha temporária.</li>}
          </ul>
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-amber-950">As alterações entram em vigor imediatamente. Esta ação não muda os outros dados do cadastro.</p>
        </div>
      </Modal>
    </div>
  );
}

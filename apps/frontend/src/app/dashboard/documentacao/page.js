'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  Plus,
  FileText,
  BookOpen,
  User,
  Calendar,
  Pencil,
  Trash2,
  ClipboardList,
} from 'lucide-react';

const periodOptions = [
  { value: '', label: 'Todos' },
  { value: '1º Bimestre', label: '1º Bimestre' },
  { value: '2º Bimestre', label: '2º Bimestre' },
  { value: '3º Bimestre', label: '3º Bimestre' },
  { value: '4º Bimestre', label: '4º Bimestre' },
];

const STORAGE_KEY = 'sge_academic_records';

function loadRecordsFromStorage() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveRecordsToStorage(records) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
}

export default function DocumentacaoPage() {
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  const [studentFilter, setStudentFilter] = useState('');
  const [classFilter, setClassFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');

  const [records, setRecords] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState(null);
  const [form, setForm] = useState({
    student_id: '',
    subject_id: '',
    period: '1º Bimestre',
    description: '',
    teacher_notes: '',
  });

  const fetchRefs = useCallback(async () => {
    try {
      const [studentsData, classesData, subjectsData] = await Promise.all([
        api.get('/students').catch(() => []),
        api.get('/classes').catch(() => []),
        api.get('/subjects').catch(() => []),
      ]);
      setStudents(Array.isArray(studentsData) ? studentsData : []);
      setClasses(Array.isArray(classesData) ? classesData : []);
      setSubjects(Array.isArray(subjectsData) ? subjectsData : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRefs(false);
    }
  }, []);

  useEffect(() => {
    fetchRefs();
    setRecords(loadRecordsFromStorage());
  }, [fetchRefs]);

  const openCreate = () => {
    setEditingRecord(null);
    setForm({
      student_id: studentFilter || '',
      subject_id: '',
      period: '1º Bimestre',
      description: '',
      teacher_notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (record) => {
    setEditingRecord(record);
    setForm({
      student_id: String(record.student_id),
      subject_id: String(record.subject_id),
      period: record.period,
      description: record.description || '',
      teacher_notes: record.teacher_notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = () => {
    const newRecord = {
      id: editingRecord ? editingRecord.id : Date.now(),
      student_id: parseInt(form.student_id),
      subject_id: parseInt(form.subject_id),
      period: form.period,
      description: form.description,
      teacher_notes: form.teacher_notes,
      created_at: editingRecord ? editingRecord.created_at : new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    let updated;
    if (editingRecord) {
      updated = records.map((r) => (r.id === editingRecord.id ? newRecord : r));
    } else {
      updated = [...records, newRecord];
    }
    setRecords(updated);
    saveRecordsToStorage(updated);
    alert(editingRecord ? 'Parecer atualizado com sucesso!' : 'Parecer criado com sucesso!');
    setModalOpen(false);
  };

  const handleDelete = (id) => {
    if (!confirm('Tem certeza que deseja excluir este parecer?')) return;
    const updated = records.filter((r) => r.id !== id);
    setRecords(updated);
    saveRecordsToStorage(updated);
    alert('Parecer excluído com sucesso!');
  };

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      const matchStudent = !studentFilter || String(r.student_id) === studentFilter;
      const matchSubject = !subjectFilter || String(r.subject_id) === subjectFilter;
      const matchPeriod = !periodFilter || r.period === periodFilter;
      return matchStudent && matchSubject && matchPeriod;
    });
  }, [records, studentFilter, subjectFilter, periodFilter]);

  const selectedStudent = useMemo(() => {
    return students.find((s) => String(s.id) === studentFilter) || null;
  }, [students, studentFilter]);

  const studentOptions = [
    { value: '', label: 'Selecione...' },
    ...students.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Todas' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const getStudentName = (id) => {
    const s = students.find((st) => st.id === id);
    return s ? s.name : 'Aluno #' + id;
  };

  const getSubjectName = (id) => {
    const s = subjects.find((sub) => sub.id === id);
    return s ? s.name : 'Disciplina #' + id;
  };

  const recordsColumns = [
    { key: 'subject_name', label: 'Disciplina', render: (_, row) => getSubjectName(row.subject_id) },
    { key: 'period', label: 'Período' },
    {
      key: 'description',
      label: 'Parecer Descritivo',
      render: (val) => (
        <div className="max-w-xs truncate text-sm text-gray-700" title={val}>
          {val}
        </div>
      ),
    },
    {
      key: 'teacher_notes',
      label: 'Anotações do Professor',
      render: (val) => (
        <div className="max-w-xs truncate text-sm text-gray-700" title={val}>
          {val || '-'}
        </div>
      ),
    },
    {
      key: 'actions',
      label: 'Ações',
      className: 'text-right',
      render: (_, row) => (
        <div className="flex items-center justify-end gap-2">
          <button
            onClick={() => openEdit(row)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-primary hover:bg-primary/10 transition-colors"
            title="Editar"
          >
            <Pencil className="w-4 h-4" />
          </button>
          <button
            onClick={() => handleDelete(row.id)}
            className="p-1.5 rounded-lg text-gray-500 hover:text-danger hover:bg-red-50 transition-colors"
            title="Excluir"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  // Timeline ordenada por período e data
  const timelineRecords = useMemo(() => {
    const order = ['1º Bimestre', '2º Bimestre', '3º Bimestre', '4º Bimestre'];
    return [...filteredRecords].sort((a, b) => {
      const idxA = order.indexOf(a.period);
      const idxB = order.indexOf(b.period);
      if (idxA !== idxB) return idxA - idxB;
      return new Date(a.created_at) - new Date(b.created_at);
    });
  }, [filteredRecords]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Documentação Pedagógica</h1>
        {studentFilter && (
          <Button onClick={openCreate} icon={Plus}>
            Novo Parecer
          </Button>
        )}
      </div>

      <Card className="px-5 py-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Select
            label="Aluno"
            value={studentFilter}
            onChange={(e) => setStudentFilter(e.target.value)}
            options={studentOptions}
          />
          <Select
            label="Turma"
            value={classFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              // Filtrar alunos por turma se necessário (não implementado nesta versão)
            }}
            options={classOptions}
          />
          <Select
            label="Disciplina"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            options={subjectOptions}
          />
          <Select
            label="Período"
            value={periodFilter}
            onChange={(e) => setPeriodFilter(e.target.value)}
            options={periodOptions}
          />
        </div>
      </Card>

      {!studentFilter ? (
        <EmptyState
          icon={User}
          title="Selecione um aluno"
          description="Selecione um aluno para visualizar a documentação pedagógica."
        />
      ) : (
        <>
          {/* Info do aluno selecionado */}
          <Card className="px-5 py-5">
            <div className="flex items-center gap-4">
              <div className="p-3 rounded-full bg-primary/10 text-primary">
                <User className="w-6 h-6" />
              </div>
              <div>
                <p className="text-lg font-semibold text-gray-900">{selectedStudent?.name || 'Aluno'}</p>
                <p className="text-sm text-gray-500">
                  {selectedStudent?.class_name || '-'} • Matrícula: {selectedStudent?.enrollment || '-'}
                </p>
              </div>
            </div>
          </Card>

          {/* Pareceres Descritivos */}
          <Card title="Pareceres Descritivos" icon={FileText} className="px-4">
            {filteredRecords.length > 0 ? (
              <DataTable
                columns={recordsColumns}
                data={filteredRecords}
                loading={false}
                emptyMessage="Nenhum parecer encontrado"
              />
            ) : (
              <EmptyState
                icon={ClipboardList}
                title="Nenhum parecer"
                description="Não há pareceres descritivos para os filtros selecionados."
              />
            )}
          </Card>

          {/* Histórico de Acompanhamento */}
          <Card title="Histórico de Acompanhamento" icon={BookOpen} className="px-4">
            {timelineRecords.length > 0 ? (
              <div className="space-y-4">
                {timelineRecords.map((record) => (
                  <div key={record.id} className="relative pl-6 border-l-2 border-primary/30">
                    <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-primary border-4 border-white" />
                    <div className="mb-1 flex items-center gap-2">
                      <Badge variant="info" size="sm">{record.period}</Badge>
                      <span className="text-xs text-gray-500">{getSubjectName(record.subject_id)}</span>
                      <span className="text-xs text-gray-400">
                        {new Date(record.created_at).toLocaleDateString('pt-BR')}
                      </span>
                    </div>
                    <p className="text-sm text-gray-800 font-medium">{record.description}</p>
                    {record.teacher_notes && (
                      <p className="text-sm text-gray-500 mt-1">{record.teacher_notes}</p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={Calendar}
                title="Nenhum registro"
                description="Não há histórico de acompanhamento para este aluno."
              />
            )}
          </Card>
        </>
      )}

      {/* Modal Novo/Editar Parecer */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingRecord ? 'Editar Parecer' : 'Novo Parecer'}
        footer={
          <div className="flex justify-end gap-3">
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>{editingRecord ? 'Salvar' : 'Criar'}</Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Select
            label="Aluno"
            value={form.student_id}
            onChange={(e) => setForm({ ...form, student_id: e.target.value })}
            options={studentOptions}
            required
          />
          <Select
            label="Disciplina"
            value={form.subject_id}
            onChange={(e) => setForm({ ...form, subject_id: e.target.value })}
            options={[{ value: '', label: 'Selecione...' }, ...subjects.map((s) => ({ value: String(s.id), label: s.name }))]}
            required
          />
          <Select
            label="Período"
            value={form.period}
            onChange={(e) => setForm({ ...form, period: e.target.value })}
            options={periodOptions.filter((o) => o.value !== '')}
            required
          />
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Parecer Descritivo</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">Anotações do Professor</label>
            <textarea
              className="w-full rounded-lg border border-input bg-transparent px-3 py-2 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
              rows={3}
              value={form.teacher_notes}
              onChange={(e) => setForm({ ...form, teacher_notes: e.target.value })}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}

'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { DataTable } from '@/components/ui/DataTable';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { Tabs } from '@/components/ui/Tabs';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { formatDate } from '@/lib/utils';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  ClipboardCheck,
  Award,
  CalendarDays,
  UserCheck,
  UserX,
  Clock,
  FileText,
} from 'lucide-react';

const statusOptions = [
  { value: '', label: 'Todos' },
  { value: 'presente', label: 'Presente' },
  { value: 'ausente', label: 'Ausente' },
  { value: 'justificado', label: 'Justificado' },
  { value: 'atrasado', label: 'Atrasado' },
];

const attendanceBadgeVariant = {
  presente: 'success',
  ausente: 'danger',
  justificado: 'warning',
  atrasado: 'info',
};

const situationBadgeVariant = {
  aprovado: 'success',
  recuperacao: 'warning',
  reprovado: 'danger',
};

const tabItems = [
  { key: 'frequencia', label: 'Frequência', icon: ClipboardCheck },
  { key: 'notas', label: 'Notas', icon: Award },
];

const periodOptions = [
  { value: '', label: 'Todos' },
  { value: '1', label: '1º Bimestre' },
  { value: '2', label: '2º Bimestre' },
  { value: '3', label: '3º Bimestre' },
  { value: '4', label: '4º Bimestre' },
];

const todayStr = () => new Date().toISOString().slice(0, 10);

export default function FaltasNotasPage() {
  const [activeTab, setActiveTab] = useState('frequencia');

  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loadingRefs, setLoadingRefs] = useState(true);

  // Frequência
  const [classFilterFreq, setClassFilterFreq] = useState('');
  const [subjectFilterFreq, setSubjectFilterFreq] = useState('');
  const [dateFilter, setDateFilter] = useState(todayStr());
  const [students, setStudents] = useState([]);
  const [attendanceMap, setAttendanceMap] = useState({});
  const [observationMap, setObservationMap] = useState({});
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [savingAttendance, setSavingAttendance] = useState(false);
  const [attendanceHistory, setAttendanceHistory] = useState([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [summary, setSummary] = useState({ total: 0, presente: 0, ausente: 0, justificado: 0, atrasado: 0 });

  // Notas
  const [classFilterNotas, setClassFilterNotas] = useState('');
  const [subjectFilterNotas, setSubjectFilterNotas] = useState('');
  const [periodFilter, setPeriodFilter] = useState('');
  const [assessments, setAssessments] = useState([]);
  const [gradesData, setGradesData] = useState([]);
  const [loadingNotas, setLoadingNotas] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const data = await api.get('/classes');
      setClasses(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  const fetchSubjects = useCallback(async () => {
    try {
      const data = await api.get('/subjects');
      setSubjects(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
    setLoadingRefs(false);
  }, [fetchClasses, fetchSubjects]);

  // Carregar alunos da turma selecionada (frequência)
  const loadStudentsForAttendance = useCallback(async () => {
    if (!classFilterFreq) {
      setStudents([]);
      setAttendanceMap({});
      setObservationMap({});
      return;
    }
    setLoadingStudents(true);
    try {
      const data = await api.get(`/classes/${classFilterFreq}/students`);
      const list = Array.isArray(data) ? data : [];
      setStudents(list);
      const attMap = {};
      const obsMap = {};
      list.forEach((s) => {
        attMap[s.id] = 'presente';
        obsMap[s.id] = '';
      });
      setAttendanceMap(attMap);
      setObservationMap(obsMap);
    } catch (err) {
      alert(err.message || 'Erro ao carregar alunos');
    } finally {
      setLoadingStudents(false);
    }
  }, [classFilterFreq]);

  useEffect(() => {
    loadStudentsForAttendance();
  }, [loadStudentsForAttendance]);

  // Carregar histórico de frequência
  const loadAttendanceHistory = useCallback(async () => {
    if (!classFilterFreq) {
      setAttendanceHistory([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const params = new URLSearchParams();
      params.append('class_id', classFilterFreq);
      if (subjectFilterFreq) params.append('subject_id', subjectFilterFreq);
      if (dateFilter) params.append('date', dateFilter);
      const data = await api.get(`/attendance?${params.toString()}`);
      const list = Array.isArray(data) ? data : [];
      setAttendanceHistory(list);
      // Resumo
      const total = list.length;
      const presente = list.filter((r) => r.status === 'presente').length;
      const ausente = list.filter((r) => r.status === 'ausente').length;
      const justificado = list.filter((r) => r.status === 'justificado').length;
      const atrasado = list.filter((r) => r.status === 'atrasado').length;
      setSummary({ total, presente, ausente, justificado, atrasado });
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingHistory(false);
    }
  }, [classFilterFreq, subjectFilterFreq, dateFilter]);

  useEffect(() => {
    loadAttendanceHistory();
  }, [loadAttendanceHistory]);

  const handleSaveAttendance = async () => {
    if (!classFilterFreq || students.length === 0) return;
    setSavingAttendance(true);
    try {
      const records = students.map((s) => ({
        student_id: s.id,
        class_id: parseInt(classFilterFreq),
        subject_id: subjectFilterFreq ? parseInt(subjectFilterFreq) : null,
        date: dateFilter,
        status: attendanceMap[s.id] || 'presente',
        observation: observationMap[s.id] || null,
      }));
      await api.post('/attendance/batch', { records });
      alert('Chamada salva com sucesso!');
      loadAttendanceHistory();
    } catch (err) {
      alert(err.message || 'Erro ao salvar chamada');
    } finally {
      setSavingAttendance(false);
    }
  };

  const toggleAttendanceStatus = (studentId, status) => {
    setAttendanceMap((prev) => ({ ...prev, [studentId]: status }));
  };

  const updateObservation = (studentId, value) => {
    setObservationMap((prev) => ({ ...prev, [studentId]: value }));
  };

  // Notas
  const loadNotas = useCallback(async () => {
    if (!classFilterNotas || !subjectFilterNotas) {
      setAssessments([]);
      setGradesData([]);
      return;
    }
    setLoadingNotas(true);
    try {
      const [assessmentsRes, studentsRes] = await Promise.all([
        api.get(`/assessments?class_id=${classFilterNotas}&subject_id=${subjectFilterNotas}`),
        api.get(`/classes/${classFilterNotas}/students`),
      ]);
      const assessmentsList = Array.isArray(assessmentsRes) ? assessmentsRes : [];
      const studentsList = Array.isArray(studentsRes) ? studentsRes : [];
      setAssessments(assessmentsList);

      // Buscar notas para cada aluno
      const gradesPromises = studentsList.map((s) =>
        api.get(`/students/${s.id}/grades`).catch(() => [])
      );
      const allGradesArrays = await Promise.all(gradesPromises);

      const data = studentsList.map((s, idx) => {
        const studentGrades = Array.isArray(allGradesArrays[idx]) ? allGradesArrays[idx] : [];
        const row = { id: s.id, name: s.name };
        let sum = 0;
        let count = 0;
        assessmentsList.forEach((a) => {
          const g = studentGrades.find((gr) => gr.assessment_id === a.id);
          row[`assessment_${a.id}`] = g ? g.score : null;
          if (g && g.score !== null && g.score !== undefined) {
            sum += Number(g.score);
            count++;
          }
        });
        row.average = count > 0 ? Number((sum / count).toFixed(2)) : null;
        if (row.average === null) row.situation = 'sem-notas';
        else if (row.average >= 7) row.situation = 'aprovado';
        else if (row.average >= 5) row.situation = 'recuperacao';
        else row.situation = 'reprovado';
        return row;
      });
      setGradesData(data);
    } catch (err) {
      alert(err.message || 'Erro ao carregar notas');
    } finally {
      setLoadingNotas(false);
    }
  }, [classFilterNotas, subjectFilterNotas]);

  useEffect(() => {
    loadNotas();
  }, [loadNotas]);

  const classOptions = [
    { value: '', label: 'Selecione...' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Selecione...' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const attendanceHistoryColumns = [
    { key: 'student_name', label: 'Aluno' },
    {
      key: 'date',
      label: 'Data',
      render: (val) => formatDate(val),
    },
    {
      key: 'status',
      label: 'Status',
      render: (val) => (
        <Badge variant={attendanceBadgeVariant[val] || 'neutral'} size="sm">
          {statusOptions.find((o) => o.value === val)?.label || val}
        </Badge>
      ),
    },
    { key: 'observation', label: 'Observação' },
  ];

  const notasColumns = useMemo(() => {
    const cols = [
      { key: 'name', label: 'Aluno' },
      ...assessments.map((a) => ({
        key: `assessment_${a.id}`,
        label: a.title,
        render: (val) => {
          if (val === null || val === undefined) return '-';
          const num = Number(val);
          let colorClass = 'text-gray-900';
          if (num >= 7) colorClass = 'text-green-600 font-semibold';
          else if (num >= 5) colorClass = 'text-yellow-600 font-semibold';
          else colorClass = 'text-red-600 font-semibold';
          return <span className={colorClass}>{num.toFixed(1)}</span>;
        },
      })),
      {
        key: 'average',
        label: 'Média',
        render: (val) => {
          if (val === null || val === undefined) return '-';
          const num = Number(val);
          let colorClass = 'text-gray-900';
          if (num >= 7) colorClass = 'text-green-600 font-semibold';
          else if (num >= 5) colorClass = 'text-yellow-600 font-semibold';
          else colorClass = 'text-red-600 font-semibold';
          return <span className={colorClass}>{num.toFixed(1)}</span>;
        },
      },
      {
        key: 'situation',
        label: 'Situação',
        render: (val) => {
          if (val === 'sem-notas') return <span className="text-gray-400 text-xs">-</span>;
          const labels = { aprovado: 'Aprovado', recuperacao: 'Recuperação', reprovado: 'Reprovado' };
          return (
            <Badge variant={situationBadgeVariant[val] || 'neutral'} size="sm">
              {labels[val] || val}
            </Badge>
          );
        },
      },
    ];
    return cols;
  }, [assessments]);

  const percentPresence = useMemo(() => {
    if (summary.total === 0) return 0;
    return Math.round(((summary.presente + summary.justificado) / summary.total) * 100);
  }, [summary]);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold text-gray-900">Faltas e Notas</h1>
      </div>

      <Card className="p-0 overflow-hidden">
        <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
      </Card>

      {activeTab === 'frequencia' && (
        <>
          <Card className="px-5 py-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Turma"
                value={classFilterFreq}
                onChange={(e) => setClassFilterFreq(e.target.value)}
                options={classOptions}
              />
              <Select
                label="Disciplina"
                value={subjectFilterFreq}
                onChange={(e) => setSubjectFilterFreq(e.target.value)}
                options={subjectOptions}
              />
              <Input
                label="Data"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
              />
            </div>
          </Card>

          {classFilterFreq && (
            <Card className="px-5 py-5">
              {loadingStudents ? (
                <div className="flex items-center justify-center py-12">
                  <LoadingSpinner size="lg" />
                </div>
              ) : students.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-base font-semibold text-gray-900">Lista de Chamada</h3>
                    <Button onClick={handleSaveAttendance} loading={savingAttendance} icon={ClipboardCheck}>
                      Salvar Chamada
                    </Button>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50">
                        <tr>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Aluno</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Status</th>
                          <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Observação</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {students.map((s) => (
                          <tr key={s.id}>
                            <td className="px-4 py-3 text-sm text-gray-900">{s.name}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-2">
                                {[
                                  { key: 'presente', label: 'P', color: 'bg-green-500', hover: 'hover:bg-green-600', text: 'text-white' },
                                  { key: 'ausente', label: 'A', color: 'bg-red-500', hover: 'hover:bg-red-600', text: 'text-white' },
                                  { key: 'justificado', label: 'J', color: 'bg-yellow-500', hover: 'hover:bg-yellow-600', text: 'text-white' },
                                  { key: 'atrasado', label: 'At', color: 'bg-orange-500', hover: 'hover:bg-orange-600', text: 'text-white' },
                                ].map((st) => {
                                  const active = attendanceMap[s.id] === st.key;
                                  return (
                                    <button
                                      key={st.key}
                                      type="button"
                                      onClick={() => toggleAttendanceStatus(s.id, st.key)}
                                      className={`w-8 h-8 rounded-full text-xs font-bold flex items-center justify-center transition-all ${
                                        active ? `${st.color} ${st.text} shadow-md` : 'bg-gray-100 text-gray-400 hover:bg-gray-200'
                                      }`}
                                      title={st.key}
                                    >
                                      {st.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                            <td className="px-4 py-3">
              <input
                type="text"
                className="w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                placeholder="Observação..."
                value={observationMap[s.id] || ''}
                onChange={(e) => updateObservation(s.id, e.target.value)}
              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <EmptyState title="Nenhum aluno" description="Selecione uma turma para visualizar os alunos." />
              )}
            </Card>
          )}

          {classFilterFreq && summary.total > 0 && (
            <Card className="px-5 py-5">
              <h3 className="text-base font-semibold text-gray-900 mb-4">Resumo de Frequência</h3>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                <div className="p-4 rounded-lg bg-green-50 text-center">
                  <p className="text-2xl font-bold text-green-600">{percentPresence}%</p>
                  <p className="text-xs text-green-700 mt-1">Presença</p>
                </div>
                <div className="p-4 rounded-lg bg-blue-50 text-center">
                  <p className="text-2xl font-bold text-blue-600">{summary.total}</p>
                  <p className="text-xs text-blue-700 mt-1">Total Registros</p>
                </div>
                <div className="p-4 rounded-lg bg-red-50 text-center">
                  <p className="text-2xl font-bold text-red-600">{summary.ausente}</p>
                  <p className="text-xs text-red-700 mt-1">Faltas</p>
                </div>
                <div className="p-4 rounded-lg bg-yellow-50 text-center">
                  <p className="text-2xl font-bold text-yellow-600">{summary.justificado}</p>
                  <p className="text-xs text-yellow-700 mt-1">Justificados</p>
                </div>
                <div className="p-4 rounded-lg bg-orange-50 text-center">
                  <p className="text-2xl font-bold text-orange-600">{summary.atrasado}</p>
                  <p className="text-xs text-orange-700 mt-1">Atrasados</p>
                </div>
              </div>
            </Card>
          )}

          {classFilterFreq && (
            <Card className="px-5 py-5">
              <h3 className="text-base font-semibold text-gray-900 mb-4">Histórico de Frequência</h3>
              <DataTable
                columns={attendanceHistoryColumns}
                data={attendanceHistory}
                loading={loadingHistory}
                emptyMessage="Nenhum registro de frequência encontrado"
              />
            </Card>
          )}
        </>
      )}

      {activeTab === 'notas' && (
        <>
          <Card className="px-5 py-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Turma"
                value={classFilterNotas}
                onChange={(e) => setClassFilterNotas(e.target.value)}
                options={classOptions}
              />
              <Select
                label="Disciplina"
                value={subjectFilterNotas}
                onChange={(e) => setSubjectFilterNotas(e.target.value)}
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

          <Card className="px-5 py-5">
            {classFilterNotas && subjectFilterNotas ? (
              <DataTable
                columns={notasColumns}
                data={gradesData}
                loading={loadingNotas}
                emptyMessage="Nenhuma nota encontrada"
              />
            ) : (
              <EmptyState
                title="Selecione turma e disciplina"
                description="Escolha uma turma e disciplina para visualizar as notas."
              />
            )}
          </Card>
        </>
      )}
    </div>
  );
}

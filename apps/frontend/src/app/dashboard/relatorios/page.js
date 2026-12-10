'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { DataTable } from '@/components/ui/DataTable';
import { Modal } from '@/components/ui/Modal';
import { Badge } from '@/components/ui/Badge';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Tabs } from '@/components/ui/Tabs';
import { BarChart } from '@/components/charts/BarChart';
import { formatDate } from '@/lib/utils';
import {
  Printer,
  Award,
  Users,
  TrendingUp,
  TrendingDown,
  Minus,
  GraduationCap,
  BarChart3,
  Activity,
  Search,
} from 'lucide-react';

const tabItems = [
  { key: 'notas', label: 'Notas', icon: Award },
  { key: 'frequencia', label: 'Frequência', icon: Activity },
  { key: 'desempenho', label: 'Desempenho', icon: TrendingUp },
  { key: 'turma', label: 'Por Turma', icon: Users },
];

function getFrequencyColor(pct) {
  if (pct >= 75) return 'text-green-600';
  if (pct >= 60) return 'text-yellow-600';
  return 'text-red-600';
}

function getFrequencyBadge(pct) {
  if (pct >= 75) return 'success';
  if (pct >= 60) return 'warning';
  return 'danger';
}

function getSituation(average) {
  if (average >= 7) return { label: 'Aprovado', variant: 'success' };
  if (average >= 5) return { label: 'Recuperação', variant: 'warning' };
  return { label: 'Reprovado', variant: 'danger' };
}

export default function RelatoriosPage() {
  const [activeTab, setActiveTab] = useState('notas');
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [students, setStudents] = useState([]);

  // Notas filters
  const [gradesClassFilter, setGradesClassFilter] = useState('');
  const [gradesSubjectFilter, setGradesSubjectFilter] = useState('');
  const [gradesPeriodFilter, setGradesPeriodFilter] = useState('');
  const [gradesData, setGradesData] = useState([]);
  const [gradesLoading, setGradesLoading] = useState(false);

  // Frequência filters
  const [attendanceClassFilter, setAttendanceClassFilter] = useState('');
  const [attendanceStudentFilter, setAttendanceStudentFilter] = useState('');
  const [attendanceStartDate, setAttendanceStartDate] = useState('');
  const [attendanceEndDate, setAttendanceEndDate] = useState('');
  const [attendanceData, setAttendanceData] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  // Desempenho filters
  const [performanceStudentFilter, setPerformanceStudentFilter] = useState('');
  const [performanceData, setPerformanceData] = useState(null);
  const [performanceLoading, setPerformanceLoading] = useState(false);

  // Turma filters
  const [turmaClassFilter, setTurmaClassFilter] = useState('');
  const [turmaSubjectFilter, setTurmaSubjectFilter] = useState('');
  const [turmaData, setTurmaData] = useState([]);
  const [turmaLoading, setTurmaLoading] = useState(false);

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

  const fetchStudents = useCallback(async () => {
    try {
      const data = await api.get('/students');
      setStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    fetchClasses();
    fetchSubjects();
    fetchStudents();
  }, [fetchClasses, fetchSubjects, fetchStudents]);

  const fetchGradesReport = useCallback(async () => {
    setGradesLoading(true);
    try {
      const params = new URLSearchParams();
      if (gradesClassFilter) params.append('class_id', gradesClassFilter);
      if (gradesSubjectFilter) params.append('subject_id', gradesSubjectFilter);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/reports/grades${query}`);
      setGradesData(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar relatório de notas');
    } finally {
      setGradesLoading(false);
    }
  }, [gradesClassFilter, gradesSubjectFilter]);

  const fetchAttendanceReport = useCallback(async () => {
    setAttendanceLoading(true);
    try {
      const params = new URLSearchParams();
      if (attendanceClassFilter) params.append('class_id', attendanceClassFilter);
      if (attendanceStudentFilter) params.append('student_id', attendanceStudentFilter);
      if (attendanceStartDate) params.append('start_date', attendanceStartDate);
      if (attendanceEndDate) params.append('end_date', attendanceEndDate);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/reports/attendance${query}`);
      setAttendanceData(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar relatório de frequência');
    } finally {
      setAttendanceLoading(false);
    }
  }, [attendanceClassFilter, attendanceStudentFilter, attendanceStartDate, attendanceEndDate]);

  const fetchPerformanceReport = useCallback(async () => {
    if (!performanceStudentFilter) return;
    setPerformanceLoading(true);
    try {
      const data = await api.get(`/reports/performance?student_id=${performanceStudentFilter}`);
      setPerformanceData(data);
    } catch (err) {
      alert(err.message || 'Erro ao carregar relatório de desempenho');
    } finally {
      setPerformanceLoading(false);
    }
  }, [performanceStudentFilter]);

  const fetchTurmaReport = useCallback(async () => {
    setTurmaLoading(true);
    try {
      const params = new URLSearchParams();
      if (turmaClassFilter) params.append('class_id', turmaClassFilter);
      if (turmaSubjectFilter) params.append('subject_id', turmaSubjectFilter);
      const query = params.toString() ? `?${params.toString()}` : '';
      const data = await api.get(`/reports/grades${query}`);
      setTurmaData(Array.isArray(data) ? data : []);
    } catch (err) {
      alert(err.message || 'Erro ao carregar relatório por turma');
    } finally {
      setTurmaLoading(false);
    }
  }, [turmaClassFilter, turmaSubjectFilter]);

  useEffect(() => {
    if (activeTab === 'notas') fetchGradesReport();
  }, [activeTab, fetchGradesReport]);

  useEffect(() => {
    if (activeTab === 'frequencia') fetchAttendanceReport();
  }, [activeTab, fetchAttendanceReport]);

  useEffect(() => {
    if (activeTab === 'desempenho') fetchPerformanceReport();
  }, [activeTab, fetchPerformanceReport]);

  useEffect(() => {
    if (activeTab === 'turma') fetchTurmaReport();
  }, [activeTab, fetchTurmaReport]);

  const classOptions = [
    { value: '', label: 'Todas' },
    ...classes.map((c) => ({ value: String(c.id), label: c.name })),
  ];

  const subjectOptions = [
    { value: '', label: 'Todas' },
    ...subjects.map((s) => ({ value: String(s.id), label: s.name })),
  ];

  const studentOptions = [
    { value: '', label: 'Selecione um aluno...' },
    ...students.map((s) => ({ value: String(s.id), label: s.name || s.enrollment })),
  ];

  // Processar dados de notas (pivotar por aluno e avaliação)
  const gradesPivot = useMemo(() => {
    const byStudent = {};
    const assessmentNames = new Set();
    gradesData.forEach((row) => {
      if (!byStudent[row.student_name]) {
        byStudent[row.student_name] = { student_name: row.student_name, assessments: {} };
      }
      const key = row.assessment_title || 'Avaliação';
      assessmentNames.add(key);
      byStudent[row.student_name].assessments[key] = row.score;
    });
    const studentsList = Object.values(byStudent);
    const assessmentsList = Array.from(assessmentNames);
    return { studentsList, assessmentsList };
  }, [gradesData]);

  const gradesColumns = useMemo(() => {
    const cols = [{ key: 'student_name', label: 'Aluno' }];
    gradesPivot.assessmentsList.forEach((a) => {
      cols.push({ key: `assessment_${a}`, label: a, render: (_, row) => row.assessments[a] ?? '-' });
    });
    cols.push({
      key: 'media',
      label: 'Média',
      render: (_, row) => {
        const scores = Object.values(row.assessments).filter((v) => v !== null && v !== undefined);
        const avg = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(2) : '-';
        return avg;
      },
    });
    cols.push({
      key: 'situacao',
      label: 'Situação',
      render: (_, row) => {
        const scores = Object.values(row.assessments).filter((v) => v !== null && v !== undefined);
        const avg = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
        const sit = getSituation(avg);
        return <Badge variant={sit.variant} size="sm">{sit.label}</Badge>;
      },
    });
    return cols;
  }, [gradesPivot]);

  // Processar frequência (agregar por aluno)
  const attendanceAggregated = useMemo(() => {
    const byStudent = {};
    attendanceData.forEach((row) => {
      if (!byStudent[row.student_name]) {
        byStudent[row.student_name] = { student_name: row.student_name, total: 0, presente: 0, ausente: 0, justificado: 0 };
      }
      byStudent[row.student_name].total += 1;
      const status = (row.status || '').toLowerCase();
      if (status === 'presente') byStudent[row.student_name].presente += 1;
      else if (status === 'ausente') byStudent[row.student_name].ausente += 1;
      else if (status === 'justificado') byStudent[row.student_name].justificado += 1;
    });
    return Object.values(byStudent).map((s) => ({
      ...s,
      pct: s.total ? Number(((s.presente / s.total) * 100).toFixed(1)) : 0,
    }));
  }, [attendanceData]);

  const attendanceColumns = [
    { key: 'student_name', label: 'Aluno' },
    { key: 'total', label: 'Total Aulas' },
    { key: 'presente', label: 'Presenças' },
    { key: 'ausente', label: 'Faltas' },
    { key: 'justificado', label: 'Justificadas' },
    {
      key: 'pct',
      label: '% Frequência',
      render: (val) => (
        <span className={`font-semibold ${getFrequencyColor(val)}`}>{val}%</span>
      ),
    },
    {
      key: 'indicador',
      label: 'Indicador',
      render: (_, row) => (
        <Badge variant={getFrequencyBadge(row.pct)} size="sm">
          {row.pct >= 75 ? 'Bom' : row.pct >= 60 ? 'Atenção' : 'Crítico'}
        </Badge>
      ),
    },
  ];

  // Processar desempenho
  const performanceBySubject = useMemo(() => {
    if (!performanceData?.grades) return [];
    const bySubject = {};
    performanceData.grades.forEach((g) => {
      const sub = g.subject_name || 'Outra';
      if (!bySubject[sub]) bySubject[sub] = { subject: sub, scores: [], totalFreq: 0, freqDays: 0 };
      if (g.score !== null && g.score !== undefined) bySubject[sub].scores.push(g.score);
    });
    return Object.values(bySubject).map((s) => ({
      subject: s.subject,
      average: s.scores.length ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(2)) : 0,
    }));
  }, [performanceData]);

  const performanceTableData = useMemo(() => {
    return performanceBySubject.map((s) => {
      const sit = getSituation(s.average);
      return {
        disciplina: s.subject,
        media: s.average,
        frequencia: '-',
        situacao: <Badge variant={sit.variant} size="sm">{sit.label}</Badge>,
      };
    });
  }, [performanceBySubject]);

  const performanceParecer = useMemo(() => {
    if (!performanceBySubject.length) return '';
    const avg = performanceBySubject.reduce((a, b) => a + b.average, 0) / performanceBySubject.length;
    if (avg >= 8) return 'Excelente desempenho acadêmico. O aluno demonstra domínio das disciplinas e comprometimento com os estudos.';
    if (avg >= 6) return 'Desempenho satisfatório. O aluno está em desenvolvimento e pode melhorar com mais dedicação.';
    return 'Desempenho insuficiente. É recomendado acompanhamento pedagógico e reforço nas disciplinas com baixa média.';
  }, [performanceBySubject]);

  // Processar turma
  const turmaAggregated = useMemo(() => {
    const byStudent = {};
    turmaData.forEach((row) => {
      if (!byStudent[row.student_name]) {
        byStudent[row.student_name] = { student_name: row.student_name, scores: [] };
      }
      if (row.score !== null && row.score !== undefined) byStudent[row.student_name].scores.push(row.score);
    });
    return Object.values(byStudent).map((s) => ({
      ...s,
      media: s.scores.length ? Number((s.scores.reduce((a, b) => a + b, 0) / s.scores.length).toFixed(2)) : 0,
    }));
  }, [turmaData]);

  const turmaColumns = [
    { key: 'student_name', label: 'Aluno' },
    {
      key: 'media',
      label: 'Média',
      render: (val) => <span className="font-semibold">{val}</span>,
    },
    { key: 'frequencia', label: 'Frequência', render: () => '-' },
    {
      key: 'situacao',
      label: 'Situação',
      render: (_, row) => {
        const sit = getSituation(row.media);
        return <Badge variant={sit.variant} size="sm">{sit.label}</Badge>;
      },
    },
  ];

  const turmaSummary = useMemo(() => {
    if (!turmaAggregated.length) return null;
    const medias = turmaAggregated.map((s) => s.media);
    const mediaGeral = Number((medias.reduce((a, b) => a + b, 0) / medias.length).toFixed(2));
    const melhor = turmaAggregated.reduce((a, b) => (a.media >= b.media ? a : b));
    const pior = turmaAggregated.reduce((a, b) => (a.media <= b.media ? a : b));
    return { mediaGeral, melhor, pior, total: turmaAggregated.length };
  }, [turmaAggregated]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <h1 className="text-2xl font-bold text-gray-900">Relatórios</h1>
        <Button onClick={handlePrint} icon={Printer} variant="outline">
          Imprimir
        </Button>
      </div>

      <Card className="p-0 overflow-hidden print:hidden">
        <Tabs tabs={tabItems} activeTab={activeTab} onChange={setActiveTab} />
      </Card>

      {/* Tab Notas */}
      {activeTab === 'notas' && (
        <div className="space-y-4">
          <Card className="px-5 py-5 print:hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Select
                label="Turma"
                value={gradesClassFilter}
                onChange={(e) => setGradesClassFilter(e.target.value)}
                options={classOptions}
              />
              <Select
                label="Disciplina"
                value={gradesSubjectFilter}
                onChange={(e) => setGradesSubjectFilter(e.target.value)}
                options={subjectOptions}
              />
              <Select
                label="Período"
                value={gradesPeriodFilter}
                onChange={(e) => setGradesPeriodFilter(e.target.value)}
                options={[
                  { value: '', label: 'Todos' },
                  { value: '1', label: '1º Bimestre' },
                  { value: '2', label: '2º Bimestre' },
                  { value: '3', label: '3º Bimestre' },
                  { value: '4', label: '4º Bimestre' },
                ]}
              />
            </div>
          </Card>
          <Card className="px-5 py-5">
            <DataTable
              columns={gradesColumns}
              data={gradesPivot.studentsList}
              loading={gradesLoading}
              emptyMessage="Nenhum dado encontrado para os filtros selecionados"
            />
          </Card>
        </div>
      )}

      {/* Tab Frequência */}
      {activeTab === 'frequencia' && (
        <div className="space-y-4">
          <Card className="px-5 py-5 print:hidden">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <Select
                label="Turma"
                value={attendanceClassFilter}
                onChange={(e) => setAttendanceClassFilter(e.target.value)}
                options={classOptions}
              />
              <Select
                label="Aluno"
                value={attendanceStudentFilter}
                onChange={(e) => setAttendanceStudentFilter(e.target.value)}
                options={[{ value: '', label: 'Todos' }, ...students.map((s) => ({ value: String(s.id), label: s.name || s.enrollment }))]}
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Data Início</label>
                <input
                  type="date"
                  className="block w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                  value={attendanceStartDate}
                  onChange={(e) => setAttendanceStartDate(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">Data Fim</label>
                <input
                  type="date"
                  className="block w-full h-10 rounded-lg border border-input bg-transparent px-3 text-sm outline-none focus:border-ring focus:ring-1 focus:ring-ring/50"
                  value={attendanceEndDate}
                  onChange={(e) => setAttendanceEndDate(e.target.value)}
                />
              </div>
            </div>
          </Card>
          <Card className="px-5 py-5">
            <DataTable
              columns={attendanceColumns}
              data={attendanceAggregated}
              loading={attendanceLoading}
              emptyMessage="Nenhum dado encontrado para os filtros selecionados"
            />
          </Card>
        </div>
      )}

      {/* Tab Desempenho */}
      {activeTab === 'desempenho' && (
        <div className="space-y-4">
          <Card className="px-5 py-5 print:hidden">
            <div className="max-w-md">
              <Select
                label="Aluno"
                value={performanceStudentFilter}
                onChange={(e) => setPerformanceStudentFilter(e.target.value)}
                options={studentOptions}
              />
            </div>
          </Card>
          {performanceLoading ? (
            <div className="flex items-center justify-center py-12">
              <LoadingSpinner size="lg" />
            </div>
          ) : performanceData ? (
            <div className="space-y-4">
              {performanceData.student && (
                <Card className="px-5 py-5">
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center">
                      <GraduationCap className="w-7 h-7 text-primary" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-gray-900">{performanceData.student.name}</h3>
                      <p className="text-sm text-gray-500">
                        Turma: {performanceData.student.class_name || '-'} | Matrícula: {performanceData.student.enrollment || '-'}
                      </p>
                    </div>
                  </div>
                </Card>
              )}
              {performanceBySubject.length > 0 && (
                <Card className="px-5 py-5">
                  <h3 className="text-sm font-semibold text-gray-900 mb-4">Médias por Disciplina</h3>
                  <BarChart
                    data={performanceBySubject.map((s) => s.average)}
                    labels={performanceBySubject.map((s) => s.subject)}
                    title=""
                  />
                </Card>
              )}
              <Card className="px-5 py-5">
                <DataTable
                  columns={[
                    { key: 'disciplina', label: 'Disciplina' },
                    { key: 'media', label: 'Média' },
                    { key: 'frequencia', label: 'Frequência' },
                    { key: 'situacao', label: 'Situação' },
                  ]}
                  data={performanceTableData}
                  loading={false}
                  emptyMessage="Nenhuma nota encontrada"
                />
              </Card>
              <Card className="px-5 py-5">
                <h3 className="text-sm font-semibold text-gray-900 mb-2">Parecer Geral</h3>
                <p className="text-sm text-gray-700">{performanceParecer}</p>
              </Card>
            </div>
          ) : (
            <EmptyState
              icon={Search}
              title="Selecione um aluno"
              description="Escolha um aluno no filtro acima para visualizar o relatório de desempenho."
            />
          )}
        </div>
      )}

      {/* Tab Por Turma */}
      {activeTab === 'turma' && (
        <div className="space-y-4">
          <Card className="px-5 py-5 print:hidden">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Select
                label="Turma"
                value={turmaClassFilter}
                onChange={(e) => setTurmaClassFilter(e.target.value)}
                options={classOptions}
              />
              <Select
                label="Disciplina"
                value={turmaSubjectFilter}
                onChange={(e) => setTurmaSubjectFilter(e.target.value)}
                options={subjectOptions}
              />
            </div>
          </Card>
          {turmaSummary && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
              <Card className="px-5 py-5">
                <div className="text-center">
                  <p className="text-2xl font-bold text-primary">{turmaSummary.mediaGeral}</p>
                  <p className="text-xs text-gray-500 mt-1">Média Geral</p>
                </div>
              </Card>
              <Card className="px-5 py-5">
                <div className="text-center">
                  <p className="text-2xl font-bold text-accent">{turmaSummary.total}</p>
                  <p className="text-xs text-gray-500 mt-1">Total de Alunos</p>
                </div>
              </Card>
              <Card className="px-5 py-5">
                <div className="text-center">
                  <p className="text-2xl font-bold text-green-600">{turmaSummary.melhor.student_name}</p>
                  <p className="text-xs text-gray-500 mt-1">Melhor: {turmaSummary.melhor.media}</p>
                </div>
              </Card>
              <Card className="px-5 py-5">
                <div className="text-center">
                  <p className="text-2xl font-bold text-danger">{turmaSummary.pior.student_name}</p>
                  <p className="text-xs text-gray-500 mt-1">Pior: {turmaSummary.pior.media}</p>
                </div>
              </Card>
            </div>
          )}
          <Card className="px-5 py-5">
            <DataTable
              columns={turmaColumns}
              data={turmaAggregated}
              loading={turmaLoading}
              emptyMessage="Nenhum dado encontrado para os filtros selecionados"
            />
          </Card>
        </div>
      )}
    </div>
  );
}

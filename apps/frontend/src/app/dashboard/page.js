'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Card } from '@/components/ui/Card';
import { BarChart } from '@/components/charts/BarChart';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { Badge } from '@/components/ui/Badge';
import { PageHeader } from '@/components/ui/PageHeader';
import { StatCard } from '@/components/ui/StatCard';
import { formatDate, formatDateTime } from '@/lib/utils';
import {
  UserCheck,
  Users,
  GraduationCap,
  FileText,
  Calendar,
  Bell,
  Video,
  TrendingUp,
} from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [grades, setGrades] = useState([]);
  const [onlineClasses, setOnlineClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const [statsData, gradesData, onlineData] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/grades').catch(() => []),
          api.get('/online-classes').catch(() => []),
        ]);
        setStats(statsData);
        setGrades(Array.isArray(gradesData) ? gradesData : []);
        setOnlineClasses(Array.isArray(onlineData) ? onlineData : []);
      } catch (err) {
        setError(err.message || 'Erro ao carregar dados');
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  const chartData = (() => {
    if (!grades.length) return { labels: [], data: [] };
    const subjectMap = {};
    grades.forEach((g) => {
      const name = g.subject_name || 'Outros';
      if (!subjectMap[name]) subjectMap[name] = { sum: 0, count: 0 };
      subjectMap[name].sum += parseFloat(g.score) || 0;
      subjectMap[name].count += 1;
    });
    const labels = Object.keys(subjectMap);
    const data = labels.map((l) => Number((subjectMap[l].sum / subjectMap[l].count).toFixed(1)));
    return { labels, data };
  })();

  const upcomingOnlineClasses = onlineClasses
    .filter((oc) => new Date(oc.scheduled_at) >= new Date())
    .slice(0, 5);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <LoadingSpinner size="xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto">
        <EmptyState icon={TrendingUp} title="Erro ao carregar dashboard" description={error} />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      <PageHeader eyebrow="Visão geral" title="Dashboard" description="Acompanhe os principais indicadores da escola." />

      {/* Cards de resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          label="Total de Alunos"
          value={stats?.total_students || 0}
          icon={UserCheck}
          tone="primary"
        />
        <StatCard
          label="Total de Turmas"
          value={stats?.total_classes || 0}
          icon={Users}
          tone="success"
        />
        <StatCard
          label="Total de Professores"
          value={stats?.total_teachers || 0}
          icon={GraduationCap}
          tone="info"
        />
        <StatCard
          label="Avaliações Pendentes"
          value={stats?.pending_assessments || 0}
          icon={FileText}
          tone="warning"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Gráfico de barras */}
        <div className="lg:col-span-2">
          <Card title="Desempenho por Disciplina" icon={TrendingUp} className="px-4">
            {chartData.labels.length > 0 ? (
              <BarChart data={chartData.data} labels={chartData.labels} title="Média por Disciplina" />
            ) : (
              <div className="h-64 flex items-center justify-center">
                <EmptyState title="Sem dados de notas" description="Nenhuma nota registrada ainda." />
              </div>
            )}
          </Card>
        </div>

        {/* Próximas Avaliações */}
        <div className="lg:col-span-1">
          <Card title="Próximas Avaliações" icon={Calendar} className="px-4">
            <div className="space-y-4">
              {stats?.upcoming_assessments?.length > 0 ? (
                stats.upcoming_assessments.map((a) => (
                  <div key={a.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                    <div className="p-2 rounded-lg bg-primary/10 text-primary">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate">{a.title}</p>
                      <p className="text-xs text-gray-500">
                        {a.subject_name} â€¢ {a.class_name}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {formatDate(a.due_date)}
                      </p>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState title="Nenhuma avaliação" description="Não há avaliações agendadas." />
              )}
            </div>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Avisos Recentes */}
        <Card title="Avisos Recentes" icon={Bell} className="px-4">
          <div className="space-y-4">
            {stats?.recent_announcements?.length > 0 ? (
              stats.recent_announcements.map((ann) => (
                <div key={ann.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="p-2 rounded-lg bg-orange-50 text-orange-600">
                    <Bell className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{ann.title}</p>
                    <p className="text-xs text-gray-500 truncate">{ann.content}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="info" size="sm">{ann.author_name || 'Sistema'}</Badge>
                      <span className="text-xs text-gray-400">{formatDate(ann.created_at)}</span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState title="Nenhum aviso" description="Não há avisos recentes." />
            )}
          </div>
        </Card>

        {/* Aulas Online Agendadas */}
        <Card title="Aulas Online Agendadas" icon={Video} className="px-4">
          <div className="space-y-4">
            {upcomingOnlineClasses.length > 0 ? (
              upcomingOnlineClasses.map((oc) => (
                <div key={oc.id} className="flex items-start gap-3 p-3 rounded-lg bg-gray-50">
                  <div className="p-2 rounded-lg bg-purple-50 text-purple-600">
                    <Video className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{oc.title}</p>
                    <p className="text-xs text-gray-500">
                      {oc.subject_name} â€¢ {oc.class_name}
                    </p>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="info" size="sm">{oc.teacher_name}</Badge>
                      <span className="text-xs text-gray-400">
                        {formatDateTime(oc.scheduled_at)}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <EmptyState title="Nenhuma aula online" description="Não há aulas online agendadas." />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

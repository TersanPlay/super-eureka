'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import {
  GraduationCap,
  LayoutDashboard,
  Users,
  UserCheck,
  BookOpen,
  ClipboardList,
  FileText,
  BarChart3,
  FolderOpen,
  Video,
  Bell,
  MessageSquare,
  PieChart,
  Settings,
  Palette,
  KeyRound,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { classNames } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';

const menuItems = [
  // Visão Geral
  { key: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, category: 'Visão Geral' },
  
  // Acadêmico
  { key: '/dashboard/turmas', label: 'Turmas', icon: Users, category: 'Acadêmico' },
  { key: '/dashboard/alunos', label: 'Alunos', icon: UserCheck, category: 'Acadêmico' },
  { key: '/dashboard/professores', label: 'Professores', icon: GraduationCap, category: 'Acadêmico' },
  { key: '/dashboard/disciplinas', label: 'Disciplinas', icon: BookOpen, category: 'Acadêmico' },
  
  // Pedagógico
  { key: '/dashboard/planejamento', label: 'Planejamento', icon: ClipboardList, category: 'Pedagógico' },
  { key: '/dashboard/avaliacoes', label: 'Avaliações', icon: FileText, category: 'Pedagógico' },
  { key: '/dashboard/faltas-notas', label: 'Faltas e Notas', icon: BarChart3, category: 'Pedagógico' },
  { key: '/dashboard/trabalhos', label: 'Trabalhos', icon: FolderOpen, category: 'Pedagógico' },
  { key: '/dashboard/aula-online', label: 'Aula Online', icon: Video, category: 'Pedagógico' },
  
  // Gestão
  { key: '/dashboard/relatorios', label: 'Relatórios', icon: PieChart, category: 'Gestão' },
  { key: '/dashboard/avisos', label: 'Avisos', icon: Bell, category: 'Gestão' },
  { key: '/dashboard/mensagens', label: 'Mensagens', icon: MessageSquare, category: 'Gestão' },
  { key: '/dashboard/usuarios', label: 'Usuários', icon: UserCheck, category: 'Gestão', permission: 'manage_users' },
  { key: '/dashboard/recuperacao', label: 'Códigos de Recuperação', icon: KeyRound, category: 'Gestão' },
  { key: '/dashboard/configuracoes', label: 'Configurações', icon: Settings, category: 'Gestão' },
  { key: '/dashboard/design-system', label: 'Design System', icon: Palette, category: 'Gestão', adminOnly: true },
];

export function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const pathname = usePathname();
  const { user, hasPermission } = useAuth();
  const visibleMenuItems = menuItems.filter((item) => (
    (!item.adminOnly || ['admin', 'coordenacao'].includes(user?.role))
    && (!item.permission || user?.role === 'admin' || hasPermission(item.permission))
  ));

  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  return (
    <>
      {/* Overlay mobile */}
      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={onMobileClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={classNames(
          'fixed top-0 left-0 z-50 h-full bg-secondary text-white flex flex-col transition-all duration-300 shadow-[8px_0_32px_rgba(10,35,33,0.12)]',
          collapsed ? 'w-20' : 'w-64',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-white/10 flex-shrink-0">
          <Link href="/dashboard" className="flex items-center gap-3 overflow-hidden">
                <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-primary flex items-center justify-center shadow-md shadow-teal-950/20">
              <GraduationCap className="w-6 h-6 text-white" />
            </div>
            {!collapsed && (
              <div className="whitespace-nowrap">
                <span className="font-bold text-lg tracking-tight">SGE</span>
              </div>
            )}
          </Link>
          <button
            onClick={onMobileClose}
            className="lg:hidden p-1.5 rounded-lg hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
          <button
            onClick={onToggle}
            className="hidden lg:flex p-1.5 rounded-lg hover:bg-white/10"
          >
            {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        </div>

        {/* Menu Items */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {visibleMenuItems.map((item, index) => {
            const isActive = pathname === item.key || (item.key !== '/dashboard' && pathname?.startsWith(item.key + '/'));
            const Icon = item.icon;
            const showCategory = index === 0 || visibleMenuItems[index - 1].category !== item.category;
            
            return (
              <div key={item.key}>
                {showCategory && !collapsed && (
                  <div className="px-3 pt-4 pb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    {item.category}
                  </div>
                )}
                <Link
                  href={item.key}
                  onClick={onMobileClose}
                  className={classNames(
                    'flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200',
                    isActive
                      ? 'bg-primary text-white shadow-md shadow-teal-950/20'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  )}
                  title={collapsed ? item.label : undefined}
                >
                  <Icon className="w-5 h-5 flex-shrink-0" />
                  {!collapsed && <span className="whitespace-nowrap">{item.label}</span>}
                </Link>
              </div>
            );
          })}
        </nav>

        {/* Footer */}
        {!collapsed && (
          <div className="px-4 py-3 border-t border-white/10 text-xs text-gray-400 text-center">
            Sistema de Gestão Escolar
          </div>
        )}
      </aside>
    </>
  );
}

'use client';

import { useAuth } from '@/contexts/AuthContext';
import contracts from '@pj-02/contracts';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import LoadingSpinner from '@/components/ui/LoadingSpinner';

const { USER_ROLES } = contracts;

/**
 * Componente para proteger rotas baseado em permissões
 * 
 * Uso:
 * <RequirePermission permission="manage_users">
 *   <MeuComponente />
 * </RequirePermission>
 */
export function RequirePermission({ permission, children, fallback }) {
  const { user, loading, hasPermission } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Admin sempre tem acesso
  if (user.role === USER_ROLES.ADMIN) {
    return <>{children}</>;
  }

  // Verificar permissão
  if (!hasPermission(permission)) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Acesso Negado</h2>
        <p className="text-gray-600">
          Você não tem permissão para acessar esta seção.
        </p>
        <p className="text-gray-500 text-sm mt-2">
          Entre em contato com o administrador do sistema.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * Componente para proteger rotas baseado em role
 * 
 * Uso:
 * <RequireRole roles={['admin', 'coordenacao']}>
 *   <MeuComponente />
 * </RequireRole>
 */
export function RequireRole({ roles, children, fallback }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      router.push('/');
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <LoadingSpinner size="lg" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  // Verificar se o role do usuário está na lista de roles permitidos
  if (!roles.includes(user.role)) {
    if (fallback) {
      return <>{fallback}</>;
    }

    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-center">
        <div className="text-6xl mb-4">🔒</div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">Acesso Negado</h2>
        <p className="text-gray-600">
          Seu perfil de usuário não tem acesso a esta seção.
        </p>
        <p className="text-gray-500 text-sm mt-2">
          Perfis permitidos: {roles.join(', ')}
        </p>
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * Hook para verificar permissões programaticamente
 * 
 * Uso:
 * const { can, canAny, canAll } = usePermissions();
 * if (can('manage_users')) { ... }
 */
export function usePermissions() {
  const { user, hasPermission, permissions } = useAuth();

  const can = (permission) => {
    if (!user) return false;
    if (user.role === USER_ROLES.ADMIN) return true;
    return hasPermission(permission);
  };

  const canAny = (permissionList) => {
    if (!user) return false;
    if (user.role === USER_ROLES.ADMIN) return true;
    return permissionList.some(perm => hasPermission(perm));
  };

  const canAll = (permissionList) => {
    if (!user) return false;
    if (user.role === USER_ROLES.ADMIN) return true;
    return permissionList.every(perm => hasPermission(perm));
  };

  return { can, canAny, canAll, user, permissions };
}

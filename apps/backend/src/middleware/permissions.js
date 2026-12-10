const db = require('../database/connection');
const { ROLE_HIERARCHY, USER_ROLES } = require('@pj-02/contracts');

/**
 * Middleware para verificar permissões granulares baseadas no role do usuário
 * Verifica no banco de dados se o role do usuário tem permissão para a ação solicitada
 * 
 * Uso:
 * router.get('/rota', checkPermission('manage_users'), (req, res) => { ... });
 */
function checkPermission(permission) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    try {
      // Verificar se o usuário é admin (acesso total)
      if (req.user.role === USER_ROLES.ADMIN) {
        return next();
      }

      // Buscar permissão no banco de dados
      const perm = db.prepare(
        'SELECT allowed FROM role_permissions WHERE role = ? AND permission = ?'
      ).get(req.user.role, permission);

      // Se não encontrar a permissão, negar acesso
      if (!perm) {
        return res.status(403).json({ 
          error: 'Permissão não configurada para este perfil',
          permission: permission,
          role: req.user.role 
        });
      }

      // Verificar se a permissão está habilitada
      if (perm.allowed === 0) {
        return res.status(403).json({ 
          error: 'Acesso negado - permissão insuficiente',
          permission: permission,
          role: req.user.role 
        });
      }

      // Permissão concedida
      next();
    } catch (err) {
      console.error('Erro ao verificar permissão:', err);
      return res.status(500).json({ error: 'Erro interno ao verificar permissões' });
    }
  };
}

/**
 * Middleware para verificar múltiplas permissões
 * O usuário precisa ter pelo menos UMA das permissões listadas
 * 
 * Uso:
 * router.get('/rota', checkAnyPermission(['manage_users', 'view_users']), (req, res) => { ... });
 */
function checkAnyPermission(permissions) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    try {
      // Admin tem acesso total
      if (req.user.role === USER_ROLES.ADMIN) {
        return next();
      }

      // Verificar cada permissão
      for (const permission of permissions) {
        const perm = db.prepare(
          'SELECT allowed FROM role_permissions WHERE role = ? AND permission = ?'
        ).get(req.user.role, permission);

        if (perm && perm.allowed === 1) {
          return next(); // Pelo menos uma permissão concedida
        }
      }

      // Nenhuma permissão concedida
      return res.status(403).json({ 
        error: 'Acesso negado - nenhuma das permissões requeridas',
        required_permissions: permissions,
        role: req.user.role 
      });
    } catch (err) {
      console.error('Erro ao verificar permissões:', err);
      return res.status(500).json({ error: 'Erro interno ao verificar permissões' });
    }
  };
}

/**
 * Middleware para verificar se o usuário pode acessar recursos de um perfil específico
 * Útil para verificar se um usuário pode gerenciar outro usuário
 * 
 * Uso:
 * router.put('/users/:id', checkRoleHierarchy(), (req, res) => { ... });
 */
function checkRoleHierarchy() {
  const hierarchy = ROLE_HIERARCHY;

  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }

    const userLevel = hierarchy[req.user.role] || 0;
    
    // Se está tentando acessar outro usuário (pelo ID na rota)
    if (req.params.id) {
      const db = require('../database/connection');
      const targetUser = db.prepare('SELECT role FROM users WHERE id = ?').get(req.params.id);
      
      if (targetUser) {
        const targetLevel = hierarchy[targetUser.role] || 0;
        
        // Admin pode gerenciar todos
        if (req.user.role === USER_ROLES.ADMIN) {
          return next();
        }
        
        // Usuário só pode gerenciar perfis de nível inferior
        if (userLevel <= targetLevel) {
          return res.status(403).json({ 
            error: 'Acesso negado - você não pode gerenciar este perfil' 
          });
        }
      }
    }

    next();
  };
}

// Deny by default when a protected route has not been explicitly authorized.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !req.user.role) {
      return res.status(401).json({ error: 'Usuário não autenticado' });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Acesso negado' });
    }
    return next();
  };
}

/**
 * Helper para obter todas as permissões de um role
 */
function getRolePermissions(role) {
  try {
    const permissions = db.prepare(
      'SELECT permission, allowed FROM role_permissions WHERE role = ?'
    ).all(role);

    const result = {};
    permissions.forEach(perm => {
      result[perm.permission] = perm.allowed === 1;
    });

    return result;
  } catch (err) {
    console.error('Erro ao obter permissões do role:', err);
    return {};
  }
}

/**
 * Helper para verificar programaticamente se um role tem uma permissão
 */
function hasPermission(role, permission) {
  if (role === USER_ROLES.ADMIN) return true;

  try {
    const perm = db.prepare(
      'SELECT allowed FROM role_permissions WHERE role = ? AND permission = ?'
    ).get(role, permission);

    return perm ? perm.allowed === 1 : false;
  } catch (err) {
    console.error('Erro ao verificar permissão:', err);
    return false;
  }
}

module.exports = { 
  checkPermission, 
  checkAnyPermission, 
  checkRoleHierarchy,
  requireRole,
  getRolePermissions,
  hasPermission
};

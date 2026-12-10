'use client';

import { cva } from 'class-variance-authority';
import PropTypes from 'prop-types';
import { classNames } from '@/lib/utils';

/**
 * Badge - Componente de etiqueta com variantes
 * 
 * @example
 * <Badge variant="success">Ativo</Badge>
 * <Badge variant="danger" size="sm">Urgente</Badge>
 */

const badgeVariants = cva(
  "inline-flex items-center rounded-full border font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "bg-blue-100 text-blue-800 border-blue-200",
        success: "bg-green-100 text-green-800 border-green-200",
        warning: "bg-yellow-100 text-yellow-800 border-yellow-200",
        danger: "bg-red-100 text-red-800 border-red-200",
        info: "bg-blue-100 text-blue-800 border-blue-200",
        neutral: "bg-gray-100 text-gray-700 border-gray-200",
      },
      size: {
        sm: "px-2 py-0.5 text-xs",
        md: "px-2.5 py-1 text-xs",
        lg: "px-3 py-1 text-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "md",
    },
  }
)

export function Badge({ variant, size, className, children, ...props }) {
  return (
    <span
      className={classNames(badgeVariants({ variant, size }), className)}
      {...props}
    >
      {children}
    </span>
  );
}

Badge.propTypes = {
  variant: PropTypes.oneOf(['default', 'success', 'warning', 'danger', 'info', 'neutral']),
  size: PropTypes.oneOf(['sm', 'md', 'lg']),
  className: PropTypes.string,
  children: PropTypes.node.isRequired,
};

export { badgeVariants };

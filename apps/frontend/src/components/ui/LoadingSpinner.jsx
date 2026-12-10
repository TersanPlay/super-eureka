'use client';

import PropTypes from 'prop-types';
import { classNames } from '@/lib/utils';

/**
 * LoadingSpinner - Indicador de carregamento
 * 
 * @example
 * <LoadingSpinner size="md" color="blue" />
 * <LoadingSpinner size="lg" fullScreen />
 */
export function LoadingSpinner({ 
  size = 'md', 
  className,
  color = 'blue',
  fullScreen = false,
  label = 'Carregando...',
  showLabel = false 
}) {
  const sizes = {
    xs: 'w-3 h-3',
    sm: 'w-4 h-4',
    md: 'w-6 h-6',
    lg: 'w-8 h-8',
    xl: 'w-12 h-12',
  };

  const colors = {
    blue: 'text-blue-600',
    gray: 'text-gray-600',
    white: 'text-white',
    red: 'text-red-600',
    green: 'text-green-600',
  };

  const spinner = (
    <div className={classNames('inline-block animate-spin', sizes[size], colors[color], className)}>
      <svg
        className="w-full h-full"
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          className="opacity-75"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
    </div>
  );

  if (fullScreen) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-sm">
        <div className="flex flex-col items-center gap-3">
          {spinner}
          {showLabel && <p className="text-sm text-gray-600">{label}</p>}
        </div>
      </div>
    );
  }

  if (showLabel) {
    return (
      <div className="flex flex-col items-center gap-2">
        {spinner}
        <p className="text-sm text-gray-600">{label}</p>
      </div>
    );
  }

  return spinner;
}

LoadingSpinner.propTypes = {
  size: PropTypes.oneOf(['xs', 'sm', 'md', 'lg', 'xl']),
  className: PropTypes.string,
  color: PropTypes.oneOf(['blue', 'gray', 'white', 'red', 'green']),
  fullScreen: PropTypes.bool,
  label: PropTypes.string,
  showLabel: PropTypes.bool,
};

'use client';

import PropTypes from 'prop-types';
import {
  Select as SelectShadcn,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './Select-base';
import { classNames } from '@/lib/utils';

/**
 * Select - Componente de seleção compatível com API antiga e shadcn/ui
 * 
 * @example
 * // API antiga (compatibilidade)
 * <Select options={[{ value: '1', label: 'Opção 1' }]} onChange={(e) => console.log(e.target.value)} />
 * 
 * // API shadcn avançada
 * <Select onValueChange={(value) => console.log(value)}>
 *   <SelectItem value="1">Opção 1</SelectItem>
 * </Select>
 */
export function Select({ 
  label, 
  options = [], 
  error, 
  className,
  placeholder = 'Selecione uma opção',
  value,
  onChange,
  onValueChange,
  disabled = false,
  children,
  required = false,
  ...props 
}) {
  // Se tem children, usa API shadcn avançada
  if (children) {
    return (
      <SelectShadcn value={value} onValueChange={onValueChange || onChange} disabled={disabled} {...props}>
        {children}
      </SelectShadcn>
    );
  }

  // API antiga com options
  const handleChange = (newValue) => {
    if (onChange) {
      // Se onChange espera um event (API antiga), cria um fake event
      if (onChange.length > 0 && typeof onChange === 'function') {
        const fakeEvent = { target: { value: newValue } };
        onChange(fakeEvent);
      } else {
        onValueChange?.(newValue);
      }
    }
  };

  // Filtrar options com value vazio (shadcn não permite)
  const validOptions = options.filter(opt => opt.value !== '' && opt.value !== undefined && opt.value !== null);

  return (
    <div className={classNames('w-full', className)}>
      {label && (
        <label className="block text-sm font-medium text-gray-700 mb-1.5">
          {label}
          {required && <span className="text-red-500 ml-1">*</span>}
        </label>
      )}
      <SelectShadcn value={value} onValueChange={handleChange} disabled={disabled} required={required} {...props}>
        <SelectTrigger className={error ? 'border-red-500 focus:ring-red-500' : ''}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {validOptions.map((opt) => (
            <SelectItem key={opt.value} value={String(opt.value)}>
              {opt.label}
            </SelectItem>
          ))}
        </SelectContent>
      </SelectShadcn>
      {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
    </div>
  );
}

Select.propTypes = {
  label: PropTypes.string,
  options: PropTypes.arrayOf(
    PropTypes.shape({
      value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      label: PropTypes.string.isRequired,
    })
  ),
  error: PropTypes.string,
  className: PropTypes.string,
  placeholder: PropTypes.string,
  value: PropTypes.string,
  onChange: PropTypes.func,
  onValueChange: PropTypes.func,
  disabled: PropTypes.bool,
  children: PropTypes.node,
  required: PropTypes.bool,
};

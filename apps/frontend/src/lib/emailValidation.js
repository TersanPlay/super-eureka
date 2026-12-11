'use client';

import { useEffect, useMemo, useState } from 'react';
import apiFetch from '@/lib/api';

const BASIC_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function useEmailValidation(value, { enabled = true, checkDuplicate = true, excludeUserId, excludeTeacherId, allowProfessorLink = false } = {}) {
  const email = normalizeEmail(value);
  const [validationState, setValidationState] = useState({ email: '', result: null, checking: false, requestError: '' });
  const [retryKey, setRetryKey] = useState(0);
  const localError = useMemo(() => email && !BASIC_EMAIL.test(email) ? 'Confira o formato do endereço de email.' : '', [email]);

  useEffect(() => {
    let active = true;
    if (!enabled || !email || localError) return () => { active = false; };

    const timer = setTimeout(async () => {
      setValidationState({ email, result: null, checking: true, requestError: '' });
      try {
        const next = await apiFetch('/auth/validate-email', {
          method: 'POST',
          body: JSON.stringify({ email, checkDuplicate, excludeUserId, excludeTeacherId, allowProfessorLink }),
        });
        if (active) setValidationState({ email, result: next, checking: false, requestError: '' });
      } catch (error) {
        if (active) setValidationState({ email, result: null, checking: false, requestError: error.message || 'Não foi possível verificar o domínio agora.' });
      }
    }, 550);

    return () => { active = false; clearTimeout(timer); };
  }, [email, enabled, checkDuplicate, excludeUserId, excludeTeacherId, allowProfessorLink, localError, retryKey]);

  const currentState = validationState.email === email ? validationState : null;
  return {
    result: currentState?.result || null,
    checking: Boolean(enabled && !localError && currentState?.checking),
    localError,
    requestError: currentState?.requestError || '',
    retry: () => setRetryKey((key) => key + 1),
  };
}

export function EmailValidationMessage({ value, onApplySuggestion, checkDuplicate = true, excludeUserId, excludeTeacherId, allowProfessorLink = false, className = '' }) {
  const { result, checking, localError, requestError, retry } = useEmailValidation(value, {
    checkDuplicate, excludeUserId, excludeTeacherId, allowProfessorLink,
  });
  const message = localError || requestError || result?.error || result?.warning || '';
  if (!message && !checking) return null;

  const tone = localError || requestError || result?.error ? 'warning' : 'info';
  return (
    <div className={`mt-1.5 text-sm leading-5 ${tone === 'warning' ? 'text-amber-800' : 'text-muted-foreground'} ${className}`}>
      {checking ? <p role="status">Verificando domínio e disponibilidade...</p> : <p role={tone === 'warning' ? 'alert' : 'status'}>{message}</p>}
      {!checking && result?.suggestion && onApplySuggestion && (
        <button type="button" className="mt-1 font-semibold text-primary underline underline-offset-2" onClick={() => onApplySuggestion(result.suggestion)}>
          Usar {result.suggestion}
        </button>
      )}
      {!checking && (requestError || (result?.dnsVerified === false && !result.valid)) && (
        <button type="button" className="mt-1 block font-semibold underline underline-offset-2" onClick={retry}>
          Tentar novamente
        </button>
      )}
    </div>
  );
}

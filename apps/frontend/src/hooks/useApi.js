'use client';

import { useState, useCallback } from 'react';
import { api } from '@/lib/api';

export function useApi() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const request = useCallback(async (method, url, body = null) => {
    setLoading(true);
    setError(null);
    try {
      const result = body ? await api[method](url, body) : await api[method](url);
      setData(result);
      return result;
    } catch (err) {
      setError(err.message || 'Erro inesperado');
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const get = useCallback((url) => request('get', url), [request]);
  const post = useCallback((url, body) => request('post', url, body), [request]);
  const put = useCallback((url, body) => request('put', url, body), [request]);
  const del = useCallback((url) => request('delete', url), [request]);

  const reset = useCallback(() => {
    setData(null);
    setError(null);
    setLoading(false);
  }, []);

  return { loading, error, data, get, post, put, delete: del, reset };
}

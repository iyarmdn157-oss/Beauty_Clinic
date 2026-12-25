import { useCallback, useEffect, useState } from 'react';
import api, { errMsg } from './api';

/** Ambil data dari API: const { data, loading, error, reload } = useFetch('/public/treatments') */
export function useFetch(url, deps = []) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData((await api.get(url)).data);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, ...deps]);
  useEffect(() => { load(); }, [load]);
  return { data, loading, error, reload: load };
}

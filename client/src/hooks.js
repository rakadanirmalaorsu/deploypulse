import { useCallback, useEffect, useState } from 'react';
import { getErrorMessage, servicesApi } from './api/client';

/** Loads data with `fetcher` whenever `deps` change; returns { data, error, loading, reload }. */
export function useLoad(fetcher, deps) {
  const [state, setState] = useState({ data: null, error: '', loading: true });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(fetcher, deps);
  const reload = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: '' }));
    try {
      setState({ data: await load(), error: '', loading: false });
    } catch (err) {
      setState((s) => ({ ...s, error: getErrorMessage(err), loading: false }));
    }
  }, [load]);
  useEffect(() => { reload(); }, [reload]);
  return { ...state, reload };
}

/** The user's services, used to fill dropdowns. */
export function useServices() {
  return useLoad(async () => (await servicesApi.list()).data.data, []);
}

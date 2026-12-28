import { useCallback, useEffect, useState } from 'react';
import { api } from '../api.js';

// Loads one page of a server-side list, with debounced search.
export function useList(path, filters = {}) {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ q: '', page: 1 });
  const [state, setState] = useState({ loading: true });
  const [version, setVersion] = useState(0);
  const params = new URLSearchParams({ ...filters, ...query }).toString();

  useEffect(() => {
    const timer = setTimeout(
      () => setQuery((current) => (current.q === search ? current : { q: search, page: 1 })),
      300,
    );
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let stale = false;
    setState((current) => ({ ...current, loading: true, error: null }));
    api(`${path}?${params}`)
      .then((data) => !stale && setState({ loading: false, data }))
      .catch((error) => !stale && setState({ loading: false, error: error.message }));
    return () => {
      stale = true;
    };
  }, [path, params, version]);

  const setPage = useCallback((page) => setQuery((current) => ({ ...current, page })), []);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return { ...state, search, setSearch, setPage, reload };
}

import { useEffect, useState } from 'react';
import { api } from '../api.js';

// Chooses one record from a server-side list: type to search, then select.
export default function Picker({ label, path, value, current, toOption, onChange, error, emptyLabel }) {
  const [search, setSearch] = useState('');
  const [state, setState] = useState({ loading: true, options: [] });
  const [chosen, setChosen] = useState(current ?? null);

  useEffect(() => {
    let stale = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    const timer = setTimeout(() => {
      api(`${path}?${new URLSearchParams({ q: search, limit: 20, activeOnly: 'true' })}`)
        .then(({ items }) => !stale && setState({ loading: false, options: items.map(toOption) }))
        .catch((e) => !stale && setState({ loading: false, options: [], error: e.message }));
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
    // toOption only shapes the results.
  }, [path, search]);

  // The chosen record stays listed even when the search no longer matches it.
  const options =
    chosen && !state.options.some((o) => o.id === chosen.id) ? [chosen, ...state.options] : state.options;

  const select = (id) => {
    const option = options.find((o) => o.id === id);
    setChosen(option ?? null);
    onChange(id, option);
  };

  return (
    <div className="field" role="group" aria-label={label}>
      <span>{label}</span>
      <input
        type="search"
        placeholder="Type to search"
        aria-label={`Search ${label.toLowerCase()}`}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        // Enter must not submit the whole form while searching.
        onKeyDown={(e) => e.key === 'Enter' && e.preventDefault()}
      />
      <select aria-label={label} value={value} onChange={(e) => select(e.target.value)}>
        <option value="">{state.loading ? 'Loading…' : (emptyLabel ?? 'Choose…')}</option>
        {options.map((option) => (
          <option key={option.id} value={option.id}>
            {option.label}
          </option>
        ))}
      </select>
      {!state.loading && !state.error && state.options.length === 0 && <small>No matches.</small>}
      {(state.error || error) && <small className="error-text">{state.error || error}</small>}
    </div>
  );
}

export const patientOption = (p) => ({ id: p.id, label: `${p.fullName} (${p.patientNumber})` });
export const doctorOption = (d) => ({ id: d.id, label: `${d.fullName} (${d.specialization})` });
export const medicineOption = (m) => ({ id: m.id, label: `${m.name} ${m.strength} (${m.form})` });
export const labTestOption = (t) => ({ id: t.id, label: `${t.name} (${t.sampleType})` });
export const departmentOption = (d) => ({ id: d.id, label: d.name });
export const employeeOption = (e) => ({
  id: e.id,
  label: `${e.fullName} (${e.employeeNumber})`,
  department: e.department,
});

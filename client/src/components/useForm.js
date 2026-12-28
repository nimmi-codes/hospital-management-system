import { useState } from 'react';

export function useForm(initial) {
  const [form, setForm] = useState(initial);
  const set = (name, value) => setForm((current) => ({ ...current, [name]: value }));
  const bind = (name) => ({ value: form[name], onChange: (e) => set(name, e.target.value) });
  return { form, set, bind };
}

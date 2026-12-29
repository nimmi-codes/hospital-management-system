import { useState } from 'react';
import Modal from './Modal.jsx';

// A form in a dialog that shows the server's validation errors.
export default function FormModal({ title, submitLabel = 'Save', wide, onSubmit, onClose, children }) {
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      await onSubmit();
    } catch (failure) {
      setErrors({ form: failure.message, ...failure.fields });
      setBusy(false);
    }
  };

  return (
    <Modal title={title} wide={wide} onClose={onClose}>
      <form onSubmit={submit} noValidate>
        {errors.form && (
          <p className="alert" role="alert">
            {errors.form}
          </p>
        )}
        {children(errors)}
        <div className="actions">
          <button type="button" className="secondary" onClick={onClose}>
            Cancel
          </button>
          <button disabled={busy}>{busy ? 'Saving…' : submitLabel}</button>
        </div>
      </form>
    </Modal>
  );
}

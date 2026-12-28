import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import PatientForm from '../components/PatientForm.jsx';
import ResourcePage from '../components/ResourcePage.jsx';
import { capitalise } from '../format.js';

export default function Patients() {
  const canManage = useAuth().user.permissions.includes('patients:manage');

  return (
    <ResourcePage
      title="Patients"
      path="/patients"
      newLabel={canManage && 'Add patient'}
      searchPlaceholder="Search by patient number, name or phone"
      columns={[
        { label: 'Number', render: (p) => p.patientNumber },
        { label: 'Name', render: (p) => p.fullName },
        { label: 'Date of birth', render: (p) => p.dateOfBirth },
        { label: 'Gender', render: (p) => capitalise(p.gender) },
        { label: 'Phone', render: (p) => p.phone },
      ]}
      rowActions={(item, open) => (
        <>
          <Link className="button-link" to={`/patients/${item.id}`}>
            View History
          </Link>
          {canManage && (
            <button className="secondary" onClick={() => open('edit', item)}>
              Edit
            </button>
          )}
        </>
      )}
      renderDialog={({ item }, onSaved, onClose) => (
        <PatientForm
          patient={item}
          onSaved={(patient) =>
            onSaved(item ? 'Patient updated.' : `Patient registered. Patient number: ${patient.patientNumber}`)
          }
          onClose={onClose}
        />
      )}
    />
  );
}

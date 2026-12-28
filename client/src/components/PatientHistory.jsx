import { Empty } from './States.jsx';

// View History. Later phases add appointments, medical records, lab, pharmacy
// and admissions here.
export default function PatientHistory() {
  return (
    <section className="section">
      <h2>View History</h2>
      <Empty>No history yet.</Empty>
    </section>
  );
}

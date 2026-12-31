import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth/AuthContext.jsx';
import LabResult from '../components/LabResult.jsx';
import { ErrorState, Loading } from '../components/States.jsx';
import { capitalise, formatDate, formatDateTime, formatRange } from '../format.js';

// Results of the tests that were requested together. Only the report is printed.
export default function LabReport() {
  const { orderId } = useParams();
  const { user, timezone } = useAuth();
  const [state, setState] = useState({ loading: true });

  const load = useCallback(() => {
    let stale = false;
    setState({ loading: true });
    api(`/lab/reports/${orderId}`)
      .then(({ report }) => !stale && setState({ report }))
      .catch((error) => !stale && setState({ error: error.message }));
    return () => {
      stale = true;
    };
  }, [orderId]);
  useEffect(load, [load]);

  if (state.loading) return <Loading />;
  if (state.error) return <ErrorState message={state.error} onRetry={load} />;
  const { patient, requestedBy, requestedAt, tests, pendingTests } = state.report;
  const time = (value) => formatDateTime(value, timezone);
  const corrected = tests.filter((test) => test.earlierResults.length > 0);

  return (
    <>
      <div className="page-header no-print">
        {user.permissions.includes('patients:view') ? (
          <Link to={`/patients/${patient.id}`}>← Patient history</Link>
        ) : (
          <Link to="/laboratory">← Laboratory</Link>
        )}
        <button onClick={() => window.print()}>Print report</button>
      </div>

      <article className="card report">
        <h1>Laboratory Report</h1>
        <dl className="details">
          <dt>Patient</dt>
          <dd>
            {patient.fullName} ({patient.patientNumber})
          </dd>
          <dt>Date of birth</dt>
          <dd>{formatDate(patient.dateOfBirth, { day: 'numeric', month: 'long', year: 'numeric' })}</dd>
          <dt>Gender</dt>
          <dd>{capitalise(patient.gender)}</dd>
          <dt>Requested</dt>
          <dd>
            {time(requestedAt)} by {requestedBy}
          </dd>
        </dl>

        <h2>Results</h2>
        <table>
          <thead>
            <tr>
              <th>Test</th>
              <th>Result</th>
              <th>Normal range</th>
              <th>Remarks</th>
              <th>Sample</th>
              <th>Completed</th>
            </tr>
          </thead>
          <tbody>
            {tests.map((test) => (
              <tr key={test.id}>
                <td data-label="Test">{test.name}</td>
                <td data-label="Result">
                  <LabResult request={test} />
                </td>
                <td data-label="Normal range">{formatRange(test)}</td>
                <td data-label="Remarks">{test.result.remarks || '—'}</td>
                <td data-label="Sample">
                  {test.sampleType}, {time(test.collectedAt)}
                </td>
                <td data-label="Completed">
                  {time(test.result.enteredAt)} by {test.result.enteredBy}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {pendingTests.length > 0 && <p>Still to come: {pendingTests.join(', ')}.</p>}

        {corrected.length > 0 && (
          <>
            <h2>Corrections</h2>
            {corrected.map((test) => {
              const results = [...test.earlierResults, test.result];
              return results.slice(1).map((result, index) => (
                <p key={`${test.id}-${index}`}>
                  {test.name}: <LabResult request={test} result={results[index]} /> was corrected to{' '}
                  <LabResult request={test} result={result} /> on {time(result.enteredAt)} by {result.enteredBy}. Reason:{' '}
                  {result.correctionReason}
                </p>
              ));
            })}
          </>
        )}
        <p className="signature">Signature: ______________________________</p>
      </article>
    </>
  );
}

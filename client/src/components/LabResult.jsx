import { capitalise } from '../format.js';

// A value with its unit, marked when it is outside the normal range.
export default function LabResult({ request, result = request.result }) {
  const outside = result.flag !== 'normal';
  return (
    <span className={outside ? 'flag' : undefined}>
      {result.value} {request.unit}
      {outside && ` (${capitalise(result.flag)})`}
    </span>
  );
}

/** Explains missing start/exit dates — shared by every report rebuilt from the roster history. */
export default function DataGapsNotice({ gaps }: { gaps?: { missingStartDate: number; missingExitDate: number } }) {
  if (!gaps || (!gaps.missingStartDate && !gaps.missingExitDate)) return null;
  const s = (n: number) => (n === 1 ? 'employee has' : 'employees have');
  return (
    <div className="card report-notice">
      {gaps.missingStartDate > 0 && (
        <p>
          <strong>{gaps.missingStartDate}</strong> {s(gaps.missingStartDate)} no start date, so their joining
          isn&apos;t counted. Add start dates in their profiles for accurate figures.
        </p>
      )}
      {gaps.missingExitDate > 0 && (
        <p>
          <strong>{gaps.missingExitDate}</strong> terminated {s(gaps.missingExitDate)} no recorded exit date (no
          completed offboarding), so their exit isn&apos;t counted.
        </p>
      )}
    </div>
  );
}

/** Shown at once while a page loads, so a click always feels instant. */
export default function Loading() {
  return (
    <div className="skeleton-page" aria-busy="true" aria-live="polite">
      <div className="skeleton" style={{ width: 200, height: 32 }} />
      <div className="skeleton" style={{ width: 300, height: 16 }} />
      <div className="skeleton" style={{ height: 120 }} />
      <div className="grid">
        <div className="skeleton" style={{ height: 140 }} />
        <div className="skeleton" style={{ height: 140 }} />
        <div className="skeleton" style={{ height: 140 }} />
      </div>
    </div>
  );
}

/** Skeleton con la silueta de la pantalla del día. */
export function DaySkeleton() {
  return (
    <div className="screen" aria-busy="true">
      <div className="sk sk-strip" />
      <div className="card sk-card">
        <div className="sk sk-ring" />
        <div className="sk sk-line" />
        <div className="sk sk-line short" />
      </div>
      {[0, 1, 2].map((i) => (
        <div className="card sk-card" key={i}>
          <div className="sk sk-line short" />
          <div className="sk sk-line" />
          <div className="sk sk-line" />
        </div>
      ))}
    </div>
  );
}

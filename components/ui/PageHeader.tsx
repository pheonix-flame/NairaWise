export function PageHeader({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-end justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-muted">My money plan</p>
        <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
      </div>
      {right}
    </div>
  );
}

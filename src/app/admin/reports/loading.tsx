export default function Loading() {
  return (
    <div aria-busy="true" aria-label="Loading the report">
      <div className="mb-6 h-9 w-48 animate-pulse rounded-lg bg-char-100" />
      <div className="mb-4 h-12 animate-pulse rounded-xl bg-white" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-xl bg-white" />
        ))}
      </div>
      <div className="mt-4 h-64 animate-pulse rounded-xl bg-white" />
      <p className="mt-4 text-center text-sm text-char-400">Adding up the numbers…</p>
    </div>
  );
}

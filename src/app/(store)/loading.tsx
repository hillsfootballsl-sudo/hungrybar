// Shown the moment a customer taps a link, while the next page loads
export default function Loading() {
  return (
    <div className="mx-auto max-w-[1400px] animate-pulse px-4 pb-28 pt-6 md:px-6" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-2/3 max-w-xs rounded-xl bg-char-100" />
      <div className="mt-3 h-4 w-1/2 max-w-sm rounded-lg bg-char-50" />
      <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="overflow-hidden rounded-3xl border border-char-100 bg-white">
            <div className="aspect-[4/3] bg-char-50" />
            <div className="space-y-2 p-4">
              <div className="h-5 w-3/4 rounded-lg bg-char-100" />
              <div className="h-4 w-full rounded-lg bg-char-50" />
              <div className="h-11 w-full rounded-full bg-char-50" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

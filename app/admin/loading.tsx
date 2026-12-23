// Shown the moment an admin page is opened, while its rows load.
export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="motion-safe:animate-pulse">
      <div className="mb-6 h-6 w-40 rounded bg-gray-200" />
      <div className="rounded-lg border border-gray-200 bg-white">
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} className="flex gap-6 border-b border-gray-100 px-4 py-3 last:border-0">
            <div className="h-4 w-1/3 rounded bg-gray-100" />
            <div className="h-4 w-1/4 rounded bg-gray-100" />
            <div className="ml-auto h-4 w-20 rounded bg-gray-100" />
          </div>
        ))}
      </div>
    </div>
  )
}

// Images next/image may optimize: ours, and public Supabase storage (matches next.config.js remotePatterns).
// Anything else (an image pasted from another site into a description) renders as a plain <img>, so the
// optimizer never becomes an open proxy for arbitrary hosts.
const SUPABASE_PUBLIC = 'https://fkousziwzbnkdkldjper.supabase.co/storage/v1/object/public/'

export function canOptimizeImage(src: string | null | undefined): src is string {
  return (
    !!src && (src.startsWith(SUPABASE_PUBLIC) || (src.startsWith('/') && !src.startsWith('//')))
  )
}

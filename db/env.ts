export const SUPABASE_ENV = process.env.NEXT_PUBLIC_SUPABASE_ENV ?? 'PROD'

export const SUPABASE_URL =
  SUPABASE_ENV === 'PROD'
    ? process.env.NEXT_PUBLIC_SUPABASE_URL
    : process.env.NEXT_PUBLIC_SUPABASE_URL_DEV
export const SUPABASE_ANON_KEY =
  SUPABASE_ENV === 'PROD'
    ? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY_DEV
export const SUPABASE_SERVICE_ROLE_KEY =
  SUPABASE_ENV === 'PROD'
    ? process.env.SUPABASE_SERVICE_ROLE_KEY
    : process.env.SUPABASE_SERVICE_ROLE_KEY_DEV

// supabase-js names the auth cookie after the first label of the URL's hostname
// (sb-<label>-auth-token). Prod is served from the custom domain auth.manifund.org,
// which would rename the cookie to sb-auth-auth-token and sign everyone out, so pin
// the name the project ref gave it. Dev keeps the default.
export const SUPABASE_COOKIE_OPTIONS =
  SUPABASE_ENV === 'PROD' ? { name: 'sb-fkousziwzbnkdkldjper-auth-token' } : undefined

export const SUPABASE_BUCKET_URL =
  process.env.SUPABASE_BUCKET_URL ?? 'https://fkousziwzbnkdkldjper.supabase.co'

export const NEXT_PUBLIC_STRIPE_KEY =
  SUPABASE_ENV === 'PROD'
    ? process.env.NEXT_PUBLIC_STRIPE_LIVE_KEY
    : process.env.NEXT_PUBLIC_STRIPE_TEST_KEY

export const STRIPE_SECRET_KEY =
  SUPABASE_ENV === 'PROD' ? process.env.STRIPE_LIVE_SECRET_KEY : process.env.STRIPE_TEST_SECRET_KEY

export const NEXT_PUBLIC_POSTHOG_KEY = process.env.NEXT_PUBLIC_POSTHOG_KEY
export const NEXT_PUBLIC_POSTHOG_HOST = process.env.NEXT_PUBLIC_POSTHOG_HOST

export function isProd() {
  return SUPABASE_ENV === 'PROD'
}

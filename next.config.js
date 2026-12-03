/** @type {import('next').NextConfig} */

const posthogHost = process.env.NEXT_PUBLIC_POSTHOG_HOST
const posthogAssetsHost = posthogHost?.replace('.i.posthog.com', '-assets.i.posthog.com')

const nextConfig = {
  reactStrictMode: false,
  // Keep Turbopack's compile cache in .next/cache, which Vercel restores between builds (~25s -> ~4s compile)
  experimental: { turbopackFileSystemCacheForBuild: true },
  // The `build` script type-checks with `bun check` instead (~1s vs ~23s for next build's tsc pass);
  // a type error still fails the build
  typescript: { ignoreBuildErrors: true },
  // A package-lock.json in a parent directory otherwise makes Turbopack pick the wrong root
  turbopack: { root: __dirname },
  // PostHog API paths end in '/'; the trailing-slash redirect is re-implemented in proxy.ts
  skipTrailingSlashRedirect: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'fkousziwzbnkdkldjper.supabase.co',
        pathname: '/storage/v1/object/public/avatars/*/*',
      },
      {
        protocol: 'https',
        hostname: 'fkousziwzbnkdkldjper.supabase.co',
        pathname: '/storage/v1/object/public/round-header-images/*',
      },
      {
        protocol: 'https',
        hostname: 'fkousziwzbnkdkldjper.supabase.co',
        pathname: '/storage/v1/object/public/round-header-images/*/*',
      },
      {
        protocol: 'https',
        hostname: 'manifold.markets',
      },
      {
        protocol: 'https',
        hostname: 'imgur.com',
        pathname: '/a/h06lDL9',
      },
    ],
  },
  // Reverse proxy for PostHog so adblockers don't block it
  async rewrites() {
    if (!posthogHost || !posthogAssetsHost) return []

    return [
      {
        source: '/flux/static/:path*',
        destination: `${posthogAssetsHost}/static/:path*`,
      },
      {
        source: '/flux/array/:path*',
        destination: `${posthogAssetsHost}/array/:path*`,
      },
      {
        source: '/flux/:path*',
        destination: `${posthogHost}/:path*`,
      },
    ]
  },
  async redirects() {
    return [
      // Falcon Fund's profile was @falcon-fund until it became a fund (F1)
      { source: '/falcon-fund', destination: '/funds/falcon', permanent: true },
      {
        source: '/essay',
        destination:
          'https://manifoldmarkets.notion.site/Manifund-Essay-Prize-34354492ea7a804dbb44dc4fee8cf82f?source=copy_link',
        permanent: false,
      },
      {
        source: '/surplus',
        destination: 'https://airtable.com/appaxqJfxht7OronH/pag4BXQJgRUkdb6lQ/form',
        permanent: false,
      },
      {
        source: '/discord',
        destination: 'https://discord.com/invite/ZGsDMWSA5Q',
        permanent: false,
      },
      {
        source: '/surplus:star(\\*)',
        destination: 'https://airtable.com/appaxqJfxht7OronH/pag4BXQJgRUkdb6lQ/form',
        permanent: false,
      },
      // The causes list moved under the funds (F10); /causes/<slug> pages stay
      { source: '/causes', destination: '/funds#causes', permanent: false },
    ]
  },
}

module.exports = nextConfig

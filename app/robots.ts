import type { MetadataRoute } from 'next'

const DISALLOW = ['/api/', '/_next/']

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      // Parallel AI's crawler: welcome, but paced. On 1 Dec 2026 it fetched 300-440 pages a minute and helped
      // take the database down. It reads only its own group when there is one, so the disallows are repeated.
      { userAgent: 'ShapBot', allow: '/', disallow: DISALLOW, crawlDelay: 2 },
      { userAgent: '*', allow: '/', disallow: DISALLOW },
    ],
    sitemap: 'https://manifund.org/sitemap.xml',
  }
}

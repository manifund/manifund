import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { getFullProjectBySlug } from '@/db/project'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { ImageResponse } from 'next/og'

// Image metadata
export const alt = 'Project OpenGraph Image'
export const size = {
  width: 1200,
  height: 630,
}

export const contentType = 'image/png'

// Image generation
export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const supabase = await createServerSupabaseClient()
  const project = await getFullProjectBySlug(supabase, slug)
  if (!project) {
    return new Response('Not found', { status: 404 })
  }

  const readexProFont = await readFile(join(process.cwd(), 'public/ReadexPro-Regular.ttf'))

  return new ImageResponse(
    // ImageResponse JSX element
    <div tw="bg-orange-100 w-full h-full flex flex-col items-center justify-center relative">
      <div tw="text-[60px] text-center px-20 mb-6">{project.title}</div>
      <div tw="flex text-[32px] text-gray-600">By {project.profiles.full_name || '<anon>'}</div>
      <div tw="flex flex-row absolute bottom-5 left-5 text-[24px] text-gray-500 items-center">
        <img src="https://manifund.org/Manifox.png" width={32} height={32} tw="mr-2" />
        <span tw="text-orange-500">manifund.org</span>
        /projects/{project.slug}
      </div>
    </div>,
    // ImageResponse options
    {
      // For convenience, we can re-use the exported opengraph-image
      // size config to also set the ImageResponse's width and height.
      ...size,
      fonts: [
        {
          name: 'Readex Pro',
          data: readexProFont,
          style: 'normal',
          weight: 400,
        },
      ],
    }
  )
}

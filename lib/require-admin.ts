import 'server-only'
import { cache } from 'react'
import { notFound } from 'next/navigation'
import { createServerSupabaseClient } from '@/db/supabase-server'
import { getUser, isAdmin } from '@/db/profile'

// The signed-in user if they're an admin, else null. Cached per request: the admin layout and the
// page inside it share one auth call.
export const getAdmin = cache(async () => {
  const user = await getUser(await createServerSupabaseClient())
  return isAdmin(user) ? user : null
})

// Call at the top of every admin page and route, before any admin-client query. The admin layout's
// check isn't enough: in the App Router a page renders (and its data is sent) even when the layout
// shows "no access". Non-admins get a 404.
export async function requireAdmin() {
  const user = await getAdmin()
  if (!user) notFound()
  return user
}

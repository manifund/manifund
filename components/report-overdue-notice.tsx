import Link from 'next/link'
import { overdueProjectsOf } from '@/lib/update-accountability'

// P30: shown instead of the withdraw and create-project forms while one of the person's projects
// has an overdue progress report. Renders nothing otherwise.
export async function ReportOverdueNotice(props: { userId: string; action: string }) {
  const projects = await overdueProjectsOf(props.userId)
  if (!projects.length) return null
  return (
    <div className="mx-auto my-10 max-w-xl rounded-lg border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
      <p className="font-semibold">You can’t {props.action} right now</p>
      <p className="mt-2">
        Your grant agreement asks for regular progress updates, and{' '}
        {projects.length === 1 ? 'this project’s update is' : 'these projects’ updates are'}{' '}
        overdue. Post an update and this is lifted right away.
      </p>
      <ul className="mt-3 list-disc pl-5">
        {projects.map((p) => (
          <li key={p.slug}>
            <Link href={`/projects/${p.slug}#creator-actions`} className="font-medium underline">
              {p.title}
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-rose-700">
        Questions? Email <a href="mailto:hi@manifund.org">hi@manifund.org</a>.
      </p>
    </div>
  )
}

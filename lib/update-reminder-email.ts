import { format } from 'date-fns'
import type { ReminderStep } from '@/utils/update-schedule'
import { audienceSentence, type UpdateAudience } from '@/utils/update-audience'

// The update-due reminder (P26), for the GENERIC_NOTIF template.
export function reminderEmail(props: {
  title: string
  slug: string
  type: string
  update_interval_months: number
  updates_optional: boolean
  dueDate: Date
  step: ReminderStep
  audience: UpdateAudience
}) {
  const { title, slug, type, update_interval_months, updates_optional, dueDate, step } = props
  const readers = audienceSentence(props.audience)
  const funders = type === 'cert' ? 'investors' : 'donors'
  const dueText = format(dueDate, 'MMMM do')
  const opening =
    step === 0
      ? `A progress update on your project "${title}" is due today (${dueText}).`
      : `A progress update on your project "${title}" was due on ${dueText} and we haven't seen one yet.`
  const why = `Your grant agreement asks for an update at least every ${update_interval_months} months, so Manifund and your ${funders} know how things are going.`
  const next =
    step === 2 && !updates_optional
      ? ' This is our last automatic reminder: next, someone from the Manifund team will follow up with you. Projects with an overdue report are marked publicly and can’t take donations or withdraw funds until they post.'
      : ''
  const close =
    " If you're done working on this or want to end your grant period, you can close your project and post a final report instead."
  return {
    notifText: `${opening} ${why}${readers ? ` ${readers}` : ''}${next}${close}`,
    buttonUrl: `https://manifund.org/projects/${slug}#creator-actions`,
    buttonText: 'Post an update',
    subject:
      step === 0
        ? 'Your Manifund project update is due today'
        : step === 1
          ? 'Reminder: your Manifund project update is overdue'
          : 'Final reminder: your Manifund project update is overdue',
  }
}

// The optional monthly reminder (P34): between required updates, no follow-up.
export function monthlyReminderEmail(props: {
  title: string
  slug: string
  type: string
  dueDate: Date
  audience: UpdateAudience
}) {
  const { title, slug, type, dueDate } = props
  const readers = audienceSentence(props.audience)
  const funders = type === 'cert' ? 'investors' : 'donors'
  return {
    notifText: `It's been a month since your last update on "${title}". Want to share how it's going? Monthly updates are optional, and they can be short: what you did, what's next, and anything you need help with. They're a good way to keep your ${funders} close.${readers ? ` ${readers}` : ''} Your next required update is due on ${format(dueDate, 'MMMM do')}.`,
    buttonUrl: `https://manifund.org/projects/${slug}#creator-actions`,
    buttonText: 'Post an update',
    subject: `Share a quick update on ${title}?`,
  }
}

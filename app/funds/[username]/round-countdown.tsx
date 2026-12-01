'use client'
import { useEffect, useState } from 'react'

// Time left in the round, in days and hours (hours and minutes on the last day), ticking each minute.
export function RoundCountdown(props: { end: string; className?: string }) {
  const end = new Date(props.end).getTime()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(timer)
  }, [])
  const left = end - now
  if (left <= 0) return null
  const minutes = Math.floor(left / 60_000)
  const days = Math.floor(minutes / (24 * 60))
  const hours = Math.floor((minutes % (24 * 60)) / 60)
  const text =
    days > 0
      ? `${plural(days, 'day')}, ${plural(hours, 'hour')} left`
      : `${plural(hours, 'hour')}, ${plural(minutes % 60, 'minute')} left`
  return (
    <span className={props.className} suppressHydrationWarning>
      {text}
    </span>
  )
}

function plural(n: number, unit: string) {
  return `${n} ${unit}${n === 1 ? '' : 's'}`
}

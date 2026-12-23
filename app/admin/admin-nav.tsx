'use client'

import { ArrowLeftIcon, Bars3Icon, XMarkIcon } from '@heroicons/react/20/solid'
import clsx from 'clsx'
import Image from 'next/image'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { type ReactNode, useEffect, useState } from 'react'

export type NavGroup = {
  name: string
  items: { name: string; path: string; count?: ReactNode }[]
}

// Every admin page, down the left side; on a phone, behind the menu button.
export function AdminNav(props: { groups: NavGroup[]; email?: string }) {
  const { groups, email } = props
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  const current = groups.flatMap((g) => g.items).find((item) => item.path === pathname)

  return (
    <div className="flex-none border-b border-gray-200 bg-white lg:flex lg:w-60 lg:flex-col lg:border-b-0 lg:border-r">
      <div className="flex items-center gap-2 px-4 py-2.5 lg:pb-3 lg:pt-5">
        <Link href="/admin/approvals" className="flex items-center gap-1.5">
          <Image src="/Manifox.png" alt="" width={32} height={32} className="h-8 w-8" />
          <span className="bg-gradient-to-r from-orange-500 to-rose-400 bg-clip-text font-josefin text-2xl font-[650] text-transparent">
            Manifund
          </span>
        </Link>
        <span className="truncate text-sm text-gray-500 lg:hidden">{current?.name}</span>
        <button
          type="button"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-controls="admin-nav"
          aria-label={open ? 'Close menu' : 'Open menu'}
          className="ml-auto rounded-md p-2 text-gray-500 hover:bg-gray-100 lg:hidden"
        >
          {open ? <XMarkIcon className="h-5 w-5" /> : <Bars3Icon className="h-5 w-5" />}
        </button>
      </div>

      <nav
        id="admin-nav"
        aria-label="Admin"
        className={clsx(
          'flex-1 overflow-y-auto px-2 pb-4 lg:flex lg:flex-col',
          open ? 'max-h-[75vh] lg:max-h-none' : 'hidden'
        )}
      >
        {groups.map((group) => (
          <div key={group.name} className="pt-4 first:pt-2">
            <h2 className="px-3 pb-1 text-xs text-gray-400">{group.name}</h2>
            <ul>
              {group.items.map((item) => {
                const active = item.path === pathname
                return (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      aria-current={active ? 'page' : undefined}
                      className={clsx(
                        'flex items-center justify-between rounded-md px-3 py-2 text-sm lg:py-1.5',
                        active
                          ? 'bg-orange-50 font-medium text-orange-700'
                          : 'text-gray-700 hover:bg-gray-100'
                      )}
                    >
                      {item.name}
                      {item.count}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
        <div className="mt-auto px-3 pt-6 text-xs text-gray-400">
          <Link
            href="/"
            className="flex items-center gap-1.5 py-1 text-sm text-gray-600 hover:text-orange-600"
          >
            <ArrowLeftIcon className="h-4 w-4" />
            Back to Manifund
          </Link>
          <p className="truncate" title={email}>
            {email}
          </p>
        </div>
      </nav>
    </div>
  )
}

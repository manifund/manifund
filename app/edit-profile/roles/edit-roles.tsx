'use client'

import { useState } from 'react'
import { Button } from '@/components/button'
import { ClaimForm } from './claim-form'
import type { Answers } from './answers'

// F26: "Your roles" on a claimed page, with a way to change them while the round is open.
export function EditRoles(props: {
  children: React.ReactNode
  answers: Answers
  currentAmount: number
  accountCreatedAt: string
  canEdit: boolean
}) {
  const { children, answers, currentAmount, accountCreatedAt, canEdit } = props
  const [editing, setEditing] = useState(false)

  if (editing) {
    return (
      <section>
        <h2 className="mb-3 font-normal text-gray-900">Edit your roles</h2>
        <ClaimForm
          accountCreatedAt={accountCreatedAt}
          edit={{ answers, currentAmount, onDone: () => setEditing(false) }}
        />
      </section>
    )
  }

  return (
    <section>
      <div className="flex items-baseline justify-between gap-4">
        <h2 className="font-normal text-gray-900">Your roles</h2>
        {canEdit && (
          <Button size="xs" color="gray-white" onClick={() => setEditing(true)}>
            Edit
          </Button>
        )}
      </div>
      {children}
    </section>
  )
}

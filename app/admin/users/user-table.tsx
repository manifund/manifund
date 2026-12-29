import { supabaseProfileRowUrl } from '@/utils/supabase-admin-url'
import type { UserRow } from '../data'
import { DatabaseLink, PersonLink, Table, Td, Th, Tr } from '../ui'
import { AccreditedToggle, PayControls } from './user-controls'

export function UserTable(props: { users: UserRow[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Person</Th>
          <Th>Email</Th>
          <Th className="text-center">Accredited</Th>
          <Th right>Balance</Th>
          <Th>Deposit or payout</Th>
          <Th />
        </tr>
      </thead>
      <tbody>
        {props.users.map((user) => (
          <Tr key={user.id}>
            <Td className="max-w-[18rem] truncate">
              <PersonLink username={user.username} name={user.fullName} />
            </Td>
            <Td className="max-w-[18rem] truncate text-gray-500">
              {user.email ?? <span className="text-gray-400">No login</span>}
            </Td>
            <Td className="text-center">
              <AccreditedToggle
                userId={user.id}
                accredited={user.accredited}
                who={user.username ?? user.email ?? user.id}
              />
            </Td>
            <PayControls
              userId={user.id}
              who={user.username ? `@${user.username}` : (user.email ?? user.id)}
              balance={user.balance}
              lifetimeDeposits={user.lifetimeDeposits}
            />
            <Td right>
              <DatabaseLink href={supabaseProfileRowUrl(user.id)} />
            </Td>
          </Tr>
        ))}
      </tbody>
    </Table>
  )
}

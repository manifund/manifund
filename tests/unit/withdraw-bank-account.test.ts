// What the withdrawal page shows of the bank account on file, so a wrong one gets caught.
import { describe, expect, test } from 'bun:test'
import { summarizeBankAccount, type Recipient } from '@/utils/mercury'

const recipient = (fields: Partial<Recipient>): Recipient => ({
  id: 'r1',
  name: 'Ada Lovelace',
  status: 'active',
  ...fields,
})
const ach = { electronicRoutingInfo: { bankName: 'First Bank' } }
const wire = { internationalWireRoutingInfo: { bankDetails: { bankName: 'Barclays' } } }

describe('summarizeBankAccount', () => {
  test('names the holder and the bank for the method the account was set up with', () => {
    expect(summarizeBankAccount(recipient(ach), 'ach')).toEqual({
      holderName: 'Ada Lovelace',
      bankName: 'First Bank',
    })
    expect(summarizeBankAccount(recipient({ ...ach, ...wire }), 'internationalWire').bankName).toBe(
      'Barclays'
    )
  })
  test('method unknown: whichever bank is there', () => {
    expect(summarizeBankAccount(recipient(wire), null).bankName).toBe('Barclays')
  })
  test('no bank name: just the holder', () => {
    expect(summarizeBankAccount(recipient({}), 'ach')).toEqual({
      holderName: 'Ada Lovelace',
      bankName: null,
    })
  })
  test('account and routing numbers never get through', () => {
    const full = recipient({
      electronicRoutingInfo: { bankName: 'First Bank', accountNumber: '123', routingNumber: '456' },
    } as Partial<Recipient>)
    expect(Object.keys(summarizeBankAccount(full, 'ach')).sort()).toEqual([
      'bankName',
      'holderName',
    ])
  })
})

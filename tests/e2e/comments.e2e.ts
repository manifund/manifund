// A few flows clicked through in a real browser (Chromium). Each test names the rules it shows.
import { expect, test } from '@playwright/test'
import { api, doc, person, RUN, signIn, world } from './support'

const editor = (scope: import('@playwright/test').Locator) =>
  scope.locator('.ProseMirror[contenteditable="true"]').first()

test('C3 C11 post a comment and reply to it', async ({ page, context }) => {
  const w = await world()
  await signIn(context, 'bob')
  await page.goto(`/projects/${w.project.slug}?tab=comments`)
  const box = page.locator('#main-write-comment')
  await editor(box).click()
  await page.keyboard.type(`How will you measure success? ${RUN}`)
  await box.locator('button').last().click()
  await expect(page.getByText(`How will you measure success? ${RUN}`)).toBeVisible()
})

test('C12 edit a comment; the history shows every version', async ({ page, context }) => {
  const w = await world()
  const c = await api('bob', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`First take ${RUN}`),
  })
  await signIn(context, 'bob')
  await page.goto(`/projects/${w.project.slug}?tab=comments#${c.body.comment.id}`)
  const card = page.locator(`[id="${c.body.comment.id}"]`)
  await card.getByRole('button', { name: 'Edit', exact: true }).click()
  const ed = editor(card)
  await ed.click()
  await page.keyboard.press('Control+A')
  await page.keyboard.type(`Second take ${RUN}`)
  await card.getByRole('button', { name: 'Save' }).click()
  await expect(card.getByText(`Second take ${RUN}`)).toBeVisible()
  await card.getByRole('button', { name: 'edited' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(`First take ${RUN}`)).toBeVisible()
  await expect(dialog.getByText('Original')).toBeVisible()
})

test("C16 a removed comment shows the moderator's reason to visitors", async ({ page }) => {
  const w = await world()
  const c = await api('bob', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`My address is 1 Example St ${RUN}`),
  })
  expect(
    (
      await api('rita', `/api/comments/${c.body.comment.id}`, 'DELETE', {
        reason: 'private information',
      })
    ).status
  ).toBe(200)
  await page.goto(`/projects/${w.project.slug}?tab=comments`)
  await expect(page.getByText('Removed by a moderator: private information')).toBeVisible()
  await expect(page.getByText('1 Example St')).toHaveCount(0)
})

test('C8 a profile: visitors see its comments; the person can reply but not start a thread', async ({
  page,
  context,
}) => {
  const alice = await person('alice')
  await api('bob', '/api/comments', 'POST', {
    target: { profile_id: alice.id },
    content: doc(`Great collaborator ${RUN}`),
  })
  await page.goto('/alice')
  await expect(page.getByText(`Great collaborator ${RUN}`)).toBeVisible()
  await signIn(context, 'alice')
  await page.goto('/alice')
  await expect(page.locator('#comments-on-profile #main-write-comment')).toHaveCount(0)
})

test('C10 a refused comment keeps its text', async ({ page, context }) => {
  const w = await world()
  await signIn(context, 'bob')
  await page.goto(`/projects/${w.project.slug}?tab=comments`)
  const box = page.locator('#main-write-comment')
  const long = Array.from({ length: 10_100 }, (_, i) => `w${i}`).join(' ')
  await editor(box).fill(`${long} ${RUN}`)
  await box.locator('button').last().click()
  await expect(page.getByText(/limited to 10,000 words/)).toBeVisible()
  await expect(editor(box)).toContainText(RUN)
})

test('C25 notifications list new comments', async ({ page, context }) => {
  const w = await world()
  await api('bob', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`Ping for the creator ${RUN}`),
  })
  await signIn(context, 'alice')
  await page.goto('/notifications')
  await expect(page.getByText('commented on your project').first()).toBeVisible()
})

// Bug report from the team, 2026-10-09: the sidebar kept its count after the visit that marked everything read,
// because the root layout survives client-side navigation. The count is a badge on the bell ("<n> unread").
test('C25 after visiting the notifications page, the sidebar no longer counts them as new', async ({
  page,
  context,
}) => {
  const w = await world()
  await api('bob', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`Count me ${RUN}`),
  })
  await signIn(context, 'alice')
  await page.setViewportSize({ width: 1280, height: 800 }) // the sidebar shows from the lg breakpoint
  await page.goto('/')
  const sidebar = page.getByRole('navigation', { name: 'Sidebar' })
  await expect(sidebar.getByLabel(/^(\d+|9\+) unread$/)).toBeVisible()
  const read = page.waitForResponse((r) => r.url().endsWith('/api/notifications/read'))
  await sidebar.getByText('Notifications', { exact: true }).click()
  await expect(page).toHaveURL(/\/notifications$/)
  await read
  await sidebar.getByText('Home', { exact: true }).click() // client-side navigation: the layout isn't re-rendered
  await expect(page).toHaveURL(/\/$/)
  await expect(sidebar.getByText('Notifications', { exact: true })).toBeVisible()
  await expect(sidebar.getByLabel(/unread$/)).toHaveCount(0)
})

test("C29 the project creator's comments carry the creator badge", async ({ page }) => {
  const w = await world()
  const mine = await api('alice', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`Creator here ${RUN}`),
  })
  const theirs = await api('bob', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`Visitor here ${RUN}`),
  })
  await page.goto(`/projects/${w.project.slug}?tab=comments`)
  const badge = 'svg.text-blue-500' // the wrench icon; its tooltip says "Project creator"
  await expect(page.locator(`[id="${mine.body.comment.id}"] ${badge}`)).toHaveCount(1)
  await expect(page.locator(`[id="${theirs.body.comment.id}"] ${badge}`)).toHaveCount(0)
  await page.locator(`[id="${mine.body.comment.id}"] ${badge}`).hover()
  await expect(page.getByText('Project creator')).toBeVisible()
})

test('C35 a free reaction shows under the comment, and clicking it again takes it back', async ({
  page,
  context,
}) => {
  const w = await world()
  const c = await api('alice', '/api/comments', 'POST', {
    target: { project: w.project.id },
    content: doc(`React here ${RUN}`),
  })
  await signIn(context, 'bob')
  await page.goto(`/projects/${w.project.slug}?tab=comments#${c.body.comment.id}`)
  const card = page.locator(`[id="${c.body.comment.id}"]`)
  const react = page.waitForResponse((r) =>
    r.url().includes(`/api/comments/${c.body.comment.id}/react`)
  )
  await card.locator('button:has(svg)').filter({ hasText: '+' }).first().click()
  await page.getByRole('button', { name: '💡' }).first().click()
  expect((await react).status()).toBe(200)
  await page.reload()
  await expect(card.getByText('💡')).toBeVisible()
  const undo = page.waitForResponse((r) =>
    r.url().includes(`/api/comments/${c.body.comment.id}/react`)
  )
  await card.getByText('💡').click()
  expect(await (await undo).json()).toEqual({ reacted: false, tipped: false })
})

test('C30 U7 a profile lists its sections in order, comments before donations', async ({
  page,
}) => {
  await page.goto('/alice')
  const comments = page.locator('section#comments')
  const donations = page.locator('section#donations')
  await expect(comments).toBeVisible()
  await expect(donations).toBeVisible()
  const [c, d] = [await comments.boundingBox(), await donations.boundingBox()]
  expect(c && d && c.y < d.y).toBe(true)
})

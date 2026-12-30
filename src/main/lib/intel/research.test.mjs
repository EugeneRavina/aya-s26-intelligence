// All sample pages here are made up.
import test from 'node:test'
import assert from 'node:assert/strict'
import { lookupPlay, parsePlayPage, playUrl } from './research/play.ts'

const page = (data) =>
  `<html><script type="application/ld+json" nonce="x">${JSON.stringify(data)}</script></html>`
const app = page({
  '@type': 'SoftwareApplication',
  name: 'Sample &amp; Co',
  author: { name: 'Sample Maker' },
  applicationCategory: 'TOOLS',
  description: 'Does &quot;things&quot;',
})
const answer =
  (status, html = '') =>
  async () => ({ status, text: async () => html })

test('the page data is read as plain text', () => {
  assert.deepEqual(parsePlayPage(app), {
    name: 'Sample & Co',
    developer: 'Sample Maker',
    category: 'TOOLS',
    description: 'Does "things"',
  })
  assert.equal(parsePlayPage('<html></html>'), null)
  assert.equal(
    parsePlayPage(page({ '@type': 'Organization', name: 'x' })),
    null
  )
})

test('a listed and an unlisted package', async () => {
  const found = await lookupPlay('com.example.one', answer(200, app))
  assert.equal(found.listed, true)
  assert.equal(found.developer, 'Sample Maker')
  assert.equal(found.source, playUrl('com.example.one'))
  const missing = await lookupPlay('com.example.two', answer(404))
  assert.equal(missing.listed, false)
  assert.equal(missing.name, null)
})

test('failures are errors, not findings', async () => {
  await assert.rejects(lookupPlay('com.example.one', answer(429)), /429/)
  await assert.rejects(
    lookupPlay('com.example.one', async () => {
      throw new Error('net::ERR_INTERNET_DISCONNECTED')
    }),
    /could not be reached/
  )
  await assert.rejects(
    lookupPlay('com.example.one', answer(200, '<html/>')),
    /could not be read/
  )
  let asked = false
  await assert.rejects(
    lookupPlay('not a package&x=1', async () => (asked = true)),
    /not a package name/
  )
  assert.equal(asked, false)
})

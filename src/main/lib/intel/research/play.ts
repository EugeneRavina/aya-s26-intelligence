// Looks a package name up on its public Google Play page. Only the package
// name is sent, and only when the user asks.
import type { IResearch } from './types.ts'

const packagePattern = /^[A-Za-z]\w*(\.\w+)+$/

export const playUrl = (packageName: string) =>
  `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageName)}&hl=en&gl=US`

const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}
const clean = (value: unknown) =>
  typeof value === 'string' && value
    ? value.replace(/&(amp|lt|gt|quot|#39);/g, (e) => entities[e])
    : null

// The page describes the app in a block of structured data
export function parsePlayPage(html: string) {
  const blocks = html.matchAll(
    /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g
  )
  for (const [, json] of blocks) {
    let data: any
    try {
      data = JSON.parse(json)
    } catch {
      continue
    }
    if (data?.['@type'] !== 'SoftwareApplication' || !data.name) continue
    return {
      name: clean(data.name),
      developer: clean(data.author?.name),
      category: clean(data.applicationCategory),
      description: clean(data.description),
    }
  }
  return null
}

type Fetch = (
  url: string,
  init: { signal: AbortSignal; credentials: 'omit' }
) => Promise<{ status: number; text: () => Promise<string> }>

// Throws rather than returning a guess, so failures are never saved as findings
export async function lookupPlay(
  packageName: string,
  fetch: Fetch
): Promise<IResearch> {
  if (!packagePattern.test(packageName)) {
    throw new Error('This is not a package name that can be looked up.')
  }
  const source = playUrl(packageName)
  // No cookies, so that lookups are not tied to an account
  let response
  try {
    response = await fetch(source, {
      signal: AbortSignal.timeout(15000),
      credentials: 'omit',
    })
  } catch {
    throw new Error(
      'Google Play could not be reached. Check your internet connection.'
    )
  }
  const record = {
    packageName,
    source,
    checkedAt: new Date().toISOString(),
  }

  if (response.status === 404) {
    return {
      ...record,
      listed: false,
      name: null,
      developer: null,
      category: null,
      description: null,
    }
  }
  if (response.status !== 200) {
    throw new Error(`Google Play answered with status ${response.status}.`)
  }
  const page = parsePlayPage(await response.text())
  if (!page) throw new Error('The Google Play page could not be read.')
  return { ...record, listed: true, ...page }
}

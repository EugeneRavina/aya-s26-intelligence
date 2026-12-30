// Cleans raw Android output before it is saved or parsed: removes data of
// excluded profiles (Secure Folder) and network identifiers.

// Secure Folder is recognised by name, and by Samsung's usual ID in case the
// profile list cannot be read.
export function excludedProfiles(users: { id: number; name: string }[]) {
  const ids = users.filter((u) => u.name === 'Secure Folder').map((u) => u.id)
  return [...new Set([150, ...ids])]
}

export function profilePattern(ids: number[]) {
  const id = `(?:${ids.join('|')})`
  return new RegExp(
    [
      // u150, u150a285, u150_a52
      `\\bu${id}(?!\\d)`,
      // uid=15010278, UID 15010278
      `(?:[Uu]id|UID)[ =:#]*${id}\\d{5}\\b`,
      // tables that start each row with the uid
      `^\\s*${id}\\d{5}(?=[ =])`,
      // User 150:, userId=150, (user 150)
      `[Uu]ser(?:Id)?[ =:#]*${id}(?!\\d)`,
      `UserHandle\\{${id}\\}`,
      `/(?:user|user_de)/${id}\\b`,
    ].join('|')
  )
}

const indentOf = (line: string) => line.length - line.trimStart().length

// With blocks, everything indented under a matching line goes with it. Tables
// such as ps and top right-align numbers, so their indentation means nothing.
export function dropProfiles(text: string, ids: number[], blocks: boolean) {
  const pattern = profilePattern(ids)
  const kept: string[] = []
  let depth: number | null = null
  let removed = 0

  for (const line of text.split('\n')) {
    if (depth !== null) {
      const indent = indentOf(line)
      // Blank lines and Android's stray one-space lines do not end a block
      if (!line.trim() || indent > depth || indent === 1) {
        removed++
        continue
      }
      depth = null
    }
    if (pattern.test(line)) {
      if (blocks) depth = indentOf(line)
      removed++
      continue
    }
    kept.push(line)
  }

  return { text: kept.join('\n'), removed }
}

// In "dumpsys package", an app installed only in an excluded profile still has
// a block of its own, so the whole block has to go.
export function dropProfilePackages(text: string, ids: number[]) {
  const lines = text.split('\n')
  const kept: string[] = []
  let block: string[] = []
  let removed = 0

  function flush() {
    const installed = block
      .map((l) => l.match(/^ {4}User (\d+):.*\binstalled=true\b/))
      .filter((m) => m !== null)
      .map((m) => Number(m![1]))
    if (installed.length && installed.every((id) => ids.includes(id))) {
      removed += block.length
    } else {
      for (const line of block) kept.push(line)
    }
    block = []
  }

  for (const line of lines) {
    if (/^ {2}Package \[/.test(line) || /^\S/.test(line)) flush()
    if (block.length || /^ {2}Package \[/.test(line)) {
      block.push(line)
    } else {
      kept.push(line)
    }
  }
  flush()

  return { text: kept.join('\n'), removed }
}

// Apps installed only in excluded profiles, and all other apps, according to
// "dumpsys package packages"
export function findExcludedPackages(text: string, ids: number[]) {
  const excluded = new Set<string>()
  const visible = new Set<string>()
  for (const block of text.split(/\n(?= {2}Package \[)/)) {
    const name = block.match(/^ {2}Package \[([^\]]+)\]/)?.[1]
    if (!name) continue
    const installed = [
      ...block.matchAll(/^ {4}User (\d+):.*\binstalled=true\b/gm),
    ].map((m) => Number(m[1]))
    if (installed.length && installed.every((id) => ids.includes(id))) {
      excluded.add(name)
    } else {
      visible.add(name)
    }
  }
  return { excluded, visible }
}

// Your own profile's records can still refer to such an app, so its name and
// class names are replaced wherever they appear
export function hidePackages(
  text: string,
  excluded: Set<string>,
  visible: Set<string>
) {
  if (!excluded.size) return text
  const names = [...excluded]
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.$]/g, '\\$&'))
  const pattern = new RegExp(
    `(?<![\\w.])(?:${names.join('|')})(?!\\w)(?:\\.[\\w$]+)*`,
    'g'
  )
  return text.replace(pattern, (match) => {
    // Keep a visible app whose name merely starts with an excluded one
    const parts = match.split('.')
    for (let i = parts.length; i > 0; i--) {
      const prefix = parts.slice(0, i).join('.')
      if (excluded.has(prefix)) break
      if (visible.has(prefix)) return match
    }
    return '<excluded>'
  })
}

// One entry per line, where indentation carries no meaning
const tables = new Set([
  'top',
  'processes',
  'meminfo_apps',
  'packages_all',
  'packages_third_party',
  'packages_system',
  'packages_disabled',
])

// Applies every filter to the raw outputs, keyed by data set name
export function cleanOutputs(raw: Record<string, string>, ids: number[]) {
  const details = raw.package_details ?? ''
  const { excluded, visible } = findExcludedPackages(details, ids)

  const texts: Record<string, string> = {}
  const removedLines: Record<string, number> = {}
  for (const [name, output] of Object.entries(raw)) {
    let text = output
    let removed = 0
    if (name === 'package_details') {
      const packages = dropProfilePackages(text, ids)
      text = packages.text
      removed += packages.removed
    }
    const profiles = dropProfiles(text, ids, !tables.has(name))
    text = hidePackages(profiles.text, excluded, visible)
    texts[name] = scrubIdentifiers(text)
    removedLines[name] = removed + profiles.removed
  }

  // null: without the package dump, such apps cannot be identified
  const hiddenApps = excluded.size + visible.size ? excluded.size : null
  return { texts, removedLines, hiddenApps }
}

export function scrubIdentifiers(text: string) {
  return text
    .replace(
      /\b(wifiNetworkKey|networkId|subscriberId)=(".*?"[\w-]*|[^,}\]\s]*)/g,
      '$1=<removed>'
    )
    .replace(/\bSSID: ?("[^"]*"|[^,\s]+)/g, 'SSID: <removed>')
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)*\.[a-zA-Z]{2,}/g, '<removed-email>')
    .replace(/\b(?:[0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}\b/g, '<removed-mac>')
}

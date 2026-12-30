// Research results are kept beside the scans and reused for later ones
import { net } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { handleEvent } from 'share/main/lib/util'
import { getScansDir } from '../scans'
import { lookupPlay } from './play'
import type { IResearch } from './types'

const getFile = () => path.join(getScansDir(), 'research.json')

async function readResearch(): Promise<Record<string, IResearch>> {
  try {
    return JSON.parse(await fs.readFile(getFile(), 'utf8'))
  } catch {
    return {}
  }
}

// One save at a time, so that two lookups cannot overwrite each other
let saving: Promise<unknown> = Promise.resolve()

function save(record: IResearch) {
  const next = saving.then(async () => {
    const all = await readResearch()
    all[record.packageName] = record
    await fs.mkdir(getScansDir(), { recursive: true })
    await fs.writeFile(getFile(), JSON.stringify(all, null, 2))
  })
  saving = next.catch(() => {})
  return next
}

async function research(packageName: string) {
  const record = await lookupPlay(packageName, (url, init) =>
    net.fetch(url, init)
  )
  await save(record)
  return record
}

export function init() {
  handleEvent('readResearch', readResearch)
  handleEvent('lookupPlay', research)
}

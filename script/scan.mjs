// Read-only diagnostic snapshot of a connected Android device.
// Usage: npm run scan
// Output goes to ../scans, outside the repository, which the app also reads.
// It contains personal data.
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { listDevices, runScan, summarize } from '../src/main/lib/intel/scan.ts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const adbPath = path.join(root, 'resources', 'adb', 'adb.exe')

const serials = await listDevices(adbPath)
if (serials.length !== 1) {
  console.error(`Expected 1 authorized device, found ${serials.length}.`)
  process.exit(1)
}

const { outDir, snapshot } = await runScan({
  adbPath,
  serial: serials[0],
  scansDir: path.resolve(root, '..', 'scans'),
})

console.log(`Saved to ${outDir}`)
console.log(summarize(snapshot))

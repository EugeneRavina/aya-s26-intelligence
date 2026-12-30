// What is known about an app, and why. A familiar-looking package name is not
// evidence: any app can choose one.
import type { IApp } from '../../../../main/lib/intel/types.ts'
import type { IResearch } from '../../../../main/lib/intel/research/types.ts'

const play = 'com.android.vending'
const installers: Record<string, string> = {
  [play]: 'Google Play',
  'com.sec.android.app.samsungapps': 'Galaxy Store',
  'com.google.android.packageinstaller': 'A file, installed by hand',
  'com.samsung.android.packageinstaller': 'A file, installed by hand',
  'com.android.shell': 'A computer, over USB',
}

// Where the app came from, according to the phone
export function appSource(app: Pick<IApp, 'system' | 'installer'>) {
  if (app.system) return 'Preinstalled'
  if (!app.installer) return 'Not recorded'
  return Object.hasOwn(installers, app.installer)
    ? installers[app.installer]
    : app.installer
}

export interface IIdentity {
  verified: boolean
  summary: string
  confidence: 'High' | 'Medium' | 'Low' | null
  evidence: string[]
}

export function identify(
  app: Pick<IApp, 'system' | 'installer'>,
  research?: IResearch
): IIdentity {
  const fromPlay = app.installer === play
  const developer = research?.developer ?? 'an unnamed developer'
  const evidence: string[] = []
  if (app.system) {
    evidence.push('The phone reports it as part of its preinstalled software')
  } else if (app.installer) {
    evidence.push(`The phone records its installer as ${appSource(app)}`)
  } else {
    evidence.push('The phone does not record who installed it')
  }
  if (research?.listed) {
    evidence.push(
      `Google Play lists this package name as “${research.name}” by ${developer}`
    )
  } else if (research) {
    evidence.push(
      'Google Play has no entry for this package name (by itself not a sign of a problem)'
    )
  }

  if (research?.listed && fromPlay) {
    return {
      verified: true,
      summary: `Google Play app by ${developer}`,
      confidence: 'High',
      evidence,
    }
  }
  if (app.system) {
    return {
      verified: true,
      summary: 'Part of the phone’s preinstalled software',
      confidence: research?.listed ? 'High' : 'Medium',
      evidence,
    }
  }
  if (research?.listed) {
    evidence.push(
      'Your copy was not installed by Google Play, so it may not be the same app'
    )
    return {
      verified: false,
      summary: 'UNVERIFIED: only the package name matches a Play app',
      confidence: 'Low',
      evidence,
    }
  }
  return {
    verified: false,
    summary: 'UNKNOWN / UNVERIFIED',
    confidence: null,
    evidence,
  }
}

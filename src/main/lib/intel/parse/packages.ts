import type { IListedPackage, IPackageDetail, IPermission } from '../types.ts'

// pm list packages -f -U -i --show-versioncode
export function parsePackageList(text: string): IListedPackage[] {
  const packages: IListedPackage[] = []
  for (const line of text.split('\n')) {
    // The APK path can contain "=", so the name is whatever follows the last one
    const match = line
      .trim()
      .match(
        /^package:(.*)=([^=\s]+) versionCode:(\d+)\s+installer=(\S+) uid:(\d+)/
      )
    if (!match) continue
    const [, apkPath, packageName, versionCode, installer, uid] = match
    packages.push({
      packageName,
      apkPath,
      versionCode: Number(versionCode),
      installer: installer === 'null' ? null : installer,
      uid: Number(uid),
    })
  }
  return packages
}

// Package names only, as printed by "pm list packages -d"
export function parsePackageNames(text: string) {
  return new Set(
    [...text.matchAll(/^package:(?:\S*=)?([^=\s]+)/gm)].map((m) => m[1])
  )
}

// The "Packages:" section of "dumpsys package packages", for one user
export function parsePackageDetails(text: string, user: number) {
  const details = new Map<string, IPackageDetail>()
  let detail: IPackageDetail | null = null
  let permissions: IPermission[] = []
  let sawPermissions = false
  let shared = false
  let currentUser: number | null = null
  let section: IPermission['kind'] | null = null

  function finish() {
    if (!detail) return
    // Apps sharing a user ID have their permissions listed elsewhere
    detail.permissions = sawPermissions || !shared ? permissions : null
  }

  for (const line of text.split('\n')) {
    if (/^Hidden system packages:/.test(line)) break

    const header = line.match(/^ {2}Package \[([^\]]+)\]/)
    if (header) {
      finish()
      detail = {
        versionName: null,
        targetSdk: null,
        firstInstalled: null,
        lastUpdated: null,
        permissions: null,
      }
      details.set(header[1], detail)
      permissions = []
      sawPermissions = false
      shared = false
      currentUser = null
      section = null
      continue
    }
    if (!detail) continue

    const userLine = line.match(/^ {4}User (\d+):/)
    if (userLine) {
      currentUser = Number(userLine[1])
      section = null
      continue
    }

    if (/^ {4}install permissions:/.test(line)) {
      section = 'install'
      sawPermissions = true
      continue
    }
    if (/^ {6}runtime permissions:/.test(line)) {
      section = currentUser === user ? 'runtime' : null
      sawPermissions = sawPermissions || section !== null
      continue
    }

    if (section) {
      const permission = line.match(/^\s+([\w.]+): granted=(true|false)/)
      if (permission) {
        permissions.push({
          name: permission[1],
          granted: permission[2] === 'true',
          kind: section,
        })
        continue
      }
      section = null
    }

    const field = line.trim()
    let match: RegExpMatchArray | null
    if (/^sharedUser=/.test(field)) {
      shared = true
    } else if ((match = field.match(/^versionName=(.+)$/))) {
      detail.versionName = match[1]
    } else if ((match = field.match(/^versionCode=\d+.*\btargetSdk=(\d+)/))) {
      detail.targetSdk = Number(match[1])
    } else if ((match = field.match(/^lastUpdateTime=(.+)$/))) {
      detail.lastUpdated = match[1]
    } else if (
      (match = field.match(/^firstInstallTime=(.+)$/)) &&
      currentUser === user
    ) {
      detail.firstInstalled = match[1]
    }
  }
  finish()

  return details
}

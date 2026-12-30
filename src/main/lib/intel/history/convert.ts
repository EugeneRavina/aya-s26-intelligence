import type { ISnapshot } from '../types.ts'
import type { IHistoryScan } from './types.ts'

export function toHistoryScan(id: string, snapshot: ISnapshot): IHistoryScan {
  const { apps, processes, services, specialAccess, scannedUser } = snapshot
  // Entries whose names were removed to protect an excluded profile
  const named = (value: string) => !value.includes('<excluded>')

  return {
    id,
    model: snapshot.device.model ?? null,
    startedAt: snapshot.startedAt,
    apps:
      apps?.map((app) => ({
        packageName: app.packageName,
        versionCode: String(app.versionCode),
        versionName: app.versionName,
        installer: app.installer,
        disabled: app.disabled,
        permissions: app.permissions
          ? [
              ...new Set(
                app.permissions.filter((p) => p.granted).map((p) => p.name)
              ),
            ]
          : null,
      })) ?? null,
    services:
      services
        ?.filter((s) => named(s.component))
        .map(({ userId, component, packageName }) => ({
          userId,
          component,
          packageName,
        })) ?? null,
    accessibility: specialAccess.accessibility?.filter(named) ?? null,
    notificationListeners:
      specialAccess.notificationListeners?.filter(named) ?? null,
    processCount: processes?.length ?? null,
    runningApps: processes
      ? new Set(
          processes
            .filter((p) => p.userId === scannedUser && p.packageName)
            .map((p) => p.packageName)
        ).size
      : null,
  }
}

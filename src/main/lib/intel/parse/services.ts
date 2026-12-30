import type { IService } from '../types.ts'

// dumpsys activity services
export function parseServices(text: string): IService[] {
  const services: IService[] = []
  let service: IService | null = null

  for (const line of text.split('\n')) {
    const header = line.match(
      /^\s*\* ServiceRecord\{\S+ u(\d+) ([^\s/]+)\/([^\s}]+)/
    )
    if (header) {
      const [, userId, packageName, name] = header
      service = {
        component: `${packageName}/${name}`,
        packageName,
        processName: null,
        userId: Number(userId),
        pid: null,
        running: false,
        startRequested: false,
        permission: null,
        foreground: null,
      }
      services.push(service)
      continue
    }
    // Anything indented two spaces or less starts a different entry
    if (/^ {0,2}(\*|[A-Z])/.test(line)) service = null
    if (!service) continue

    let match: RegExpMatchArray | null
    if ((match = line.match(/^ {4}processName=(\S+)/))) {
      service.processName = match[1]
    } else if ((match = line.match(/^ {4}permission=(\S+)/))) {
      service.permission = match[1]
    } else if ((match = line.match(/^ {4}app=ProcessRecord\{\S+ (\d+):/))) {
      service.pid = Number(match[1])
      service.running = true
    } else if (/^ {4}startRequested=true/.test(line)) {
      service.startRequested = true
    }
  }
  return services
}

import type { IUser } from '../types.ts'

// pm list users
export function parseUsers(text: string): IUser[] {
  return [...text.matchAll(/UserInfo\{(\d+):([^:}]*):/g)].map((m) => ({
    id: Number(m[1]),
    name: m[2],
  }))
}

// A setting holding component names separated by ":"
export function parseComponents(text: string) {
  const value = text.trim()
  return value && value !== 'null' ? value.split(':').filter(Boolean) : []
}

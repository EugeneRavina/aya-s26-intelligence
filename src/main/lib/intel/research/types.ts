// What a public source says about a package name
export interface IResearch {
  packageName: string
  source: string
  checkedAt: string
  // false: the source has no entry under this package name
  listed: boolean
  name: string | null
  developer: string | null
  category: string | null
  description: string | null
}

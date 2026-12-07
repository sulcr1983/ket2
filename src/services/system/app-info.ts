import pkg from '../../../package.json'

export interface AppInfo {
  name: string
  version: string
  description?: string
}

export function getAppInfo(): AppInfo {
  return {
    name: pkg.name,
    version: pkg.version,
    description: pkg.description,
  }
}

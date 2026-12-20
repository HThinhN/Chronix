export const MAX_PROFILE_NAME_LENGTH = 15

export function normalizeProfileName(name: string): string {
  return name.trim().normalize('NFC')
}

export function profileNameLength(name: string): number {
  return Array.from(normalizeProfileName(name)).length
}

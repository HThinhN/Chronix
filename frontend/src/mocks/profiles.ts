import type { Profile } from '../types/profile'

export const previousProfiles: Pick<Profile, 'name' | 'status'>[] = [
  { name: 'Nova', status: 'DEAD' },
  { name: 'Orion', status: 'DELETED' },
]

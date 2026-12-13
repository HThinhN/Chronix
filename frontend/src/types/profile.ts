export interface Profile {
  id: string
  name: string
  avatar: string
  status: 'ACTIVE' | 'DEAD' | 'DELETED'
}

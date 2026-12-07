export const ROLES = ['admin', 'sales', 'finance', 'logistics', 'support'] as const

export type Role = (typeof ROLES)[number]

export type User = {
  id: number
  name: string
  email: string
  role: Role
}

export type Credentials = { email: string; password: string }

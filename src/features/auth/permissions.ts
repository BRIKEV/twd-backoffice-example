import type { Role, User } from './types'

/** The parts of the back office, one per sidebar group. */
export const AREAS = ['sales', 'finance', 'catalog', 'logistics', 'support'] as const

export type Area = (typeof AREAS)[number]

export const areaLabel: Record<Area, string> = {
  sales: 'Sales',
  finance: 'Finance',
  catalog: 'Catalog',
  logistics: 'Logistics',
  support: 'Support',
}

export const roleLabel: Record<Role, string> = {
  admin: 'Admin',
  sales: 'Sales',
  finance: 'Finance',
  logistics: 'Logistics',
  support: 'Support',
}

const areasByRole: Record<Role, readonly Area[]> = {
  admin: AREAS,
  sales: ['sales', 'catalog'],
  finance: ['finance', 'sales'],
  logistics: ['logistics', 'catalog'],
  support: ['support', 'sales'],
}

/** Actions some roles that can see an area still cannot take. */
const capabilities = {
  /** Create, edit and move orders through their statuses. */
  'orders:write': ['admin', 'sales'],
  /** Delete a draft order for good. */
  'orders:delete': ['admin'],
} satisfies Record<string, readonly Role[]>

export type Capability = keyof typeof capabilities

export const canAccess = (user: User, area: Area) => areasByRole[user.role].includes(area)

export const can = (user: User, capability: Capability) =>
  (capabilities[capability] as readonly Role[]).includes(user.role)

const homeByArea: Record<Area, string> = {
  sales: '/orders',
  finance: '/invoices',
  catalog: '/products',
  logistics: '/shipments',
  support: '/tickets',
}

/** Where a user lands after signing in: the first page of their first area. */
export const homePath = (user: User) => homeByArea[areasByRole[user.role][0]!]

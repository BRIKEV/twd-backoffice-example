import type { User } from '@/features/auth/types'

/** One user per role, as GET /api/me answers for them. */
export const users = {
  admin: { id: 1, name: 'Ana Torres', email: 'ana@backoffice.dev', role: 'admin' },
  sales: { id: 3, name: 'Marco Ruiz', email: 'marco@backoffice.dev', role: 'sales' },
  finance: { id: 4, name: 'Lena Vogel', email: 'lena@backoffice.dev', role: 'finance' },
  logistics: { id: 5, name: 'Omar Haddad', email: 'omar@backoffice.dev', role: 'logistics' },
  support: { id: 2, name: 'Sofia Marin', email: 'sofia@backoffice.dev', role: 'support' },
} satisfies Record<string, User>

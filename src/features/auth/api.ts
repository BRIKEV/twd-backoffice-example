import { http } from '@/lib/http'

import type { Credentials, User } from './types'

export const authApi = {
  me: async () => (await http.get<User>('/me')).data,
  login: async (credentials: Credentials) => (await http.post<User>('/login', credentials)).data,
  logout: async () => {
    await http.post('/logout')
  },
}

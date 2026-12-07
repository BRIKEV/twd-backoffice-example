import { zodResolver } from '@hookform/resolvers/zod'
import { isAxiosError } from 'axios'
import { BoxesIcon } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useNavigate, useSearchParams } from 'react-router'
import { z } from 'zod'

import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { authApi } from '../api'
import { homePath, roleLabel } from '../permissions'
import { session, useSession } from '../session'
import type { Role } from '../types'

const loginSchema = z.object({
  email: z.email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})

type LoginValues = z.infer<typeof loginSchema>

/** The accounts db.json ships with, all with the password below. */
export const DEMO_PASSWORD = 'demo1234'
const demoAccounts: { name: string; email: string; role: Role }[] = [
  { name: 'Ana Torres', email: 'ana@backoffice.dev', role: 'admin' },
  { name: 'Marco Ruiz', email: 'marco@backoffice.dev', role: 'sales' },
  { name: 'Lena Vogel', email: 'lena@backoffice.dev', role: 'finance' },
  { name: 'Omar Haddad', email: 'omar@backoffice.dev', role: 'logistics' },
  { name: 'Sofia Marin', email: 'sofia@backoffice.dev', role: 'support' },
]

// Only paths inside the app: a redirect to another site would be an open redirect.
const safeRedirect = (value: string | null) =>
  value && value.startsWith('/') && !value.startsWith('//') ? value : undefined

export function LoginPage() {
  const current = useSession()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const redirect = safeRedirect(params.get('redirect'))
  const [failure, setFailure] = useState<string>()
  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  })
  const { errors, isSubmitting } = form.formState

  if (current.status === 'signed-in') {
    return <Navigate to={redirect ?? homePath(current.user)} replace />
  }

  const submit = form.handleSubmit(async (credentials) => {
    setFailure(undefined)
    try {
      const user = await authApi.login(credentials)
      session.signedIn(user)
      await navigate(redirect ?? homePath(user), { replace: true })
    } catch (error) {
      setFailure(
        isAxiosError(error) && error.response?.status === 401
          ? 'Wrong email or password'
          : 'Could not sign in. Try again.',
      )
    }
  })

  const fillAccount = (email: string) => {
    form.setValue('email', email)
    form.setValue('password', DEMO_PASSWORD)
  }

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted p-6">
      <div className="w-full max-w-sm space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>
              <h1 className="flex items-center gap-2 text-xl">
                <BoxesIcon className="size-5" />
                Sign in to Backoffice
              </h1>
            </CardTitle>
            <CardDescription>Use your work email and password.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submit} noValidate>
              <FieldGroup>
                {params.get('expired') === 'true' && (
                  <Alert>
                    <AlertDescription>Your session has expired. Sign in again.</AlertDescription>
                  </Alert>
                )}
                {failure && (
                  <Alert variant="destructive">
                    <AlertDescription>{failure}</AlertDescription>
                  </Alert>
                )}
                <Field data-invalid={!!errors.email}>
                  <FieldLabel htmlFor="email">Email</FieldLabel>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="username"
                    aria-invalid={!!errors.email}
                    {...form.register('email')}
                  />
                  <FieldError errors={[errors.email]} />
                </Field>
                <Field data-invalid={!!errors.password}>
                  <FieldLabel htmlFor="password">Password</FieldLabel>
                  <Input
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={!!errors.password}
                    {...form.register('password')}
                  />
                  <FieldError errors={[errors.password]} />
                </Field>
                <Button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? 'Signing in…' : 'Sign in'}
                </Button>
              </FieldGroup>
            </form>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Demo accounts</h2>
            </CardTitle>
            <CardDescription>One per role. The password is {DEMO_PASSWORD}.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul aria-label="Demo accounts" className="space-y-1">
              {demoAccounts.map((account) => (
                <li key={account.email}>
                  <Button
                    variant="link"
                    className="h-auto p-0"
                    onClick={() => fillAccount(account.email)}
                  >
                    {account.name} · {roleLabel[account.role]}
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  )
}

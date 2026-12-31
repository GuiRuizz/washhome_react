import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { GoogleButton, googleSignInEnabled, OrDivider } from '~/components/google-button'
import { Button, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { safeRedirect, validate, validators } from '~/lib/format'
import { useFeature } from '~/lib/features'
import { homeFor } from '~/lib/models'
import { useLogin } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_auth/login')({
  head: () => ({ meta: [{ title: m.sign_in_wash_home() }] }),
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const login = useLogin()
  const passwordReset = useFeature('password_reset')
  const googleOn = useFeature('google_login')
  const [values, setValues] = useState({ email: '', password: '' })
  const [errors, setErrors] = useState<Partial<typeof values>>({})
  const [showPassword, setShowPassword] = useState(false)

  const set = (field: keyof typeof values) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, { email: validators.email, password: validators.password })
    setErrors(found)
    if (Object.keys(found).length) return
    login.mutate(
      { email: values.email.trim(), password: values.password },
      { onSuccess: ({ user }) => navigate({ to: safeRedirect(redirect, homeFor(user.role)) }) },
    )
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold">{m.welcome_back()}</h1>
      <p className="mt-2 text-muted">{m.sign_in_to_book_and_follow_your()}</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder={m.you_email_com()}
          icon={<Mail />}
          value={values.email}
          onChange={set('email')}
          error={errors.email}
        />
        <TextField
          label={m.password()}
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="••••••"
          icon={<Lock />}
          value={values.password}
          onChange={set('password')}
          error={errors.password}
          trailing={
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              aria-label={showPassword ? m.hide_password() : m.show_password()}
              className="grid size-10 cursor-pointer place-items-center rounded-full text-muted hover:bg-border/60"
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          }
        />
        {passwordReset && (
          <div className="text-right">
            <Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
              {m.i_forgot_my_password()}
            </Link>
          </div>
        )}

        {login.isError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {errorMessage(login.error)}
          </p>
        )}

        <Button type="submit" block loading={login.isPending}>
          {m.sign_in()}
        </Button>
      </form>

      {googleSignInEnabled && googleOn && (
        <div className="mt-6 space-y-6">
          <OrDivider />
          <GoogleButton redirect={redirect} />
          <p className="text-center text-xs text-muted">
            {m.google_access_is_for_customers_washers_sign()}
          </p>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-muted">
        {m.no_account_yet()}{' '}
        <Link to="/register" search={{ redirect }} className="font-semibold text-primary hover:underline">
          {m.sign_up()}
        </Link>
      </p>
    </div>
  )
}

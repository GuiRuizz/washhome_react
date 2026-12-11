import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { GoogleButton, googleSignInEnabled, OrDivider } from '~/components/google-button'
import { Button, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { safeRedirect, validate, validators } from '~/lib/format'
import { homeFor } from '~/lib/models'
import { useLogin } from '~/lib/queries'

export const Route = createFileRoute('/_auth/login')({
  head: () => ({ meta: [{ title: 'Entrar · Wash Home' }] }),
  component: LoginPage,
})

function LoginPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const login = useLogin()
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
      <h1 className="font-display text-3xl font-extrabold">Bem-vindo de volta</h1>
      <p className="mt-2 text-muted">Entre para agendar e acompanhar suas lavagens.</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="voce@email.com"
          icon={<Mail />}
          value={values.email}
          onChange={set('email')}
          error={errors.email}
        />
        <TextField
          label="Senha"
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
              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              className="grid size-10 cursor-pointer place-items-center rounded-full text-muted hover:bg-border/60"
            >
              {showPassword ? <EyeOff className="size-5" /> : <Eye className="size-5" />}
            </button>
          }
        />
        <div className="text-right">
          <Link to="/forgot-password" className="text-sm font-semibold text-primary hover:underline">
            Esqueci minha senha
          </Link>
        </div>

        {login.isError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {errorMessage(login.error)}
          </p>
        )}

        <Button type="submit" block loading={login.isPending}>
          Entrar
        </Button>
      </form>

      {googleSignInEnabled && (
        <div className="mt-6 space-y-6">
          <OrDivider />
          <GoogleButton redirect={redirect} />
          <p className="text-center text-xs text-muted">
            O acesso com Google é para clientes. Washers entram com e-mail e senha.
          </p>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-muted">
        Ainda não tem conta?{' '}
        <Link to="/register" search={{ redirect }} className="font-semibold text-primary hover:underline">
          Criar conta
        </Link>
      </p>

      <div className="mt-8 rounded-[var(--radius-card)] border border-dashed border-border p-4 text-sm text-muted">
        <p className="font-medium text-fg">Conta de demonstração</p>
        <p className="mt-1">
          demo@washhome.com · 123456{' '}
          <button
            type="button"
            className="cursor-pointer font-semibold text-primary hover:underline"
            onClick={() => setValues({ email: 'demo@washhome.com', password: '123456' })}
          >
            Preencher
          </button>
        </p>
      </div>
    </div>
  )
}

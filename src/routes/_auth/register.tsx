import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Lock, Mail, Phone, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { GoogleButton, googleSignInEnabled, OrDivider } from '~/components/google-button'
import { Button, Switch, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { masks, safeRedirect, validate, validators } from '~/lib/format'
import { useFeature } from '~/lib/features'
import { homeFor } from '~/lib/models'
import { useRegister } from '~/lib/queries'

export const Route = createFileRoute('/_auth/register')({
  head: () => ({ meta: [{ title: 'Criar conta · Wash Home' }] }),
  component: RegisterPage,
})

function RegisterPage() {
  const navigate = useNavigate()
  const { redirect } = Route.useSearch()
  const register = useRegister()
  const googleOn = useFeature('google_login')
  const [values, setValues] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<typeof values>>({})
  const [asWasher, setAsWasher] = useState(false)

  const set = (field: keyof typeof values, mask?: (v: string) => string) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: mask ? mask(e.target.value) : e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, {
      name: validators.name,
      email: validators.email,
      phone: validators.phone,
      password: validators.password,
      confirm: (v) => (v !== values.password ? 'As senhas não conferem' : undefined),
    })
    setErrors(found)
    if (Object.keys(found).length) return
    register.mutate(
      {
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.replace(/\D/g, ''),
        password: values.password,
        role: asWasher ? 'provider' : 'customer',
      },
      { onSuccess: ({ user }) => navigate({ to: safeRedirect(redirect, homeFor(user.role)) }) },
    )
  }

  return (
    <div>
      <h1 className="font-display text-3xl font-extrabold">Criar conta</h1>
      <p className="mt-2 text-muted">Leva menos de um minuto.</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <TextField
          label="Nome completo"
          autoComplete="name"
          icon={<User />}
          value={values.name}
          onChange={set('name')}
          error={errors.name}
        />
        <TextField
          label="E-mail"
          type="email"
          autoComplete="email"
          icon={<Mail />}
          value={values.email}
          onChange={set('email')}
          error={errors.email}
        />
        <TextField
          label="Telefone"
          type="tel"
          autoComplete="tel"
          placeholder="(11) 99999-9999"
          icon={<Phone />}
          value={values.phone}
          onChange={set('phone', masks.phone)}
          error={errors.phone}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label="Senha"
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={values.password}
            onChange={set('password')}
            error={errors.password}
          />
          <TextField
            label="Confirmar senha"
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={values.confirm}
            onChange={set('confirm')}
            error={errors.confirm}
          />
        </div>

        <label className="flex items-center justify-between gap-4 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-4">
          <span>
            <span className="block font-medium">Quero ser Washer</span>
            <span className="text-sm text-muted">Cadastre-se para prestar o serviço de lavagem.</span>
          </span>
          <Switch checked={asWasher} onChange={setAsWasher} label="Quero ser Washer" />
        </label>

        {register.isError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {errorMessage(register.error)}
          </p>
        )}

        <Button type="submit" block loading={register.isPending}>
          Criar conta
        </Button>
      </form>

      {googleSignInEnabled && googleOn && (
        <div className="mt-6 space-y-6">
          <OrDivider />
          {asWasher ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-border px-4 py-3 text-center text-sm text-muted">
              O cadastro de Washer é feito só com e-mail e senha.
            </p>
          ) : (
            <GoogleButton redirect={redirect} text="signup_with" />
          )}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-muted">
        Já tem conta?{' '}
        <Link to="/login" search={{ redirect }} className="font-semibold text-primary hover:underline">
          Entrar
        </Link>
      </p>
    </div>
  )
}

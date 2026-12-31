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
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_auth/register')({
  head: () => ({ meta: [{ title: m.sign_up_wash_home() }] }),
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
      confirm: (v) => (v !== values.password ? m.the_passwords_do_not_match() : undefined),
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
      <h1 className="font-display text-3xl font-extrabold">{m.sign_up()}</h1>
      <p className="mt-2 text-muted">{m.it_takes_less_than_a_minute()}</p>

      <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
        <TextField
          label={m.full_name()}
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
          label={m.phone_2()}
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
            label={m.password()}
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={values.password}
            onChange={set('password')}
            error={errors.password}
          />
          <TextField
            label={m.confirm_password()}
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
            <span className="block font-medium">{m.i_want_to_be_a_washer()}</span>
            <span className="text-sm text-muted">{m.sign_up_to_work_as_a_car()}</span>
          </span>
          <Switch checked={asWasher} onChange={setAsWasher} label={m.i_want_to_be_a_washer()} />
        </label>

        {register.isError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {errorMessage(register.error)}
          </p>
        )}

        <Button type="submit" block loading={register.isPending}>
          {m.sign_up()}
        </Button>
      </form>

      {googleSignInEnabled && googleOn && (
        <div className="mt-6 space-y-6">
          <OrDivider />
          {asWasher ? (
            <p className="rounded-[var(--radius-control)] border border-dashed border-border px-4 py-3 text-center text-sm text-muted">
              {m.washers_sign_up_only_with_e_mail()}
            </p>
          ) : (
            <GoogleButton redirect={redirect} text="signup_with" />
          )}
        </div>
      )}

      <p className="mt-8 text-center text-sm text-muted">
        {m.already_have_an_account()}{' '}
        <Link to="/login" search={{ redirect }} className="font-semibold text-primary hover:underline">
          {m.sign_in()}
        </Link>
      </p>
    </div>
  )
}

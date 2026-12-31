import { createFileRoute, Link } from '@tanstack/react-router'
import { CircleCheck, KeyRound, Lock, Mail } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, PageHeader, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { validators } from '~/lib/format'
import { useForgotPassword, useResetPassword } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({ meta: [{ title: m.recover_password_wash_home() }] }),
  component: ForgotPasswordPage,
})

const RESEND_SECONDS = 60 // the API ignores requests made sooner

// Step 1 e-mails a 6-digit code; step 2 uses it to set the new password. A
// local API without an e-mail provider returns the code in the response.
function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const reset = useResetPassword()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string>()
  const [sent, setSent] = useState(false)
  const [wait, setWait] = useState(0)
  const [code, setCode] = useState('')
  const [codeError, setCodeError] = useState<string>()
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const sendCode = () =>
    forgot.mutate(email.trim(), {
      onSuccess: (data) => {
        reset.reset()
        setSent(true)
        setWait(RESEND_SECONDS)
        setCode(data.resetCode ?? '')
      },
    })

  const requestReset = (e: FormEvent) => {
    e.preventDefault()
    const error = validators.email(email)
    setEmailError(error)
    if (!error) sendCode()
  }

  const submitReset = (e: FormEvent) => {
    e.preventDefault()
    const invalidCode = code.length === 6 ? undefined : m.enter_the_6_digits_of_the_code()
    const invalidPassword = validators.password(password)
    setCodeError(invalidCode)
    setPasswordError(invalidPassword)
    if (invalidCode || invalidPassword) return
    reset.mutate({ email: email.trim(), code, newPassword: password })
  }

  if (reset.isSuccess) {
    return (
      <div className="text-center">
        <CircleCheck className="animate-pop mx-auto size-16 text-success" />
        <h1 className="font-display mt-6 text-2xl font-extrabold">{m.password_changed()}</h1>
        <p className="mt-2 text-muted">{m.now_just_sign_in_with_the_new()}</p>
        <Link to="/login" className="mt-8 block">
          <Button block>{m.go_to_sign_in()}</Button>
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title={m.recover_password()} back="/login" />

      {!sent ? (
        <form key="email" onSubmit={requestReset} className="space-y-4" noValidate>
          <p className="text-muted">{m.enter_your_e_mail_and_we_will()}</p>
          <TextField
            label="E-mail"
            type="email"
            autoComplete="email"
            icon={<Mail />}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
          />
          {forgot.isError && <p className="text-sm text-error">{errorMessage(forgot.error)}</p>}
          <Button type="submit" block loading={forgot.isPending}>
            {m.send_code()}
          </Button>
        </form>
      ) : (
        <form key="reset" onSubmit={submitReset} className="space-y-4" noValidate>
          <p className="text-muted">
            {m.if_text()} <strong className="break-words text-fg">{email.trim()}</strong> {m.has_an_account_the_code_arrives_in()}
          </p>
          <TextField
            label={m.n_6_digit_code()}
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            icon={<KeyRound />}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={codeError}
            hint={forgot.data?.resetCode ? m.filled_in_automatically_in_the_development_environment() : undefined}
          />
          <TextField
            label={m.new_password()}
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError}
          />
          {reset.isError && <p className="text-sm text-error">{errorMessage(reset.error)}</p>}
          <Button type="submit" block loading={reset.isPending}>
            {m.reset_password()}
          </Button>
          {forgot.isError && <p className="text-sm text-error">{errorMessage(forgot.error)}</p>}
          <div className="flex flex-wrap justify-between gap-x-4 gap-y-2 text-sm font-semibold">
            <button
              type="button"
              className="min-h-11 text-primary hover:underline"
              onClick={() => {
                setSent(false)
                setCode('')
                reset.reset()
              }}
            >
              {m.use_another_e_mail()}
            </button>
            <button
              type="button"
              className="min-h-11 text-primary hover:underline disabled:text-muted disabled:no-underline"
              disabled={wait > 0 || forgot.isPending}
              onClick={sendCode}
            >
              {wait > 0 ? m.resend_code_in_s({ wait }) : m.resend_code()}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

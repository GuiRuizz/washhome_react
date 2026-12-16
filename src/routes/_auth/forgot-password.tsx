import { createFileRoute, Link } from '@tanstack/react-router'
import { CircleCheck, KeyRound, Lock, Mail } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Button, PageHeader, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { validators } from '~/lib/format'
import { useForgotPassword, useResetPassword } from '~/lib/queries'

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({ meta: [{ title: 'Recuperar senha · Wash Home' }] }),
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
    const invalidCode = code.length === 6 ? undefined : 'Digite os 6 números do código'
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
        <h1 className="font-display mt-6 text-2xl font-extrabold">Senha alterada</h1>
        <p className="mt-2 text-muted">Agora é só entrar com a nova senha.</p>
        <Link to="/login" className="mt-8 block">
          <Button block>Ir para o login</Button>
        </Link>
      </div>
    )
  }

  return (
    <div>
      <PageHeader title="Recuperar senha" back="/login" />

      {!sent ? (
        <form key="email" onSubmit={requestReset} className="space-y-4" noValidate>
          <p className="text-muted">Informe seu e-mail e enviaremos um código para redefinir a senha.</p>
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
            Enviar código
          </Button>
        </form>
      ) : (
        <form key="reset" onSubmit={submitReset} className="space-y-4" noValidate>
          <p className="text-muted">
            Se <strong className="break-words text-fg">{email.trim()}</strong> tiver uma conta, o código chega em
            instantes. Confira também a caixa de spam.
          </p>
          <TextField
            label="Código de 6 dígitos"
            inputMode="numeric"
            autoComplete="one-time-code"
            autoFocus
            icon={<KeyRound />}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            error={codeError}
            hint={forgot.data?.resetCode ? 'Preenchido automaticamente no ambiente de desenvolvimento.' : undefined}
          />
          <TextField
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            icon={<Lock />}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={passwordError}
          />
          {reset.isError && <p className="text-sm text-error">{errorMessage(reset.error)}</p>}
          <Button type="submit" block loading={reset.isPending}>
            Redefinir senha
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
              Usar outro e-mail
            </button>
            <button
              type="button"
              className="min-h-11 text-primary hover:underline disabled:text-muted disabled:no-underline"
              disabled={wait > 0 || forgot.isPending}
              onClick={sendCode}
            >
              {wait > 0 ? `Reenviar código em ${wait}s` : 'Reenviar código'}
            </button>
          </div>
        </form>
      )}
    </div>
  )
}

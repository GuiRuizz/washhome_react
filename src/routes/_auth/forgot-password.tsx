import { createFileRoute, Link } from '@tanstack/react-router'
import { CircleCheck, KeyRound, Lock, Mail } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Button, PageHeader, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { validators } from '~/lib/format'
import { useForgotPassword, useResetPassword } from '~/lib/queries'

export const Route = createFileRoute('/_auth/forgot-password')({
  head: () => ({ meta: [{ title: 'Recuperar senha · Wash Home' }] }),
  component: ForgotPasswordPage,
})

// Step 1 requests a reset token. The Go API has no e-mail provider yet and,
// outside production, returns the token in the response; step 2 uses it.
function ForgotPasswordPage() {
  const forgot = useForgotPassword()
  const reset = useResetPassword()
  const [email, setEmail] = useState('')
  const [emailError, setEmailError] = useState<string>()
  const [token, setToken] = useState('')
  const [password, setPassword] = useState('')
  const [passwordError, setPasswordError] = useState<string>()

  const requestReset = (e: FormEvent) => {
    e.preventDefault()
    const error = validators.email(email)
    setEmailError(error)
    if (error) return
    forgot.mutate(email.trim(), {
      onSuccess: (data) => data.resetToken && setToken(data.resetToken),
    })
  }

  const submitReset = (e: FormEvent) => {
    e.preventDefault()
    const error = validators.password(password) ?? (token ? undefined : 'Informe o código recebido')
    setPasswordError(error)
    if (error) return
    reset.mutate({ token: token.trim(), newPassword: password })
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

      {!forgot.isSuccess ? (
        <form onSubmit={requestReset} className="space-y-4" noValidate>
          <p className="text-muted">Informe seu e-mail e enviaremos as instruções para redefinir a senha.</p>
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
            Enviar instruções
          </Button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="space-y-4" noValidate>
          <p className="rounded-[var(--radius-control)] bg-success/10 px-4 py-3 text-sm text-success">
            {forgot.data.message}
          </p>
          <TextField
            label="Código de redefinição"
            icon={<KeyRound />}
            value={token}
            onChange={(e) => setToken(e.target.value)}
            hint={forgot.data.resetToken ? 'Preenchido automaticamente no ambiente de desenvolvimento.' : undefined}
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
        </form>
      )}
    </div>
  )
}

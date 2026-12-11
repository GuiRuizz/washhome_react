import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { Image, Mail, Phone, User } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useToast } from '~/components/providers'
import { Avatar, Button, PageHeader, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { masks, validate, validators } from '~/lib/format'
import { useUpdateProfile } from '~/lib/queries'

export const Route = createFileRoute('/_app/profile/edit')({
  head: () => ({ meta: [{ title: 'Editar perfil · Wash Home' }] }),
  component: ProfileEditPage,
})

function ProfileEditPage() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const toast = useToast()
  const update = useUpdateProfile()
  const [values, setValues] = useState({
    name: user.name,
    phone: masks.phone(user.phone),
    photoUrl: user.photoUrl ?? '',
  })
  const [errors, setErrors] = useState<Partial<typeof values>>({})

  const set = (field: keyof typeof values, mask?: (v: string) => string) =>
    (e: { target: { value: string } }) =>
      setValues((v) => ({ ...v, [field]: mask ? mask(e.target.value) : e.target.value }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const found = validate(values, {
      name: validators.name,
      phone: validators.phone,
      photoUrl: (v) => {
        if (!v.trim()) return
        try {
          const url = new URL(v.trim())
          if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'Informe uma URL válida'
        } catch {
          return 'Informe uma URL válida'
        }
      },
    })
    setErrors(found)
    if (Object.keys(found).length) return
    update.mutate(
      {
        name: values.name.trim(),
        phone: values.phone.replace(/\D/g, ''),
        ...(values.photoUrl.trim() ? { photoUrl: values.photoUrl.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast('Perfil atualizado', 'success')
          navigate({ to: '/profile' })
        },
      },
    )
  }

  return (
    <div className="max-w-xl">
      <PageHeader title="Editar perfil" back="/profile" />
      <div className="mb-8 flex justify-center">
        <Avatar name={values.name || user.name} photoUrl={values.photoUrl.trim() || undefined} size={96} />
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label="Nome" icon={<User />} value={values.name} onChange={set('name')} error={errors.name} />
        <TextField label="E-mail" icon={<Mail />} value={user.email} disabled hint="O e-mail não pode ser alterado." />
        <TextField
          label="Telefone"
          type="tel"
          icon={<Phone />}
          value={values.phone}
          onChange={set('phone', masks.phone)}
          error={errors.phone}
        />
        <TextField
          label="URL da foto (opcional)"
          type="url"
          icon={<Image />}
          placeholder="https://..."
          value={values.photoUrl}
          onChange={set('photoUrl')}
          error={errors.photoUrl}
        />
        {update.isError && <p className="text-sm text-error">{errorMessage(update.error)}</p>}
        <Button type="submit" block loading={update.isPending}>
          Salvar
        </Button>
      </form>
    </div>
  )
}

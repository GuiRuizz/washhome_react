import { createFileRoute, useNavigate, useRouter } from '@tanstack/react-router'
import { Camera, LoaderCircle, Mail, Phone, Trash2, User } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { AvatarCrop } from '~/components/avatar-crop'
import { useToast } from '~/components/providers'
import { Avatar, Button, PageHeader, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { masks, validate, validators } from '~/lib/format'
import { useProfilePhoto, useUpdateProfile } from '~/lib/queries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/profile/edit')({
  head: () => ({ meta: [{ title: m.edit_profile_wash_home() }] }),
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
    })
    setErrors(found)
    if (Object.keys(found).length) return
    update.mutate(
      {
        name: values.name.trim(),
        phone: values.phone.replace(/\D/g, ''),
      },
      {
        onSuccess: () => {
          toast(m.profile_updated(), 'success')
          navigate({ to: '/profile' })
        },
      },
    )
  }

  return (
    <div className="max-w-xl">
      <PageHeader title={m.edit_profile()} back="/profile" />
      <div className="mb-8 flex justify-center">
        <PhotoPicker name={values.name || user.name} photoUrl={user.photoUrl} />
      </div>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <TextField label={m.name()} icon={<User />} value={values.name} onChange={set('name')} error={errors.name} />
        <TextField label="E-mail" icon={<Mail />} value={user.email} disabled hint={m.the_e_mail_cannot_be_changed()} />
        <TextField
          label={m.phone_2()}
          type="tel"
          icon={<Phone />}
          value={values.phone}
          onChange={set('phone', masks.phone)}
          error={errors.phone}
        />
        {update.isError && <p className="text-sm text-error">{errorMessage(update.error)}</p>}
        <Button type="submit" block loading={update.isPending}>
          {m.save()}
        </Button>
      </form>
    </div>
  )
}

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Profile photo: saved as soon as it is picked, apart from the form. */
function PhotoPicker({ name, photoUrl }: { name: string; photoUrl?: string }) {
  const router = useRouter()
  const toast = useToast()
  const photo = useProfilePhoto()
  const input = useRef<HTMLInputElement>(null)
  const [current, setCurrent] = useState(photoUrl)
  const [preview, setPreview] = useState<string>()
  const [cropping, setCropping] = useState<string>()

  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const save = (file: File | null) => {
    photo.mutate(file, {
      onSuccess: (user) => {
        setCurrent(user.photoUrl)
        // The layout reads the user from the route context: refresh it.
        router.invalidate()
        toast(file ? m.photo_updated() : m.photo_removed(), 'success')
      },
      onSettled: () => setPreview(undefined),
    })
  }

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!PHOTO_TYPES.includes(file.type)) return toast(m.choose_a_jpg_png_or_webp_photo(), 'error')
    // No size check here: the cropped 512 px JPEG is what gets uploaded.
    setCropping(URL.createObjectURL(file))
  }

  const closeCrop = () => {
    if (cropping) URL.revokeObjectURL(cropping)
    setCropping(undefined)
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative">
        <Avatar name={name} photoUrl={preview ?? current} size={96} />
        {photo.isPending && (
          <span className="absolute inset-0 grid place-items-center rounded-full bg-black/45 text-white">
            <LoaderCircle className="size-6 animate-spin" aria-label={m.saving_photo()} />
          </span>
        )}
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={photo.isPending}
          className="absolute -right-1 -bottom-1 grid size-9 place-items-center rounded-full border-2 border-bg bg-primary text-white shadow-sm transition hover:bg-primary-dark focus-visible:ring-3 focus-visible:ring-primary/40 focus-visible:outline-none disabled:opacity-60"
          aria-label={current ? m.change_photo() : m.add_photo()}
        >
          <Camera className="size-4" />
        </button>
        <input ref={input} type="file" accept={PHOTO_TYPES.join(',')} className="sr-only" tabIndex={-1} aria-hidden onChange={pick} />
      </div>
      {current && !photo.isPending && (
        <button
          type="button"
          onClick={() => save(null)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted transition hover:text-error"
        >
          <Trash2 className="size-3.5" />
          {m.remove_photo_2()}
        </button>
      )}
      {photo.isError && <p className="text-sm text-error">{errorMessage(photo.error)}</p>}
      {cropping && (
        <AvatarCrop
          src={cropping}
          onCancel={closeCrop}
          onDone={(file) => {
            closeCrop()
            setPreview(URL.createObjectURL(file))
            save(file)
          }}
        />
      )}
    </div>
  )
}

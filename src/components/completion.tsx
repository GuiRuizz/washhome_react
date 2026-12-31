// Finishing an order: the customer hands the Washer a 6-character code; if they
// won't, the Washer sends photos and support decides.
import { Camera, Check, Copy, ImagePlus, Info, KeyRound, LifeBuoy, ShieldAlert, X } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { errorMessage, mediaUrl } from '~/lib/api'
import { fmt } from '~/lib/format'
import { disputeStatusLabel, finalStage, vehicleDisplayName, type CompletionDispute, type Order, type ServicePhoto } from '~/lib/models'
import { useAddServicePhotos, useCompleteJob, useOpenDispute } from '~/lib/queries'
import { useToast } from './providers'
import { Badge, Button, Card, Dialog, TextArea, cx } from './ui'
import { m } from '~/paraglide/messages'

const CODE_LENGTH = 6
const MAX_PHOTOS = 6
const MAX_PHOTO_MB = 5
const MAX_STAGE_PHOTOS = 5
const cleanCode = (v: string) => v.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH)

// ---------------------------------------------------------------- customer

/** Shown to the customer while the car is being washed (or brought back from the detail shop). */
export function CompletionCodeCard({ order }: { order: Order }) {
  const [copied, setCopied] = useState(false)
  if (order.status !== finalStage(order.kind) || !order.completionCode) return null

  const copy = async () => {
    await navigator.clipboard?.writeText(order.completionCode!)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Card className="border-primary/30">
      <div className="flex items-center gap-2 text-sm font-semibold">
        <KeyRound className="size-4 text-primary dark:text-primary-light" /> {m.completion_code()}
      </div>
      <div className="mt-3 flex flex-col items-start gap-3">
        <p
          className="font-display text-4xl font-extrabold tracking-[0.25em] tabular-nums"
          aria-label={m.code({ join: order.completionCode.split('').join(' ') })}
        >
          {order.completionCode}
        </p>
        <Button variant="outline" size="sm" onClick={copy} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
          {copied ? m.copied() : m.copy()}
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted">
        {m.when_the_washer_finishes_check_the_car()}
      </p>
    </Card>
  )
}

// ---------------------------------------------------------------- before/after photos

const BEFORE_STATUSES: Order['status'][] = ['requested', 'accepted', 'onTheWay', 'arrived', 'quoteRequested', 'quoted']

/**
 * Before photos (customer, until the wash starts) and after photos (Washer,
 * while washing or once done): evidence in case of a complaint. A detail shop
 * sends "before" photos when it picks the car up and "after" photos when it
 * brings it back. The API keeps them forever and stamps the upload time itself.
 */
export function ServicePhotosCard({ order, viewer }: { order: Order; viewer: 'customer' | 'washer' }) {
  const shopPickup = order.kind === 'detail' && (order.status === 'pickingUp' || order.status === 'atShop')
  const stage = viewer === 'customer' || shopPickup ? 'before' : 'after'
  const open =
    viewer === 'customer'
      ? BEFORE_STATUSES.includes(order.status)
      : shopPickup || order.status === finalStage(order.kind) || order.status === 'completed'
  if (order.photos.length === 0 && !open) return null
  // Photos from before multi-car orders have no car: they belong to the first one.
  const carOf = (p: ServicePhoto) => p.orderItemId ?? order.items[0]?.id

  return (
    <Card className="space-y-4">
      <p className="flex items-center gap-2 font-semibold">
        <Camera className="size-4 text-primary dark:text-primary-light" /> {m.service_photos()}
      </p>
      {open && (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-warning" />
          {viewer === 'customer'
            ? m.optional_without_before_photos_you_cannot_prove()
            : shopPickup
              ? m.photograph_the_car_at_pickup_it_proves()
              : m.optional_without_after_photos_you_cannot_prove()}
        </p>
      )}
      {order.items.map((item) => (
        <CarPhotos
          key={item.id}
          orderId={order.id}
          itemId={item.id}
          title={order.items.length > 1 ? `${item.vehicle ? `${vehicleDisplayName(item.vehicle)} · ${item.vehicle.plate}` : m.car()}` : undefined}
          photos={order.photos.filter((p) => carOf(p) === item.id)}
          stage={stage}
          open={open}
        />
      ))}
      {open && (
        <p className="text-xs text-muted">
          {m.up_to_photos_per_car_jpg_png({ max: MAX_STAGE_PHOTOS, value: stage === 'before' ? m.from_before() : m.from_after(), max2: MAX_PHOTO_MB })}
        </p>
      )}
    </Card>
  )
}

/** Photos of one car of the order, and the picker for the viewer's stage. */
function CarPhotos({
  orderId,
  itemId,
  title,
  photos,
  stage,
  open,
}: {
  orderId: string
  itemId: string
  title?: string
  photos: ServicePhoto[]
  stage: 'before' | 'after'
  open: boolean
}) {
  const add = useAddServicePhotos(orderId)
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string>()
  const previews = usePreviews(files)

  const sent = photos.filter((p) => p.stage === stage)
  const room = MAX_STAGE_PHOTOS - sent.length - files.length
  const canAdd = open && MAX_STAGE_PHOTOS - sent.length > 0
  if (photos.length === 0 && !canAdd) return null

  const pick = (list: FileList | null) => {
    if (!list) return
    const picked = [...files, ...Array.from(list)]
    const tooBig = picked.find((f) => f.size > MAX_PHOTO_MB * 1024 * 1024)
    if (tooBig) return setError(m.has_more_than_mb({ name: tooBig.name, max: MAX_PHOTO_MB }))
    if (picked.length > MAX_STAGE_PHOTOS - sent.length) return setError(m.there_is_room_for_more_photos({ value: MAX_STAGE_PHOTOS - sent.length }))
    setError(undefined)
    setFiles(picked)
  }
  const send = () => {
    const form = new FormData()
    form.append('itemId', itemId)
    files.forEach((f) => form.append('photos', f))
    add.mutate(form, { onSuccess: () => setFiles([]) })
  }

  return (
    <div className={cx('space-y-3', title && 'border-t border-border pt-4')}>
      {title && <p className="text-sm font-semibold">{title}</p>}
      <PhotoGroup title={m.before()} photos={photos.filter((p) => p.stage === 'before')} />
      <PhotoGroup title={m.after()} photos={photos.filter((p) => p.stage === 'after')} />
      {canAdd && (
        <>
          <div className="flex flex-wrap gap-2">
            {previews.map((url, i) => (
              <div key={url} className="relative">
                <img src={url} alt={m.photo_to_send({ value: i + 1 })} className="size-20 rounded-[8px] border border-border object-cover" />
                <button
                  type="button"
                  aria-label={m.remove_photo({ value: i + 1 })}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-ink text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {room > 0 && (
              <>
                <PhotoPicker capture icon={<Camera className="size-5" />} label={m.take_photo()} onPick={pick} />
                <PhotoPicker icon={<ImagePlus className="size-5" />} label={m.gallery()} onPick={pick} />
              </>
            )}
          </div>
          {(error || add.isError) && (
            <p role="alert" className="text-sm text-error">
              {error ?? errorMessage(add.error)}
            </p>
          )}
          {files.length > 0 && (
            <Button block size="md" loading={add.isPending} onClick={send}>
              {m.send({ count: files.length, value: files.length === 1 ? m.photo() : m.photos() })}
            </Button>
          )}
        </>
      )}
    </div>
  )
}

function PhotoGroup({ title, photos }: { title: string; photos: ServicePhoto[] }) {
  if (photos.length === 0) return null
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">
        {title} <span className="font-normal text-muted">{m.sent_on()} {fmt.dateTime(photos[photos.length - 1]!.createdAt)}</span>
      </p>
      <PhotoStrip photos={photos.map((p) => p.url)} size="lg" />
    </div>
  )
}

// ---------------------------------------------------------------- Washer

/** Replaces "Concluir serviço" for the Washer: code entry, or photos for support. */
export function WasherCompletionCard({ order }: { order: Order }) {
  const toast = useToast()
  const complete = useCompleteJob(order.id)
  const [code, setCode] = useState('')
  const [disputeOpen, setDisputeOpen] = useState(false)

  const dispute = order.completionDispute
  const pending = dispute?.status === 'pending'
  const left = order.completionAttemptsLeft ?? 5
  const locked = left <= 0

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (code.length !== CODE_LENGTH) return
    complete.mutate(code, {
      onSuccess: () => toast(m.service_completed_the_payment_was_released(), 'success'),
      onError: () => setCode(''),
    })
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="font-semibold">{m.complete_service()}</p>
        <p className="mt-1 text-sm text-muted">
          {m.ask_the_customer_for_the_6_character()}
        </p>
      </div>

      {dispute && <DisputeStatus dispute={dispute} />}

      {locked ? (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          <ShieldAlert className="size-5 shrink-0" />
          {pending
            ? m.the_code_was_locked_after_too_many()
            : m.the_code_was_locked_after_too_many_2()}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <label htmlFor="completion-code" className="sr-only">
            {m.completion_code()}
          </label>
          <input
            id="completion-code"
            value={code}
            onChange={(e) => {
              setCode(cleanCode(e.target.value))
              complete.reset()
            }}
            inputMode="text"
            autoComplete="one-time-code"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="A1B2C3"
            maxLength={CODE_LENGTH}
            aria-invalid={complete.isError}
            aria-describedby="completion-code-help"
            className={cx(
              'font-display h-14 w-full rounded-[var(--radius-control)] border bg-surface text-center text-2xl font-extrabold tracking-[0.4em] uppercase outline-none',
              'placeholder:text-muted/40 focus:border-primary focus:ring-3 focus:ring-primary/15',
              complete.isError ? 'border-error' : 'border-border',
            )}
          />
          <p id="completion-code-help" className={cx('text-xs', complete.isError ? 'font-medium text-error' : 'text-muted')}>
            {complete.isError
              ? errorMessage(complete.error)
              : `${left} ${left === 1 ? m.attempt_left() : m.attempts_left()}.`}
          </p>
          <Button type="submit" block disabled={code.length !== CODE_LENGTH} loading={complete.isPending} icon={<Check className="size-5" />}>
            {m.complete_service()}
          </Button>
        </form>
      )}

      {!pending && (
        <button
          type="button"
          onClick={() => setDisputeOpen(true)}
          className="flex w-full cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline dark:text-primary-light"
        >
          <LifeBuoy className="size-4" /> {m.the_customer_wont_give_me_the_code()}
        </button>
      )}

      <DisputeDialog order={order} open={disputeOpen} onClose={() => setDisputeOpen(false)} />
    </Card>
  )
}

function DisputeStatus({ dispute }: { dispute: CompletionDispute }) {
  const tone = dispute.status === 'pending' ? 'warning' : dispute.status === 'approved' ? 'success' : dispute.status === 'rejected' ? 'error' : 'neutral'
  return (
    <div className="space-y-2 rounded-[var(--radius-control)] border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-semibold">{m.support_review()}</span>
        <Badge tone={tone}>{disputeStatusLabel[dispute.status]}</Badge>
      </div>
      <p className="text-xs text-muted">{m.sent_on_2()} {fmt.dateTime(dispute.createdAt)}</p>
      {dispute.status === 'pending' && (
        <p className="text-sm text-muted">{m.support_will_check_the_photos_and_release()}</p>
      )}
      {dispute.reviewNote && <p className="text-sm">“{dispute.reviewNote}”</p>}
      {dispute.status === 'rejected' && <p className="text-sm text-muted">{m.you_can_send_new_photos_or_ask()}</p>}
      <PhotoStrip photos={dispute.photos} />
    </div>
  )
}

export function PhotoStrip({ photos, size = 'sm' }: { photos: string[]; size?: 'sm' | 'lg' }) {
  return (
    <div className="flex flex-wrap gap-2">
      {photos.map((p, i) => (
        <a key={p} href={`/api/${p}`} target="_blank" rel="noreferrer" className="block">
          <img
            src={mediaUrl(p)}
            alt={m.service_photo({ value: i + 1 })}
            loading="lazy"
            className={cx('rounded-[8px] border border-border object-cover', size === 'lg' ? 'size-28' : 'size-14')}
          />
        </a>
      ))}
    </div>
  )
}

function DisputeDialog({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const openDispute = useOpenDispute(order.id)
  const [reason, setReason] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [error, setError] = useState<string>()
  const previews = usePreviews(files)

  const addFiles = (list: FileList | null) => {
    if (!list) return
    const picked = [...files, ...Array.from(list)]
    const tooBig = picked.find((f) => f.size > MAX_PHOTO_MB * 1024 * 1024)
    if (tooBig) return setError(m.has_more_than_mb({ name: tooBig.name, max: MAX_PHOTO_MB }))
    if (picked.length > MAX_PHOTOS) return setError(m.send_at_most_photos({ max: MAX_PHOTOS }))
    setError(undefined)
    setFiles(picked)
  }

  const submit = () => {
    if (reason.trim().length < 10) return setError(m.describe_what_happened_at_least_10_characters())
    if (files.length === 0) return setError(m.add_at_least_one_photo_of_the())
    const form = new FormData()
    form.append('reason', reason.trim())
    files.forEach((f) => form.append('photos', f))
    openDispute.mutate(form, {
      onSuccess: () => {
        toast(m.photos_sent_support_will_review_them(), 'success')
        setReason('')
        setFiles([])
        onClose()
      },
    })
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={m.ask_support_to_review()}
      description={m.show_that_the_service_was_done_support()}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button size="md" loading={openDispute.isPending} onClick={submit}>
            {m.send_for_review()}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextArea
          label={m.what_happened()}
          placeholder={m.e_g_i_finished_the_wash_at()}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={1000}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium">
            {m.photos_of_the_finished_car()} <span className="font-normal text-muted">({files.length}/{MAX_PHOTOS})</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {previews.map((url, i) => (
              <div key={url} className="relative">
                <img src={url} alt={m.photo_2({ value: i + 1 })} className="size-20 rounded-[8px] border border-border object-cover" />
                <button
                  type="button"
                  aria-label={m.remove_photo({ value: i + 1 })}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-ink text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {files.length < MAX_PHOTOS && (
              <>
                <PhotoPicker capture icon={<Camera className="size-5" />} label={m.take_photo()} onPick={addFiles} />
                <PhotoPicker icon={<ImagePlus className="size-5" />} label={m.gallery()} onPick={addFiles} />
              </>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">{m.jpg_png_or_webp_up_to_mb({ max: MAX_PHOTO_MB })}</p>
        </div>
        {(error || openDispute.isError) && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {error ?? errorMessage(openDispute.error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}

function PhotoPicker({ capture, icon, label, onPick }: { capture?: boolean; icon: ReactNode; label: string; onPick: (f: FileList | null) => void }) {
  return (
    <label className="grid size-20 cursor-pointer place-items-center content-center gap-1 rounded-[8px] border border-dashed border-border text-xs font-medium text-muted hover:border-primary hover:text-primary focus-within:border-primary">
      {icon}
      {label}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple={!capture}
        capture={capture ? 'environment' : undefined}
        className="sr-only"
        onChange={(e) => {
          onPick(e.target.files)
          e.target.value = ''
        }}
      />
    </label>
  )
}

/** Object URLs for local previews, revoked when the files change. */
function usePreviews(files: File[]) {
  const [urls, setUrls] = useState<string[]>([])
  useEffect(() => {
    const next = files.map((f) => URL.createObjectURL(f))
    setUrls(next)
    return () => next.forEach((u) => URL.revokeObjectURL(u))
  }, [files])
  return urls
}

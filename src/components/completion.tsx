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
        <KeyRound className="size-4 text-primary dark:text-primary-light" /> Código de conclusão
      </div>
      <div className="mt-3 flex flex-col items-start gap-3">
        <p
          className="font-display text-4xl font-extrabold tracking-[0.25em] tabular-nums"
          aria-label={`Código ${order.completionCode.split('').join(' ')}`}
        >
          {order.completionCode}
        </p>
        <Button variant="outline" size="sm" onClick={copy} icon={copied ? <Check className="size-4" /> : <Copy className="size-4" />}>
          {copied ? 'Copiado' : 'Copiar'}
        </Button>
      </div>
      <p className="mt-3 text-sm text-muted">
        Quando o Washer terminar, confira o carro e passe este código para ele. É com ele que o serviço é finalizado
        e o Washer recebe pelo trabalho.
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
        <Camera className="size-4 text-primary dark:text-primary-light" /> Fotos do serviço
      </p>
      {open && (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-warning/15 px-3 py-2.5 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-warning" />
          {viewer === 'customer'
            ? 'Opcional: sem fotos de antes, você não terá como provar o estado do carro se precisar reclamar.'
            : shopPickup
              ? 'Fotografe o carro na busca: é a prova do estado em que ele chegou à loja.'
              : 'Opcional: sem fotos de depois, você não terá como provar o serviço feito se o cliente reclamar.'}
        </p>
      )}
      {order.items.map((item) => (
        <CarPhotos
          key={item.id}
          orderId={order.id}
          itemId={item.id}
          title={order.items.length > 1 ? `${item.vehicle ? `${vehicleDisplayName(item.vehicle)} · ${item.vehicle.plate}` : 'Carro'}` : undefined}
          photos={order.photos.filter((p) => carOf(p) === item.id)}
          stage={stage}
          open={open}
        />
      ))}
      {open && (
        <p className="text-xs text-muted">
          Até {MAX_STAGE_PHOTOS} fotos {stage === 'before' ? 'de antes' : 'de depois'} por carro (JPG, PNG ou WebP, {MAX_PHOTO_MB} MB
          cada). Depois de enviadas, as fotos não podem ser trocadas nem apagadas.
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
    if (tooBig) return setError(`"${tooBig.name}" tem mais de ${MAX_PHOTO_MB} MB.`)
    if (picked.length > MAX_STAGE_PHOTOS - sent.length) return setError(`Cabem mais ${MAX_STAGE_PHOTOS - sent.length} fotos.`)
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
      <PhotoGroup title="Antes" photos={photos.filter((p) => p.stage === 'before')} />
      <PhotoGroup title="Depois" photos={photos.filter((p) => p.stage === 'after')} />
      {canAdd && (
        <>
          <div className="flex flex-wrap gap-2">
            {previews.map((url, i) => (
              <div key={url} className="relative">
                <img src={url} alt={`Foto ${i + 1} a enviar`} className="size-20 rounded-[8px] border border-border object-cover" />
                <button
                  type="button"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-ink text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {room > 0 && (
              <>
                <PhotoPicker capture icon={<Camera className="size-5" />} label="Tirar foto" onPick={pick} />
                <PhotoPicker icon={<ImagePlus className="size-5" />} label="Galeria" onPick={pick} />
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
              Enviar {files.length} {files.length === 1 ? 'foto' : 'fotos'}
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
        {title} <span className="font-normal text-muted">· enviadas em {fmt.dateTime(photos[photos.length - 1]!.createdAt)}</span>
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
      onSuccess: () => toast('Serviço concluído. O pagamento foi liberado.', 'success'),
      onError: () => setCode(''),
    })
  }

  return (
    <Card className="space-y-4">
      <div>
        <p className="font-semibold">Concluir serviço</p>
        <p className="mt-1 text-sm text-muted">
          Peça ao cliente o código de 6 caracteres que aparece no app dele. Sem o código, o pagamento não é liberado.
        </p>
      </div>

      {dispute && <DisputeStatus dispute={dispute} />}

      {locked ? (
        <p className="flex gap-2 rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
          <ShieldAlert className="size-5 shrink-0" />
          {pending
            ? 'O código foi bloqueado depois de muitas tentativas. Aguarde a análise do suporte.'
            : 'O código foi bloqueado depois de muitas tentativas. Envie fotos do serviço para o suporte analisar.'}
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-3" noValidate>
          <label htmlFor="completion-code" className="sr-only">
            Código de conclusão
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
              : `${left} ${left === 1 ? 'tentativa restante' : 'tentativas restantes'}.`}
          </p>
          <Button type="submit" block disabled={code.length !== CODE_LENGTH} loading={complete.isPending} icon={<Check className="size-5" />}>
            Concluir serviço
          </Button>
        </form>
      )}

      {!pending && (
        <button
          type="button"
          onClick={() => setDisputeOpen(true)}
          className="flex w-full cursor-pointer items-center justify-center gap-2 text-sm font-semibold text-primary hover:underline dark:text-primary-light"
        >
          <LifeBuoy className="size-4" /> O cliente não quer passar o código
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
        <span className="text-sm font-semibold">Análise do suporte</span>
        <Badge tone={tone}>{disputeStatusLabel[dispute.status]}</Badge>
      </div>
      <p className="text-xs text-muted">Enviada em {fmt.dateTime(dispute.createdAt)}</p>
      {dispute.status === 'pending' && (
        <p className="text-sm text-muted">O suporte vai conferir as fotos e liberar o pagamento se estiver tudo certo.</p>
      )}
      {dispute.reviewNote && <p className="text-sm">“{dispute.reviewNote}”</p>}
      {dispute.status === 'rejected' && <p className="text-sm text-muted">Você pode enviar novas fotos ou pedir o código ao cliente.</p>}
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
            alt={`Foto ${i + 1} do serviço`}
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
    if (tooBig) return setError(`"${tooBig.name}" tem mais de ${MAX_PHOTO_MB} MB.`)
    if (picked.length > MAX_PHOTOS) return setError(`Envie no máximo ${MAX_PHOTOS} fotos.`)
    setError(undefined)
    setFiles(picked)
  }

  const submit = () => {
    if (reason.trim().length < 10) return setError('Descreva o que aconteceu (pelo menos 10 caracteres).')
    if (files.length === 0) return setError('Adicione pelo menos uma foto do carro pronto.')
    const form = new FormData()
    form.append('reason', reason.trim())
    files.forEach((f) => form.append('photos', f))
    openDispute.mutate(form, {
      onSuccess: () => {
        toast('Fotos enviadas. O suporte vai analisar.', 'success')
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
      title="Solicitar análise do suporte"
      description="Mostre que o serviço foi feito. O suporte confere as fotos e libera o pagamento se estiver tudo certo."
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="md" loading={openDispute.isPending} onClick={submit}>
            Enviar para análise
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextArea
          label="O que aconteceu?"
          placeholder="Ex.: terminei a lavagem às 15h e o cliente não quis passar o código."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={1000}
        />
        <div>
          <p className="mb-1.5 text-sm font-medium">
            Fotos do carro pronto <span className="font-normal text-muted">({files.length}/{MAX_PHOTOS})</span>
          </p>
          <div className="flex flex-wrap gap-2">
            {previews.map((url, i) => (
              <div key={url} className="relative">
                <img src={url} alt={`Foto ${i + 1}`} className="size-20 rounded-[8px] border border-border object-cover" />
                <button
                  type="button"
                  aria-label={`Remover foto ${i + 1}`}
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="absolute -top-2 -right-2 grid size-6 cursor-pointer place-items-center rounded-full bg-ink text-white"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            {files.length < MAX_PHOTOS && (
              <>
                <PhotoPicker capture icon={<Camera className="size-5" />} label="Tirar foto" onPick={addFiles} />
                <PhotoPicker icon={<ImagePlus className="size-5" />} label="Galeria" onPick={addFiles} />
              </>
            )}
          </div>
          <p className="mt-1.5 text-xs text-muted">JPG, PNG ou WebP, até {MAX_PHOTO_MB} MB cada.</p>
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

// Product form for the admin store and the sponsor panel. The API decides
// what each side may change: sponsors never set featured, sponsored or seller,
// and publish only after the Wash Home team approves the product once.
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from '@tanstack/react-router'
import { ArrowLeft, ArrowRight, ExternalLink, History, ImagePlus, Plus, Star, Trash2, X } from 'lucide-react'
import { useRef, useState, type FormEvent } from 'react'
import { errorMessage, mediaUrl } from '~/lib/api'
import { fmt } from '~/lib/format'
import {
  adminCategoriesQuery,
  adminSellersQuery,
  moneyInput,
  parseMoney,
  productHistoryQuery,
  productStatusLabel,
  productStatusTone,
  storeCategoriesQuery,
  useDeleteProduct,
  useDeleteProductImage,
  useProductStatus,
  useReorderProductImages,
  useSaveProduct,
  useUploadProductImages,
  type Category,
  type PanelBase,
  type Product,
  type ProductInput,
  type ProductSpec,
  type ProductStatus,
} from '~/lib/store'
import { useToast } from '../providers'
import { Badge, Button, Card, ConfirmDialog, Field, Spinner, Switch, TextArea, TextField, cx } from '../ui'

const MAX_IMAGES = 12
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

const selectClass =
  'h-12 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-base text-fg outline-none focus:border-primary focus:ring-3 focus:ring-primary/15'

interface FormState {
  name: string
  sku: string
  categoryId: string
  brand: string
  summary: string
  description: string
  price: string
  compareAt: string
  stock: string
  specs: ProductSpec[]
  featured: boolean
  sponsored: boolean
  sellerId: string
}

const toForm = (p?: Product): FormState => ({
  name: p?.name ?? '',
  sku: p?.sku ?? '',
  categoryId: p?.categoryId ?? '',
  brand: p?.brand ?? '',
  summary: p?.summary ?? '',
  description: p?.description ?? '',
  price: moneyInput(p?.priceCents ?? 0),
  compareAt: moneyInput(p?.compareAtPriceCents ?? 0),
  stock: p ? String(p.stock) : '0',
  specs: p?.specs ?? [],
  featured: p?.featured ?? false,
  sponsored: p?.sponsored ?? false,
  sellerId: '',
})

export function ProductEditor({ base, product }: { base: PanelBase; product?: Product }) {
  const admin = base === 'admin/store'
  const navigate = useNavigate()
  const toast = useToast()
  const save = useSaveProduct(base, product?.id)
  const [form, setForm] = useState<FormState>(() => toForm(product))
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({})
  // Admins also see inactive categories.
  const adminCategories = useQuery({ ...adminCategoriesQuery, enabled: admin })
  const publicCategories = useQuery({ ...storeCategoriesQuery, enabled: !admin })
  const categories = admin ? adminCategories : publicCategories
  const sellers = useQuery({ ...adminSellersQuery, enabled: admin && !product })
  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const price = parseMoney(form.price)
    const compareAt = form.compareAt ? parseMoney(form.compareAt) : 0
    const stock = Number(form.stock)
    const errs: typeof errors = {}
    if (form.name.trim().length < 3) errs.name = 'Informe o nome (mínimo 3 letras)'
    if (!form.sku.trim()) errs.sku = 'Informe o código do produto'
    if (!form.categoryId) errs.categoryId = 'Escolha a categoria'
    if (!(price > 0)) errs.price = 'Informe um preço válido'
    if (Number.isNaN(compareAt) || (compareAt > 0 && compareAt <= price)) errs.compareAt = 'Deve ser maior que o preço'
    if (!Number.isInteger(stock) || stock < 0) errs.stock = 'Informe um número inteiro'
    const specs = form.specs.map((s) => ({ label: s.label.trim(), value: s.value.trim() })).filter((s) => s.label || s.value)
    if (specs.some((s) => !s.label || !s.value)) errs.specs = 'Preencha nome e valor de cada característica'
    setErrors(errs)
    if (Object.keys(errs).length) return

    const input: ProductInput = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      categoryId: form.categoryId,
      brand: form.brand.trim(),
      summary: form.summary.trim(),
      description: form.description.trim(),
      priceCents: price,
      compareAtPriceCents: compareAt,
      stock,
      specs,
    }
    if (admin) {
      input.featured = form.featured
      input.sponsored = form.sponsored
      if (!product && form.sellerId) input.sellerId = form.sellerId
    }
    save.mutate(input, {
      onSuccess: (saved) => {
        toast(product ? 'Produto salvo' : 'Produto criado. Agora adicione as fotos.', 'success')
        if (!product) {
          navigate({
            to: admin ? '/admin/store/products/$productId' : '/sponsor/products/$productId',
            params: { productId: saved.id },
            replace: true,
          })
        }
      },
    })
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_20rem] xl:items-start">
      <form onSubmit={submit} noValidate className="space-y-6">
        <Card className="space-y-4">
          <h2 className="font-bold">Informações</h2>
          <TextField label="Nome" value={form.name} error={errors.name} maxLength={160} onChange={(e) => set('name', e.target.value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField label="Código (SKU)" value={form.sku} error={errors.sku} maxLength={60} onChange={(e) => set('sku', e.target.value)} />
            <TextField label="Marca" value={form.brand} maxLength={80} onChange={(e) => set('brand', e.target.value)} />
          </div>
          <Field label="Categoria" error={errors.categoryId} htmlFor="product-category">
            <select id="product-category" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)} className={cx(selectClass, errors.categoryId && 'border-error')}>
              <option value="">Escolha a categoria</option>
              {(categories.data ?? []).map((root: Category) => (
                <optgroup key={root.id} label={root.name}>
                  <option value={root.id}>{root.name} (geral)</option>
                  {root.children?.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </Field>
          {admin && !product && (
            <Field label="Vendedor" hint="Sem escolha, o produto é da própria Wash Home." htmlFor="product-seller">
              <select id="product-seller" value={form.sellerId} onChange={(e) => set('sellerId', e.target.value)} className={selectClass}>
                <option value="">Wash Home</option>
                {sellers.data
                  ?.filter((s) => s.kind === 'sponsor')
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
          )}
          <TextField label="Resumo" hint="Uma frase que aparece perto do preço." value={form.summary} maxLength={255} onChange={(e) => set('summary', e.target.value)} />
          <TextArea label="Descrição" value={form.description} maxLength={10000} rows={6} onChange={(e) => set('description', e.target.value)} />
        </Card>

        <Card className="space-y-4">
          <h2 className="font-bold">Preço e estoque</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <TextField label="Preço (R$)" inputMode="decimal" placeholder="0,00" value={form.price} error={errors.price} onChange={(e) => set('price', e.target.value.replace(/[^\d,.]/g, ''))} />
            <TextField label="Preço antigo (R$)" hint="Opcional, mostra o desconto." inputMode="decimal" placeholder="0,00" value={form.compareAt} error={errors.compareAt} onChange={(e) => set('compareAt', e.target.value.replace(/[^\d,.]/g, ''))} />
            <TextField label="Estoque" inputMode="numeric" value={form.stock} error={errors.stock} onChange={(e) => set('stock', e.target.value.replace(/\D/g, ''))} />
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold">Ficha técnica</h2>
            <Button variant="ghost" size="sm" icon={<Plus className="size-4" />} disabled={form.specs.length >= 40} onClick={() => set('specs', [...form.specs, { label: '', value: '' }])}>
              Adicionar
            </Button>
          </div>
          {form.specs.length === 0 && <p className="text-sm text-muted">Ex.: Potência, 1.800 W. Voltagem, 220 V.</p>}
          {form.specs.map((s, i) => (
            <div key={i} className="flex items-start gap-2">
              <input
                aria-label={`Característica ${i + 1}`}
                placeholder="Característica"
                value={s.label}
                maxLength={60}
                onChange={(e) => set('specs', form.specs.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                className={cx(selectClass, 'h-11 flex-1 text-sm')}
              />
              <input
                aria-label={`Valor ${i + 1}`}
                placeholder="Valor"
                value={s.value}
                maxLength={200}
                onChange={(e) => set('specs', form.specs.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))}
                className={cx(selectClass, 'h-11 flex-1 text-sm')}
              />
              <button
                type="button"
                aria-label={`Remover característica ${i + 1}`}
                onClick={() => set('specs', form.specs.filter((_, j) => j !== i))}
                className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted hover:bg-elevated hover:text-error"
              >
                <X className="size-4" />
              </button>
            </div>
          ))}
          {errors.specs && <p className="text-xs font-medium text-error">{errors.specs}</p>}
        </Card>

        {admin && (
          <Card className="space-y-4">
            <h2 className="font-bold">Vitrine</h2>
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block font-medium">Destaque</span>
                <span className="text-sm text-muted">Aparece na vitrine de destaques da loja.</span>
              </span>
              <Switch label="Destaque" checked={form.featured} onChange={(v) => set('featured', v)} />
            </label>
            <label className="flex items-center justify-between gap-4">
              <span>
                <span className="block font-medium">Patrocinado</span>
                <span className="text-sm text-muted">Sobe na relevância e ganha o selo de patrocinado.</span>
              </span>
              <Switch label="Patrocinado" checked={form.sponsored} onChange={(v) => set('sponsored', v)} />
            </label>
          </Card>
        )}

        {save.isError && (
          <p role="alert" className="rounded-[var(--radius-control)] bg-error/10 px-4 py-3 text-sm text-error">
            {errorMessage(save.error)}
          </p>
        )}
        <div className="flex justify-end">
          <Button type="submit" loading={save.isPending}>
            {product ? 'Salvar alterações' : 'Criar produto'}
          </Button>
        </div>
      </form>

      <aside className="space-y-4 xl:sticky xl:top-6">
        {product ? (
          <>
            <StatusCard base={base} product={product} />
            <ImagesCard base={base} product={product} />
            <HistoryCard base={base} product={product} />
          </>
        ) : (
          <Card>
            <p className="text-sm text-muted">
              {admin
                ? 'Crie o produto para adicionar fotos. Ele começa como rascunho.'
                : 'Crie o produto para adicionar fotos. Ele começa como rascunho; envie para análise quando estiver pronto.'}
            </p>
          </Card>
        )}
      </aside>
    </div>
  )
}

// ---------------------------------------------------------------- status

function StatusCard({ base, product }: { base: PanelBase; product: Product }) {
  const admin = base === 'admin/store'
  const status = useProductStatus(base, product.id)
  const remove = useDeleteProduct(base)
  const toast = useToast()
  const navigate = useNavigate()
  const [confirmDelete, setConfirmDelete] = useState(false)

  const actions: Array<{ to: ProductStatus; label: string; variant?: 'primary' | 'outline' | 'destructive' }> = []
  const s = product.status
  if (admin) {
    if (s === 'pending_review') actions.push({ to: 'published', label: 'Aprovar e publicar' }, { to: 'draft', label: 'Devolver para ajustes', variant: 'outline' })
    if (s === 'draft' || s === 'inactive') actions.push({ to: 'published', label: 'Publicar' })
  } else {
    if ((s === 'draft' || s === 'inactive') && product.approvedAt) actions.push({ to: 'published', label: 'Publicar' })
    if ((s === 'draft' || s === 'inactive') && !product.approvedAt) actions.push({ to: 'pending_review', label: 'Enviar para análise' })
    if (s === 'pending_review') actions.push({ to: 'draft', label: 'Voltar para rascunho', variant: 'outline' })
  }
  if (s === 'published') actions.push({ to: 'inactive', label: 'Desativar', variant: 'outline' })

  const change = (to: ProductStatus) =>
    status.mutate(to, {
      onSuccess: () => toast(`Produto: ${productStatusLabel[to].toLowerCase()}`, 'success'),
      onError: (e) => toast(errorMessage(e), 'error'),
    })

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Situação</h2>
        <Badge tone={productStatusTone[s]}>{productStatusLabel[s]}</Badge>
      </div>
      <p className="text-sm text-muted">
        {s === 'pending_review'
          ? admin
            ? 'O parceiro enviou este produto para análise.'
            : 'A equipe Wash Home está analisando. O produto entra na loja assim que for aprovado.'
          : s === 'published'
            ? `Visível na loja desde ${product.publishedAt ? fmt.date(product.publishedAt) : 'agora'}.`
            : s === 'draft'
              ? 'Só você vê este produto.'
              : 'Fora da loja. Publique de novo quando quiser.'}
      </p>
      {s === 'published' && (
        <Link
          to="/store/products/$slug"
          params={{ slug: product.slug }}
          target="_blank"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline dark:text-primary-light"
        >
          Ver na loja <ExternalLink className="size-3.5" />
        </Link>
      )}
      {actions.length > 0 && (
        <div className="flex flex-col gap-2">
          {actions.map((a) => (
            <Button key={a.to + a.label} size="md" variant={a.variant ?? 'primary'} loading={status.isPending && status.variables === a.to} disabled={status.isPending} onClick={() => change(a.to)}>
              {a.label}
            </Button>
          ))}
        </div>
      )}
      <Button size="sm" variant="ghost" className="!text-error" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
        Excluir produto
      </Button>
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          remove.mutate(product.id, {
            onSuccess: () => {
              toast('Produto excluído', 'success')
              navigate({ to: admin ? '/admin/store/products' : '/sponsor/products', replace: true })
            },
            onError: (e) => toast(errorMessage(e), 'error'),
          })
        }
        title="Excluir este produto?"
        description="Ele sai da loja e dos carrinhos. Pedidos já feitos continuam com os dados da compra."
        confirmLabel="Excluir"
        destructive
        loading={remove.isPending}
      />
    </Card>
  )
}

// ---------------------------------------------------------------- images

function ImagesCard({ base, product }: { base: PanelBase; product: Product }) {
  const upload = useUploadProductImages(base, product.id)
  const remove = useDeleteProductImage(base, product.id)
  const reorder = useReorderProductImages(base, product.id)
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const busy = upload.isPending || remove.isPending || reorder.isPending
  const images = product.images
  const room = MAX_IMAGES - images.length

  const pick = (files: FileList | null) => {
    const list = Array.from(files ?? [])
    if (input.current) input.current.value = ''
    if (!list.length) return
    if (list.some((f) => !IMAGE_TYPES.includes(f.type))) return toast('Use fotos JPG, PNG ou WebP', 'error')
    if (list.some((f) => f.size > 5 * 1024 * 1024)) return toast('Cada foto pode ter até 5 MB', 'error')
    if (list.length > room) return toast(`Você pode adicionar mais ${room} ${room === 1 ? 'foto' : 'fotos'}`, 'error')
    upload.mutate(list, {
      onSuccess: () => toast(list.length === 1 ? 'Foto adicionada' : 'Fotos adicionadas', 'success'),
      onError: (e) => toast(errorMessage(e), 'error'),
    })
  }

  const move = (from: number, to: number) => {
    const order = images.map((_, i) => i)
    ;[order[from], order[to]] = [order[to]!, order[from]!]
    reorder.mutate(order, { onError: (e) => toast(errorMessage(e), 'error') })
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-bold">Fotos</h2>
        <span className="text-xs text-muted">
          {images.length} de {MAX_IMAGES}
        </span>
      </div>
      {images.length > 0 ? (
        <ul className="grid grid-cols-3 gap-2">
          {images.map((src, i) => (
            <li key={src} className="group relative aspect-square overflow-hidden rounded-[var(--radius-control)] border border-border bg-elevated">
              <img src={mediaUrl(src)} alt={`Foto ${i + 1}`} className="size-full object-contain" />
              {i === 0 && (
                <span className="absolute top-1 left-1 inline-flex items-center gap-1 rounded-full bg-ink/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  <Star className="size-2.5" /> Capa
                </span>
              )}
              <div className="absolute inset-x-0 bottom-0 flex justify-between bg-ink/60 p-0.5 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                <IconBtn label={`Mover foto ${i + 1} para trás`} disabled={busy || i === 0} onClick={() => move(i, i - 1)}>
                  <ArrowLeft />
                </IconBtn>
                <IconBtn label={`Remover foto ${i + 1}`} disabled={busy} onClick={() => remove.mutate(i, { onError: (e) => toast(errorMessage(e), 'error') })}>
                  <Trash2 />
                </IconBtn>
                <IconBtn label={`Mover foto ${i + 1} para frente`} disabled={busy || i === images.length - 1} onClick={() => move(i, i + 1)}>
                  <ArrowRight />
                </IconBtn>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted">Produtos com foto vendem mais. A primeira foto é a capa.</p>
      )}
      <input ref={input} type="file" accept={IMAGE_TYPES.join(',')} multiple className="sr-only" tabIndex={-1} aria-hidden onChange={(e) => pick(e.target.files)} />
      <Button
        variant="secondary"
        size="md"
        block
        disabled={room <= 0 || busy}
        icon={upload.isPending ? <Spinner className="size-4" /> : <ImagePlus className="size-4" />}
        onClick={() => input.current?.click()}
      >
        {upload.isPending ? 'Enviando fotos' : 'Adicionar fotos'}
      </Button>
    </Card>
  )
}

function IconBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-7 cursor-pointer place-items-center rounded-full text-white hover:bg-white/15 disabled:cursor-not-allowed disabled:opacity-30 [&>svg]:size-3.5"
    >
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- history

const actionLabel: Record<string, string> = {
  created: 'Produto criado',
  updated: 'Dados alterados',
  status: 'Situação alterada',
  images_added: 'Fotos adicionadas',
  image_removed: 'Foto removida',
  images_reordered: 'Fotos reordenadas',
  deleted: 'Produto excluído',
}

const fieldLabel: Record<string, string> = {
  name: 'nome',
  sku: 'código',
  categoryId: 'categoria',
  summary: 'resumo',
  description: 'descrição',
  brand: 'marca',
  priceCents: 'preço',
  compareAtPriceCents: 'preço antigo',
  stock: 'estoque',
  specs: 'ficha técnica',
  featured: 'destaque',
  sponsored: 'patrocínio',
  sellerId: 'vendedor',
}

function describe(action: string, changes: Record<string, unknown> | null) {
  if (!changes) return undefined
  if (action === 'status' && typeof changes.from === 'string' && typeof changes.to === 'string') {
    const label = (s: string) => productStatusLabel[s as ProductStatus] ?? s
    return `${label(changes.from)} para ${label(changes.to)}`
  }
  if (action === 'created' || action.startsWith('image')) return undefined
  const keys = Object.keys(changes).map((k) => fieldLabel[k]).filter(Boolean)
  return keys.length ? keys.join(', ') : undefined
}

function HistoryCard({ base, product }: { base: PanelBase; product: Product }) {
  const history = useQuery(productHistoryQuery(base, product.id))
  const [all, setAll] = useState(false)
  const list = history.data ?? []
  const shown = all ? list : list.slice(0, 5)
  return (
    <Card className="space-y-3">
      <h2 className="flex items-center gap-2 font-bold">
        <History className="size-4 text-muted" /> Histórico
      </h2>
      {history.isPending ? (
        <Spinner className="size-5" />
      ) : list.length === 0 ? (
        <p className="text-sm text-muted">Sem alterações registradas.</p>
      ) : (
        <ol className="space-y-3 border-l border-border pl-4">
          {shown.map((h) => {
            const detail = describe(h.action, h.changes)
            return (
              <li key={h.id} className="relative text-sm">
                <span className="absolute top-1.5 -left-[1.31rem] size-2 rounded-full bg-primary" aria-hidden />
                <p className="font-medium">
                  {actionLabel[h.action] ?? h.action}
                  {detail && <span className="font-normal text-muted">: {detail}</span>}
                </p>
                <p className="text-xs text-muted">
                  {h.actorName || 'Sistema'} · {fmt.dateTime(h.createdAt)}
                </p>
              </li>
            )
          })}
        </ol>
      )}
      {list.length > 5 && (
        <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)}>
          {all ? 'Mostrar menos' : `Ver tudo (${list.length})`}
        </Button>
      )}
    </Card>
  )
}

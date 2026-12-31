import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { useToast } from '~/components/providers'
import { Pager } from '~/components/store/panel'
import {
  Badge,
  Button,
  Chip,
  ConfirmDialog,
  Dialog,
  ErrorState,
  PageHeader,
  SectionHeader,
  Skeleton,
  Switch,
  TextField,
  cx,
} from '~/components/ui'
import { ApiError, errorMessage } from '~/lib/api'
import { fmt, minorText, parseMinor, parseRate, rateText } from '~/lib/format'
import { countryName, currencyName, numberFormat } from '~/lib/i18n'
import {
  BASE_COUNTRY,
  VEHICLE_TYPES,
  vehicleTypeInfo,
  type PriceChange,
  type Pricing,
  type PricingCountry,
  type PricingInput,
  type PricingItem,
  type PricingPreview,
  type VehicleType,
} from '~/lib/models'
import {
  keys,
  pricingHistoryQuery,
  pricingPreviewQuery,
  pricingQuery,
  useCreateCountry,
  useDeleteCountry,
  useSavePricing,
  useSetCountryActive,
} from '~/lib/queries'
import { m } from '~/paraglide/messages'

// Base prices in BRL and the rule of each country. The API calculates every
// final price shown here; nothing typed is valid for customers until saved.
export const Route = createFileRoute('/_app/admin_/pricing')({
  head: () => ({ meta: [{ title: `${m.prices_and_currencies()} · Wash Home` }] }),
  component: PricingPage,
})

type Rule = 'rate' | 'factor' | 'minPrice' | 'roundTo'
/** What was typed and not saved yet, by field: "srv-simples", "US.rate"... */
type Draft = Record<string, string>

const savedRule = (c: PricingCountry, rule: Rule) =>
  rule === 'rate' || rule === 'factor' ? rateText(c[rule]) : minorText(c[rule], c.currency)

/** The draft as the API reads it, plus the fields that are not valid. */
function readDraft(pricing: Pricing, draft: Draft) {
  const invalid = new Set<string>()
  const items = (list: PricingItem[]) =>
    list.flatMap((item) => {
      if (draft[item.id] === undefined) return []
      const basePriceCents = parseMinor(draft[item.id]!)
      if (!basePriceCents) invalid.add(item.id)
      return basePriceCents && basePriceCents !== item.basePriceCents ? [{ id: item.id, basePriceCents }] : []
    })
  const countries = pricing.countries.flatMap(({ active: _, stripeAccepted: __, ...saved }) => {
    const next = { ...saved }
    for (const rule of ['rate', 'factor'] as const) {
      const text = draft[`${saved.code}.${rule}`]
      if (text === undefined) continue
      const value = parseRate(text)
      if (!value) invalid.add(`${saved.code}.${rule}`)
      else if (Number(value) !== Number(saved[rule])) next[rule] = value
    }
    for (const rule of ['minPrice', 'roundTo'] as const) {
      const text = draft[`${saved.code}.${rule}`]
      if (text === undefined) continue
      const value = parseMinor(text, saved.currency)
      if (value === undefined || (rule === 'roundTo' && value === 0)) invalid.add(`${saved.code}.${rule}`)
      else next[rule] = value
    }
    const changed = (['rate', 'factor', 'minPrice', 'roundTo'] as const).some((rule) => next[rule] !== saved[rule])
    return changed ? [next] : []
  })
  const input: PricingInput = { services: items(pricing.services), addOns: items(pricing.addOns), countries }
  const changed = input.services.length + input.addOns.length + input.countries.length > 0
  return { input, invalid, changed }
}

function PricingPage() {
  const pricing = useQuery(pricingQuery)
  return (
    <div className="space-y-10 pb-28">
      <PageHeader title={m.prices_and_currencies()} subtitle={m.change_a_price_in_brl_and_the_other()} />
      {pricing.isPending ? (
        <Skeleton className="h-96" />
      ) : pricing.isError ? (
        <ErrorState message={errorMessage(pricing.error)} onRetry={() => pricing.refetch()} />
      ) : (
        <Editor pricing={pricing.data} />
      )}
    </div>
  )
}

function Editor({ pricing }: { pricing: Pricing }) {
  const [draft, setDraft] = useState<Draft>({})
  const [reviewing, setReviewing] = useState(false)
  const { input, invalid, changed } = useMemo(() => readDraft(pricing, draft), [pricing, draft])
  // Wait for a pause in the typing before asking for the prices.
  const [settled, setSettled] = useState(input)
  useEffect(() => {
    const timer = setTimeout(() => setSettled(input), 250)
    return () => clearTimeout(timer)
  }, [input])
  const preview = useQuery({
    ...pricingPreviewQuery(pricing.version, settled),
    enabled: changed && invalid.size === 0,
    placeholderData: keepPreviousData,
  })
  const ready = changed && !invalid.size && settled === input && Boolean(preview.data) && !preview.isPlaceholderData && !preview.isError
  const set = (field: string, text: string) => setDraft((d) => ({ ...d, [field]: text }))
  const field = (name: string, saved: string) => ({
    value: draft[name] ?? saved,
    invalid: invalid.has(name),
    edited: draft[name] !== undefined && draft[name] !== saved,
    onChange: (text: string) => set(name, text),
  })

  return (
    <>
      <section className="space-y-4">
        <SectionHeader title={m.base_prices()} />
        <p className="-mt-2 text-sm text-muted">{m.the_base_price_is_for_a_hatchback()}</p>
        <div className="grid gap-x-8 gap-y-6 lg:grid-cols-2">
          {[
            { title: m.washes_2(), items: pricing.services },
            { title: m.add_ons_2(), items: pricing.addOns },
          ].map(({ title, items }) => (
            <div key={title}>
              <h3 className="mb-2 text-sm font-semibold text-muted">{title}</h3>
              <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
                {items.map((item) => (
                  <li key={item.id} className="flex items-center gap-3 px-4 py-2.5">
                    <span className="min-w-0 flex-1 text-sm font-medium">
                      {item.name}
                      {!item.active && <span className="ml-2 text-xs text-muted">{m.inactive_2()}</span>}
                    </span>
                    <span className="text-sm text-muted">R$</span>
                    <NumberInput
                      label={m.price_of_in_brl({ name: item.name })}
                      className="w-28"
                      {...field(item.id, minorText(item.basePriceCents))}
                    />
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <Countries pricing={pricing} field={field} />

      <FinalPrices pricing={pricing} preview={changed ? preview.data : undefined} updating={changed && !ready && !invalid.size && !preview.isError} />

      <History pricing={pricing} />

      {(changed || invalid.size > 0) && (
        <div className="fixed inset-x-0 bottom-16 z-30 border-t border-border bg-surface/95 py-3 backdrop-blur lg:bottom-0 lg:left-[248px]">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-end gap-x-4 gap-y-2 px-5 sm:px-8">
            <p role="status" className={cx('min-w-0 flex-1 basis-60 text-sm', invalid.size || preview.isError ? 'font-medium text-error' : 'text-muted')}>
              {invalid.size ? m.fix_the_highlighted_fields() : preview.isError ? errorMessage(preview.error) : m.nothing_changes_for_customers_until_you_save()}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="md" onClick={() => setDraft({})}>
                {m.discard_changes()}
              </Button>
              <Button size="md" disabled={!ready} onClick={() => setReviewing(true)}>
                {m.review_and_save()}
              </Button>
            </div>
          </div>
        </div>
      )}

      {preview.data && (
        <ReviewDialog
          open={reviewing && changed}
          pricing={pricing}
          input={input}
          preview={preview.data}
          ready={ready}
          onClose={() => setReviewing(false)}
          onSaved={() => (setReviewing(false), setDraft({}))}
        />
      )}
    </>
  )
}

function NumberInput({
  label,
  invalid,
  edited,
  onChange,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string
  invalid: boolean
  edited: boolean
  onChange: (text: string) => void
}) {
  return (
    <input
      aria-label={label}
      aria-invalid={invalid}
      inputMode="decimal"
      autoComplete="off"
      onChange={(e) => onChange(e.target.value)}
      className={cx(
        'h-10 rounded-[var(--radius-control)] border bg-surface px-3 text-right text-sm tabular-nums outline-none transition',
        'focus:border-primary focus:ring-3 focus:ring-primary/15 disabled:border-transparent disabled:bg-transparent disabled:text-muted',
        invalid ? 'border-error' : edited ? 'border-primary bg-primary/5' : 'border-border',
        className,
      )}
      {...props}
    />
  )
}

// ---------------------------------------------------------------- countries

const th = 'px-3 py-2.5 font-medium whitespace-nowrap'

function Countries({
  pricing,
  field,
}: {
  pricing: Pricing
  field: (name: string, saved: string) => { value: string; invalid: boolean; edited: boolean; onChange: (text: string) => void }
}) {
  const toast = useToast()
  const setActive = useSetCountryActive()
  const remove = useDeleteCountry()
  const [adding, setAdding] = useState(false)
  const [activating, setActivating] = useState<PricingCountry>()
  const [deleting, setDeleting] = useState<string>()

  const toggle = (c: PricingCountry, active: boolean) =>
    setActive.mutate(
      { code: c.code, active },
      {
        onSuccess: () => toast(active ? m.country_active({ name: countryName(c.code) }) : m.country_switched_off({ name: countryName(c.code) }), 'success'),
        onError: (e) => toast(errorMessage(e), 'error'),
        onSettled: () => setActivating(undefined),
      },
    )

  return (
    <section className="space-y-4">
      <SectionHeader
        title={m.countries()}
        action={
          <Button variant="outline" size="sm" icon={<Plus className="size-4" />} onClick={() => setAdding(true)}>
            {m.add_country()}
          </Button>
        }
      />
      <p className="-mt-2 text-sm text-muted">{m.how_the_price_is_calculated()}</p>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className={cx(th, 'pl-4')}>{m.country()}</th>
              <th className={th}>{m.currency()}</th>
              <th className={cx(th, 'text-right')}>{m.exchange_rate()}</th>
              <th className={cx(th, 'text-right')}>{m.factor()}</th>
              <th className={cx(th, 'text-right')}>{m.minimum_price()}</th>
              <th className={cx(th, 'text-right')}>{m.round_to()}</th>
              <th className={th}>{m.active()}</th>
              <th className="w-12" />
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pricing.countries.map((c) => {
              const name = countryName(c.code)
              const base = c.code === BASE_COUNTRY
              return (
                <tr key={c.code}>
                  <td className="py-2 pl-4 pr-3">
                    <span className="block font-semibold">{name}</span>
                    {c.stripeAccepted === false && (
                      <span className="mt-0.5 flex items-center gap-1 text-xs font-medium text-warning">
                        <TriangleAlert className="size-3.5" /> {m.stripe_does_not_accept({ currency: c.currency })}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 whitespace-nowrap" title={currencyName(c.currency)}>
                    {c.currency}
                  </td>
                  {(
                    [
                      ['rate', m.exchange_rate()],
                      ['factor', m.factor()],
                      ['minPrice', m.minimum_price()],
                      ['roundTo', m.round_to()],
                    ] as const
                  ).map(([rule, label]) => (
                    <td key={rule} className="px-3 py-2 text-right">
                      <NumberInput
                        label={`${label}, ${name}`}
                        className="w-24"
                        disabled={base && (rule === 'rate' || rule === 'factor')}
                        {...field(`${c.code}.${rule}`, savedRule(c, rule))}
                      />
                    </td>
                  ))}
                  <td className="px-3 py-2">
                    {base ? (
                      <Badge tone="neutral">{m.base()}</Badge>
                    ) : (
                      <Switch
                        checked={c.active}
                        label={m.country_on_sale({ name })}
                        onChange={(on) => !setActive.isPending && (on ? setActivating(c) : toggle(c, false))}
                      />
                    )}
                  </td>
                  <td className="py-2 pr-3">
                    {!base && (
                      <button
                        type="button"
                        aria-label={m.delete_text_3({ name })}
                        onClick={() => setDeleting(c.code)}
                        className="grid size-9 cursor-pointer place-items-center rounded-[var(--radius-control)] text-muted hover:bg-error/10 hover:text-error"
                      >
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {adding && <NewCountryDialog onClose={() => setAdding(false)} />}
      <ConfirmDialog
        open={Boolean(activating)}
        onClose={() => setActivating(undefined)}
        title={activating ? m.activate_country({ name: countryName(activating.code) }) : ''}
        description={
          activating
            ? [
                m.customers_will_be_able_to_order_at_once(),
                activating.stripeAccepted === false
                  ? m.your_stripe_account_does_not_accept({ currency: activating.currency })
                  : activating.stripeAccepted === null && m.stripe_could_not_be_checked({ currency: activating.currency }),
              ]
                .filter(Boolean)
                .join(' ')
            : ''
        }
        confirmLabel={m.activate()}
        loading={setActive.isPending}
        onConfirm={() => activating && toggle(activating, true)}
      />
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        title={deleting ? m.delete_text_2({ value: countryName(deleting) }) : ''}
        description={m.a_country_already_used_can_only_be()}
        confirmLabel={m.delete_text()}
        destructive
        loading={remove.isPending}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting, {
            onSuccess: () => toast(m.country_deleted(), 'success'),
            onError: (e) => toast(errorMessage(e), 'error'),
            onSettled: () => setDeleting(undefined),
          })
        }
      />
    </section>
  )
}

function NewCountryDialog({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const create = useCreateCountry()
  const [form, setForm] = useState({ code: '', currency: '', rate: '', factor: rateText('1.0'), minPrice: '0', roundTo: '' })
  const [checked, setChecked] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value }))
  const code = form.code.trim().toUpperCase()
  const currency = form.currency.trim().toUpperCase()
  const knownCode = /^[A-Z]{2}$/.test(code) && countryName(code) !== code
  const knownCurrency = /^[A-Z]{3}$/.test(currency) && currencyName(currency) !== currency
  const rate = parseRate(form.rate)
  const factor = parseRate(form.factor)
  const minPrice = parseMinor(form.minPrice, currency)
  const roundTo = parseMinor(form.roundTo, currency)
  const bad = (wrong: boolean, message: string) => (checked && wrong ? message : undefined)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    setChecked(true)
    if (!knownCode || !knownCurrency || !rate || !factor || minPrice === undefined || !roundTo) return
    create.mutate(
      { code, currency, rate, factor, minPrice, roundTo },
      { onSuccess: () => (toast(m.country_added_inactive({ name: countryName(code) }), 'success'), onClose()) },
    )
  }

  return (
    <Dialog open onClose={onClose} title={m.add_country()} description={m.it_starts_inactive_check_the_prices_and()}>
      <form onSubmit={submit} noValidate className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <TextField
            label={m.country_code()}
            placeholder="MX"
            maxLength={2}
            autoCapitalize="characters"
            value={form.code}
            onChange={set('code')}
            hint={knownCode ? countryName(code) : m.two_letters()}
            error={bad(!knownCode, m.country_not_recognized())}
          />
          <TextField
            label={m.currency_code()}
            placeholder="MXN"
            maxLength={3}
            autoCapitalize="characters"
            value={form.currency}
            onChange={set('currency')}
            hint={knownCurrency ? currencyName(currency) : m.three_letters()}
            error={bad(!knownCurrency, m.currency_not_recognized())}
          />
          <TextField label={m.exchange_rate()} inputMode="decimal" value={form.rate} onChange={set('rate')} hint={m.how_much_one_real_is_worth()} error={bad(!rate, m.enter_a_number_above_zero())} />
          <TextField label={m.factor()} inputMode="decimal" value={form.factor} onChange={set('factor')} error={bad(!factor, m.enter_a_number_above_zero())} />
          <TextField label={m.minimum_price()} inputMode="decimal" value={form.minPrice} onChange={set('minPrice')} hint={m.zero_for_none()} error={bad(minPrice === undefined, m.enter_a_valid_amount())} />
          <TextField label={m.round_to()} inputMode="decimal" value={form.roundTo} onChange={set('roundTo')} error={bad(!roundTo, m.enter_a_valid_amount())} />
        </div>
        {create.isError && <p role="alert" className="text-sm text-error">{errorMessage(create.error)}</p>}
        <div className="flex justify-end gap-2">
          <Button variant="outline" size="md" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button type="submit" size="md" loading={create.isPending}>
            {m.add_country()}
          </Button>
        </div>
      </form>
    </Dialog>
  )
}

// ---------------------------------------------------------------- final prices

function FinalPrices({ pricing, preview, updating }: { pricing: Pricing; preview?: PricingPreview; updating: boolean }) {
  const [type, setType] = useState<VehicleType>('hatch')
  const saved = pricing.prices
  const next = preview?.prices ?? saved
  const cell = (i: number, pick: (p: (typeof saved)[number]) => number | undefined) => {
    const before = saved[i] && pick(saved[i])
    // A preview from before a country was added or deleted does not match this table.
    const after = next[i]?.country === saved[i]!.country ? pick(next[i]) : before
    const currency = saved[i]!.currency
    const changed = before !== after
    return (
      <td key={saved[i]!.country} className={cx('px-3 py-2.5 text-right tabular-nums whitespace-nowrap', changed && 'bg-primary/8')}>
        <span className={cx('block', changed && 'font-semibold')}>{fmt.minor(after ?? 0, currency)}</span>
        {changed && <s className="block text-xs text-muted">{fmt.minor(before ?? 0, currency)}</s>}
      </td>
    )
  }

  return (
    <section className="space-y-4">
      <SectionHeader title={m.what_customers_pay()} action={updating ? <span className="text-xs text-muted">{m.updating()}</span> : undefined} />
      <div className="flex flex-wrap gap-2">
        {VEHICLE_TYPES.map((t) => (
          <Chip key={t} selected={t === type} onClick={() => setType(t)}>
            {vehicleTypeInfo[t].label}
          </Chip>
        ))}
      </div>
      <div className="overflow-x-auto rounded-[var(--radius-card)] border border-border bg-surface shadow-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className={cx(th, 'pl-4')}>{m.service()}</th>
              {pricing.countries.map((c) => (
                <th key={c.code} className={cx(th, 'text-right')}>
                  {countryName(c.code)}
                  {!c.active && <span className="block text-xs font-normal">{m.inactive_2()}</span>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {pricing.services.map((s) => (
              <tr key={s.id}>
                <td className="py-2.5 pl-4 pr-3 font-medium">{s.name}</td>
                {saved.map((_, i) => cell(i, (p) => p.services[s.id]?.[type]))}
              </tr>
            ))}
            {pricing.addOns.map((a) => (
              <tr key={a.id}>
                <td className="py-2.5 pl-4 pr-3 text-muted">{a.name}</td>
                {saved.map((_, i) => cell(i, (p) => p.addOns[a.id]))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// ---------------------------------------------------------------- save

const percent = numberFormat({ style: 'percent', maximumFractionDigits: 1, signDisplay: 'always' })
const ruleLabel: Record<Rule, () => string> = {
  rate: m.exchange_rate,
  factor: m.factor,
  minPrice: m.minimum_price,
  roundTo: m.round_to,
}

function ReviewDialog({
  open,
  pricing,
  input,
  preview,
  ready,
  onClose,
  onSaved,
}: {
  open: boolean
  pricing: Pricing
  input: PricingInput
  preview: PricingPreview
  ready: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const toast = useToast()
  const qc = useQueryClient()
  const save = useSavePricing()
  const [confirmed, setConfirmed] = useState(false)
  const large = preview.changes.some((c) => c.large)
  const close = () => (setConfirmed(false), save.reset(), onClose())
  const rules = input.countries.flatMap((next) => {
    const old = pricing.countries.find((c) => c.code === next.code)!
    return (Object.keys(ruleLabel) as Rule[])
      .filter((rule) => old[rule] !== next[rule])
      .map((rule) => ({
        key: `${next.code}.${rule}`,
        label: `${countryName(next.code)}, ${ruleLabel[rule]().toLowerCase()}`,
        before: savedRule(old, rule),
        after: savedRule({ ...old, ...next }, rule),
      }))
  })

  const submit = () =>
    save.mutate(
      { ...input, version: pricing.version, confirmLargeChange: large && confirmed },
      {
        onSuccess: () => (setConfirmed(false), toast(m.prices_saved(), 'success'), onSaved()),
        // Someone else saved first: read their prices; what was typed stays.
        onError: (e) => {
          if (e instanceof ApiError && e.code === 'pricing_changed') qc.invalidateQueries({ queryKey: keys.pricing })
        },
      },
    )

  return (
    <Dialog
      open={open}
      onClose={close}
      title={m.save_the_new_prices()}
      description={m.valid_right_away_orders_already_made_do()}
      footer={
        <>
          <Button variant="outline" size="md" onClick={close}>
            {m.back()}
          </Button>
          <Button size="md" disabled={!ready || (large && !confirmed)} loading={save.isPending} onClick={submit}>
            {m.save_prices()}
          </Button>
        </>
      }
    >
      <div className="-mx-2 max-h-[50vh] space-y-5 overflow-y-auto px-2 text-sm" tabIndex={0}>
        {rules.length > 0 && (
          <dl className="space-y-1.5">
            {rules.map((r) => (
              <div key={r.key} className="flex justify-between gap-3">
                <dt className="text-muted">{r.label}</dt>
                <dd className="whitespace-nowrap tabular-nums">
                  <s className="text-muted">{r.before}</s> <span className="font-semibold">{r.after}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
        {preview.changes.length === 0 && <p className="text-muted">{m.no_final_price_changes()}</p>}
        {pricing.countries.map(({ code }) => {
          const changes = preview.changes.filter((c) => c.country === code)
          if (!changes.length) return null
          return (
            <section key={code}>
              <h3 className="mb-1.5 font-semibold">{countryName(code)}</h3>
              <ul className="space-y-1.5">
                {changes.map((c) => (
                  <li key={c.id} className="flex justify-between gap-3">
                    <span className="min-w-0">
                      {c.name}
                      {c.vehicleType && <span className="text-muted"> ({vehicleTypeInfo[c.vehicleType].label})</span>}
                    </span>
                    <span className="text-right whitespace-nowrap tabular-nums">
                      <s className="text-muted">{fmt.minor(c.before, c.currency)}</s>{' '}
                      <span className="font-semibold">{fmt.minor(c.after, c.currency)}</span>{' '}
                      <span className={c.large ? 'font-semibold text-warning' : 'text-muted'}>{percent.format((c.after - c.before) / c.before)}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
      {large && (
        <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-[var(--radius-control)] bg-warning/15 p-3 text-sm font-medium">
          <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-4 accent-primary" />
          {m.some_prices_change_by_more_than_30()}
        </label>
      )}
      {save.isError && <p role="alert" className="mt-4 text-sm text-error">{errorMessage(save.error)}</p>}
    </Dialog>
  )
}

// ---------------------------------------------------------------- history

const fieldLabel: Record<PriceChange['field'], () => string> = {
  ...ruleLabel,
  basePrice: m.base_price,
  active: m.active,
  created: m.country_added,
  deleted: m.country_deleted,
}

function History({ pricing }: { pricing: Pricing }) {
  const [page, setPage] = useState(1)
  const history = useQuery({ ...pricingHistoryQuery(page), placeholderData: keepPreviousData })
  const target = (c: PriceChange) =>
    c.kind === 'country' ? countryName(c.targetId) : ([...pricing.services, ...pricing.addOns].find((i) => i.id === c.targetId)?.name ?? c.targetId)
  const show = (c: PriceChange, value: string) => {
    if (c.field === 'active') return value === 'true' ? m.yes() : m.no()
    if (c.field === 'basePrice') return fmt.minor(Number(value))
    if (c.field === 'rate' || c.field === 'factor') return rateText(value)
    if (c.field === 'created' || c.field === 'deleted') return value
    const currency = pricing.countries.find((x) => x.code === c.targetId)?.currency
    return currency ? fmt.minor(Number(value), currency) : value
  }

  return (
    <section className="space-y-4">
      <SectionHeader title={m.change_history()} />
      {history.isPending ? (
        <Skeleton className="h-40" />
      ) : history.isError ? (
        <ErrorState message={errorMessage(history.error)} onRetry={() => history.refetch()} />
      ) : history.data.data.length === 0 ? (
        <p className="text-sm text-muted">{m.no_changes_yet()}</p>
      ) : (
        <>
          <ul className="divide-y divide-border rounded-[var(--radius-card)] border border-border bg-surface text-sm shadow-card">
            {history.data.data.map((c) => (
              <li key={c.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 px-4 py-3">
                <span>
                  <span className="font-medium">{target(c)}</span>
                  <span className="text-muted">, {fieldLabel[c.field]().toLowerCase()}</span>{' '}
                  <span className="tabular-nums">
                    {c.oldValue && <s className="text-muted">{show(c, c.oldValue)}</s>}{' '}
                    {c.newValue && <span className="font-semibold">{show(c, c.newValue)}</span>}
                  </span>
                </span>
                <span className="text-muted">
                  {c.userName}, {fmt.dateTime(c.createdAt)}
                </span>
              </li>
            ))}
          </ul>
          <Pager meta={history.data.meta} onPage={setPage} />
        </>
      )}
    </section>
  )
}

// Design system: web port of lib/core/widgets (WHButton, WHCard, WHChip, ...).
import { Link, useRouter } from '@tanstack/react-router'
import { ArrowLeft, Inbox, LoaderCircle, WifiOff, X } from 'lucide-react'
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type CSSProperties,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react'
import { mediaUrl } from '~/lib/api'
import { m } from '~/paraglide/messages'

export const cx = (...classes: Array<string | false | 0 | 0n | null | undefined>) =>
  classes.filter(Boolean).join(' ')

// ---------------------------------------------------------------- Button

type ButtonVariant = 'primary' | 'signal' | 'secondary' | 'outline' | 'ghost' | 'destructive'

const buttonVariants: Record<ButtonVariant, string> = {
  primary: 'bg-primary text-white shadow-card hover:bg-primary-dark active:bg-primary-dark',
  signal: 'bg-signal text-ink shadow-card hover:bg-signal-dark',
  secondary: 'bg-primary/10 text-primary hover:bg-primary/15 dark:bg-primary/20 dark:text-primary-light',
  outline: 'border border-border bg-surface text-fg hover:bg-elevated',
  ghost: 'bg-transparent text-primary hover:bg-primary/10 dark:text-primary-light',
  destructive: 'bg-error/10 text-error hover:bg-error/15',
}

export function Button({
  variant = 'primary',
  size = 'lg',
  loading = false,
  block = false,
  icon,
  children,
  className,
  disabled,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  block?: boolean
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-[var(--radius-control)] font-semibold transition',
        'disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer',
        size === 'lg' && 'h-12 px-6 text-base',
        size === 'md' && 'h-11 px-4 text-sm',
        size === 'sm' && 'h-9 px-3 text-sm',
        block && 'w-full',
        buttonVariants[variant],
        className,
      )}
      {...props}
    >
      {loading ? <LoaderCircle className="size-5 animate-spin" /> : icon}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- Card

export function Card({
  children,
  className,
  onClick,
  as: Tag = onClick ? 'button' : 'div',
}: {
  children: ReactNode
  className?: string
  onClick?: () => void
  as?: 'div' | 'button' | 'section'
}) {
  return (
    <Tag
      {...(Tag === 'button' ? { type: 'button' as const } : {})}
      onClick={onClick}
      className={cx(
        'shadow-card block w-full rounded-[var(--radius-card)] border border-border bg-surface p-4 text-left',
        onClick && 'cursor-pointer transition-colors hover:border-primary/50',
        className,
      )}
    >
      {children}
    </Tag>
  )
}

/** Card that navigates; keeps link semantics (open in new tab, etc). */
export function LinkCard({ to, params, children, className }: {
  to: string
  params?: Record<string, string>
  children: ReactNode
  className?: string
}) {
  return (
    <Link
      to={to}
      params={params as never}
      className={cx(
        'shadow-card block rounded-[var(--radius-card)] border border-border bg-surface p-4 transition-colors',
        'hover:border-primary/50',
        className,
      )}
    >
      {children}
    </Link>
  )
}

// ---------------------------------------------------------------- Form fields

export function Field({
  label,
  error,
  hint,
  children,
  htmlFor,
}: {
  label?: string
  error?: string
  hint?: string
  children: ReactNode
  htmlFor?: string
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={htmlFor} className="text-sm font-medium text-fg">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-error">{error}</p>
      ) : hint ? (
        <p className="text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  )
}

const controlClass = (error?: string) =>
  cx(
    'w-full rounded-[var(--radius-control)] bg-surface px-4 text-base text-fg placeholder:text-muted/70',
    'border outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15',
    error ? 'border-error' : 'border-border',
  )

export function TextField({
  label,
  error,
  hint,
  icon,
  trailing,
  className,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label?: string
  error?: string
  hint?: string
  icon?: ReactNode
  trailing?: ReactNode
}) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field label={label} error={error} hint={hint} htmlFor={inputId}>
      <div className="relative">
        {icon && (
          <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-muted [&>svg]:size-5">
            {icon}
          </span>
        )}
        <input
          id={inputId}
          aria-invalid={Boolean(error)}
          className={cx(controlClass(error), 'h-12', icon && 'pl-12', trailing && 'pr-12', className)}
          {...props}
        />
        {trailing && <span className="absolute top-1/2 right-2 -translate-y-1/2">{trailing}</span>}
      </div>
    </Field>
  )
}

const normalize = (v: string) =>
  v
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()

/** Text input with a suggestion list (WAI-ARIA combobox). Free text is still allowed. */
export function Autocomplete({
  label,
  error,
  hint,
  value,
  onValueChange,
  suggestions,
  loading,
  maxResults = 8,
  onPick,
  footer,
  id,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & {
  label?: string
  error?: string
  hint?: string
  value: string
  onValueChange: (value: string) => void
  suggestions: string[]
  loading?: boolean
  maxResults?: number
  /** The suggestions already answer what was typed: list them all, and tell which was picked. */
  onPick?: (suggestion: string) => void
  footer?: ReactNode
}) {
  const autoId = useId()
  const inputId = id ?? autoId
  const listId = `${inputId}-list`
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)

  const matches = useMemo(() => {
    if (onPick) return suggestions.slice(0, maxResults)
    const q = normalize(value)
    if (!q) return suggestions.slice(0, maxResults)
    const starts: string[] = []
    const contains: string[] = []
    for (const s of suggestions) {
      const n = normalize(s)
      if (n === q) continue
      if (n.startsWith(q)) starts.push(s)
      else if (n.includes(q)) contains.push(s)
    }
    return [...starts, ...contains].slice(0, maxResults)
  }, [value, suggestions, maxResults, onPick])

  const expanded = open && matches.length > 0
  const pick = (s: string) => {
    if (onPick) onPick(s)
    else onValueChange(s)
    setOpen(false)
    setActive(-1)
  }

  return (
    <Field label={label} error={error} hint={hint} htmlFor={inputId}>
      <div className="relative">
        <input
          id={inputId}
          role="combobox"
          aria-expanded={expanded}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={expanded && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          value={value}
          onChange={(e) => {
            onValueChange(e.target.value)
            setOpen(true)
            setActive(-1)
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setOpen(true)
              setActive((i) => (matches.length ? (i + 1) % matches.length : -1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setActive((i) => (matches.length ? (i <= 0 ? matches.length - 1 : i - 1) : -1))
            } else if (e.key === 'Enter' && expanded && active >= 0) {
              e.preventDefault()
              pick(matches[active])
            } else if (e.key === 'Escape' && expanded) {
              e.preventDefault()
              setOpen(false)
            }
          }}
          className={cx(controlClass(error), 'h-12', loading && 'pr-11', className)}
          {...props}
        />
        {loading && (
          <LoaderCircle className="absolute top-1/2 right-4 size-4 -translate-y-1/2 animate-spin text-muted" />
        )}
        {expanded && (
          <ul
            id={listId}
            role="listbox"
            aria-label={label}
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-[var(--radius-control)] border border-border bg-surface p-1 shadow-lg"
          >
            {matches.map((s, i) => (
              <li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // mousedown, not click: runs before the input's blur closes the list
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(s)
                }}
                onMouseEnter={() => setActive(i)}
                className={cx(
                  'cursor-pointer rounded-[7px] px-3 py-2 text-sm',
                  i === active ? 'bg-primary/10 text-primary dark:text-primary-light' : 'text-fg',
                )}
              >
                {s}
              </li>
            ))}
            {footer && (
              <li role="presentation" className="px-3 pt-1.5 pb-1 text-right text-xs text-muted">
                {footer}
              </li>
            )}
          </ul>
        )}
      </div>
    </Field>
  )
}

export function TextArea({
  label,
  error,
  className,
  id,
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string; error?: string }) {
  const autoId = useId()
  const inputId = id ?? autoId
  return (
    <Field label={label} error={error} htmlFor={inputId}>
      <textarea id={inputId} className={cx(controlClass(error), 'min-h-24 py-3', className)} {...props} />
    </Field>
  )
}

export function Switch({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={cx(
        'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full transition',
        checked ? 'bg-primary' : 'bg-border',
      )}
    >
      <span
        className={cx(
          'inline-block size-5 rounded-full shadow transition',
          checked ? 'translate-x-6 bg-white' : 'translate-x-1 bg-muted',
        )}
      />
    </button>
  )
}

// ---------------------------------------------------------------- Chip

export function Chip({
  selected,
  onClick,
  children,
  icon,
}: {
  selected?: boolean
  onClick?: () => void
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        'inline-flex h-10 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border px-3.5 text-sm font-medium transition',
        '[&>svg]:size-4',
        selected
          ? 'border-primary bg-primary text-white'
          : 'border-border bg-surface text-fg hover:border-primary/50',
      )}
    >
      {icon}
      {children}
    </button>
  )
}

// ---------------------------------------------------------------- Badge

const tones = {
  primary: 'bg-primary/12 text-primary dark:text-primary-light',
  success: 'bg-success/12 text-success',
  warning: 'bg-warning/15 text-warning',
  error: 'bg-error/12 text-error',
  neutral: 'bg-border text-muted',
}

export function Badge({
  tone = 'primary',
  children,
  icon,
}: {
  tone?: keyof typeof tones
  children: ReactNode
  icon?: ReactNode
}) {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold [&>svg]:size-3.5',
        tones[tone],
      )}
    >
      {icon}
      {children}
    </span>
  )
}

// ---------------------------------------------------------------- Misc

/**
 * The full artwork (white "Wash" over a dark glow) only works on dark
 * backgrounds; elsewhere the yellow mark goes with the name in the theme color.
 */
export function Logo({ compact = false, onDark = false }: { compact?: boolean; onDark?: boolean }) {
  if (onDark && !compact) return <img src="/logo.png" alt="Wash Home" width={174} height={40} className="h-10 w-auto" />
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/logo-mark.png" alt={compact ? 'Wash Home' : ''} width={36} height={36} className="size-9" />
      {!compact && <span className="font-display text-xl font-extrabold text-fg">Wash Home</span>}
    </span>
  )
}

/** Thin concentric arcs, like ripples on a freshly washed hood. Decorative. */
export function Waterline({ className = '' }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 600 600"
      className={`pointer-events-none absolute -right-40 -bottom-48 size-[40rem] text-primary-light/25 ${className}`}
      fill="none"
      stroke="currentColor"
    >
      {[80, 140, 200, 260, 320].map((r) => (
        <circle key={r} cx="300" cy="300" r={r} strokeWidth="1.25" />
      ))}
    </svg>
  )
}

export function Avatar({ name, photoUrl, size = 48 }: { name: string; photoUrl?: string; size?: number }) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
  return photoUrl ? (
    <img
      src={mediaUrl(photoUrl)}
      alt={name}
      width={size}
      height={size}
      className="shrink-0 rounded-full object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <span
      className="grid shrink-0 place-items-center rounded-full bg-primary/14 font-semibold text-primary dark:text-primary-light"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-hidden
    >
      {initials || 'WH'}
    </span>
  )
}

export function SectionHeader({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-lg font-bold tracking-tight">{title}</h2>
      {action}
    </div>
  )
}

export function PageHeader({
  title,
  subtitle,
  back,
  action,
}: {
  title: string
  subtitle?: string
  back?: string | true
  action?: ReactNode
}) {
  const router = useRouter()
  return (
    <header className="mb-8 flex items-center gap-3">
      {back && (
        typeof back === 'string' ? (
          <Link
            to={back}
            aria-label={m.back()}
            className="grid size-11 shrink-0 place-items-center rounded-full text-fg hover:bg-elevated"
          >
            <ArrowLeft className="size-5" />
          </Link>
        ) : (
          <button
            type="button"
            aria-label={m.back()}
            onClick={() => router.history.back()}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-fg hover:bg-elevated"
          >
            <ArrowLeft className="size-5" />
          </button>
        )
      )}
      <div className="min-w-0 flex-1">
        <h1 className="font-display truncate text-2xl font-bold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function Progress({ value, className }: { value: number; className?: string }) {
  return (
    <div className={cx('h-1.5 overflow-hidden rounded-full bg-border', className)}>
      <div
        className="bg-metal-x h-full rounded-full transition-[width] duration-500"
        style={{ width: `${Math.min(Math.max(value, 0), 1) * 100}%` }}
      />
    </div>
  )
}

export function Stepper({ current, labels }: { current: number; labels: string[] }) {
  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <span className="font-semibold">{labels[current]}</span>
        <span className="text-sm text-muted">
          {m.step_of({ value: current + 1, count: labels.length })}
        </span>
      </div>
      <div className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${labels.length}, 1fr)` }}>
        {labels.map((label, i) => (
          <span
            key={label}
            className={cx('h-1.5 rounded-full transition-colors', i <= current ? 'bg-primary' : 'bg-border')}
          />
        ))}
      </div>
    </div>
  )
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cx('shimmer rounded-[var(--radius-card)]', className)} style={style} />
}

export function Spinner({ className }: { className?: string }) {
  return <LoaderCircle className={cx('size-6 animate-spin text-primary', className)} />
}

export function LoadingState() {
  return (
    <div className="grid place-items-center py-16">
      <Spinner />
    </div>
  )
}

export function EmptyState({
  title,
  message,
  icon,
  action,
}: {
  title: string
  message?: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-14 text-center">
      <span className="grid size-14 place-items-center rounded-[var(--radius-card)] bg-primary/10 text-primary dark:text-primary-light [&>svg]:size-6">
        {icon ?? <Inbox />}
      </span>
      <h3 className="text-base font-semibold">{title}</h3>
      {message && <p className="max-w-sm text-sm text-muted">{message}</p>}
      {action && <div className="mt-2">{action}</div>}
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <EmptyState
      icon={<WifiOff />}
      title={m.something_went_wrong()}
      message={message}
      action={
        onRetry && (
          <Button variant="secondary" size="md" onClick={onRetry}>
            {m.try_again()}
          </Button>
        )
      }
    />
  )
}

// ---------------------------------------------------------------- Dialog

/** Modal dialog / bottom sheet built on <dialog>. Sheet on mobile, centered on desktop. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children?: ReactNode
  footer?: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (open && !el.open) el.showModal()
    if (!open && el.open) el.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className={cx(
        'm-0 mt-auto w-full max-w-none bg-transparent p-0 text-fg backdrop:bg-ink/60 backdrop:backdrop-blur-sm',
        'sm:m-auto sm:w-[28rem]',
      )}
    >
      {open && (
        <div className="animate-rise rounded-t-[var(--radius-sheet)] border border-border bg-surface p-6 shadow-2xl sm:rounded-[var(--radius-sheet)]">
          <div className="mb-4 flex items-start gap-3">
            <div className="flex-1">
              <h2 className="text-lg font-bold">{title}</h2>
              {description && <p className="mt-1 text-sm text-muted">{description}</p>}
            </div>
            <button
              type="button"
              aria-label={m.close()}
              onClick={onClose}
              className="grid size-9 cursor-pointer place-items-center rounded-full text-muted hover:bg-border/60"
            >
              <X className="size-5" />
            </button>
          </div>
          {children}
          {footer && <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  cancelLabel = m.back(),
  destructive,
  loading,
}: {
  open: boolean
  onClose: () => void
  onConfirm: () => void
  title: string
  description: string
  confirmLabel: string
  cancelLabel?: string
  destructive?: boolean
  loading?: boolean
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button
            variant={destructive ? 'destructive' : 'primary'}
            size="md"
            loading={loading}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  )
}

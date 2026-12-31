import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Plus } from 'lucide-react'
import { useId, useMemo, useState } from 'react'
import { vehiclesQuery } from '~/lib/queries'
import { paintFor, VEHICLE_COLORS } from './service-car/paint'
import { Button, cx, Dialog, Field, TextField } from './ui'
import { savedText } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export interface VehicleColor {
  name: string
  hex: string
}

const NEW = 'new'

/** Colour dropdown: preset colours, the customer's own from other vehicles, and "Nova cor" with a picker. */
export function ColorSelect({
  value,
  onChange,
  error,
}: {
  value: VehicleColor
  onChange: (color: VehicleColor) => void
  error?: string
}) {
  const listId = useId()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const [creating, setCreating] = useState(false)
  const [draft, setDraft] = useState({ name: '', hex: '#1d5fa6' })
  const [draftError, setDraftError] = useState('')
  const vehicles = useQuery(vehiclesQuery)

  const options = useMemo(() => {
    const list: VehicleColor[] = [...VEHICLE_COLORS]
    const own = [...(vehicles.data ?? []).map((v) => ({ name: v.color, hex: v.colorHex || paintFor(v.color) })), value]
    for (const c of own) {
      if (c.name && !list.some((o) => o.name.toLowerCase() === c.name.toLowerCase())) list.push(c)
    }
    return list
  }, [vehicles.data, value])
  const items = [...options.map((o) => o.name), NEW]

  const pick = (i: number) => {
    setOpen(false)
    setActive(-1)
    if (items[i] === NEW) {
      setDraft({ name: '', hex: value.hex || '#1d5fa6' })
      setDraftError('')
      setCreating(true)
    } else onChange(options[i])
  }

  const saveDraft = () => {
    const name = draft.name.trim()
    if (!name) return setDraftError(m.enter_the_name_of_the_color())
    if (name.length > 40) return setDraftError(m.at_most_40_characters())
    onChange({ name, hex: draft.hex })
    setCreating(false)
  }

  return (
    <Field label={m.color()} error={error} htmlFor={`${listId}-btn`}>
      <div className="relative">
        <button
          id={`${listId}-btn`}
          type="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={listId}
          aria-activedescendant={open && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={Boolean(error)}
          onClick={() => setOpen((o) => !o)}
          onBlur={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              const step = e.key === 'ArrowDown' ? 1 : -1
              setOpen(true)
              setActive((i) => (i + step + items.length) % items.length)
            } else if (e.key === 'Enter' && open && active >= 0) {
              e.preventDefault()
              pick(active)
            } else if (e.key === 'Escape' && open) {
              e.preventDefault()
              setOpen(false)
            }
          }}
          className={cx(
            'flex h-12 w-full cursor-pointer items-center gap-3 rounded-[var(--radius-control)] border bg-surface px-4 text-left text-base outline-none transition focus:border-primary focus:ring-3 focus:ring-primary/15',
            error ? 'border-error' : 'border-border',
          )}
        >
          {value.name ? (
            <>
              <Swatch hex={value.hex} />
              <span className="flex-1 truncate text-fg">{savedText(value.name)}</span>
            </>
          ) : (
            <span className="flex-1 text-muted/70">{m.select_the_color()}</span>
          )}
          <ChevronDown className="size-4 text-muted" />
        </button>
        {open && (
          <ul
            id={listId}
            role="listbox"
            aria-label={m.color()}
            className="absolute inset-x-0 top-full z-30 mt-1.5 max-h-72 overflow-y-auto rounded-[var(--radius-control)] border border-border bg-surface p-1 shadow-lg"
          >
            {items.map((name, i) => (
              <li
                key={name}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={name === value.name}
                // mousedown, not click: runs before the button's blur closes the list
                onMouseDown={(e) => {
                  e.preventDefault()
                  pick(i)
                }}
                onMouseEnter={() => setActive(i)}
                className={cx(
                  'flex cursor-pointer items-center gap-3 rounded-[7px] px-3 py-2 text-sm',
                  i === active ? 'bg-primary/10 text-primary dark:text-primary-light' : 'text-fg',
                  name === NEW && 'mt-1 border-t border-border font-medium',
                )}
              >
                {name === NEW ? (
                  <>
                    <Plus className="size-5" /> {m.new_color()}
                  </>
                ) : (
                  <>
                    <Swatch hex={options[i].hex} /> {savedText(name)}
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog
        open={creating}
        onClose={() => setCreating(false)}
        title={m.new_color()}
        description={m.pick_the_shade_in_the_palette_and()}
        footer={
          <>
            <Button variant="ghost" onClick={() => setCreating(false)}>
              {m.cancel()}
            </Button>
            <Button onClick={saveDraft}>{m.use_color()}</Button>
          </>
        }
      >
        <div className="flex items-end gap-4">
          <label className="flex flex-col items-center gap-1.5 text-sm font-medium">
            {m.palette()}
            <input
              type="color"
              value={draft.hex}
              onChange={(e) => setDraft((d) => ({ ...d, hex: e.target.value }))}
              className="size-12 cursor-pointer rounded-[var(--radius-control)] border border-border bg-surface p-1"
            />
          </label>
          <div className="flex-1">
            <TextField
              label={m.color_name()}
              placeholder={m.tiffany_blue()}
              maxLength={40}
              value={draft.name}
              onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))}
              // the dialog sits inside the vehicle form: Enter must not submit it
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), saveDraft())}
              error={draftError}
            />
          </div>
        </div>
      </Dialog>
    </Field>
  )
}

function Swatch({ hex }: { hex: string }) {
  return <span aria-hidden className="size-5 shrink-0 rounded-full border border-border" style={{ background: hex }} />
}

import { useState } from 'react'
import { cx } from './ui'
import { m } from '~/paraglide/messages'

export interface Bar {
  key: string
  /** Short axis label. */
  label: string
  /** Full label for tooltip and table. */
  title: string
  value: number
}

/** Rounds the axis max up to 1/2/5 × 10^n so gridlines land on readable numbers. */
export function niceMax(max: number) {
  if (max <= 0) return 1
  const pow = 10 ** Math.floor(Math.log10(max))
  const step = [1, 2, 5, 10].find((m) => m * pow >= max)!
  return step * pow
}

/**
 * Single-series bar chart (one hue, no legend). Each column is a hover/focus target
 * showing the exact value; a table view carries the same numbers for screen readers.
 */
export function BarChart({
  title,
  bars,
  format,
  height = 220,
}: {
  title: string
  bars: Bar[]
  format: (value: number) => string
  height?: number
}) {
  const [active, setActive] = useState<number>()
  const max = niceMax(Math.max(0, ...bars.map((b) => b.value)))
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * max)
  // Keep at most ~8 axis labels; the tooltip and table have every value.
  const labelEvery = Math.max(1, Math.ceil(bars.length / 8))
  const current = active !== undefined ? bars[active] : undefined

  return (
    <figure className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
      <figcaption className="mb-4 flex items-baseline justify-between gap-2">
        <span className="font-semibold">{title}</span>
        <span className="text-sm text-muted" aria-live="polite">
          {current ? `${current.title}: ${format(current.value)}` : ' '}
        </span>
      </figcaption>

      <div className="flex gap-3" aria-hidden>
        {/* y axis */}
        <div className="relative w-14 shrink-0 text-right text-xs text-muted" style={{ height }}>
          {ticks.map((t) => (
            <span key={t} className="absolute right-0 -translate-y-1/2" style={{ bottom: `${(t / max) * 100}%` }}>
              {format(t)}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* gridlines */}
          {ticks.map((t) => (
            <div
              key={t}
              className={cx('absolute inset-x-0 border-t', t === 0 ? 'border-muted/50' : 'border-border/70')}
              style={{ bottom: `${(t / max) * 100}%` }}
            />
          ))}
          <div className="relative flex items-end gap-0.5" style={{ height }}>
            {bars.map((bar, i) => (
              <div
                key={bar.key}
                tabIndex={0}
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(undefined)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(undefined)}
                className="group relative flex h-full flex-1 cursor-default items-end justify-center outline-none"
              >
                <div
                  className={cx(
                    'w-full max-w-10 rounded-t-[4px] bg-[var(--wh-chart)] transition-opacity',
                    active !== undefined && active !== i && 'opacity-40',
                  )}
                  style={{ height: `${(bar.value / max) * 100}%`, minHeight: bar.value > 0 ? 2 : 0 }}
                />
                {active === i && (
                  <div className="pointer-events-none absolute bottom-full z-10 mb-1 rounded-[10px] border border-border bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg">
                    <p className="text-muted">{bar.title}</p>
                    <p className="font-semibold">{format(bar.value)}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div className="mt-2 flex h-4 gap-0.5 text-xs text-muted">
            {bars.map((bar, i) => (
              // Labels may be wider than a narrow bar: centre them over it instead of cutting them.
              <span key={bar.key} className="relative min-w-0 flex-1">
                {i % labelEvery === 0 && (
                  <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap">{bar.label}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>

      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium text-primary dark:text-primary-light">{m.view_table()}</summary>
        <table className="mt-3 w-full">
          <thead>
            <tr className="text-left text-muted">
              <th className="py-1 font-medium">{m.period()}</th>
              <th className="py-1 text-right font-medium">{title}</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.key} className="border-t border-border">
                <td className="py-1.5">{bar.title}</td>
                <td className="py-1.5 text-right tabular-nums">{format(bar.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  )
}

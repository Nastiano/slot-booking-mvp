import { useId } from 'react'
import { useI18n } from '../lib/i18n.ts'
import { dayLabel } from '../lib/time.ts'

interface Props {
  days: readonly string[]
  selected: string
  onSelect: (day: string) => void
  /** Small line under each day, e.g. free times or bookings. */
  caption: (day: string) => string
  muted?: (day: string) => boolean
  label: string
}

/** A row of working days as native radio buttons, so arrow keys move between days. */
export function DayStrip({ days, selected, onSelect, caption, muted = () => false, label }: Props) {
  const { m } = useI18n()
  const name = useId()
  return (
    <fieldset className="-mx-4 flex min-w-0 snap-x gap-2 overflow-x-auto px-4 pt-0.5 pb-1 sm:mx-0 sm:px-0.5">
      <legend className="sr-only">{label}</legend>
      {days.map((day) => {
        const active = day === selected
        return (
          <label
            key={day}
            className={`relative grid w-[4.75rem] shrink-0 cursor-pointer snap-start justify-items-center gap-0.5 rounded-2xl border px-2 py-2.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sage ${
              active ? 'border-pine bg-pine text-white' : `border-line bg-card hover:border-sage ${muted(day) ? 'opacity-55' : ''}`
            }`}
          >
            <input type="radio" name={name} className="sr-only" checked={active} onChange={() => onSelect(day)} aria-label={`${dayLabel(day, m.locale)}, ${caption(day)}`} />
            <span aria-hidden className="text-xs font-semibold uppercase">
              {dayLabel(day, m.locale, { weekday: 'short' })}
            </span>
            <span aria-hidden className="font-display text-3xl leading-none font-medium">
              {dayLabel(day, m.locale, { day: 'numeric' })}
            </span>
            <span aria-hidden className="text-xs">
              {dayLabel(day, m.locale, { month: 'short' })}
            </span>
            <span aria-hidden className={`mt-1 text-[11px] font-semibold ${active ? 'text-white/85' : 'text-muted'}`}>
              {caption(day)}
            </span>
          </label>
        )
      })}
    </fieldset>
  )
}

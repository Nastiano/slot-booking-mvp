import { Check, X } from 'lucide-react'
import { useState } from 'react'
import { bookingsOn, canChange, daySummary } from '../lib/booking.ts'
import { useI18n } from '../lib/i18n.ts'
import { dayLabel, zoned, clock, workingDays } from '../lib/time.ts'
import type { Booking, Service, Status } from '../lib/types.ts'
import { DayStrip } from './DayStrip.tsx'

interface Props {
  day: string
  onDay: (day: string) => void
  services: readonly Service[]
  bookings: readonly Booking[]
  busy: boolean
  onStatus: (booking: Booking, status: Status) => void
}

const STATUS_STYLE: Record<Status, string> = {
  pending: 'bg-coral-soft text-pine',
  confirmed: 'bg-sage-soft text-sage',
  cancelled: 'bg-linen text-muted',
}

export function DayView({ day, onDay, services, bookings, busy, onStatus }: Props) {
  const { m } = useI18n()
  const days = workingDays(10)
  const [cancelling, setCancelling] = useState<string | null>(null)
  const list = bookingsOn(day, bookings)
  const sum = daySummary(day, bookings)
  return (
    <div className="grid gap-6">
      <DayStrip days={days} selected={day} onSelect={onDay} label={m.views.day} caption={(d) => m.day.total(daySummary(d, bookings).total)} muted={(d) => daySummary(d, bookings).total === 0} />
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="font-display text-3xl font-medium first-letter:uppercase">{dayLabel(day, m.locale)}</h2>
        <p className="flex flex-wrap gap-4 text-sm">
          <span>
            <strong className="text-lg">{sum.pending}</strong> <span className="text-muted">{m.day.pending}</span>
          </span>
          <span>
            <strong className="text-lg">{sum.confirmed}</strong> <span className="text-muted">{m.day.confirmed}</span>
          </span>
          <span>
            <strong className="text-lg">{sum.cancelled}</strong> <span className="text-muted">{m.day.cancelled}</span>
          </span>
        </p>
      </div>
      {list.length === 0 ? (
        <p className="rounded-3xl border border-dashed border-line p-10 text-center text-muted">{m.day.empty}</p>
      ) : (
        <ol className="grid gap-0" aria-label={dayLabel(day, m.locale)}>
          {list.map((b) => {
            const service = services.find((s) => s.id === b.serviceId)
            const from = zoned(new Date(b.startsAt)).minutes
            const to = zoned(new Date(b.endsAt)).minutes
            const asking = cancelling === b.id
            return (
              <li key={b.id} className="grid grid-cols-[4.5rem_1fr] gap-3 sm:grid-cols-[6rem_1fr] sm:gap-5" data-testid="booking">
                <div className="relative pt-4 text-right">
                  <p className={`font-display text-2xl leading-none font-medium tabular-nums ${b.status === 'cancelled' ? 'text-muted line-through' : ''}`}>{clock(from)}</p>
                  <p className="mt-1 text-xs text-muted tabular-nums">{clock(to)}</p>
                </div>
                <div className="border-l-2 border-line pb-3 pl-4 sm:pl-5">
                  <article className={`grid gap-3 rounded-2xl bg-card p-4 ${b.status === 'cancelled' ? 'opacity-70' : ''}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-lg font-semibold">{b.clientName}</h3>
                        <p className="text-sm text-muted">
                          {service ? (m.services[service.name] ?? service.name) : ''} · {m.minutes(service?.minutes ?? 0)} · {b.clientEmail}
                        </p>
                        {b.note && <p className="mt-1 text-sm">“{b.note}”</p>}
                      </div>
                      <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${STATUS_STYLE[b.status]}`}>{m.status[b.status]}</span>
                    </div>
                    {asking ? (
                      <div className="grid gap-2 rounded-xl bg-coral-soft p-3">
                        <p className="font-semibold">{m.day.confirmCancel}</p>
                        <p className="text-sm text-muted">{m.day.frees}</p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => (setCancelling(null), onStatus(b, 'cancelled'))}
                            className="h-10 rounded-full bg-alarm px-4 font-semibold text-white"
                          >
                            {m.day.yesCancel}
                          </button>
                          <button type="button" onClick={() => setCancelling(null)} className="h-10 rounded-full px-4 font-semibold">
                            {m.day.keep}
                          </button>
                        </div>
                      </div>
                    ) : (
                      b.status !== 'cancelled' && (
                        <div className="flex flex-wrap gap-2">
                          {canChange(b.status, 'confirmed') && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onStatus(b, 'confirmed')}
                              className="inline-flex h-10 items-center gap-1.5 rounded-full bg-sage px-4 font-semibold text-white"
                              aria-label={`${m.day.confirm}: ${b.clientName}, ${clock(from)}`}
                            >
                              <Check className="size-4" aria-hidden /> {m.day.confirm}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setCancelling(b.id)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line px-4 font-semibold hover:border-alarm hover:text-alarm"
                            aria-label={`${m.day.cancel}: ${b.clientName}, ${clock(from)}`}
                          >
                            <X className="size-4" aria-hidden /> {m.day.cancel}
                          </button>
                        </div>
                      )
                    )}
                  </article>
                </div>
              </li>
            )
          })}
        </ol>
      )}
    </div>
  )
}

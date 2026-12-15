import { CheckCircle2 } from 'lucide-react'
import { useId, useState, type FormEvent } from 'react'
import { freeSlots, validateBooking } from '../lib/booking.ts'
import { useI18n } from '../lib/i18n.ts'
import { atClinic, clock, dayLabel, workingDays } from '../lib/time.ts'
import type { Booking, BookingInput, Service } from '../lib/types.ts'
import { DayStrip } from './DayStrip.tsx'

interface Props {
  services: readonly Service[]
  bookings: readonly Booking[]
  busy: boolean
  onBook: (input: BookingInput, done: (booking: Booking) => void, failed: (message: string) => void) => void
  onSeeDay: (day: string) => void
}

const field = 'h-12 w-full rounded-xl border border-line bg-card px-3.5 text-base aria-invalid:border-alarm'

export function BookView({ services, bookings, busy, onBook, onSeeDay }: Props) {
  const { m } = useI18n()
  const id = useId()
  const days = workingDays(10)
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '')
  const service = services.find((s) => s.id === serviceId) ?? services[0]
  const firstOpen = (s: Service | undefined) => (s ? (days.find((d) => freeSlots(d, s, bookings).length > 0) ?? days[0]) : days[0])
  const [day, setDay] = useState(() => firstOpen(service))
  const [start, setStart] = useState<number | null>(null)
  const [details, setDetails] = useState({ clientName: '', clientEmail: '', note: '' })
  const [attempted, setAttempted] = useState(false)
  const [serverError, setServerError] = useState('')
  const [done, setDone] = useState<Booking | null>(null)

  const slots = service ? freeSlots(day, service, bookings) : []
  const input: BookingInput = { serviceId: service?.id ?? '', startsAt: start === null ? '' : atClinic(day, start).toISOString(), ...details }
  const errors = attempted ? validateBooking(input, services, bookings) : {}
  const err = (key: keyof typeof errors) => (errors[key] ? m.errors[errors[key]!] : undefined)
  const serviceName = (s: Service) => m.services[s.name] ?? s.name

  const submit = (event: FormEvent) => {
    event.preventDefault()
    setAttempted(true)
    setServerError('')
    const found = validateBooking(input, services, bookings)
    if (found.startsAt) return document.getElementById(`${id}-times`)?.focus()
    const first = (['clientName', 'clientEmail'] as const).find((k) => found[k])
    if (first) return document.getElementById(`${id}-${first}`)?.focus()
    onBook(
      input,
      (booking) => setDone(booking),
      (message) => {
        setServerError(message)
        setStart(null)
      },
    )
  }

  if (done) {
    const s = services.find((x) => x.id === done.serviceId)
    const at = new Date(done.startsAt)
    return (
      <section className="mx-auto grid max-w-lg justify-items-center gap-4 rounded-3xl bg-card p-8 text-center" aria-live="polite">
        <CheckCircle2 className="size-12 text-sage" aria-hidden />
        <h2 className="font-display text-3xl font-medium">{m.book.doneTitle}</h2>
        <p className="text-lg font-semibold">
          {m.book.summary(s ? serviceName(s) : '', dayLabel(day, m.locale), new Intl.DateTimeFormat(m.locale, { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(at))}
        </p>
        <p className="text-muted">{m.book.doneText}</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setDone(null)
              setStart(null)
              setAttempted(false)
              setDetails({ clientName: '', clientEmail: '', note: '' })
            }}
            className="h-11 rounded-full border border-pine px-5 font-semibold"
          >
            {m.book.another}
          </button>
          <button type="button" onClick={() => onSeeDay(day)} className="h-11 rounded-full bg-pine px-5 font-semibold text-white">
            {m.book.seeDay}
          </button>
        </div>
      </section>
    )
  }

  const group = (title: string, items: number[]) =>
    items.length > 0 && (
      <div className="grid gap-2">
        <h4 className="text-sm font-semibold text-muted">{title}</h4>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-2">
          {items.map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={start === t}
              onClick={() => setStart(t)}
              className={`h-11 rounded-xl border text-[15px] font-semibold tabular-nums ${start === t ? 'border-sage bg-sage text-white' : 'border-line bg-card hover:border-sage'}`}
            >
              {clock(t)}
            </button>
          ))}
        </div>
      </div>
    )

  return (
    <form onSubmit={submit} noValidate className="grid items-start gap-8 lg:grid-cols-[1fr_22rem]">
      <div className="grid gap-8">
        <fieldset className="grid min-w-0 gap-3">
          <legend className="mb-3 font-display text-2xl font-medium">1 · {m.book.service}</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {services.map((s) => (
              <label
                key={s.id}
                className={`relative grid cursor-pointer gap-0.5 rounded-2xl border p-4 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sage ${s.id === service?.id ? 'border-pine bg-card shadow-[inset_0_0_0_1px_var(--color-pine)]' : 'border-line bg-card/60 hover:border-sage'}`}
              >
                <input
                  type="radio"
                  name={`${id}-service`}
                  className="sr-only"
                  checked={s.id === service?.id}
                  onChange={() => {
                    setServiceId(s.id)
                    setStart(null)
                    if (freeSlots(day, s, bookings).length === 0) setDay(firstOpen(s))
                  }}
                />
                <span className="font-semibold">{serviceName(s)}</span>
                <span className="text-sm text-muted">{m.minutes(s.minutes)}</span>
              </label>
            ))}
          </div>
        </fieldset>

        <section className="grid gap-3" aria-labelledby={`${id}-day`}>
          <h3 id={`${id}-day`} className="font-display text-2xl font-medium">
            2 · {m.book.day}
          </h3>
          <DayStrip
            days={days}
            selected={day}
            label={m.book.day}
            onSelect={(d) => {
              setDay(d)
              setStart(null)
            }}
            caption={(d) => (service ? m.book.freeCount(freeSlots(d, service, bookings).length) : '')}
            muted={(d) => (service ? freeSlots(d, service, bookings).length === 0 : false)}
          />
        </section>

        <section className="grid gap-3" aria-labelledby={`${id}-time`}>
          <h3 id={`${id}-time`} className="font-display text-2xl font-medium">
            3 · {m.book.time} <span className="font-sans text-base font-normal text-muted">· {dayLabel(day, m.locale)}</span>
          </h3>
          <fieldset
            id={`${id}-times`}
            aria-describedby={err('startsAt') ? `${id}-times-error` : undefined}
            tabIndex={-1}
            className="grid gap-4 rounded-2xl outline-offset-4"
          >
            <legend className="sr-only">{m.book.time}</legend>
            {slots.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line p-6 text-center text-muted">{m.book.noSlots}</p>
            ) : (
              <>
                {group(m.book.morning, slots.filter((t) => t < 780))}
                {group(m.book.afternoon, slots.filter((t) => t >= 840))}
              </>
            )}
          </fieldset>
          {(err('startsAt') || serverError) && (
            <p id={`${id}-times-error`} className="font-medium text-alarm">
              {serverError || err('startsAt')}
            </p>
          )}
        </section>
      </div>

      <aside className="grid gap-4 rounded-3xl bg-card p-5 shadow-[0_1px_0_var(--color-line)] lg:sticky lg:top-6">
        <h3 className="font-display text-2xl font-medium">4 · {m.book.details}</h3>
        <p className={`rounded-xl px-3 py-2.5 text-sm font-semibold ${start === null ? 'bg-linen text-muted' : 'bg-sage-soft text-pine'}`} aria-live="polite">
          {start === null || !service ? m.book.pickTime : m.book.summary(serviceName(service), dayLabel(day, m.locale), clock(start))}
        </p>
        {(
          [
            ['clientName', m.book.name, 'text', 'name'],
            ['clientEmail', m.book.email, 'email', 'email'],
          ] as const
        ).map(([key, label, type, auto]) => (
          <div key={key} className="grid gap-1.5">
            <label htmlFor={`${id}-${key}`} className="text-sm font-semibold">
              {label}
            </label>
            <input
              id={`${id}-${key}`}
              type={type}
              autoComplete={auto}
              className={field}
              value={details[key]}
              maxLength={key === 'clientName' ? 80 : 120}
              aria-invalid={err(key) ? true : undefined}
              aria-describedby={err(key) ? `${id}-${key}-error` : undefined}
              onChange={(e) => setDetails({ ...details, [key]: e.target.value })}
            />
            {err(key) && (
              <span id={`${id}-${key}-error`} className="text-sm font-medium text-alarm">
                {err(key)}
              </span>
            )}
          </div>
        ))}
        <div className="grid gap-1.5">
          <label htmlFor={`${id}-note`} className="text-sm font-semibold">
            {m.book.note} <span className="font-normal text-muted">({m.book.optional})</span>
          </label>
          <textarea id={`${id}-note`} rows={2} maxLength={200} className="rounded-xl border border-line bg-card px-3.5 py-2.5" value={details.note} onChange={(e) => setDetails({ ...details, note: e.target.value })} />
        </div>
        <button type="submit" disabled={busy} className="h-12 rounded-full bg-coral font-bold text-pine hover:brightness-95 disabled:opacity-60">
          {m.book.submit}
        </button>
      </aside>
    </form>
  )
}


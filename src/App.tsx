import { Clock, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router'
import { BookView } from './components/BookView.tsx'
import { DayView } from './components/DayView.tsx'
import { FrameBar } from './components/FrameBar.tsx'
import { useCalendar } from './hooks/useCalendar.ts'
import { daySummary } from './lib/booking.ts'
import { useI18n } from './lib/i18n.ts'
import type { Repository } from './lib/repository.ts'
import { workingDays } from './lib/time.ts'

export function App({ repo }: { repo: Repository }) {
  const { m } = useI18n()
  const cal = useCalendar(repo)
  const navigate = useNavigate()
  const onDayView = useLocation().pathname.startsWith('/day')
  const [message, setMessage] = useState('')
  // Status messages stay readable for a few seconds, then clear (the live region already announced them).
  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 4000)
    return () => window.clearTimeout(timer)
  }, [message])
  const [day, setDay] = useState<string | null>(null)
  const [bookKey, setBookKey] = useState(0)
  const fail = (error: Error) => setMessage(m.messages.error + error.message)
  const { services, bookings } = cal.data
  // The day view opens on the first working day that has bookings.
  const shownDay = day ?? workingDays(10).find((d) => daySummary(d, bookings).total > 0) ?? workingDays(1)[0]

  const tab = ({ isActive }: { isActive: boolean }) =>
    `inline-flex h-10 items-center rounded-full px-5 font-semibold ${isActive ? 'bg-pine text-white' : 'text-muted hover:text-pine'}`

  return (
    <>
      <FrameBar />
      <main className="mx-auto grid max-w-6xl gap-8 px-4 pt-8 pb-16 sm:px-6">
        <header className="grid gap-3">
          <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">{m.title}</h1>
          <p className="max-w-2xl text-lg text-muted">{m.tagline}</p>
          <p className="inline-flex items-start gap-2 text-sm">
            <Clock className="mt-0.5 size-4 shrink-0 text-sage" aria-hidden />
            {m.hours}
          </p>
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span className="inline-flex items-center gap-1.5 font-semibold text-pine">
              <span className={`size-2 rounded-full ${repo.mode === 'supabase' ? 'bg-sage' : 'bg-coral'}`} aria-hidden />
              {m.mode[repo.mode]}
            </span>
            <span>{m.fictional}</span>
          </p>
        </header>

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
          <nav aria-label={m.title} className="flex rounded-full bg-card p-1">
            <NavLink to="/" end className={tab}>
              {m.views.book}
            </NavLink>
            <NavLink to="/day" className={tab}>
              {m.views.day}
            </NavLink>
          </nav>
          <button
            type="button"
            onClick={() =>
              cal.reset.mutate(undefined, {
                onSuccess: () => {
                  setDay(null)
                  setBookKey((k) => k + 1)
                  setMessage(m.messages.reset)
                },
                onError: fail,
              })
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-full px-4 font-semibold text-muted hover:bg-card hover:text-pine"
          >
            <RotateCcw className="size-4" aria-hidden /> {m.messages.resetButton}
          </button>
        </div>

        {cal.loading ? (
          <output className="py-16 text-center text-muted">{m.messages.loading}</output>
        ) : cal.error ? (
          <div role="alert" className="grid justify-items-center gap-3 rounded-3xl bg-card p-10 text-center">
            <p className="font-bold">{m.messages.loadError}</p>
            <p className="text-sm text-muted">{cal.error.message}</p>
            <button type="button" onClick={() => cal.retry()} className="h-11 rounded-full bg-pine px-5 font-semibold text-white">
              {m.messages.retry}
            </button>
          </div>
        ) : onDayView ? (
          <DayView
            day={shownDay}
            onDay={setDay}
            services={services}
            bookings={bookings}
            busy={cal.setStatus.isPending}
            onStatus={(booking, status) =>
              cal.setStatus.mutate({ id: booking.id, status }, { onSuccess: () => setMessage(status === 'confirmed' ? m.messages.confirmed : m.messages.cancelled), onError: fail })
            }
          />
        ) : (
          <BookView
            key={bookKey}
            services={services}
            bookings={bookings}
            busy={cal.book.isPending}
            onBook={(input, done, failed) =>
              cal.book.mutate(input, {
                onSuccess: (booking) => (done(booking), setMessage(m.messages.booked)),
                onError: (error) => failed(/taken/i.test(error.message) ? m.errors.taken : m.messages.error + error.message),
              })
            }
            onSeeDay={(d) => {
              setDay(d)
              navigate('/day')
            }}
          />
        )}

        <output className="sr-only" aria-live="polite">
          {message}
        </output>
        {message && (
          <p aria-hidden className="fixed bottom-5 left-1/2 z-10 max-w-[90vw] -translate-x-1/2 rounded-full bg-pine px-5 py-2.5 font-semibold text-white shadow-xl">
            {message}
          </p>
        )}
      </main>
    </>
  )
}

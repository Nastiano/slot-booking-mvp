import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { canChange, validateBooking } from './booking.ts'
import { atClinic, workingDays, zoned } from './time.ts'
import type { Booking, BookingInput, Calendar, Status } from './types.ts'

export interface Repository {
  readonly mode: 'supabase' | 'local'
  start(): Promise<void>
  load(): Promise<Calendar>
  book(input: BookingInput): Promise<Booking>
  setStatus(id: string, status: Status): Promise<void>
  resetDemo(): Promise<void>
}

/** The same invented demo data as slot_seed_demo(). */
export function demoCalendar(now = new Date()): Calendar {
  const services = [
    { id: 'sv-first', name: 'First visit', minutes: 45 },
    { id: 'sv-follow', name: 'Follow-up', minutes: 30 },
    { id: 'sv-long', name: 'Extended session', minutes: 60 },
  ]
  const minutes = Object.fromEntries(services.map((s) => [s.id, s.minutes]))
  const bookings: Booking[] = []
  const add = (date: string, start: number, serviceId: string, clientName: string, clientEmail: string, status: Status, note = '') => {
    const from = atClinic(date, start)
    bookings.push({
      id: crypto.randomUUID(), serviceId, clientName, clientEmail, note, status,
      startsAt: from.toISOString(), endsAt: new Date(from.getTime() + minutes[serviceId] * 60_000).toISOString(),
    })
  }
  const today = zoned(now).date
  const days = workingDays(4, now).filter((d) => d !== today).slice(0, 3)
  days.forEach((date, i) => {
    add(date, 540, 'sv-first', 'Camila Rojas', 'camila@example.com', 'confirmed')
    add(date, 630, 'sv-follow', 'Jorge Muñoz', 'jorge@example.com', i === days.length - 1 ? 'cancelled' : 'pending')
    add(date, 840, 'sv-long', 'Valentina Soto', 'valentina@example.com', 'confirmed')
    if (i === 0) add(date, 975, 'sv-follow', 'Pablo Díaz', 'pablo@example.com', 'pending', 'Prefers afternoon visits.')
  })
  return { services, bookings }
}

const KEY = 'slot.data.v1'

/** Local demo: data in this browser, with the same rules as the database. */
export class LocalRepository implements Repository {
  readonly mode = 'local' as const
  private readonly storage: Storage
  constructor(storage: Storage = window.localStorage) {
    this.storage = storage
  }
  private read(): Calendar {
    try {
      const raw = this.storage.getItem(KEY)
      if (raw) return JSON.parse(raw)
    } catch {
      // Corrupt storage: start again from the demo data.
    }
    const fresh = demoCalendar()
    this.write(fresh)
    return fresh
  }
  private write(data: Calendar) {
    this.storage.setItem(KEY, JSON.stringify(data))
  }
  async start() {
    this.read()
  }
  async load() {
    return this.read()
  }
  async book(input: BookingInput) {
    const data = this.read()
    const errors = validateBooking(input, data.services, data.bookings)
    if (errors.startsAt === 'taken') throw new Error('That time was just taken')
    if (Object.keys(errors).length) throw new Error(`Invalid booking: ${Object.keys(errors).join(', ')}`)
    const service = data.services.find((s) => s.id === input.serviceId)!
    const booking: Booking = {
      id: crypto.randomUUID(),
      serviceId: service.id,
      startsAt: new Date(input.startsAt).toISOString(),
      endsAt: new Date(Date.parse(input.startsAt) + service.minutes * 60_000).toISOString(),
      clientName: input.clientName.trim(),
      clientEmail: input.clientEmail.trim(),
      note: input.note.trim(),
      status: 'pending',
    }
    data.bookings.push(booking)
    this.write(data)
    return booking
  }
  async setStatus(id: string, status: Status) {
    const data = this.read()
    const booking = data.bookings.find((b) => b.id === id)
    if (!booking) throw new Error('Booking not found')
    if (!canChange(booking.status, status)) throw new Error(`A ${booking.status} booking cannot become ${status}`)
    booking.status = status
    this.write(data)
  }
  async resetDemo() {
    this.write(demoCalendar())
  }
}

function check<T>(result: { data: T; error: { message: string; code?: string } | null }): T {
  if (result.error) throw new Error(result.error.code === '23P01' ? 'That time was just taken' : result.error.message)
  return result.data
}

interface Row {
  id: string; service_id: string; starts_at: string; ends_at: string; client_name: string; client_email: string; note: string; status: Status
}
const toBooking = (r: Row): Booking => ({
  id: r.id, serviceId: r.service_id, startsAt: new Date(r.starts_at).toISOString(), endsAt: new Date(r.ends_at).toISOString(),
  clientName: r.client_name, clientEmail: r.client_email, note: r.note, status: r.status,
})
const COLUMNS = 'id, service_id, starts_at, ends_at, client_name, client_email, note, status'

/** Live mode: Supabase, one anonymous workspace per visitor, isolated by Row Level Security. */
export class SupabaseRepository implements Repository {
  readonly mode = 'supabase' as const
  private readonly db: SupabaseClient
  constructor(db: SupabaseClient) {
    this.db = db
  }
  async start() {
    if ((await this.db.auth.getSession()).data.session) return
    check(await this.db.auth.signInAnonymously())
    check(await this.db.rpc('slot_seed_demo'))
  }
  async load(): Promise<Calendar> {
    const [services, bookings] = await Promise.all([
      this.db.from('slot_services').select('id, name, minutes').order('minutes'),
      this.db.from('slot_bookings').select(COLUMNS).gte('starts_at', new Date(Date.now() - 86_400_000).toISOString()).order('starts_at'),
    ])
    return { services: check(services) as Calendar['services'], bookings: (check(bookings) as Row[]).map(toBooking) }
  }
  async book(input: BookingInput) {
    const row = check(
      await this.db
        .from('slot_bookings')
        .insert({ service_id: input.serviceId, starts_at: input.startsAt, client_name: input.clientName.trim(), client_email: input.clientEmail.trim(), note: input.note.trim() })
        .select(COLUMNS)
        .single(),
    ) as Row
    return toBooking(row)
  }
  async setStatus(id: string, status: Status) {
    check(await this.db.from('slot_bookings').update({ status }).eq('id', id))
  }
  async resetDemo() {
    check(await this.db.rpc('slot_seed_demo'))
  }
}

/** Supabase when the project is configured at build time; otherwise the local demo in this browser. */
export function createRepository(): Repository {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  if (url && key) return new SupabaseRepository(createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true, storageKey: 'slot.auth' } }))
  return new LocalRepository()
}

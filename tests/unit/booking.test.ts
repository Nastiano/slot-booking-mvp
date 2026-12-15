import { beforeEach, describe, expect, it } from 'vitest'
import { bookingsOn, canChange, daySummary, freeSlots, validateBooking } from '../../src/lib/booking.ts'
import { demoCalendar, LocalRepository } from '../../src/lib/repository.ts'
import { atClinic, insideHours, isoDow, workingDays, zoned } from '../../src/lib/time.ts'

const svc = (minutes: number) => ({ id: `s${minutes}`, name: 'x', minutes })
const NOW = new Date('2027-03-01T12:00:00Z') // Monday 09:00 in Santiago (summer time, UTC-3)

describe('Santiago clock', () => {
  it('converts wall time to instants across daylight saving', () => {
    expect(atClinic('2027-01-13', 540).toISOString()).toBe('2027-01-13T12:00:00.000Z') // UTC-3
    expect(atClinic('2027-07-14', 540).toISOString()).toBe('2027-07-14T13:00:00.000Z') // UTC-4
    expect(zoned(new Date('2027-07-14T13:00:00Z'))).toMatchObject({ date: '2027-07-14', minutes: 540 })
  })

  it('knows working days and opening windows', () => {
    expect(isoDow('2027-03-06')).toBe(6)
    expect(workingDays(6, NOW)).toEqual(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-08'])
    expect(insideHours(720, 60)).toBe(true) // 12:00-13:00
    expect(insideHours(750, 60)).toBe(false) // crosses lunch
    expect(insideHours(1035, 45)).toBe(true) // 17:15-18:00
    expect(insideHours(545, 30)).toBe(false) // not on a 15-minute step
  })
})

describe('free slots and validation', () => {
  const booked = [
    { id: 'b', serviceId: 's60', startsAt: atClinic('2027-03-02', 600).toISOString(), endsAt: atClinic('2027-03-02', 660).toISOString(), clientName: 'A', clientEmail: 'a@x.co', note: '', status: 'confirmed' as const },
    { id: 'c', serviceId: 's60', startsAt: atClinic('2027-03-02', 900).toISOString(), endsAt: atClinic('2027-03-02', 960).toISOString(), clientName: 'B', clientEmail: 'b@x.co', note: '', status: 'cancelled' as const },
  ]

  it('lists free starts that fit, skipping live bookings but not cancelled ones', () => {
    const slots = freeSlots('2027-03-02', svc(60), booked, NOW)
    expect(slots).not.toContain(570) // 09:30-10:30 overlaps 10:00
    expect(slots).toContain(540)
    expect(slots).toContain(660)
    expect(slots).toContain(900) // the cancelled booking frees 15:00
    expect(slots).not.toContain(750)
    expect(slots.at(-1)).toBe(1020)
    expect(freeSlots('2027-03-06', svc(30), [], NOW)).toEqual([])
    expect(freeSlots('2027-03-01', svc(30), [], NOW)[0]).toBe(555) // 09:00 has already started
  })

  it('validates like the database', () => {
    const input = { serviceId: 's30', startsAt: atClinic('2027-03-02', 615).toISOString(), clientName: 'Ana', clientEmail: 'ana@example.com', note: '' }
    expect(validateBooking(input, [svc(30)], booked, NOW).startsAt).toBe('taken')
    expect(validateBooking({ ...input, startsAt: atClinic('2027-03-02', 660).toISOString() }, [svc(30)], booked, NOW)).toEqual({})
    expect(validateBooking({ ...input, startsAt: atClinic('2027-03-02', 770).toISOString() }, [svc(30)], booked, NOW).startsAt).toBe('slot')
    expect(validateBooking({ ...input, clientEmail: 'nope', clientName: ' ' }, [svc(30)], [], NOW)).toMatchObject({ clientEmail: 'email', clientName: 'required' })
  })

  it('allows only forward status changes', () => {
    expect(canChange('pending', 'confirmed')).toBe(true)
    expect(canChange('confirmed', 'cancelled')).toBe(true)
    expect(canChange('confirmed', 'pending')).toBe(false)
    expect(canChange('cancelled', 'confirmed')).toBe(false)
  })

  it('seeds three working days after today', () => {
    const cal = demoCalendar(NOW)
    expect(cal.bookings).toHaveLength(10)
    expect(bookingsOn('2027-03-02', cal.bookings)).toHaveLength(4)
    expect(daySummary('2027-03-04', cal.bookings)).toEqual({ total: 2, pending: 0, confirmed: 2, cancelled: 1 })
  })
})

describe('LocalRepository', () => {
  beforeEach(() => localStorage.clear())

  it('books a free time once and refuses a second overlapping booking', async () => {
    const repo = new LocalRepository(localStorage)
    const { services } = await repo.load()
    const day = workingDays(3)[2]
    const startsAt = atClinic(day, 720).toISOString()
    const booking = await repo.book({ serviceId: services[1].id, startsAt, clientName: 'Ana', clientEmail: 'ana@example.com', note: '' })
    expect(booking.status).toBe('pending')
    expect(Date.parse(booking.endsAt) - Date.parse(booking.startsAt)).toBe(30 * 60_000)
    await expect(repo.book({ serviceId: services[1].id, startsAt, clientName: 'Bo', clientEmail: 'bo@example.com', note: '' })).rejects.toThrow('taken')
    await repo.setStatus(booking.id, 'cancelled')
    await expect(repo.setStatus(booking.id, 'confirmed')).rejects.toThrow('cannot')
  })
})

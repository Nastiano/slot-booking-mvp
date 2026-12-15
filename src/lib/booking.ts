import { atClinic, insideHours, isWorkingDay, STEP, WINDOWS, zoned } from './time.ts'
import type { Booking, BookingInput, Service, Status } from './types.ts'

const live = (b: Booking) => b.status !== 'cancelled'

export const overlaps = (aStart: number, aEnd: number, bStart: number, bEnd: number) => aStart < bEnd && bStart < aEnd

/** Start times (minutes after midnight, Santiago) still free on `date` for `service`. */
export function freeSlots(date: string, service: Service, bookings: readonly Booking[], now = new Date()) {
  if (!isWorkingDay(date)) return []
  const taken = bookings.filter(live).map((b) => [Date.parse(b.startsAt), Date.parse(b.endsAt)] as const)
  const slots: number[] = []
  for (const [open, close] of WINDOWS) {
    for (let start = open; start + service.minutes <= close; start += STEP) {
      const from = atClinic(date, start).getTime()
      const to = from + service.minutes * 60_000
      if (from <= now.getTime()) continue
      if (taken.some(([s, e]) => overlaps(from, to, s, e))) continue
      slots.push(start)
    }
  }
  return slots
}

export type BookingError = 'required' | 'email' | 'slot' | 'taken'
export type BookingErrors = Partial<Record<'serviceId' | 'startsAt' | 'clientName' | 'clientEmail', BookingError>>

export function validateBooking(input: BookingInput, services: readonly Service[], bookings: readonly Booking[], now = new Date()): BookingErrors {
  const errors: BookingErrors = {}
  const service = services.find((s) => s.id === input.serviceId)
  if (!service) errors.serviceId = 'required'
  if (!input.clientName.trim()) errors.clientName = 'required'
  if (!input.clientEmail.trim()) errors.clientEmail = 'required'
  else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(input.clientEmail.trim())) errors.clientEmail = 'email'
  if (!input.startsAt) errors.startsAt = 'slot'
  else if (service) {
    const start = new Date(input.startsAt)
    const wall = zoned(start)
    if (start <= now || !isWorkingDay(wall.date) || wall.seconds !== 0 || !insideHours(wall.minutes, service.minutes)) errors.startsAt = 'slot'
    else {
      const end = start.getTime() + service.minutes * 60_000
      if (bookings.filter(live).some((b) => overlaps(start.getTime(), end, Date.parse(b.startsAt), Date.parse(b.endsAt)))) errors.startsAt = 'taken'
    }
  }
  return errors
}

/** Allowed status changes: pending -> confirmed or cancelled; confirmed -> cancelled. */
export function canChange(from: Status, to: Status) {
  return (from === 'pending' && (to === 'confirmed' || to === 'cancelled')) || (from === 'confirmed' && to === 'cancelled')
}

/** Bookings whose start falls on `date` (Santiago), earliest first. */
export function bookingsOn(date: string, bookings: readonly Booking[]) {
  return bookings.filter((b) => zoned(new Date(b.startsAt)).date === date).sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

export function daySummary(date: string, bookings: readonly Booking[]) {
  const day = bookingsOn(date, bookings)
  return {
    total: day.filter(live).length,
    pending: day.filter((b) => b.status === 'pending').length,
    confirmed: day.filter((b) => b.status === 'confirmed').length,
    cancelled: day.filter((b) => b.status === 'cancelled').length,
  }
}

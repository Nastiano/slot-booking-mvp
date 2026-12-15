export interface Service {
  id: string
  name: string
  minutes: number
}

export type Status = 'pending' | 'confirmed' | 'cancelled'

export interface Booking {
  id: string
  serviceId: string
  /** ISO instants. */
  startsAt: string
  endsAt: string
  clientName: string
  clientEmail: string
  note: string
  status: Status
}

export interface BookingInput {
  serviceId: string
  startsAt: string
  clientName: string
  clientEmail: string
  note: string
}

export interface Calendar {
  services: Service[]
  bookings: Booking[]
}

import { createContext, useContext } from 'react'
import type { BookingError } from './booking.ts'
import type { Status } from './types.ts'

const en = {
  locale: 'en-US',
  frame: { project: '04 / Slot', back: 'Portfolio', demo: 'Demo data', language: 'Language' },
  title: 'Slot',
  tagline: 'Appointment booking for a small practice. Book a time, then confirm or cancel it from the day view.',
  mode: { supabase: 'Live database (Supabase)', local: 'Local demo: saved in this browser' },
  hours: 'Monday to Friday, 9:00–13:00 and 14:00–18:00 · Santiago time (America/Santiago)',
  fictional: 'Clients in the demo data are invented.',
  views: { book: 'Book', day: 'Day view' },
  services: { 'First visit': 'First visit', 'Follow-up': 'Follow-up', 'Extended session': 'Extended session' } as Record<string, string>,
  minutes: (n: number) => `${n} min`,
  book: {
    service: 'Service', day: 'Day', time: 'Time', details: 'Your details',
    freeCount: (n: number) => (n === 0 ? 'Full' : `${n} free`),
    noSlots: 'No free times on this day. Choose another day.',
    morning: 'Morning', afternoon: 'Afternoon',
    name: 'Full name', email: 'Email', note: 'Note for the practice', optional: 'optional',
    submit: 'Request booking', summary: (service: string, day: string, time: string) => `${service} · ${day} at ${time}`,
    pickTime: 'Choose a time to continue.',
    doneTitle: 'Booking requested', doneText: 'It is pending until the practice confirms it in the day view.', another: 'Book another', seeDay: 'Open day view',
  },
  day: {
    total: (n: number) => `${n} ${n === 1 ? 'booking' : 'bookings'}`, pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled',
    empty: 'Nothing booked on this day.', confirm: 'Confirm', cancel: 'Cancel', confirmCancel: 'Cancel this booking?', keep: 'Keep it', yesCancel: 'Yes, cancel',
    frees: 'Cancelling frees the time for new bookings.',
  },
  status: { pending: 'Pending', confirmed: 'Confirmed', cancelled: 'Cancelled' } satisfies Record<Status, string>,
  errors: { required: 'This field is required.', email: 'Enter a valid email address.', slot: 'Choose one of the free times.', taken: 'That time was just taken. Choose another.' } satisfies Record<BookingError, string>,
  messages: {
    booked: 'Booking requested.', confirmed: 'Booking confirmed.', cancelled: 'Booking cancelled.', reset: 'Demo data restored.', resetButton: 'Reset demo',
    error: 'That change was not saved: ', loading: 'Loading calendar…', loadError: 'The calendar could not be loaded.', retry: 'Try again',
  },
}
export type Messages = typeof en

const es: Messages = {
  locale: 'es-CL',
  frame: { project: '04 / Slot', back: 'Portafolio', demo: 'Datos de demo', language: 'Idioma' },
  title: 'Slot',
  tagline: 'Reserva de horas para una consulta pequeña. Reserva una hora y luego confírmala o cancélala desde la vista del día.',
  mode: { supabase: 'Base de datos en vivo (Supabase)', local: 'Demo local: guardada en este navegador' },
  hours: 'Lunes a viernes, 9:00–13:00 y 14:00–18:00 · hora de Santiago (America/Santiago)',
  fictional: 'Los clientes de los datos de demo son inventados.',
  views: { book: 'Reservar', day: 'Vista del día' },
  services: { 'First visit': 'Primera consulta', 'Follow-up': 'Control', 'Extended session': 'Sesión extendida' },
  minutes: (n: number) => `${n} min`,
  book: {
    service: 'Servicio', day: 'Día', time: 'Hora', details: 'Tus datos',
    freeCount: (n: number) => (n === 0 ? 'Completo' : `${n} libres`),
    noSlots: 'No quedan horas libres este día. Elige otro día.',
    morning: 'Mañana', afternoon: 'Tarde',
    name: 'Nombre completo', email: 'Correo', note: 'Nota para la consulta', optional: 'opcional',
    submit: 'Solicitar reserva', summary: (service: string, day: string, time: string) => `${service} · ${day} a las ${time}`,
    pickTime: 'Elige una hora para continuar.',
    doneTitle: 'Reserva solicitada', doneText: 'Queda pendiente hasta que la consulta la confirme en la vista del día.', another: 'Reservar otra', seeDay: 'Abrir vista del día',
  },
  day: {
    total: (n: number) => `${n} ${n === 1 ? 'reserva' : 'reservas'}`, pending: 'Pendientes', confirmed: 'Confirmadas', cancelled: 'Canceladas',
    empty: 'No hay reservas este día.', confirm: 'Confirmar', cancel: 'Cancelar', confirmCancel: '¿Cancelar esta reserva?', keep: 'Mantener', yesCancel: 'Sí, cancelar',
    frees: 'Al cancelar, la hora queda libre para nuevas reservas.',
  },
  status: { pending: 'Pendiente', confirmed: 'Confirmada', cancelled: 'Cancelada' },
  errors: { required: 'Este campo es obligatorio.', email: 'Ingresa un correo válido.', slot: 'Elige una de las horas libres.', taken: 'Esa hora se acaba de ocupar. Elige otra.' },
  messages: {
    booked: 'Reserva solicitada.', confirmed: 'Reserva confirmada.', cancelled: 'Reserva cancelada.', reset: 'Datos de demo restaurados.', resetButton: 'Restaurar demo',
    error: 'El cambio no se guardó: ', loading: 'Cargando calendario…', loadError: 'No se pudo cargar el calendario.', retry: 'Reintentar',
  },
}

export type Lang = 'en' | 'es'
export const messages: Record<Lang, Messages> = { en, es }
export function initialLang(): Lang {
  try {
    const stored = localStorage.getItem('slot.lang')
    if (stored === 'en' || stored === 'es') return stored
  } catch {
    // Storage unavailable.
  }
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en'
}
export const I18nContext = createContext<{ lang: Lang; m: Messages; setLang: (lang: Lang) => void }>({ lang: 'en', m: en, setLang: () => {} })
export const useI18n = () => useContext(I18nContext)

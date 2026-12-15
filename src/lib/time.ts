/** Clinic calendar helpers. All clinic times are wall-clock times in America/Santiago. */
export const ZONE = 'America/Santiago'
/** Opening windows in minutes after midnight: 09:00-13:00 and 14:00-18:00. */
export const WINDOWS: ReadonlyArray<readonly [number, number]> = [
  [540, 780],
  [840, 1080],
]
export const STEP = 15

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

/** Wall-clock parts of an instant in Santiago. */
export function zoned(instant: Date) {
  const p = Object.fromEntries(partsFormat.formatToParts(instant).map((x) => [x.type, x.value]))
  const date = `${p.year}-${p.month}-${p.day}`
  return { date, minutes: Number(p.hour) * 60 + Number(p.minute), seconds: Number(p.second) }
}

/** The instant at which Santiago's clock shows `date` at `minutes` after midnight. */
export function atClinic(date: string, minutes: number): Date {
  const [y, m, d] = date.split('-').map(Number)
  const wall = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60)
  let guess = wall
  // Two passes settle the zone offset, including across daylight-saving changes.
  for (let i = 0; i < 2; i++) {
    const seen = zoned(new Date(guess))
    const [sy, sm, sd] = seen.date.split('-').map(Number)
    const seenWall = Date.UTC(sy, sm - 1, sd, Math.floor(seen.minutes / 60), seen.minutes % 60)
    guess += wall - seenWall
  }
  return new Date(guess)
}

/** ISO weekday (1 = Monday ... 7 = Sunday) of a yyyy-mm-dd calendar date. */
export function isoDow(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) + 1
}

export function addDays(date: string, days: number) {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
}

export const isWorkingDay = (date: string) => isoDow(date) <= 5

/** The next `count` working days, starting today (Santiago). */
export function workingDays(count: number, now = new Date()) {
  const days: string[] = []
  for (let date = zoned(now).date; days.length < count; date = addDays(date, 1)) if (isWorkingDay(date)) days.push(date)
  return days
}

/** True when [start, start + length) sits inside one opening window. */
export function insideHours(start: number, length: number) {
  return start % STEP === 0 && WINDOWS.some(([open, close]) => start >= open && start + length <= close)
}

export const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`

/** Calendar date (yyyy-mm-dd) shown as words, in the user's language. */
export function dayLabel(date: string, locale: string, options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) {
  const [y, m, d] = date.split('-').map(Number)
  return new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d, 12)))
}

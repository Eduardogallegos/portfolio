// Helpers de fechas para el calendario compartido.

// El backend guarda en UTC pero regresa las fechas sin zona ("2026-12-20T01:00:00").
// Sin la "Z", el navegador las leería como hora local y un date a las 19:00 en
// México caería al día siguiente.
export const parseServerDate = (value) => {
  if (value instanceof Date) return new Date(value)
  if (typeof value === 'string' && !/(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    return new Date(value + 'Z')
  }
  return new Date(value)
}

export const startOfDay = (d) => {
  const x = parseServerDate(d)
  x.setHours(0, 0, 0, 0)
  return x
}

export const sameDay = (a, b) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate()

// Todos los días (a medianoche) que ocupa un booking: de fecha a fecha_fin.
export const bookingDays = (booking) => {
  const start = startOfDay(booking.fecha)
  const end = booking.fecha_fin ? startOfDay(booking.fecha_fin) : start
  const days = []
  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    days.push(new Date(d))
  }
  return days
}

export const isMultiDay = (booking) =>
  !!booking.fecha_fin && !sameDay(parseServerDate(booking.fecha), parseServerDate(booking.fecha_fin))

const fmt = (d, opts) => parseServerDate(d).toLocaleDateString('es', opts)

// "sábado, 12 de diciembre de 2026" o "12 dic – 14 dic 2026"
export const formatBookingDates = (booking) => {
  if (!isMultiDay(booking)) {
    return fmt(booking.fecha, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  }
  const opts = { day: 'numeric', month: 'short' }
  return `${fmt(booking.fecha, opts)} – ${fmt(booking.fecha_fin, { ...opts, year: 'numeric' })}`
}

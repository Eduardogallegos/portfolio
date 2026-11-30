import { useState } from 'react'
import './PlanesCalendar.css'
import { bookingDays, sameDay } from '../utils/dates'

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

export const PlanesCalendar = ({ bookings = [] }) => {
  const [currentDate, setCurrentDate] = useState(new Date())
  const today = new Date()

  const year = currentDate.getFullYear()
  const month = currentDate.getMonth()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const firstDay = new Date(year, month, 1).getDay()

  // Agrupa los bookings del mes por día (los de varios días aparecen en cada día)
  const bookingsByDay = {}
  bookings.forEach((b) => {
    const days = bookingDays(b)
    days.forEach((f, i) => {
      if (f.getFullYear() === year && f.getMonth() === month) {
        ;(bookingsByDay[f.getDate()] ??= []).push({
          ...b,
          _first: i === 0,
          _span: days.length > 1,
        })
      }
    })
  })
  Object.values(bookingsByDay).forEach((list) =>
    list.sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio))
  )

  const cells = [
    ...Array(firstDay).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ]

  const monthName = currentDate.toLocaleString('es', { month: 'long', year: 'numeric' })

  return (
    <div className="planes-cal">
      <div className="planes-cal-header">
        <button
          className="planes-cal-nav"
          onClick={() => setCurrentDate(new Date(year, month - 1))}
          aria-label="Mes anterior"
        >
          ←
        </button>
        <h3>{monthName}</h3>
        <button
          className="planes-cal-nav"
          onClick={() => setCurrentDate(new Date(year, month + 1))}
          aria-label="Mes siguiente"
        >
          →
        </button>
      </div>

      <div className="planes-cal-weekdays">
        {WEEKDAYS.map((d) => (
          <div key={d} className="planes-cal-weekday">{d}</div>
        ))}
      </div>

      <div className="planes-cal-grid">
        {cells.map((day, idx) => {
          if (!day) return <div key={idx} className="planes-cal-cell empty" />
          const cellDate = new Date(year, month, day)
          const dayBookings = bookingsByDay[day] ?? []
          const classes = [
            'planes-cal-cell',
            sameDay(cellDate, today) ? 'today' : '',
            dayBookings.length ? 'has-dates' : '',
          ].join(' ')
          return (
            <div key={idx} className={classes}>
              <span className="planes-cal-daynum">{day}</span>
              {dayBookings.map((b) => (
                <div
                  key={b.id}
                  className={`planes-cal-event ${b._span ? 'multi-day' : ''}`}
                  title={`${b.plan.nombre} · ${b.hora_inicio}`}
                >
                  {b._first ? (
                    <span className="planes-cal-event-time">{b.hora_inicio}</span>
                  ) : (
                    <span className="planes-cal-event-time">↳</span>
                  )}
                  <span className="planes-cal-event-name">{b.plan.nombre}</span>
                </div>
              ))}
            </div>
          )
        })}
      </div>

      {bookings.length === 0 && (
        <p className="planes-cal-empty">Aún no hay nada agendado 🌱</p>
      )}
    </div>
  )
}

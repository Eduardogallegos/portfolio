import { useState } from 'react'
import './Calendar.css'

// selectedDate: día elegido. rangeStart/rangeEnd: rango a resaltar (varios días).
// minDate: no se pueden elegir días antes (por defecto hoy).
export const Calendar = ({ onDateSelect, selectedDate, bookedDates = [], rangeStart = null, rangeEnd = null, minDate = null }) => {
  const [currentDate, setCurrentDate] = useState(() => new Date(selectedDate || minDate || Date.now()))

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const minDay = minDate ? new Date(minDate) : today
  minDay.setHours(0, 0, 0, 0)

  const getDaysInMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  }

  const getFirstDayOfMonth = (date) => {
    return new Date(date.getFullYear(), date.getMonth(), 1).getDay()
  }

  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1))
  }

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1))
  }

  const isPastDay = (day) => {
    if (!day) return false
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
    return date < minDay
  }

  const handleDateClick = (day) => {
    if (isPastDay(day)) return
    const selected = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
    onDateSelect(selected)
  }

  const daysInMonth = getDaysInMonth(currentDate)
  const firstDay = getFirstDayOfMonth(currentDate)
  const days = []

  for (let i = 0; i < firstDay; i++) {
    days.push(null)
  }
  for (let i = 1; i <= daysInMonth; i++) {
    days.push(i)
  }

  const monthName = currentDate.toLocaleString('es', { month: 'long', year: 'numeric' })

  const isDateSelected = (day) => {
    if (!selectedDate || !day) return false
    const selected = new Date(selectedDate)
    selected.setHours(0, 0, 0, 0)
    const cell = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
    return cell.getTime() === selected.getTime()
  }

  const isBooked = (day) => {
    if (!day || bookedDates.length === 0) return false
    return bookedDates.some((d) => {
      const booked = new Date(d)
      return (
        booked.getDate() === day &&
        booked.getMonth() === currentDate.getMonth() &&
        booked.getFullYear() === currentDate.getFullYear()
      )
    })
  }

  const isInRange = (day) => {
    if (!day || !rangeStart || !rangeEnd) return false
    const cell = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
    const start = new Date(rangeStart); start.setHours(0, 0, 0, 0)
    const end = new Date(rangeEnd); end.setHours(0, 0, 0, 0)
    return cell >= start && cell <= end
  }

  const isToday = (day) => {
    if (!day) return false
    const cell = new Date(currentDate.getFullYear(), currentDate.getMonth(), day)
    return cell.getTime() === today.getTime()
  }

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button onClick={handlePrevMonth} className="nav-btn">←</button>
        <h3>{monthName}</h3>
        <button onClick={handleNextMonth} className="nav-btn">→</button>
      </div>

      <div className="calendar-weekdays">
        <div className="weekday">Dom</div>
        <div className="weekday">Lun</div>
        <div className="weekday">Mar</div>
        <div className="weekday">Mié</div>
        <div className="weekday">Jue</div>
        <div className="weekday">Vie</div>
        <div className="weekday">Sáb</div>
      </div>

      <div className="calendar-days">
        {days.map((day, index) => (
          <div
            key={index}
            className={`calendar-day ${
              day ? 'active' : 'empty'
            } ${isDateSelected(day) ? 'selected' : ''} ${
              isPastDay(day) ? 'disabled' : ''
            } ${isBooked(day) ? 'booked' : ''} ${isToday(day) ? 'today' : ''} ${
              isInRange(day) ? 'in-range' : ''
            }`}
            onClick={() => day && handleDateClick(day)}
            title={isBooked(day) ? '📅 Ya hay algo agendado' : ''}
          >
            {day}
            {isBooked(day) && <span className="booked-dot">•</span>}
          </div>
        ))}
      </div>

      <div className="calendar-legend">
        <span className="legend-item"><span className="dot booked-dot">•</span> Agendado</span>
        <span className="legend-item"><span className="dot today-dot">◉</span> Hoy</span>
      </div>
    </div>
  )
}

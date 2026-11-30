import { useState } from "react";
import { usePlans } from "../hooks/usePlans";
import { bookingsAPI } from "../utils/api";
import { useBookings } from "../hooks/useBookings";
import { useAuth } from "../hooks/useAuth";
import { Calendar } from "./Calendar";
import { PlanesCalendar } from "./PlanesCalendar";
import { bookingDays, formatBookingDates } from "../utils/dates";
import "./DateBooking.css";

const EMPTY_PLAN = { nombre: "", descripcion: "", link: "", duracion: "", unidad: "horas" };

// "90" -> "1 h 30 min", "120" -> "2 h", "45" -> "45 min"
const formatDuration = (min) => {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return [h && `${h} h`, m && `${m} min`].filter(Boolean).join(" ");
};

export const DateBooking = () => {
  const { user } = useAuth();
  const {
    planes,
    loading: planesLoading,
    error: planError,
    createPlan,
    deletePlan,
  } = usePlans();
  const [showPlanForm, setShowPlanForm] = useState(false);
  const [newPlan, setNewPlan] = useState(EMPTY_PLAN);
  const [savingPlan, setSavingPlan] = useState(false);
  const {
    bookings,
    createBooking,
    deleteBooking,
    fetchBookings,
    loading: bookingLoading,
    error,
  } = useBookings();
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState("19:00");
  const [multiDay, setMultiDay] = useState(false);
  const [endDate, setEndDate] = useState(null);
  const [success, setSuccess] = useState(false);

  // Todos los días ocupados (incluye cada día de los eventos de varios días)
  const bookedDays = bookings.flatMap(bookingDays);

  const handleStartDate = (date) => {
    setSelectedDate(date);
    // Si el fin quedó antes del nuevo inicio, se borra
    if (endDate && endDate < date) setEndDate(null);
  };

  const handleBooking = async () => {
    if (!selectedPlan || !selectedDate) {
      alert("Por favor selecciona un plan y una fecha");
      return;
    }
    if (multiDay && !endDate) {
      alert("Elige la fecha de fin");
      return;
    }

    try {
      const dateTime = new Date(selectedDate);
      const [hours, minutes] = selectedTime.split(":");
      dateTime.setHours(parseInt(hours), parseInt(minutes));

      // El fin guarda la misma hora que el inicio, en el último día
      let endDateTime = null;
      if (multiDay && endDate) {
        endDateTime = new Date(endDate);
        endDateTime.setHours(parseInt(hours), parseInt(minutes));
      }

      await createBooking(
        selectedPlan.id,
        dateTime.toISOString(),
        selectedTime,
        endDateTime ? endDateTime.toISOString() : null,
      );
      setSuccess(true);
      setSelectedPlan(null);
      setSelectedDate(null);
      setSelectedTime("19:00");
      setMultiDay(false);
      setEndDate(null);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err) {
      // Error manejado por el hook
    }
  };

  const handleCreatePlan = async (e) => {
    e.preventDefault();
    setSavingPlan(true);
    try {
      const plan = await createPlan(
        newPlan.nombre.trim(),
        newPlan.descripcion.trim(),
        newPlan.link.trim(),
        newPlan.duracion
          ? Math.round(Number(newPlan.duracion) * (newPlan.unidad === "horas" ? 60 : 1))
          : null,
      );
      setNewPlan(EMPTY_PLAN);
      setShowPlanForm(false);
      setSelectedPlan(plan);
    } catch (err) {
      // Error manejado por el hook
    } finally {
      setSavingPlan(false);
    }
  };

  const handleDeletePlan = async (plan) => {
    // Borrar el plan también borra lo que esté agendado con él
    const agendados = bookings.filter((b) => b.plan_id === plan.id).length;
    const aviso = agendados
      ? `\n\nTambién se borrará${agendados > 1 ? `n los ${agendados} eventos agendados` : " el evento agendado"} con este plan.`
      : "";
    if (!window.confirm(`¿Borrar el plan "${plan.nombre}"?${aviso}`)) return;
    try {
      await deletePlan(plan.id);
      if (selectedPlan?.id === plan.id) {
        setSelectedPlan(null);
        setSelectedDate(null);
        setEndDate(null);
      }
      if (agendados) await fetchBookings();
    } catch (err) {
      // Error manejado por el hook
    }
  };

  const downloadICalendar = async () => {
    try {
      const response = await bookingsAPI.exportIcal();
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const a = document.createElement("a");
      a.href = url;
      a.download = "dates.ics";
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (err) {
      console.error("Error downloading iCalendar:", err);
      alert("Error al descargar el calendario");
    }
  };

  const openGoogleCalendar = async () => {
    try {
      const response = await bookingsAPI.exportGoogleCalendar();
      const data = response.data;
      if (data.events.length === 0) {
        alert("No hay nada agendado para agregar");
        return;
      }
      window.open(data.events[0].google_url, "_blank");
    } catch (err) {
      console.error("Error opening Google Calendar:", err);
      alert("Error al abrir Google Calendar");
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm("¿Seguro que quieres cancelarlo? 💔")) return;
    try {
      await deleteBooking(bookingId);
    } catch (err) {
      // Error manejado por el hook
    }
  };

  return (
    <div className="date-booking-container">
      <PlanesCalendar bookings={bookings} />

      <div className="date-booking-card">
        <h1>📅 Nuestro calendario</h1>

        {success && (
          <div className="alert alert-success">
            ✓ ¡Agendado!
          </div>
        )}

        {error && <div className="alert alert-error">{error}</div>}

        {/* Rol de usuario */}
        <div className="user-role">
          <p>
            Conectado como:{" "}
            <strong>{user?.role === "mariana" ? "💑 Mariana" : "👨 Lalo"}</strong>
          </p>
        </div>

        {/* Seleccionar Plan */}
        <div className="section">
          <div className="section-header">
            <h2>1. Elige un Plan</h2>
            {!showPlanForm && (
              <button
                className="btn-secondary"
                onClick={() => setShowPlanForm(true)}
              >
                ＋ Crear plan
              </button>
            )}
          </div>

          {showPlanForm && (
            <form className="plan-form" onSubmit={handleCreatePlan}>
              <h3>✨ Nuevo plan</h3>
              {planError && <div className="alert alert-error">{planError}</div>}
              <label>
                Nombre
                <input
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Ej. Picnic en el parque"
                  value={newPlan.nombre}
                  onChange={(e) => setNewPlan({ ...newPlan, nombre: e.target.value })}
                />
              </label>
              <label>
                Descripción
                <textarea
                  required
                  rows={3}
                  placeholder="¿Qué vamos a hacer?"
                  value={newPlan.descripcion}
                  onChange={(e) => setNewPlan({ ...newPlan, descripcion: e.target.value })}
                />
              </label>
              <label>
                Duración (opcional)
                <div className="duration-input">
                  <input
                    type="number"
                    min={newPlan.unidad === "horas" ? 0.5 : 5}
                    step={newPlan.unidad === "horas" ? 0.5 : 5}
                    placeholder={newPlan.unidad === "horas" ? "Ej. 2" : "Ej. 90"}
                    value={newPlan.duracion}
                    onChange={(e) => setNewPlan({ ...newPlan, duracion: e.target.value })}
                  />
                  <select
                    value={newPlan.unidad}
                    onChange={(e) => setNewPlan({ ...newPlan, unidad: e.target.value })}
                  >
                    <option value="horas">horas</option>
                    <option value="minutos">minutos</option>
                  </select>
                </div>
              </label>
              <label>
                Link de referencia (opcional)
                <input
                  type="url"
                  placeholder="https://www.tiktok.com/..."
                  value={newPlan.link}
                  onChange={(e) => setNewPlan({ ...newPlan, link: e.target.value })}
                />
              </label>
              <div className="plan-form-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => {
                    setShowPlanForm(false);
                    setNewPlan(EMPTY_PLAN);
                  }}
                >
                  Cancelar
                </button>
                <button type="submit" className="btn-primary" disabled={savingPlan}>
                  {savingPlan ? "Guardando..." : "Guardar plan"}
                </button>
              </div>
            </form>
          )}

          {planError && !showPlanForm && (
            <div className="alert alert-error">{planError}</div>
          )}

          {planesLoading && planes.length === 0 ? (
            <div className="loading"></div>
          ) : planes.length === 0 ? (
            <p className="empty">
              No hay planes todavía. ¡Crea el primero!
            </p>
          ) : (
            <div className="plans-grid">
              {planes.map((plan) => (
                <div
                  key={plan.id}
                  className={`plan-card ${selectedPlan?.id === plan.id ? "selected" : ""}`}
                  onClick={() => setSelectedPlan(plan)}
                >
                  <button
                    type="button"
                    className="plan-delete"
                    title="Borrar plan"
                    aria-label={`Borrar plan ${plan.nombre}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePlan(plan);
                    }}
                  >
                    🗑️
                  </button>
                  <h3>{plan.nombre}</h3>
                  <p>{plan.descripcion}</p>
                  {plan.duracion_minutos && (
                    <p className="duration">⏱️ {formatDuration(plan.duracion_minutos)}</p>
                  )}
                  {plan.link && (
                    <a href={plan.link} target="_blank" rel="noopener noreferrer" className="plan-link">
                      🎬 Ver referencia
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Seleccionar Fecha */}
        {selectedPlan && (
          <div className="section">
            <h2>2. Elige {multiDay ? "las fechas" : "una fecha"}</h2>
            <label className="multi-day-toggle">
              <input
                type="checkbox"
                checked={multiDay}
                onChange={(e) => {
                  setMultiDay(e.target.checked);
                  if (!e.target.checked) setEndDate(null);
                }}
              />
              Dura varios días (viaje, escapada…)
            </label>

            <div className={multiDay ? "date-range-pickers" : ""}>
              <div>
                {multiDay && <h3 className="date-picker-label">Inicio</h3>}
                <Calendar
                  onDateSelect={handleStartDate}
                  selectedDate={selectedDate}
                  bookedDates={bookedDays}
                  rangeStart={selectedDate}
                  rangeEnd={endDate}
                />
              </div>
              {multiDay && (
                <div>
                  <h3 className="date-picker-label">Fin</h3>
                  {selectedDate ? (
                    <Calendar
                      key={selectedDate.getTime()}
                      onDateSelect={setEndDate}
                      selectedDate={endDate}
                      bookedDates={bookedDays}
                      rangeStart={selectedDate}
                      rangeEnd={endDate}
                      minDate={selectedDate}
                    />
                  ) : (
                    <p className="empty">Primero elige el día de inicio</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Seleccionar Hora */}
        {selectedPlan && selectedDate && (
          <div className="section">
            <h2>3. Hora de inicio</h2>
            <div className="hour-minute-selector">
              <div className="time-group">
                <label>Hora</label>
                <select
                  value={selectedTime.split(":")[0]}
                  onChange={(e) => {
                    const minutes = selectedTime.split(":")[1];
                    setSelectedTime(`${e.target.value}:${minutes}`);
                  }}
                  className="time-select"
                >
                  {Array.from({ length: 24 }, (_, i) => i).map((hour) => (
                    <option key={hour} value={hour.toString().padStart(2, "0")}>
                      {hour.toString().padStart(2, "0")}:00
                    </option>
                  ))}
                </select>
              </div>

              <span className="separator">:</span>

              <div className="time-group">
                <label>Minutos</label>
                <select
                  value={selectedTime.split(":")[1]}
                  onChange={(e) => {
                    const hours = selectedTime.split(":")[0];
                    setSelectedTime(`${hours}:${e.target.value}`);
                  }}
                  className="time-select"
                >
                  <option value="00">00</option>
                  <option value="15">15</option>
                  <option value="30">30</option>
                  <option value="45">45</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* Botón de Agendar */}
        {selectedPlan && selectedDate && (!multiDay || endDate) && (
          <button
            className="btn-primary btn-large"
            onClick={handleBooking}
            disabled={bookingLoading}
          >
            {bookingLoading ? (
              <span className="loading"></span>
            ) : (
              "📅 Agendar"
            )}
          </button>
        )}

        {/* Lista de Bookings */}
        {bookings.length > 0 && (
          <div className="section">
            <h2>🗓️ Próximos</h2>

            {/* Botones de exportar */}
            <div className="export-buttons">
              <button
                className="btn-secondary"
                onClick={() => downloadICalendar()}
              >
                📥 Descargar como .ics
              </button>
              <button
                className="btn-secondary"
                onClick={() => openGoogleCalendar()}
              >
                📅 Abrir en Google Calendar
              </button>
            </div>

            <div className="bookings-list">
              {bookings.map((booking) => (
                <div key={booking.id} className="booking-item">
                  <h4>{booking.plan.nombre}</h4>
                  {booking.plan.link && (
                    <a href={booking.plan.link} target="_blank" rel="noopener noreferrer" className="plan-link">
                      🎬 Ver referencia
                    </a>
                  )}
                  <p>📅 {formatBookingDates(booking)}</p>
                  <p>⏰ {booking.hora_inicio}</p>
                  <p className="description">{booking.plan.descripcion}</p>
                  <button
                    className="btn-cancel"
                    onClick={() => handleCancelBooking(booking.id)}
                  >
                    ✕ Cancelar
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from datetime import datetime, timedelta, timezone
import io
from icalendar import Calendar, Event
from app.database import get_db
from app.models import User, Booking, Plan
from app.schemas import BookingCreate, BookingResponse
from app.middleware.auth import get_current_user
from app.notifications import notify_new_booking, recipients
from typing import List

router = APIRouter(prefix="/bookings", tags=["bookings"])

DEFAULT_DURATION = timedelta(minutes=60)


def _booking_end(booking: Booking) -> datetime:
    """Fin del evento: fecha_fin si dura varios días; si no, inicio + duración del plan."""
    if booking.fecha_fin is not None:
        return booking.fecha_fin
    if booking.plan.duracion_minutos:
        return booking.fecha + timedelta(minutes=booking.plan.duracion_minutos)
    return booking.fecha + DEFAULT_DURATION

@router.get("", response_model=List[BookingResponse])
async def list_bookings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Obtener todos los bookings (ambos pueden ver)"""
    bookings = db.query(Booking).all()
    return bookings

@router.post("", response_model=BookingResponse)
async def create_booking(
    booking_data: BookingCreate,
    background: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Agendar en el calendario (ambos pueden). fecha_fin opcional para varios días"""
    
    plan = db.query(Plan).filter(Plan.id == booking_data.plan_id).first()
    if not plan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Plan no encontrado"
        )
    
    # El frontend manda ISO con zona (UTC); comparamos siempre con datetimes aware
    fecha_aware = booking_data.fecha
    if fecha_aware.tzinfo is None:
        fecha_aware = fecha_aware.replace(tzinfo=timezone.utc)
    if fecha_aware <= datetime.now(timezone.utc):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="La fecha debe ser en el futuro"
        )
    
    fecha_fin = booking_data.fecha_fin
    if fecha_fin is not None:
        fin_aware = fecha_fin if fecha_fin.tzinfo else fecha_fin.replace(tzinfo=timezone.utc)
        if fin_aware < fecha_aware:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="La fecha de fin no puede ser antes de la de inicio"
            )

    try:
        datetime.strptime(booking_data.hora_inicio, "%H:%M")
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato de hora inválido. Use HH:MM"
        )
    
    new_booking = Booking(
        plan_id=booking_data.plan_id,
        fecha=booking_data.fecha,
        fecha_fin=fecha_fin,
        hora_inicio=booking_data.hora_inicio,
        creado_por=current_user.id
    )

    if booking_data.ocultar_plan:
        plan.oculto = True

    db.add(new_booking)
    db.commit()
    db.refresh(new_booking)

    # Avisa por correo a la otra persona (igual que el álbum)
    for other in recipients(db, current_user):
        background.add_task(
            notify_new_booking,
            other.email, current_user.role, plan.nombre, plan.descripcion,
            new_booking.fecha, new_booking.fecha_fin, new_booking.hora_inicio,
        )

    return new_booking

@router.get("/{booking_id}", response_model=BookingResponse)
async def get_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Obtener detalles de un booking específico"""
    
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking no encontrado"
        )
    
    return booking

@router.get("/export/ical")
async def export_ical(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Exportar bookings como archivo iCalendar (.ics)"""
    
    bookings = db.query(Booking).all()
    
    # Crear calendario
    cal = Calendar()
    cal.add('prodid', '-//Date Booking//Lalo//EN')
    cal.add('version', '2.0')
    cal.add('calscale', 'GREGORIAN')
    cal.add('method', 'PUBLISH')
    cal.add('x-wr-calname', '💕 Dates - Lalo & Mariana')
    cal.add('x-wr-timezone', 'UTC')
    
    # Agregar eventos
    for booking in bookings:
        event = Event()
        event.add('summary', f"💕 {booking.plan.nombre}")
        event.add('description', booking.plan.descripcion)
        event.add('dtstart', booking.fecha)
        event.add('dtend', _booking_end(booking))
        event.add('location', 'Our Special Date')
        event.add('uid', f"{booking.id}@datebooking.local")
        event.add('dtstamp', datetime.utcnow())
        
        cal.add_component(event)
    
    # Generar archivo
    ics_content = cal.to_ical()
    
    return StreamingResponse(
        io.BytesIO(ics_content),
        media_type="text/calendar",
        headers={"Content-Disposition": "attachment; filename=dates.ics"}
    )

@router.get("/export/google-calendar")
async def google_calendar_link(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Generar enlaces para abrir eventos en Google Calendar"""
    
    bookings = db.query(Booking).all()
    
    events = []
    for booking in bookings:
        start_time = booking.fecha.isoformat()
        end_time = _booking_end(booking).isoformat()
        
        google_url = (
            f"https://calendar.google.com/calendar/render?"
            f"action=TEMPLATE"
            f"&text={booking.plan.nombre}"
            f"&dates={start_time.replace('-', '').replace(':', '')}/"
            f"{end_time.replace('-', '').replace(':', '')}"
            f"&details={booking.plan.descripcion}"
            f"&location=Our+Special+Date"
        )
        
        events.append({
            "id": booking.id,
            "plan": booking.plan.nombre,
            "fecha": booking.fecha.isoformat(),
            "hora": booking.hora_inicio,
            "google_url": google_url
        })
    
    return {"events": events}

@router.delete("/{booking_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_booking(
    booking_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Cancelar un date (ambos pueden)"""
    
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Booking no encontrado"
        )
    
    db.delete(booking)
    db.commit()

"""Notificaciones por correo (vía Resend, API HTTP — Railway bloquea SMTP)."""
import html
from datetime import datetime, timedelta, timezone
from typing import List, Optional

import requests as http_requests

from app.config import settings

RESEND_URL = "https://api.resend.com/emails"


def _frontend_base() -> str:
    return settings.FRONTEND_URL.split(",")[0].strip().rstrip("/")


def _album_link() -> str:
    return f"{_frontend_base()}/pareja/album"


def recipients(db, author) -> List:
    """La otra persona: todos los usuarios menos el autor (y sin cuentas de prueba)."""
    from app.models import User  # import local para evitar ciclos

    return (
        db.query(User)
        .filter(User.id != author.id, ~User.email.ilike("%@example.com"))
        .all()
    )


def send_email(to: str, subject: str, html_body: str) -> None:
    if not settings.RESEND_API_KEY or not settings.NOTIFY_FROM_EMAIL:
        print("Notificaciones desactivadas: falta RESEND_API_KEY o NOTIFY_FROM_EMAIL")
        return
    try:
        resp = http_requests.post(
            RESEND_URL,
            json={
                "from": settings.NOTIFY_FROM_EMAIL,
                "to": [to],
                "subject": subject,
                "html": html_body,
            },
            headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
            timeout=10,
        )
        resp.raise_for_status()
    except Exception as e:
        # Nunca rompemos la creación de la entrada por un correo fallido.
        print(f"Error enviando correo a {to}: {e}")


def notify_new_album_entry(
    to_email: str,
    author_role: str,
    entry_type: str,
    title: str,
    content: Optional[str],
) -> None:
    author = html.escape(author_role.capitalize())
    kind = "una foto" if entry_type == "foto" else "un mensaje"
    subject = f"{author_role.capitalize()} agregó {kind} al álbum 💌"

    preview = ""
    if content:
        snippet = content if len(content) <= 200 else content[:200].rstrip() + "…"
        preview = f'<p style="color:#555;font-style:italic">“{html.escape(snippet)}”</p>'

    body = f"""
    <div style="font-family:Georgia,serif;max-width:480px;margin:auto;padding:24px">
      <p>{author} agregó {kind} nuevo al álbum:</p>
      <h2 style="margin:8px 0">{html.escape(title)}</h2>
      {preview}
      <p style="margin-top:24px">
        <a href="{_album_link()}"
           style="background:#c0392b;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">
          Ver el álbum
        </a>
      </p>
    </div>
    """
    send_email(to_email, subject, body)


# Las fechas se guardan en UTC; en el correo se muestran en hora de CDMX
# (UTC-6 fijo: México quitó el horario de verano en 2022).
LOCAL_TZ = timezone(timedelta(hours=-6))
MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
         "agosto", "septiembre", "octubre", "noviembre", "diciembre"]
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]


def _local_day(dt: datetime) -> datetime:
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(LOCAL_TZ)


def format_booking_dates(fecha: datetime, fecha_fin: Optional[datetime]) -> str:
    """'sábado 12 de diciembre' o 'del 12 al 14 de diciembre' (varios días)."""
    start = _local_day(fecha)
    if fecha_fin is not None:
        end = _local_day(fecha_fin)
        if end.date() != start.date():
            if (start.year, start.month) == (end.year, end.month):
                return f"del {start.day} al {end.day} de {MESES[end.month - 1]}"
            return (f"del {start.day} de {MESES[start.month - 1]} "
                    f"al {end.day} de {MESES[end.month - 1]}")
    return f"{DIAS[start.weekday()]} {start.day} de {MESES[start.month - 1]}"


def notify_new_booking(
    to_email: str,
    author_role: str,
    plan_name: str,
    description: str,
    fecha: datetime,
    fecha_fin: Optional[datetime],
    hora_inicio: str,
) -> None:
    author = author_role.capitalize()
    when = format_booking_dates(fecha, fecha_fin)
    subject = f"{author} agendó: {plan_name} 📅"

    body = f"""
    <div style="font-family:Georgia,serif;max-width:480px;margin:auto;padding:24px">
      <p>{html.escape(author)} agendó algo en nuestro calendario:</p>
      <h2 style="margin:8px 0">{html.escape(plan_name)}</h2>
      <p style="margin:4px 0">📅 {html.escape(when)}</p>
      <p style="margin:4px 0">⏰ {html.escape(hora_inicio)}</p>
      <p style="color:#555;font-style:italic">{html.escape(description)}</p>
      <p style="margin-top:24px">
        <a href="{_frontend_base()}/pareja"
           style="background:#667eea;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">
          Ver el calendario
        </a>
      </p>
    </div>
    """
    send_email(to_email, subject, body)

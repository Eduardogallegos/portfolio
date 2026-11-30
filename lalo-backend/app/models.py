from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.database import Base

class User(Base):
    __tablename__ = "users"
    
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    role = Column(String, nullable=False)  # "lalo" o "mariana"
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relaciones
    bookings = relationship("Booking", back_populates="creator")
    album_entries = relationship("AlbumEntry", back_populates="created_by")


class Plan(Base):
    __tablename__ = "planes"
    
    id = Column(Integer, primary_key=True, index=True)
    nombre = Column(String, nullable=False)
    descripcion = Column(String, nullable=False)
    duracion_minutos = Column(Integer, nullable=True)  # opcional: estimado del plan
    link = Column(String, nullable=True)  # URL de referencia (TikTok, IG Reels, etc.)
    oculto = Column(Boolean, nullable=False, default=False, server_default="false")  # ya agendado / fuera de opciones
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
    
    # Relaciones
    bookings = relationship("Booking", back_populates="plan", cascade="all, delete-orphan")


class Booking(Base):
    __tablename__ = "bookings"
    
    id = Column(Integer, primary_key=True, index=True)
    plan_id = Column(Integer, ForeignKey("planes.id"), nullable=False)
    fecha = Column(DateTime, nullable=False)
    fecha_fin = Column(DateTime, nullable=True)  # último día si dura varios días (misma hora que fecha)
    hora_inicio = Column(String, nullable=False)  # Formato "HH:MM"
    creado_por = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    
    # Relaciones
    plan = relationship("Plan", back_populates="bookings")
    creator = relationship("User", back_populates="bookings")


VALID_CATEGORIES = {"sola", "triste", "nos-extranas", "riete", "empujon", "sorpresa"}

class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False, index=True)
    content = Column(String, nullable=False)
    image_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)


VALID_ALBUM_TYPES = {"mensaje", "foto"}

class AlbumEntry(Base):
    __tablename__ = "album_entries"

    id = Column(Integer, primary_key=True, index=True)
    type = Column(String, nullable=False)          # "mensaje" | "foto"
    title = Column(String, nullable=False)
    content = Column(Text, nullable=True)           # texto del mensaje
    image_path = Column(String, nullable=True)      # path en Supabase Storage  e.g. "album/uuid.jpg"
    image_url = Column(String, nullable=True)       # URL directa para entries legacy
    date_label = Column(String, nullable=True)      # e.g. "Agosto 2026", "2 meses"
    created_by_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    created_by = relationship("User", back_populates="album_entries")

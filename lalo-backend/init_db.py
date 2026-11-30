#!/usr/bin/env python
"""Script para crear las tablas en la base de datos"""

from app.models import User, Plan, Booking, Message, AlbumEntry
from app.database import Base, engine
from sqlalchemy import inspect, text

# create_all no altera tablas existentes: los cambios de columnas van aquí.
# Cada sentencia debe poder correrse varias veces sin romper nada.
MIGRATIONS = [
    # Eventos de varios días (viajes, etc.)
    "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS fecha_fin TIMESTAMP",
    # La duración del plan ahora es opcional
    "ALTER TABLE planes ALTER COLUMN duracion_minutos DROP NOT NULL",
    # Planes ocultos (ya agendados / fuera de las opciones)
    "ALTER TABLE planes ADD COLUMN IF NOT EXISTS oculto BOOLEAN NOT NULL DEFAULT FALSE",
]


def migrate():
    with engine.begin() as conn:
        for sql in MIGRATIONS:
            conn.execute(text(sql))
    print(f"✓ Migraciones aplicadas ({len(MIGRATIONS)})")

def init_db():
    print("Creando tablas en la base de datos...")

    inspector = inspect(engine)
    existing_tables = inspector.get_table_names()
    print(f"Tablas existentes: {existing_tables}")

    try:
        Base.metadata.create_all(bind=engine)
        migrate()

        inspector = inspect(engine)
        created_tables = inspector.get_table_names()
        print(f"Tablas después de crear: {created_tables}")
        print("✓ Tablas listas")

    except Exception as e:
        print(f"✗ Error al crear tablas: {e}")
        raise

if __name__ == "__main__":
    init_db()

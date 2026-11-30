#!/usr/bin/env python
"""Crea los usuarios de prueba en la DB LOCAL (make up lo corre solo).

Contraseña de ambos: ver TEST_PASSWORD abajo.
Se niega a correr si DATABASE_URL no apunta a una DB local.
"""

import logging
from urllib.parse import urlparse

from app.config import settings
from app.database import SessionLocal, engine
from app.middleware.auth import hash_password
from app.models import User

TEST_PASSWORD = "password123"
TEST_USERS = [
    ("lalo@example.com", "lalo"),
    ("mariana@example.com", "mariana"),
]
LOCAL_HOSTS = {"localhost", "127.0.0.1", "db"}

engine.echo = False  # sin el log de SQL de development
logging.getLogger("passlib").setLevel(logging.ERROR)  # aviso inofensivo de versión de bcrypt


def seed():
    host = urlparse(settings.DATABASE_URL).hostname
    if host not in LOCAL_HOSTS:
        raise SystemExit(f"✗ seed_local.py solo corre contra una DB local (host actual: {host})")

    db = SessionLocal()
    try:
        created = []
        for email, role in TEST_USERS:
            if db.query(User).filter(User.email == email).first():
                continue
            db.add(User(email=email, password_hash=hash_password(TEST_PASSWORD), role=role))
            created.append(email)
        db.commit()
        print(f"✓ Usuarios de prueba listos ({', '.join(e for e, _ in TEST_USERS)})"
              + (f" — creados: {', '.join(created)}" if created else ""))
    finally:
        db.close()


if __name__ == "__main__":
    seed()

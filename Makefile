# Entorno local con DB de pruebas (nunca producción).
#   make up  -> Postgres de pruebas en Docker + backend (uvicorn) + frontend (npm) en tu máquina
.DEFAULT_GOAL := help
.PHONY: help up check-ports down db-up db-init backend frontend install docker logs ps db reset

BACK  := lalo-backend
FRONT := lalo-frontend
VENV  := $(BACK)/venv

# Estas variables sobreescriben lalo-backend/.env (que apunta a producción).
# Supabase Storage y Resend vacíos: sin subir fotos ni mandar correos reales.
LOCAL_ENV := \
	DATABASE_URL=postgresql://lalo:lalo@localhost:5433/lalo_test \
	SECRET_KEY=local-dev-secret-key-not-for-production-000000 \
	INVITE_CODE=local-test \
	FRONTEND_URL=http://localhost:5173 \
	ENVIRONMENT=development \
	SUPABASE_URL= SUPABASE_SERVICE_KEY= SUPABASE_BUCKET=messages \
	RESEND_API_KEY= NOTIFY_FROM_EMAIL=

help: ## Muestra los comandos disponibles
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36mmake %-9s\033[0m %s\n", $$1, $$2}'

up: check-ports install db-init ## Enciende todo: DB (Docker) + uvicorn + npm. Ctrl+C apaga back y front
	@echo ""
	@echo "  Frontend:  http://localhost:5173"
	@echo "  API docs:  http://localhost:8000/docs"
	@echo "  Usuarios:  lalo@example.com / mariana@example.com (contraseña en lalo-backend/seed_local.py)"
	@echo "  Ctrl+C para apagar backend y frontend (la DB sigue; make down la apaga)"
	@echo ""
	@trap 'kill 0' INT TERM; \
	(cd $(BACK) && env $(LOCAL_ENV) venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000) & \
	(cd $(FRONT) && VITE_API_URL=http://localhost:8000 npm run dev) & \
	wait

check-ports:
	@busy=""; for p in 8000 5173; do \
		pid=$$(lsof -tiTCP:$$p -sTCP:LISTEN 2>/dev/null | head -1); \
		[ -n "$$pid" ] && busy="$$busy\n  puerto $$p ocupado por PID $$pid: $$(ps -o command= -p $$pid | cut -c1-90)"; \
	done; \
	if [ -n "$$busy" ]; then printf "✗ Ya hay algo corriendo:$$busy\n  Apágalo (Ctrl+C en su terminal o kill <PID>) y vuelve a correr make up\n"; exit 1; fi

backend: install db-init ## Solo el backend (uvicorn) contra la DB de pruebas
	cd $(BACK) && env $(LOCAL_ENV) venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

frontend: $(FRONT)/node_modules ## Solo el frontend (npm run dev)
	cd $(FRONT) && VITE_API_URL=http://localhost:8000 npm run dev

db-up: ## Enciende solo el Postgres de pruebas
	docker compose up -d --wait db

db-init: db-up ## Crea las tablas y los usuarios de prueba (lalo/mariana@example.com)
	@cd $(BACK) && env $(LOCAL_ENV) venv/bin/python -W ignore init_db.py > /dev/null && echo "✓ Tablas listas"
	@cd $(BACK) && env $(LOCAL_ENV) venv/bin/python -W ignore seed_local.py

install: $(VENV)/.installed $(FRONT)/node_modules ## Instala dependencias si hace falta

$(VENV)/.installed: $(BACK)/requirements.txt
	test -d $(VENV) || python3 -m venv $(VENV)
	$(VENV)/bin/pip install -q -r $(BACK)/requirements.txt
	@touch $@

$(FRONT)/node_modules: $(FRONT)/package-lock.json
	cd $(FRONT) && npm install
	@touch $@

down: ## Apaga la DB (y los contenedores de `make docker`), conserva los datos
	docker compose --profile docker down

reset: ## Borra la DB de pruebas y la deja lista de nuevo
	docker compose --profile docker down -v
	$(MAKE) db-init

db: ## Abre psql en la DB de pruebas
	docker compose exec db psql -U lalo -d lalo_test

docker: ## Alternativa: todo dentro de Docker (sin uvicorn/npm locales)
	docker compose --profile docker up -d --build
	@echo "  Frontend: http://localhost:5173  |  API: http://localhost:8000/docs  |  Logs: make logs"

logs: ## Logs de los contenedores
	docker compose --profile docker logs -f

ps: ## Estado de los contenedores
	docker compose --profile docker ps

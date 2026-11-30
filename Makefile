# Entorno local con DB de pruebas (nunca producción).
#   make up  -> Postgres de pruebas en Docker + backend (uvicorn) + frontend (npm) en tu máquina
.DEFAULT_GOAL := help
.PHONY: help up stop check-ports down db-up db-init backend frontend install docker logs ps db reset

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
	@# exec: el PID guardado es el de uvicorn/vite (no un shell o npm intermedio),
	@# así al salir (Ctrl+C, cerrar la terminal, error) se apagan de verdad.
	@(cd $(BACK) && exec env $(LOCAL_ENV) venv/bin/uvicorn app.main:app --reload --host 0.0.0.0 --port 8000) & B=$$!; \
	(cd $(FRONT) && VITE_API_URL=http://localhost:8000 exec node_modules/.bin/vite) & F=$$!; \
	trap 'kill $$B $$F 2>/dev/null; wait' INT TERM HUP EXIT; \
	wait

stop: ## Apaga uvicorn/vite de este proyecto que hayan quedado corriendo
	@for p in 8000 5173; do \
		for pid in $$(lsof -tiTCP:$$p -sTCP:LISTEN 2>/dev/null); do \
			cwd=$$(lsof -a -p $$pid -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'); \
			case "$$cwd" in \
				$(CURDIR)/*) \
					kids=$$(pgrep -P $$pid); kill $$pid $$kids 2>/dev/null; \
					for i in 1 2 3 4 5 6; do kill -0 $$pid 2>/dev/null || break; sleep 0.5; done; \
					if kill -0 $$pid 2>/dev/null; then kill -9 $$pid $$kids 2>/dev/null; echo "✓ Apagado a la fuerza PID $$pid (puerto $$p; no respondía)"; \
					else echo "✓ Apagado PID $$pid (puerto $$p)"; fi;; \
				*) echo "  Puerto $$p: PID $$pid no es de este proyecto, no lo toco";; \
			esac; \
		done; \
	done

check-ports:
	@busy=""; for p in 8000 5173; do \
		pid=$$(lsof -tiTCP:$$p -sTCP:LISTEN 2>/dev/null | head -1); \
		[ -n "$$pid" ] && busy="$$busy\n  puerto $$p ocupado por PID $$pid: $$(ps -o command= -p $$pid | cut -c1-90)"; \
	done; \
	if [ -n "$$busy" ]; then printf "✗ Ya hay algo corriendo:$$busy\n  Si es un make up anterior que quedó prendido: make stop\n  Si no: Ctrl+C en su terminal o kill <PID>\n"; exit 1; fi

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

down: stop ## Apaga todo (uvicorn, vite, DB y contenedores), conserva los datos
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

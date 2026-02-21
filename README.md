# Project Control Platform (SaaS B2B)

Plataforma full-stack para gestión y seguimiento de proyectos de desarrollo de software, con enfoque en control operativo interno + visibilidad de cliente + aprobación formal de entregables.

## Stack

- Frontend: React + TypeScript + Vite
- Backend: Node.js + TypeScript + Express (arquitectura modular)
- DB: PostgreSQL (Prisma ORM, compatible Supabase)
- Auth: JWT (estructura compatible con migración a Supabase Auth)
- Realtime: Socket.io
- Cache y colas: Redis + BullMQ
- Storage: Local + S3 presigned upload (AWS SDK S3 compatible)
- Deploy: Docker y estructura compatible con Vercel (frontend) + API container

## Estructura

```txt
.
├── apps
│   ├── api
│   │   ├── prisma
│   │   │   ├── schema.prisma
│   │   │   ├── migrations/202602190001_init/migration.sql
│   │   │   └── seed.ts
│   │   ├── src
│   │   │   ├── modules
│   │   │   │   ├── clients
│   │   │   │   ├── auth
│   │   │   │   ├── projects
│   │   │   │   ├── tasks
│   │   │   │   ├── evidences
│   │   │   │   ├── messages
│   │   │   │   ├── share
│   │   │   │   ├── approvals
│   │   │   │   ├── metrics
│   │   │   │   ├── notifications
│   │   │   │   ├── comments
│   │   │   │   ├── labels
│   │   │   │   ├── attachments
│   │   │   │   └── uploads
│   │   │   ├── middleware
│   │   │   ├── utils
│   │   │   ├── app.ts
│   │   │   └── index.ts
│   │   └── uploads
│   └── web
│       └── src
│           ├── components
│           ├── pages
│           ├── lib
│           └── App.tsx
├── db
│   ├── schema.sql
│   └── seed.sql
├── docker-compose.yml
└── README.md
```

## Módulos implementados

1. Gestión de clientes (nuevo)
- Alta de clientes desde UI y API
- Creación de usuario contacto inicial opcional
- Gestión de usuarios cliente (activar/desactivar)
- Contadores de proyectos y usuarios por cliente

2. Gestión de proyectos
- CRUD backend
- Vista lista frontend
- Kanban por proyecto
- Timeline (actividad)

3. Gestión de tareas
- CRUD y cambio de estado (drag & drop Kanban)
- Timer real (`start/pause/stop`) con historial
- Registro `estimatedHours` vs `realTimeSeconds`
- Tareas tipo `NORMAL` y `ADDITIONAL` (scope change)

4. Evidencias
- Endpoint de evidencias por tarea
- Subida local de screenshots
- Soporte S3 presign
- Validación: mínimo 2 evidencias para `READY_FOR_CLIENT` / `DONE`

5. Generador automático de mensajes
- Endpoint `POST /tasks/:taskId/generate-message`
- Texto editable en frontend
- Copia a portapapeles

6. Portal cliente
- RBAC y aislamiento por `clientId`
- Cliente ve solo sus proyectos/tareas
- Flujo de aprobación de alcance adicional

7. Links públicos seguros
- Generación de links por tarea/proyecto
- Token aleatorio seguro
- Vista pública sin login

8. Aprobación digital
- Aprobación/rechazo con firma y comentarios
- Registro de timestamp e IP
- Estado de tarea actualizado y trazabilidad

9. Cambio de alcance (tareas adicionales)
- Cliente crea/aprueba/rechaza tareas `ADDITIONAL`
- Estado inicial `SCOPE_PENDING_APPROVAL`

10. Métricas y reportes
- Dashboard con:
  - tiempo por proyecto
  - tiempo por developer
  - tareas completadas
  - tareas atrasadas
  - estimado vs real
  - productividad

11. Notificaciones
- Feed de notificaciones por usuario
- Marcar leídas / marcar todas

12. Infraestructura y escalabilidad (nuevo)
- Redis para cache de métricas
- BullMQ para colas de trabajo
- Socket.io para notificaciones/actividad en tiempo real

13. Pipeline de optimización de imágenes (nuevo)
- Subidas locales encolan job de optimización
- Worker convierte imágenes a WebP para evidencias

14. Rules Engine + auditoría avanzada (nuevo)
- Reglas configurables por admin (`/api/rules`)
- Trigger implementado: cambio de estado de tareas
- Acciones automáticas para cliente/equipo
- `ActivityLog.metadata` ahora guarda diff de cambios (`from` -> `to`)

Extras
- Comentarios por tarea
- Etiquetas
- Adjuntos
- Historial de actividad

## Seguridad

- JWT en backend
- Middleware de autorización por rol (`ADMIN`, `PROJECT_MANAGER`, `DEVELOPER`, `CLIENT`)
- Validaciones de payload con Zod
- Aislamiento multi-tenant por cliente
- Endpoints públicos encapsulados por token seguro

## Variables de entorno

Usa `.env.example` como base.

Variables clave:

- `DATABASE_URL`
- `REDIS_URL`
- `CACHE_TTL_SECONDS`
- `JWT_SECRET`
- `CLIENT_APP_URL`
- `STORAGE_DRIVER=local|s3`
- `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`

## Ejecución local

1. Instalar dependencias

```bash
npm install
```

2. Levantar PostgreSQL (opción Docker)

```bash
docker compose up -d db redis
```

3. Configurar env

```bash
cp .env.example .env
```

4. Generar cliente Prisma y migrar

```bash
npm run db:generate -w apps/api
npm run db:migrate -w apps/api
```

5. Seed

```bash
npm run db:seed -w apps/api
```

6. Ejecutar backend + frontend

```bash
npm run dev
```

7. Ejecutar worker de optimización (otra terminal)

```bash
npm run worker:image -w apps/api
```

- API: `http://localhost:4000`
- Web: `http://localhost:5173`

## Cómo agregar más clientes

1. Inicia sesión como `ADMIN` o `PROJECT_MANAGER`.
2. En el menú lateral entra a `Clients`.
3. Completa `Create New Client`.
4. Opcional: activa `Create initial contact user` para crear credenciales del primer usuario cliente.
5. En `Client Access Users` puedes agregar más usuarios de ese cliente y habilitar/deshabilitar accesos.

También por API:

- `POST /api/clients`
- `POST /api/clients/:clientId/users`

## Usuarios demo

Password para todos: `Password123!`

- Admin: `admin@agency.com`
- PM: `pm@agency.com`
- Developer: `dev@agency.com`
- Cliente: `cliente@acme.com`

## Endpoints principales

Auth
- `POST /api/auth/login`
- `GET /api/auth/me`

Projects
- `GET /api/projects`
- `POST /api/projects`
- `GET /api/projects/:projectId`
- `PATCH /api/projects/:projectId`
- `DELETE /api/projects/:projectId`
- `GET /api/projects/:projectId/kanban`
- `GET /api/projects/:projectId/timeline`

Clients
- `GET /api/clients`
- `POST /api/clients`
- `PATCH /api/clients/:clientId`
- `GET /api/clients/:clientId/users`
- `POST /api/clients/:clientId/users`
- `PATCH /api/clients/:clientId/users/:userId`

Users (team management)
- `GET /api/users`
- `GET /api/users/:userId`
- `POST /api/users`
- `PATCH /api/users/:userId`
- `DELETE /api/users/:userId`

Rules
- `GET /api/rules`
- `POST /api/rules`
- `PATCH /api/rules/:ruleId`
- `DELETE /api/rules/:ruleId`

Tasks
- `GET /api/projects/:projectId/tasks`
- `POST /api/projects/:projectId/tasks`
- `GET /api/tasks/:taskId`
- `PATCH /api/tasks/:taskId`
- `POST /api/tasks/:taskId/move`
- `POST /api/tasks/:taskId/timer/start|pause|stop`
- `GET /api/tasks/:taskId/time-entries`
- `POST /api/tasks/:taskId/scope-approval`

Evidence / Messages / Comments
- `POST /api/tasks/:taskId/evidences`
- `GET /api/tasks/:taskId/evidences`
- `POST /api/tasks/:taskId/generate-message`
- `GET /api/tasks/:taskId/messages`
- `GET /api/tasks/:taskId/comments`
- `POST /api/tasks/:taskId/comments`

Approvals
- `GET /api/tasks/:taskId/approvals`
- `POST /api/tasks/:taskId/approvals`

Public Links
- `POST /api/tasks/:taskId/share-link`
- `POST /api/projects/:projectId/share-link`
- `GET /api/share/task/:token`
- `GET /api/share/project/:token`
- `POST /api/share/task/:token/approve`

Metrics / Notifications
- `GET /api/metrics/overview`
- `GET /api/notifications`
- `PATCH /api/notifications/:notificationId/read`
- `PATCH /api/notifications/read-all`

Uploads
- `POST /api/uploads/local`
- `POST /api/uploads/presign`

Realtime
- `notification:new`
- `activity:new`

## Docker full stack

```bash
docker compose up --build
```

Servicios:
- `db` PostgreSQL
- `redis` Redis
- `api` Express + Prisma
- `worker` BullMQ worker de optimización
- `web` React/Vite preview

## Roadmap recomendado para producción

1. Migrar auth a Supabase Auth (JWT introspection + webhook sync usuarios)
2. Agregar background jobs (colas) para notificaciones externas (WhatsApp/email)
3. Auditoría avanzada (event sourcing parcial)
4. Pruebas E2E (Playwright) + tests API (Vitest/Supertest)
5. Observabilidad (OpenTelemetry + Sentry)
6. Rate limit + anti-bruteforce + rotación de secretos
7. CI/CD con migraciones controladas y blue/green deploy

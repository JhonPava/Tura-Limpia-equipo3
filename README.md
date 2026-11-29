# Tura Limpia

Sistema web para la gestión de rutas de recolección de residuos en **Buenaventura**: vehículos, conductores, rutas con trazado en mapa y programación del servicio.

Universidad del Pacífico · Ingeniería de Sistemas · Seminario de Actualización I

---

## Entrega 1 · Acceso administrativo

| | |
|---|---|
| **Equipo** | EMPRESA 3 |
| **Repositorio** | https://github.com/JhonPava/Tura-Limpia-equipo3 |
| **Release semana-1** | https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-1 |
| **Evidencia de funcionamiento** | [Capturas en `Evidencias/`](#evidencia-de-funcionamiento) |
| **Instrucciones de verificación** | [Verificar el acceso administrativo](#instrucciones-para-verificar-el-acceso-administrativo) |
| **Documentación** | [Diagrama entidad-relación (MER)](Documentacion/MER.jpeg) · [Requerimientos funcionales](Documentacion/Requerimientos-Funcionales-Tura-Limpia.docx) |

## Correcciones de la entrega 1

Observaciones de la primera revisión y lo que se hizo para atenderlas.

| # | Observación | Corrección | Dónde verlo |
|---|---|---|---|
| 1 | Los commits estaban muy concentrados en un integrante. | En la entrega 2 cada integrante sube su aporte desde su propia cuenta, en su propia rama y con Pull Request, para que los aportes individuales se identifiquen en GitHub. | [Pull Requests cerrados](https://github.com/JhonPava/Tura-Limpia-equipo3/pulls?q=is%3Apr+is%3Aclosed) · [Contributors](https://github.com/JhonPava/Tura-Limpia-equipo3/graphs/contributors) |
| 2 | Si al login le faltaba el correo o la contraseña, la API respondía `Required` (en inglés). | Ahora responde "Ingresa tu correo y tu contraseña." tanto si el campo no llega como si llega vacío. Se agregó una prueba automática. | [PR #23](https://github.com/JhonPava/Tura-Limpia-equipo3/pull/23) |
| 3 | El documento de requerimientos tenía un nombre con errores ("Funcionalesy" y un espacio antes de `.docx`), y los espacios hacían el enlace largo y fácil de romper. | Se renombró a `Requerimientos-Funcionales-Tura-Limpia.docx` y se actualizó el enlace del README. | [Documento](Documentacion/Requerimientos-Funcionales-Tura-Limpia.docx) |

### Verificaciones que se mantienen

- **Las migraciones funcionan en una base limpia.** Los cambios de base de datos de la entrega 2 van en una migración nueva (`20261125000006_vehiculos_y_licencias.js`) y no se modificaron las de la entrega 1. Se comprobó con `npm run db:reset` y deshaciendo y volviendo a aplicar todas las migraciones ([PR #18](https://github.com/JhonPava/Tura-Limpia-equipo3/pull/18)).
- **El login sigue funcionando y las rutas administrativas están protegidas.** Sin sesión, `/api/dashboard`, `/api/vehiculos` y `/api/conductores` responden 401; un usuario que no es administrador recibe 403. Lo comprueban las pruebas automáticas (`npm test`).
  

---

## Integrantes

| Integrante | Usuario GitHub | Rol |
|---|---|---|
| Wilmer Chamapuro Moya | [@chamapuromoyawilmer-lang](https://github.com/chamapuromoyawilmer-lang) | Documentación y pruebas |
| Johnathan Javier Lozano Patiño | [@jonathan35356](https://github.com/jonathan35356) | Backend |
| Juan Sebastián Salazar Aguirre | [@Sebastian245675](https://github.com/Sebastian245675) | Base de datos y backend |
| Arley Mauricio Camacho Montoya | [@mauro12351](https://github.com/mauro12351) | Documentación y pruebas |
| Karen Julieth Solis Mosquera | [@KarenSolis3004](https://github.com/KarenSolis3004) | Evidencia |
| Jeison Enrique Solis Valverde | [@JEIBLEIK3](https://github.com/JEIBLEIK3) | Base de datos |
| Juan Alejandro Roldan Rodríguez | [@jaroldan19](https://github.com/jaroldan19) | Evidencia |
| Jhon Fernando Pava Gonzalez | [@JhonPava](https://github.com/JhonPava) | Frontend |
| Duvan Andres Delgado Vergara | [@Duvan-Vergara1](https://github.com/Duvan-Vergara1) | Frontend |

## Tecnologías

Backend propio e independiente con PostgreSQL. No se usan servicios tipo backend-as-a-service (Supabase, Firebase, Atlas): los endpoints, controladores y migraciones están en este repositorio.

| Capa | Tecnología |
|---|---|
| Base de datos | PostgreSQL 16 |
| Backend | Node.js 20+, Express 5, Knex (migraciones y seeds), JWT, bcrypt, Zod |
| Frontend | React 19, Vite, React Router |
| Pruebas | `node:test` + Supertest (API) |
| Organización | GitHub: ramas por funcionalidad, pull requests y releases semanales |

## Estructura del repositorio

```
Tura-Limpia-equipo3/
├── backend/
│   ├── db/migrations/      # Migraciones: crean la BD desde cero
│   ├── db/seeds/           # Datos mínimos de prueba
│   ├── scripts/            # create-admin.js (administrador inicial)
│   ├── src/
│   │   ├── routes/         # Qué URL atiende cada endpoint
│   │   ├── controllers/    # Lógica de cada endpoint
│   │   └── middleware/     # Autenticación, permisos y errores
│   ├── test/               # Pruebas de los endpoints
│   └── knexfile.js
├── frontend/
│   └── src/                # React: login, dashboard, rutas protegidas
├── Evidencias/             # Capturas del funcionamiento
└── docker-compose.yml      # PostgreSQL local (opcional)
```

---

## Cómo ejecutar el proyecto

**Requisitos:** Node.js 20 o superior y PostgreSQL 14 o superior (instalado o con Docker).

### 1. Base de datos

Con Docker:

```bash
docker compose up -d
```

O con PostgreSQL instalado, crea la base de datos:

```sql
CREATE DATABASE tura_limpia;
```

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env        # en Windows: copy .env.example .env
npm run db:migrate          # crea las tablas desde cero
npm run db:seed             # carga los usuarios de prueba (incluye el administrador)
npm run dev                 # http://localhost:4000
```

Comprueba que responde: <http://localhost:4000/api/health> debe devolver `"estado": "ok"` y `"baseDatos": "conectada"`.

### 3. Frontend

En otra terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev                 # http://localhost:5173
```

### Crear el administrador inicial

El seed ya crea el administrador con los datos `ADMIN_*` del `.env`. Para crearlo o restablecer su contraseña por separado (por ejemplo, en el servidor de producción):

```bash
cd backend
npm run create-admin
# o con datos propios:
npm run create-admin -- --email jefe@turalimpia.co --password "ClaveSegura123" --nombre "Jefe de operaciones"
```

Si el correo ya existe, el script actualiza su contraseña y lo deja como administrador activo.

### Reconstruir la base de datos desde cero

```bash
cd backend
npm run db:reset    # borra todas las tablas, vuelve a migrar y carga los datos de prueba
```

### Pruebas automáticas

```bash
cd backend
npm test
```

Cubren: health check, autenticación y permisos, dashboard, gestión de conductores y vehículos (validaciones, duplicados, búsqueda, edición y desactivación).

---

## Usuarios de prueba

Los crea `npm run db:seed`:

| Correo | Contraseña | Rol | Para qué sirve |
|---|---|---|---|
| `admin@turalimpia.co` | `Admin123*` | ADMIN | Entrar al panel |
| `operador@turalimpia.co` | `Operador123*` | OPERADOR | Comprobar que alguien sin rol de administrador **no** entra |
| `inactivo@turalimpia.co` | `Inactivo123*` | ADMIN (inactivo) | Comprobar el mensaje de cuenta desactivada |

> Estas credenciales son solo para desarrollo local. Las del entorno público se envían por Teams.

---

## Instrucciones para verificar el acceso administrativo

Con backend y frontend corriendo y los datos de prueba cargados:

| # | Paso | Resultado esperado |
|---|---|---|
| 1 | Abrir <http://localhost:5173/dashboard> sin haber iniciado sesión | Redirige a `/login` |
| 2 | Ingresar `admin@turalimpia.co` con una contraseña equivocada | Mensaje: **"Correo o contraseña incorrectos."** |
| 3 | Dejar los campos vacíos y pulsar *Ingresar* | Mensaje: **"Ingresa tu correo y tu contraseña."** |
| 4 | Ingresar con `operador@turalimpia.co` / `Operador123*` | Mensaje: **"Esta cuenta no tiene permisos de administrador."** |
| 5 | Ingresar con `inactivo@turalimpia.co` / `Inactivo123*` | Mensaje: **"Tu cuenta está desactivada. Contacta al administrador."** |
| 6 | Ingresar con `admin@turalimpia.co` / `Admin123*` | Abre el dashboard con accesos a **Vehículos, Conductores, Rutas y Programación** |
| 7 | Recargar la página | La sesión se mantiene |
| 8 | Pulsar *Cerrar sesión* | Vuelve al login con "Cerraste sesión correctamente." |
| 9 | Intentar abrir `/dashboard` otra vez | Redirige a `/login` |

### Verificación directa en el backend (opcional)

```bash
# Sin token -> 401 "Debes iniciar sesión para continuar."
curl -i http://localhost:4000/api/dashboard

# Login -> devuelve { token, expiraEn, usuario }
curl -s -X POST http://localhost:4000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@turalimpia.co","password":"Admin123*"}'

# Con el token -> 200 y la lista de módulos
curl -s http://localhost:4000/api/dashboard -H "Authorization: Bearer TOKEN_AQUI"

# Cerrar sesión -> después, el mismo token responde 401
curl -s -X POST http://localhost:4000/api/auth/logout -H "Authorization: Bearer TOKEN_AQUI"
```

---

## Cómo funciona la sesión

1. `POST /api/auth/login` comprueba la contraseña con **bcrypt**. Si es correcta, crea una fila en la tabla `sesiones` y devuelve un **JWT** firmado que lleva el id de esa sesión.
2. El frontend guarda el token y lo envía en cada petición: `Authorization: Bearer <token>`.
3. El middleware `requiereAutenticacion` valida la firma y la expiración del token, y además confirma en la base de datos que la sesión sigue abierta y el usuario sigue activo.
4. El middleware `requiereRol('ADMIN')` bloquea con **403** a quien no sea administrador.
5. `POST /api/auth/logout` marca la sesión como cerrada, así que ese token deja de servir aunque no haya expirado.

El frontend también protege las páginas (`RutaProtegida`), pero quien decide de verdad es siempre el backend.

## Endpoints (entrega 1)

| Método | Ruta | Acceso | Descripción |
|---|---|---|---|
| GET | `/api/health` | Público | Estado del backend y de la conexión con PostgreSQL |
| POST | `/api/auth/login` | Público | Inicia sesión. Body: `{ email, password }` |
| POST | `/api/auth/logout` | Autenticado | Cierra la sesión actual |
| GET | `/api/auth/me` | Autenticado | Datos del usuario de la sesión |
| GET | `/api/dashboard` | Solo ADMIN | Usuario y módulos del panel |

## Endpoints de vehículos (backend)

Todos los endpoints de vehículos requieren una sesión activa de administrador.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/vehiculos` | Lista vehículos activos; admite `buscar`, `estadoOperativo` e `incluirInactivos=true` |
| POST | `/api/vehiculos` | Registra un vehículo; valida placa y número interno únicos |
| GET | `/api/vehiculos/:id` | Consulta un vehículo |
| PUT | `/api/vehiculos/:id` | Edita datos y estado operativo |
| PATCH | `/api/vehiculos/:id/desactivar` | Desactiva sin borrar el registro |

Los estados operativos válidos son `DISPONIBLE`, `EN_SERVICIO`, `MANTENIMIENTO` y
`FUERA_SERVICIO`. La respuesta usa nombres de campo en camelCase, por ejemplo
`numInterno`, `capacidadTon` y `estadoOperativo`.



## Endpoints de conductores (backend)

Todos los endpoints de conductores requieren una sesión activa de administrador.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/conductores` | Lista conductores (sin los desactivados); admite `buscar`, `estado` e `incluirInactivos=true` |
| POST | `/api/conductores` | Registra un conductor; valida documento, número de licencia y correo únicos |
| GET | `/api/conductores/:id` | Consulta un conductor |
| PUT | `/api/conductores/:id` | Edita datos, licencia y estado (`ACTIVO` o `SUSPENDIDO`) |
| PATCH | `/api/conductores/:id/desactivar` | Desactiva sin borrar el registro (estado `INACTIVO`) |

Las categorías de licencia válidas son `A1`, `A2`, `B1`, `B2`, `B3`, `C1`, `C2` y `C3`.

**Documentación completa de la API**, con los campos, las reglas de validación, ejemplos de respuesta y todos los códigos de error: [`docs/API.md`](docs/API.md). Para probar los endpoints desde VS Code con la extensión REST Client: [`docs/ejemplos-api.http`](docs/ejemplos-api.http).



## Backend implementado para la entrega 1

La API de la entrega 1 está implementada con Express y utiliza PostgreSQL mediante Knex.
El login consulta `v_usuario_roles`, valida la contraseña con bcrypt y crea una fila en
`sesiones`. El token JWT contiene el identificador de esa sesión y las rutas protegidas
verifican su firma, expiración y estado en la base de datos.

- `POST /api/auth/login`: rechaza credenciales incorrectas, cuentas inactivas y usuarios
  que no tengan el rol `ADMIN`.
- `POST /api/auth/logout`: marca la sesión como cerrada y invalida el token.
- `GET /api/auth/me`: devuelve los datos y roles del usuario autenticado.
- `GET /api/dashboard`: devuelve los módulos de Vehículos, Conductores, Rutas y
  Programación. Solo puede acceder un usuario autenticado con rol `ADMIN`.

Ejecución local:

```bash
cd backend
npm install
npm run db:migrate
npm run db:seed
npm run dev
npm test
```

Los errores tienen siempre el mismo formato: `{ "error": { "codigo": "...", "mensaje": "..." } }`.

## Variables de entorno

**backend/.env**

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL |
| `DATABASE_SSL` | `true` si la base de datos está en la nube |
| `PORT` | Puerto del backend (4000 por defecto) |
| `JWT_SECRET` | Clave para firmar tokens. **En producción, una cadena larga y aleatoria** |
| `JWT_EXPIRES_IN` | Duración de la sesión (ej. `8h`) |
| `CORS_ORIGIN` | URL(s) del frontend permitidas, separadas por coma |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Datos del administrador inicial |

**frontend/.env**

| Variable | Descripción |
|---|---|
| `VITE_API_URL` | URL del backend |

Los archivos `.env` **no se suben a GitHub** (están en `.gitignore`). En la nube se configuran en el panel del proveedor.

---

## Evidencia de funcionamiento

Capturas del sistema funcionando, guardadas en la carpeta [`Evidencias/`](Evidencias). Corresponden al código del release `semana-1`.

| # | Qué se ve | Punto de la lista de chequeo que demuestra |
|---|---|---|
| 1 | [Inicio de sesión](Evidencias/Evidencia_Login.jpeg) | El administrador puede iniciar sesión. |
| 2 | [Credenciales incorrectas](Evidencias/Evidencia%200.jpeg) | Las credenciales incorrectas producen un mensaje comprensible. |
| 3 | [Usuario sin permisos](Evidencias/Evidencia_Usuario_sin_permiso.jpeg) | El sistema valida los permisos de administrador. |
| 4 | [Dashboard del administrador](Evidencias/Evidencia%201.jpeg) | El administrador autenticado abre el dashboard con los 4 accesos. |
| 5 | [Acceso a un módulo](Evidencias/Evidencia_modulo_vehiculos.jpeg) | Solo un administrador autenticado entra al panel. |
| 6 | [Cierre de sesión](Evidencias/Evidencia%202.jpeg) | El administrador puede cerrar sesión. |

### 1. Inicio de sesión

Pantalla de login del administrador.

<img src="Evidencias/Evidencia_Login.jpeg" alt="1. Inicio de sesión" width="420">

### 2. Credenciales incorrectas

Con una contraseña equivocada aparece *"Correo o contraseña incorrectos."*

<img src="Evidencias/Evidencia%200.jpeg" alt="2. Credenciales incorrectas" width="420">

### 3. Usuario sin permisos

El usuario `operador@turalimpia.co` recibe *"Esta cuenta no tiene permisos de administrador."*

<img src="Evidencias/Evidencia_Usuario_sin_permiso.jpeg" alt="3. Usuario sin permisos" width="420">

### 4. Dashboard del administrador

Panel con acceso a Vehículos, Conductores, Rutas y Programación.

<img src="Evidencias/Evidencia%201.jpeg" alt="4. Dashboard del administrador" width="420">

### 5. Acceso a un módulo

Entrada al módulo Vehículos, protegida para administradores con sesión.

<img src="Evidencias/Evidencia_modulo_vehiculos.jpeg" alt="5. Acceso a un módulo" width="420">

### 6. Cierre de sesión

Al cerrar sesión aparece *"Cerraste sesión correctamente."*

<img src="Evidencias/Evidencia%202.jpeg" alt="6. Cierre de sesión" width="420">


---

## Despliegue (obligatorio desde la entrega 3; recomendado desde ya)

Una opción gratuita:

- **Base de datos:** una instancia de PostgreSQL administrada (por ejemplo, Render PostgreSQL o Railway PostgreSQL). Copia su URL en `DATABASE_URL` y pon `DATABASE_SSL=true`.
- **Backend (Render → Web Service):** directorio raíz `backend`, build `npm install && npm run db:migrate`, start `npm start`. Configura las variables de entorno en el panel. Luego, una sola vez, ejecuta `npm run create-admin` desde la *Shell* de Render.
- **Frontend (Vercel):** directorio raíz `frontend`, variable `VITE_API_URL` = URL pública del backend. El archivo `vercel.json` ya hace que las rutas de React funcionen al recargar.
- Agrega la URL de Vercel a `CORS_ORIGIN` en el backend.

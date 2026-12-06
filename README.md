# Tura Limpia

Sistema web para la gestión de rutas de recolección de residuos en **Buenaventura**: vehículos, conductores, rutas con trazado en mapa y programación del servicio.

**Video de demostración:** [▶ Ver en YouTube](https://youtu.be/-0BWAIYTCYY) (3:28, grabado en la versión pública) · [qué se ve en cada minuto](docs/video-demostracion.md) · [capturas de la entrega 4](#evidencia-de-la-entrega-4)

Universidad del Pacífico · Ingeniería de Sistemas · Seminario de Actualización I

---

## Entrega 4 · Programación del servicio y cierre

| | |
|---|---|
| **Equipo** | EMPRESA 3 |
| **Aplicación (URL pública)** | https://tura-limpia-equipo3.vercel.app |
| **Backend (URL pública)** | https://tura-limpia-equipo3.onrender.com · [estado del servicio](https://tura-limpia-equipo3.onrender.com/api/health) |
| **Repositorio** | https://github.com/JhonPava/Tura-Limpia-equipo3 |
| **Release semana-4** | https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-4 |
| **Video de demostración** | [Ver el video](docs/video-demostracion.md) |
| **Evidencia de funcionamiento** | [Capturas de la entrega 4](#evidencia-de-la-entrega-4) |
| **Funcionalidades, limitaciones y trabajo pendiente** | [Resumen](#limitaciones-y-trabajo-pendiente-para-el-próximo-semestre) · [`docs/estado-final.md`](docs/estado-final.md) |
| **Instrucciones de verificación** | [Verificar la entrega 4 en la URL pública](#instrucciones-para-verificar-la-entrega-4) |
| **Documentación** | [API](docs/API.md) · [ejemplos para probarla](docs/ejemplos-api.http) · [base de datos](docs/base-de-datos.md) · [pruebas automáticas](docs/pruebas.md) · [arquitectura](#arquitectura) |

**Credenciales:** las del administrador de la versión pública se entregan por Teams; no se publican en el repositorio.

**Qué incluye:** turnos con hora de inicio y fin (también de noche); programación del servicio con ruta, vehículo, conductor, turno, fechas y días de la semana; validaciones (no se programan rutas suspendidas o sin recorrido, vehículos desactivados o en mantenimiento, ni conductores inactivos o con la licencia vencida); advertencia de conflictos cuando un vehículo o un conductor ya está ocupado en el mismo turno y días; editar, desactivar, volver a activar y cancelar programaciones; y un dashboard final con los indicadores de programaciones activas y rutas programadas, los servicios del día (ruta, conductor, vehículo, horario y estado), filtros por fecha, ruta, conductor y vehículo, y acceso al mapa del recorrido.

### Instrucciones para verificar la entrega 4

1. Abre **https://tura-limpia-equipo3.vercel.app** e inicia sesión con las credenciales de producción (enviadas por Teams). Si el backend estaba sin uso, la primera respuesta puede tardar cerca de un minuto.
2. **Programación → Turnos → Crear turno:** crea uno con hora de inicio y fin. Si intentas desactivar el turno MAÑANA, no te deja porque lo usan programaciones activas.
3. **Programación → Programar ruta:** las rutas suspendidas o sin recorrido, los vehículos en mantenimiento y los conductores inactivos aparecen deshabilitados, con el motivo. Programa una ruta con vehículo, conductor, turno, fecha de inicio y días.
4. Programa otra ruta con **el mismo vehículo o conductor, el mismo turno y un día en común**: aparece la advertencia de conflicto con la programación que choca. Puedes cambiar los datos o guardar de todos modos.
5. En el detalle de la programación: **edita**, **desactiva** (deja de salir en los servicios del día), **actívala** otra vez y **cancélala** (queda como historial).
6. **Dashboard:** la tabla de servicios del día muestra ruta, conductor, vehículo, horario y estado. Cambia la fecha (por ejemplo, el martes 15 de diciembre de 2026) y usa los filtros por ruta, conductor y vehículo. Desde un servicio se abre el mapa del recorrido.
7. Recarga la página, cierra sesión y vuelve a entrar: todo sigue guardado en la base de datos en la nube.
8. **Backend en local:** `npm test` ejecuta las 81 pruebas automáticas, incluidos los flujos completos de rutas y de programación ([qué revisa cada una](docs/pruebas.md)).


### Limitaciones y trabajo pendiente para el próximo semestre

Resumen; el detalle está en [`docs/estado-final.md`](docs/estado-final.md).

**Limitaciones conocidas**

- El backend gratuito (Render) se pausa tras 15 minutos sin uso; la primera petición después tarda cerca de un minuto.
- Los conflictos de vehículo y conductor solo se revisan dentro del mismo turno, y son una advertencia: el administrador puede guardar de todos modos.
- El ajuste del recorrido a las calles depende de un servicio externo gratuito (OSRM); si no responde, los puntos se unen con líneas rectas.
- Los barrios se guardan por nombre y comuna, sin forma dibujada en el mapa.
- Solo existe el usuario administrador; conductores y operarios no tienen acceso propio.
- Si un vehículo entra a mantenimiento o una ruta se suspende después de programarla, la programación muestra un aviso pero no se reasigna sola.

**Trabajo pendiente**

- Seguimiento del servicio en la calle (paradas cumplidas); la base de datos ya tiene las tablas `ejecucion_ruta` y `cumplimiento_parada`.
- Ubicación de los vehículos en tiempo real (GPS) y asignación de cuadrillas de operarios.
- Acceso para conductores desde el celular y recuperación de contraseña por correo.
- Reportes exportables (PDF o Excel) y revisión de conflictos entre turnos que se cruzan en horas.
- Plan de pago del servidor para que no se pause.

---

## Entrega 3 · Rutas, mapa y URL pública

|                                   |                                                                                                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Equipo**                        | EMPRESA 3                                                                                                                                               |
| **Aplicación (URL pública)**      | https://tura-limpia-equipo3.vercel.app                                                                                                                  |
| **Backend (URL pública)**         | https://tura-limpia-equipo3.onrender.com · [estado del servicio](https://tura-limpia-equipo3.onrender.com/api/health)                                   |
| **Repositorio**                   | https://github.com/JhonPava/Tura-Limpia-equipo3                                                                                                         |
| **Release semana-3**              | https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-3                                                                                   |
| **Evidencia de funcionamiento**   | [Capturas de la entrega 3](#evidencia-de-la-entrega-3)                                                                                                  |
| **Correcciones de la entrega 2**  | [Listado de correcciones](#correcciones-de-la-entrega-2)                                                                                                |
| **Instrucciones de verificación** | [Verificar la entrega 3 en la URL pública](#instrucciones-para-verificar-la-entrega-3)                                                                  |
| **Documentación**                 | [API](docs/API.md) · [ejemplos para probarla](docs/ejemplos-api.http) · [base de datos](docs/base-de-datos.md) · [pruebas automáticas](docs/pruebas.md) |

**Credenciales:** las del administrador de la versión pública se entregan por Teams; no se publican en el repositorio.

**Qué incluye:** barrios o sectores (registrar, listar, buscar y editar); rutas de recolección y barrido con nombre, descripción, tipo de servicio, estado y los barrios que recorren en orden; mapa de Buenaventura (Leaflet + OpenStreetMap) para dibujar el recorrido de cada ruta del inicio al final, guardarlo y reconstruirlo al consultarla; suspender y activar rutas; e indicadores de rutas en el dashboard (total, activas y suspendidas). Todo funciona en la URL pública, con la base de datos PostgreSQL alojada en Neon.

### Instrucciones para verificar la entrega 3

1. Abre **https://tura-limpia-equipo3.vercel.app**. Si el backend estaba sin uso, la primera respuesta puede tardar cerca de un minuto (el plan gratis de Render lo pone en pausa); después va normal.
2. Inicia sesión con las credenciales de producción (enviadas por Teams).
3. **Dashboard:** la tarjeta de rutas muestra el total, las activas y las suspendidas; desde ahí se entra al módulo de rutas.
4. **Rutas → Barrios → Registrar barrio:** registra uno nuevo. Si repites un nombre que ya existe en la misma comuna (por ejemplo, "Centro"), aparece el aviso de barrio repetido.
5. **Rutas → Crear ruta:** envía el formulario vacío y aparece un mensaje debajo de cada campo. Luego crea una ruta con nombre, descripción, tipo de servicio y dos o tres barrios (se pueden subir, bajar o quitar para dejar el orden del recorrido).
6. En el detalle de la ruta, en **Recorrido**, marca en el mapa los puntos del recorrido del inicio al final y guárdalo. **Recarga la página (F5):** el recorrido se reconstruye igual.
7. **Suspende** la ruta (pide confirmación) y vuelve al dashboard: sube el número de suspendidas. **Actívala** otra vez y el número vuelve.
8. Recarga, cierra sesión y vuelve a entrar: todo lo que registraste sigue ahí, porque se guarda en la base de datos en la nube.
9. **Backend en local:** `npm test` ejecuta todas las pruebas automáticas (81 al cierre del proyecto), incluido el flujo completo de rutas y barrios ([qué revisa cada una](docs/pruebas.md)).

---

## Entrega 2 · Vehículos, conductores y dashboard

|                                   |                                                                                 |
| --------------------------------- | ------------------------------------------------------------------------------- |
| **Equipo**                        | EMPRESA 3                                                                       |
| **Repositorio**                   | https://github.com/JhonPava/Tura-Limpia-equipo3                                 |
| **Release semana-2**              | https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-2           |
| **Evidencia de funcionamiento**   | [Capturas de la entrega 2](#evidencia-de-la-entrega-2)                          |
| **Correcciones de la entrega 1**  | [Listado de correcciones](#correcciones-de-la-entrega-1)                        |
| **Instrucciones de verificación** | [Verificar la entrega 2](#instrucciones-para-verificar-la-entrega-2)            |
| **Documentación de la API**       | [`docs/API.md`](docs/API.md) · [ejemplos para probarla](docs/ejemplos-api.http) |

**Qué incluye:** registrar, listar, consultar, editar y desactivar vehículos y conductores; placa, documento y licencia no repetidos; estado operativo de los vehículos (disponible, en servicio, mantenimiento, fuera de servicio); categoría, vencimiento de la licencia y estado de los conductores; y un dashboard con indicadores calculados en la base de datos (total de vehículos, disponibles y en mantenimiento; total de conductores y activos).

## Correcciones de la entrega 2

Observaciones de la revisión de la entrega 2 y lo que se hizo para atenderlas.

| # | Observación | Corrección | Dónde verlo |
|---|---|---|---|
| 1 | El profesor indicó que no se deben subir ni hacer commits dentro de la página de GitHub, por ser una mala práctica. | Los cambios se realizan y verifican localmente, se organizan en ramas por aporte y se suben al repositorio mediante `git push` para revisarlos en un Pull Request. | [Repositorio](https://github.com/JhonPava/Tura-Limpia-equipo3) |

### Verificaciones que se mantienen

- **Las migraciones funcionan en una base limpia.** Los cambios de base de datos de la entrega 3 van en una migración nueva (`20261203000007_trazado_de_rutas.js`) y no se modificaron las anteriores. Se comprobó con `npm run db:reset` y deshaciendo y volviendo a aplicar todas las migraciones ([PR #30](https://github.com/JhonPava/Tura-Limpia-equipo3/pull/30)).
- **El login y las rutas protegidas siguen funcionando.** Sin sesión, `/api/rutas`, `/api/barrios`, `/api/vehiculos`, `/api/conductores` y `/api/dashboard` responden 401, y un usuario que no es administrador no puede entrar al panel.
- **Todas las pruebas automáticas pasan** (`npm test`, 81 al cierre del proyecto), incluidas las de vehículos y conductores de la entrega 2. Qué revisa cada una: [`docs/pruebas.md`](docs/pruebas.md).
- **Cada integrante sube su aporte desde su propia cuenta**, con su rama y su Pull Request.

## Correcciones de la entrega 1

Observaciones de la primera revisión y lo que se hizo para atenderlas.

| #   | Observación                                                                                                                                                         | Corrección                                                                                                                                                                | Dónde verlo                                                                                                                                                                                 |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Los commits estaban muy concentrados en un integrante.                                                                                                              | En la entrega 2 cada integrante sube su aporte desde su propia cuenta, en su propia rama y con Pull Request, para que los aportes individuales se identifiquen en GitHub. | [Pull Requests cerrados](https://github.com/JhonPava/Tura-Limpia-equipo3/pulls?q=is%3Apr+is%3Aclosed) · [Contributors](https://github.com/JhonPava/Tura-Limpia-equipo3/graphs/contributors) |
| 2   | Si al login le faltaba el correo o la contraseña, la API respondía `Required` (en inglés).                                                                          | Ahora responde "Ingresa tu correo y tu contraseña." tanto si el campo no llega como si llega vacío. Se agregó una prueba automática.                                      | [PR #23](https://github.com/JhonPava/Tura-Limpia-equipo3/pull/23)                                                                                                                           |
| 3   | El documento de requerimientos tenía un nombre con errores ("Funcionalesy" y un espacio antes de `.docx`), y los espacios hacían el enlace largo y fácil de romper. | Se renombró a `Requerimientos-Funcionales-Tura-Limpia.docx` y se actualizó el enlace del README.                                                                          | [Documento](Documentacion/Requerimientos-Funcionales-Tura-Limpia.docx)                                                                                                                      |

### Verificaciones que se mantienen

- **Las migraciones funcionan en una base limpia.** Los cambios de base de datos de la entrega 2 van en una migración nueva (`20261125000006_vehiculos_y_licencias.js`) y no se modificaron las de la entrega 1. Se comprobó con `npm run db:reset` y deshaciendo y volviendo a aplicar todas las migraciones ([PR #18](https://github.com/JhonPava/Tura-Limpia-equipo3/pull/18)).
- **El login sigue funcionando y las rutas administrativas están protegidas.** Sin sesión, `/api/dashboard`, `/api/vehiculos` y `/api/conductores` responden 401; un usuario que no es administrador recibe 403. Lo comprueban las pruebas automáticas (`npm test`).

---

## Entrega 1 · Acceso administrativo

|                                   |                                                                                                                                                     |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Equipo**                        | EMPRESA 3                                                                                                                                           |
| **Repositorio**                   | https://github.com/JhonPava/Tura-Limpia-equipo3                                                                                                     |
| **Release semana-1**              | https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-1                                                                               |
| **Evidencia de funcionamiento**   | [Capturas de la entrega 1 (release `semana-1`)](https://github.com/JhonPava/Tura-Limpia-equipo3/tree/semana-1/Evidencias)                           |
| **Instrucciones de verificación** | [Verificar el acceso administrativo](#instrucciones-para-verificar-el-acceso-administrativo)                                                        |
| **Documentación**                 | [Diagrama entidad-relación (MER)](Documentacion/MER.jpeg) · [Requerimientos funcionales](Documentacion/Requerimientos-Funcionales-Tura-Limpia.docx) |

---

## Integrantes

| Integrante                      | Usuario GitHub                                                           | Rol                     |
| ------------------------------- | ------------------------------------------------------------------------ | ----------------------- |
| Wilmer Chamapuro Moya           | [@chamapuromoyawilmer-lang](https://github.com/chamapuromoyawilmer-lang) | Documentación y pruebas |
| Johnathan Javier Lozano Patiño  | [@jonathan35356](https://github.com/jonathan35356)                       | Backend                 |
| Juan Sebastián Salazar Aguirre  | [@Sebastian245675](https://github.com/Sebastian245675)                   | Base de datos y backend |
| Arley Mauricio Camacho Montoya  | [@mauro12351](https://github.com/mauro12351)                             | Documentación y pruebas |
| Karen Julieth Solis Mosquera    | [@KarenSolis3004](https://github.com/KarenSolis3004)                     | Evidencia               |
| Jeison Enrique Solis Valverde   | [@JEIBLEIK3](https://github.com/JEIBLEIK3)                               | Base de datos           |
| Juan Alejandro Roldan Rodríguez | [@jaroldan19](https://github.com/jaroldan19)                             | Evidencia               |
| Jhon Fernando Pava Gonzalez     | [@JhonPava](https://github.com/JhonPava)                                 | Frontend                |
| Duvan Andres Delgado Vergara    | [@Duvan-Vergara1](https://github.com/Duvan-Vergara1)                     | Frontend                |

## Arquitectura

```
 Navegador (administrador)
        │  HTTPS
        ▼
 Frontend · React + Vite ────────────── Vercel
   Páginas: login, dashboard, vehículos, conductores,
   barrios, rutas (con mapa Leaflet), turnos y programación.
   Envía el token en cada petición (Authorization: Bearer).
        │  HTTPS + JSON (VITE_API_URL)
        ▼
 Backend · Node + Express ───────────── Render
   routes/       qué dirección atiende cada endpoint
   middleware/   sesión (JWT + tabla sesiones), rol ADMIN y errores
   controllers/  validaciones (Zod) y lógica de cada módulo
        │  SQL (Knex), conexión cifrada (DATABASE_URL)
        ▼
 Base de datos · PostgreSQL ─────────── Neon
   Tablas creadas por migraciones (backend/db/migrations),
   vista v_programacion_servicio y funciones
   fn_servicios_del_dia y fn_conflictos_programacion.
```

- **El backend decide:** el frontend oculta lo que no se puede hacer, pero las reglas (permisos, datos válidos, duplicados, programación) las revisa siempre el backend.
- **Los indicadores se calculan en la base de datos** en cada consulta, por eso cambian apenas cambian los datos.
- **El mapa** usa Leaflet con mapas de OpenStreetMap (gratis, sin clave). El recorrido de cada ruta se guarda como GeoJSON en `macroruta.trazado` ([detalle](docs/base-de-datos.md)).
- **Despliegue:** ver [Despliegue](#despliegue).


## Tecnologías

Backend propio e independiente con PostgreSQL. No se usan servicios tipo backend-as-a-service (Supabase, Firebase, Atlas): los endpoints, controladores y migraciones están en este repositorio.

| Capa          | Tecnología                                                           |
| ------------- | -------------------------------------------------------------------- |
| Base de datos | PostgreSQL 16                                                        |
| Backend       | Node.js 20+, Express 5, Knex (migraciones y seeds), JWT, bcrypt, Zod |
| Frontend      | React 19, Vite, React Router                                         |
| Pruebas       | `node:test` + Supertest (API)                                        |
| Organización  | GitHub: ramas por funcionalidad, pull requests y releases semanales  |

## Estructura del repositorio

```
Tura-Limpia-equipo3/
├── backend/
│   ├── db/migrations/      # Migraciones: crean la BD desde cero
│   ├── db/seeds/           # Datos mínimos de prueba
│   ├── scripts/            # create-admin.js (administrador inicial)
│   ├── src/
│   │   ├── routes/         # Qué URL atiende cada endpoint (auth, dashboard, vehículos, conductores, barrios, rutas, turnos, programación)
│   │   ├── controllers/    # Lógica y validaciones de cada endpoint
│   │   └── middleware/     # Autenticación, permisos y errores
│   ├── test/               # Pruebas de los endpoints
│   └── knexfile.js
├── frontend/
│   └── src/
│       ├── pages/          # Login, dashboard, vehículos, conductores, barrios, rutas (con mapa), turnos y programación
│       └── components/     # Piezas comunes (formularios, panel, confirmación)
├── docs/                   # API, ejemplos, base de datos, pruebas, video y estado final
├── Documentacion/          # MER y requerimientos funcionales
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

Son 81 pruebas: autenticación y permisos, dashboard, vehículos, conductores, barrios, rutas, turnos, programación y dos flujos completos. Qué revisa cada archivo: [`docs/pruebas.md`](docs/pruebas.md).

---

## Usuarios de prueba

Los crea `npm run db:seed`:

| Correo                   | Contraseña     | Rol              | Para qué sirve                                              |
| ------------------------ | -------------- | ---------------- | ----------------------------------------------------------- |
| `admin@turalimpia.co`    | `Admin123*`    | ADMIN            | Entrar al panel                                             |
| `operador@turalimpia.co` | `Operador123*` | OPERADOR         | Comprobar que alguien sin rol de administrador **no** entra |
| `inactivo@turalimpia.co` | `Inactivo123*` | ADMIN (inactivo) | Comprobar el mensaje de cuenta desactivada                  |

> Estas credenciales son solo para desarrollo local. Las del entorno público se envían por Teams.

---

## Instrucciones para verificar el acceso administrativo

Con backend y frontend corriendo y los datos de prueba cargados:

| #   | Paso                                                              | Resultado esperado                                                               |
| --- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| 1   | Abrir <http://localhost:5173/dashboard> sin haber iniciado sesión | Redirige a `/login`                                                              |
| 2   | Ingresar `admin@turalimpia.co` con una contraseña equivocada      | Mensaje: **"Correo o contraseña incorrectos."**                                  |
| 3   | Dejar los campos vacíos y pulsar _Ingresar_                       | Mensaje: **"Ingresa tu correo y tu contraseña."**                                |
| 4   | Ingresar con `operador@turalimpia.co` / `Operador123*`            | Mensaje: **"Esta cuenta no tiene permisos de administrador."**                   |
| 5   | Ingresar con `inactivo@turalimpia.co` / `Inactivo123*`            | Mensaje: **"Tu cuenta está desactivada. Contacta al administrador."**            |
| 6   | Ingresar con `admin@turalimpia.co` / `Admin123*`                  | Abre el dashboard con accesos a **Vehículos, Conductores, Rutas y Programación** |
| 7   | Recargar la página                                                | La sesión se mantiene                                                            |
| 8   | Pulsar _Cerrar sesión_                                            | Vuelve al login con "Cerraste sesión correctamente."                             |
| 9   | Intentar abrir `/dashboard` otra vez                              | Redirige a `/login`                                                              |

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

## Instrucciones para verificar la entrega 2

Con el backend y el frontend encendidos y los datos de prueba cargados (`npm run db:reset`), inicia sesión como `admin@turalimpia.co` / `Admin123*`:

1. **Dashboard:** muestra 6 vehículos (2 disponibles, 2 en mantenimiento) y 4 conductores (2 activos). Los números salen de la base de datos.
2. **Vehículos → Registrar vehículo:** envía el formulario vacío y aparece un mensaje debajo de cada campo. Registra uno con la placa `TLP101` (o `tlp-101`) y aparece "Ya existe un vehículo con esa placa.". Con una placa nueva se registra.
3. Desde el detalle del vehículo, **edita** su estado operativo y luego **desactívalo**: deja de salir en la lista (salvo con "Ver desactivados") y en el dashboard.
4. **Conductores → Registrar conductor:** el documento `1100000002` y la licencia `C2-1100000002` ya existen y se rechazan. Con datos nuevos se registra con su categoría y vencimiento de licencia.
5. **Edita** el estado del conductor (activo o suspendido) y **desactívalo**: pasa a la pestaña "Desactivados".
6. Vuelve al **dashboard**: los indicadores cambiaron con lo que registraste y desactivaste.
7. **Backend:** `npm test` ejecuta las pruebas de autenticación, dashboard, vehículos y conductores. Para probar cada endpoint a mano: [`docs/ejemplos-api.http`](docs/ejemplos-api.http).

---

## Cómo funciona la sesión

1. `POST /api/auth/login` comprueba la contraseña con **bcrypt**. Si es correcta, crea una fila en la tabla `sesiones` y devuelve un **JWT** firmado que lleva el id de esa sesión.
2. El frontend guarda el token y lo envía en cada petición: `Authorization: Bearer <token>`.
3. El middleware `requiereAutenticacion` valida la firma y la expiración del token, y además confirma en la base de datos que la sesión sigue abierta y el usuario sigue activo.
4. El middleware `requiereRol('ADMIN')` bloquea con **403** a quien no sea administrador.
5. `POST /api/auth/logout` marca la sesión como cerrada, así que ese token deja de servir aunque no haya expirado.

El frontend también protege las páginas (`RutaProtegida`), pero quien decide de verdad es siempre el backend.


## Endpoints

Todos, salvo `health` y `login`, requieren la sesión de un administrador. Campos, reglas, ejemplos de respuesta y códigos de error: [`docs/API.md`](docs/API.md). Para probarlos desde VS Code (extensión REST Client): [`docs/ejemplos-api.http`](docs/ejemplos-api.http).

| Módulo | Endpoints |
|---|---|
| Salud | `GET /api/health` |
| Sesión | `POST /api/auth/login` · `GET /api/auth/me` · `POST /api/auth/logout` |
| Dashboard | `GET /api/dashboard` (indicadores) · `GET /api/dashboard/servicios` (servicios del día, con filtros) |
| Vehículos | `GET` `POST /api/vehiculos` · `GET` `PUT /api/vehiculos/:id` · `PATCH /api/vehiculos/:id/desactivar` |
| Conductores | `GET` `POST /api/conductores` · `GET` `PUT /api/conductores/:id` · `PATCH /api/conductores/:id/desactivar` |
| Barrios | `GET` `POST /api/barrios` · `GET` `PUT /api/barrios/:id` |
| Rutas | `GET` `POST /api/rutas` · `GET` `PUT /api/rutas/:id` · `PATCH /api/rutas/:id/suspender` · `PATCH /api/rutas/:id/activar` · `PUT /api/rutas/:id/trazado` |
| Turnos | `GET` `POST /api/turnos` · `GET` `PUT /api/turnos/:id` |
| Programación | `GET` `POST /api/programaciones` · `GET` `PUT /api/programaciones/:id` · `PATCH /api/programaciones/:id/desactivar` · `PATCH /api/programaciones/:id/activar` · `PATCH /api/programaciones/:id/cancelar` |

Los errores tienen siempre el mismo formato: `{ "error": { "codigo": "...", "mensaje": "...", "detalles": { ... } } }`.

## Variables de entorno

**backend/.env**

| Variable | Descripción | En la versión pública (Render) |
|---|---|---|
| `DATABASE_URL` | Conexión a PostgreSQL | Cadena de conexión de Neon (secreta) |
| `DATABASE_SSL` | `true` si la base de datos está en la nube | `true` |
| `PORT` | Puerto del backend (4000 por defecto) | Lo pone Render |
| `JWT_SECRET` | Clave para firmar los tokens. **En producción, una cadena larga y aleatoria** | Generada por Render (secreta) |
| `JWT_EXPIRES_IN` | Duración de la sesión | `8h` |
| `CORS_ORIGIN` | URL exacta del frontend, **sin barra al final**. Si está vacía, acepta peticiones de cualquier página | `https://tura-limpia-equipo3.vercel.app` |
| `ADMIN_NOMBRE`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Datos del administrador inicial (los usan `npm run db:seed` y `npm run create-admin`) | Contraseña propia de producción (secreta) |

**frontend/.env**

| Variable | Descripción | En la versión pública (Vercel) |
|---|---|---|
| `VITE_API_URL` | URL del backend, sin `/api` ni barra final | `https://tura-limpia-equipo3.onrender.com` |

Los archivos `.env` **no se suben a GitHub** (están en `.gitignore`). En la nube se configuran en el panel del proveedor.

---

## Evidencia de la entrega 4

Capturas tomadas en la **versión pública**: https://tura-limpia-equipo3.vercel.app · Video de demostración: [`docs/video-demostracion.md`](docs/video-demostracion.md)

### Turnos

| | |
|---|---|
| **1. Lista de turnos** con su horario y cuántas programaciones los usan. | ![Lista de turnos](Evidencias/entrega-4/turnos-01-lista.png) |
| **2. Crear turno** con hora de inicio y fin. | ![Crear turno](Evidencias/entrega-4/turnos-02-crear.png) |
| **3. Turno en uso**: no se puede desactivar un turno que usan programaciones activas. | ![Turno en uso](Evidencias/entrega-4/turnos-03-en-uso.png) |

### Programación del servicio

| | |
|---|---|
| **1. Lista de programaciones** con ruta, vehículo, conductor, turno, días y vigencia; filtros. | ![Lista de programaciones](Evidencias/entrega-4/programacion-01-lista.png) |
| **2. Formulario**: rutas suspendidas o sin recorrido, vehículos en mantenimiento y conductores inactivos aparecen deshabilitados con el motivo. | ![Formulario](Evidencias/entrega-4/programacion-02-formulario.png) |
| **3. Errores del formulario.** | ![Errores](Evidencias/entrega-4/programacion-03-errores.png) |
| **4. Conflicto**: el vehículo o el conductor ya están programados en el mismo turno y días. | ![Conflicto](Evidencias/entrega-4/programacion-04-conflicto.png) |
| **5. Programación guardada**, con su detalle. | ![Detalle](Evidencias/entrega-4/programacion-05-detalle.png) |
| **6. Desactivada**: deja de salir en los servicios del día. | ![Desactivada](Evidencias/entrega-4/programacion-06-desactivada.png) |
| **7. Cancelada**: queda como historial. | ![Cancelada](Evidencias/entrega-4/programacion-07-cancelada.png) |

### Dashboard final

| | |
|---|---|
| **1. Servicios del día**: ruta, conductor, vehículo, horario y estado. | ![Servicios del día](Evidencias/entrega-4/dashboard-01-servicios-del-dia.png) |
| **2. Filtros** por fecha, ruta, conductor y vehículo. | ![Filtros](Evidencias/entrega-4/dashboard-02-filtros.png) |
| **3. Desde un servicio se abre el mapa del recorrido.** | ![Mapa desde el dashboard](Evidencias/entrega-4/dashboard-03-mapa-del-recorrido.png) |

---

## Evidencia de la entrega 3

Capturas tomadas en la **versión pública**: https://tura-limpia-equipo3.vercel.app

### Rutas

|                                                                                                                |                                                                                 |
| -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **1. Lista de rutas** con sus barrios, si tienen recorrido y su estado; filtros por estado y tipo de servicio. | ![Lista de rutas](Evidencias/entrega-3/rutas-01-lista.png)                      |
| **2. Errores del formulario**: al crear una ruta vacía, cada campo muestra su mensaje.                         | ![Errores del formulario](Evidencias/entrega-3/rutas-02-errores-formulario.png) |
| **3. Crear ruta** con nombre, descripción, tipo de servicio y los barrios en el orden del recorrido.           | ![Crear ruta](Evidencias/entrega-3/rutas-03-crear.png)                          |
| **4. Ruta creada**: queda activa y muestra sus datos y barrios.                                                | ![Ruta creada](Evidencias/entrega-3/rutas-04-creada.png)                        |
| **5. Editar**: cambio de la descripción y del orden de los barrios.                                            | ![Ruta editada](Evidencias/entrega-3/rutas-05-editar.png)                       |
| **6. Suspender** pide confirmación.                                                                            | ![Confirmar suspender](Evidencias/entrega-3/rutas-06-suspender-confirmar.png)   |
| **7. Ruta suspendida.**                                                                                        | ![Ruta suspendida](Evidencias/entrega-3/rutas-07-suspendida.png)                |
| **8. Ruta activada otra vez.**                                                                                 | ![Ruta activada](Evidencias/entrega-3/rutas-08-activada.png)                    |

### Mapa del recorrido

|                                                                          |                                                                              |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| **1. Ruta sin recorrido**: el mapa aparece centrado en Buenaventura.     | ![Ruta sin recorrido](Evidencias/entrega-3/mapa-01-sin-recorrido.png)        |
| **2. Dibujando el recorrido**: los puntos se marcan del inicio al final. | ![Dibujando el recorrido](Evidencias/entrega-3/mapa-02-dibujando.png)        |
| **3. Recorrido guardado.**                                               | ![Recorrido guardado](Evidencias/entrega-3/mapa-03-guardado.png)             |
| **4. Al recargar la página (F5)** el recorrido se reconstruye igual.     | ![Recorrido al recargar](Evidencias/entrega-3/mapa-04-al-recargar.png)       |
| **5. En la lista de rutas** la ruta ya aparece con su recorrido.         | ![Lista con recorrido](Evidencias/entrega-3/mapa-05-lista-con-recorrido.png) |

### Barrios

| | |
|---|---|
| **1. Lista de barrios** con su comuna, cuántas rutas pasan por cada uno y su estado. | ![Lista de barrios](Evidencias/entrega-3/barrios-01-lista.png) |
| **2. Registrar barrio.** | ![Registrar barrio](Evidencias/entrega-3/barrios-02-registrar.png) |
| **3. Barrio repetido**: no se puede registrar dos veces el mismo barrio en la misma comuna. | ![Barrio repetido](Evidencias/entrega-3/barrios-03-repetido.png) |
| **4. Editar barrio** (nombre, comuna y estado). | ![Editar barrio](Evidencias/entrega-3/barrios-04-editar.png) |

### Dashboard con rutas

| | |
|---|---|
| **1. Indicadores de rutas**: total, activas y suspendidas, con acceso al módulo de rutas. | ![Dashboard con rutas](Evidencias/entrega-3/dashboard-01-rutas.png) |
| **2. Después de suspender una ruta**: sube el número de suspendidas y baja el de activas. | ![Dashboard después de suspender](Evidencias/entrega-3/dashboard-02-despues-de-suspender.png) |

### Versión pública

| | |
|---|---|
| **1. El backend publicado responde** y está conectado a la base de datos. | ![Estado del backend](Evidencias/entrega-3/despliegue-01-health.png) |
| **2. Login en la URL pública** con el administrador de producción. | ![Login en producción](Evidencias/entrega-3/despliegue-02-login-produccion.png) |
| **3. Los datos se conservan**: después de recargar y volver a iniciar sesión, siguen las rutas y barrios registrados. | ![Datos al recargar](Evidencias/entrega-3/despliegue-03-datos-al-recargar.png) |
| **4. Sin secretos en GitHub**: no hay archivos `.env` ni contraseñas de producción en el repositorio. | ![Sin secretos](Evidencias/entrega-3/despliegue-04-sin-secretos.png) |

## Evidencia de la entrega 2

Capturas del sistema funcionando. Las capturas de la entrega 1 están en el release `semana-1` (ver [Evidencia de funcionamiento](#evidencia-de-funcionamiento)).

### Vehículos

|                                                                                  |                                                               |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| **1. Lista de vehículos** con su estado operativo, búsqueda y filtros.           | ![Lista de vehículos](Evidencias/lista%20de%20vehiculos.jpeg) |
| **2. Errores del formulario**: al enviarlo vacío, cada campo muestra su mensaje. | ![Errores del formulario](Evidencias/errores-formulario.png)  |
| **3. Placa repetida**: no se puede registrar otro vehículo con la placa TLP105.  | ![Placa repetida](Evidencias/placa-duplicada.png)             |
| **4. Vehículo TLP105 registrado** y consultado en su detalle.                    | ![Vehículo registrado](Evidencias/vehiculo-registrado.png)    |
| **5. Editar**: se cambió la capacidad de 9 a 10 toneladas.                       | ![Vehículo editado](Evidencias/edicion-guardada.png)          |
| **6. Desactivar**: el vehículo no se borra, queda marcado como desactivado.      | ![Vehículo desactivado](Evidencias/vehiculo-desactivado.png)  |

### Dashboard: los indicadores cambian con los datos

|                                                                                           |                                                                      |
| ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| **1. Antes**: 3 vehículos en la flota, 1 disponible y 1 en mantenimiento.                 | ![Dashboard antes](Evidencias/dashboard-antes.png)                   |
| **2. Después de registrar el vehículo TLP105 (disponible)**: 4 vehículos y 2 disponibles. | ![Dashboard después de registrar](Evidencias/-dashboard-despues.png) |

### Conductores

|                                                                                  |                                                                             |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **1. Lista de conductores** con pestañas por estado y búsqueda.                  | ![Lista de conductores](Evidencias/01-lista-conductores.png)                |
| **2. Errores del formulario**: al enviarlo vacío, cada campo muestra su mensaje. | ![Errores del formulario](Evidencias/02-errores-formulario-conductores.png) |
| **3. Documento repetido.**                                                       | ![Documento repetido](Evidencias/03-documento-repetido-conductores.png)     |
| **4. Número de licencia repetido** (también si se escribe en minúsculas).        | ![Licencia repetida](Evidencias/04-licencia-repetida-conductores.png)       |
| **5. Conductor registrado** con categoría y vencimiento de la licencia.          | ![Conductor registrado](Evidencias/05-registrado-conductores.png)           |
| **6. Editar**: cambio de estado a suspendido.                                    | ![Editar estado](Evidencias/06-editar-estado-conductores.png)               |
| **7. Conductor suspendido.**                                                     | ![Conductor suspendido](Evidencias/07-suspendido-conductores.png)           |
| **8. Desactivar** pide confirmación.                                             | ![Confirmar desactivar](Evidencias/08-confirmar-desactivar-conductores.png) |
| **9. Conductor desactivado**: no se borra, pasa a estado inactivo.               | ![Conductor desactivado](Evidencias/09-desactivado-conductores.png)         |
| **10. Pestaña de desactivados.**                                                 | ![Pestaña desactivados](Evidencias/10-pestana-desactivados-conductores.png) |
| **11. Pestaña de activos.**                                                      | ![Pestaña activos](Evidencias/11-pestana-activos-conductores.png)           |
| **12. Dashboard** con el total de conductores y los activos.                     | ![Dashboard de conductores](Evidencias/12-dashboard-conductores.png)        |

### Login y rutas protegidas

|                                                                             |                                                                              |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **1. Un usuario que no es administrador no puede entrar.**                  | ![Usuario sin permisos](Evidencias/01-acceso-login-usuario-sin-permisos.png) |
| **2. El administrador entra al panel.**                                     | ![Login del administrador](Evidencias/02-acceso-login-administrador.png)     |
| **3. Sin sesión (o con un token falso) las rutas del panel responden 401.** | ![Rutas protegidas](Evidencias/03-acceso-rutas-protegidas-sin-sesion.png)    |

### Base de datos y pruebas automáticas

|                                                                        |                                                                             |
| ---------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **1. Las 6 migraciones funcionan en una base de datos nueva y vacía.** | ![Migraciones en base limpia](Evidencias/01-BD-migraciones-base-limpia.png) |
| **2. Las 21 pruebas automáticas del backend pasan** (`npm test`).      | ![Pruebas automáticas](Evidencias/02-BD-pruebas-automaticas.png)            |

## Evidencia de funcionamiento

Las capturas de la entrega 1 (inicio de sesión, credenciales incorrectas, usuario sin permisos, dashboard, acceso a un módulo y cierre de sesión) quedaron guardadas en el release `semana-1`: [ver las capturas de la entrega 1](https://github.com/JhonPava/Tura-Limpia-equipo3/tree/semana-1/Evidencias).

Las capturas de las entregas 2, 3 y 4 están en [Evidencia de la entrega 4](#evidencia-de-la-entrega-4), [Evidencia de la entrega 3](#evidencia-de-la-entrega-3) y [Evidencia de la entrega 2](#evidencia-de-la-entrega-2).

---

## Despliegue

La aplicación está publicada con servicios gratuitos. El backend, los controladores y las migraciones son propios (están en este repositorio); en la nube solo se aloja.

| Parte                    | Servicio                              | Dirección                                |
| ------------------------ | ------------------------------------- | ---------------------------------------- |
| Frontend (React)         | **Vercel**                            | https://tura-limpia-equipo3.vercel.app   |
| Backend (Node + Express) | **Render** (Web Service, plan gratis) | https://tura-limpia-equipo3.onrender.com |
| Base de datos            | **Neon** (PostgreSQL alojado)         | Solo la usa el backend                   |

**Cómo está configurado**

- **Render:** directorio raíz `backend`; build `npm ci && npm run db:migrate` (así cada versión nueva aplica sus migraciones); inicio `npm start`. Los datos de prueba se cargaron **una sola vez**, en el primer despliegue.
- **Vercel:** directorio raíz `frontend`, preset Vite, variable `VITE_API_URL` con la URL del backend. El archivo `vercel.json` hace que las rutas de React funcionen al recargar.
- **Variables secretas** (`DATABASE_URL`, `JWT_SECRET`, `ADMIN_PASSWORD`) configuradas en el panel de Render, **nunca en GitHub**. `CORS_ORIGIN` tiene la URL exacta de Vercel (sin barra al final), para que el backend solo acepte peticiones de la aplicación.
- **Actualizaciones automáticas:** cada vez que se une un Pull Request a `main`, Render y Vercel vuelven a publicar la aplicación.
- **Plan gratis de Render:** si nadie usa el backend durante 15 minutos se pone en pausa, y la primera petición después tarda cerca de un minuto en responder.

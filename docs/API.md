# API de Tura Limpia · Entrega 4 (final)

Documentación de todos los endpoints del backend: autenticación, dashboard, vehículos, conductores, barrios, rutas, turnos y programación del servicio.

- **URL base pública:** `https://tura-limpia-equipo3.onrender.com` (la primera petición puede tardar cerca de un minuto si el servidor estaba dormido)
- **URL base en local:** `http://localhost:4000`
- **Formato:** JSON en el cuerpo de las peticiones y de las respuestas (`Content-Type: application/json`).
- **Ejemplos listos para ejecutar:** [`ejemplos-api.http`](ejemplos-api.http)

## Contenido

1. [Autenticación y sesión](#1-autenticación-y-sesión)
2. [Formato de los errores](#2-formato-de-los-errores)
3. [Salud del servicio](#3-salud-del-servicio)
4. [Autenticación (`/api/auth`)](#4-autenticación-apiauth)
5. [Dashboard (`/api/dashboard`)](#5-dashboard-apidashboard)
6. [Vehículos (`/api/vehiculos`)](#6-vehículos-apivehiculos)
7. [Conductores (`/api/conductores`)](#7-conductores-apiconductores)
8. [Barrios (`/api/barrios`)](#8-barrios-apibarrios)
9. [Rutas (`/api/rutas`)](#9-rutas-apirutas)
10. [Turnos (`/api/turnos`)](#10-turnos-apiturnos)
11. [Programación del servicio (`/api/programaciones`)](#11-programación-del-servicio-apiprogramaciones)
12. [Resumen de códigos de error](#12-resumen-de-códigos-de-error)

---

## 1. Autenticación y sesión

1. El administrador inicia sesión con `POST /api/auth/login` y recibe un **token**.
2. En cada petición protegida se envía el token en la cabecera:
   ```
   Authorization: Bearer <token>
   ```
3. Cada inicio de sesión crea una fila en la tabla `sesiones`. El token es válido mientras esa sesión no esté cerrada ni vencida (8 horas por defecto, `JWT_EXPIRES_IN`) y la cuenta siga activa.
4. `POST /api/auth/logout` cierra la sesión: desde ese momento el mismo token responde 401.

**Niveles de acceso**

| Acceso | Qué se necesita |
|---|---|
| Público | Nada |
| Autenticado | Token de una sesión abierta |
| Solo ADMIN | Token de una sesión abierta de un usuario con rol `ADMIN` |

Solo el administrador puede iniciar sesión en el panel: un usuario sin rol `ADMIN` recibe 403 al intentarlo.

---

## 2. Formato de los errores

Todos los errores tienen la misma forma:

```json
{
  "error": {
    "codigo": "DATOS_INVALIDOS",
    "mensaje": "La placa es obligatoria.",
    "detalles": {
      "placa": ["La placa es obligatoria."],
      "capacidadTon": ["La capacidad es obligatoria."]
    }
  }
}
```

| Campo | Qué es |
|---|---|
| `codigo` | Identificador fijo del error, para que el frontend sepa qué pasó |
| `mensaje` | Texto en español para mostrar al usuario |
| `detalles` | Solo en errores de formulario (400 y 409): los mensajes de **cada campo**, para mostrarlos debajo de ese campo |

Los errores 500 no muestran detalles internos: responden `ERROR_INTERNO`.

---

## 3. Salud del servicio

### `GET /api/health` · Público

Indica si el backend está encendido y conectado a PostgreSQL.

```json
{ "estado": "ok", "baseDatos": "conectada" }
```

---

## 4. Autenticación (`/api/auth`)

| Método | Ruta | Acceso | Qué hace |
|---|---|---|---|
| POST | `/api/auth/login` | Público | Inicia sesión |
| GET | `/api/auth/me` | Autenticado | Devuelve el usuario de la sesión |
| POST | `/api/auth/logout` | Autenticado | Cierra la sesión |

### `POST /api/auth/login`

**Cuerpo**

```json
{ "email": "admin@turalimpia.co", "password": "Admin123*" }
```

**Respuesta 200**

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "expiraEn": "2026-11-29T06:49:15.082Z",
  "usuario": {
    "idUsuario": 1,
    "correo": "admin@turalimpia.co",
    "nombreUsuario": "admin",
    "nombre": "Administrador General",
    "roles": ["ADMIN"]
  }
}
```

**Errores**

| Estado | Código | Mensaje |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | "Ingresa tu correo y tu contraseña." (falta un campo o está vacío) · "Correo electrónico no válido." |
| 401 | `CREDENCIALES_INVALIDAS` | "Correo o contraseña incorrectos." |
| 403 | `CUENTA_DESACTIVADA` | "Tu cuenta está desactivada. Contacta al administrador." |
| 403 | `SIN_PERMISOS` | "Esta cuenta no tiene permisos de administrador." |

### `GET /api/auth/me`

**Respuesta 200:** `{ "usuario": { ... } }`, con los mismos datos del usuario que devuelve el login.

### `POST /api/auth/logout`

**Respuesta 200**

```json
{ "mensaje": "Cerraste sesión correctamente." }
```

---

## 5. Dashboard (`/api/dashboard`)

### `GET /api/dashboard` · Solo ADMIN

Devuelve los indicadores del panel. **Se calculan en la base de datos en cada consulta**, así que cambian apenas se registra, edita o desactiva un vehículo o un conductor, o se suspende o activa una ruta.

**Respuesta 200**

```json
{
  "usuario": { "idUsuario": 1, "nombre": "Administrador General", "roles": ["ADMIN"], "...": "..." },
  "vehiculos": { "total": 6, "disponibles": 2, "mantenimiento": 2 },
  "conductores": { "total": 4, "activos": 2 },
  "rutas": { "total": 5, "activas": 4, "suspendidas": 1 },
  "programacion": { "activas": 3, "rutasProgramadas": 3, "serviciosHoy": 2 },
  "modulos": [
    { "nombre": "Vehículos", "ruta": "/vehiculos", "total": 6 },
    { "nombre": "Conductores", "ruta": "/conductores", "total": 4 },
    { "nombre": "Rutas", "ruta": "/rutas", "total": 5 },
    { "nombre": "Programación", "ruta": "/programacion", "total": 3 }
  ]
}
```

| Indicador | Cómo se cuenta |
|---|---|
| `vehiculos.total` | Vehículos que no están desactivados |
| `vehiculos.disponibles` | De esos, los que están en estado `DISPONIBLE` |
| `vehiculos.mantenimiento` | De esos, los que están en estado `MANTENIMIENTO` |
| `conductores.total` | Todos los conductores registrados |
| `conductores.activos` | Los conductores en estado `ACTIVO` |
| `rutas.total` | Rutas que no están dadas de baja (`INACTIVA`) |
| `rutas.activas` | De esas, las que están en estado `ACTIVA` |
| `rutas.suspendidas` | De esas, las que están en estado `SUSPENDIDA` |
| `programacion.activas` | Programaciones en estado `ACTIVA` (también es el total del módulo Programación) |
| `programacion.rutasProgramadas` | Rutas distintas que tienen al menos una programación `ACTIVA` |
| `programacion.serviciosHoy` | Servicios que salen hoy (fecha de Colombia) |

Los números del ejemplo son los que da la base con los datos de prueba (`npm run db:reset`).

### `GET /api/dashboard/servicios` · Solo ADMIN

Los **servicios de un día**: las programaciones activas que salen esa fecha (vigentes y con ese día de la semana), con ruta, vehículo, conductor, horario y estado, ordenados por hora de inicio. Usa la función `fn_servicios_del_dia` de la base de datos.

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `fecha` | `?fecha=2026-12-15` | Día a consultar (`AAAA-MM-DD`). Sin fecha, **hoy en Colombia** |
| `idRuta`, `idVehiculo`, `idConductor` | `?idConductor=1` | Solo los servicios de esa ruta, vehículo o conductor |

**Respuesta 200 (martes 15 de diciembre, datos de prueba; se muestra un servicio de los dos)**

```json
{
  "fecha": "2026-12-15",
  "esHoy": false,
  "resumen": { "servicios": 2, "rutas": 2, "vehiculos": 2, "conductores": 2 },
  "servicios": [
    {
      "idProgramacion": 1,
      "ruta": { "idRuta": 1, "nombre": "Barrido Centro y Puertos", "tipoServicio": "BARRIDO", "estado": "ACTIVA", "tieneTrazado": true },
      "vehiculo": { "idVehiculo": 1, "placa": "TLP101", "estadoOperativo": "EN_SERVICIO" },
      "conductor": { "idConductor": 1, "nombre": "Carlos Rivas", "estado": "ACTIVO" },
      "turno": { "idTurno": 1, "nombre": "MAÑANA", "horaInicio": "06:00", "horaFin": "14:00" },
      "estado": "PROGRAMADO",
      "alertas": []
    }
  ]
}
```

| `estado` | Cuándo |
|---|---|
| `PENDIENTE` | Es hoy y todavía no empieza el turno |
| `EN_CURSO` | Es hoy y el turno ya empezó y no ha terminado (un turno de noche sigue en curso pasada la medianoche) |
| `TERMINADO` | Es hoy y el turno ya terminó |
| `PROGRAMADO` | La fecha no es hoy |

`alertas` funciona igual que en la programación (ver [sección 11](#11-programación-del-servicio-apiprogramaciones)). Una fecha mal escrita o que no existe responde 400 `DATOS_INVALIDOS`.


---

## 6. Vehículos (`/api/vehiculos`)

Todas las rutas son **solo para ADMIN**.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/vehiculos` | Lista los vehículos | 200 `{ vehiculos: [...] }` |
| POST | `/api/vehiculos` | Registra un vehículo | 201 `{ vehiculo }` |
| GET | `/api/vehiculos/:id` | Consulta un vehículo | 200 `{ vehiculo }` |
| PUT | `/api/vehiculos/:id` | Edita un vehículo | 200 `{ vehiculo }` |
| PATCH | `/api/vehiculos/:id/desactivar` | Desactiva un vehículo | 200 `{ vehiculo }` |

### Campos de un vehículo

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `placa` | texto | Sí | 3 letras y 3 números (ABC123). Se guarda en mayúsculas y sin espacios ni guiones: "tlp-101" queda "TLP101". **No se puede repetir.** |
| `numInterno` | texto | Sí | Máximo 20 caracteres. Se guarda en mayúsculas. **No se puede repetir.** |
| `tipo` | texto | Sí | Máximo 30 caracteres. El panel usa: COMPACTADOR, VOLQUETA, BARREDORA, MINICARGADOR, CAMION |
| `marca` | texto | Sí | Máximo 50 caracteres |
| `modelo` | texto | Sí | Máximo 50 caracteres |
| `capacidadTon` | número | Sí | Mayor que 0, máximo 999.99, hasta 2 decimales. Acepta `14` o `"14.5"` |
| `fechaAdquisicion` | fecha | No | Formato `AAAA-MM-DD` y que exista en el calendario. Vacío o `null` = sin fecha |
| `estadoOperativo` | texto | No | `DISPONIBLE` (por defecto), `EN_SERVICIO`, `MANTENIMIENTO` o `FUERA_SERVICIO` |

La respuesta trae además `idVehiculo` y `activo` (`false` si fue desactivado).

### `GET /api/vehiculos`

Por defecto lista **solo los vehículos activos**, ordenados por placa.

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `buscar` | `?buscar=hino` | Busca en placa, número interno, tipo, marca y modelo |
| `estadoOperativo` | `?estadoOperativo=MANTENIMIENTO` | Filtra por estado operativo |
| `incluirInactivos` | `?incluirInactivos=true` | Incluye los desactivados |

**Respuesta 200**

```json
{
  "vehiculos": [
    {
      "idVehiculo": 2,
      "placa": "TLP102",
      "numInterno": "V-02",
      "tipo": "COMPACTADOR",
      "marca": "Hino",
      "modelo": "500 2023",
      "capacidadTon": 12,
      "fechaAdquisicion": "2023-07-01",
      "estadoOperativo": "DISPONIBLE",
      "activo": true
    }
  ]
}
```

### `POST /api/vehiculos`

**Cuerpo**

```json
{
  "placa": "kwt-450",
  "numInterno": "V-70",
  "tipo": "VOLQUETA",
  "marca": "Kenworth",
  "modelo": "T370 2024",
  "capacidadTon": 14,
  "fechaAdquisicion": "2024-08-12"
}
```

**Respuesta 201**

```json
{
  "vehiculo": {
    "idVehiculo": 8,
    "placa": "KWT450",
    "numInterno": "V-70",
    "tipo": "VOLQUETA",
    "marca": "Kenworth",
    "modelo": "T370 2024",
    "capacidadTon": 14,
    "fechaAdquisicion": "2024-08-12",
    "estadoOperativo": "DISPONIBLE",
    "activo": true
  }
}
```

### `PUT /api/vehiculos/:id`

Se envían **todos los campos**, con los mismos datos y reglas de `POST`. Un vehículo desactivado no se puede editar.

### `PATCH /api/vehiculos/:id/desactivar`

No borra el vehículo: lo marca como desactivado (`activo: false`). Deja de aparecer en la lista y en el dashboard, pero se conserva su historial. No lleva cuerpo.

### Errores de vehículos

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo o tiene un formato inválido (mensajes por campo en `detalles`) |
| 404 | `VEHICULO_NO_ENCONTRADO` | El id no existe o no es un número |
| 409 | `VEHICULO_DUPLICADO` | La placa o el número interno ya existen (en `detalles` dice cuál) |
| 409 | `VEHICULO_DESACTIVADO` | Se intenta editar un vehículo desactivado |
| 409 | `VEHICULO_YA_DESACTIVADO` | Se intenta desactivar un vehículo que ya lo estaba |

Ejemplo de placa repetida:

```json
{
  "error": {
    "codigo": "VEHICULO_DUPLICADO",
    "mensaje": "Ya existe un vehículo con esa placa.",
    "detalles": { "placa": ["Ya existe un vehículo con esa placa."] }
  }
}
```

---

## 7. Conductores (`/api/conductores`)

Todas las rutas son **solo para ADMIN**.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/conductores` | Lista los conductores | 200 `{ conductores: [...] }` |
| POST | `/api/conductores` | Registra un conductor | 201 `{ conductor }` |
| GET | `/api/conductores/:id` | Consulta un conductor | 200 `{ conductor }` |
| PUT | `/api/conductores/:id` | Edita un conductor | 200 `{ conductor }` |
| PATCH | `/api/conductores/:id/desactivar` | Desactiva un conductor | 200 `{ conductor }` |

**Cómo se guarda:** según el MER, los datos personales del conductor están en `usuario`, que tiene un `perfil` con rol CONDUCTOR, que es un `trabajador`, que es un `conductor` (licencia). El teléfono va en `usuario_telefono`. Registrar y editar escriben en todas esas tablas dentro de **una sola transacción**: si algo falla, no se guarda nada a medias.

### Campos de un conductor

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `nombres` | texto | Sí | Máximo 100 caracteres |
| `apellidos` | texto | Sí | Máximo 100 caracteres |
| `documento` | texto | Sí | Solo números, entre 5 y 15 dígitos. **No se puede repetir.** |
| `correo` | texto | Sí | Correo válido. Se guarda en minúsculas. **No se puede repetir.** |
| `telefono` | texto | No | Entre 7 y 15 números (puede empezar con `+`) |
| `numLicencia` | texto | Sí | Máximo 30 caracteres. Se guarda en mayúsculas. **No se puede repetir.** |
| `categoriaLicencia` | texto | Sí | `A1`, `A2`, `B1`, `B2`, `B3`, `C1`, `C2` o `C3` |
| `vencimientoLicencia` | fecha | Sí | Formato `AAAA-MM-DD` y que exista en el calendario |
| `estado` | texto | Solo al editar | `ACTIVO` (por defecto) o `SUSPENDIDO`. Al registrar, el conductor queda `ACTIVO` |

La respuesta trae además:

| Campo | Qué es |
|---|---|
| `idConductor`, `idUsuario` | Identificadores |
| `nombreCompleto` | Nombres y apellidos juntos |
| `licenciaVencida` | `true` si la fecha de vencimiento ya pasó |
| `estado` | `ACTIVO`, `SUSPENDIDO` o `INACTIVO` (desactivado) |
| `activo` | `false` solo si el conductor fue desactivado (estado `INACTIVO`) |

> **Ojo:** un conductor `SUSPENDIDO` sigue con `activo: true` (no está desactivado), pero el dashboard **no** lo cuenta en `conductores.activos`, porque ahí solo cuentan los de estado `ACTIVO`.

### `GET /api/conductores`

Por defecto **no muestra los desactivados** (estado `INACTIVO`). Ordena por apellidos y nombres.

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `buscar` | `?buscar=valencia` | Busca en nombre completo, documento y número de licencia |
| `estado` | `?estado=SUSPENDIDO` | Filtra por estado (`ACTIVO`, `SUSPENDIDO` o `INACTIVO`) |
| `incluirInactivos` | `?incluirInactivos=true` | Incluye los desactivados |

### `POST /api/conductores`

**Cuerpo**

```json
{
  "nombres": "Rosa",
  "apellidos": "Valencia",
  "documento": "1199999901",
  "correo": "rosa.valencia@turalimpia.co",
  "telefono": "3151234567",
  "numLicencia": "c2-9990001",
  "categoriaLicencia": "C2",
  "vencimientoLicencia": "2029-05-31"
}
```

**Respuesta 201**

```json
{
  "conductor": {
    "idConductor": 5,
    "idUsuario": 11,
    "nombres": "Rosa",
    "apellidos": "Valencia",
    "nombreCompleto": "Rosa Valencia",
    "documento": "1199999901",
    "correo": "rosa.valencia@turalimpia.co",
    "telefono": "3151234567",
    "numLicencia": "C2-9990001",
    "categoriaLicencia": "C2",
    "vencimientoLicencia": "2029-05-31",
    "licenciaVencida": false,
    "estado": "ACTIVO",
    "activo": true
  }
}
```

El conductor no entra al panel (solo entra el administrador), por eso no se le pide contraseña: el sistema le pone una aleatoria cifrada que nadie conoce.

### `PUT /api/conductores/:id`

Se envían **todos los campos** de `POST` más `estado` (`ACTIVO` o `SUSPENDIDO`). Si no se envía `estado`, queda `ACTIVO`. Un conductor desactivado no se puede editar.

### `PATCH /api/conductores/:id/desactivar`

No borra al conductor: lo pasa a estado `INACTIVO` (también a su registro de trabajador). Deja de aparecer en la lista normal y de contarse como activo en el dashboard. No lleva cuerpo.

### Errores de conductores

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo o tiene un formato inválido (mensajes por campo en `detalles`) |
| 404 | `CONDUCTOR_NO_ENCONTRADO` | El id no existe o no es un número |
| 409 | `CONDUCTOR_DUPLICADO` | El documento, la licencia o el correo ya existen (en `detalles` dice cuál) |
| 409 | `CONDUCTOR_DESACTIVADO` | Se intenta editar un conductor desactivado |
| 409 | `CONDUCTOR_YA_DESACTIVADO` | Se intenta desactivar un conductor que ya lo estaba |

Ejemplo de documento repetido:

```json
{
  "error": {
    "codigo": "CONDUCTOR_DUPLICADO",
    "mensaje": "Ya existe una persona registrada con ese documento.",
    "detalles": { "documento": ["Ya existe una persona registrada con ese documento."] }
  }
}
```

---

## 8. Barrios (`/api/barrios`)

Todas las rutas son **solo para ADMIN**. Un barrio (o sector) es una zona de Buenaventura por la que pasan las rutas.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/barrios` | Lista los barrios | 200 `{ barrios: [...] }` |
| POST | `/api/barrios` | Registra un barrio | 201 `{ barrio }` |
| GET | `/api/barrios/:id` | Consulta un barrio | 200 `{ barrio }` |
| PUT | `/api/barrios/:id` | Edita un barrio (también su estado) | 200 `{ barrio }` |

### Campos de un barrio

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `nombre` | texto | Sí | Máximo 100 caracteres |
| `comuna` | texto | No | Máximo 50 caracteres. Vacío o `null` = sin comuna |
| `estado` | texto | Solo al editar | `ACTIVO` (por defecto) o `INACTIVO` |

**No se puede repetir** el mismo nombre en la misma comuna, aunque cambien las mayúsculas ("Centro" y "centro").

La respuesta trae además `idBarrio` y `rutas`: cuántas rutas (no dadas de baja) pasan por el barrio.

### `GET /api/barrios`

Por defecto **no muestra los inactivos**. Ordena por nombre.

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `buscar` | `?buscar=centro` | Busca en el nombre y en la comuna |
| `incluirInactivos` | `?incluirInactivos=true` | Incluye los inactivos |

**Respuesta 200**

```json
{
  "barrios": [
    { "idBarrio": 1, "nombre": "Centro", "comuna": null, "estado": "ACTIVO", "rutas": 1 }
  ]
}
```

### `POST /api/barrios`

```json
{ "nombre": "San Antonio", "comuna": "Comuna 3" }
```

**Respuesta 201:** `{ "barrio": { "idBarrio": 15, "nombre": "San Antonio", "comuna": "Comuna 3", "estado": "ACTIVO", "rutas": 0 } }`

### `PUT /api/barrios/:id`

Se envían `nombre`, `comuna` y `estado`. Un barrio `INACTIVO` ya no se ofrece al crear rutas, pero las rutas que pasan por él lo conservan.

### Errores de barrios

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta el nombre o un campo tiene un formato inválido |
| 404 | `BARRIO_NO_ENCONTRADO` | El id no existe o no es un número |
| 409 | `BARRIO_DUPLICADO` | Ya existe un barrio con ese nombre en esa comuna |

---

## 9. Rutas (`/api/rutas`)

Todas las rutas son **solo para ADMIN**. Una ruta de recolección o barrido tiene nombre, descripción, tipo de servicio, estado, los barrios que recorre y el **trazado** de su recorrido en el mapa.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/rutas` | Lista las rutas | 200 `{ rutas: [...] }` |
| POST | `/api/rutas` | Crea una ruta (queda `ACTIVA`) | 201 `{ ruta }` |
| GET | `/api/rutas/:id` | Consulta una ruta, con su trazado | 200 `{ ruta }` |
| PUT | `/api/rutas/:id` | Edita los datos y los barrios | 200 `{ ruta }` |
| PATCH | `/api/rutas/:id/suspender` | Suspende la ruta | 200 `{ ruta }` |
| PATCH | `/api/rutas/:id/activar` | Vuelve a activar la ruta | 200 `{ ruta }` |
| PUT | `/api/rutas/:id/trazado` | Guarda el recorrido dibujado en el mapa | 200 `{ ruta }` |

### Campos de una ruta

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `nombre` | texto | Sí | Máximo 100 caracteres. **No se puede repetir** (aunque cambien las mayúsculas) |
| `descripcion` | texto | Sí | Máximo 500 caracteres |
| `tipoServicio` | texto | Sí | `RECOLECCION` o `BARRIDO` |
| `barrios` | lista de números | No | Ids de barrios **en el orden del recorrido**, sin repetir. Máximo 50 |

La respuesta trae además:

| Campo | Qué es |
|---|---|
| `idRuta` | Identificador |
| `estado` | `ACTIVA` o `SUSPENDIDA` |
| `barrios` | `[{ idBarrio, nombre }]` en el orden del recorrido |
| `tieneTrazado`, `puntos` | Si ya tiene recorrido y cuántos puntos tiene |
| `trazadoActualizadoEn` | Cuándo se guardó el recorrido por última vez (hora de Colombia) |
| `programacionesActivas` | Cuántas programaciones activas usan la ruta |
| `trazado` | Solo en `GET /api/rutas/:id` y en las respuestas de crear, editar y guardar: el recorrido completo |

**Cómo se guardan los barrios:** como paradas (`parada_ruta`) de la microruta principal de la ruta, en orden. Si se quita un barrio que ya tiene recorridos registrados, su parada no se borra: queda `INACTIVA` para no perder el historial.

### `GET /api/rutas`

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `buscar` | `?buscar=centro` | Busca en el nombre y la descripción |
| `estado` | `?estado=SUSPENDIDA` | `ACTIVA` o `SUSPENDIDA` |
| `tipoServicio` | `?tipoServicio=BARRIDO` | `RECOLECCION` o `BARRIDO` |

La lista no trae el trazado completo (solo `tieneTrazado` y `puntos`), para que cargue rápido.

### `POST /api/rutas`

```json
{
  "nombre": "Recolección San Antonio",
  "descripcion": "Recolección domiciliaria en San Antonio y el Centro.",
  "tipoServicio": "RECOLECCION",
  "barrios": [15, 1]
}
```

**Respuesta 201**

```json
{
  "ruta": {
    "idRuta": 6,
    "nombre": "Recolección San Antonio",
    "descripcion": "Recolección domiciliaria en San Antonio y el Centro.",
    "tipoServicio": "RECOLECCION",
    "estado": "ACTIVA",
    "tieneTrazado": false,
    "puntos": 0,
    "trazadoActualizadoEn": null,
    "barrios": [
      { "idBarrio": 15, "nombre": "San Antonio" },
      { "idBarrio": 1, "nombre": "Centro" }
    ],
    "programacionesActivas": 0,
    "trazado": null
  }
}
```

### `PUT /api/rutas/:id/trazado`

Guarda la línea del recorrido en formato **GeoJSON `LineString`**: una lista de puntos **del inicio al final**.

```json
{
  "trazado": {
    "type": "LineString",
    "coordinates": [[-77.079, 3.8935], [-77.0768, 3.8918], [-77.0745, 3.8903]]
  }
}
```

- Cada punto es **`[longitud, latitud]`** (así lo define GeoJSON). Ojo: Leaflet usa el orden contrario, `[latitud, longitud]`; el mapa del frontend hace el cambio.
- Entre 2 y 500 puntos, todos **dentro de Buenaventura** (un punto lejos casi siempre es un clic equivocado en el mapa).
- Se guardan hasta 6 decimales (unos 10 cm).
- Se guarda en la columna `macroruta.trazado` de la base de datos ([`docs/base-de-datos.md`](base-de-datos.md)).

### `PATCH /api/rutas/:id/suspender` y `/activar`

No llevan cuerpo. Suspender no borra nada: la ruta deja de poderse programar hasta que se active otra vez.

### Errores de rutas

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo, el tipo no es válido, un barrio no existe o está repetido, o el trazado no es válido |
| 404 | `RUTA_NO_EXISTE` | El id no existe o no es un número |
| 409 | `RUTA_DUPLICADA` | Ya existe una ruta con ese nombre |
| 409 | `RUTA_YA_SUSPENDIDA` / `RUTA_YA_ACTIVA` | La ruta ya estaba en ese estado |

> `RUTA_NO_EXISTE` es la ruta de recolección que no existe. `RUTA_NO_ENCONTRADA` es otra cosa: una dirección de la API que no existe (por ejemplo, `/api/rutaz`).

---

## 10. Turnos (`/api/turnos`)

Todas las rutas son **solo para ADMIN**. Un turno es el horario de trabajo que se asigna a cada programación.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/turnos` | Lista los turnos, ordenados por hora de inicio | 200 `{ turnos: [...] }` |
| POST | `/api/turnos` | Crea un turno | 201 `{ turno }` |
| GET | `/api/turnos/:id` | Consulta un turno | 200 `{ turno }` |
| PUT | `/api/turnos/:id` | Edita un turno (también su estado) | 200 `{ turno }` |

### Campos de un turno

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `nombre` | texto | Sí | Máximo 30 caracteres. Se guarda en mayúsculas. **No se puede repetir** |
| `horaInicio` | texto | Sí | Formato `HH:MM` (24 horas), por ejemplo `06:00` |
| `horaFin` | texto | Sí | Formato `HH:MM` y **distinta** de la hora de inicio |
| `estado` | texto | Solo al editar | `ACTIVO` (por defecto) o `INACTIVO` |

Un turno puede pasar la medianoche (`22:00` a `06:00`): termina al día siguiente y la respuesta lo marca con `cruzaMedianoche: true`. La respuesta trae además `idTurno` y `programacionesActivas`.

`GET /api/turnos` no muestra los inactivos, salvo con `?incluirInactivos=true`.

**Respuesta 200 (datos de prueba)**

```json
{
  "turnos": [
    { "idTurno": 1, "nombre": "MAÑANA", "horaInicio": "06:00", "horaFin": "14:00", "cruzaMedianoche": false, "estado": "ACTIVO", "programacionesActivas": 2 },
    { "idTurno": 2, "nombre": "TARDE", "horaInicio": "14:00", "horaFin": "22:00", "cruzaMedianoche": false, "estado": "ACTIVO", "programacionesActivas": 1 },
    { "idTurno": 3, "nombre": "NOCHE", "horaInicio": "22:00", "horaFin": "06:00", "cruzaMedianoche": true, "estado": "ACTIVO", "programacionesActivas": 0 }
  ]
}
```

### Errores de turnos

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo, la hora no tiene formato `HH:MM` o las dos horas son iguales |
| 404 | `TURNO_NO_ENCONTRADO` | El id no existe |
| 409 | `TURNO_DUPLICADO` | Ya existe un turno con ese nombre |
| 409 | `TURNO_EN_USO` | Se intenta desactivar un turno que usan programaciones activas |

---

## 11. Programación del servicio (`/api/programaciones`)

Todas las rutas son **solo para ADMIN**. Una programación dice **qué ruta sale, con qué vehículo y conductor, en qué turno, desde qué fecha y qué días de la semana**.

| Método | Ruta | Qué hace | Respuesta correcta |
|---|---|---|---|
| GET | `/api/programaciones` | Lista las programaciones | 200 `{ programaciones: [...] }` |
| POST | `/api/programaciones` | Programa una ruta (queda `ACTIVA`) | 201 `{ programacion, conflictos }` |
| GET | `/api/programaciones/:id` | Consulta una programación | 200 `{ programacion }` |
| PUT | `/api/programaciones/:id` | Edita una programación activa | 200 `{ programacion, conflictos }` |
| PATCH | `/api/programaciones/:id/desactivar` | La pausa (`INACTIVA`) | 200 `{ programacion }` |
| PATCH | `/api/programaciones/:id/activar` | La vuelve a activar | 200 `{ programacion, conflictos }` |
| PATCH | `/api/programaciones/:id/cancelar` | La anula (`CANCELADA`, es definitivo) | 200 `{ programacion }` |

### Campos de una programación

| Campo | Tipo | Obligatorio | Reglas |
|---|---|---|---|
| `idRuta` | número | Sí | Ruta `ACTIVA` y con trazado |
| `idVehiculo` | número | Sí | Vehículo activo, que no esté en mantenimiento ni fuera de servicio |
| `idConductor` | número | Sí | Conductor `ACTIVO`, con la licencia vigente en la fecha de inicio |
| `idTurno` | número | Sí | Turno `ACTIVO` |
| `fechaInicio` | fecha | Sí | `AAAA-MM-DD` |
| `fechaFin` | fecha | No | `AAAA-MM-DD`, no antes de la fecha de inicio. Sin fecha final, sigue vigente hasta que se cancele o desactive |
| `dias` | lista de números | Sí | Del **1 (lunes) al 7 (domingo)**, al menos uno, sin repetir |
| `ignorarConflictos` | sí/no | No | `true` para guardar aunque haya conflictos (ver abajo) |

**Respuesta (`GET /api/programaciones/1`, datos de prueba)**

```json
{
  "programacion": {
    "idProgramacion": 1,
    "estado": "ACTIVA",
    "fechaInicio": "2026-11-01",
    "fechaFin": "2026-12-31",
    "dias": [1, 2, 3, 4, 5, 6],
    "ruta": { "idRuta": 1, "nombre": "Barrido Centro y Puertos", "tipoServicio": "BARRIDO", "estado": "ACTIVA", "tieneTrazado": true },
    "vehiculo": { "idVehiculo": 1, "placa": "TLP101", "estadoOperativo": "EN_SERVICIO", "activo": true },
    "conductor": { "idConductor": 1, "nombre": "Carlos Rivas", "estado": "ACTIVO" },
    "turno": { "idTurno": 1, "nombre": "MAÑANA", "horaInicio": "06:00", "horaFin": "14:00" },
    "alertas": []
  }
}
```

`alertas` avisa cuando una programación **activa** quedó con un problema después de crearla: la ruta se suspendió o perdió el trazado, el vehículo entró a mantenimiento o el conductor dejó de estar activo.

### `GET /api/programaciones`

| Parámetro | Ejemplo | Qué hace |
|---|---|---|
| `estado` | `?estado=ACTIVA` | `ACTIVA`, `INACTIVA`, `CANCELADA`, `FINALIZADA` o `SUSPENDIDA` |
| `idRuta`, `idVehiculo`, `idConductor`, `idTurno` | `?idConductor=1` | Solo las de esa ruta, vehículo, conductor o turno |
| `fecha` | `?fecha=2026-12-15` | Solo las vigentes ese día **y** que tienen servicio ese día de la semana |

### Reglas (409 `RECURSO_NO_DISPONIBLE`)

No se programa con:

- una ruta **suspendida** o **sin trazado**;
- un vehículo **desactivado**, **en mantenimiento** o **fuera de servicio**;
- un conductor **inactivo** o **suspendido**, o con la **licencia vencida** antes de la fecha de inicio;
- un turno **inactivo**.

El error trae el mensaje de cada campo en `detalles`, para mostrarlo debajo de su selector:

```json
{
  "error": {
    "codigo": "RECURSO_NO_DISPONIBLE",
    "mensaje": "Revisa los campos marcados en rojo.",
    "detalles": {
      "idRuta": ["La ruta está suspendida y no se puede programar."],
      "idVehiculo": ["El vehículo TLP103 está en mantenimiento."],
      "idConductor": ["El conductor está inactivo."]
    }
  }
}
```

### Conflictos (409 `CONFLICTO_PROGRAMACION`)

Hay conflicto cuando **el mismo vehículo o el mismo conductor** ya está en otra programación activa **del mismo turno**, con **fechas que se cruzan** y **algún día de la semana en común**. Lo calcula la función `fn_conflictos_programacion` de la base de datos.

```json
{
  "error": {
    "codigo": "CONFLICTO_PROGRAMACION",
    "mensaje": "El vehículo TLP101 y el conductor Carlos Rivas ya están programados en la ruta Barrido Centro y Puertos, en el mismo turno y días.",
    "detalles": {
      "conflictos": [
        {
          "idProgramacion": 1,
          "ruta": "Barrido Centro y Puertos",
          "recursos": ["VEHICULO", "CONDUCTOR"],
          "mensaje": "El vehículo TLP101 y el conductor Carlos Rivas ya están programados en la ruta Barrido Centro y Puertos, en el mismo turno y días."
        }
      ]
    }
  }
}
```

Es una **advertencia**: si el administrador la revisa y decide guardar igual, se envía la misma petición con `"ignorarConflictos": true` y responde 201, con la lista en `conflictos`.

### Estados de una programación

| Acción | Desde | Queda | ¿Se puede deshacer? |
|---|---|---|---|
| Programar | — | `ACTIVA` | — |
| Editar | `ACTIVA` | `ACTIVA` | Sí (otra edición) |
| Desactivar | `ACTIVA` | `INACTIVA` (deja de salir en los servicios del día) | Sí: **activar** (revisa otra vez reglas y conflictos) |
| Cancelar | `ACTIVA` o `INACTIVA` | `CANCELADA` (queda como historial) | No |

### Errores de programación

| Estado | Código | Cuándo |
|---|---|---|
| 400 | `DATOS_INVALIDOS` | Falta un campo, la fecha no es válida, la fecha final es anterior o no hay días |
| 404 | `PROGRAMACION_NO_EXISTE` | El id no existe |
| 409 | `RECURSO_NO_DISPONIBLE` | No cumple una regla (ver arriba) |
| 409 | `CONFLICTO_PROGRAMACION` | Hay conflictos y no se envió `ignorarConflictos` |
| 409 | `PROGRAMACION_NO_EDITABLE` | Editar o desactivar algo que no está activo, activar algo que no está desactivado, o cancelar algo ya cancelado |

> **Limitación conocida:** los conflictos solo comparan programaciones del **mismo turno**. Dos turnos distintos cuyas horas se cruzan (por ejemplo, 06:00–14:00 y 10:00–18:00) no se detectan como conflicto.

---

## 12. Resumen de códigos de error

| Estado | Significado | Códigos |
|---|---|---|
| 400 | Datos inválidos | `DATOS_INVALIDOS` |
| 401 | Sin sesión o sesión no válida | `NO_AUTENTICADO`, `TOKEN_INVALIDO`, `CREDENCIALES_INVALIDAS` |
| 403 | Sin permiso | `SIN_PERMISOS`, `CUENTA_DESACTIVADA` |
| 404 | No existe | `VEHICULO_NO_ENCONTRADO`, `CONDUCTOR_NO_ENCONTRADO`, `BARRIO_NO_ENCONTRADO`, `RUTA_NO_EXISTE`, `TURNO_NO_ENCONTRADO`, `PROGRAMACION_NO_EXISTE`, `RUTA_NO_ENCONTRADA` (dirección de la API que no existe) |
| 409 | Conflicto con los datos guardados | `VEHICULO_DUPLICADO`, `VEHICULO_DESACTIVADO`, `VEHICULO_YA_DESACTIVADO`, `CONDUCTOR_DUPLICADO`, `CONDUCTOR_DESACTIVADO`, `CONDUCTOR_YA_DESACTIVADO`, `BARRIO_DUPLICADO`, `RUTA_DUPLICADA`, `RUTA_YA_SUSPENDIDA`, `RUTA_YA_ACTIVA`, `TURNO_DUPLICADO`, `TURNO_EN_USO`, `RECURSO_NO_DISPONIBLE`, `CONFLICTO_PROGRAMACION`, `PROGRAMACION_NO_EDITABLE` |
| 500 | Error del servidor | `ERROR_INTERNO` |

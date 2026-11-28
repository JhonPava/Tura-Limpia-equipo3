# API de Tura Limpia · Entrega 2

Documentación de los endpoints del backend: autenticación, dashboard, vehículos y conductores.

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
8. [Resumen de códigos de error](#8-resumen-de-códigos-de-error)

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

Devuelve los indicadores del panel. **Se calculan en la base de datos en cada consulta**, así que cambian apenas se registra, edita o desactiva un vehículo o un conductor.

**Respuesta 200**

```json
{
  "usuario": { "idUsuario": 1, "nombre": "Administrador General", "roles": ["ADMIN"], "...": "..." },
  "vehiculos": { "total": 6, "disponibles": 2, "mantenimiento": 2 },
  "conductores": { "total": 4, "activos": 2 },
  "modulos": [
    { "nombre": "Vehículos", "ruta": "/vehiculos", "total": 6 },
    { "nombre": "Conductores", "ruta": "/conductores", "total": 4 },
    { "nombre": "Rutas", "ruta": "/rutas", "total": 3 },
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

Los números del ejemplo son los que da la base con los datos de prueba (`npm run db:reset`).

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

## 8. Resumen de códigos de error

| Estado | Significado | Códigos |
|---|---|---|
| 400 | Datos inválidos | `DATOS_INVALIDOS` |
| 401 | Sin sesión o sesión no válida | `NO_AUTENTICADO`, `TOKEN_INVALIDO`, `CREDENCIALES_INVALIDAS` |
| 403 | Sin permiso | `SIN_PERMISOS`, `CUENTA_DESACTIVADA` |
| 404 | No existe | `VEHICULO_NO_ENCONTRADO`, `CONDUCTOR_NO_ENCONTRADO`, `RUTA_NO_ENCONTRADA` |
| 409 | Conflicto con los datos guardados | `VEHICULO_DUPLICADO`, `VEHICULO_DESACTIVADO`, `VEHICULO_YA_DESACTIVADO`, `CONDUCTOR_DUPLICADO`, `CONDUCTOR_DESACTIVADO`, `CONDUCTOR_YA_DESACTIVADO` |
| 500 | Error del servidor | `ERROR_INTERNO` |

# Base de datos · Rutas, trazado y programación

Guía de la base de datos para quienes construyen la API, el mapa y el dashboard. Las migraciones están en `backend/db/migrations/`.

## Rutas y trazado (entrega 3)

Una **ruta** es una fila de la tabla `macroruta`:

| Columna | Qué guarda |
|---|---|
| `nombre_macroruta` | Nombre de la ruta (único) |
| `descripcion` | Descripción |
| `tipo_servicio` | `RECOLECCION` o `BARRIDO` |
| `estado` | `ACTIVA`, `SUSPENDIDA` o `INACTIVA` |
| `trazado` | El recorrido dibujado en el mapa (GeoJSON), o `NULL` si todavía no tiene |
| `trazado_actualizado_en` | Cuándo se guardó el trazado por última vez |

### Formato del trazado

El trazado se guarda como **GeoJSON LineString** en una columna `jsonb`: los puntos en orden, del inicio al final del recorrido.

```json
{
  "type": "LineString",
  "coordinates": [[-77.0790, 3.8935], [-77.0768, 3.8918], [-77.0745, 3.8903]]
}
```

- **Ojo con el orden:** GeoJSON usa **[longitud, latitud]**. Leaflet usa **[latitud, longitud]**. Al guardar desde el mapa hay que invertir cada punto, y al dibujarlo también.
- La base de datos solo acepta un `LineString` con **al menos 2 puntos** (restricción `ck_macroruta_trazado_linestring`). Cualquier otra cosa la rechaza.
- Desde knex se guarda con `JSON.stringify(trazado)` y se lee como objeto.
- Una ruta tiene trazado si `trazado IS NOT NULL`.
- Buenaventura está alrededor de latitud **3.88** y longitud **-77.05**. Para centrar el mapa sirve `[3.883, -77.05]` con zoom 13.

### Contar rutas para el dashboard

```sql
SELECT count(*)                                      AS total,
       count(*) FILTER (WHERE estado = 'ACTIVA')     AS activas,
       count(*) FILTER (WHERE estado = 'SUSPENDIDA') AS suspendidas
FROM macroruta;
```

Hay un índice por `estado` para que este conteo sea rápido.

### Barrios

La tabla `barrio` tiene `nombre_barrio`, `comuna` (opcional) y `estado` (`ACTIVO` o `INACTIVO`). El par nombre + comuna no se puede repetir.

### Datos de prueba (`npm run db:reset`)

- **14 barrios** de Buenaventura (Centro, Pueblo Nuevo, Bellavista, La Independencia, Juan XXIII, El Firme, Lleras, San Luis, Bolívar, entre otros).
- **5 rutas:** 4 activas y 1 suspendida. Una de las activas (**Recolección Pueblo Nuevo y Juan XXIII**) no tiene trazado, para probar que una ruta sin recorrido no se puede programar. Las coordenadas son aproximadas.

## Programación del servicio (entrega 4)

Una **programación** es una fila de `programacion_ruta`: qué ruta se hace, con qué vehículo y conductor, en qué turno, entre qué fechas y qué días de la semana.

| Columna | Qué guarda |
|---|---|
| `id_macroruta` | La ruta |
| `id_vehiculo` | El vehículo |
| `id_conductor` | El conductor |
| `id_turno` | El turno (horario: MAÑANA 06:00–14:00, TARDE 14:00–22:00, NOCHE 22:00–06:00) |
| `vigencia_desde`, `vigencia_hasta` | Fechas en que aplica (`vigencia_hasta` puede ser `NULL`: sin fecha de fin) |
| `estado` | `ACTIVA`, `SUSPENDIDA`, `FINALIZADA`, `CANCELADA` o `INACTIVA` |
| `id_cuadrilla` | Opcional desde la entrega 4 |

Los **días** van en la tabla `programacion_dia` (una fila por día): **1 = lunes … 7 = domingo**.

### Vista `v_programacion_servicio`

Cada programación con todo lo que necesitan las pantallas, sin hacer los JOIN a mano:

`id_programacion, estado, vigencia_desde, vigencia_hasta, id_macroruta, ruta, tipo_servicio, estado_ruta, ruta_con_trazado, id_vehiculo, placa, estado_operativo, vehiculo_activo, id_conductor, conductor, estado_conductor, id_turno, turno, hora_inicio, hora_fin, dias`

```js
knex('v_programacion_servicio').where({ id_conductor: 5 });
```

### Función `fn_servicios_del_dia(fecha)`

Devuelve las programaciones **activas** que tienen servicio en esa fecha: la fecha está dentro de la vigencia y su día de la semana está entre los días programados. Trae las mismas columnas de la vista, ordenadas por hora de inicio. Es la base de la tabla "servicios del día" del dashboard.

```js
const { rows } = await knex.raw('SELECT * FROM fn_servicios_del_dia(?)', ['2026-12-15']);
// Luego se puede filtrar por ruta, conductor o vehículo en el WHERE.
```

### Función `fn_conflictos_programacion(...)`

Devuelve las programaciones **activas** que ya usan **el mismo vehículo o el mismo conductor**, en el **mismo turno**, con **fechas que se cruzan** y **algún día en común**. Si no devuelve filas, no hay conflicto.

```js
const { rows: conflictos } = await knex.raw(
  'SELECT * FROM fn_conflictos_programacion(?, ?, ?, ?, ?, ?::smallint[], ?)',
  [idVehiculo, idConductor, idTurno, desde, hasta /* o null */, [1, 3, 5], idQueSeEdita /* o null */],
);
// Cada fila: id_programacion, ruta, recurso ('VEHICULO' o 'CONDUCTOR'), placa, conductor
```

El último parámetro sirve al **editar**: excluye la propia programación para que no choque consigo misma.

### Validaciones que hace la API con estos datos

| Regla de la entrega 4 | Cómo se revisa |
|---|---|
| No se asignan vehículos inactivos o en mantenimiento | `vehiculo.activo = true` y `estado_operativo` distinto de `MANTENIMIENTO` (y de `FUERA_SERVICIO`) |
| No se asignan conductores inactivos | `conductor.estado = 'ACTIVO'` |
| No se programan rutas suspendidas o sin trazado | `macroruta.estado = 'ACTIVA'` y `trazado IS NOT NULL` |
| Advertir conflictos de conductor y vehículo | `fn_conflictos_programacion(...)` |

### Datos de prueba

3 programaciones activas (vigentes hasta el 31 de diciembre de 2026):

| Ruta | Vehículo | Conductor | Turno | Días |
|---|---|---|---|---|
| Barrido Centro y Puertos | TLP101 | Carlos Rivas | MAÑANA | lunes a sábado |
| Barrido Playita y Palo Seco | TLP102 | Andrés Mosquera | MAÑANA | lunes y jueves |
| Barrido Marina y Oriente | TLP102 | Andrés Mosquera | TARDE | martes y viernes |

El **martes 15 de diciembre** (día de la revisión final) hay 2 servicios: Centro y Puertos (mañana) y Marina y Oriente (tarde).

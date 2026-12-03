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

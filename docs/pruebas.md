# Pruebas automáticas · Tura Limpia

Las pruebas del backend revisan que la API haga lo que pide cada entrega. Usan `node:test` y `supertest`, y corren contra la base de datos local con los datos de prueba.

## Cómo correrlas

```bash
cd backend
npm run db:reset   # borra la base local, la vuelve a crear y carga los datos de prueba
npm test
```

Al final debe decir **`fail 0`**. Se pueden correr varias veces seguidas: cada archivo borra al terminar lo que creó (los datos de prueba empiezan por `TST` o `FLUJO`) y deja la base como estaba.

> Las pruebas corren una por una (`--test-concurrency=1`) porque todas usan la misma base de datos.

## Qué revisa cada archivo (entrega 3: 49 pruebas)

| Archivo | Pruebas | Qué revisa |
|---|---|---|
| `auth.test.js` | 7 | Login, credenciales incorrectas, mensajes en español, rutas protegidas (401 y 403) y cierre de sesión. |
| `dashboard.test.js` | 3 | Indicadores de vehículos y conductores calculados en la base de datos. |
| `vehiculos.test.js` | 4 | Registrar, consultar, editar y desactivar vehículos; placa normalizada y no repetida. |
| `conductores.test.js` | 7 | Registrar, editar y desactivar conductores; documento y licencia no repetidos. |
| `barrios.test.js` | 9 | Registrar, listar, buscar y editar barrios; no repetir un barrio en la misma comuna. |
| `rutas.test.js` | 12 | Crear, listar, filtrar, editar, suspender y activar rutas; barrios en orden; guardar y validar el trazado. |
| `dashboard-rutas.test.js` | 3 | Total de rutas, activas y suspendidas en el dashboard. |
| `flujo-rutas-barrios.test.js` | 4 | **Flujo completo** como lo hace el administrador (ver abajo). |

## Pruebas de flujo

Las pruebas de cada API revisan un endpoint a la vez. Las de flujo siguen el camino completo del administrador y comprueban que las partes funcionen juntas:

**`flujo-rutas-barrios.test.js` (entrega 3)**

1. Registra un barrio nuevo (sin rutas todavía).
2. Crea una ruta que pasa por ese barrio y por el Centro → el barrio cuenta la ruta y el dashboard suma una ruta activa.
3. Traza el recorrido en el mapa y, al consultar la ruta, el recorrido se reconstruye punto por punto.
4. Suspende la ruta → el dashboard la pasa de activa a suspendida y sale en el filtro de suspendidas.
5. La activa otra vez → los indicadores vuelven a cuadrar.
6. Desactiva el barrio → ya no se ofrece para rutas nuevas, pero la ruta lo conserva.
7. Cambia el recorrido y quita un barrio → el barrio que salió ya no cuenta la ruta.
8. Sin sesión o con un token falso, rutas y barrios responden 401.

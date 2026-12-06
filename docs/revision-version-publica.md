# Revisión de la versión pública · Entrega 4

Revisión hecha sobre la **URL pública** (no en local), para comprobar que no haya recursos rotos antes de la entrega final.

- **Página:** https://tura-limpia-equipo3.vercel.app
- **Backend:** https://tura-limpia-equipo3.onrender.com/api/health
- **Fecha de la revisión:** 5 de diciembre de 2026
- **Revisó:** Arley Mauricio Camacho Montoya

Marca cada casilla con `x` cuando la compruebes (`- [x]`). Si algo falla, escribe al lado qué pasó y avísale a Jhon.

## Acceso

- [x] `/api/health` responde `"estado":"ok"` y `"baseDatos":"conectada"`.
- [x] El administrador inicia sesión con las credenciales de producción.
- [x] Con una contraseña incorrecta sale el mensaje de error (no se queda cargando).
- [x] Al recargar la página (F5) dentro del panel no sale un error 404.
- [x] Al cerrar sesión vuelve al login y el botón Atrás no deja ver el panel.

## Dashboard

- [x] Los indicadores de vehículos, conductores y rutas muestran números.
- [x] Se ven los servicios del día con ruta, conductor, vehículo, horario y estado.
- [x] Los filtros por fecha, ruta, conductor y vehículo cambian la tabla.
- [x] Desde un servicio se abre el mapa del recorrido.

## Módulos

- [ ] **Vehículos:** lista, registrar, editar y desactivar.
- [ ] **Conductores:** lista, registrar, editar y desactivar.
- [ ] **Barrios:** lista, registrar y editar.
- [ ] **Rutas:** lista, crear, editar, suspender y activar.
- [ ] **Mapa:** dibujar un recorrido, guardarlo y verlo igual al recargar.
- [ ] **Turnos:** lista, crear y editar.
- [ ] **Programación:** programar una ruta, editar, desactivar, activar y cancelar.

## Validaciones

- [x] No deja programar una ruta suspendida ni una sin recorrido (opciones bloqueadas en el formulario).
- [x] No deja asignar un vehículo en mantenimiento ni un conductor inactivo (opciones bloqueadas en el formulario).
- [ ] Al repetir vehículo o conductor en el mismo turno y día, sale la advertencia de conflicto.

## Recursos rotos

- [x] Ninguna página queda en blanco ni muestra "No se pudo conectar con el servidor" (después de esperar a que el backend despierte).
- [x] En la consola del navegador (F12 → Console) no hay errores en rojo al navegar por los módulos.
- [x] El mapa carga sus imágenes (no se ven cuadros grises).
- [ ] Los enlaces del README (URL públicas, documentación, evidencias) abren. La release `semana-3` devuelve 404; Jhon ya fue avisado.
- [x] Se ve bien en el celular (menú, tablas y formularios).

## Resultado

Resultado: revisión parcial. El health check, acceso, dashboard, filtros, navegación, mapa y vista móvil funcionan. El enlace a la release `semana-3` del README devuelve 404; Jhon fue avisado. No se guardaron altas, ediciones, desactivaciones ni cancelaciones en la base de producción; esos flujos, el guardado de un trazado y la advertencia de conflicto quedan sin verificar en la URL pública. Al probar una contraseña incorrecta se registró el 401 esperado; no hubo errores de JavaScript al navegar correctamente por los módulos.

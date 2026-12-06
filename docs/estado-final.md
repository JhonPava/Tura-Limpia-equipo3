# Estado final de Tura Limpia

Lo que quedó funcionando al cierre del proyecto (entrega 4), lo que tiene límites y lo que queda pendiente para una versión futura.

- **Aplicación:** https://tura-limpia-equipo3.vercel.app
- **Repositorio:** https://github.com/JhonPava/Tura-Limpia-equipo3
- **Release final:** [`semana-4`](https://github.com/JhonPava/Tura-Limpia-equipo3/releases/tag/semana-4)

## Funcionalidades terminadas

| Módulo | Qué se puede hacer | Entrega |
|---|---|---|
| **Acceso** | Iniciar y cerrar sesión. Solo entra el administrador; las cuentas desactivadas y los usuarios sin rol de administrador no entran. Las páginas del panel están protegidas en el frontend y en el backend. | 1 |
| **Vehículos** | Registrar, listar (con búsqueda y filtros), consultar, editar y desactivar. Placa y número interno no repetidos; estado operativo (disponible, en servicio, mantenimiento, fuera de servicio). | 2 |
| **Conductores** | Registrar, listar, consultar, editar, suspender y desactivar. Documento, correo y licencia no repetidos; categoría y vencimiento de la licencia. | 2 |
| **Barrios** | Registrar, listar, buscar y editar barrios o sectores con su comuna. No se repite un barrio en la misma comuna. | 3 |
| **Rutas** | Crear, listar, filtrar, consultar, editar, suspender y activar rutas de recolección o barrido, con los barrios que recorren en orden. | 3 |
| **Mapa** | Dibujar en un mapa de Buenaventura el recorrido de cada ruta del inicio al final, guardarlo y reconstruirlo al consultarla o recargar la página. | 3 |
| **Turnos** | Crear y editar turnos con hora de inicio y fin, incluidos los de noche. No se desactiva un turno en uso. | 4 |
| **Programación** | Programar una ruta con vehículo, conductor, turno, fechas y días de la semana; editar, desactivar, volver a activar y cancelar. | 4 |
| **Validaciones** | No se programan rutas suspendidas o sin recorrido, vehículos desactivados, en mantenimiento o fuera de servicio, ni conductores inactivos, suspendidos o con la licencia vencida. Se advierte cuando un vehículo o un conductor ya está ocupado en el mismo turno y días. | 4 |
| **Dashboard** | Indicadores de vehículos, conductores, rutas y programación calculados en la base de datos; servicios del día con ruta, conductor, vehículo, horario y estado; filtros por fecha, ruta, conductor y vehículo; acceso al mapa del recorrido. | 2 a 4 |
| **Calidad** | 81 pruebas automáticas del backend, migraciones que crean la base desde cero, documentación de la API y aplicación publicada en la nube. | 1 a 4 |

## Limitaciones conocidas

- **El servidor gratuito se pausa.** Si nadie usa el backend durante 15 minutos, Render lo pone en pausa y la primera petición después tarda cerca de un minuto.
- **Los conflictos solo se revisan dentro del mismo turno.** Si dos turnos distintos se cruzan en horas (por ejemplo, 06:00–14:00 y 10:00–18:00), asignar el mismo vehículo a los dos no se detecta como conflicto.
- **El conflicto es una advertencia, no un bloqueo.** El administrador puede guardar de todos modos si lo decide.
- **El ajuste a las calles depende de un servicio externo gratuito (OSRM).** El recorrido se marca punto por punto y se une siguiendo las calles; si ese servicio no responde, los puntos se unen con líneas rectas.
- **Los barrios no tienen forma en el mapa.** Se guardan por nombre y comuna, no como zonas dibujadas.
- **Solo hay un tipo de usuario.** El panel es para el administrador; los conductores y operadores no tienen acceso propio.
- **La programación se cambia a mano cuando cambian los recursos.** Si un vehículo entra a mantenimiento o una ruta se suspende después de programarla, la programación muestra un aviso, pero no se reasigna sola.
- **La base de datos de la versión pública tiene datos de demostración**, cargados una sola vez al publicar.

## Trabajo pendiente (siguientes versiones)

- **Seguimiento del servicio en la calle:** registrar en qué parada va cada ruta y si se cumplió (la base de datos ya tiene las tablas `ejecucion_ruta` y `cumplimiento_parada`, pero no hay pantallas para usarlas).
- **Ubicación en tiempo real** de los vehículos con GPS en el mapa.
- **Cuadrillas:** asignar los operarios que acompañan al conductor (la tabla existe, pero no hay pantallas).
- **Acceso para conductores** para ver su programación del día desde el celular.
- **Reportes** exportables (PDF o Excel) de servicios por fecha, ruta o vehículo.
- **Recuperar la contraseña** por correo.
- **Revisar conflictos entre turnos distintos** que se cruzan en horas.
- **Plan de pago** en el servidor para que no se pause.

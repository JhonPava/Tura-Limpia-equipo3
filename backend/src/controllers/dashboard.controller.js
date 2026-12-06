const knex = require('../db');
const { crearError } = require('../middleware/errors');

/**
 * Indicadores del dashboard. Todos se cuentan en la base de datos en cada consulta,
 * así que cambian apenas se registra, edita o desactiva un vehículo o conductor.
 *
 * - Vehículos: solo cuentan los que no están desactivados (activo = true).
 * - Conductores: el total incluye a todos los registrados; "activos" son los de estado ACTIVO.
 * - Rutas: no cuentan las dadas de baja (INACTIVA); se separan activas y suspendidas.
 * - Programación: programaciones activas y servicios de hoy (hora de Colombia).
 */
async function contarVehiculos() {
  const fila = await knex('vehiculo')
    .where({ activo: true })
    .select(
      knex.raw('count(*) as total'),
      knex.raw("count(*) filter (where estado_operativo = 'DISPONIBLE') as disponibles"),
      knex.raw("count(*) filter (where estado_operativo = 'MANTENIMIENTO') as mantenimiento"),
    )
    .first();

  return {
    total: Number(fila.total),
    disponibles: Number(fila.disponibles),
    mantenimiento: Number(fila.mantenimiento),
  };
}

async function contarConductores() {
  const fila = await knex('conductor')
    .select(
      knex.raw('count(*) as total'),
      knex.raw("count(*) filter (where estado = 'ACTIVO') as activos"),
    )
    .first();

  return {
    total: Number(fila.total),
    activos: Number(fila.activos),
  };
}

async function contarRutas() {
  const fila = await knex('macroruta')
    .whereNot('estado', 'INACTIVA')
    .select(
      knex.raw('count(*) as total'),
      knex.raw("count(*) filter (where estado = 'ACTIVA') as activas"),
      knex.raw("count(distinct id_macroruta) filter (where estado = 'ACTIVA') as rutas_programadas"),
      knex.raw("count(*) filter (where estado = 'SUSPENDIDA') as suspendidas"),
    )
    .first();

  return {
    total: Number(fila.total),
    activas: Number(fila.activas),
    suspendidas: Number(fila.suspendidas),
  };
}

// "Hoy" es la fecha de Colombia, aunque el servidor esté en otro país.
const HOY = "(now() AT TIME ZONE 'America/Bogota')::date";

async function contarProgramacion() {
  const fila = await knex('programacion_ruta')
    .select(
      knex.raw("count(*) filter (where estado = 'ACTIVA') as activas"),
      knex.raw("count(distinct id_macroruta) filter (where estado = 'ACTIVA') as rutas_programadas"),
      knex.raw(`(SELECT count(*) FROM fn_servicios_del_dia(${HOY})) as servicios_hoy`),
    )
    .first();

  return {
    activas: Number(fila.activas),
    rutasProgramadas: Number(fila.rutas_programadas),
    serviciosHoy: Number(fila.servicios_hoy),
  };
}

async function obtenerDashboard(req, res, next) {
  try {
    const [vehiculos, conductores, rutas, programacion] = await Promise.all([
      contarVehiculos(),
      contarConductores(),
      contarRutas(),
      contarProgramacion(),
    ]);

    res.json({
      usuario: req.usuario,
      vehiculos,
      conductores,
      rutas,
      programacion,
      modulos: [
        { nombre: 'Vehículos', ruta: '/vehiculos', total: vehiculos.total },
        { nombre: 'Conductores', ruta: '/conductores', total: conductores.total },
        { nombre: 'Rutas', ruta: '/rutas', total: rutas.total },
        { nombre: 'Programación', ruta: '/programacion', total: programacion.activas },
      ],
    });
  } catch (error) {
    next(error);
  }
}

const fechaValida = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)
  && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

/**
 * Estado de un servicio de hoy según la hora actual de Colombia:
 * PENDIENTE (aún no empieza), EN_CURSO o TERMINADO. Para otras fechas: PROGRAMADO.
 * Un turno de noche (22:00 a 06:00) está en curso desde las 22:00; lo de la madrugada
 * pertenece al servicio del día anterior.
 */
function estadoDelServicio(s, esHoy, horaActual) {
  if (!esHoy) return 'PROGRAMADO';
  const cruzaMedianoche = s.hora_fin < s.hora_inicio;
  if (horaActual < s.hora_inicio) return 'PENDIENTE';
  if (cruzaMedianoche || horaActual < s.hora_fin) return 'EN_CURSO';
  return 'TERMINADO';
}

function alertasDe(s) {
  const alertas = [];
  if (s.estado_ruta !== 'ACTIVA') alertas.push('La ruta está suspendida.');
  if (!s.ruta_con_trazado) alertas.push('La ruta no tiene trazado.');
  if (s.id_vehiculo && !s.vehiculo_activo) alertas.push('El vehículo está desactivado.');
  else if (['MANTENIMIENTO', 'FUERA_SERVICIO'].includes(s.estado_operativo)) {
    alertas.push(`El vehículo está ${s.estado_operativo === 'MANTENIMIENTO' ? 'en mantenimiento' : 'fuera de servicio'}.`);
  }
  if (s.id_conductor && s.estado_conductor !== 'ACTIVO') alertas.push('El conductor no está activo.');
  return alertas;
}

/**
 * Servicios de un día (GET /api/dashboard/servicios): las programaciones activas que salen esa fecha,
 * con ruta, vehículo, conductor, horario y estado. Sin fecha, usa la de hoy.
 * Filtros opcionales: idRuta, idVehiculo, idConductor.
 */
async function obtenerServicios(req, res, next) {
  try {
    const { ahora } = await knex.first(knex.raw(`to_char(now() AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') as ahora`));
    const [hoy, horaActual] = ahora.split(' ');
    const fecha = String(req.query.fecha || '').trim() || hoy;

    if (!fechaValida(fecha)) {
      const mensaje = 'La fecha debe tener el formato AAAA-MM-DD.';
      throw crearError(400, 'DATOS_INVALIDOS', mensaje, { fecha: [mensaje] });
    }

    const filtros = { id_macroruta: req.query.idRuta, id_vehiculo: req.query.idVehiculo, id_conductor: req.query.idConductor };
    const filas = await knex
      .select('s.*',
        knex.raw("to_char(s.hora_inicio, 'HH24:MI') as hora_inicio"),
        knex.raw("to_char(s.hora_fin, 'HH24:MI') as hora_fin"))
      .from(knex.raw('fn_servicios_del_dia(?::date) as s', [fecha]))
      .modify((q) => {
        for (const [columna, valor] of Object.entries(filtros)) {
          if (valor) q.where(`s.${columna}`, idValido(valor) ?? 0);
        }
      });

    const esHoy = fecha === hoy;
    const servicios = filas.map((s) => ({
      idProgramacion: s.id_programacion,
      ruta: { idRuta: s.id_macroruta, nombre: s.ruta, tipoServicio: s.tipo_servicio, estado: s.estado_ruta, tieneTrazado: s.ruta_con_trazado },
      vehiculo: s.id_vehiculo ? { idVehiculo: s.id_vehiculo, placa: s.placa, estadoOperativo: s.estado_operativo } : null,
      conductor: s.id_conductor ? { idConductor: s.id_conductor, nombre: s.conductor, estado: s.estado_conductor } : null,
      turno: s.id_turno ? { idTurno: s.id_turno, nombre: s.turno, horaInicio: s.hora_inicio, horaFin: s.hora_fin } : null,
      estado: estadoDelServicio(s, esHoy, horaActual),
      alertas: alertasDe(s),
    }));

    const distintos = (lista) => new Set(lista.filter(Boolean)).size;
    res.json({
      fecha,
      esHoy,
      resumen: {
        servicios: servicios.length,
        rutas: distintos(servicios.map((s) => s.ruta.idRuta)),
        vehiculos: distintos(servicios.map((s) => s.vehiculo?.idVehiculo)),
        conductores: distintos(servicios.map((s) => s.conductor?.idConductor)),
      },
      servicios,
    });
  } catch (error) {
    next(error);
  }
}

module.exports = { obtenerDashboard, obtenerServicios };

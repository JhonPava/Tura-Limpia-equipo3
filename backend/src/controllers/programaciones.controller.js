const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');

const ESTADOS = ['ACTIVA', 'INACTIVA', 'CANCELADA', 'FINALIZADA', 'SUSPENDIDA'];

// Los <select> del formulario mandan texto ("3"); se convierte a número. Vacío = no llegó.
const id = (mensaje) => z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? undefined : Number(v)),
  z.number({ required_error: mensaje, invalid_type_error: mensaje }).int(mensaje).positive(mensaje),
);

const fechaValida = (v) => /^\d{4}-\d{2}-\d{2}$/.test(v)
  && !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
  && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);

const programacionSchema = z.object({
  idRuta: id('Selecciona la ruta.'),
  idVehiculo: id('Selecciona el vehículo.'),
  idConductor: id('Selecciona el conductor.'),
  idTurno: id('Selecciona el turno.'),
  fechaInicio: z
    .string({ required_error: 'La fecha de inicio es obligatoria.', invalid_type_error: 'La fecha de inicio no es válida.' })
    .refine(fechaValida, 'La fecha de inicio debe tener el formato AAAA-MM-DD.'),
  // Sin fecha final, la programación queda vigente hasta que se cancele o desactive.
  fechaFin: z
    .string({ invalid_type_error: 'La fecha final no es válida.' })
    .nullable()
    .optional()
    .transform((v) => v || null)
    .refine((v) => v === null || fechaValida(v), 'La fecha final debe tener el formato AAAA-MM-DD.'),
  dias: z
    .array(z.number().int().min(1).max(7), {
      required_error: 'Selecciona al menos un día de servicio.',
      invalid_type_error: 'Los días deben ser una lista de números del 1 (lunes) al 7 (domingo).',
    })
    .min(1, 'Selecciona al menos un día de servicio.')
    .refine((d) => new Set(d).size === d.length, 'Un día está repetido.'),
  // Si el usuario ya vio la advertencia de conflictos y decide guardar igual.
  ignorarConflictos: z.boolean().optional().default(false),
}).refine((p) => !p.fechaFin || p.fechaFin >= p.fechaInicio, {
  message: 'La fecha final no puede ser anterior a la fecha de inicio.',
  path: ['fechaFin'],
});

function validar(cuerpo) {
  const resultado = programacionSchema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(400, 'DATOS_INVALIDOS',
      resultado.error.errors[0]?.message || 'Revisa los datos de la programación.',
      resultado.error.flatten().fieldErrors);
  }
  const datos = resultado.data;
  return { ...datos, dias: [...datos.dias].sort((a, b) => a - b) };
}

function idValido(valor) {
  const n = Number(valor);
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}

const noExiste = () => crearError(404, 'PROGRAMACION_NO_EXISTE', 'No existe una programación con ese identificador.');

function consultaProgramaciones() {
  return knex('v_programacion_servicio as s').select(
    's.id_programacion', 's.estado', 's.id_macroruta', 's.ruta', 's.tipo_servicio', 's.estado_ruta',
    's.ruta_con_trazado', 's.id_vehiculo', 's.placa', 's.estado_operativo', 's.vehiculo_activo',
    's.id_conductor', 's.conductor', 's.estado_conductor', 's.id_turno', 's.turno', 's.dias',
    knex.raw("to_char(s.vigencia_desde, 'YYYY-MM-DD') as fecha_inicio"),
    knex.raw("to_char(s.vigencia_hasta, 'YYYY-MM-DD') as fecha_fin"),
    knex.raw("to_char(s.hora_inicio, 'HH24:MI') as hora_inicio"),
    knex.raw("to_char(s.hora_fin, 'HH24:MI') as hora_fin"),
  );
}

// Avisos de una programación activa cuyos recursos cambiaron después de crearla
// (por ejemplo, el vehículo entró a mantenimiento o la ruta se suspendió).
function alertasDe(s) {
  if (s.estado !== 'ACTIVA') return [];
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

const aRespuesta = (s) => ({
  idProgramacion: s.id_programacion,
  estado: s.estado,
  fechaInicio: s.fecha_inicio,
  fechaFin: s.fecha_fin,
  dias: s.dias,
  ruta: {
    idRuta: s.id_macroruta, nombre: s.ruta, tipoServicio: s.tipo_servicio,
    estado: s.estado_ruta, tieneTrazado: s.ruta_con_trazado,
  },
  vehiculo: s.id_vehiculo
    ? { idVehiculo: s.id_vehiculo, placa: s.placa, estadoOperativo: s.estado_operativo, activo: s.vehiculo_activo }
    : null,
  conductor: s.id_conductor ? { idConductor: s.id_conductor, nombre: s.conductor, estado: s.estado_conductor } : null,
  turno: s.id_turno ? { idTurno: s.id_turno, nombre: s.turno, horaInicio: s.hora_inicio, horaFin: s.hora_fin } : null,
  alertas: alertasDe(s),
});

async function buscarPorId(idProgramacion) {
  const n = idValido(idProgramacion);
  const fila = n && await consultaProgramaciones().where('s.id_programacion', n).first();
  if (!fila) throw noExiste();
  return fila;
}

/**
 * Reglas de la entrega 4: no se programa con
 * - rutas suspendidas o sin trazado,
 * - vehículos desactivados, en mantenimiento o fuera de servicio,
 * - conductores inactivos o suspendidos, o con la licencia vencida al empezar,
 * - turnos inactivos.
 * Junta un mensaje por campo para mostrarlo debajo de cada selector del formulario.
 */
async function revisarRecursos(trx, datos) {
  // Una consulta tras otra: dentro de una transacción todas usan la misma conexión.
  const ruta = await trx('macroruta').where('id_macroruta', datos.idRuta)
    .first('estado', knex.raw('trazado IS NOT NULL as con_trazado'));
  const vehiculo = await trx('vehiculo').where('id_vehiculo', datos.idVehiculo).first('placa', 'activo', 'estado_operativo');
  const conductor = await trx('conductor').where('id_conductor', datos.idConductor)
    .first('estado', knex.raw("to_char(vencimiento_licencia, 'YYYY-MM-DD') as vencimiento"));
  const turno = await trx('turno').where('id_turno', datos.idTurno).first('estado');

  const detalles = {};
  if (!ruta || ruta.estado === 'INACTIVA') detalles.idRuta = ['La ruta seleccionada no existe.'];
  else if (ruta.estado === 'SUSPENDIDA') detalles.idRuta = ['La ruta está suspendida y no se puede programar.'];
  else if (!ruta.con_trazado) detalles.idRuta = ['La ruta no tiene el recorrido trazado en el mapa. Trázalo antes de programarla.'];

  if (!vehiculo) detalles.idVehiculo = ['El vehículo seleccionado no existe.'];
  else if (!vehiculo.activo) detalles.idVehiculo = [`El vehículo ${vehiculo.placa} está desactivado.`];
  else if (vehiculo.estado_operativo === 'MANTENIMIENTO') detalles.idVehiculo = [`El vehículo ${vehiculo.placa} está en mantenimiento.`];
  else if (vehiculo.estado_operativo === 'FUERA_SERVICIO') detalles.idVehiculo = [`El vehículo ${vehiculo.placa} está fuera de servicio.`];

  if (!conductor) detalles.idConductor = ['El conductor seleccionado no existe.'];
  else if (conductor.estado === 'INACTIVO') detalles.idConductor = ['El conductor está inactivo.'];
  else if (conductor.estado === 'SUSPENDIDO') detalles.idConductor = ['El conductor está suspendido.'];
  else if (conductor.vencimiento < datos.fechaInicio) {
    detalles.idConductor = [`La licencia del conductor venció el ${conductor.vencimiento}, antes de la fecha de inicio.`];
  }

  if (!turno) detalles.idTurno = ['El turno seleccionado no existe.'];
  else if (turno.estado !== 'ACTIVO') detalles.idTurno = ['El turno está inactivo.'];

  const campos = Object.keys(detalles);
  if (campos.length) {
    const mensaje = campos.length > 1 ? 'Revisa los campos marcados en rojo.' : detalles[campos[0]][0];
    throw crearError(409, 'RECURSO_NO_DISPONIBLE', mensaje, detalles);
  }
}

/**
 * Busca programaciones activas que usan el mismo vehículo o conductor, en el mismo turno,
 * con fechas que se cruzan y algún día en común. Si hay y el usuario no confirmó, avisa.
 */
async function revisarConflictos(trx, datos, idExcluir = null) {
  const { rows } = await trx.raw(
    'SELECT * FROM fn_conflictos_programacion(?, ?, ?, ?::date, ?::date, ?::smallint[], ?)',
    [datos.idVehiculo, datos.idConductor, datos.idTurno, datos.fechaInicio, datos.fechaFin, datos.dias, idExcluir],
  );
  // La función marca un solo recurso por programación; aquí se revisa si chocan los dos.
  const otras = rows.length
    ? await trx('programacion_ruta').whereIn('id_programacion', rows.map((c) => c.id_programacion))
      .select('id_programacion', 'id_vehiculo', 'id_conductor')
    : [];
  const conflictos = rows.map((c) => {
    const otra = otras.find((o) => o.id_programacion === c.id_programacion);
    const mismoVehiculo = otra.id_vehiculo === datos.idVehiculo;
    const mismoConductor = otra.id_conductor === datos.idConductor;
    const quien = mismoVehiculo && mismoConductor
      ? `El vehículo ${c.placa} y el conductor ${c.conductor} ya están programados`
      : mismoVehiculo ? `El vehículo ${c.placa} ya está programado` : `El conductor ${c.conductor} ya está programado`;
    return {
      idProgramacion: c.id_programacion,
      ruta: c.ruta,
      recursos: [mismoVehiculo && 'VEHICULO', mismoConductor && 'CONDUCTOR'].filter(Boolean),
      mensaje: `${quien} en la ruta ${c.ruta}, en el mismo turno y días.`,
    };
  });

  if (conflictos.length && !datos.ignorarConflictos) {
    throw crearError(409, 'CONFLICTO_PROGRAMACION',
      conflictos.length === 1 ? conflictos[0].mensaje : `Hay ${conflictos.length} conflictos con otras programaciones.`,
      { conflictos });
  }
  return conflictos;
}

async function guardarDias(trx, idProgramacion, dias) {
  await trx('programacion_dia').where({ id_programacion: idProgramacion }).del();
  await trx('programacion_dia').insert(dias.map((idDia) => ({ id_programacion: idProgramacion, id_dia: idDia })));
}

const columnas = (datos) => ({
  id_macroruta: datos.idRuta,
  id_vehiculo: datos.idVehiculo,
  id_conductor: datos.idConductor,
  id_turno: datos.idTurno,
  vigencia_desde: datos.fechaInicio,
  vigencia_hasta: datos.fechaFin,
});

async function bloquear(trx, idProgramacion) {
  const actual = await trx('programacion_ruta').where('id_programacion', idValido(idProgramacion) ?? 0)
    .forUpdate().first('id_programacion', 'estado', 'id_macroruta', 'id_vehiculo', 'id_conductor', 'id_turno',
      knex.raw("to_char(vigencia_desde, 'YYYY-MM-DD') as fecha_inicio"),
      knex.raw("to_char(vigencia_hasta, 'YYYY-MM-DD') as fecha_fin"));
  if (!actual) throw noExiste();
  return actual;
}

async function listar(req, res, next) {
  try {
    const estado = String(req.query.estado || '').trim().toUpperCase();
    const fecha = String(req.query.fecha || '').trim();
    const filtros = {
      's.id_macroruta': req.query.idRuta,
      's.id_vehiculo': req.query.idVehiculo,
      's.id_conductor': req.query.idConductor,
      's.id_turno': req.query.idTurno,
    };

    if (estado && !ESTADOS.includes(estado)) {
      throw crearError(400, 'DATOS_INVALIDOS', `El estado debe ser uno de: ${ESTADOS.join(', ')}.`);
    }
    if (fecha && !fechaValida(fecha)) {
      throw crearError(400, 'DATOS_INVALIDOS', 'La fecha debe tener el formato AAAA-MM-DD.');
    }

    const filas = await consultaProgramaciones()
      .modify((q) => {
        if (estado) q.where('s.estado', estado);
        for (const [columna, valor] of Object.entries(filtros)) {
          if (valor) q.where(columna, idValido(valor) ?? 0);
        }
        // Con fecha: solo las programaciones vigentes ese día y que tienen servicio ese día de la semana.
        if (fecha) {
          q.where('s.vigencia_desde', '<=', fecha)
            .where((w) => w.whereNull('s.vigencia_hasta').orWhere('s.vigencia_hasta', '>=', fecha))
            .whereRaw('EXTRACT(ISODOW FROM ?::date)::smallint = ANY (s.dias)', [fecha]);
        }
      })
      .orderByRaw("s.estado = 'ACTIVA' DESC, s.hora_inicio, s.ruta");

    res.json({ programaciones: filas.map(aRespuesta) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ programacion: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(req.body);
    const { idProgramacion, conflictos } = await knex.transaction(async (trx) => {
      await revisarRecursos(trx, datos);
      const encontrados = await revisarConflictos(trx, datos);
      const [fila] = await trx('programacion_ruta')
        .insert({ ...columnas(datos), estado: 'ACTIVA' })
        .returning('id_programacion');
      await guardarDias(trx, fila.id_programacion, datos.dias);
      return { idProgramacion: fila.id_programacion, conflictos: encontrados };
    });
    res.status(201).json({ programacion: aRespuesta(await buscarPorId(idProgramacion)), conflictos });
  } catch (error) {
    next(error);
  }
}

async function editar(req, res, next) {
  try {
    const datos = validar(req.body);
    const conflictos = await knex.transaction(async (trx) => {
      const actual = await bloquear(trx, req.params.id);
      if (actual.estado !== 'ACTIVA') {
        throw crearError(409, 'PROGRAMACION_NO_EDITABLE', 'Solo se pueden editar programaciones activas.');
      }
      await revisarRecursos(trx, datos);
      const encontrados = await revisarConflictos(trx, datos, actual.id_programacion);
      await trx('programacion_ruta').where({ id_programacion: actual.id_programacion }).update(columnas(datos));
      await guardarDias(trx, actual.id_programacion, datos.dias);
      return encontrados;
    });
    res.json({ programacion: aRespuesta(await buscarPorId(req.params.id)), conflictos });
  } catch (error) {
    next(error);
  }
}

// Cancelar: la programación se anula y ya no se puede volver a activar.
async function cancelar(req, res, next) {
  try {
    await knex.transaction(async (trx) => {
      const actual = await bloquear(trx, req.params.id);
      if (!['ACTIVA', 'INACTIVA'].includes(actual.estado)) {
        throw crearError(409, 'PROGRAMACION_NO_EDITABLE',
          actual.estado === 'CANCELADA' ? 'La programación ya está cancelada.' : 'Esta programación ya no se puede cancelar.');
      }
      await trx('programacion_ruta').where({ id_programacion: actual.id_programacion }).update({ estado: 'CANCELADA' });
    });
    res.json({ programacion: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

// Desactivar: se pausa (deja de salir en los servicios del día) y se puede volver a activar.
async function desactivar(req, res, next) {
  try {
    await knex.transaction(async (trx) => {
      const actual = await bloquear(trx, req.params.id);
      if (actual.estado !== 'ACTIVA') {
        throw crearError(409, 'PROGRAMACION_NO_EDITABLE',
          actual.estado === 'INACTIVA' ? 'La programación ya está desactivada.' : 'Solo se pueden desactivar programaciones activas.');
      }
      await trx('programacion_ruta').where({ id_programacion: actual.id_programacion }).update({ estado: 'INACTIVA' });
    });
    res.json({ programacion: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

// Volver a activar revisa otra vez las reglas: mientras estuvo inactiva pudo cambiar algo.
async function activar(req, res, next) {
  try {
    const conflictos = await knex.transaction(async (trx) => {
      const actual = await bloquear(trx, req.params.id);
      if (actual.estado !== 'INACTIVA') {
        throw crearError(409, 'PROGRAMACION_NO_EDITABLE',
          actual.estado === 'ACTIVA' ? 'La programación ya está activa.' : 'Solo se pueden activar programaciones desactivadas.');
      }
      const dias = (await trx('programacion_dia').where({ id_programacion: actual.id_programacion }).orderBy('id_dia'))
        .map((d) => d.id_dia);
      const datos = {
        idRuta: actual.id_macroruta,
        idVehiculo: actual.id_vehiculo,
        idConductor: actual.id_conductor,
        idTurno: actual.id_turno,
        fechaInicio: actual.fecha_inicio,
        fechaFin: actual.fecha_fin,
        dias,
        ignorarConflictos: req.body?.ignorarConflictos === true,
      };
      await revisarRecursos(trx, datos);
      const encontrados = await revisarConflictos(trx, datos, actual.id_programacion);
      await trx('programacion_ruta').where({ id_programacion: actual.id_programacion }).update({ estado: 'ACTIVA' });
      return encontrados;
    });
    res.json({ programacion: aRespuesta(await buscarPorId(req.params.id)), conflictos });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listar, consultar, registrar, editar, cancelar, desactivar, activar,
};

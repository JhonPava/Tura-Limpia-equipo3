const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');

const ESTADOS = ['ACTIVO', 'INACTIVO'];

const hora = (campo) => z
  .string({ required_error: `${campo} es obligatoria.`, invalid_type_error: `${campo} no es válida.` })
  .trim()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, `${campo} debe tener el formato HH:MM, por ejemplo 06:00.`);

const turnoSchema = z.object({
  nombre: z
    .string({ required_error: 'El nombre del turno es obligatorio.', invalid_type_error: 'El nombre del turno no es válido.' })
    .trim()
    .min(1, 'El nombre del turno es obligatorio.')
    .max(30, 'El nombre del turno admite máximo 30 caracteres.')
    .transform((v) => v.toUpperCase()),
  horaInicio: hora('La hora de inicio'),
  horaFin: hora('La hora de finalización'),
  estado: z.enum(ESTADOS, {
    errorMap: () => ({ message: 'El estado debe ser ACTIVO o INACTIVO.' }),
  }).default('ACTIVO'),
}).refine((t) => t.horaInicio !== t.horaFin, {
  message: 'La hora de finalización debe ser distinta de la hora de inicio.',
  path: ['horaFin'],
});

function validar(cuerpo) {
  const resultado = turnoSchema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(400, 'DATOS_INVALIDOS', resultado.error.errors[0]?.message || 'Revisa los datos del turno.',
      resultado.error.flatten().fieldErrors);
  }
  return resultado.data;
}

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

const noExiste = () => crearError(404, 'TURNO_NO_ENCONTRADO', 'No existe un turno con ese identificador.');

function consultaTurnos() {
  return knex('turno as t').select(
    't.id_turno', 't.nombre_turno', 't.estado',
    knex.raw("to_char(t.hora_inicio, 'HH24:MI') as hora_inicio"),
    knex.raw("to_char(t.hora_fin, 'HH24:MI') as hora_fin"),
    knex.raw(`(
      SELECT count(*)::int FROM programacion_ruta p
       WHERE p.id_turno = t.id_turno AND p.estado = 'ACTIVA'
    ) as programaciones_activas`),
  );
}

// Un turno de noche (22:00 a 06:00) termina al día siguiente.
const aRespuesta = (t) => ({
  idTurno: t.id_turno,
  nombre: t.nombre_turno,
  horaInicio: t.hora_inicio,
  horaFin: t.hora_fin,
  cruzaMedianoche: t.hora_fin < t.hora_inicio,
  estado: t.estado,
  programacionesActivas: t.programaciones_activas,
});

async function buscarPorId(id) {
  const idNum = idValido(id);
  const fila = idNum && await consultaTurnos().where('t.id_turno', idNum).first();
  if (!fila) throw noExiste();
  return fila;
}

async function revisarNombre(trx, nombre, idActual = null) {
  const repetido = await trx('turno')
    .whereRaw('upper(nombre_turno) = ?', [nombre])
    .modify((q) => idActual && q.whereNot('id_turno', idActual))
    .first('id_turno');
  if (repetido) {
    const mensaje = 'Ya existe un turno con ese nombre.';
    throw crearError(409, 'TURNO_DUPLICADO', mensaje, { nombre: [mensaje] });
  }
}

async function listar(req, res, next) {
  try {
    const incluirInactivos = req.query.incluirInactivos === 'true';
    const filas = await consultaTurnos()
      .modify((q) => !incluirInactivos && q.where('t.estado', 'ACTIVO'))
      .orderBy('t.hora_inicio');
    res.json({ turnos: filas.map(aRespuesta) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ turno: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(req.body);
    const [{ id_turno: id }] = await knex.transaction(async (trx) => {
      await revisarNombre(trx, datos.nombre);
      return trx('turno').insert({
        nombre_turno: datos.nombre,
        hora_inicio: datos.horaInicio,
        hora_fin: datos.horaFin,
        estado: datos.estado,
      }).returning('id_turno');
    });
    res.status(201).json({ turno: aRespuesta(await buscarPorId(id)) });
  } catch (error) {
    next(error);
  }
}

async function editar(req, res, next) {
  try {
    const datos = validar(req.body);
    await knex.transaction(async (trx) => {
      const actual = await trx('turno').where('id_turno', idValido(req.params.id) ?? 0)
        .forUpdate().first('id_turno', 'estado');
      if (!actual) throw noExiste();

      // No se desactiva un turno que todavía usan programaciones activas.
      if (datos.estado === 'INACTIVO' && actual.estado === 'ACTIVO') {
        const { total } = await trx('programacion_ruta')
          .where({ id_turno: actual.id_turno, estado: 'ACTIVA' }).count('* as total').first();
        if (Number(total) > 0) {
          const cuantas = Number(total) === 1 ? 'una programación activa' : `${total} programaciones activas`;
          const mensaje = `El turno tiene ${cuantas}. Cancélalas o cámbialas de turno antes de desactivarlo.`;
          throw crearError(409, 'TURNO_EN_USO', mensaje, { estado: [mensaje] });
        }
      }

      await revisarNombre(trx, datos.nombre, actual.id_turno);
      await trx('turno').where({ id_turno: actual.id_turno }).update({
        nombre_turno: datos.nombre,
        hora_inicio: datos.horaInicio,
        hora_fin: datos.horaFin,
        estado: datos.estado,
      });
    });
    res.json({ turno: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, consultar, registrar, editar };

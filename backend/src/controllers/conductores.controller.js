const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');
const { nombreUsuarioLibre, normalizarCorreo } = require('../../db/usuarios');

/**
 * Conductores. En la base, un conductor ocupa varias tablas del MER:
 *   usuario (datos personales) -> perfil (rol CONDUCTOR) -> trabajador -> conductor (licencia)
 * más usuario_telefono. Registrar y editar se hacen en una sola transacción.
 *
 * Desactivar no borra: el conductor queda en estado INACTIVO, deja de salir en la lista
 * (salvo con ?incluirInactivos=true) y deja de contarse como activo en el dashboard.
 */

const CATEGORIAS_LICENCIA = ['A1', 'A2', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];
const ESTADOS = ['ACTIVO', 'SUSPENDIDO', 'INACTIVO'];

const texto = (campo, max) => z
  .string({ required_error: `${campo} es obligatorio.`, invalid_type_error: `${campo} no es válido.` })
  .trim()
  .min(1, `${campo} es obligatorio.`)
  .max(max, `${campo} admite máximo ${max} caracteres.`);

const conductorSchema = z.object({
  nombres: texto('El nombre', 100),
  apellidos: texto('El apellido', 100),
  documento: z
    .string({ required_error: 'El documento es obligatorio.', invalid_type_error: 'El documento no es válido.' })
    .trim()
    .regex(/^\d{5,15}$/, 'El documento debe tener solo números, entre 5 y 15 dígitos.'),
  correo: texto('El correo', 150).email('Correo electrónico no válido.').transform(normalizarCorreo),
  telefono: z
    .string({ invalid_type_error: 'El teléfono no es válido.' })
    .trim()
    .regex(/^\+?\d{7,15}$/, 'El teléfono debe tener entre 7 y 15 números.')
    .optional()
    .or(z.literal('').transform(() => undefined))
    .nullable(),
  numLicencia: texto('El número de licencia', 30).transform((v) => v.toUpperCase()),
  categoriaLicencia: z.enum(CATEGORIAS_LICENCIA, {
    errorMap: () => ({ message: `La categoría de licencia debe ser una de: ${CATEGORIAS_LICENCIA.join(', ')}.` }),
  }),
  vencimientoLicencia: z
    .string({ required_error: 'La fecha de vencimiento de la licencia es obligatoria.' })
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de vencimiento debe tener el formato AAAA-MM-DD.')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v),
      'La fecha de vencimiento no es una fecha válida.'),
});

// Al editar se puede pasar de ACTIVO a SUSPENDIDO y viceversa; para INACTIVO está "desactivar".
const edicionSchema = conductorSchema.extend({
  estado: z.enum(['ACTIVO', 'SUSPENDIDO'], {
    errorMap: () => ({ message: 'El estado debe ser ACTIVO o SUSPENDIDO. Para dar de baja usa "Desactivar".' }),
  }).default('ACTIVO'),
});

function validar(schema, cuerpo) {
  const resultado = schema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(
      400,
      'DATOS_INVALIDOS',
      resultado.error.errors[0]?.message || 'Revisa los datos del conductor.',
      resultado.error.flatten().fieldErrors,
    );
  }
  return resultado.data;
}

/** Consulta base: una fila por conductor con sus datos personales y su teléfono principal. */
function consultaConductores() {
  return knex('conductor as c')
    .join('trabajador as t', 't.id_trabajador', 'c.id_trabajador')
    .join('perfil as p', 'p.id_perfil', 't.id_perfil')
    .join('usuario as u', 'u.id_usuario', 'p.id_usuario')
    .select(
      'c.id_conductor', 'c.num_licencia', 'c.categoria_licencia', 'c.estado',
      knex.raw("to_char(c.vencimiento_licencia, 'YYYY-MM-DD') as vencimiento_licencia"),
      knex.raw('c.vencimiento_licencia < CURRENT_DATE as licencia_vencida'),
      'u.id_usuario', 'u.nombres', 'u.apellidos', 'u.documento', 'u.correo',
      knex.raw('(select min(telefono) from usuario_telefono ut where ut.id_usuario = u.id_usuario) as telefono'),
    );
}

const aRespuesta = (f) => ({
  idConductor: f.id_conductor,
  idUsuario: f.id_usuario,
  nombres: f.nombres,
  apellidos: f.apellidos,
  nombreCompleto: `${f.nombres} ${f.apellidos || ''}`.trim(),
  documento: f.documento,
  correo: f.correo,
  telefono: f.telefono,
  numLicencia: f.num_licencia,
  categoriaLicencia: f.categoria_licencia,
  vencimientoLicencia: f.vencimiento_licencia,
  licenciaVencida: f.licencia_vencida,
  estado: f.estado,
  activo: f.estado !== 'INACTIVO',
});

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

async function buscarPorId(id) {
  const idNum = idValido(id);
  const fila = idNum && await consultaConductores().where('c.id_conductor', idNum).first();
  if (!fila) throw crearError(404, 'CONDUCTOR_NO_ENCONTRADO', 'No existe un conductor con ese identificador.');
  return fila;
}

/**
 * Documento, licencia y correo no se pueden repetir. Se revisan antes de guardar para
 * devolver un mensaje por campo (409); la base también lo impide con índices únicos.
 */
async function revisarDuplicados(trx, datos, idUsuarioActual = null, idConductorActual = null) {
  const detalles = {};

  const documento = await trx('usuario').where({ documento: datos.documento })
    .modify((q) => idUsuarioActual && q.whereNot('id_usuario', idUsuarioActual)).first('id_usuario');
  if (documento) detalles.documento = ['Ya existe una persona registrada con ese documento.'];

  const licencia = await trx('conductor').whereRaw('upper(num_licencia) = ?', [datos.numLicencia])
    .modify((q) => idConductorActual && q.whereNot('id_conductor', idConductorActual)).first('id_conductor');
  if (licencia) detalles.numLicencia = ['Ya existe un conductor con ese número de licencia.'];

  const correo = await trx('usuario').whereRaw('lower(correo) = ?', [datos.correo])
    .modify((q) => idUsuarioActual && q.whereNot('id_usuario', idUsuarioActual)).first('id_usuario');
  if (correo) detalles.correo = ['Ya existe un usuario registrado con ese correo.'];

  if (Object.keys(detalles).length) {
    throw crearError(409, 'CONDUCTOR_DUPLICADO', Object.values(detalles)[0][0], detalles);
  }
}

/** Si dos peticiones llegan a la vez, el índice único de la base responde; se traduce igual. */
function traducirErrorUnico(error) {
  if (error.code !== '23505') return error;
  const campos = {
    usuario_documento_unique: ['documento', 'Ya existe una persona registrada con ese documento.'],
    conductor_num_licencia_unique: ['numLicencia', 'Ya existe un conductor con ese número de licencia.'],
    uq_usuario_correo: ['correo', 'Ya existe un usuario registrado con ese correo.'],
  };
  const [campo, mensaje] = campos[error.constraint] || [null, 'Ya existe un registro con esos datos.'];
  return crearError(409, 'CONDUCTOR_DUPLICADO', mensaje, campo ? { [campo]: [mensaje] } : undefined);
}

async function guardarTelefono(trx, idUsuario, telefono) {
  await trx('usuario_telefono').where({ id_usuario: idUsuario }).del();
  if (telefono) await trx('usuario_telefono').insert({ id_usuario: idUsuario, telefono });
}

async function listar(req, res, next) {
  try {
    const buscar = String(req.query.buscar || '').trim();
    const estado = String(req.query.estado || '').trim().toUpperCase();
    const incluirInactivos = req.query.incluirInactivos === 'true';

    if (estado && !ESTADOS.includes(estado)) {
      throw crearError(400, 'DATOS_INVALIDOS', `El estado debe ser uno de: ${ESTADOS.join(', ')}.`);
    }

    const filas = await consultaConductores()
      .modify((q) => {
        if (estado) q.where('c.estado', estado);
        else if (!incluirInactivos) q.whereNot('c.estado', 'INACTIVO');
        if (buscar) {
          const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
          q.where((w) => w
            .whereRaw("u.nombres || ' ' || coalesce(u.apellidos, '') ilike ?", [patron])
            .orWhere('u.documento', 'ilike', patron)
            .orWhere('c.num_licencia', 'ilike', patron));
        }
      })
      .orderBy([{ column: 'u.apellidos' }, { column: 'u.nombres' }]);

    res.json({ conductores: filas.map(aRespuesta) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ conductor: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(conductorSchema, req.body);

    const idConductor = await knex.transaction(async (trx) => {
      await revisarDuplicados(trx, datos);

      const rol = await trx('rol').where({ nombre_rol: 'CONDUCTOR' }).first('id_rol');
      if (!rol) throw crearError(500, 'CONFIGURACION_INCOMPLETA', 'Falta el rol CONDUCTOR. Ejecuta npm run db:seed.');

      // Los conductores no inician sesión en el panel: su contraseña es aleatoria y nadie la conoce.
      const [{ id_usuario: idUsuario }] = await trx('usuario').insert({
        nombres: datos.nombres,
        apellidos: datos.apellidos,
        documento: datos.documento,
        correo: datos.correo,
        nombre_usuario: await nombreUsuarioLibre(trx, datos.correo),
        contrasena_hash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10),
      }).returning('id_usuario');

      await guardarTelefono(trx, idUsuario, datos.telefono);

      const [{ id_perfil: idPerfil }] = await trx('perfil')
        .insert({ id_usuario: idUsuario, id_rol: rol.id_rol }).returning('id_perfil');
      const [{ id_trabajador: idTrabajador }] = await trx('trabajador')
        .insert({ id_perfil: idPerfil, cargo: 'Conductor' }).returning('id_trabajador');
      const [{ id_conductor: id }] = await trx('conductor').insert({
        id_trabajador: idTrabajador,
        num_licencia: datos.numLicencia,
        categoria_licencia: datos.categoriaLicencia,
        vencimiento_licencia: datos.vencimientoLicencia,
      }).returning('id_conductor');

      return id;
    });

    res.status(201).json({ conductor: aRespuesta(await buscarPorId(idConductor)) });
  } catch (error) {
    next(traducirErrorUnico(error));
  }
}

async function editar(req, res, next) {
  try {
    const datos = validar(edicionSchema, req.body);

    await knex.transaction(async (trx) => {
      const actual = await trx('conductor as c')
        .join('trabajador as t', 't.id_trabajador', 'c.id_trabajador')
        .join('perfil as p', 'p.id_perfil', 't.id_perfil')
        .where('c.id_conductor', idValido(req.params.id) ?? 0)
        .forUpdate()
        .first('c.id_conductor', 'c.estado', 't.id_trabajador', 'p.id_usuario');

      if (!actual) throw crearError(404, 'CONDUCTOR_NO_ENCONTRADO', 'No existe un conductor con ese identificador.');
      if (actual.estado === 'INACTIVO') {
        throw crearError(409, 'CONDUCTOR_DESACTIVADO', 'El conductor está desactivado y no se puede editar.');
      }

      await revisarDuplicados(trx, datos, actual.id_usuario, actual.id_conductor);

      await trx('usuario').where({ id_usuario: actual.id_usuario }).update({
        nombres: datos.nombres,
        apellidos: datos.apellidos,
        documento: datos.documento,
        correo: datos.correo,
      });
      await guardarTelefono(trx, actual.id_usuario, datos.telefono);
      await trx('conductor').where({ id_conductor: actual.id_conductor }).update({
        num_licencia: datos.numLicencia,
        categoria_licencia: datos.categoriaLicencia,
        vencimiento_licencia: datos.vencimientoLicencia,
        estado: datos.estado,
      });
    });

    res.json({ conductor: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(traducirErrorUnico(error));
  }
}

async function desactivar(req, res, next) {
  try {
    await knex.transaction(async (trx) => {
      const actual = await trx('conductor').where('id_conductor', idValido(req.params.id) ?? 0)
        .forUpdate().first('id_conductor', 'id_trabajador', 'estado');

      if (!actual) throw crearError(404, 'CONDUCTOR_NO_ENCONTRADO', 'No existe un conductor con ese identificador.');
      if (actual.estado === 'INACTIVO') {
        throw crearError(409, 'CONDUCTOR_YA_DESACTIVADO', 'El conductor ya está desactivado.');
      }

      await trx('conductor').where({ id_conductor: actual.id_conductor }).update({ estado: 'INACTIVO' });
      await trx('trabajador').where({ id_trabajador: actual.id_trabajador }).update({ estado: 'INACTIVO' });
    });

    res.json({ conductor: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, consultar, registrar, editar, desactivar, CATEGORIAS_LICENCIA };

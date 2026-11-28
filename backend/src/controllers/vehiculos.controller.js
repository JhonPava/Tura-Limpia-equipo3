const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');

const ESTADOS_OPERATIVOS = ['DISPONIBLE', 'EN_SERVICIO', 'MANTENIMIENTO', 'FUERA_SERVICIO'];

// genero: 'o' para "El modelo es obligatorio", 'a' para "La placa es obligatoria"
const texto = (campo, max, genero = 'o') => z
  .string({ required_error: `${campo} es obligatori${genero}.`, invalid_type_error: `${campo} no es válid${genero}.` })
  .trim()
  .min(1, `${campo} es obligatori${genero}.`)
  .max(max, `${campo} admite máximo ${max} caracteres.`);

const fechaAdquisicion = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha de adquisición debe tener el formato AAAA-MM-DD.')
  .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`))
    && new Date(`${v}T00:00:00Z`).toISOString().startsWith(v),
  'La fecha de adquisición no es una fecha válida.')
  .nullable()
  .optional()
  .or(z.literal('').transform(() => null));

const vehiculoSchema = z.object({
  // Se quitan espacios y guiones para que "tlp-101" y "TLP 101" cuenten como la misma placa TLP101
  placa: texto('La placa', 10, 'a')
    .transform((v) => v.toUpperCase().replace(/[\s-]/g, ''))
    .pipe(z.string().regex(/^[A-Z]{3}\d{3}$/, 'La placa debe tener 3 letras y 3 números, por ejemplo ABC123.')),
  numInterno: texto('El número interno', 20).transform((v) => v.toUpperCase()),
  tipo: texto('El tipo', 30),
  marca: texto('La marca', 50, 'a'),
  modelo: texto('El modelo', 50),
  // Acepta número o texto con número ("11.5"); vacío cuenta como "no llegó"
  capacidadTon: z.preprocess(
    (v) => {
      if (v === '' || v === null || v === undefined) return undefined;
      return typeof v === 'string' ? Number(v.replace(',', '.')) : v;
    },
    z.number({ required_error: 'La capacidad es obligatoria.', invalid_type_error: 'La capacidad debe ser un número.' })
      .positive('La capacidad debe ser mayor que cero.')
      .max(999.99, 'La capacidad no puede superar 999.99 toneladas.')
      .refine((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-8,
        'La capacidad admite máximo dos decimales.'),
  ),
  fechaAdquisicion,
  estadoOperativo: z.enum(ESTADOS_OPERATIVOS, {
    errorMap: () => ({ message: `El estado operativo debe ser uno de: ${ESTADOS_OPERATIVOS.join(', ')}.` }),
  }).default('DISPONIBLE'),
});

function validar(schema, cuerpo) {
  const resultado = schema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(
      400,
      'DATOS_INVALIDOS',
      resultado.error.errors[0]?.message || 'Revisa los datos del vehículo.',
      resultado.error.flatten().fieldErrors,
    );
  }
  return resultado.data;
}

function consultaVehiculos() {
  return knex('vehiculo').select(
    'id_vehiculo', 'placa', 'num_interno', 'tipo', 'marca', 'modelo',
    'capacidad_ton', 'estado_operativo', 'activo',
    knex.raw("to_char(fecha_adquisicion, 'YYYY-MM-DD') as fecha_adquisicion"),
  );
}

const aRespuesta = (v) => ({
  idVehiculo: v.id_vehiculo,
  placa: v.placa,
  numInterno: v.num_interno,
  tipo: v.tipo,
  marca: v.marca,
  modelo: v.modelo,
  capacidadTon: Number(v.capacidad_ton),
  fechaAdquisicion: v.fecha_adquisicion,
  estadoOperativo: v.estado_operativo,
  activo: v.activo,
});

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

async function buscarPorId(id) {
  const idNum = idValido(id);
  const fila = idNum && await consultaVehiculos().where('id_vehiculo', idNum).first();
  if (!fila) throw crearError(404, 'VEHICULO_NO_ENCONTRADO', 'No existe un vehículo con ese identificador.');
  return fila;
}

async function revisarDuplicados(trx, datos, idActual = null) {
  const detalles = {};
  const placa = await trx('vehiculo').whereRaw('upper(placa) = ?', [datos.placa])
    .modify((q) => idActual && q.whereNot('id_vehiculo', idActual)).first('id_vehiculo');
  if (placa) detalles.placa = ['Ya existe un vehículo con esa placa.'];

  const numInterno = await trx('vehiculo').whereRaw('upper(num_interno) = ?', [datos.numInterno])
    .modify((q) => idActual && q.whereNot('id_vehiculo', idActual)).first('id_vehiculo');
  if (numInterno) detalles.numInterno = ['Ya existe un vehículo con ese número interno.'];

  if (Object.keys(detalles).length) {
    throw crearError(409, 'VEHICULO_DUPLICADO', Object.values(detalles)[0][0], detalles);
  }
}

function traducirErrorUnico(error) {
  if (error.code !== '23505') return error;
  const campos = {
    vehiculo_placa_unique: ['placa', 'Ya existe un vehículo con esa placa.'],
    vehiculo_num_interno_unique: ['numInterno', 'Ya existe un vehículo con ese número interno.'],
  };
  const [campo, mensaje] = campos[error.constraint] || [null, 'Ya existe un registro con esos datos.'];
  return crearError(409, 'VEHICULO_DUPLICADO', mensaje, campo ? { [campo]: [mensaje] } : undefined);
}

async function listar(req, res, next) {
  try {
    const buscar = String(req.query.buscar || '').trim();
    const estadoOperativo = String(req.query.estadoOperativo || '').trim().toUpperCase();
    const incluirInactivos = req.query.incluirInactivos === 'true';

    if (estadoOperativo && !ESTADOS_OPERATIVOS.includes(estadoOperativo)) {
      throw crearError(400, 'DATOS_INVALIDOS', `El estado operativo debe ser uno de: ${ESTADOS_OPERATIVOS.join(', ')}.`);
    }

    const filas = await consultaVehiculos()
      .modify((q) => {
        if (estadoOperativo) q.where('estado_operativo', estadoOperativo);
        if (!incluirInactivos) q.where({ activo: true });
        if (buscar) {
          const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
          q.where((w) => w
            .where('placa', 'ilike', patron)
            .orWhere('num_interno', 'ilike', patron)
            .orWhere('tipo', 'ilike', patron)
            .orWhere('marca', 'ilike', patron)
            .orWhere('modelo', 'ilike', patron));
        }
      })
      .orderBy('placa');

    res.json({ vehiculos: filas.map(aRespuesta) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ vehiculo: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(vehiculoSchema, req.body);
    const [{ id_vehiculo: id }] = await knex.transaction(async (trx) => {
      await revisarDuplicados(trx, datos);
      return trx('vehiculo').insert({
        placa: datos.placa,
        num_interno: datos.numInterno,
        tipo: datos.tipo,
        marca: datos.marca,
        modelo: datos.modelo,
        capacidad_ton: datos.capacidadTon,
        fecha_adquisicion: datos.fechaAdquisicion ?? null,
        estado_operativo: datos.estadoOperativo,
      }).returning('id_vehiculo');
    });

    res.status(201).json({ vehiculo: aRespuesta(await buscarPorId(id)) });
  } catch (error) {
    next(traducirErrorUnico(error));
  }
}

async function editar(req, res, next) {
  try {
    const datos = validar(vehiculoSchema, req.body);

    await knex.transaction(async (trx) => {
      const actual = await trx('vehiculo').where('id_vehiculo', idValido(req.params.id) ?? 0)
        .forUpdate().first('id_vehiculo', 'activo');

      if (!actual) throw crearError(404, 'VEHICULO_NO_ENCONTRADO', 'No existe un vehículo con ese identificador.');
      if (!actual.activo) {
        throw crearError(409, 'VEHICULO_DESACTIVADO', 'El vehículo está desactivado y no se puede editar.');
      }

      await revisarDuplicados(trx, datos, actual.id_vehiculo);
      await trx('vehiculo').where({ id_vehiculo: actual.id_vehiculo }).update({
        placa: datos.placa,
        num_interno: datos.numInterno,
        tipo: datos.tipo,
        marca: datos.marca,
        modelo: datos.modelo,
        capacidad_ton: datos.capacidadTon,
        fecha_adquisicion: datos.fechaAdquisicion ?? null,
        estado_operativo: datos.estadoOperativo,
      });
    });

    res.json({ vehiculo: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(traducirErrorUnico(error));
  }
}

async function desactivar(req, res, next) {
  try {
    await knex.transaction(async (trx) => {
      const actual = await trx('vehiculo').where('id_vehiculo', idValido(req.params.id) ?? 0)
        .forUpdate().first('id_vehiculo', 'activo');

      if (!actual) throw crearError(404, 'VEHICULO_NO_ENCONTRADO', 'No existe un vehículo con ese identificador.');
      if (!actual.activo) {
        throw crearError(409, 'VEHICULO_YA_DESACTIVADO', 'El vehículo ya está desactivado.');
      }

      await trx('vehiculo').where({ id_vehiculo: actual.id_vehiculo }).update({ activo: false });
    });

    res.json({ vehiculo: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, consultar, registrar, editar, desactivar };

const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');

const ESTADOS = ['ACTIVO', 'INACTIVO'];

const barrioSchema = z.object({
  nombre: z
    .string({ required_error: 'El nombre del barrio es obligatorio.', invalid_type_error: 'El nombre del barrio no es válido.' })
    .trim()
    .min(1, 'El nombre del barrio es obligatorio.')
    .max(100, 'El nombre del barrio admite máximo 100 caracteres.'),
  // Comuna o sector al que pertenece; opcional. Vacío se guarda como "sin comuna".
  comuna: z
    .string({ invalid_type_error: 'La comuna no es válida.' })
    .trim()
    .max(50, 'La comuna admite máximo 50 caracteres.')
    .nullable()
    .optional()
    .transform((v) => v || null),
  estado: z.enum(ESTADOS, {
    errorMap: () => ({ message: 'El estado debe ser ACTIVO o INACTIVO.' }),
  }).default('ACTIVO'),
});

function validar(cuerpo) {
  const resultado = barrioSchema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(
      400,
      'DATOS_INVALIDOS',
      resultado.error.errors[0]?.message || 'Revisa los datos del barrio.',
      resultado.error.flatten().fieldErrors,
    );
  }
  return resultado.data;
}

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

// Cada barrio con el número de rutas (no inactivas) que pasan por él.
function consultaBarrios() {
  return knex('barrio as b').select(
    'b.id_barrio', 'b.nombre_barrio', 'b.comuna', 'b.estado',
    knex.raw(`(
      SELECT count(DISTINCT mi.id_macroruta)::int
        FROM parada_ruta pr
        JOIN microruta mi ON mi.id_microruta = pr.id_microruta
        JOIN macroruta ma ON ma.id_macroruta = mi.id_macroruta
       WHERE pr.id_barrio = b.id_barrio AND pr.estado = 'ACTIVA' AND ma.estado <> 'INACTIVA'
    ) as rutas`),
  );
}

const aRespuesta = (b) => ({
  idBarrio: b.id_barrio,
  nombre: b.nombre_barrio,
  comuna: b.comuna,
  estado: b.estado,
  rutas: b.rutas,
});

async function buscarPorId(id) {
  const idNum = idValido(id);
  const fila = idNum && await consultaBarrios().where('b.id_barrio', idNum).first();
  if (!fila) throw crearError(404, 'BARRIO_NO_ENCONTRADO', 'No existe un barrio con ese identificador.');
  return fila;
}

// "Centro" y "centro" en la misma comuna cuentan como el mismo barrio.
async function revisarDuplicado(trx, datos, idActual = null) {
  const repetido = await trx('barrio')
    .whereRaw('lower(nombre_barrio) = lower(?)', [datos.nombre])
    .whereRaw("lower(coalesce(comuna, '')) = lower(?)", [datos.comuna || ''])
    .modify((q) => idActual && q.whereNot('id_barrio', idActual))
    .first('id_barrio');
  if (repetido) {
    const mensaje = datos.comuna
      ? `Ya existe el barrio ${datos.nombre} en ${datos.comuna}.`
      : `Ya existe un barrio llamado ${datos.nombre}.`;
    throw crearError(409, 'BARRIO_DUPLICADO', mensaje, { nombre: [mensaje] });
  }
}

async function listar(req, res, next) {
  try {
    const buscar = String(req.query.buscar || '').trim();
    const incluirInactivos = req.query.incluirInactivos === 'true';

    const filas = await consultaBarrios()
      .modify((q) => {
        if (!incluirInactivos) q.where('b.estado', 'ACTIVO');
        if (buscar) {
          const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
          q.where((w) => w.where('b.nombre_barrio', 'ilike', patron).orWhere('b.comuna', 'ilike', patron));
        }
      })
      .orderBy('b.nombre_barrio');

    res.json({ barrios: filas.map(aRespuesta) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ barrio: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(req.body);
    const [{ id_barrio: id }] = await knex.transaction(async (trx) => {
      await revisarDuplicado(trx, datos);
      return trx('barrio')
        .insert({ nombre_barrio: datos.nombre, comuna: datos.comuna, estado: datos.estado })
        .returning('id_barrio');
    });
    res.status(201).json({ barrio: aRespuesta(await buscarPorId(id)) });
  } catch (error) {
    next(error);
  }
}

async function editar(req, res, next) {
  try {
    const datos = validar(req.body);
    await knex.transaction(async (trx) => {
      const actual = await trx('barrio').where('id_barrio', idValido(req.params.id) ?? 0)
        .forUpdate().first('id_barrio');
      if (!actual) throw crearError(404, 'BARRIO_NO_ENCONTRADO', 'No existe un barrio con ese identificador.');

      await revisarDuplicado(trx, datos, actual.id_barrio);
      await trx('barrio').where({ id_barrio: actual.id_barrio })
        .update({ nombre_barrio: datos.nombre, comuna: datos.comuna, estado: datos.estado });
    });
    res.json({ barrio: aRespuesta(await buscarPorId(req.params.id)) });
  } catch (error) {
    next(error);
  }
}

module.exports = { listar, consultar, registrar, editar };

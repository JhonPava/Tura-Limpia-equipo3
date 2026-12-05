const { z } = require('zod');
const knex = require('../db');
const { crearError } = require('../middleware/errors');

const TIPOS_SERVICIO = ['RECOLECCION', 'BARRIDO'];
const ESTADOS = ['ACTIVA', 'SUSPENDIDA'];

// Zona de Buenaventura (casco urbano, isla de Cascajal y zona rural cercana).
// Un punto fuera de este recuadro casi siempre es un clic equivocado en el mapa.
const LIMITES = { latMin: 3.5, latMax: 4.3, lngMin: -77.5, lngMax: -76.8 };
const MAX_PUNTOS = 500;

const rutaSchema = z.object({
  nombre: z
    .string({ required_error: 'El nombre de la ruta es obligatorio.', invalid_type_error: 'El nombre de la ruta no es válido.' })
    .trim()
    .min(1, 'El nombre de la ruta es obligatorio.')
    .max(100, 'El nombre de la ruta admite máximo 100 caracteres.'),
  descripcion: z
    .string({ required_error: 'La descripción es obligatoria.', invalid_type_error: 'La descripción no es válida.' })
    .trim()
    .min(1, 'La descripción es obligatoria.')
    .max(500, 'La descripción admite máximo 500 caracteres.'),
  tipoServicio: z.enum(TIPOS_SERVICIO, {
    errorMap: () => ({ message: 'El tipo de servicio debe ser RECOLECCION o BARRIDO.' }),
  }),
  // Barrios por los que pasa la ruta, en el orden del recorrido. Opcional.
  barrios: z
    .array(z.number({ invalid_type_error: 'Cada barrio debe ser un identificador numérico.' }).int().positive(), {
      invalid_type_error: 'Los barrios deben ser una lista.',
    })
    .max(50, 'Una ruta admite máximo 50 barrios.')
    .refine((lista) => new Set(lista).size === lista.length, 'Un barrio está repetido en la lista.')
    .default([]),
});

// El trazado es un GeoJSON LineString: puntos [longitud, latitud] del inicio al final.
const trazadoSchema = z.object({
  type: z.literal('LineString', { errorMap: () => ({ message: 'El trazado debe ser un GeoJSON de tipo LineString.' }) }),
  coordinates: z
    .array(
      z.tuple([z.number(), z.number()], { errorMap: () => ({ message: 'Cada punto debe ser [longitud, latitud].' }) }),
      { invalid_type_error: 'El trazado debe traer la lista de puntos (coordinates).' },
    )
    .min(2, 'El recorrido necesita al menos dos puntos: el inicio y el final.')
    .max(MAX_PUNTOS, `El recorrido admite máximo ${MAX_PUNTOS} puntos.`),
}, { required_error: 'Falta el trazado.', invalid_type_error: 'El trazado no es válido.' })
  .superRefine((t, ctx) => {
    t.coordinates.forEach(([lng, lat], i) => {
      if (lat < LIMITES.latMin || lat > LIMITES.latMax || lng < LIMITES.lngMin || lng > LIMITES.lngMax) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `El punto ${i + 1} está fuera de Buenaventura.` });
      }
    });
  });

function validar(schema, cuerpo, mensaje) {
  const resultado = schema.safeParse(cuerpo ?? {});
  if (!resultado.success) {
    throw crearError(400, 'DATOS_INVALIDOS', resultado.error.errors[0]?.message || mensaje,
      resultado.error.flatten().fieldErrors);
  }
  return resultado.data;
}

function idValido(valor) {
  const id = Number(valor);
  return Number.isInteger(id) && id > 0 && id <= 2147483647 ? id : null;
}

const noExiste = () => crearError(404, 'RUTA_NO_EXISTE', 'No existe una ruta con ese identificador.');

// Las rutas INACTIVA (dadas de baja) no se muestran en el módulo.
function consultaRutas() {
  return knex('macroruta as m')
    .whereNot('m.estado', 'INACTIVA')
    .select(
      'm.id_macroruta', 'm.nombre_macroruta', 'm.descripcion', 'm.tipo_servicio', 'm.estado', 'm.trazado',
      knex.raw("to_char(m.trazado_actualizado_en AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD\"T\"HH24:MI') as trazado_actualizado_en"),
      knex.raw(`(
        SELECT count(*)::int FROM programacion_ruta p
         WHERE p.id_macroruta = m.id_macroruta AND p.estado = 'ACTIVA'
      ) as programaciones_activas`),
      knex.raw(`COALESCE((
        SELECT json_agg(json_build_object('idBarrio', b.id_barrio, 'nombre', b.nombre_barrio)
                        ORDER BY mi.id_microruta, pr.orden_visita)
          FROM microruta mi
          JOIN parada_ruta pr ON pr.id_microruta = mi.id_microruta AND pr.estado = 'ACTIVA'
          JOIN barrio b ON b.id_barrio = pr.id_barrio
         WHERE mi.id_macroruta = m.id_macroruta
      ), '[]'::json) as barrios`),
    );
}

const aRespuesta = (r, { conTrazado = false } = {}) => ({
  idRuta: r.id_macroruta,
  nombre: r.nombre_macroruta,
  descripcion: r.descripcion,
  tipoServicio: r.tipo_servicio,
  estado: r.estado,
  tieneTrazado: Boolean(r.trazado),
  puntos: r.trazado ? r.trazado.coordinates.length : 0,
  trazadoActualizadoEn: r.trazado_actualizado_en,
  barrios: r.barrios,
  programacionesActivas: r.programaciones_activas,
  ...(conTrazado ? { trazado: r.trazado } : {}),
});

async function buscarPorId(id) {
  const idNum = idValido(id);
  const fila = idNum && await consultaRutas().where('m.id_macroruta', idNum).first();
  if (!fila) throw noExiste();
  return fila;
}

async function revisarNombre(trx, nombre, idActual = null) {
  const repetida = await trx('macroruta')
    .whereRaw('lower(nombre_macroruta) = lower(?)', [nombre])
    .modify((q) => idActual && q.whereNot('id_macroruta', idActual))
    .first('id_macroruta');
  if (repetida) {
    const mensaje = 'Ya existe una ruta con ese nombre.';
    throw crearError(409, 'RUTA_DUPLICADA', mensaje, { nombre: [mensaje] });
  }
}

async function revisarBarrios(trx, ids) {
  if (!ids.length) return;
  const encontrados = await trx('barrio').whereIn('id_barrio', ids).select('id_barrio');
  if (encontrados.length !== ids.length) {
    const mensaje = 'Uno de los barrios seleccionados no existe.';
    throw crearError(400, 'DATOS_INVALIDOS', mensaje, { barrios: [mensaje] });
  }
}

/**
 * Guarda los barrios de la ruta como paradas de su microruta principal, en el orden recibido.
 * - Las paradas de barrios que siguen en la lista se reordenan.
 * - Las de barrios que salen se borran; si ya tienen recorridos registrados
 *   (cumplimiento_parada) se marcan INACTIVA para no perder el historial.
 */
async function sincronizarBarrios(trx, idMacroruta, nombreRuta, ids) {
  let microruta = await trx('microruta').where({ id_macroruta: idMacroruta }).orderBy('id_microruta').first('id_microruta');
  if (!microruta) {
    if (!ids.length) return;
    [microruta] = await trx('microruta')
      .insert({ id_macroruta: idMacroruta, nombre_microruta: `Recorrido de ${nombreRuta}`.slice(0, 100) })
      .returning('id_microruta');
  }
  const idMicro = microruta.id_microruta;

  const actuales = await trx('parada_ruta').where({ id_microruta: idMicro, estado: 'ACTIVA' })
    .select('id_parada', 'id_barrio');

  // Primero se corren las paradas activas a un orden temporal único (10000 + id),
  // así el reordenamiento no choca con la regla "un orden por microruta".
  if (actuales.length) {
    await trx('parada_ruta').whereIn('id_parada', actuales.map((p) => p.id_parada))
      .update({ orden_visita: knex.raw('10000 + (id_parada % 20000)') });
  }

  for (const [i, idBarrio] of ids.entries()) {
    const existente = actuales.find((p) => p.id_barrio === idBarrio);
    if (existente) {
      await trx('parada_ruta').where({ id_parada: existente.id_parada }).update({ orden_visita: i + 1 });
    } else {
      await trx('parada_ruta').insert({ id_microruta: idMicro, id_barrio: idBarrio, orden_visita: i + 1 });
    }
  }

  const salen = actuales.filter((p) => !ids.includes(p.id_barrio)).map((p) => p.id_parada);
  if (salen.length) {
    const conHistorial = (await trx('cumplimiento_parada').whereIn('id_parada', salen).distinct('id_parada'))
      .map((f) => f.id_parada);
    await trx('parada_ruta').whereIn('id_parada', conHistorial).update({ estado: 'INACTIVA' });
    await trx('parada_ruta').whereIn('id_parada', salen.filter((id) => !conHistorial.includes(id))).del();
  }
}

async function listar(req, res, next) {
  try {
    const buscar = String(req.query.buscar || '').trim();
    const estado = String(req.query.estado || '').trim().toUpperCase();
    const tipoServicio = String(req.query.tipoServicio || '').trim().toUpperCase();

    if (estado && !ESTADOS.includes(estado)) {
      throw crearError(400, 'DATOS_INVALIDOS', 'El estado debe ser ACTIVA o SUSPENDIDA.');
    }
    if (tipoServicio && !TIPOS_SERVICIO.includes(tipoServicio)) {
      throw crearError(400, 'DATOS_INVALIDOS', 'El tipo de servicio debe ser RECOLECCION o BARRIDO.');
    }

    const filas = await consultaRutas()
      .modify((q) => {
        if (estado) q.where('m.estado', estado);
        if (tipoServicio) q.where('m.tipo_servicio', tipoServicio);
        if (buscar) {
          const patron = `%${buscar.replace(/[\\%_]/g, '\\$&')}%`;
          q.where((w) => w.where('m.nombre_macroruta', 'ilike', patron).orWhere('m.descripcion', 'ilike', patron));
        }
      })
      .orderBy('m.nombre_macroruta');

    res.json({ rutas: filas.map((r) => aRespuesta(r)) });
  } catch (error) {
    next(error);
  }
}

async function consultar(req, res, next) {
  try {
    res.json({ ruta: aRespuesta(await buscarPorId(req.params.id), { conTrazado: true }) });
  } catch (error) {
    next(error);
  }
}

async function registrar(req, res, next) {
  try {
    const datos = validar(rutaSchema, req.body, 'Revisa los datos de la ruta.');
    const id = await knex.transaction(async (trx) => {
      await revisarNombre(trx, datos.nombre);
      await revisarBarrios(trx, datos.barrios);
      const [fila] = await trx('macroruta').insert({
        nombre_macroruta: datos.nombre,
        descripcion: datos.descripcion,
        tipo_servicio: datos.tipoServicio,
        estado: 'ACTIVA',
      }).returning('id_macroruta');
      await sincronizarBarrios(trx, fila.id_macroruta, datos.nombre, datos.barrios);
      return fila.id_macroruta;
    });
    res.status(201).json({ ruta: aRespuesta(await buscarPorId(id), { conTrazado: true }) });
  } catch (error) {
    next(error);
  }
}

async function bloquearRuta(trx, id) {
  const actual = await trx('macroruta').where('id_macroruta', idValido(id) ?? 0)
    .whereNot('estado', 'INACTIVA').forUpdate().first('id_macroruta', 'nombre_macroruta', 'estado');
  if (!actual) throw noExiste();
  return actual;
}

async function editar(req, res, next) {
  try {
    const datos = validar(rutaSchema, req.body, 'Revisa los datos de la ruta.');
    await knex.transaction(async (trx) => {
      const actual = await bloquearRuta(trx, req.params.id);
      await revisarNombre(trx, datos.nombre, actual.id_macroruta);
      await revisarBarrios(trx, datos.barrios);
      await trx('macroruta').where({ id_macroruta: actual.id_macroruta }).update({
        nombre_macroruta: datos.nombre,
        descripcion: datos.descripcion,
        tipo_servicio: datos.tipoServicio,
      });
      await sincronizarBarrios(trx, actual.id_macroruta, datos.nombre, datos.barrios);
    });
    res.json({ ruta: aRespuesta(await buscarPorId(req.params.id), { conTrazado: true }) });
  } catch (error) {
    next(error);
  }
}

function cambiarEstado(nuevo) {
  return async (req, res, next) => {
    try {
      await knex.transaction(async (trx) => {
        const actual = await bloquearRuta(trx, req.params.id);
        if (actual.estado === nuevo) {
          throw crearError(409, nuevo === 'ACTIVA' ? 'RUTA_YA_ACTIVA' : 'RUTA_YA_SUSPENDIDA',
            nuevo === 'ACTIVA' ? 'La ruta ya está activa.' : 'La ruta ya está suspendida.');
        }
        await trx('macroruta').where({ id_macroruta: actual.id_macroruta }).update({ estado: nuevo });
      });
      res.json({ ruta: aRespuesta(await buscarPorId(req.params.id), { conTrazado: true }) });
    } catch (error) {
      next(error);
    }
  };
}

async function guardarTrazado(req, res, next) {
  try {
    const trazado = validar(trazadoSchema, req.body?.trazado, 'Revisa el trazado del recorrido.');
    // Se guardan máximo 6 decimales (unos 10 cm), suficiente para un recorrido en el mapa.
    const limpio = {
      type: 'LineString',
      coordinates: trazado.coordinates.map(([lng, lat]) => [Number(lng.toFixed(6)), Number(lat.toFixed(6))]),
    };
    await knex.transaction(async (trx) => {
      const actual = await bloquearRuta(trx, req.params.id);
      await trx('macroruta').where({ id_macroruta: actual.id_macroruta })
        .update({ trazado: JSON.stringify(limpio), trazado_actualizado_en: knex.fn.now() });
    });
    res.json({ ruta: aRespuesta(await buscarPorId(req.params.id), { conTrazado: true }) });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  listar,
  consultar,
  registrar,
  editar,
  activar: cambiarEstado('ACTIVA'),
  suspender: cambiarEstado('SUSPENDIDA'),
  guardarTrazado,
};

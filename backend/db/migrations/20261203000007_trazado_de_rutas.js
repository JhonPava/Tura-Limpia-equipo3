/**
 * Entrega 3: trazado de las rutas en el mapa.
 *
 * - macroruta.trazado: el recorrido dibujado en el mapa, guardado como GeoJSON LineString:
 *     { "type": "LineString", "coordinates": [[longitud, latitud], [longitud, latitud], ...] }
 *   Los puntos van en orden, del inicio al final del recorrido. Es NULL mientras la ruta
 *   no tenga trazado. GeoJSON es el formato estándar que entienden los mapas (Leaflet).
 * - Regla CHECK: si hay trazado, debe ser un LineString con al menos 2 puntos.
 * - macroruta.trazado_actualizado_en: cuándo se guardó el trazado por última vez.
 * - Índice por estado, porque el dashboard cuenta las rutas activas y suspendidas.
 *
 * Se usa jsonb (JSON guardado en binario) para que PostgreSQL valide que es JSON y se
 * pueda consultar por dentro (por ejemplo, contar los puntos con jsonb_array_length).
 *
 * Es una migración nueva: las anteriores no se modifican.
 *
 * @param {import('knex').Knex} knex
 */
exports.up = async (knex) => {
  await knex.schema.alterTable('macroruta', (t) => {
    t.jsonb('trazado');
    t.timestamp('trazado_actualizado_en', { useTz: true });
    t.check(
      "trazado IS NULL OR (trazado->>'type' = 'LineString' "
        + "AND jsonb_typeof(trazado->'coordinates') = 'array' "
        + "AND jsonb_array_length(trazado->'coordinates') >= 2)",
      [],
      'ck_macroruta_trazado_linestring',
    );
    t.index('estado', 'ix_macroruta_estado');
  });
};

exports.down = async (knex) => {
  await knex.schema.alterTable('macroruta', (t) => {
    t.dropIndex('estado', 'ix_macroruta_estado');
    t.dropChecks('ck_macroruta_trazado_linestring');
    t.dropColumn('trazado_actualizado_en');
    t.dropColumn('trazado');
  });
};

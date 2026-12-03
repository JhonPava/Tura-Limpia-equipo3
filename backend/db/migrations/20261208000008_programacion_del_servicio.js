/**
 * Entrega 4: programación del servicio.
 *
 * La entrega pide programar una ruta eligiendo ruta, vehículo, conductor, fechas y días,
 * con un turno (horario). Hasta ahora programacion_ruta exigía una cuadrilla y no tenía
 * vehículo, conductor ni turno. Esta migración:
 *
 * 1. programacion_ruta
 *    - id_cuadrilla deja de ser obligatoria (la cuadrilla es opcional).
 *    - Nuevas columnas id_vehiculo, id_conductor e id_turno (llaves foráneas).
 *    - Estados: ACTIVA, SUSPENDIDA, FINALIZADA, y además CANCELADA e INACTIVA
 *      (la entrega pide poder cancelar o desactivar una programación).
 *    - creado_en e índices para buscar por vehículo, conductor y turno.
 * 2. turno: un turno no puede empezar y terminar a la misma hora.
 * 3. Vista v_programacion_servicio: cada programación con el nombre de la ruta, la placa,
 *    el conductor, el horario del turno y los días, lista para el dashboard y las pantallas.
 * 4. fn_servicios_del_dia(fecha): las programaciones activas que tienen servicio ese día
 *    (la fecha está dentro de la vigencia y el día de la semana está en sus días).
 * 5. fn_conflictos_programacion(...): programaciones activas que ya usan el mismo vehículo
 *    o el mismo conductor, en el mismo turno, con fechas y días que se cruzan.
 *
 * Días de la semana: 1 = lunes ... 7 = domingo (igual que la tabla dia_semana y que
 * EXTRACT(ISODOW ...) en PostgreSQL).
 *
 * @param {import('knex').Knex} knex
 */
const ESTADOS_NUEVOS = ['ACTIVA', 'SUSPENDIDA', 'FINALIZADA', 'CANCELADA', 'INACTIVA'];
const ESTADOS_ANTERIORES = ['ACTIVA', 'SUSPENDIDA', 'FINALIZADA'];
const lista = (valores) => valores.map((v) => `'${v}'`).join(', ');

exports.up = async (knex) => {
  await knex.raw('ALTER TABLE programacion_ruta ALTER COLUMN id_cuadrilla DROP NOT NULL');
  await knex.raw('ALTER TABLE programacion_ruta DROP CONSTRAINT programacion_ruta_estado_check');

  await knex.schema.alterTable('programacion_ruta', (t) => {
    t.integer('id_vehiculo').references('id_vehiculo').inTable('vehiculo');
    t.integer('id_conductor').references('id_conductor').inTable('conductor');
    t.integer('id_turno').references('id_turno').inTable('turno');
    t.timestamp('creado_en', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.check(`estado IN (${lista(ESTADOS_NUEVOS)})`, [], 'programacion_ruta_estado_check');
    t.index('id_vehiculo', 'ix_programacion_vehiculo');
    t.index('id_conductor', 'ix_programacion_conductor');
    t.index('id_turno', 'ix_programacion_turno');
  });

  await knex.schema.alterTable('turno', (t) => {
    t.check('hora_inicio <> hora_fin', [], 'ck_turno_horas_distintas');
  });

  await knex.raw(`
    CREATE VIEW v_programacion_servicio AS
    SELECT
      p.id_programacion,
      p.estado,
      p.vigencia_desde,
      p.vigencia_hasta,
      m.id_macroruta,
      m.nombre_macroruta              AS ruta,
      m.tipo_servicio,
      m.estado                        AS estado_ruta,
      (m.trazado IS NOT NULL)         AS ruta_con_trazado,
      v.id_vehiculo,
      v.placa,
      v.estado_operativo,
      v.activo                        AS vehiculo_activo,
      c.id_conductor,
      u.nombres || ' ' || u.apellidos AS conductor,
      c.estado                        AS estado_conductor,
      t.id_turno,
      t.nombre_turno                  AS turno,
      t.hora_inicio,
      t.hora_fin,
      COALESCE(
        (SELECT array_agg(pd.id_dia ORDER BY pd.id_dia)
           FROM programacion_dia pd
          WHERE pd.id_programacion = p.id_programacion),
        '{}'::smallint[]
      )                               AS dias
    FROM programacion_ruta p
    JOIN macroruta m        ON m.id_macroruta = p.id_macroruta
    LEFT JOIN vehiculo v    ON v.id_vehiculo = p.id_vehiculo
    LEFT JOIN conductor c   ON c.id_conductor = p.id_conductor
    LEFT JOIN trabajador tr ON tr.id_trabajador = c.id_trabajador
    LEFT JOIN perfil pf     ON pf.id_perfil = tr.id_perfil
    LEFT JOIN usuario u     ON u.id_usuario = pf.id_usuario
    LEFT JOIN turno t       ON t.id_turno = p.id_turno
  `);

  await knex.raw(`
    CREATE FUNCTION fn_servicios_del_dia(p_fecha date)
    RETURNS SETOF v_programacion_servicio
    LANGUAGE sql STABLE AS $$
      SELECT *
        FROM v_programacion_servicio s
       WHERE s.estado = 'ACTIVA'
         AND p_fecha >= s.vigencia_desde
         AND (s.vigencia_hasta IS NULL OR p_fecha <= s.vigencia_hasta)
         AND EXTRACT(ISODOW FROM p_fecha)::smallint = ANY (s.dias)
       ORDER BY s.hora_inicio, s.ruta
    $$
  `);

  await knex.raw(`
    CREATE FUNCTION fn_conflictos_programacion(
      p_id_vehiculo integer,
      p_id_conductor integer,
      p_id_turno integer,
      p_desde date,
      p_hasta date,
      p_dias smallint[],
      p_excluir integer DEFAULT NULL
    )
    RETURNS TABLE (id_programacion integer, ruta varchar, recurso text, placa varchar, conductor text)
    LANGUAGE sql STABLE AS $$
      SELECT s.id_programacion, s.ruta,
             CASE WHEN s.id_vehiculo = p_id_vehiculo THEN 'VEHICULO' ELSE 'CONDUCTOR' END,
             s.placa, s.conductor
        FROM v_programacion_servicio s
       WHERE s.estado = 'ACTIVA'
         AND s.id_turno = p_id_turno
         AND (s.id_vehiculo = p_id_vehiculo OR s.id_conductor = p_id_conductor)
         AND (p_excluir IS NULL OR s.id_programacion <> p_excluir)
         AND daterange(s.vigencia_desde, s.vigencia_hasta, '[]')
             && daterange(p_desde, p_hasta, '[]')
         AND s.dias && p_dias
    $$
  `);
};

exports.down = async (knex) => {
  await knex.raw('DROP FUNCTION IF EXISTS fn_conflictos_programacion(integer, integer, integer, date, date, smallint[], integer)');
  await knex.raw('DROP FUNCTION IF EXISTS fn_servicios_del_dia(date)');
  await knex.raw('DROP VIEW IF EXISTS v_programacion_servicio');

  await knex.schema.alterTable('turno', (t) => {
    t.dropChecks('ck_turno_horas_distintas');
  });

  await knex.raw('ALTER TABLE programacion_ruta DROP CONSTRAINT programacion_ruta_estado_check');
  // Los estados nuevos no existían antes: se pasan a FINALIZADA para poder volver a la regla anterior
  await knex('programacion_ruta').whereIn('estado', ['CANCELADA', 'INACTIVA']).update({ estado: 'FINALIZADA' });
  await knex.schema.alterTable('programacion_ruta', (t) => {
    t.dropIndex('id_turno', 'ix_programacion_turno');
    t.dropIndex('id_conductor', 'ix_programacion_conductor');
    t.dropIndex('id_vehiculo', 'ix_programacion_vehiculo');
    t.dropColumn('creado_en');
    t.dropColumn('id_turno');
    t.dropColumn('id_conductor');
    t.dropColumn('id_vehiculo');
    t.check(`estado IN (${lista(ESTADOS_ANTERIORES)})`, [], 'programacion_ruta_estado_check');
  });
  // id_cuadrilla vuelve a ser obligatoria solo si todas las filas la tienen
  await knex.raw(`
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM programacion_ruta WHERE id_cuadrilla IS NULL) THEN
        ALTER TABLE programacion_ruta ALTER COLUMN id_cuadrilla SET NOT NULL;
      END IF;
    END $$
  `);
};

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Martes 15 de diciembre de 2026: el día de la revisión de la entrega 4.
const FECHA = '2026-12-15';
let headers;

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
});

test.after(async () => {
  await knex.destroy();
});

test('el dashboard trae las programaciones activas, las rutas programadas y los servicios de hoy', async () => {
  const response = await request(app).get('/api/dashboard').set(headers);
  assert.equal(response.status, 200);

  const activas = await knex('programacion_ruta').where({ estado: 'ACTIVA' }).count('* as total').first();
  const rutas = await knex('programacion_ruta').where({ estado: 'ACTIVA' }).countDistinct('id_macroruta as total').first();
  const hoy = await knex.raw("SELECT count(*) FROM fn_servicios_del_dia((now() AT TIME ZONE 'America/Bogota')::date)");
  assert.deepEqual(response.body.programacion, {
    activas: Number(activas.total),
    rutasProgramadas: Number(rutas.total),
    serviciosHoy: Number(hoy.rows[0].count),
  });

  const modulo = response.body.modulos.find((m) => m.ruta === '/programacion');
  assert.equal(modulo.total, Number(activas.total));
});

test('lista los servicios de una fecha con ruta, vehículo, conductor y horario', async () => {
  const response = await request(app).get(`/api/dashboard/servicios?fecha=${FECHA}`).set(headers);
  assert.equal(response.status, 200);
  assert.equal(response.body.fecha, FECHA);
  assert.equal(response.body.esHoy, false);

  const esperados = await knex.raw('SELECT * FROM fn_servicios_del_dia(?::date)', [FECHA]);
  assert.equal(response.body.servicios.length, esperados.rows.length);
  assert.ok(response.body.servicios.length >= 1, 'el seed deja servicios para el día de la revisión');

  const servicio = response.body.servicios[0];
  assert.ok(servicio.ruta.nombre && servicio.vehiculo.placa && servicio.conductor.nombre);
  assert.match(servicio.turno.horaInicio, /^\d{2}:\d{2}$/);
  assert.equal(servicio.estado, 'PROGRAMADO', 'en otra fecha que no es hoy el estado es PROGRAMADO');
  assert.ok(Array.isArray(servicio.alertas));

  // Ordenados por hora de inicio.
  const horas = response.body.servicios.map((s) => s.turno.horaInicio);
  assert.deepEqual(horas, [...horas].sort());

  const { resumen } = response.body;
  assert.equal(resumen.servicios, response.body.servicios.length);
  assert.equal(resumen.rutas, new Set(response.body.servicios.map((s) => s.ruta.idRuta)).size);
});

test('filtra los servicios por vehículo, conductor y ruta', async () => {
  const { body } = await request(app).get(`/api/dashboard/servicios?fecha=${FECHA}`).set(headers);
  const primero = body.servicios[0];

  const filtros = [
    [`idVehiculo=${primero.vehiculo.idVehiculo}`, (s) => s.vehiculo.idVehiculo === primero.vehiculo.idVehiculo],
    [`idConductor=${primero.conductor.idConductor}`, (s) => s.conductor.idConductor === primero.conductor.idConductor],
    [`idRuta=${primero.ruta.idRuta}`, (s) => s.ruta.idRuta === primero.ruta.idRuta],
  ];
  for (const [filtro, cumple] of filtros) {
    const response = await request(app).get(`/api/dashboard/servicios?fecha=${FECHA}&${filtro}`).set(headers);
    assert.equal(response.status, 200);
    assert.ok(response.body.servicios.length >= 1, filtro);
    assert.ok(response.body.servicios.every(cumple), filtro);
  }
});

test('un domingo sin programación no trae servicios', async () => {
  const response = await request(app).get('/api/dashboard/servicios?fecha=2026-12-13').set(headers);
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.servicios, []);
  assert.equal(response.body.resumen.servicios, 0);
});

test('sin fecha usa la de hoy en Colombia', async () => {
  const response = await request(app).get('/api/dashboard/servicios').set(headers);
  assert.equal(response.status, 200);
  assert.equal(response.body.esHoy, true);
  const estados = ['PENDIENTE', 'EN_CURSO', 'TERMINADO'];
  assert.ok(response.body.servicios.every((s) => estados.includes(s.estado)));
});

test('rechaza una fecha que no existe', async () => {
  const response = await request(app).get('/api/dashboard/servicios?fecha=2026-02-30').set(headers);
  assert.equal(response.status, 400);
  assert.equal(response.body.error.codigo, 'DATOS_INVALIDOS');
});

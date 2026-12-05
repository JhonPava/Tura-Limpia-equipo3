const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

let headers;
let rutaActiva;

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
});

test.after(async () => {
  // Si una prueba falló a mitad de camino, se deja la ruta como estaba.
  if (rutaActiva) await knex('macroruta').where({ id_macroruta: rutaActiva }).update({ estado: 'ACTIVA' });
  await knex.destroy();
});

async function leerDashboard() {
  const response = await request(app).get('/api/dashboard').set(headers);
  assert.equal(response.status, 200);
  return response.body;
}

async function contarEnBaseDeDatos() {
  const filas = await knex('macroruta').whereNot('estado', 'INACTIVA').select('estado');
  return {
    total: filas.length,
    activas: filas.filter((f) => f.estado === 'ACTIVA').length,
    suspendidas: filas.filter((f) => f.estado === 'SUSPENDIDA').length,
  };
}

test('el dashboard trae el total de rutas, las activas y las suspendidas', async () => {
  const { rutas, modulos } = await leerDashboard();
  assert.deepEqual(rutas, await contarEnBaseDeDatos());
  assert.equal(rutas.total, rutas.activas + rutas.suspendidas);

  const modulo = modulos.find((m) => m.ruta === '/rutas');
  assert.equal(modulo.total, rutas.total);
});

test('al suspender una ruta cambian los indicadores', async () => {
  const antes = (await leerDashboard()).rutas;
  const fila = await knex('macroruta').where({ estado: 'ACTIVA' }).first('id_macroruta');
  rutaActiva = fila.id_macroruta;

  await knex('macroruta').where({ id_macroruta: rutaActiva }).update({ estado: 'SUSPENDIDA' });
  const despues = (await leerDashboard()).rutas;
  assert.equal(despues.total, antes.total);
  assert.equal(despues.activas, antes.activas - 1);
  assert.equal(despues.suspendidas, antes.suspendidas + 1);

  await knex('macroruta').where({ id_macroruta: rutaActiva }).update({ estado: 'ACTIVA' });
  rutaActiva = null;
  assert.deepEqual((await leerDashboard()).rutas, antes);
});

test('las rutas dadas de baja (INACTIVA) no cuentan', async () => {
  const antes = (await leerDashboard()).rutas;
  const [{ id_macroruta: id }] = await knex('macroruta')
    .insert({ nombre_macroruta: 'TST Ruta dada de baja', tipo_servicio: 'BARRIDO', estado: 'INACTIVA' })
    .returning('id_macroruta');
  try {
    assert.deepEqual((await leerDashboard()).rutas, antes);
  } finally {
    await knex('macroruta').where({ id_macroruta: id }).del();
  }
});

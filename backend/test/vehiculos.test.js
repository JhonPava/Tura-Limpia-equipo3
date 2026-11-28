const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

const PLACA_A = 'TST801';
const PLACA_B = 'TST802';
const nuevoVehiculo = (extra = {}) => ({
  placa: PLACA_A,
  numInterno: 'TST-V-801',
  tipo: 'COMPACTADOR',
  marca: 'Prueba',
  modelo: 'Modelo 2026',
  capacidadTon: 8.5,
  fechaAdquisicion: '2026-01-15',
  ...extra,
});

let headers;
let idA;

async function borrarDatosDePrueba() {
  await knex('vehiculo').whereIn('placa', [PLACA_A, PLACA_B]).del();
}

test.before(async () => {
  await borrarDatosDePrueba();
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
});

test.after(async () => {
  await borrarDatosDePrueba();
  await knex.destroy();
});

test('sin sesión no se puede consultar ni registrar vehículos', async () => {
  assert.equal((await request(app).get('/api/vehiculos')).status, 401);
  assert.equal((await request(app).post('/api/vehiculos').send(nuevoVehiculo())).status, 401);
});

test('registra y consulta un vehículo con datos normalizados', async () => {
  const res = await request(app).post('/api/vehiculos').set(headers)
    .send(nuevoVehiculo({ placa: ' tst801 ', numInterno: ' tst-v-801 ' }));
  assert.equal(res.status, 201, JSON.stringify(res.body));

  const v = res.body.vehiculo;
  idA = v.idVehiculo;
  assert.equal(v.placa, PLACA_A);
  assert.equal(v.numInterno, 'TST-V-801');
  assert.equal(v.capacidadTon, 8.5);
  assert.equal(v.fechaAdquisicion, '2026-01-15');
  assert.equal(v.estadoOperativo, 'DISPONIBLE');
  assert.equal(v.activo, true);

  const uno = await request(app).get(`/api/vehiculos/${idA}`).set(headers);
  assert.equal(uno.status, 200);
  assert.equal(uno.body.vehiculo.idVehiculo, idA);
  assert.equal((await request(app).get('/api/vehiculos/abc').set(headers)).status, 404);
});

test('valida campos y no permite repetir placas ni números internos', async () => {
  const invalido = await request(app).post('/api/vehiculos').set(headers).send({
    placa: '', numInterno: '', tipo: '', marca: '', modelo: '', capacidadTon: 0,
    estadoOperativo: 'RODANDO',
  });
  assert.equal(invalido.status, 400);
  assert.equal(invalido.body.error.codigo, 'DATOS_INVALIDOS');
  for (const campo of ['placa', 'numInterno', 'tipo', 'marca', 'modelo', 'capacidadTon', 'estadoOperativo']) {
    assert.ok(invalido.body.error.detalles[campo]?.length, `falta el error de ${campo}`);
  }

  const placaRepetida = await request(app).post('/api/vehiculos').set(headers)
    .send(nuevoVehiculo({ placa: 'tst801', numInterno: 'TST-V-802' }));
  assert.equal(placaRepetida.status, 409);
  assert.equal(placaRepetida.body.error.codigo, 'VEHICULO_DUPLICADO');
  assert.ok(placaRepetida.body.error.detalles.placa);

  const internoRepetido = await request(app).post('/api/vehiculos').set(headers)
    .send(nuevoVehiculo({ placa: PLACA_B, numInterno: 'tst-v-801' }));
  assert.equal(internoRepetido.status, 409);
  assert.ok(internoRepetido.body.error.detalles.numInterno);
  assert.equal(await knex('vehiculo').where({ placa: PLACA_B }).first(), undefined);
});

test('lista, busca, edita y desactiva sin borrar el vehículo', async () => {
  const lista = await request(app).get('/api/vehiculos').set(headers);
  assert.equal(lista.status, 200);
  assert.ok(lista.body.vehiculos.some((v) => v.idVehiculo === idA));

  for (const buscar of [PLACA_A, 'tst-v-801', 'modelo 2026']) {
    const res = await request(app).get('/api/vehiculos').query({ buscar }).set(headers);
    assert.deepEqual(res.body.vehiculos.map((v) => v.idVehiculo), [idA], `buscar "${buscar}"`);
  }

  const editado = await request(app).put(`/api/vehiculos/${idA}`).set(headers)
    .send(nuevoVehiculo({ tipo: 'VOLQUETA', capacidadTon: 7, fechaAdquisicion: null, estadoOperativo: 'MANTENIMIENTO' }));
  assert.equal(editado.status, 200, JSON.stringify(editado.body));
  assert.equal(editado.body.vehiculo.tipo, 'VOLQUETA');
  assert.equal(editado.body.vehiculo.fechaAdquisicion, null);
  assert.equal(editado.body.vehiculo.estadoOperativo, 'MANTENIMIENTO');

  const filtrado = await request(app).get('/api/vehiculos')
    .query({ estadoOperativo: 'MANTENIMIENTO' }).set(headers);
  assert.ok(filtrado.body.vehiculos.some((v) => v.idVehiculo === idA));

  const desactivado = await request(app).patch(`/api/vehiculos/${idA}/desactivar`).set(headers);
  assert.equal(desactivado.status, 200);
  assert.equal(desactivado.body.vehiculo.activo, false);
  assert.ok(!(await request(app).get('/api/vehiculos').set(headers)).body.vehiculos
    .some((v) => v.idVehiculo === idA));
  assert.ok((await request(app).get('/api/vehiculos').query({ incluirInactivos: 'true' }).set(headers))
    .body.vehiculos.some((v) => v.idVehiculo === idA));
  assert.equal((await request(app).patch(`/api/vehiculos/${idA}/desactivar`).set(headers)).status, 409);
  assert.equal((await request(app).put(`/api/vehiculos/${idA}`).set(headers).send(nuevoVehiculo())).status, 409);
});

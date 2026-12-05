const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Los turnos de prueba empiezan por "TST" para borrarlos al final sin tocar los del seed.
const PREFIJO = 'TST';
let headers;

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
  await knex('turno').where('nombre_turno', 'like', `${PREFIJO}%`).del();
});

test.after(async () => {
  await knex('turno').where('nombre_turno', 'like', `${PREFIJO}%`).del();
  await knex.destroy();
});

test('sin sesión no se pueden consultar los turnos', async () => {
  const response = await request(app).get('/api/turnos');
  assert.equal(response.status, 401);
});

test('lista los turnos activos ordenados por hora, con su horario', async () => {
  const response = await request(app).get('/api/turnos').set(headers);
  assert.equal(response.status, 200);

  const nombres = response.body.turnos.map((t) => t.nombre);
  assert.deepEqual(nombres.slice(0, 3), ['MAÑANA', 'TARDE', 'NOCHE']);

  const manana = response.body.turnos[0];
  assert.equal(manana.horaInicio, '06:00');
  assert.equal(manana.horaFin, '14:00');
  assert.equal(manana.cruzaMedianoche, false);
  assert.ok(manana.programacionesActivas >= 1);

  const noche = response.body.turnos.find((t) => t.nombre === 'NOCHE');
  assert.equal(noche.cruzaMedianoche, true, 'el turno de noche termina al día siguiente');
});

test('crea un turno y guarda el nombre en mayúsculas', async () => {
  const response = await request(app).post('/api/turnos').set(headers)
    .send({ nombre: `${PREFIJO} apoyo`, horaInicio: '10:00', horaFin: '18:00' });
  assert.equal(response.status, 201);
  assert.equal(response.body.turno.nombre, `${PREFIJO} APOYO`);
  assert.equal(response.body.turno.horaInicio, '10:00');
  assert.equal(response.body.turno.horaFin, '18:00');
  assert.equal(response.body.turno.estado, 'ACTIVO');
  assert.equal(response.body.turno.programacionesActivas, 0);
});

test('no deja crear dos turnos con el mismo nombre', async () => {
  const response = await request(app).post('/api/turnos').set(headers)
    .send({ nombre: `${PREFIJO} Apoyo`, horaInicio: '07:00', horaFin: '15:00' });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'TURNO_DUPLICADO');
});

test('valida las horas: formato HH:MM y distintas entre sí', async () => {
  const iguales = await request(app).post('/api/turnos').set(headers)
    .send({ nombre: `${PREFIJO} Iguales`, horaInicio: '08:00', horaFin: '08:00' });
  assert.equal(iguales.status, 400);
  assert.ok(iguales.body.error.detalles.horaFin);

  const formato = await request(app).post('/api/turnos').set(headers)
    .send({ nombre: `${PREFIJO} Formato`, horaInicio: '8 am', horaFin: '25:00' });
  assert.equal(formato.status, 400);
  assert.ok(formato.body.error.detalles.horaInicio && formato.body.error.detalles.horaFin);

  const sinNombre = await request(app).post('/api/turnos').set(headers).send({ horaInicio: '08:00', horaFin: '12:00' });
  assert.equal(sinNombre.status, 400);
  assert.ok(sinNombre.body.error.detalles.nombre);
});

test('acepta un turno de noche que termina al día siguiente', async () => {
  const response = await request(app).post('/api/turnos').set(headers)
    .send({ nombre: `${PREFIJO} Madrugada`, horaInicio: '23:00', horaFin: '05:00' });
  assert.equal(response.status, 201);
  assert.equal(response.body.turno.cruzaMedianoche, true);
});

test('no deja desactivar un turno que usan programaciones activas', async () => {
  const { body } = await request(app).get('/api/turnos').set(headers);
  const enUso = body.turnos.find((t) => t.programacionesActivas > 0);

  const response = await request(app).put(`/api/turnos/${enUso.idTurno}`).set(headers).send({
    nombre: enUso.nombre, horaInicio: enUso.horaInicio, horaFin: enUso.horaFin, estado: 'INACTIVO',
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'TURNO_EN_USO');

  const sigue = await knex('turno').where({ id_turno: enUso.idTurno }).first('estado');
  assert.equal(sigue.estado, 'ACTIVO');
});

test('edita un turno libre y al desactivarlo deja de salir en la lista normal', async () => {
  const { body } = await request(app).get('/api/turnos').set(headers);
  const libre = body.turnos.find((t) => t.nombre === `${PREFIJO} APOYO`);

  const response = await request(app).put(`/api/turnos/${libre.idTurno}`).set(headers)
    .send({ nombre: `${PREFIJO} Apoyo tarde`, horaInicio: '12:00', horaFin: '20:00', estado: 'INACTIVO' });
  assert.equal(response.status, 200);
  assert.equal(response.body.turno.nombre, `${PREFIJO} APOYO TARDE`);
  assert.equal(response.body.turno.horaInicio, '12:00');
  assert.equal(response.body.turno.estado, 'INACTIVO');

  const activos = await request(app).get('/api/turnos').set(headers);
  assert.ok(!activos.body.turnos.some((t) => t.idTurno === libre.idTurno));
  const todos = await request(app).get('/api/turnos?incluirInactivos=true').set(headers);
  assert.ok(todos.body.turnos.some((t) => t.idTurno === libre.idTurno));
});

test('un turno que no existe responde 404', async () => {
  const response = await request(app).get('/api/turnos/999999').set(headers);
  assert.equal(response.status, 404);
  assert.equal(response.body.error.codigo, 'TURNO_NO_ENCONTRADO');
});

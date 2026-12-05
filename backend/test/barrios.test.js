const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Los barrios de prueba empiezan por "TST" para borrarlos al final sin tocar los del seed.
const PREFIJO = 'TST';
let headers;

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
});

test.after(async () => {
  await knex('barrio').where('nombre_barrio', 'like', `${PREFIJO}%`).del();
  await knex.destroy();
});

test('sin sesión no se pueden consultar los barrios', async () => {
  const response = await request(app).get('/api/barrios');
  assert.equal(response.status, 401);
});

test('lista los barrios activos con cuántas rutas pasan por cada uno', async () => {
  const response = await request(app).get('/api/barrios').set(headers);
  assert.equal(response.status, 200);
  assert.ok(response.body.barrios.length > 0);

  const centro = response.body.barrios.find((b) => b.nombre === 'Centro');
  assert.ok(centro, 'el seed trae el barrio Centro');
  assert.equal(centro.estado, 'ACTIVO');
  assert.ok(centro.rutas >= 1, 'por el Centro pasa al menos una ruta');
  assert.ok(response.body.barrios.every((b) => b.estado === 'ACTIVO'));
});

test('registra un barrio y lo encuentra al buscar por nombre o comuna', async () => {
  const response = await request(app).post('/api/barrios').set(headers)
    .send({ nombre: `${PREFIJO} Villa Prueba`, comuna: 'Comuna 9' });
  assert.equal(response.status, 201);
  assert.equal(response.body.barrio.nombre, `${PREFIJO} Villa Prueba`);
  assert.equal(response.body.barrio.comuna, 'Comuna 9');
  assert.equal(response.body.barrio.estado, 'ACTIVO');
  assert.equal(response.body.barrio.rutas, 0);

  const porNombre = await request(app).get('/api/barrios?buscar=villa prueba').set(headers);
  assert.equal(porNombre.body.barrios.length, 1);

  const porComuna = await request(app).get('/api/barrios?buscar=comuna 9').set(headers);
  assert.ok(porComuna.body.barrios.some((b) => b.idBarrio === response.body.barrio.idBarrio));
});

test('la comuna es opcional', async () => {
  const response = await request(app).post('/api/barrios').set(headers)
    .send({ nombre: `${PREFIJO} Sin Comuna`, comuna: '' });
  assert.equal(response.status, 201);
  assert.equal(response.body.barrio.comuna, null);
});

test('no deja registrar el mismo barrio dos veces aunque cambien las mayúsculas', async () => {
  const response = await request(app).post('/api/barrios').set(headers)
    .send({ nombre: `${PREFIJO} VILLA PRUEBA`, comuna: 'comuna 9' });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'BARRIO_DUPLICADO');
  assert.ok(response.body.error.detalles.nombre);
});

test('el nombre es obligatorio', async () => {
  const response = await request(app).post('/api/barrios').set(headers).send({ nombre: '   ' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.codigo, 'DATOS_INVALIDOS');
  assert.equal(response.body.error.detalles.nombre[0], 'El nombre del barrio es obligatorio.');
});

test('edita un barrio y al desactivarlo deja de salir en la lista normal', async () => {
  const creado = await request(app).post('/api/barrios').set(headers)
    .send({ nombre: `${PREFIJO} Para Editar`, comuna: 'Comuna 2' });
  const id = creado.body.barrio.idBarrio;

  const editado = await request(app).put(`/api/barrios/${id}`).set(headers)
    .send({ nombre: `${PREFIJO} Editado`, comuna: 'Comuna 3', estado: 'INACTIVO' });
  assert.equal(editado.status, 200);
  assert.equal(editado.body.barrio.nombre, `${PREFIJO} Editado`);
  assert.equal(editado.body.barrio.comuna, 'Comuna 3');
  assert.equal(editado.body.barrio.estado, 'INACTIVO');

  const activos = await request(app).get('/api/barrios').set(headers);
  assert.ok(!activos.body.barrios.some((b) => b.idBarrio === id));

  const todos = await request(app).get('/api/barrios?incluirInactivos=true').set(headers);
  assert.ok(todos.body.barrios.some((b) => b.idBarrio === id));
});

test('al editar no deja usar el nombre de otro barrio de la misma comuna', async () => {
  const otro = await request(app).post('/api/barrios').set(headers)
    .send({ nombre: `${PREFIJO} Otro`, comuna: 'Comuna 9' });
  const response = await request(app).put(`/api/barrios/${otro.body.barrio.idBarrio}`).set(headers)
    .send({ nombre: `${PREFIJO} Villa Prueba`, comuna: 'Comuna 9', estado: 'ACTIVO' });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'BARRIO_DUPLICADO');
});

test('un barrio que no existe responde 404', async () => {
  for (const id of ['999999', 'abc']) {
    const response = await request(app).get(`/api/barrios/${id}`).set(headers);
    assert.equal(response.status, 404);
    assert.equal(response.body.error.codigo, 'BARRIO_NO_ENCONTRADO');
  }
});

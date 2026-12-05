const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

/**
 * Flujo completo de la entrega 3, como lo haría el administrador en la página:
 * registra un barrio, crea una ruta que pasa por él, traza el recorrido en el mapa,
 * la suspende y la vuelve a activar, revisando que el dashboard y la lista de barrios
 * cambien en cada paso. Todo lo que crea empieza por "FLUJO" y se borra al final.
 */

const PREFIJO = 'FLUJO';
let headers;
const api = (metodo, url) => request(app)[metodo](url).set(headers);

async function borrarDatosDelFlujo() {
  const rutas = knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).select('id_macroruta');
  const micros = knex('microruta').whereIn('id_macroruta', rutas).select('id_microruta');
  await knex('parada_ruta').whereIn('id_microruta', micros).del();
  await knex('microruta').whereIn('id_macroruta', rutas).del();
  await knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).del();
  await knex('barrio').where('nombre_barrio', 'like', `${PREFIJO}%`).del();
}

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
  await borrarDatosDelFlujo();
});

test.after(async () => {
  await borrarDatosDelFlujo();
  await knex.destroy();
});

test('flujo: barrio nuevo → ruta → trazado → suspender → activar', async () => {
  const inicio = (await api('get', '/api/dashboard')).body.rutas;

  // 1. Registrar un barrio nuevo: todavía no pasa ninguna ruta por él.
  const barrio = (await api('post', '/api/barrios').send({ nombre: `${PREFIJO} La Playita Alta`, comuna: 'Comuna 4' })).body.barrio;
  assert.equal(barrio.rutas, 0);

  // 2. Crear una ruta que empieza en ese barrio y sigue por el Centro.
  const centro = (await api('get', '/api/barrios?buscar=Centro')).body.barrios.find((b) => b.nombre === 'Centro');
  const creada = await api('post', '/api/rutas').send({
    nombre: `${PREFIJO} Recolección Playita Alta`,
    descripcion: 'Ruta creada por la prueba de flujo.',
    tipoServicio: 'RECOLECCION',
    barrios: [barrio.idBarrio, centro.idBarrio],
  });
  assert.equal(creada.status, 201);
  const idRuta = creada.body.ruta.idRuta;
  assert.deepEqual(creada.body.ruta.barrios.map((b) => b.nombre), [`${PREFIJO} La Playita Alta`, 'Centro']);

  // El barrio ya cuenta la ruta y el dashboard suma una ruta activa.
  assert.equal((await api('get', `/api/barrios/${barrio.idBarrio}`)).body.barrio.rutas, 1);
  let indicadores = (await api('get', '/api/dashboard')).body.rutas;
  assert.equal(indicadores.total, inicio.total + 1);
  assert.equal(indicadores.activas, inicio.activas + 1);

  // 3. Recién creada no tiene recorrido; se traza en el mapa y al consultarla se reconstruye igual.
  assert.equal(creada.body.ruta.tieneTrazado, false);
  const puntos = [[-77.0705, 3.8879], [-77.0682, 3.8891], [-77.0651, 3.8884], [-77.0629, 3.8862]];
  const trazada = await api('put', `/api/rutas/${idRuta}/trazado`).send({ trazado: { type: 'LineString', coordinates: puntos } });
  assert.equal(trazada.status, 200);
  const consultada = (await api('get', `/api/rutas/${idRuta}`)).body.ruta;
  assert.equal(consultada.tieneTrazado, true);
  assert.deepEqual(consultada.trazado.coordinates, puntos, 'el recorrido se reconstruye punto por punto');

  // 4. Suspender: el dashboard la pasa de activa a suspendida.
  assert.equal((await api('patch', `/api/rutas/${idRuta}/suspender`)).body.ruta.estado, 'SUSPENDIDA');
  indicadores = (await api('get', '/api/dashboard')).body.rutas;
  assert.equal(indicadores.activas, inicio.activas);
  assert.equal(indicadores.suspendidas, inicio.suspendidas + 1);
  const suspendidas = (await api('get', '/api/rutas?estado=SUSPENDIDA')).body.rutas;
  assert.ok(suspendidas.some((r) => r.idRuta === idRuta));

  // 5. Activar otra vez: los indicadores vuelven a cuadrar.
  assert.equal((await api('patch', `/api/rutas/${idRuta}/activar`)).body.ruta.estado, 'ACTIVA');
  indicadores = (await api('get', '/api/dashboard')).body.rutas;
  assert.equal(indicadores.activas, inicio.activas + 1);
  assert.equal(indicadores.suspendidas, inicio.suspendidas);
});

test('flujo: desactivar un barrio no lo quita de las rutas que ya pasan por él', async () => {
  const barrio = (await api('get', `/api/barrios?buscar=${PREFIJO}`)).body.barrios[0];
  const editado = await api('put', `/api/barrios/${barrio.idBarrio}`)
    .send({ nombre: barrio.nombre, comuna: barrio.comuna, estado: 'INACTIVO' });
  assert.equal(editado.status, 200);

  // Ya no se ofrece para rutas nuevas (no sale en la lista normal)…
  assert.ok(!(await api('get', '/api/barrios')).body.barrios.some((b) => b.idBarrio === barrio.idBarrio));

  // …pero la ruta lo conserva en su recorrido.
  const ruta = (await api('get', `/api/rutas?buscar=${PREFIJO}`)).body.rutas[0];
  assert.ok(ruta.barrios.some((b) => b.idBarrio === barrio.idBarrio));
});

test('flujo: cambiar el orden del recorrido y quitar un barrio', async () => {
  const ruta = (await api('get', `/api/rutas?buscar=${PREFIJO}`)).body.rutas[0];
  const [primero, segundo] = ruta.barrios;

  const response = await api('put', `/api/rutas/${ruta.idRuta}`).send({
    nombre: ruta.nombre, descripcion: ruta.descripcion, tipoServicio: ruta.tipoServicio,
    barrios: [segundo.idBarrio],
  });
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.ruta.barrios.map((b) => b.idBarrio), [segundo.idBarrio]);
  assert.equal((await api('get', `/api/barrios/${primero.idBarrio}`)).body.barrio.rutas, 0,
    'el barrio que salió ya no cuenta la ruta');
});

test('sin sesión o con un token falso no se llega a rutas ni barrios', async () => {
  for (const url of ['/api/rutas', '/api/barrios', '/api/rutas/1']) {
    assert.equal((await request(app).get(url)).status, 401, url);
  }
  const falso = await request(app).get('/api/rutas').set({ Authorization: 'Bearer token-falso' });
  assert.equal(falso.status, 401);
});

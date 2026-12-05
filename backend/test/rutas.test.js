const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Las rutas de prueba empiezan por "TST" para borrarlas al final sin tocar las del seed.
const PREFIJO = 'TST';
let headers;
let barrios; // tres barrios del seed para armar recorridos
let rutaUno; // copia de la ruta 1 del seed, para dejarla igual al terminar

const trazado = (...puntos) => ({ type: 'LineString', coordinates: puntos });

async function borrarRutasDePrueba() {
  const ids = (await knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).select('id_macroruta'))
    .map((r) => r.id_macroruta);
  if (!ids.length) return;
  const micros = knex('microruta').whereIn('id_macroruta', ids).select('id_microruta');
  await knex('parada_ruta').whereIn('id_microruta', micros).del();
  await knex('microruta').whereIn('id_macroruta', ids).del();
  await knex('macroruta').whereIn('id_macroruta', ids).del();
}

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };

  await borrarRutasDePrueba();
  barrios = await knex('barrio').where({ estado: 'ACTIVO' }).orderBy('id_barrio').limit(3).pluck('id_barrio');

  // Ruta del seed que ya tiene recorridos registrados (cumplimiento_parada).
  const conHistorial = await knex('cumplimiento_parada as c')
    .join('parada_ruta as p', 'p.id_parada', 'c.id_parada')
    .join('microruta as m', 'm.id_microruta', 'p.id_microruta')
    .where('p.estado', 'ACTIVA')
    .first('m.id_macroruta', 'm.id_microruta');
  const macro = await knex('macroruta').where({ id_macroruta: conHistorial.id_macroruta }).first();
  rutaUno = {
    ...macro,
    id_microruta: conHistorial.id_microruta,
    paradas: await knex('parada_ruta').where({ id_microruta: conHistorial.id_microruta }).select('*'),
  };
});

test.after(async () => {
  await borrarRutasDePrueba();
  // La ruta del seed queda como estaba: mismos datos y mismas paradas.
  if (rutaUno) {
    const originales = rutaUno.paradas.map((p) => p.id_parada);
    await knex('parada_ruta').where({ id_microruta: rutaUno.id_microruta }).whereNotIn('id_parada', originales).del();
    for (const p of rutaUno.paradas) {
      await knex('parada_ruta').where({ id_parada: p.id_parada }).update({ orden_visita: 10000 + p.id_parada });
    }
    for (const p of rutaUno.paradas) {
      await knex('parada_ruta').where({ id_parada: p.id_parada }).update({ orden_visita: p.orden_visita, estado: p.estado });
    }
    await knex('macroruta').where({ id_macroruta: rutaUno.id_macroruta }).update({
      nombre_macroruta: rutaUno.nombre_macroruta, descripcion: rutaUno.descripcion,
      tipo_servicio: rutaUno.tipo_servicio, estado: rutaUno.estado,
    });
  }
  await knex.destroy();
});

test('sin sesión no se pueden consultar las rutas', async () => {
  const response = await request(app).get('/api/rutas');
  assert.equal(response.status, 401);
});

test('lista las rutas con sus barrios, su recorrido y su estado', async () => {
  const response = await request(app).get('/api/rutas').set(headers);
  assert.equal(response.status, 200);
  assert.ok(response.body.rutas.length >= 5);

  const ruta = response.body.rutas[0];
  for (const campo of ['idRuta', 'nombre', 'descripcion', 'tipoServicio', 'estado', 'tieneTrazado', 'puntos', 'barrios']) {
    assert.ok(campo in ruta, `falta ${campo}`);
  }
  assert.equal('trazado' in ruta, false, 'la lista no trae el trazado completo');
  assert.ok(response.body.rutas.some((r) => r.tieneTrazado && r.puntos >= 2));
  assert.ok(response.body.rutas.some((r) => !r.tieneTrazado && r.puntos === 0));
});

test('filtra por estado y por tipo de servicio', async () => {
  const suspendidas = await request(app).get('/api/rutas?estado=SUSPENDIDA').set(headers);
  assert.ok(suspendidas.body.rutas.length >= 1);
  assert.ok(suspendidas.body.rutas.every((r) => r.estado === 'SUSPENDIDA'));

  const barrido = await request(app).get('/api/rutas?tipoServicio=BARRIDO').set(headers);
  assert.ok(barrido.body.rutas.every((r) => r.tipoServicio === 'BARRIDO'));

  const malo = await request(app).get('/api/rutas?estado=VOLANDO').set(headers);
  assert.equal(malo.status, 400);
});

test('crea una ruta activa con sus barrios en el orden del recorrido', async () => {
  const orden = [barrios[2], barrios[0], barrios[1]];
  const response = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} Ruta Nueva`,
    descripcion: 'Ruta creada por las pruebas.',
    tipoServicio: 'RECOLECCION',
    barrios: orden,
  });
  assert.equal(response.status, 201);
  const { ruta } = response.body;
  assert.equal(ruta.estado, 'ACTIVA');
  assert.equal(ruta.tipoServicio, 'RECOLECCION');
  assert.equal(ruta.tieneTrazado, false);
  assert.equal(ruta.trazado, null);
  assert.deepEqual(ruta.barrios.map((b) => b.idBarrio), orden);
});

test('no deja crear dos rutas con el mismo nombre aunque cambien las mayúsculas', async () => {
  const response = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} RUTA NUEVA`, descripcion: 'Repetida', tipoServicio: 'BARRIDO',
  });
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'RUTA_DUPLICADA');
});

test('valida los campos obligatorios y el tipo de servicio', async () => {
  const response = await request(app).post('/api/rutas').set(headers).send({ tipoServicio: 'LAVADO' });
  assert.equal(response.status, 400);
  assert.equal(response.body.error.codigo, 'DATOS_INVALIDOS');
  const { detalles } = response.body.error;
  assert.ok(detalles.nombre && detalles.descripcion && detalles.tipoServicio);

  const repetido = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} Con barrio repetido`, descripcion: 'x', tipoServicio: 'BARRIDO', barrios: [barrios[0], barrios[0]],
  });
  assert.equal(repetido.status, 400);

  const noExiste = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} Con barrio inventado`, descripcion: 'x', tipoServicio: 'BARRIDO', barrios: [999999],
  });
  assert.equal(noExiste.status, 400);
  assert.ok(noExiste.body.error.detalles.barrios);
});

test('al editar se cambian los datos y el orden de los barrios', async () => {
  const creada = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} Para Editar`, descripcion: 'Antes', tipoServicio: 'BARRIDO', barrios: barrios,
  });
  const id = creada.body.ruta.idRuta;

  const response = await request(app).put(`/api/rutas/${id}`).set(headers).send({
    nombre: `${PREFIJO} Editada`, descripcion: 'Después', tipoServicio: 'RECOLECCION', barrios: [barrios[1], barrios[0]],
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.ruta.nombre, `${PREFIJO} Editada`);
  assert.equal(response.body.ruta.descripcion, 'Después');
  assert.equal(response.body.ruta.tipoServicio, 'RECOLECCION');
  assert.deepEqual(response.body.ruta.barrios.map((b) => b.idBarrio), [barrios[1], barrios[0]]);

  // La parada del barrio que salió se borra porque no tenía recorridos registrados.
  const paradas = await knex('parada_ruta as p').join('microruta as m', 'm.id_microruta', 'p.id_microruta')
    .where('m.id_macroruta', id).select('p.id_barrio', 'p.estado');
  assert.equal(paradas.length, 2);
});

test('quitar un barrio con recorridos registrados lo conserva como parada inactiva', async () => {
  const { body } = await request(app).get(`/api/rutas/${rutaUno.id_macroruta}`).set(headers);
  const actuales = body.ruta.barrios.map((b) => b.idBarrio);
  const conHistorial = await knex('parada_ruta as p')
    .join('cumplimiento_parada as c', 'c.id_parada', 'p.id_parada')
    .where({ 'p.id_microruta': rutaUno.id_microruta, 'p.estado': 'ACTIVA' })
    .first('p.id_parada', 'p.id_barrio');

  const response = await request(app).put(`/api/rutas/${rutaUno.id_macroruta}`).set(headers).send({
    nombre: body.ruta.nombre,
    descripcion: body.ruta.descripcion,
    tipoServicio: body.ruta.tipoServicio,
    barrios: actuales.filter((idBarrio) => idBarrio !== conHistorial.id_barrio),
  });
  assert.equal(response.status, 200);
  assert.ok(!response.body.ruta.barrios.some((b) => b.idBarrio === conHistorial.id_barrio));

  const parada = await knex('parada_ruta').where({ id_parada: conHistorial.id_parada }).first();
  assert.equal(parada.estado, 'INACTIVA', 'no se borra para no perder el historial');
});

test('guarda el trazado del recorrido y lo devuelve en el detalle', async () => {
  const creada = await request(app).post('/api/rutas').set(headers).send({
    nombre: `${PREFIJO} Con Trazado`, descripcion: 'x', tipoServicio: 'BARRIDO',
  });
  const id = creada.body.ruta.idRuta;

  const response = await request(app).put(`/api/rutas/${id}/trazado`).set(headers).send({
    trazado: trazado([-77.0712345678, 3.8871], [-77.065, 3.889], [-77.06, 3.884]),
  });
  assert.equal(response.status, 200);
  assert.equal(response.body.ruta.tieneTrazado, true);
  assert.equal(response.body.ruta.puntos, 3);
  assert.ok(response.body.ruta.trazadoActualizadoEn);

  const detalle = await request(app).get(`/api/rutas/${id}`).set(headers);
  assert.equal(detalle.body.ruta.trazado.type, 'LineString');
  assert.deepEqual(detalle.body.ruta.trazado.coordinates[0], [-77.071235, 3.8871], 'se guardan 6 decimales');
});

test('rechaza un trazado con un solo punto o con puntos fuera de Buenaventura', async () => {
  const { body } = await request(app).get('/api/rutas?buscar=TST Con Trazado').set(headers);
  const id = body.rutas[0].idRuta;

  const unPunto = await request(app).put(`/api/rutas/${id}/trazado`).set(headers)
    .send({ trazado: trazado([-77.07, 3.88]) });
  assert.equal(unPunto.status, 400);
  assert.match(unPunto.body.error.mensaje, /al menos dos puntos/);

  // Bogotá queda lejos de Buenaventura: casi siempre es un clic equivocado en el mapa.
  const lejos = await request(app).put(`/api/rutas/${id}/trazado`).set(headers)
    .send({ trazado: trazado([-77.07, 3.88], [-74.08, 4.6]) });
  assert.equal(lejos.status, 400);
  assert.match(lejos.body.error.mensaje, /punto 2 está fuera de Buenaventura/);

  const otroTipo = await request(app).put(`/api/rutas/${id}/trazado`).set(headers)
    .send({ trazado: { type: 'Point', coordinates: [-77.07, 3.88] } });
  assert.equal(otroTipo.status, 400);
});

test('suspende y vuelve a activar una ruta', async () => {
  const { body } = await request(app).get('/api/rutas?buscar=TST Ruta Nueva').set(headers);
  const id = body.rutas[0].idRuta;

  const suspendida = await request(app).patch(`/api/rutas/${id}/suspender`).set(headers);
  assert.equal(suspendida.status, 200);
  assert.equal(suspendida.body.ruta.estado, 'SUSPENDIDA');

  const otraVez = await request(app).patch(`/api/rutas/${id}/suspender`).set(headers);
  assert.equal(otraVez.status, 409);
  assert.equal(otraVez.body.error.codigo, 'RUTA_YA_SUSPENDIDA');

  const activa = await request(app).patch(`/api/rutas/${id}/activar`).set(headers);
  assert.equal(activa.status, 200);
  assert.equal(activa.body.ruta.estado, 'ACTIVA');

  const yaActiva = await request(app).patch(`/api/rutas/${id}/activar`).set(headers);
  assert.equal(yaActiva.status, 409);
  assert.equal(yaActiva.body.error.codigo, 'RUTA_YA_ACTIVA');
});

test('una ruta que no existe responde 404', async () => {
  for (const id of ['999999', 'abc']) {
    const response = await request(app).get(`/api/rutas/${id}`).set(headers);
    assert.equal(response.status, 404);
    assert.equal(response.body.error.codigo, 'RUTA_NO_EXISTE');
  }
  const suspender = await request(app).patch('/api/rutas/999999/suspender').set(headers);
  assert.equal(suspender.status, 404);
});

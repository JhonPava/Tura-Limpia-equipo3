const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Las pruebas usan sus propias rutas ("TST …") para no cambiar la programación del seed.
const PREFIJO = 'TST';
const LINEA = { type: 'LineString', coordinates: [[-77.07, 3.887], [-77.06, 3.884]] };
let headers;
let ids; // rutas, vehículos, conductores y turnos que usan las pruebas

async function borrarDatosDePrueba() {
  const rutas = knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).select('id_macroruta');
  await knex('programacion_ruta').whereIn('id_macroruta', rutas).del(); // programacion_dia se borra en cascada
  await knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).del();
}

async function crearRuta(nombre, datos = {}) {
  const [fila] = await knex('macroruta')
    .insert({ nombre_macroruta: `${PREFIJO} ${nombre}`, tipo_servicio: 'BARRIDO', estado: 'ACTIVA', trazado: JSON.stringify(LINEA), ...datos })
    .returning('id_macroruta');
  return fila.id_macroruta;
}

const idPor = async (tabla, columna, where) => (await knex(tabla).where(where).first(columna))[columna];

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };

  await borrarDatosDePrueba();
  const conductorActivo = await knex('conductor').where({ estado: 'ACTIVO' })
    .where('vencimiento_licencia', '>', '2027-12-31').orderBy('id_conductor').first('id_conductor');
  ids = {
    ruta: await crearRuta('Programable'),
    rutaDos: await crearRuta('Programable dos'),
    rutaSuspendida: await crearRuta('Suspendida', { estado: 'SUSPENDIDA' }),
    rutaSinTrazado: await crearRuta('Sin trazado', { trazado: null }),
    vehiculo: await idPor('vehiculo', 'id_vehiculo', { placa: 'TLP105' }),
    vehiculoMantenimiento: await idPor('vehiculo', 'id_vehiculo', { estado_operativo: 'MANTENIMIENTO', activo: true }),
    conductor: conductorActivo.id_conductor,
    conductorInactivo: await idPor('conductor', 'id_conductor', { estado: 'INACTIVO' }),
    turno: await idPor('turno', 'id_turno', { nombre_turno: 'NOCHE' }),
  };
});

test.after(async () => {
  await borrarDatosDePrueba();
  await knex.destroy();
});

const programacion = (cambios = {}) => ({
  idRuta: ids.ruta,
  idVehiculo: ids.vehiculo,
  idConductor: ids.conductor,
  idTurno: ids.turno,
  fechaInicio: '2026-12-07',
  fechaFin: '2026-12-31',
  dias: [3, 1],
  ...cambios,
});

let creada; // la programación principal de las pruebas

test('sin sesión no se pueden consultar las programaciones', async () => {
  const response = await request(app).get('/api/programaciones');
  assert.equal(response.status, 401);
});

test('lista las programaciones con ruta, vehículo, conductor, turno y días', async () => {
  const response = await request(app).get('/api/programaciones?estado=ACTIVA').set(headers);
  assert.equal(response.status, 200);
  assert.ok(response.body.programaciones.length >= 3, 'el seed trae tres programaciones');
  const p = response.body.programaciones[0];
  assert.ok(p.ruta.nombre && p.vehiculo.placa && p.conductor.nombre && p.turno.horaInicio);
  assert.ok(Array.isArray(p.dias) && Array.isArray(p.alertas));
  assert.ok(response.body.programaciones.every((x) => x.estado === 'ACTIVA'));
});

test('programa una ruta activa con trazado, vehículo disponible y conductor activo', async () => {
  const response = await request(app).post('/api/programaciones').set(headers).send(programacion());
  assert.equal(response.status, 201);
  creada = response.body.programacion;
  assert.equal(creada.estado, 'ACTIVA');
  assert.equal(creada.ruta.idRuta, ids.ruta);
  assert.equal(creada.vehiculo.placa, 'TLP105');
  assert.equal(creada.turno.nombre, 'NOCHE');
  assert.deepEqual(creada.dias, [1, 3], 'los días quedan ordenados');
  assert.equal(creada.fechaInicio, '2026-12-07');
  assert.equal(creada.fechaFin, '2026-12-31');
  assert.deepEqual(creada.alertas, []);
  assert.deepEqual(response.body.conflictos, []);
});

test('la fecha final es opcional', async () => {
  const response = await request(app).post('/api/programaciones').set(headers)
    .send(programacion({ idRuta: ids.rutaDos, fechaFin: null, dias: [7] }));
  assert.equal(response.status, 201);
  assert.equal(response.body.programacion.fechaFin, null);
});

test('no programa rutas suspendidas ni rutas sin trazado', async () => {
  const suspendida = await request(app).post('/api/programaciones').set(headers)
    .send(programacion({ idRuta: ids.rutaSuspendida, dias: [6] }));
  assert.equal(suspendida.status, 409);
  assert.equal(suspendida.body.error.codigo, 'RECURSO_NO_DISPONIBLE');
  assert.match(suspendida.body.error.detalles.idRuta[0], /suspendida/);

  const sinTrazado = await request(app).post('/api/programaciones').set(headers)
    .send(programacion({ idRuta: ids.rutaSinTrazado, dias: [6] }));
  assert.equal(sinTrazado.status, 409);
  assert.match(sinTrazado.body.error.detalles.idRuta[0], /trazado/);
});

test('no asigna vehículos en mantenimiento ni conductores inactivos', async () => {
  const response = await request(app).post('/api/programaciones').set(headers).send(programacion({
    idVehiculo: ids.vehiculoMantenimiento, idConductor: ids.conductorInactivo, dias: [6],
  }));
  assert.equal(response.status, 409);
  assert.equal(response.body.error.codigo, 'RECURSO_NO_DISPONIBLE');
  assert.match(response.body.error.detalles.idVehiculo[0], /mantenimiento/);
  assert.match(response.body.error.detalles.idConductor[0], /inactivo/);
  assert.equal(response.body.error.mensaje, 'Revisa los campos marcados en rojo.');
});

test('valida los días y las fechas', async () => {
  const sinDias = await request(app).post('/api/programaciones').set(headers).send(programacion({ dias: [] }));
  assert.equal(sinDias.status, 400);
  assert.ok(sinDias.body.error.detalles.dias);

  const alReves = await request(app).post('/api/programaciones').set(headers)
    .send(programacion({ fechaInicio: '2026-12-20', fechaFin: '2026-12-10' }));
  assert.equal(alReves.status, 400);
  assert.ok(alReves.body.error.detalles.fechaFin);

  const sinRuta = await request(app).post('/api/programaciones').set(headers).send(programacion({ idRuta: '' }));
  assert.equal(sinRuta.status, 400);
  assert.equal(sinRuta.body.error.detalles.idRuta[0], 'Selecciona la ruta.');
});

test('edita una programación sin chocar consigo misma', async () => {
  const response = await request(app).put(`/api/programaciones/${creada.idProgramacion}`).set(headers)
    .send(programacion({ dias: [1, 3, 4] }));
  assert.equal(response.status, 200);
  assert.deepEqual(response.body.programacion.dias, [1, 3, 4]);
});

test('advierte el conflicto si el vehículo ya está ocupado en el mismo turno y días', async () => {
  const otra = programacion({ idRuta: ids.rutaDos, dias: [1], fechaInicio: '2026-12-14', fechaFin: null });

  const conflicto = await request(app).post('/api/programaciones').set(headers).send(otra);
  assert.equal(conflicto.status, 409);
  assert.equal(conflicto.body.error.codigo, 'CONFLICTO_PROGRAMACION');
  const [choque] = conflicto.body.error.detalles.conflictos;
  assert.equal(conflicto.body.error.detalles.conflictos.length, 1);
  assert.equal(choque.idProgramacion, creada.idProgramacion);
  assert.deepEqual(choque.recursos, ['VEHICULO', 'CONDUCTOR']);
  assert.match(choque.mensaje, /El vehículo TLP105 y el conductor .+ ya están programados/);

  // Con otro vehículo y otro conductor, pero los mismos días, tampoco hay conflicto.

  // Con días que no se cruzan no hay conflicto.
  const otroDia = await request(app).post('/api/programaciones').set(headers).send({ ...otra, dias: [5] });
  assert.equal(otroDia.status, 201);

  // Si el usuario ya vio la advertencia, puede guardar de todos modos.
  const igual = await request(app).post('/api/programaciones').set(headers).send({ ...otra, ignorarConflictos: true });
  assert.equal(igual.status, 201);
  assert.equal(igual.body.conflictos.length, 1);
});

test('filtra por fecha: solo las que tienen servicio ese día', async () => {
  // Lunes 14 de diciembre: la programación principal tiene servicio los lunes.
  const lunes = await request(app).get(`/api/programaciones?fecha=2026-12-14&idRuta=${ids.ruta}`).set(headers);
  assert.equal(lunes.body.programaciones.length, 1);
  // Martes 15: no.
  const martes = await request(app).get(`/api/programaciones?fecha=2026-12-15&idRuta=${ids.ruta}`).set(headers);
  assert.equal(martes.body.programaciones.length, 0);
  // Después de la fecha final tampoco.
  const enero = await request(app).get(`/api/programaciones?fecha=2027-01-04&idRuta=${ids.ruta}`).set(headers);
  assert.equal(enero.body.programaciones.length, 0);
});

test('desactiva, vuelve a activar (revisando conflictos) y cancela', async () => {
  const id = creada.idProgramacion;

  const desactivada = await request(app).patch(`/api/programaciones/${id}/desactivar`).set(headers);
  assert.equal(desactivada.status, 200);
  assert.equal(desactivada.body.programacion.estado, 'INACTIVA');

  const editar = await request(app).put(`/api/programaciones/${id}`).set(headers).send(programacion());
  assert.equal(editar.status, 409);
  assert.equal(editar.body.error.codigo, 'PROGRAMACION_NO_EDITABLE');

  // Mientras estuvo inactiva, otra programación tomó el mismo vehículo y turno los lunes.
  const activar = await request(app).patch(`/api/programaciones/${id}/activar`).set(headers);
  assert.equal(activar.status, 409);
  assert.equal(activar.body.error.codigo, 'CONFLICTO_PROGRAMACION');

  const activada = await request(app).patch(`/api/programaciones/${id}/activar`).set(headers).send({ ignorarConflictos: true });
  assert.equal(activada.status, 200);
  assert.equal(activada.body.programacion.estado, 'ACTIVA');

  const cancelada = await request(app).patch(`/api/programaciones/${id}/cancelar`).set(headers);
  assert.equal(cancelada.status, 200);
  assert.equal(cancelada.body.programacion.estado, 'CANCELADA');

  const otraVez = await request(app).patch(`/api/programaciones/${id}/activar`).set(headers);
  assert.equal(otraVez.status, 409);
  assert.equal(otraVez.body.error.codigo, 'PROGRAMACION_NO_EDITABLE');
});

test('avisa cuando una programación activa queda con la ruta suspendida', async () => {
  const { body } = await request(app).post('/api/programaciones').set(headers)
    .send(programacion({ idRuta: ids.rutaDos, dias: [2] }));
  await knex('macroruta').where({ id_macroruta: ids.rutaDos }).update({ estado: 'SUSPENDIDA' });

  const response = await request(app).get(`/api/programaciones/${body.programacion.idProgramacion}`).set(headers);
  assert.deepEqual(response.body.programacion.alertas, ['La ruta está suspendida.']);
});

test('una programación que no existe responde 404', async () => {
  const response = await request(app).get('/api/programaciones/999999').set(headers);
  assert.equal(response.status, 404);
  assert.equal(response.body.error.codigo, 'PROGRAMACION_NO_EXISTE');
});

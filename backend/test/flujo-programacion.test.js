const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

/**
 * Flujo completo de la entrega 4, como lo haría el administrador en la página:
 * crea un turno, programa una ruta con vehículo y conductor, la ve en los servicios del día,
 * comprueba las reglas (vehículo en mantenimiento, conflictos) y prueba desactivar, activar y cancelar.
 * Todo lo que crea empieza por "FLUJO" y se borra al final; el vehículo usado vuelve a su estado.
 */

const PREFIJO = 'FLUJO';
const MIERCOLES = '2026-12-16'; // día 3 de la semana
const LINEA = { type: 'LineString', coordinates: [[-77.0705, 3.8879], [-77.0651, 3.8884]] };
let headers;
let datos; // vehículo, conductores y estado original del vehículo
const api = (metodo, url) => request(app)[metodo](url).set(headers);

async function borrarDatosDelFlujo() {
  const rutas = knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).select('id_macroruta');
  await knex('programacion_ruta').whereIn('id_macroruta', rutas).del();
  await knex('macroruta').where('nombre_macroruta', 'like', `${PREFIJO}%`).del();
  await knex('turno').where('nombre_turno', 'like', `${PREFIJO}%`).del();
}

async function crearRutaConTrazado(nombre) {
  const { ruta } = (await api('post', '/api/rutas').send({
    nombre: `${PREFIJO} ${nombre}`, descripcion: 'Ruta de la prueba de flujo.', tipoServicio: 'RECOLECCION',
  })).body;
  await api('put', `/api/rutas/${ruta.idRuta}/trazado`).send({ trazado: LINEA });
  return ruta.idRuta;
}

const serviciosDel = async (fecha, filtro = '') => (await api('get', `/api/dashboard/servicios?fecha=${fecha}${filtro}`)).body;

test.before(async () => {
  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@turalimpia.co', password: 'Admin123*' });
  assert.equal(login.status, 200);
  headers = { Authorization: `Bearer ${login.body.token}` };
  await borrarDatosDelFlujo();

  const vehiculo = await knex('vehiculo').where({ placa: 'TLP105' }).first('id_vehiculo', 'estado_operativo');
  const conductores = await knex('conductor').where({ estado: 'ACTIVO' })
    .where('vencimiento_licencia', '>', '2027-12-31').orderBy('id_conductor').pluck('id_conductor');
  datos = { vehiculo: vehiculo.id_vehiculo, estadoVehiculo: vehiculo.estado_operativo, conductor: conductores[0], otroConductor: conductores[1] };
});

test.after(async () => {
  await borrarDatosDelFlujo();
  if (datos) await knex('vehiculo').where({ id_vehiculo: datos.vehiculo }).update({ estado_operativo: datos.estadoVehiculo });
  await knex.destroy();
});

let turno;
let principal;

test('flujo: crear turno → programar ruta → aparece en los servicios del día', async () => {
  turno = (await api('post', '/api/turnos').send({ nombre: `${PREFIJO} Madrugada`, horaInicio: '04:00', horaFin: '10:00' })).body.turno;
  assert.equal(turno.nombre, `${PREFIJO} MADRUGADA`);

  const antes = await serviciosDel(MIERCOLES);
  const idRuta = await crearRutaConTrazado('Ruta Madrugada');

  const response = await api('post', '/api/programaciones').send({
    idRuta, idVehiculo: datos.vehiculo, idConductor: datos.conductor, idTurno: turno.idTurno,
    fechaInicio: '2026-12-14', fechaFin: '2026-12-31', dias: [1, 3, 5],
  });
  assert.equal(response.status, 201);
  principal = response.body.programacion;

  // El miércoles sale en los servicios del día, con su horario y estado.
  const despues = await serviciosDel(MIERCOLES);
  assert.equal(despues.resumen.servicios, antes.resumen.servicios + 1);
  const servicio = despues.servicios.find((s) => s.idProgramacion === principal.idProgramacion);
  assert.equal(servicio.turno.horaInicio, '04:00');
  assert.equal(servicio.vehiculo.placa, 'TLP105');
  assert.equal(servicio.estado, 'PROGRAMADO');
  assert.equal(despues.servicios[0].idProgramacion, principal.idProgramacion, 'empieza a las 04:00: va de primero');

  // El martes no tiene servicio, y después de la fecha final tampoco.
  assert.ok(!(await serviciosDel('2026-12-15')).servicios.some((s) => s.idProgramacion === principal.idProgramacion));
  assert.ok(!(await serviciosDel('2027-01-06')).servicios.some((s) => s.idProgramacion === principal.idProgramacion));

  // Y en el turno se ve que ya está en uso.
  assert.equal((await api('get', `/api/turnos/${turno.idTurno}`)).body.turno.programacionesActivas, 1);
});

test('flujo: el vehículo entra a mantenimiento → aviso en la programación y no se puede volver a asignar', async () => {
  await knex('vehiculo').where({ id_vehiculo: datos.vehiculo }).update({ estado_operativo: 'MANTENIMIENTO' });

  const programacion = (await api('get', `/api/programaciones/${principal.idProgramacion}`)).body.programacion;
  assert.deepEqual(programacion.alertas, ['El vehículo está en mantenimiento.']);
  const servicio = (await serviciosDel(MIERCOLES)).servicios.find((s) => s.idProgramacion === principal.idProgramacion);
  assert.deepEqual(servicio.alertas, ['El vehículo está en mantenimiento.']);

  const idRuta = await crearRutaConTrazado('Ruta Bloqueada');
  const rechazada = await api('post', '/api/programaciones').send({
    idRuta, idVehiculo: datos.vehiculo, idConductor: datos.otroConductor, idTurno: turno.idTurno,
    fechaInicio: '2026-12-14', dias: [2],
  });
  assert.equal(rechazada.status, 409);
  assert.match(rechazada.body.error.detalles.idVehiculo[0], /mantenimiento/);

  await knex('vehiculo').where({ id_vehiculo: datos.vehiculo }).update({ estado_operativo: datos.estadoVehiculo });
});

test('flujo: el mismo conductor en el mismo turno y día → advertencia de conflicto', async () => {
  const idRuta = await crearRutaConTrazado('Ruta Conflicto');
  const cuerpo = {
    idRuta, idVehiculo: datos.vehiculo, idConductor: datos.conductor, idTurno: turno.idTurno,
    fechaInicio: '2026-12-16', fechaFin: '2026-12-16', dias: [3],
  };

  const conflicto = await api('post', '/api/programaciones').send(cuerpo);
  assert.equal(conflicto.status, 409);
  assert.equal(conflicto.body.error.codigo, 'CONFLICTO_PROGRAMACION');
  assert.equal(conflicto.body.error.detalles.conflictos[0].idProgramacion, principal.idProgramacion);

  // El administrador decide guardar igual: queda registrada y luego la cancela.
  const igual = await api('post', '/api/programaciones').send({ ...cuerpo, ignorarConflictos: true });
  assert.equal(igual.status, 201);
  const cancelada = await api('patch', `/api/programaciones/${igual.body.programacion.idProgramacion}/cancelar`);
  assert.equal(cancelada.body.programacion.estado, 'CANCELADA');
});

test('flujo: desactivar la quita de los servicios del día; activar la devuelve; cancelar es definitivo', async () => {
  const id = principal.idProgramacion;
  const sale = async () => (await serviciosDel(MIERCOLES)).servicios.some((s) => s.idProgramacion === id);

  assert.equal((await api('patch', `/api/programaciones/${id}/desactivar`)).body.programacion.estado, 'INACTIVA');
  assert.equal(await sale(), false);

  assert.equal((await api('patch', `/api/programaciones/${id}/activar`)).body.programacion.estado, 'ACTIVA');
  assert.equal(await sale(), true);

  assert.equal((await api('patch', `/api/programaciones/${id}/cancelar`)).body.programacion.estado, 'CANCELADA');
  assert.equal(await sale(), false);
  const canceladas = (await api('get', '/api/programaciones?estado=CANCELADA')).body.programaciones;
  assert.ok(canceladas.some((p) => p.idProgramacion === id), 'queda como historial');

  // Sin programaciones activas, el turno ya se puede desactivar.
  const desactivado = await api('put', `/api/turnos/${turno.idTurno}`)
    .send({ nombre: turno.nombre, horaInicio: turno.horaInicio, horaFin: turno.horaFin, estado: 'INACTIVO' });
  assert.equal(desactivado.status, 200);
});

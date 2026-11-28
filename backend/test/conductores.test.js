const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const knex = require('../src/db');

// Datos exclusivos de estas pruebas; se borran al final
const DOC_A = '9900000001';
const DOC_B = '9900000002';
const nuevoConductor = (extra = {}) => ({
  nombres: 'Prueba',
  apellidos: 'Conductor Uno',
  documento: DOC_A,
  correo: 'prueba.conductor1@turalimpia.co',
  telefono: '3159990001',
  numLicencia: 'tst-lic-0001',
  categoriaLicencia: 'C2',
  vencimientoLicencia: '2028-06-30',
  ...extra,
});

let headers;
let idA;

async function borrarDatosDePrueba() {
  const usuarios = await knex('usuario').whereIn('documento', [DOC_A, DOC_B]).pluck('id_usuario');
  if (!usuarios.length) return;
  const perfiles = await knex('perfil').whereIn('id_usuario', usuarios).pluck('id_perfil');
  const trabajadores = await knex('trabajador').whereIn('id_perfil', perfiles).pluck('id_trabajador');
  await knex('conductor').whereIn('id_trabajador', trabajadores).del();
  await knex('trabajador').whereIn('id_trabajador', trabajadores).del();
  await knex('perfil').whereIn('id_perfil', perfiles).del();
  await knex('usuario').whereIn('id_usuario', usuarios).del();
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

test('sin sesión no se puede consultar ni registrar conductores', async () => {
  assert.equal((await request(app).get('/api/conductores')).status, 401);
  assert.equal((await request(app).post('/api/conductores').send(nuevoConductor())).status, 401);
});

test('registra un conductor con todos sus datos', async () => {
  const res = await request(app).post('/api/conductores').set(headers).send(nuevoConductor());
  assert.equal(res.status, 201, JSON.stringify(res.body));

  const c = res.body.conductor;
  idA = c.idConductor;
  assert.equal(c.nombreCompleto, 'Prueba Conductor Uno');
  assert.equal(c.documento, DOC_A);
  assert.equal(c.numLicencia, 'TST-LIC-0001', 'la licencia se guarda en mayúsculas');
  assert.equal(c.categoriaLicencia, 'C2');
  assert.equal(c.vencimientoLicencia, '2028-06-30');
  assert.equal(c.licenciaVencida, false);
  assert.equal(c.telefono, '3159990001');
  assert.equal(c.estado, 'ACTIVO');
  assert.equal(c.activo, true);

  // Queda con el rol CONDUCTOR, pero no puede entrar al panel
  const usuario = await knex('v_usuario_roles').where({ id_usuario: c.idUsuario }).first();
  assert.deepEqual(usuario.roles, ['CONDUCTOR']);
});

test('valida los campos y responde un mensaje por campo', async () => {
  const res = await request(app).post('/api/conductores').set(headers).send({
    nombres: '', documento: '12ab', correo: 'no-es-correo', numLicencia: '',
    categoriaLicencia: 'Z9', vencimientoLicencia: '2028-02-30',
  });
  assert.equal(res.status, 400);
  assert.equal(res.body.error.codigo, 'DATOS_INVALIDOS');
  for (const campo of ['nombres', 'apellidos', 'documento', 'correo', 'numLicencia', 'categoriaLicencia', 'vencimientoLicencia']) {
    assert.ok(res.body.error.detalles[campo]?.length, `falta el error de ${campo}`);
  }
});

test('no permite repetir el documento ni la licencia', async () => {
  const docRepetido = await request(app).post('/api/conductores').set(headers)
    .send(nuevoConductor({ correo: 'otro1@turalimpia.co', numLicencia: 'TST-LIC-0002' }));
  assert.equal(docRepetido.status, 409);
  assert.equal(docRepetido.body.error.codigo, 'CONDUCTOR_DUPLICADO');
  assert.ok(docRepetido.body.error.detalles.documento);

  // La licencia se compara sin importar mayúsculas
  const licRepetida = await request(app).post('/api/conductores').set(headers)
    .send(nuevoConductor({ documento: DOC_B, correo: 'otro2@turalimpia.co', numLicencia: 'TST-lic-0001' }));
  assert.equal(licRepetida.status, 409);
  assert.ok(licRepetida.body.error.detalles.numLicencia);
  assert.equal(licRepetida.body.error.detalles.documento, undefined);

  const total = await knex('usuario').whereIn('documento', [DOC_A, DOC_B]).count('* as n').first();
  assert.equal(Number(total.n), 1, 'los intentos rechazados no dejan registros a medias');
});

test('lista y busca conductores; consulta uno por id', async () => {
  const lista = await request(app).get('/api/conductores').set(headers);
  assert.equal(lista.status, 200);
  assert.ok(lista.body.conductores.some((c) => c.idConductor === idA));

  for (const buscar of ['conductor uno', DOC_A, 'tst-lic']) {
    const res = await request(app).get('/api/conductores').query({ buscar }).set(headers);
    assert.deepEqual(res.body.conductores.map((c) => c.idConductor), [idA], `buscar "${buscar}"`);
  }

  const uno = await request(app).get(`/api/conductores/${idA}`).set(headers);
  assert.equal(uno.status, 200);
  assert.equal(uno.body.conductor.documento, DOC_A);

  assert.equal((await request(app).get('/api/conductores/999999').set(headers)).status, 404);
  assert.equal((await request(app).get('/api/conductores/abc').set(headers)).status, 404);
});

test('edita un conductor sin chocar con los datos de otro', async () => {
  const otro = await request(app).post('/api/conductores').set(headers).send(nuevoConductor({
    documento: DOC_B, correo: 'prueba.conductor2@turalimpia.co', numLicencia: 'TST-LIC-0002',
  }));
  assert.equal(otro.status, 201);

  const res = await request(app).put(`/api/conductores/${idA}`).set(headers).send(nuevoConductor({
    apellidos: 'Conductor Editado', telefono: '', categoriaLicencia: 'C3', estado: 'SUSPENDIDO',
  }));
  assert.equal(res.status, 200, JSON.stringify(res.body));
  assert.equal(res.body.conductor.apellidos, 'Conductor Editado');
  assert.equal(res.body.conductor.telefono, null);
  assert.equal(res.body.conductor.categoriaLicencia, 'C3');
  assert.equal(res.body.conductor.estado, 'SUSPENDIDO');

  // Guardar sin cambiar su propio documento/licencia no cuenta como repetido,
  // pero usar los del otro conductor sí
  const choque = await request(app).put(`/api/conductores/${idA}`).set(headers)
    .send(nuevoConductor({ numLicencia: 'TST-LIC-0002' }));
  assert.equal(choque.status, 409);
  assert.ok(choque.body.error.detalles.numLicencia);
});

test('desactiva sin borrar y el dashboard deja de contarlo como activo', async () => {
  await request(app).put(`/api/conductores/${idA}`).set(headers).send(nuevoConductor({ estado: 'ACTIVO' }));
  const antes = (await request(app).get('/api/dashboard').set(headers)).body.conductores;

  const res = await request(app).patch(`/api/conductores/${idA}/desactivar`).set(headers);
  assert.equal(res.status, 200);
  assert.equal(res.body.conductor.estado, 'INACTIVO');
  assert.equal(res.body.conductor.activo, false);

  const despues = (await request(app).get('/api/dashboard').set(headers)).body.conductores;
  assert.equal(despues.total, antes.total, 'sigue registrado');
  assert.equal(despues.activos, antes.activos - 1);

  const lista = await request(app).get('/api/conductores').set(headers);
  assert.ok(!lista.body.conductores.some((c) => c.idConductor === idA), 'no sale en la lista normal');
  const conInactivos = await request(app).get('/api/conductores').query({ incluirInactivos: 'true' }).set(headers);
  assert.ok(conInactivos.body.conductores.some((c) => c.idConductor === idA), 'sale con incluirInactivos');

  assert.equal((await request(app).patch(`/api/conductores/${idA}/desactivar`).set(headers)).status, 409);
  assert.equal((await request(app).put(`/api/conductores/${idA}`).set(headers).send(nuevoConductor())).status, 409);
});

const express = require('express');
const { requiereAutenticacion, requiereAdministrador } = require('../middleware/auth');
const {
  listar, consultar, registrar, editar, activar, suspender, guardarTrazado,
} = require('../controllers/rutas.controller');

const router = express.Router();

router.use(requiereAutenticacion, requiereAdministrador);

router.get('/', listar);
router.post('/', registrar);
router.get('/:id', consultar);
router.put('/:id', editar);
router.patch('/:id/activar', activar);
router.patch('/:id/suspender', suspender);
router.put('/:id/trazado', guardarTrazado);

module.exports = router;

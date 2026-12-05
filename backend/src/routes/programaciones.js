const express = require('express');
const { requiereAutenticacion, requiereAdministrador } = require('../middleware/auth');
const {
  listar, consultar, registrar, editar, cancelar, desactivar, activar,
} = require('../controllers/programaciones.controller');

const router = express.Router();

router.use(requiereAutenticacion, requiereAdministrador);

router.get('/', listar);
router.post('/', registrar);
router.get('/:id', consultar);
router.put('/:id', editar);
router.patch('/:id/cancelar', cancelar);
router.patch('/:id/desactivar', desactivar);
router.patch('/:id/activar', activar);

module.exports = router;

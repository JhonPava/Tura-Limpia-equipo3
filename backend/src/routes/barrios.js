const express = require('express');
const { requiereAutenticacion, requiereAdministrador } = require('../middleware/auth');
const {
  listar, consultar, registrar, editar,
} = require('../controllers/barrios.controller');

const router = express.Router();

router.use(requiereAutenticacion, requiereAdministrador);

router.get('/', listar);
router.post('/', registrar);
router.get('/:id', consultar);
router.put('/:id', editar);

module.exports = router;

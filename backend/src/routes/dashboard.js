const express = require('express');
const { requiereAutenticacion, requiereAdministrador } = require('../middleware/auth');
const { obtenerDashboard, obtenerServicios } = require('../controllers/dashboard.controller');

const router = express.Router();

router.get('/', requiereAutenticacion, requiereAdministrador, obtenerDashboard);
router.get('/servicios', requiereAutenticacion, requiereAdministrador, obtenerServicios);

module.exports = router;

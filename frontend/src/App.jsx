import { Navigate, Route, Routes } from 'react-router-dom';
import RutaProtegida from './auth/RutaProtegida.jsx';
import Panel from './components/Panel.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/dashboard/Dashboard.jsx';
import ListaVehiculos from './pages/vehiculos/ListaVehiculos.jsx';
import FormularioVehiculo from './pages/vehiculos/FormularioVehiculo.jsx';
import DetalleVehiculo from './pages/vehiculos/DetalleVehiculo.jsx';
import ListaConductores from './pages/conductores/ListaConductores.jsx';
import FormularioConductor from './pages/conductores/FormularioConductor.jsx';
import DetalleConductor from './pages/conductores/DetalleConductor.jsx';
import ListaRutas from './pages/rutas/ListaRutas.jsx';
import FormularioRuta from './pages/rutas/FormularioRuta.jsx';
import DetalleRuta from './pages/rutas/DetalleRuta.jsx';
import ListaBarrios from './pages/barrios/ListaBarrios.jsx';
import FormularioBarrio from './pages/barrios/FormularioBarrio.jsx';
import ListaProgramaciones from './pages/programacion/ListaProgramaciones.jsx';
import FormularioProgramacion from './pages/programacion/FormularioProgramacion.jsx';
import DetalleProgramacion from './pages/programacion/DetalleProgramacion.jsx';
import ListaTurnos from './pages/turnos/ListaTurnos.jsx';
import FormularioTurno from './pages/turnos/FormularioTurno.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Todo lo que está aquí dentro exige sesión de administrador. */}
      <Route element={<RutaProtegida />}>
        <Route element={<Panel />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/vehiculos" element={<ListaVehiculos />} />
          <Route path="/vehiculos/nuevo" element={<FormularioVehiculo />} />
          <Route path="/vehiculos/:id" element={<DetalleVehiculo />} />
          <Route path="/vehiculos/:id/editar" element={<FormularioVehiculo />} />
          <Route path="/conductores" element={<ListaConductores />} />
          <Route path="/conductores/nuevo" element={<FormularioConductor />} />
          <Route path="/conductores/:id" element={<DetalleConductor />} />
          <Route path="/conductores/:id/editar" element={<FormularioConductor />} />
          <Route path="/rutas" element={<ListaRutas />} />
          <Route path="/rutas/nueva" element={<FormularioRuta />} />
          <Route path="/rutas/:id" element={<DetalleRuta />} />
          <Route path="/rutas/:id/editar" element={<FormularioRuta />} />
          <Route path="/barrios" element={<ListaBarrios />} />
          <Route path="/barrios/nuevo" element={<FormularioBarrio />} />
          <Route path="/barrios/:id/editar" element={<FormularioBarrio />} />
          <Route path="/turnos" element={<ListaTurnos />} />
          <Route path="/turnos/nuevo" element={<FormularioTurno />} />
          <Route path="/turnos/:id/editar" element={<FormularioTurno />} />
          <Route path="/programacion" element={<ListaProgramaciones />} />
          <Route path="/programacion/nueva" element={<FormularioProgramacion />} />
          <Route path="/programacion/:id" element={<DetalleProgramacion />} />
          <Route path="/programacion/:id/editar" element={<FormularioProgramacion />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}

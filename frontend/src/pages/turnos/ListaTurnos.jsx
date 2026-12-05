import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, AlertaExito } from '../../components/Formulario.jsx';
import { textoHorario } from '../programacion/programacionInfo.jsx';
import '../vehiculos/Vehiculos.css';
import '../programacion/Programacion.css';

/**
 * Lista de turnos (GET /api/turnos): nombre, horario y cuántas programaciones activas lo usan.
 * Un clic en la fila abre el formulario para editarlo.
 */
export default function ListaTurnos() {
  const navegar = useNavigate();
  const ubicacion = useLocation();
  const [turnos, setTurnos] = useState(null);
  const [error, setError] = useState('');
  const [incluirInactivos, setIncluirInactivos] = useState(false);

  const [aviso] = useState(ubicacion.state?.aviso || '');
  useEffect(() => {
    if (ubicacion.state?.aviso) navegar(ubicacion.pathname, { replace: true });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    setError('');
    api(`/api/turnos${incluirInactivos ? '?incluirInactivos=true' : ''}`)
      .then((datos) => setTurnos(datos.turnos))
      .catch((e) => {
        setError(e.message);
        setTurnos([]);
      });
  }, [incluirInactivos]);

  return (
    <>
      <div className="encabezado encabezado-con-accion">
        <div>
          <Link to="/programacion" className="migas">← Programación</Link>
          <h1>Turnos</h1>
          <p className="texto-suave">Horarios de trabajo que se asignan a cada programación.</p>
        </div>
        <Link to="/turnos/nuevo" className="boton">+ Crear turno</Link>
      </div>

      <AlertaExito mensaje={aviso} />

      <div className="filtros">
        <label className="casilla">
          <input type="checkbox" checked={incluirInactivos} onChange={(e) => setIncluirInactivos(e.target.checked)} />
          Ver inactivos
        </label>
      </div>

      <AlertaError mensaje={error} />

      {turnos === null && <div className="spinner" aria-label="Cargando turnos" />}

      {turnos?.length === 0 && !error && <div className="tabla-vacia">Todavía no hay turnos registrados.</div>}

      {turnos?.length > 0 && (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Turno</th>
                <th>Horario</th>
                <th className="numero">Programaciones activas</th>
                <th>Estado</th>
                <th><span className="solo-lector">Acciones</span></th>
              </tr>
            </thead>
            <tbody>
              {turnos.map((t) => (
                <tr key={t.idTurno} className={t.estado === 'ACTIVO' ? '' : 'fila-inactiva'}
                  onClick={() => navegar(`/turnos/${t.idTurno}/editar`)}>
                  <td><strong>{t.nombre}</strong></td>
                  <td>
                    {textoHorario(t)}
                    {t.cruzaMedianoche && <span className="celda-secundaria">Termina al día siguiente</span>}
                  </td>
                  <td className="numero">{t.programacionesActivas}</td>
                  <td>
                    <span className={`estado ${t.estado === 'ACTIVO' ? 'estado-turno-activo' : 'estado-inactivo'}`}>
                      {t.estado === 'ACTIVO' ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="acciones" onClick={(e) => e.stopPropagation()}>
                    <Link to={`/turnos/${t.idTurno}/editar`}>Editar</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="tabla-total">{turnos.length === 1 ? '1 turno' : `${turnos.length} turnos`}</p>
        </div>
      )}
    </>
  );
}

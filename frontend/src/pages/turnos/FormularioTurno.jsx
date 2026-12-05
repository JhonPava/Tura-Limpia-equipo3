import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, Campo, erroresDelFormulario } from '../../components/Formulario.jsx';
import '../vehiculos/Vehiculos.css';
import '../programacion/Programacion.css';

const VACIO = { nombre: '', horaInicio: '', horaFin: '', estado: 'ACTIVO' };

/**
 * Formulario para crear (POST /api/turnos) o editar (PUT /api/turnos/:id) un turno.
 * Un turno puede pasar la medianoche (22:00 a 06:00): termina al día siguiente.
 * No se puede desactivar un turno que usan programaciones activas (el backend responde TURNO_EN_USO).
 */
export default function FormularioTurno() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navegar = useNavigate();

  const [datos, setDatos] = useState(VACIO);
  const [enUso, setEnUso] = useState(0);
  const [cargando, setCargando] = useState(esEdicion);
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [errores, setErrores] = useState({});

  useEffect(() => {
    if (!esEdicion) return;
    api(`/api/turnos/${id}`)
      .then(({ turno }) => {
        setDatos({ nombre: turno.nombre, horaInicio: turno.horaInicio, horaFin: turno.horaFin, estado: turno.estado });
        setEnUso(turno.programacionesActivas);
      })
      .catch((e) => setErrorGeneral(e.message))
      .finally(() => setCargando(false));
  }, [id, esEdicion]);

  function cambiar(e) {
    const { name, value } = e.target;
    setDatos((d) => ({ ...d, [name]: value }));
    setErrores((actuales) => ({ ...actuales, [name]: undefined }));
  }

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorGeneral('');
    setErrores({});

    try {
      const { turno } = esEdicion
        ? await api(`/api/turnos/${id}`, { method: 'PUT', body: datos })
        : await api('/api/turnos', { method: 'POST', body: datos });
      navegar('/turnos', {
        state: { aviso: esEdicion ? `Turno ${turno.nombre} actualizado.` : `Turno ${turno.nombre} creado.` },
      });
    } catch (error) {
      const { general, campos } = erroresDelFormulario(error);
      setErrorGeneral(general);
      setErrores(campos);
    } finally {
      setGuardando(false);
    }
  }

  const propsCampo = (nombre) => ({
    id: nombre,
    name: nombre,
    value: datos[nombre],
    onChange: cambiar,
    'aria-invalid': errores[nombre] ? 'true' : undefined,
    'aria-describedby': errores[nombre] ? `${nombre}-error` : undefined,
  });

  const cruza = datos.horaInicio && datos.horaFin && datos.horaFin < datos.horaInicio;

  return (
    <>
      <div className="encabezado">
        <Link to="/turnos" className="migas">← Turnos</Link>
        <h1>{esEdicion ? `Editar turno ${datos.nombre}` : 'Crear turno'}</h1>
        <p className="texto-suave">Los campos con * son obligatorios.</p>
      </div>

      {cargando ? (
        <div className="spinner" aria-label="Cargando turno" />
      ) : (
        <form className="formulario-tarjeta" onSubmit={guardar} noValidate>
          <div style={{ height: 16 }} />
          <AlertaError mensaje={errorGeneral} />

          <div className="formulario-grilla">
            <div style={{ gridColumn: '1 / -1' }}>
              <Campo id="nombre" etiqueta="Nombre del turno" obligatorio error={errores.nombre}
                ayuda="Por ejemplo: Mañana, Tarde, Noche o Apoyo fin de semana.">
                <input {...propsCampo('nombre')} placeholder="Mañana" maxLength={30} autoFocus={!esEdicion} />
              </Campo>
            </div>

            <Campo id="horaInicio" etiqueta="Hora de inicio" obligatorio error={errores.horaInicio}>
              <input {...propsCampo('horaInicio')} type="time" />
            </Campo>

            <Campo id="horaFin" etiqueta="Hora de finalización" obligatorio error={errores.horaFin}
              ayuda={cruza ? 'Termina al día siguiente (turno de noche).' : undefined}>
              <input {...propsCampo('horaFin')} type="time" />
            </Campo>

            {esEdicion && (
              <Campo id="estado" etiqueta="Estado" obligatorio error={errores.estado}
                ayuda={enUso > 0
                  ? `Lo usan ${enUso === 1 ? '1 programación activa' : `${enUso} programaciones activas`}: no se puede desactivar.`
                  : 'Un turno inactivo no se ofrece al programar.'}>
                <select {...propsCampo('estado')}>
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                </select>
              </Campo>
            )}
          </div>

          <div className="formulario-acciones">
            <Link to="/turnos" className="boton boton-secundario">Cancelar</Link>
            <button type="submit" className="boton" disabled={guardando}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear turno'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

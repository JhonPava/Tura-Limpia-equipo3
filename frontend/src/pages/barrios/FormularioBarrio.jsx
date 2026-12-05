import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, Campo, erroresDelFormulario } from '../../components/Formulario.jsx';
import '../vehiculos/Vehiculos.css';
import '../rutas/Rutas.css';

const VACIO = { nombre: '', comuna: '', estado: 'ACTIVO' };

/**
 * Formulario para registrar (POST /api/barrios) o editar (PUT /api/barrios/:id) un barrio o sector.
 * Al editar también se puede marcar como inactivo: deja de ofrecerse al crear rutas,
 * pero las rutas que ya pasan por él lo conservan.
 */
export default function FormularioBarrio() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navegar = useNavigate();

  const [datos, setDatos] = useState(VACIO);
  const [rutas, setRutas] = useState(0);
  const [cargando, setCargando] = useState(esEdicion);
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [errores, setErrores] = useState({});

  useEffect(() => {
    if (!esEdicion) return;
    api(`/api/barrios/${id}`)
      .then(({ barrio }) => {
        setDatos({ nombre: barrio.nombre, comuna: barrio.comuna || '', estado: barrio.estado });
        setRutas(barrio.rutas);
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

    const cuerpo = { nombre: datos.nombre, comuna: datos.comuna || null, estado: datos.estado };

    try {
      const { barrio } = esEdicion
        ? await api(`/api/barrios/${id}`, { method: 'PUT', body: cuerpo })
        : await api('/api/barrios', { method: 'POST', body: cuerpo });
      navegar('/barrios', {
        state: { aviso: esEdicion ? `Barrio ${barrio.nombre} actualizado.` : `Barrio ${barrio.nombre} registrado.` },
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

  return (
    <>
      <div className="encabezado">
        <Link to="/barrios" className="migas">← Barrios</Link>
        <h1>{esEdicion ? `Editar barrio ${datos.nombre}` : 'Registrar barrio'}</h1>
        <p className="texto-suave">Los campos con * son obligatorios.</p>
      </div>

      {cargando ? (
        <div className="spinner" aria-label="Cargando barrio" />
      ) : (
        <form className="formulario-tarjeta" onSubmit={guardar} noValidate>
          <div style={{ height: 16 }} />
          <AlertaError mensaje={errorGeneral} />

          <div className="formulario-grilla">
            <Campo id="nombre" etiqueta="Nombre del barrio o sector" obligatorio error={errores.nombre}>
              <input {...propsCampo('nombre')} placeholder="La Independencia" maxLength={100} autoFocus={!esEdicion} />
            </Campo>

            <Campo id="comuna" etiqueta="Comuna" error={errores.comuna} ayuda="Opcional. Por ejemplo: Comuna 5.">
              <input {...propsCampo('comuna')} placeholder="Comuna 5" maxLength={50} />
            </Campo>

            {esEdicion && (
              <Campo id="estado" etiqueta="Estado" obligatorio error={errores.estado}
                ayuda={rutas > 0
                  ? `Pasan ${rutas === 1 ? '1 ruta' : `${rutas} rutas`} por este barrio; si lo desactivas, la conservan.`
                  : 'Un barrio inactivo no se ofrece al crear rutas.'}>
                <select {...propsCampo('estado')}>
                  <option value="ACTIVO">Activo</option>
                  <option value="INACTIVO">Inactivo</option>
                </select>
              </Campo>
            )}
          </div>

          <div className="formulario-acciones">
            <Link to="/barrios" className="boton boton-secundario">Cancelar</Link>
            <button type="submit" className="boton" disabled={guardando}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Registrar barrio'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

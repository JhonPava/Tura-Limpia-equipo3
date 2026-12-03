import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api.js';
import { AlertaError, Campo, erroresDelFormulario } from '../../components/Formulario.jsx';
import { TIPOS_SERVICIO } from './rutasInfo.jsx';
import '../vehiculos/Vehiculos.css';
import './Rutas.css';

const VACIO = { nombre: '', descripcion: '', tipoServicio: '', barrios: [] };

/**
 * Formulario para crear (POST /api/rutas) o editar (PUT /api/rutas/:id) una ruta.
 * Los barrios se eligen en el orden en que la ruta los recorre; se pueden subir, bajar o quitar.
 * El recorrido en el mapa se dibuja aparte, desde el detalle de la ruta.
 */
export default function FormularioRuta() {
  const { id } = useParams();
  const esEdicion = Boolean(id);
  const navegar = useNavigate();

  const [datos, setDatos] = useState(VACIO);
  const [barriosDisponibles, setBarriosDisponibles] = useState([]);
  const [barrioElegido, setBarrioElegido] = useState('');
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [errorGeneral, setErrorGeneral] = useState('');
  const [errores, setErrores] = useState({});

  useEffect(() => {
    const pedidos = [api('/api/barrios')];
    if (esEdicion) pedidos.push(api(`/api/rutas/${id}`));

    Promise.all(pedidos)
      .then(([{ barrios }, respuestaRuta]) => {
        let lista = barrios;
        if (respuestaRuta) {
          const { ruta } = respuestaRuta;
          setDatos({
            nombre: ruta.nombre,
            descripcion: ruta.descripcion || '',
            tipoServicio: ruta.tipoServicio,
            barrios: ruta.barrios,
          });
          // Si la ruta tiene un barrio que ya fue desactivado, se agrega a la lista para poder mostrarlo.
          const faltantes = ruta.barrios.filter((b) => !barrios.some((d) => d.idBarrio === b.idBarrio));
          lista = [...barrios, ...faltantes];
        }
        setBarriosDisponibles(lista);
      })
      .catch((e) => setErrorGeneral(e.message))
      .finally(() => setCargando(false));
  }, [id, esEdicion]);

  function cambiar(e) {
    const { name, value } = e.target;
    setDatos((d) => ({ ...d, [name]: value }));
    setErrores((actuales) => ({ ...actuales, [name]: undefined }));
  }

  function cambiarBarrios(nuevos) {
    setDatos((d) => ({ ...d, barrios: nuevos }));
    setErrores((actuales) => ({ ...actuales, barrios: undefined }));
  }

  function agregarBarrio() {
    const barrio = barriosDisponibles.find((b) => String(b.idBarrio) === barrioElegido);
    if (!barrio) return;
    cambiarBarrios([...datos.barrios, { idBarrio: barrio.idBarrio, nombre: barrio.nombre }]);
    setBarrioElegido('');
  }

  function mover(indice, paso) {
    const lista = [...datos.barrios];
    [lista[indice], lista[indice + paso]] = [lista[indice + paso], lista[indice]];
    cambiarBarrios(lista);
  }

  const quitar = (indice) => cambiarBarrios(datos.barrios.filter((_, i) => i !== indice));

  async function guardar(e) {
    e.preventDefault();
    setGuardando(true);
    setErrorGeneral('');
    setErrores({});

    const cuerpo = {
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      tipoServicio: datos.tipoServicio || undefined,
      barrios: datos.barrios.map((b) => b.idBarrio),
    };

    try {
      const { ruta } = esEdicion
        ? await api(`/api/rutas/${id}`, { method: 'PUT', body: cuerpo })
        : await api('/api/rutas', { method: 'POST', body: cuerpo });
      navegar(`/rutas/${ruta.idRuta}`, {
        state: {
          aviso: esEdicion
            ? 'Los cambios se guardaron.'
            : `Ruta ${ruta.nombre} creada. Ahora traza su recorrido en el mapa para poder programarla.`,
        },
      });
    } catch (error) {
      const { general, campos } = erroresDelFormulario(error);
      setErrorGeneral(general);
      setErrores(campos);
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  const sinElegir = barriosDisponibles.filter((b) => !datos.barrios.some((d) => d.idBarrio === b.idBarrio));
  const volverA = esEdicion ? `/rutas/${id}` : '/rutas';

  return (
    <>
      <div className="encabezado">
        <Link to={volverA} className="migas">← {esEdicion ? 'Volver a la ruta' : 'Rutas'}</Link>
        <h1>{esEdicion ? `Editar ruta ${datos.nombre}` : 'Crear ruta'}</h1>
        <p className="texto-suave">Los campos con * son obligatorios.</p>
      </div>

      {cargando ? (
        <div className="spinner" aria-label="Cargando" />
      ) : (
        <form className="formulario-tarjeta" onSubmit={guardar} noValidate>
          <div style={{ height: 16 }} />
          <AlertaError mensaje={errorGeneral} />

          <div className="formulario-grilla">
            <Campo id="nombre" etiqueta="Nombre de la ruta" obligatorio error={errores.nombre}>
              <input {...propsCampo('nombre')} placeholder="Barrido Centro y Puertos" maxLength={100} autoFocus={!esEdicion} />
            </Campo>

            <Campo id="tipoServicio" etiqueta="Tipo de servicio" obligatorio error={errores.tipoServicio}>
              <select {...propsCampo('tipoServicio')}>
                <option value="">Selecciona un tipo</option>
                {Object.entries(TIPOS_SERVICIO).map(([valor, texto]) => (
                  <option key={valor} value={valor}>{texto}</option>
                ))}
              </select>
            </Campo>

            <div className="campo-ancho">
              <Campo id="descripcion" etiqueta="Descripción" obligatorio error={errores.descripcion}
                ayuda="Por dónde pasa, horario habitual o cualquier dato útil para el equipo.">
                <textarea {...propsCampo('descripcion')} maxLength={500} rows={3}
                  placeholder="Recorre la avenida Simón Bolívar desde el Centro hasta el sector de Puertos." />
              </Campo>
            </div>

            <div className="campo-ancho">
              <Campo id="barrio-elegir" etiqueta="Barrios que recorre" error={errores.barrios}
                ayuda="Opcional. Agrégalos en el orden en que pasa la ruta.">
                <div className="barrios-elegir">
                  <select id="barrio-elegir" value={barrioElegido} onChange={(e) => setBarrioElegido(e.target.value)}>
                    <option value="">{sinElegir.length ? 'Selecciona un barrio' : 'No quedan barrios por agregar'}</option>
                    {sinElegir.map((b) => (
                      <option key={b.idBarrio} value={b.idBarrio}>
                        {b.nombre}{b.comuna ? ` · ${b.comuna}` : ''}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="boton boton-secundario" onClick={agregarBarrio} disabled={!barrioElegido}>
                    Agregar
                  </button>
                </div>
              </Campo>

              {datos.barrios.length > 0 && (
                <ol className="barrios-orden" aria-label="Barrios en orden de recorrido">
                  {datos.barrios.map((b, i) => (
                    <li key={b.idBarrio}>
                      <span className="numero-orden">{i + 1}</span>
                      <span className="nombre-barrio">{b.nombre}</span>
                      <button type="button" className="boton-icono" onClick={() => mover(i, -1)} disabled={i === 0}
                        aria-label={`Subir ${b.nombre}`} title="Subir">↑</button>
                      <button type="button" className="boton-icono" onClick={() => mover(i, 1)}
                        disabled={i === datos.barrios.length - 1} aria-label={`Bajar ${b.nombre}`} title="Bajar">↓</button>
                      <button type="button" className="boton-icono" onClick={() => quitar(i)}
                        aria-label={`Quitar ${b.nombre}`} title="Quitar">✕</button>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          </div>

          <div className="formulario-acciones">
            <Link to={volverA} className="boton boton-secundario">Cancelar</Link>
            <button type="submit" className="boton" disabled={guardando}>
              {guardando ? 'Guardando…' : esEdicion ? 'Guardar cambios' : 'Crear ruta'}
            </button>
          </div>
        </form>
      )}
    </>
  );
}

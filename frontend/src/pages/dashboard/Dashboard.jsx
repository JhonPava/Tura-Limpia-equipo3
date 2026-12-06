import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import AvisosLicencias from './AvisosLicencias.jsx';
import Indicadores from './Indicadores.jsx';
import ServiciosDelDia from './ServiciosDelDia.jsx';
import { MODULOS_INFO } from './modulosInfo.jsx';
import '../../components/Animaciones.css';
import './Dashboard.css';

function textoTotal(total) {
  return total === 1 ? '1 registro' : `${total} registros`;
}

function saludo() {
  const hora = new Date().getHours();
  if (hora < 12) return 'Buenos días';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

const hoy = () => new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });

/**
 * Panel principal del administrador.
 *
 * Pide tres cosas al backend al mismo tiempo:
 *   - GET /api/dashboard   → indicadores de vehículos, conductores y rutas, y los módulos con su total.
 *   - GET /api/conductores → para avisar qué licencias están vencidas o por vencer.
 *   - GET /api/rutas       → para contar las rutas que aún no tienen el recorrido dibujado.
 * Debajo va la tabla de servicios del día (ServiciosDelDia), con sus propios filtros.
 * Se vuelve a pedir al regresar a la pestaña del navegador o con el botón "Actualizar",
 * así los números siempre muestran lo último que hay en la base de datos.
 */
export default function Dashboard() {
  const { usuario } = useAuth();
  const [datos, setDatos] = useState(null);
  const [conductores, setConductores] = useState(null);
  const [rutas, setRutas] = useState(null);
  const [error, setError] = useState('');
  const [actualizando, setActualizando] = useState(false);
  const [actualizacion, setActualizacion] = useState(0); // avisa a la tabla de servicios que se refresque

  const cargar = useCallback(async () => {
    setActualizando(true);
    setActualizacion((n) => n + 1);
    const [panel, lista, listaRutas] = await Promise.allSettled([
      api('/api/dashboard'), api('/api/conductores'), api('/api/rutas'),
    ]);
    if (panel.status === 'fulfilled') {
      setDatos(panel.value);
      setError('');
    } else {
      setError(panel.reason.message);
    }
    // Si falla una de las listas, el panel se muestra igual, solo sin ese dato.
    if (lista.status === 'fulfilled') setConductores(lista.value.conductores);
    if (listaRutas.status === 'fulfilled') setRutas(listaRutas.value.rutas);
    setActualizando(false);
  }, []);

  useEffect(() => {
    cargar();
    const alVolver = () => document.visibilityState === 'visible' && cargar();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [cargar]);

  return (
    <>
      <div className="encabezado encabezado-dashboard">
        <div>
          <p className="dashboard-fecha">{hoy()}</p>
          <h1>{saludo()}, {usuario.nombre.split(' ')[0]}</h1>
          <p className="texto-suave">Así está hoy el servicio de recolección de Buenaventura.</p>
        </div>
        <button
          type="button"
          className={`boton boton-secundario boton-actualizar${actualizando ? ' girando' : ''}`}
          onClick={cargar}
          disabled={actualizando}
        >
          <span className="icono-actualizar" aria-hidden="true">↻</span>
          {actualizando ? 'Actualizando…' : 'Actualizar'}
        </button>
      </div>

      {error && <div className="alerta alerta-error aparecer" role="alert">{error}</div>}

      {!datos && !error && <PanelCargando />}

      {datos?.vehiculos && datos?.conductores && (
        <Indicadores
          vehiculos={datos.vehiculos}
          conductores={datos.conductores}
          rutas={datos.rutas}
          sinRecorrido={rutas ? rutas.filter((r) => !r.tieneTrazado).length : null}
          programacion={datos.programacion}
        />
      )}

      {datos && <ServiciosDelDia actualizacion={actualizacion} />}

      {conductores && <AvisosLicencias conductores={conductores} />}

      {datos?.modulos && (
        <section className="modulos" aria-label="Módulos del sistema">
          <h2 className="seccion-titulo">Módulos</h2>
          {datos.modulos.map((m, i) => {
            const clave = m.ruta.replace(/^\//, '');
            const { Icono, entrega, descripcion } = MODULOS_INFO[clave] || {};
            return (
              <Link key={m.ruta} to={m.ruta} className="modulo aparecer" style={{ '--orden': 4 + i }}>
                <span className="modulo-icono">{Icono && <Icono />}</span>
                <h2>{m.nombre}</h2>
                <p>{descripcion}</p>
                <span className="etiqueta etiqueta-ok">{textoTotal(m.total)}</span>
                {entrega && <span className="etiqueta">Disponible en la entrega {entrega}</span>}
              </Link>
            );
          })}
        </section>
      )}
    </>
  );
}

/** Bloques grises con brillo mientras llega la primera respuesta. */
function PanelCargando() {
  return (
    <div className="indicadores" aria-busy="true" aria-label="Cargando el panel">
      {[3, 2].map((cantidad) => (
        <div key={cantidad} className="indicadores-grupo">
          <span className="esqueleto" style={{ width: 110, marginBottom: 16 }} />
          <div className="indicadores-fila">
            {Array.from({ length: cantidad }, (_, i) => (
              <span key={i} className="esqueleto" style={{ height: 112, borderRadius: 10 }} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

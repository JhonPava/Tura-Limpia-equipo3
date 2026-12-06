import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api.js';
import Ventana from '../../components/Ventana.jsx';
import { textoHorario } from '../programacion/programacionInfo.jsx';
import MapaRecorrido from '../rutas/recorrido/MapaRecorrido.jsx';
import { deGeoJson, distanciaTotal, textoDistancia } from '../rutas/recorrido/geo.js';
import { EstadoServicio, TIPOS_SERVICIO } from './serviciosInfo.jsx';

/**
 * Ventana con el mapa del recorrido de un servicio del día, sin salir del dashboard.
 * Pide la ruta (GET /api/rutas/:id), que trae el trazado, y lo dibuja con el mismo mapa del detalle de la ruta.
 * `servicio` es una fila de la tabla; si es null, la ventana está cerrada.
 */
export default function VentanaRecorrido({ servicio, onCerrar }) {
  return (
    <Ventana
      abierta={Boolean(servicio)}
      titulo={servicio ? servicio.ruta.nombre : ''}
      subtitulo={servicio ? `${TIPOS_SERVICIO[servicio.ruta.tipoServicio] || ''} · Turno ${servicio.turno?.nombre?.toLowerCase() ?? '—'}, ${textoHorario(servicio.turno)}` : ''}
      onCerrar={onCerrar}
    >
      {servicio && <ContenidoRecorrido servicio={servicio} onCerrar={onCerrar} />}
    </Ventana>
  );
}

function ContenidoRecorrido({ servicio, onCerrar }) {
  const [ruta, setRuta] = useState(null);
  const [error, setError] = useState('');
  // El mapa se dibuja un instante después de abrir la ventana: así Leaflet ya sabe cuánto mide.
  const [ventanaLista, setVentanaLista] = useState(false);

  useEffect(() => {
    const cuadro = requestAnimationFrame(() => setVentanaLista(true));
    api(`/api/rutas/${servicio.ruta.idRuta}`)
      .then((datos) => setRuta(datos.ruta))
      .catch((e) => setError(e.message));
    return () => cancelAnimationFrame(cuadro);
  }, [servicio.ruta.idRuta]);

  const linea = ruta ? deGeoJson(ruta.trazado) : [];

  return (
    <>
      <ul className="servicio-ficha">
        <li><span>Estado</span><EstadoServicio estado={servicio.estado} /></li>
        <li><span>Vehículo</span><strong>{servicio.vehiculo?.placa ?? 'Sin asignar'}</strong></li>
        <li><span>Conductor</span><strong>{servicio.conductor?.nombre ?? 'Sin asignar'}</strong></li>
        <li><span>Recorrido</span><strong>{linea.length > 1 ? textoDistancia(distanciaTotal(linea)) : '—'}</strong></li>
      </ul>

      {servicio.alertas.length > 0 && (
        <div className="alerta servicio-alertas">
          <strong>Revisar antes de salir:</strong>
          <ul>{servicio.alertas.map((a) => <li key={a}>{a}</li>)}</ul>
        </div>
      )}

      {error && <div className="alerta alerta-error">{error}</div>}

      <div className="mapa-contenedor servicio-mapa">
        {ruta && ventanaLista ? (
          <MapaRecorrido linea={linea} />
        ) : (
          !error && <span className="esqueleto servicio-mapa-cargando" aria-label="Cargando el mapa" />
        )}
        {ruta && !ruta.tieneTrazado && (
          <div className="mapa-vacio">
            <strong>Esta ruta no tiene recorrido</strong>
            <span>Dibújalo en el detalle de la ruta.</span>
          </div>
        )}
      </div>

      {/* Al ir a otra pantalla, la ventana se cierra primero: así no queda abierta si se vuelve atrás. */}
      <div className="servicio-enlaces">
        <Link to={`/programacion/${servicio.idProgramacion}`} className="boton boton-secundario" onClick={onCerrar}>
          Ver la programación
        </Link>
        <Link to={`/rutas/${servicio.ruta.idRuta}#recorrido`} className="boton" onClick={onCerrar}>Abrir la ruta</Link>
      </div>
    </>
  );
}

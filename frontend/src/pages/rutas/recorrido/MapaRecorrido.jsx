import { useEffect } from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CENTRO_BUENAVENTURA, ZOOM_INICIAL } from './geo.js';

// Marcadores de inicio (A) y fin (B). Son HTML con estilo propio (Recorrido.css),
// así no dependen de las imágenes de marcador que trae Leaflet.
const icono = (clase, letra) => L.divIcon({
  className: '',
  html: `<span class="pin ${clase}">${letra}</span>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});
const ICONO_INICIO = icono('pin-inicio', 'A');
const ICONO_FIN = icono('pin-fin', 'B');
const ICONO_PUNTO = L.divIcon({ className: '', html: '<span class="pin pin-punto"></span>', iconSize: [16, 16], iconAnchor: [8, 8] });

/**
 * Mapa de OpenStreetMap con el recorrido de una ruta.
 *
 * Props:
 *   puntos      lista de puntos [lat, lng] en orden, del inicio al final.
 *   editable    si es true, se puede hacer clic para agregar puntos, arrastrarlos y quitarlos.
 *   onAgregar(punto)      clic en el mapa (solo si es editable).
 *   onMover(indice, punto) se soltó un punto arrastrado.
 *   onQuitar(indice)       clic derecho sobre un punto.
 *   encuadre    número que, al cambiar, vuelve a ajustar la vista a todo el recorrido.
 */
export default function MapaRecorrido({ puntos, editable = false, onAgregar, onMover, onQuitar, encuadre = 0 }) {
  return (
    <MapContainer
      center={CENTRO_BUENAVENTURA}
      zoom={ZOOM_INICIAL}
      className={`mapa${editable ? ' mapa-editable' : ''}`}
      scrollWheelZoom={editable} // al ver la ruta, la rueda del mouse sigue bajando la página
      doubleClickZoom={!editable} // al dibujar, el doble clic sería agregar dos puntos
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {editable && <ClicEnMapa onAgregar={onAgregar} />}
      <AjustarVista puntos={puntos} encuadre={encuadre} />

      {puntos.length > 1 && (
        <>
          {/* Borde blanco debajo de la línea para que se lea sobre cualquier calle */}
          <Polyline positions={puntos} pathOptions={{ color: '#ffffff', weight: 9, opacity: 0.9 }} interactive={false} />
          <Polyline
            positions={puntos}
            pathOptions={{ color: '#0f766e', weight: 5, opacity: 0.95, dashArray: editable ? '10 8' : null }}
            interactive={false}
          />
        </>
      )}

      {puntos.map((punto, i) => {
        const esInicio = i === 0;
        const esFin = i === puntos.length - 1 && puntos.length > 1;

        // Al ver la ruta, los puntos del medio son discretos y no se pueden tocar.
        if (!editable && !esInicio && !esFin) {
          return (
            <CircleMarker key={i} center={punto} radius={3}
              pathOptions={{ color: '#0f766e', fillColor: '#ffffff', fillOpacity: 1, weight: 2 }} interactive={false} />
          );
        }

        return (
          <Marker
            key={`${i}-${punto[0]}-${punto[1]}`}
            position={punto}
            icon={esInicio ? ICONO_INICIO : esFin ? ICONO_FIN : ICONO_PUNTO}
            draggable={editable}
            keyboard={false}
            eventHandlers={editable ? {
              dragend: (e) => {
                const { lat, lng } = e.target.getLatLng();
                onMover(i, [lat, lng]);
              },
              contextmenu: () => onQuitar(i),
            } : undefined}
          >
            <Tooltip direction="top" offset={[0, -14]}>
              {esInicio ? 'Inicio' : esFin ? 'Final' : `Punto ${i + 1}`}
            </Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
}

/** Escucha los clics en el mapa y los convierte en puntos nuevos. */
function ClicEnMapa({ onAgregar }) {
  useMapEvents({
    click: (e) => onAgregar([e.latlng.lat, e.latlng.lng]),
  });
  return null;
}

/**
 * Ajusta la vista para que se vea todo el recorrido: al abrir el mapa y cada vez que cambia `encuadre`
 * (por ejemplo, al guardar, cancelar o pulsar "Ver todo"). No se mueve mientras se agregan puntos,
 * para que el mapa no "salte" debajo del mouse.
 */
function AjustarVista({ puntos, encuadre }) {
  const mapa = useMap();
  useEffect(() => {
    if (puntos.length > 1) mapa.fitBounds(puntos, { padding: [40, 40], maxZoom: 17 });
    else if (puntos.length === 1) mapa.setView(puntos[0], 16);
    else mapa.setView(CENTRO_BUENAVENTURA, ZOOM_INICIAL);
  }, [encuadre, mapa]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

import { Link } from 'react-router-dom';
import {
  Avatar, EtiquetaLicencia, formatoFecha, licenciaPorRevisar, situacionLicencia,
} from '../conductores/conductoresInfo.jsx';
import '../vehiculos/Vehiculos.css'; // etiqueta .estado
import '../conductores/Conductores.css'; // avatar y colores de la licencia

const MAXIMO_EN_PANTALLA = 4;

/**
 * Aviso del dashboard: conductores con la licencia vencida o que vence en los próximos 30 días,
 * los más urgentes primero. Si todo está al día, lo dice en una línea.
 */
export default function AvisosLicencias({ conductores }) {
  const pendientes = conductores
    .filter(licenciaPorRevisar)
    .sort((a, b) => situacionLicencia(a.vencimientoLicencia).dias - situacionLicencia(b.vencimientoLicencia).dias);

  if (pendientes.length === 0) {
    return (
      <section className="avisos avisos-al-dia aparecer" style={{ '--orden': 3 }}>
        <span className="avisos-icono" aria-hidden="true">✓</span>
        Todas las licencias de los conductores están al día.
      </section>
    );
  }

  return (
    <section className="avisos aparecer" style={{ '--orden': 3 }} aria-labelledby="avisos-titulo">
      <div className="avisos-cabecera">
        <h2 id="avisos-titulo">
          <span className="avisos-icono avisos-icono-alerta" aria-hidden="true">!</span>
          {pendientes.length === 1 ? '1 licencia por revisar' : `${pendientes.length} licencias por revisar`}
        </h2>
        <Link to="/conductores?licencia=revisar" className="avisos-ver">Ver en conductores →</Link>
      </div>
      <ul className="avisos-lista">
        {pendientes.slice(0, MAXIMO_EN_PANTALLA).map((c) => (
          <li key={c.idConductor}>
            <Link to={`/conductores/${c.idConductor}`} className="aviso">
              <Avatar nombre={c.nombreCompleto} />
              <span className="aviso-texto">
                <strong>{c.nombreCompleto}</strong>
                <small>Licencia {c.categoriaLicencia} · {formatoFecha(c.vencimientoLicencia)}</small>
              </span>
              <EtiquetaLicencia fecha={c.vencimientoLicencia} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

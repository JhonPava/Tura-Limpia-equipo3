import { Link } from 'react-router-dom';
import { IconoConductor, IconoVehiculo } from '../../components/Iconos.jsx';
import useContador from '../../hooks/useContador.js';

const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/**
 * Indicadores de vehículos y conductores (los manda GET /api/dashboard).
 * La base de datos los cuenta en cada consulta, así que cambian apenas se registra,
 * edita o desactiva algo. Cada indicador lleva a la lista correspondiente.
 */
export default function Indicadores({ vehiculos, conductores }) {
  const otrosVehiculos = vehiculos.total - vehiculos.disponibles - vehiculos.mantenimiento;

  return (
    <section className="indicadores" aria-label="Indicadores">
      <div className="indicadores-grupo aparecer">
        <h2><IconoVehiculo /> Vehículos</h2>
        <div className="indicadores-fila">
          <Indicador
            a="/vehiculos"
            valor={vehiculos.total}
            titulo="En la flota"
            detalle="Sin contar los desactivados"
            barra={[
              { valor: vehiculos.disponibles, tono: 'ok' },
              { valor: vehiculos.mantenimiento, tono: 'alerta' },
              { valor: otrosVehiculos, tono: 'neutro' },
            ]}
            total={vehiculos.total}
          />
          <Indicador
            a="/vehiculos"
            valor={vehiculos.disponibles}
            titulo="Disponibles"
            detalle={`${porcentaje(vehiculos.disponibles, vehiculos.total)} % de la flota`}
            barra={[{ valor: vehiculos.disponibles, tono: 'ok' }]}
            total={vehiculos.total}
          />
          <Indicador
            a="/vehiculos"
            valor={vehiculos.mantenimiento}
            titulo="En mantenimiento"
            detalle={`${porcentaje(vehiculos.mantenimiento, vehiculos.total)} % de la flota`}
            barra={[{ valor: vehiculos.mantenimiento, tono: 'alerta' }]}
            total={vehiculos.total}
          />
        </div>
      </div>

      <div className="indicadores-grupo aparecer" style={{ '--orden': 2 }}>
        <h2><IconoConductor /> Conductores</h2>
        <div className="indicadores-fila">
          <Indicador
            a="/conductores?estado=todos"
            valor={conductores.total}
            titulo="Registrados"
            detalle="Incluye suspendidos y desactivados"
            barra={[
              { valor: conductores.activos, tono: 'ok' },
              { valor: conductores.total - conductores.activos, tono: 'neutro' },
            ]}
            total={conductores.total}
          />
          <Indicador
            a="/conductores?estado=ACTIVO"
            valor={conductores.activos}
            titulo="Activos"
            detalle={`${porcentaje(conductores.activos, conductores.total)} % de los registrados`}
            barra={[{ valor: conductores.activos, tono: 'ok' }]}
            total={conductores.total}
          />
        </div>
      </div>
    </section>
  );
}

/**
 * Un indicador: número que cuenta hasta su valor, qué cuenta, una línea de contexto
 * y una barra con la proporción (cada parte de la barra es un pedazo del total).
 */
function Indicador({ a, valor, titulo, detalle, barra, total }) {
  const numero = useContador(valor);
  return (
    <Link to={a} className="indicador" aria-label={`${titulo}: ${valor}. ${detalle}`}>
      <span className="indicador-valor">{numero}</span>
      <span className="indicador-titulo">{titulo}</span>
      <span className="indicador-barra" aria-hidden="true">
        {barra.map((parte, i) => (
          <span
            key={i}
            className={`indicador-barra-parte indicador-barra-${parte.tono}`}
            style={{ '--ancho': `${porcentaje(parte.valor, total)}%`, '--orden': i }}
          />
        ))}
      </span>
      <span className="indicador-detalle">{detalle}</span>
    </Link>
  );
}

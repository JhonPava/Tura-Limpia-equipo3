import { Link } from 'react-router-dom';
import { IconoConductor, IconoRuta, IconoVehiculo } from '../../components/Iconos.jsx';
import useContador from '../../hooks/useContador.js';

const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/**
 * Indicadores del dashboard, en un grupo por módulo: vehículos, conductores y rutas.
 * Los números los cuenta la base de datos en cada consulta (GET /api/dashboard), así que cambian
 * apenas se registra, edita o desactiva algo. Cada indicador lleva a la lista correspondiente.
 *
 * `rutas` puede faltar (backend sin los indicadores de rutas): en ese caso ese grupo no se muestra.
 * `sinRecorrido` es cuántas rutas no tienen el trazado dibujado (se calcula con GET /api/rutas).
 */
export default function Indicadores({ vehiculos, conductores, rutas, sinRecorrido }) {
  return (
    <section className="indicadores" aria-label="Indicadores">
      <IndicadoresVehiculos vehiculos={vehiculos} />
      <IndicadoresConductores conductores={conductores} />
      {rutas && <IndicadoresRutas rutas={rutas} sinRecorrido={sinRecorrido} />}
    </section>
  );
}

function IndicadoresVehiculos({ vehiculos }) {
  const otros = vehiculos.total - vehiculos.disponibles - vehiculos.mantenimiento;
  return (
    <Grupo titulo="Vehículos" Icono={IconoVehiculo} enlace="/vehiculos" orden={0}>
      <Indicador
        a="/vehiculos"
        valor={vehiculos.total}
        titulo="En la flota"
        detalle="Sin contar los desactivados"
        barra={[
          { valor: vehiculos.disponibles, tono: 'ok' },
          { valor: vehiculos.mantenimiento, tono: 'alerta' },
          { valor: otros, tono: 'neutro' },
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
    </Grupo>
  );
}

function IndicadoresConductores({ conductores }) {
  return (
    <Grupo titulo="Conductores" Icono={IconoConductor} enlace="/conductores" orden={2}>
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
    </Grupo>
  );
}

function IndicadoresRutas({ rutas, sinRecorrido }) {
  return (
    <Grupo titulo="Rutas" Icono={IconoRuta} enlace="/rutas" orden={3} ancho>
      <Indicador
        a="/rutas"
        valor={rutas.total}
        titulo="Registradas"
        detalle="Recolección y barrido"
        barra={[
          { valor: rutas.activas, tono: 'ok' },
          { valor: rutas.suspendidas, tono: 'alerta' },
        ]}
        total={rutas.total}
      />
      <Indicador
        a="/rutas"
        valor={rutas.activas}
        titulo="Activas"
        detalle={`${porcentaje(rutas.activas, rutas.total)} % de las rutas`}
        barra={[{ valor: rutas.activas, tono: 'ok' }]}
        total={rutas.total}
      />
      <Indicador
        a="/rutas"
        valor={rutas.suspendidas}
        titulo="Suspendidas"
        detalle="No se pueden programar"
        barra={[{ valor: rutas.suspendidas, tono: 'alerta' }]}
        total={rutas.total}
      />
      {sinRecorrido !== null && (
        <Indicador
          a="/rutas"
          valor={sinRecorrido}
          titulo="Sin recorrido"
          detalle={sinRecorrido ? 'Falta dibujarlo en el mapa' : 'Todas tienen su recorrido'}
          barra={[{ valor: sinRecorrido, tono: 'alerta' }]}
          total={rutas.total}
        />
      )}
    </Grupo>
  );
}

/** Caja con el título del módulo, un enlace a su lista y sus indicadores. `ancho` ocupa toda la fila. */
function Grupo({ titulo, Icono, enlace, orden, ancho = false, children }) {
  return (
    <div className={`indicadores-grupo aparecer${ancho ? ' indicadores-grupo-ancho' : ''}`} style={{ '--orden': orden }}>
      <div className="indicadores-grupo-cabecera">
        <h2><Icono /> {titulo}</h2>
        <Link to={enlace} className="indicadores-ir">Ver {titulo.toLowerCase()} →</Link>
      </div>
      <div className="indicadores-fila">{children}</div>
    </div>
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

import { diasRestantes, nivelSemaforo, textoSemaforo } from '../lib/expirationUtils'

const PASO_FRACCION = 0.25

export default function InventarioCard({ item, onCambiarCantidad, onEliminar, soloLectura }) {
  const dias = diasRestantes(item.fecha_caducidad)
  const nivel = nivelSemaforo(dias)
  const esFraccion = item.productos_catalogo?.tipo_cantidad === 'fraccion'
  const paso = esFraccion ? PASO_FRACCION : 1

  return (
    <article className={`producto-card semaforo-${nivel}`}>
      <div className="producto-card-top">
        <h4>{item.productos_catalogo?.nombre}</h4>
        <span className="producto-categoria">{item.productos_catalogo?.categorias?.nombre}</span>
      </div>

      <div className="producto-card-caducidad">
        <span className={`punto-semaforo punto-${nivel}`} />
        {textoSemaforo(dias)}
      </div>

      <div className="producto-card-controles">
        <div className="stepper stepper-compacto">
          <button type="button" disabled={soloLectura} onClick={() => onCambiarCantidad(item, -paso)}>
            −
          </button>
          <span>{item.cantidad}</span>
          <button type="button" disabled={soloLectura} onClick={() => onCambiarCantidad(item, paso)}>
            +
          </button>
        </div>
        {!soloLectura && (
          <button type="button" className="btn-texto btn-eliminar" onClick={() => onEliminar(item)}>
            Quitar
          </button>
        )}
      </div>
    </article>
  )
}

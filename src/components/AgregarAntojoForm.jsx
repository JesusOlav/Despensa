import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import ProductoAutocomplete from './ProductoAutocomplete'

const FRACCIONES = [1, 0.75, 0.5, 0.25]

// Antojo manual para la Lista de Faltantes. Reutiliza el mismo
// autocomplete/creacion-inline que Mi Inventario, asi el antojo siempre
// queda ligado a un producto del catalogo (con categoria y tipo de
// cantidad) y puede transferirse sin friccion al terminar la compra.
export default function AgregarAntojoForm({ categorias, ubicaciones, onAgregado, onCerrar }) {
  const [producto, setProducto] = useState(null)
  const [cantidadEmpaque, setCantidadEmpaque] = useState(1)
  const [fraccion, setFraccion] = useState(1)
  const [guardando, setGuardando] = useState(false)

  const tipoCantidad = producto?.tipo_cantidad ?? 'empaque'

  async function guardar(e) {
    e.preventDefault()
    if (!producto) return

    setGuardando(true)

    const cantidadDeseada = tipoCantidad === 'empaque' ? cantidadEmpaque : fraccion
    // Ubicacion por defecto: la que no sea "Refri" (o sea, Alacena).
    // Se puede ajustar despues desde la lista misma.
    const ubicacionDefault =
      ubicaciones.find((u) => u.nombre.toLowerCase() !== 'refri') ?? ubicaciones[0]

    const { error } = await supabase.from('lista_faltantes').insert({
      producto_id: producto.id,
      cantidad_deseada: cantidadDeseada,
      ubicacion_id: ubicacionDefault?.id ?? null,
      marcado: false,
    })

    setGuardando(false)

    if (!error) {
      onAgregado()
      setProducto(null)
      setCantidadEmpaque(1)
      setFraccion(1)
    }
  }

  return (
    <form className="tarjeta-form" onSubmit={guardar}>
      <div className="form-encabezado">
        <h3>Agregar antojo</h3>
        <button type="button" className="btn-texto" onClick={onCerrar}>
          Cerrar
        </button>
      </div>

      <ProductoAutocomplete
        categorias={categorias}
        seleccionado={producto}
        onSeleccionar={setProducto}
      />

      {producto && (
        <div className="campo">
          <span className="campo-label">Cantidad</span>
          {tipoCantidad === 'empaque' ? (
            <div className="stepper">
              <button
                type="button"
                onClick={() => setCantidadEmpaque((n) => Math.max(1, n - 1))}
              >
                −
              </button>
              <span>{cantidadEmpaque}</span>
              <button type="button" onClick={() => setCantidadEmpaque((n) => n + 1)}>
                +
              </button>
            </div>
          ) : (
            <div className="segmented">
              {FRACCIONES.map((f) => (
                <button
                  type="button"
                  key={f}
                  className={fraccion === f ? 'activo' : ''}
                  onClick={() => setFraccion(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      <button type="submit" className="btn-primario" disabled={!producto || guardando}>
        {guardando ? 'Agregando…' : 'Agregar a la lista'}
      </button>
    </form>
  )
}

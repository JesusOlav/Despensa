import { useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { calcularFechaCaducidad } from '../lib/expirationUtils'
import ProductoAutocomplete from './ProductoAutocomplete'

const FRACCIONES = [1, 0.75, 0.5, 0.25]

export default function AgregarProductoForm({ categorias, ubicaciones, onAgregado, onCerrar }) {
  const [producto, setProducto] = useState(null)
  const [ubicacionId, setUbicacionId] = useState(ubicaciones[0]?.id ?? '')
  const [cantidadEmpaque, setCantidadEmpaque] = useState(1)
  const [fraccion, setFraccion] = useState(1)
  const [nivelCaducidad, setNivelCaducidad] = useState('media')
  const [fechaManual, setFechaManual] = useState('')
  const [usarFechaManual, setUsarFechaManual] = useState(false)
  const [guardando, setGuardando] = useState(false)

  const tipoCantidad = producto?.tipo_cantidad ?? 'empaque'

  async function guardar(e) {
    e.preventDefault()
    if (!producto || !ubicacionId) return

    setGuardando(true)

    const fechaCaducidad = usarFechaManual
      ? fechaManual || null
      : calcularFechaCaducidad(producto.categorias, nivelCaducidad)

    const cantidad = tipoCantidad === 'empaque' ? cantidadEmpaque : fraccion

    const { error } = await supabase.from('inventario').insert({
      producto_id: producto.id,
      ubicacion_id: ubicacionId,
      cantidad,
      fecha_caducidad: fechaCaducidad,
    })

    setGuardando(false)

    if (!error) {
      onAgregado()
      setProducto(null)
      setCantidadEmpaque(1)
      setFraccion(1)
      setUsarFechaManual(false)
      setNivelCaducidad('media')
    }
  }

  return (
    <form className="tarjeta-form" onSubmit={guardar}>
      <div className="form-encabezado">
        <h3>Agregar a la despensa</h3>
        <button type="button" className="btn-texto" onClick={onCerrar}>
          Cerrar
        </button>
      </div>

      <ProductoAutocomplete
        categorias={categorias}
        seleccionado={producto}
        onSeleccionar={setProducto}
      />

      <div className="campo">
        <span className="campo-label">Ubicación</span>
        <div className="segmented">
          {ubicaciones.map((u) => (
            <button
              type="button"
              key={u.id}
              className={ubicacionId === u.id ? 'activo' : ''}
              onClick={() => setUbicacionId(u.id)}
            >
              {u.nombre}
            </button>
          ))}
        </div>
      </div>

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

      {producto && (
        <div className="campo">
          <span className="campo-label">Caducidad</span>
          {!usarFechaManual ? (
            <>
              <div className="segmented">
                <button
                  type="button"
                  className={nivelCaducidad === 'rapida' ? 'activo' : ''}
                  onClick={() => setNivelCaducidad('rapida')}
                >
                  Rápida
                </button>
                <button
                  type="button"
                  className={nivelCaducidad === 'media' ? 'activo' : ''}
                  onClick={() => setNivelCaducidad('media')}
                >
                  Media
                </button>
                <button
                  type="button"
                  className={nivelCaducidad === 'larga' ? 'activo' : ''}
                  onClick={() => setNivelCaducidad('larga')}
                >
                  Larga
                </button>
              </div>
              <button type="button" className="btn-texto" onClick={() => setUsarFechaManual(true)}>
                Poner fecha exacta
              </button>
            </>
          ) : (
            <>
              <input
                type="date"
                value={fechaManual}
                onChange={(e) => setFechaManual(e.target.value)}
              />
              <button type="button" className="btn-texto" onClick={() => setUsarFechaManual(false)}>
                Usar caducidad rápida/media/larga
              </button>
            </>
          )}
        </div>
      )}

      <button type="submit" className="btn-primario" disabled={!producto || guardando}>
        {guardando ? 'Guardando…' : 'Agregar al inventario'}
      </button>
    </form>
  )
}

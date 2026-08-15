import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { diasRestantes, nivelSemaforo } from '../lib/expirationUtils'
import { formatearFechaHora, guardarCache, leerCache } from '../lib/offlineCache'
import { useOnlineStatus } from '../lib/useOnlineStatus'
import AgregarProductoForm from './AgregarProductoForm'
import InventarioCard from './InventarioCard'

const SELECT_INVENTARIO = '*, productos_catalogo(*, categorias(*)), ubicaciones(*)'

export default function InventarioSection() {
  const [categorias, setCategorias] = useState([])
  const [ubicaciones, setUbicaciones] = useState([])
  const [inventario, setInventario] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  // Si esto tiene fecha, lo que se ve viene del cache local, no de
  // Supabase (no hay conexion o fallo la carga).
  const [desdeCache, setDesdeCache] = useState(null)
  const enLinea = useOnlineStatus()

  const cargarInventario = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('inventario')
        .select(SELECT_INVENTARIO)
        .order('fecha_caducidad', { ascending: true, nullsFirst: false })

      if (error) throw error

      setInventario(data)
      setDesdeCache(null)
      guardarCache('inventario', data)
    } catch {
      const cache = leerCache('inventario')
      if (cache) {
        setInventario(cache.datos)
        setDesdeCache(cache.guardadoEn)
      }
    }
  }, [])

  useEffect(() => {
    async function cargarTodo() {
      setCargando(true)

      try {
        const [cats, ubis] = await Promise.all([
          supabase.from('categorias').select('*').order('nombre'),
          supabase.from('ubicaciones').select('*').order('nombre'),
        ])
        if (cats.error || ubis.error) throw cats.error ?? ubis.error

        setCategorias(cats.data ?? [])
        setUbicaciones(ubis.data ?? [])
        guardarCache('catalogo', { categorias: cats.data ?? [], ubicaciones: ubis.data ?? [] })
      } catch {
        const cache = leerCache('catalogo')
        if (cache) {
          setCategorias(cache.datos.categorias)
          setUbicaciones(cache.datos.ubicaciones)
        }
      }

      await cargarInventario()
      setCargando(false)
    }
    cargarTodo()
  }, [cargarInventario])

  // Tiempo real: si alguien mas en la familia agrega o cambia algo,
  // se refleja aqui sin recargar la pagina.
  useEffect(() => {
    const canal = supabase
      .channel('inventario-cambios')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'inventario' }, () => {
        cargarInventario()
      })
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [cargarInventario])

  async function cambiarCantidad(item, delta) {
    const nuevaCantidad = Math.round((item.cantidad + delta) * 100) / 100

    if (nuevaCantidad <= 0) {
      await moverAFaltantes(item)
      return
    }

    await supabase.from('inventario').update({ cantidad: nuevaCantidad }).eq('id', item.id)
    cargarInventario()
  }

  async function moverAFaltantes(item) {
    await supabase.from('inventario').delete().eq('id', item.id)
    await supabase.from('lista_faltantes').insert({
      producto_id: item.producto_id,
      cantidad_deseada: 1,
      // Recordamos donde vivia el producto para precargar la ubicacion
      // cuando se marque como comprado en la Lista de Faltantes.
      ubicacion_id: item.ubicacion_id,
      marcado: false,
    })
    cargarInventario()
  }

  async function eliminar(item) {
    await supabase.from('inventario').delete().eq('id', item.id)
    cargarInventario()
  }

  if (cargando) {
    return <p className="estado-vacio">Cargando despensa…</p>
  }

  const soloLectura = !enLinea || Boolean(desdeCache)

  const urgentes = inventario.filter((i) => {
    const nivel = nivelSemaforo(diasRestantes(i.fecha_caducidad))
    return nivel === 'urgente' || nivel === 'vencido'
  }).length

  return (
    <section className="inventario-section">
      <header className="inventario-header">
        <div>
          <h2>Mi Inventario</h2>
          {desdeCache ? (
            <p className="aviso-lista">Sin conexión — datos del {formatearFechaHora(desdeCache)}</p>
          ) : (
            urgentes > 0 && (
              <p className="aviso-urgente">
                {urgentes} producto{urgentes > 1 ? 's' : ''} por caducar pronto
              </p>
            )
          )}
        </div>
        <button
          type="button"
          className="btn-primario"
          onClick={() => setMostrarForm((v) => !v)}
          disabled={soloLectura}
        >
          {mostrarForm ? 'Cancelar' : '+ Agregar producto'}
        </button>
      </header>

      {mostrarForm && !soloLectura && (
        <AgregarProductoForm
          categorias={categorias}
          ubicaciones={ubicaciones}
          onAgregado={() => {
            cargarInventario()
            setMostrarForm(false)
          }}
          onCerrar={() => setMostrarForm(false)}
        />
      )}

      <div className="ubicaciones-grid">
        {ubicaciones.map((ubicacion) => {
          const items = inventario.filter((i) => i.ubicacion_id === ubicacion.id)
          const claseUbicacion = ubicacion.nombre.toLowerCase() === 'refri' ? 'refri' : 'alacena'

          return (
            <div className="ubicacion-columna" key={ubicacion.id}>
              <h3 className={`ubicacion-titulo ubicacion-${claseUbicacion}`}>
                {ubicacion.nombre}
                <span className="ubicacion-contador">{items.length}</span>
              </h3>

              {items.length === 0 ? (
                <p className="estado-vacio">Nada por aquí todavía.</p>
              ) : (
                <div className="producto-lista">
                  {items.map((item) => (
                    <InventarioCard
                      key={item.id}
                      item={item}
                      onCambiarCantidad={cambiarCantidad}
                      onEliminar={eliminar}
                      soloLectura={soloLectura}
                    />
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}

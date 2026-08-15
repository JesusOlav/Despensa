import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { diasRestantes, nivelSemaforo, textoSemaforo } from '../lib/expirationUtils'
import { formatearFechaHora, guardarCache, leerCache } from '../lib/offlineCache'
import { useOnlineStatus } from '../lib/useOnlineStatus'

const SELECT_INVENTARIO = '*, productos_catalogo(*, categorias(*)), ubicaciones(*)'
const PASO_FRACCION = 0.25

// Orden de prioridad para consumir: lo vencido primero, luego lo mas
// urgente, y hasta el final lo que todavia tiene tiempo.
const GRUPOS = [
  { nivel: 'vencido', etiqueta: 'Vencido', clase: 'vencido' },
  { nivel: 'urgente', etiqueta: 'Caduca pronto (3 días o menos)', clase: 'urgente' },
  { nivel: 'proximo', etiqueta: 'Próximo a caducar (4-7 días)', clase: 'proximo' },
  { nivel: 'ok', etiqueta: 'Con tiempo', clase: 'ok' },
  { nivel: 'sin-fecha', etiqueta: 'Sin fecha registrada', clase: 'sin-fecha' },
]

export default function AlertasCaducidadSection() {
  const [inventario, setInventario] = useState([])
  const [cargando, setCargando] = useState(true)
  // Comparte la misma clave de cache que Mi Inventario: cualquiera de
  // las dos secciones que haya cargado en linea primero la deja lista
  // para la otra si se abre sin conexion.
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
    async function cargar() {
      setCargando(true)
      await cargarInventario()
      setCargando(false)
    }
    cargar()
  }, [cargarInventario])

  // Tiempo real: si alguien mas cambia el inventario, el panel se
  // actualiza solo.
  useEffect(() => {
    const canal = supabase
      .channel('alertas-cambios')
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
    return <p className="estado-vacio">Revisando caducidades…</p>
  }

  const soloLectura = !enLinea || Boolean(desdeCache)

  const conNivel = inventario.map((item) => {
    const dias = diasRestantes(item.fecha_caducidad)
    return { item, dias, nivel: nivelSemaforo(dias) }
  })

  const prioritarios = conNivel.filter((x) => x.nivel === 'urgente' || x.nivel === 'vencido').length

  return (
    <section className="alertas-section">
      <header className="inventario-header">
        <div>
          <h2>Alertas de Caducidad</h2>
          <p className="aviso-lista">
            {desdeCache
              ? `Sin conexión — datos del ${formatearFechaHora(desdeCache)}`
              : inventario.length === 0
                ? 'Tu despensa está vacía.'
                : prioritarios > 0
                  ? `${prioritarios} producto${prioritarios > 1 ? 's' : ''} necesitan tu atención`
                  : 'Nada urgente por ahora.'}
          </p>
        </div>
      </header>

      {inventario.length === 0 ? (
        <p className="estado-vacio">
          Agrega productos en Mi Inventario para empezar a rastrear caducidades.
        </p>
      ) : (
        GRUPOS.map((grupo) => {
          const items = conNivel.filter((x) => x.nivel === grupo.nivel)
          if (items.length === 0) return null

          return (
            <div className="alertas-grupo" key={grupo.nivel}>
              <h3 className={`alertas-grupo-titulo alertas-${grupo.clase}`}>
                {grupo.etiqueta}
                <span className="ubicacion-contador">{items.length}</span>
              </h3>
              <div className="producto-lista">
                {items.map(({ item, dias, nivel }) => (
                  <AlertaCard
                    key={item.id}
                    item={item}
                    dias={dias}
                    nivel={nivel}
                    onCambiarCantidad={cambiarCantidad}
                    onEliminar={eliminar}
                    soloLectura={soloLectura}
                  />
                ))}
              </div>
            </div>
          )
        })
      )}
    </section>
  )
}

function AlertaCard({ item, dias, nivel, onCambiarCantidad, onEliminar, soloLectura }) {
  const esFraccion = item.productos_catalogo?.tipo_cantidad === 'fraccion'
  const paso = esFraccion ? PASO_FRACCION : 1
  const ubicacionNombre = item.ubicaciones?.nombre

  return (
    <article className={`producto-card semaforo-${nivel}`}>
      <div className="producto-card-top">
        <h4>{item.productos_catalogo?.nombre}</h4>
        <span className="producto-categoria">{item.productos_catalogo?.categorias?.nombre}</span>
      </div>

      <div className="producto-card-caducidad">
        <span className={`punto-semaforo punto-${nivel}`} />
        {textoSemaforo(dias)}
        {ubicacionNombre && <span className="alerta-ubicacion"> · {ubicacionNombre}</span>}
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

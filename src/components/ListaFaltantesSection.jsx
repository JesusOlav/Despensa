import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { calcularFechaCaducidad } from '../lib/expirationUtils'
import AgregarAntojoForm from './AgregarAntojoForm'

const SELECT_FALTANTES = '*, productos_catalogo(*, categorias(*))'
const PASO_FRACCION = 0.25

export default function ListaFaltantesSection() {
  const [categorias, setCategorias] = useState([])
  const [ubicaciones, setUbicaciones] = useState([])
  const [faltantes, setFaltantes] = useState([])
  const [cargando, setCargando] = useState(true)
  const [mostrarForm, setMostrarForm] = useState(false)
  const [comprando, setComprando] = useState(false)

  const cargarFaltantes = useCallback(async () => {
    const { data, error } = await supabase
      .from('lista_faltantes')
      .select(SELECT_FALTANTES)
      .order('fecha_agregado', { ascending: true })

    if (!error) setFaltantes(data)
  }, [])

  useEffect(() => {
    async function cargarTodo() {
      setCargando(true)
      const [cats, ubis] = await Promise.all([
        supabase.from('categorias').select('*').order('nombre'),
        supabase.from('ubicaciones').select('*').order('nombre'),
      ])
      setCategorias(cats.data ?? [])
      setUbicaciones(ubis.data ?? [])
      await cargarFaltantes()
      setCargando(false)
    }
    cargarTodo()
  }, [cargarFaltantes])

  // Tiempo real: si alguien mas agrega o marca algo en la lista, se
  // refleja aqui sin recargar la pagina.
  useEffect(() => {
    const canal = supabase
      .channel('faltantes-cambios')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'lista_faltantes' }, () => {
        cargarFaltantes()
      })
      .subscribe()

    return () => supabase.removeChannel(canal)
  }, [cargarFaltantes])

  async function alternarMarcado(item) {
    await supabase.from('lista_faltantes').update({ marcado: !item.marcado }).eq('id', item.id)
    cargarFaltantes()
  }

  async function cambiarCantidad(item, delta) {
    const paso = item.productos_catalogo?.tipo_cantidad === 'fraccion' ? PASO_FRACCION : 1
    const nueva = Math.max(paso, Math.round((item.cantidad_deseada + delta) * 100) / 100)
    await supabase.from('lista_faltantes').update({ cantidad_deseada: nueva }).eq('id', item.id)
    cargarFaltantes()
  }

  async function cambiarUbicacion(item, ubicacionId) {
    await supabase.from('lista_faltantes').update({ ubicacion_id: ubicacionId }).eq('id', item.id)
    cargarFaltantes()
  }

  async function quitar(item) {
    await supabase.from('lista_faltantes').delete().eq('id', item.id)
    cargarFaltantes()
  }

  // Transfiere todo lo marcado al inventario. Si ya existe un lote del
  // mismo producto, en la misma ubicacion y con la misma fecha de
  // caducidad calculada, suma la cantidad en vez de crear un lote nuevo.
  async function terminarCompra() {
    const marcados = faltantes.filter((f) => f.marcado)
    if (marcados.length === 0) return

    setComprando(true)

    for (const item of marcados) {
      const producto = item.productos_catalogo
      if (!producto || !item.ubicacion_id) continue

      const fechaCaducidad = calcularFechaCaducidad(producto.categorias, 'media')
      const cantidad = item.cantidad_deseada || 1

      let query = supabase
        .from('inventario')
        .select('id, cantidad')
        .eq('producto_id', item.producto_id)
        .eq('ubicacion_id', item.ubicacion_id)

      query = fechaCaducidad
        ? query.eq('fecha_caducidad', fechaCaducidad)
        : query.is('fecha_caducidad', null)

      const { data: existente } = await query.maybeSingle()

      if (existente) {
        await supabase
          .from('inventario')
          .update({ cantidad: Math.round((existente.cantidad + cantidad) * 100) / 100 })
          .eq('id', existente.id)
      } else {
        await supabase.from('inventario').insert({
          producto_id: item.producto_id,
          ubicacion_id: item.ubicacion_id,
          cantidad,
          fecha_caducidad: fechaCaducidad,
        })
      }

      await supabase.from('lista_faltantes').delete().eq('id', item.id)
    }

    setComprando(false)
    cargarFaltantes()
  }

  if (cargando) {
    return <p className="estado-vacio">Cargando lista…</p>
  }

  const marcadosCount = faltantes.filter((f) => f.marcado).length

  return (
    <section className="faltantes-section">
      <header className="inventario-header">
        <div>
          <h2>Lista de Faltantes</h2>
          {faltantes.length > 0 && (
            <p className="aviso-lista">
              {faltantes.length} en tu lista
              {marcadosCount > 0 ? ` · ${marcadosCount} listo${marcadosCount > 1 ? 's' : ''} para comprar` : ''}
            </p>
          )}
        </div>
        <button type="button" className="btn-primario" onClick={() => setMostrarForm((v) => !v)}>
          {mostrarForm ? 'Cancelar' : '+ Agregar antojo'}
        </button>
      </header>

      {mostrarForm && (
        <AgregarAntojoForm
          categorias={categorias}
          ubicaciones={ubicaciones}
          onAgregado={() => {
            cargarFaltantes()
            setMostrarForm(false)
          }}
          onCerrar={() => setMostrarForm(false)}
        />
      )}

      {faltantes.length === 0 ? (
        <p className="estado-vacio">No falta nada por ahora.</p>
      ) : (
        <div className="faltantes-lista">
          {faltantes.map((item) => (
            <FaltanteRow
              key={item.id}
              item={item}
              ubicaciones={ubicaciones}
              onAlternarMarcado={alternarMarcado}
              onCambiarCantidad={cambiarCantidad}
              onCambiarUbicacion={cambiarUbicacion}
              onQuitar={quitar}
            />
          ))}
        </div>
      )}

      <button
        type="button"
        className="btn-primario btn-terminar-compra"
        disabled={marcadosCount === 0 || comprando}
        onClick={terminarCompra}
      >
        {comprando ? 'Guardando…' : `Terminar Compra${marcadosCount > 0 ? ` (${marcadosCount})` : ''}`}
      </button>
    </section>
  )
}

function FaltanteRow({ item, ubicaciones, onAlternarMarcado, onCambiarCantidad, onCambiarUbicacion, onQuitar }) {
  const nombre = item.productos_catalogo?.nombre ?? item.nombre_libre ?? 'Producto'
  const categoria = item.productos_catalogo?.categorias?.nombre
  const esFraccion = item.productos_catalogo?.tipo_cantidad === 'fraccion'

  return (
    <article className={`faltante-item${item.marcado ? ' marcado' : ''}`}>
      <label className="faltante-check">
        <input type="checkbox" checked={item.marcado} onChange={() => onAlternarMarcado(item)} />
        <span className="faltante-nombre">{nombre}</span>
        {categoria && <span className="producto-categoria">{categoria}</span>}
      </label>

      <div className="faltante-controles">
        <div className="stepper stepper-compacto">
          <button type="button" onClick={() => onCambiarCantidad(item, esFraccion ? -0.25 : -1)}>
            −
          </button>
          <span>{item.cantidad_deseada}</span>
          <button type="button" onClick={() => onCambiarCantidad(item, esFraccion ? 0.25 : 1)}>
            +
          </button>
        </div>

        {item.productos_catalogo && (
          <div className="segmented segmented-compacto">
            {ubicaciones.map((u) => (
              <button
                type="button"
                key={u.id}
                className={item.ubicacion_id === u.id ? 'activo' : ''}
                onClick={() => onCambiarUbicacion(item, u.id)}
              >
                {u.nombre}
              </button>
            ))}
          </div>
        )}

        <button type="button" className="btn-texto btn-eliminar" onClick={() => onQuitar(item)}>
          Quitar
        </button>
      </div>
    </article>
  )
}

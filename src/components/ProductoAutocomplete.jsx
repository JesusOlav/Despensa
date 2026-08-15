import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'

// Deja escoger un producto ya existente en el catalogo, o crear uno
// nuevo al vuelo (nombre + categoria + tipo de cantidad) si no aparece.
export default function ProductoAutocomplete({ categorias, seleccionado, onSeleccionar }) {
  const [texto, setTexto] = useState(seleccionado?.nombre ?? '')
  const [opciones, setOpciones] = useState([])
  const [abierto, setAbierto] = useState(false)
  const [creando, setCreando] = useState(false)
  const [nuevaCategoria, setNuevaCategoria] = useState(categorias[0]?.id ?? '')
  const [nuevoTipo, setNuevoTipo] = useState('empaque')
  const contenedorRef = useRef(null)

  useEffect(() => {
    if (seleccionado) setTexto(seleccionado.nombre)
  }, [seleccionado])

  useEffect(() => {
    function alClickearFuera(e) {
      if (contenedorRef.current && !contenedorRef.current.contains(e.target)) {
        setAbierto(false)
      }
    }
    document.addEventListener('mousedown', alClickearFuera)
    return () => document.removeEventListener('mousedown', alClickearFuera)
  }, [])

  useEffect(() => {
    if (!texto || texto === seleccionado?.nombre) {
      setOpciones([])
      return
    }

    const timeout = setTimeout(async () => {
      const { data, error } = await supabase
        .from('productos_catalogo')
        .select('*, categorias(*)')
        .ilike('nombre', `%${texto}%`)
        .limit(6)

      if (!error) setOpciones(data)
    }, 200)

    return () => clearTimeout(timeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [texto])

  function elegir(producto) {
    onSeleccionar(producto)
    setTexto(producto.nombre)
    setAbierto(false)
    setCreando(false)
  }

  async function crearProducto() {
    if (!texto.trim() || !nuevaCategoria) return

    const { data, error } = await supabase
      .from('productos_catalogo')
      .insert({ nombre: texto.trim(), categoria_id: nuevaCategoria, tipo_cantidad: nuevoTipo })
      .select('*, categorias(*)')
      .single()

    if (!error) elegir(data)
  }

  return (
    <div className="autocomplete" ref={contenedorRef}>
      <label className="campo-label" htmlFor="producto-buscar">
        Producto
      </label>
      <input
        id="producto-buscar"
        type="text"
        autoComplete="off"
        placeholder="Ej. Leche entera"
        value={texto}
        onChange={(e) => {
          setTexto(e.target.value)
          onSeleccionar(null)
          setAbierto(true)
          setCreando(false)
        }}
        onFocus={() => setAbierto(true)}
      />

      {abierto && texto && !seleccionado && (
        <div className="autocomplete-panel">
          {opciones.map((p) => (
            <button
              type="button"
              key={p.id}
              className="autocomplete-opcion"
              onClick={() => elegir(p)}
            >
              <span>{p.nombre}</span>
              <span className="autocomplete-categoria">{p.categorias?.nombre}</span>
            </button>
          ))}

          {!creando && (
            <button
              type="button"
              className="autocomplete-opcion autocomplete-crear"
              onClick={() => setCreando(true)}
            >
              + Agregar "{texto}" al catálogo
            </button>
          )}

          {creando && (
            <div className="autocomplete-crear-form">
              <select value={nuevaCategoria} onChange={(e) => setNuevaCategoria(e.target.value)}>
                {categorias.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nombre}
                  </option>
                ))}
              </select>
              <div className="segmented">
                <button
                  type="button"
                  className={nuevoTipo === 'empaque' ? 'activo' : ''}
                  onClick={() => setNuevoTipo('empaque')}
                >
                  Empaque entero
                </button>
                <button
                  type="button"
                  className={nuevoTipo === 'fraccion' ? 'activo' : ''}
                  onClick={() => setNuevoTipo('fraccion')}
                >
                  Fracción
                </button>
              </div>
              <button type="button" className="btn-primario" onClick={crearProducto}>
                Guardar en catálogo
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

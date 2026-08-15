import { useState } from 'react'

export default function QueCocinamosSection() {
  const [recetas, setRecetas] = useState(null)
  const [cargando, setCargando] = useState(false)
  const [error, setError] = useState(null)
  const [mensaje, setMensaje] = useState(null)

  async function generarRecetas() {
    setCargando(true)
    setError(null)
    setMensaje(null)

    try {
      const res = await fetch('/api/que-cocinamos', { method: 'POST' })
      const data = await res.json()

      if (!res.ok) {
        setError(data.error || 'No se pudieron generar las recetas.')
        setRecetas(null)
        return
      }

      setMensaje(data.mensaje ?? null)
      setRecetas(data.recetas ?? [])
    } catch {
      setError('No se pudo conectar con el servicio de recetas.')
      setRecetas(null)
    } finally {
      setCargando(false)
    }
  }

  return (
    <section className="cocinamos-section">
      <header className="inventario-header">
        <div>
          <h2>¿Qué cocinamos?</h2>
          <p className="aviso-lista">Recetas con lo que ya tienes, priorizando lo por caducar.</p>
        </div>
        <button type="button" className="btn-primario" onClick={generarRecetas} disabled={cargando}>
          {cargando ? 'Pensando…' : recetas ? 'Generar otras' : 'Generar recetas'}
        </button>
      </header>

      {error && <p className="cocinamos-error">{error}</p>}
      {mensaje && <p className="estado-vacio">{mensaje}</p>}

      {!recetas && !cargando && !error && !mensaje && (
        <p className="estado-vacio">
          Presiona "Generar recetas" y Gemini sugerirá 2-3 opciones usando solo lo que hay en tu
          despensa.
        </p>
      )}

      {recetas && recetas.length > 0 && (
        <div className="recetas-lista">
          {recetas.map((receta, i) => (
            <RecetaCard key={i} receta={receta} />
          ))}
        </div>
      )}
    </section>
  )
}

function RecetaCard({ receta }) {
  return (
    <article className="receta-card">
      <h3>{receta.nombre}</h3>

      <div className="receta-bloque">
        <span className="campo-label">Ingredientes</span>
        <ul>
          {receta.ingredientes?.map((ing, i) => (
            <li key={i}>
              {ing.nombre} — {ing.cantidad}
            </li>
          ))}
        </ul>
      </div>

      <div className="receta-bloque">
        <span className="campo-label">Pasos</span>
        <ol>
          {receta.pasos?.map((paso, i) => (
            <li key={i}>{paso}</li>
          ))}
        </ol>
      </div>
    </article>
  )
}

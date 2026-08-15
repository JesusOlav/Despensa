import { useState } from 'react'
import './App.css'
import AlertasCaducidadSection from './components/AlertasCaducidadSection'
import InventarioSection from './components/InventarioSection'
import ListaFaltantesSection from './components/ListaFaltantesSection'
import QueCocinamosSection from './components/QueCocinamosSection'
import { useOnlineStatus } from './lib/useOnlineStatus'

// Navegacion simple entre las 4 secciones de la app.
const SECCIONES = [
  { id: 'alertas', etiqueta: 'Alertas de Caducidad' },
  { id: 'inventario', etiqueta: 'Mi Inventario' },
  { id: 'faltantes', etiqueta: 'Lista de Faltantes' },
  { id: 'cocinamos', etiqueta: '¿Qué cocinamos?' },
]

function App() {
  // Alertas de Caducidad es la pantalla de entrada: es el sustituto de
  // las notificaciones push (fase futura) para no dejar pasar lo que
  // esta por vencer.
  const [seccion, setSeccion] = useState('alertas')
  const enLinea = useOnlineStatus()

  return (
    <div className="app-shell">
      <div className="app-marca">
        <h1>Despensa Familiar</h1>
        <span>lo que hay en casa, al día</span>
      </div>

      {!enLinea && (
        <p className="banner-offline">
          Sin conexión: viendo Mi Inventario y Alertas con la última copia guardada. Lista de
          Faltantes y ¿Qué cocinamos? necesitan conexión.
        </p>
      )}

      <nav className="segmented app-nav">
        {SECCIONES.map((s) => (
          <button
            type="button"
            key={s.id}
            className={seccion === s.id ? 'activo' : ''}
            onClick={() => setSeccion(s.id)}
          >
            {s.etiqueta}
          </button>
        ))}
      </nav>

      {seccion === 'alertas' && <AlertasCaducidadSection />}
      {seccion === 'inventario' && <InventarioSection />}
      {seccion === 'faltantes' && <ListaFaltantesSection />}
      {seccion === 'cocinamos' && <QueCocinamosSection />}
    </div>
  )
}

export default App

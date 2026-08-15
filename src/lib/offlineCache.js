// Cache simple en localStorage para el modo offline de solo lectura:
// guarda la ultima copia de los datos leidos de Supabase para poder
// mostrarla si se abre la app sin conexion.
const PREFIJO = 'despensa:'

export function guardarCache(clave, datos) {
  try {
    localStorage.setItem(
      PREFIJO + clave,
      JSON.stringify({ datos, guardadoEn: new Date().toISOString() })
    )
  } catch {
    // Storage lleno o bloqueado (modo privado, por ejemplo): no pasa nada,
    // simplemente no queda copia offline para esa clave.
  }
}

export function leerCache(clave) {
  try {
    const crudo = localStorage.getItem(PREFIJO + clave)
    return crudo ? JSON.parse(crudo) : null
  } catch {
    return null
  }
}

export function formatearFechaHora(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })
}

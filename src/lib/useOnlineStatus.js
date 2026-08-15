import { useEffect, useState } from 'react'

// Si hay conexion o no, actualizado en vivo. Se usa para el banner
// global y para poner en solo lectura las secciones que editan datos.
export function useOnlineStatus() {
  const [enLinea, setEnLinea] = useState(navigator.onLine)

  useEffect(() => {
    function marcarEnLinea() {
      setEnLinea(true)
    }
    function marcarSinConexion() {
      setEnLinea(false)
    }

    window.addEventListener('online', marcarEnLinea)
    window.addEventListener('offline', marcarSinConexion)

    return () => {
      window.removeEventListener('online', marcarEnLinea)
      window.removeEventListener('offline', marcarSinConexion)
    }
  }, [])

  return enLinea
}

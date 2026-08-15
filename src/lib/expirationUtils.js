// Calcula la fecha de caducidad sumando los dias por defecto de la
// categoria (rapida | media | larga) a partir de hoy.
// Devuelve una cadena 'YYYY-MM-DD' lista para guardar en Postgres.
export function calcularFechaCaducidad(categoria, nivel) {
  if (!categoria) return null
  const dias = categoria[`dias_caducidad_${nivel}`]
  if (dias == null) return null

  const fecha = new Date()
  fecha.setDate(fecha.getDate() + dias)
  return fecha.toISOString().split('T')[0]
}

// Dias restantes hasta la fecha de caducidad (negativo si ya vencio).
export function diasRestantes(fechaCaducidad) {
  if (!fechaCaducidad) return null

  const hoy = new Date()
  hoy.setHours(0, 0, 0, 0)

  const fecha = new Date(`${fechaCaducidad}T00:00:00`)
  const diffMs = fecha.getTime() - hoy.getTime()
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

// Traduce los dias restantes a un nivel de semaforo para colorear la UI.
export function nivelSemaforo(dias) {
  if (dias === null) return 'sin-fecha'
  if (dias < 0) return 'vencido'
  if (dias <= 3) return 'urgente'
  if (dias <= 7) return 'proximo'
  return 'ok'
}

export function textoSemaforo(dias) {
  if (dias === null) return 'Sin fecha'
  if (dias < 0) return `Vencido hace ${Math.abs(dias)} d${Math.abs(dias) === 1 ? 'ia' : 'ias'}`
  if (dias === 0) return 'Caduca hoy'
  if (dias === 1) return 'Caduca mañana'
  return `Caduca en ${dias} dias`
}

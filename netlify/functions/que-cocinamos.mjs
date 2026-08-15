import { createClient } from '@supabase/supabase-js'
import { diasRestantes, nivelSemaforo } from '../../src/lib/expirationUtils.js'

// Endpoint: /api/que-cocinamos
// Lee el inventario actual con la service_role key (nunca expuesta al
// frontend), arma un prompt priorizando lo por caducar, y le pide a
// Gemini 2-3 recetas usando EXCLUSIVAMENTE esos ingredientes.
export const config = { path: '/api/que-cocinamos' }

// Configurable por variable de entorno para no tener que tocar codigo
// si Google renombra o retira un modelo del tier gratuito.
const MODELO_GEMINI = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite'

const ORDEN_URGENCIA = { vencido: 0, urgente: 1, proximo: 2, ok: 3, 'sin-fecha': 4 }

const ESQUEMA_RECETAS = {
  type: 'OBJECT',
  properties: {
    recetas: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          nombre: { type: 'STRING' },
          ingredientes: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                nombre: { type: 'STRING' },
                cantidad: { type: 'STRING' },
              },
              required: ['nombre', 'cantidad'],
            },
          },
          pasos: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['nombre', 'ingredientes', 'pasos'],
      },
    },
  },
  required: ['recetas'],
}

export default async (req) => {
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Metodo no soportado, usa POST.' }, 405)
  }

  const supabaseUrl = process.env.SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  const geminiApiKey = process.env.GEMINI_API_KEY

  if (!supabaseUrl || !supabaseServiceKey || !geminiApiKey) {
    return jsonResponse(
      {
        error:
          'Faltan variables de entorno en Netlify: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y/o GEMINI_API_KEY.',
      },
      500
    )
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const { data: inventario, error: errorInventario } = await supabase
    .from('inventario')
    .select(
      'cantidad, fecha_caducidad, productos_catalogo(nombre, tipo_cantidad, categorias(nombre)), ubicaciones(nombre)'
    )

  if (errorInventario) {
    return jsonResponse({ error: 'No se pudo leer el inventario desde Supabase.' }, 500)
  }

  const ingredientes = (inventario ?? [])
    .filter((item) => item.productos_catalogo?.nombre)
    .map((item) => {
      const dias = diasRestantes(item.fecha_caducidad)
      return {
        nombre: item.productos_catalogo.nombre,
        categoria: item.productos_catalogo.categorias?.nombre ?? 'sin categoria',
        cantidad: item.cantidad,
        ubicacion: item.ubicaciones?.nombre ?? '',
        nivel: nivelSemaforo(dias),
      }
    })
    .sort((a, b) => ORDEN_URGENCIA[a.nivel] - ORDEN_URGENCIA[b.nivel])

  if (ingredientes.length === 0) {
    return jsonResponse({ recetas: [], mensaje: 'Tu despensa esta vacia, agrega productos primero.' })
  }

  const listaTexto = ingredientes
    .map((i) => {
      const urgencia =
        i.nivel === 'vencido'
          ? ' (VENCIDO, priorizar usarlo hoy o descartarlo)'
          : i.nivel === 'urgente'
            ? ' (caduca en 3 dias o menos, priorizar)'
            : i.nivel === 'proximo'
              ? ' (caduca en menos de una semana)'
              : ''
      return `- ${i.nombre} (${i.categoria}): ${i.cantidad} — ${i.ubicacion}${urgencia}`
    })
    .join('\n')

  const prompt = `Eres un chef familiar mexicano y practico. Este es el inventario ACTUAL de la despensa de una familia:

${listaTexto}

Genera entre 2 y 3 recetas usando EXCLUSIVAMENTE ingredientes de esta lista. Puedes asumir que siempre hay sal, pimienta, aceite y agua aunque no esten en la lista, pero NINGUN otro ingrediente que no aparezca arriba. Prioriza recetas que usen los ingredientes marcados como por caducar o vencidos, para evitar desperdicio. Si no hay suficientes ingredientes para completar 2 recetas razonables, sugiere menos recetas en vez de inventar ingredientes que no esten en la lista. Para cada receta incluye: nombre, lista de ingredientes con la cantidad aproximada a usar, y pasos claros y numerados.`

  let geminiRes
  try {
    geminiRes = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODELO_GEMINI}:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            responseSchema: ESQUEMA_RECETAS,
          },
        }),
      }
    )
  } catch {
    return jsonResponse({ error: 'No se pudo conectar con Gemini.' }, 502)
  }

  if (!geminiRes.ok) {
    return jsonResponse({ error: `Gemini respondio con error (${geminiRes.status}).` }, 502)
  }

  const geminiData = await geminiRes.json()
  const texto = geminiData?.candidates?.[0]?.content?.parts?.[0]?.text

  if (!texto) {
    return jsonResponse({ error: 'Gemini no devolvio contenido.' }, 502)
  }

  let resultado
  try {
    resultado = JSON.parse(texto)
  } catch {
    return jsonResponse({ error: 'No se pudo interpretar la respuesta de Gemini.' }, 502)
  }

  return jsonResponse(resultado)
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

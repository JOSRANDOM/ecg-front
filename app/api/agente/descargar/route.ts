import { errorEquipo, fetchDeviceService } from '@/lib/deviceService'

export async function GET() {
  const resultado = await fetchDeviceService('/agent/download')
  if ('error' in resultado) return resultado.error

  const { respuesta } = resultado
  // El 401 del backend es un error de configuración, no de la sesión del usuario.
  if (!respuesta.ok || !respuesta.body) {
    return errorEquipo(`El servidor del equipo no entregó el agente (${respuesta.status})`, 502)
  }

  const headers = new Headers({
    'Content-Type': 'application/octet-stream',
    'Content-Disposition': 'attachment; filename="agente_contec.exe"',
    'Cache-Control': 'no-store',
  })
  const largo = respuesta.headers.get('content-length')
  if (largo) headers.set('Content-Length', largo)

  return new Response(respuesta.body, { headers })
}

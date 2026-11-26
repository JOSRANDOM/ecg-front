import { errorEquipo, fetchDeviceService } from '@/lib/deviceService'

export async function GET() {
  const resultado = await fetchDeviceService('/agent/report')
  if ('error' in resultado) return resultado.error

  const { respuesta } = resultado
  if (respuesta.status === 404) {
    return errorEquipo('Todavía no hay informe. Vuelve a abrir el agente.', 404)
  }
  if (!respuesta.ok) {
    return errorEquipo(`El servidor del equipo no entregó el informe (${respuesta.status})`, 502)
  }

  return new Response(await respuesta.text(), {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Content-Disposition':
        respuesta.headers.get('content-disposition') ??
        'attachment; filename="diagnostico_contec.txt"',
      'Cache-Control': 'no-store',
    },
  })
}

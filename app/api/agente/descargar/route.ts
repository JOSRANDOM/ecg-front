import { NextResponse } from 'next/server'
import { obtenerSesion } from '@/lib/session'

// /agent/download del backend exige AGENT_SECRET: se pide desde aquí para que
// la clave nunca llegue al navegador.
const DEVICE_API_URL =
  process.env.DEVICE_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

function error(mensaje: string, status: number) {
  return NextResponse.json({ error: mensaje }, { status })
}

export async function GET() {
  const sesion = await obtenerSesion()
  if (!sesion) return error('No autenticado', 401)
  if (!sesion.permisos.includes('equipos:administrar')) {
    return error('Tu usuario no tiene permiso para descargar el agente', 403)
  }

  const secreto = process.env.AGENT_SECRET
  if (!secreto) return error('Falta configurar AGENT_SECRET en el servidor de la web', 503)

  const base = DEVICE_API_URL.replace(/\/+$/, '')
  const respuesta = await fetch(`${base}/agent/download`, {
    headers: { 'X-Agent-Secret': secreto },
    cache: 'no-store',
  }).catch(() => null)

  if (!respuesta) return error('No se pudo conectar con el servidor del equipo', 502)
  // El 401 del backend es un error de configuración, no de la sesión del usuario.
  if (!respuesta.ok || !respuesta.body) {
    return error(`El servidor del equipo no entregó el agente (${respuesta.status})`, 502)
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

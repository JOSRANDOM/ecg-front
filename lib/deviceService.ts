import { NextResponse } from 'next/server'
import { obtenerSesion } from './session'

// Las rutas protegidas del backend del equipo exigen AGENT_SECRET: se piden
// desde el servidor de la web para que la clave nunca llegue al navegador.
const DEVICE_API_URL =
  process.env.DEVICE_API_URL ?? process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

export function errorEquipo(mensaje: string, status: number) {
  return NextResponse.json({ error: mensaje }, { status })
}

/** Comprueba sesión y permiso, y pide `path` al backend del equipo. Devuelve la
 * respuesta del backend, o la respuesta de error lista para el navegador. */
export async function fetchDeviceService(
  path: string
): Promise<{ respuesta: Response } | { error: NextResponse }> {
  const sesion = await obtenerSesion()
  if (!sesion) return { error: errorEquipo('No autenticado', 401) }
  if (!sesion.permisos.includes('equipos:administrar')) {
    return { error: errorEquipo('Tu usuario no tiene permiso para administrar equipos', 403) }
  }

  const secreto = process.env.AGENT_SECRET
  if (!secreto) {
    return { error: errorEquipo('Falta configurar AGENT_SECRET en el servidor de la web', 503) }
  }

  const base = DEVICE_API_URL.replace(/\/+$/, '')
  const respuesta = await fetch(`${base}${path}`, {
    headers: { 'X-Agent-Secret': secreto },
    cache: 'no-store',
  }).catch(() => null)

  if (!respuesta) {
    return { error: errorEquipo('No se pudo conectar con el servidor del equipo', 502) }
  }
  return { respuesta }
}

"use client";

import { useEffect, useState } from "react";
import { FileText, Download } from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

/** Aparece cuando el agente envió un informe. Consulta aparte de la tarjeta
 * porque el informe llega unos segundos después de detectar el equipo, y debe
 * seguir visible al recargar la página. */
export default function InformeDiagnostico() {
  const [reportAt, setReportAt] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let activo = true;
    async function consultar() {
      try {
        const res  = await fetch(`${API_URL}/agent/device-status`, { cache: "no-store" });
        const data = await res.json();
        if (activo && res.ok) setReportAt(data.report_at ?? null);
      } catch { /* ignorar errores de red */ }
    }
    consultar();
    const id = setInterval(consultar, 5_000);
    return () => { activo = false; clearInterval(id); };
  }, []);

  async function descargar() {
    setError("");
    try {
      const res = await fetch("/api/agente/informe", { cache: "no-store" });
      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? `Error ${res.status}`);
      }
      const nombre = res.headers.get("content-disposition")?.match(/filename="([^"]+)"/)?.[1];
      const url  = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href     = url;
      link.download = nombre ?? "diagnostico_contec.txt";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo descargar el informe");
    }
  }

  if (!reportAt) return null;

  return (
    <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white px-6 py-4 shadow-sm dark:border-gray-800 dark:bg-gray-900">
      <div className="flex items-center gap-3">
        <FileText className="h-5 w-5 flex-shrink-0 text-blue-600 dark:text-blue-400" strokeWidth={1.75} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-gray-900 dark:text-gray-100">Informe de diagnóstico</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">
            Recibido: {new Date(reportAt).toLocaleString("es-PE")}
          </p>
        </div>
        <button
          onClick={descargar}
          className="flex flex-shrink-0 items-center gap-1.5 rounded-xl bg-blue-600 px-3 py-2 text-xs
                     font-medium text-white transition-colors hover:bg-blue-700"
        >
          <Download className="h-3.5 w-3.5" strokeWidth={2} />
          Descargar informe
        </button>
      </div>
      {error && <p className="mt-2 text-xs text-red-500 dark:text-red-400">{error}</p>}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { Cpu, RotateCcw, Usb, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";

// ── Tipos ────────────────────────────────────────────────────────────────────

type StepStatus = "pending" | "active" | "done" | "error";

interface Steps {
  download:   StepStatus;
  connection: StepStatus;
  detection:  StepStatus;
}

interface DeviceInfo {
  device_name: string | null;
  port:        string | null;
}

// ── Constantes ───────────────────────────────────────────────────────────────

const API_URL          = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const POLL_INTERVAL_MS = 3_000;
const POLL_TIMEOUT_MS  = 300_000;

const INITIAL_STEPS: Steps = {
  download:   "pending",
  connection: "pending",
  detection:  "pending",
};

const NOT_FOUND_HINT =
  "Dispositivo no encontrado. Enciéndelo, conéctalo por USB y vuelve a abrir el agente.";

// ── Sub-componentes ──────────────────────────────────────────────────────────

function StepIcon({ index, status, activeColor = "blue" }: {
  index:        number;
  status:       StepStatus;
  activeColor?: "blue" | "yellow";
}) {
  if (status === "done")
    return <CheckCircle2 className="h-6 w-6 flex-shrink-0 text-green-500" strokeWidth={1.75} />;

  if (status === "error")
    return <AlertCircle className="h-6 w-6 flex-shrink-0 text-red-400" strokeWidth={1.75} />;

  if (status === "active") {
    if (activeColor === "yellow")
      return (
        <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full
                         bg-yellow-400 text-[11px] font-bold text-white ring-4 ring-yellow-50 dark:ring-yellow-500/10">
          {index}
        </span>
      );
    return (
      <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full
                       bg-blue-600 text-[11px] font-bold text-white ring-4 ring-blue-50 dark:ring-blue-500/10">
        <Loader2 className="h-3.5 w-3.5 animate-spin" strokeWidth={2.5} />
      </span>
    );
  }

  return (
    <span className="flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full
                     border border-gray-200 bg-white text-[11px] font-semibold text-gray-300 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-600">
      {index}
    </span>
  );
}

function StepConnector({ topDone }: { topDone: boolean }) {
  return (
    <div className="ml-3 my-1 h-5 w-px transition-colors duration-500"
         style={{ backgroundColor: topDone ? "#22c55e" : "#e5e7eb" }} />
  );
}

function StepItem({
  index, label, hint, status, activeColor = "blue", action,
}: {
  index:        number;
  label:        string;
  hint?:        string;
  status:       StepStatus;
  activeColor?: "blue" | "yellow";
  action?:      { label: string; onClick: () => void };
}) {
  const labelColor =
    status === "done"                               ? "text-green-700 dark:text-green-400" :
    status === "active" && activeColor === "yellow" ? "text-yellow-600 dark:text-amber-400" :
    status === "active"                             ? "text-blue-700 dark:text-blue-400"  :
    status === "error"                              ? "text-red-500 dark:text-red-400"   :
                                                      "text-gray-400 dark:text-gray-500";

  return (
    <div className="flex items-start gap-3">
      <StepIcon index={index} status={status} activeColor={activeColor} />
      <div className="flex-1 min-w-0 pt-0.5">
        <div className="flex flex-wrap items-center gap-2">
          <p className={`text-sm font-medium transition-colors duration-300 ${labelColor}`}>
            {label}
          </p>
          {action && (
            <button
              onClick={action.onClick}
              className="text-xs text-blue-500 underline underline-offset-2 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              {action.label}
            </button>
          )}
        </div>
        {hint && (
          <p className="mt-0.5 text-xs leading-relaxed text-gray-400 dark:text-gray-500">{hint}</p>
        )}
      </div>
    </div>
  );
}

function DeviceList({ devices }: { devices: DeviceInfo[] }) {
  if (devices.length === 0) return null;

  return (
    <div className="mt-4 space-y-2">
      {devices.map((d, i) => (
        <div key={i} className="flex items-center gap-3 rounded-xl border border-green-100
                                bg-green-50 px-4 py-3 dark:border-green-500/20 dark:bg-green-500/10">
          <Usb className="h-4 w-4 flex-shrink-0 text-green-500" strokeWidth={1.75} />
          <div className="min-w-0">
            {d.device_name && (
              <p className="truncate text-xs font-medium text-gray-800 dark:text-gray-200">{d.device_name}</p>
            )}
            {d.port && (
              <p className="text-[11px] text-gray-400 dark:text-gray-500">
                Puerto: <span className="font-mono font-semibold text-gray-600 dark:text-gray-300">{d.port}</span>
              </p>
            )}
          </div>
          <span className="ml-auto flex-shrink-0 rounded-full bg-green-100 px-2 py-0.5
                           text-[10px] font-semibold text-green-700 dark:bg-green-500/10 dark:text-green-400">
            Conectado
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Componente principal ─────────────────────────────────────────────────────

export default function DeviceCard() {
  const [steps,   setSteps]   = useState<Steps>(INITIAL_STEPS);
  const [devices, setDevices] = useState<DeviceInfo[]>([]);
  const [started, setStarted] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const intervalRef       = useRef<ReturnType<typeof setInterval> | null>(null);
  const timeoutRef        = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef        = useRef(true);
  const connectionDoneRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      clearTimers();
    };
  }, []);

  function clearTimers() {
    if (intervalRef.current) clearInterval(intervalRef.current);
    if (timeoutRef.current)  clearTimeout(timeoutRef.current);
  }

  async function pollOnce() {
    try {
      const res  = await fetch(`${API_URL}/agent/device-status`);
      const data = await res.json();
      if (!mountedRef.current) return;

      if (res.ok) {
        if (data.not_found) {
          // El agente ya se cerró. Se sigue consultando por si lo vuelven a abrir.
          connectionDoneRef.current = true;
          setSteps(prev => ({ ...prev, connection: "done", detection: "error" }));
          return;
        }
        if (data.agent_connected === true) {
          connectionDoneRef.current = true;
          setSteps(prev =>
            prev.connection !== "done" || prev.detection === "error"
              ? { ...prev, connection: "done", detection: "active" }
              : prev
          );
        }
        if (data.detected) {
          clearTimers();
          setDevices([{ device_name: data.device_name, port: data.port }]);
          setSteps(prev => ({ ...prev, detection: "done" }));
        }
      }
    } catch { /* ignorar */ }
  }

  // La descarga pasa por la web, que añade la clave del lado del servidor.
  async function downloadAgent() {
    const res = await fetch("/api/agente/descargar", { cache: "no-store" });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error ?? `Error ${res.status}`);
    }
    const url  = URL.createObjectURL(await res.blob());
    const link = document.createElement("a");
    link.href     = url;
    link.download = "agente_contec.exe";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  async function startFlow() {
    connectionDoneRef.current = false;
    setDevices([]);
    setStarted(true);
    setDownloadError("");
    setSteps({ download: "active", connection: "pending", detection: "pending" });

    try {
      await downloadAgent();
    } catch (e) {
      if (!mountedRef.current) return;
      setDownloadError(e instanceof Error ? e.message : "No se pudo descargar el agente");
      setSteps({ download: "error", connection: "pending", detection: "pending" });
      return;
    }
    if (!mountedRef.current) return;
    setSteps({ download: "done", connection: "active", detection: "pending" });

    intervalRef.current = setInterval(pollOnce, POLL_INTERVAL_MS);
    timeoutRef.current  = setTimeout(() => {
      if (!mountedRef.current) return;
      clearTimers();
      setSteps(prev => {
        if (prev.detection  === "active") return { ...prev, detection:  "error" };
        if (prev.connection === "active") return { ...prev, connection: "error" };
        return prev;
      });
    }, POLL_TIMEOUT_MS);
  }

  function retryDetection() {
    clearTimers();
    setDevices([]);
    setSteps(prev => ({ ...prev, detection: "active" }));

    intervalRef.current = setInterval(pollOnce, POLL_INTERVAL_MS);
    timeoutRef.current  = setTimeout(() => {
      if (!mountedRef.current) return;
      clearTimers();
      setSteps(prev => {
        if (prev.detection === "active") return { ...prev, detection: "error" };
        return prev;
      });
    }, POLL_TIMEOUT_MS);
  }

  function reset() {
    clearTimers();
    connectionDoneRef.current = false;
    setStarted(false);
    setDevices([]);
    setSteps(INITIAL_STEPS);
  }

  const isComplete = steps.detection === "done";
  const hasError   =
    steps.download   === "error" ||
    steps.connection === "error" ||
    steps.detection  === "error";

  const stepHints: Record<keyof Steps, Partial<Record<StepStatus, string>>> = {
    download: {
      active: "Iniciando descarga del agente...",
      done:   "agente_contec.exe descargado correctamente",
      error:  downloadError,
    },
    connection: {
      active: "Ejecuta el archivo descargado y espera la conexión...",
      done:   "Agente conectado a la plataforma",
      error:  "No se pudo conectar. Revisa que el agente esté en ejecución.",
    },
    detection: {
      active: "Buscando dispositivos USB conectados...",
      done:   `${devices.length} dispositivo${devices.length !== 1 ? "s" : ""} encontrado${devices.length !== 1 ? "s" : ""}`,
      error:  NOT_FOUND_HINT,
    },
  };

  return (
    <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white shadow-sm dark:border-gray-800 dark:bg-gray-900">

      {/* Device header */}
      <div className="flex items-center gap-4 border-b border-gray-100 px-6 py-5 dark:border-gray-800">
        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center
                        rounded-xl bg-blue-50 dark:bg-blue-500/10">
          <Cpu className="h-5 w-5 text-blue-600 dark:text-blue-400" strokeWidth={1.75} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">Electrocardiógrafo</p>
          <p className="text-xs text-gray-400 dark:text-gray-500">CONTEC E3</p>
        </div>
        <span className="flex-shrink-0 rounded-full border border-gray-100 bg-gray-50
                         px-2.5 py-1 text-[11px] font-medium text-gray-500 dark:border-gray-800 dark:bg-gray-800 dark:text-gray-500">
          USB / COM
        </span>
      </div>

      {/* Stepper */}
      <div className="px-6 py-5">
        <StepItem
          index={1}
          label="Descargar agente"
          hint={stepHints.download[steps.download]}
          status={steps.download}
        />
        <StepConnector topDone={steps.download === "done"} />
        <StepItem
          index={2}
          label="Conexión agente ↔ plataforma"
          hint={stepHints.connection[steps.connection]}
          status={steps.connection}
        />
        <StepConnector topDone={steps.connection === "done"} />
        <StepItem
          index={3}
          label="Detección de dispositivos"
          hint={stepHints.detection[steps.detection]}
          status={steps.detection}
          activeColor="yellow"
          action={
            (steps.detection === "active" || steps.detection === "error")
              ? { label: "Volver a buscar", onClick: retryDetection }
              : undefined
          }
        />

        <DeviceList devices={devices} />
      </div>

      {/* Footer / acción */}
      <div className="border-t border-gray-100 px-6 py-4 dark:border-gray-800">
        {!started ? (
          <button
            onClick={startFlow}
            className="w-full rounded-xl bg-blue-600 py-2.5 text-sm font-medium text-white
                       transition-colors hover:bg-blue-700 active:bg-blue-800"
          >
            Iniciar sincronización
          </button>
        ) : (isComplete || hasError) ? (
          <button
            onClick={reset}
            className="flex w-full items-center justify-center gap-2 rounded-xl
                       bg-gray-50 py-2.5 text-sm font-medium text-gray-600
                       transition-colors hover:bg-gray-100 dark:bg-gray-800 dark:text-gray-300 dark:hover:bg-gray-700"
          >
            <RotateCcw className="h-3.5 w-3.5" strokeWidth={2} />
            Reiniciar
          </button>
        ) : (
          <p className="text-center text-xs text-gray-400 dark:text-gray-500">
            Proceso en curso — no cierres esta ventana
          </p>
        )}
      </div>
    </div>
  );
}

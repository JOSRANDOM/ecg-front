import DeviceCard from "../components/DeviceCard";
import InformeDiagnostico from "../components/InformeDiagnostico";

export default function EquiposPage() {
  return (
    <main className="flex flex-1 flex-col bg-white dark:bg-gray-900">
      {/* Header */}
      <div className="border-b border-gray-100 px-6 py-5 dark:border-gray-800">
        <h1 className="text-xl font-bold tracking-tight text-gray-900 dark:text-gray-100">Administrar equipos</h1>
        <p className="mt-0.5 text-xs text-gray-400 dark:text-gray-500">Conecta y sincroniza el electrocardiógrafo CONTEC E3</p>
      </div>

      {/* Contenido */}
      <div className="flex flex-1 flex-col items-center gap-4 px-6 py-10">
        <DeviceCard />
        <InformeDiagnostico />
      </div>
    </main>
  );
}

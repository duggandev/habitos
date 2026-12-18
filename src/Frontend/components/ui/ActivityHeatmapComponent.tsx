import React, { useMemo } from "react";
import { Loader2 } from "lucide-react";
import { useActivityHeatmap } from "../../hooks/useActivityHeatmap";

const DAYS_OF_WEEK = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

const getActivityColor = (value: string | number): string => {
  const numValue = parseInt(String(value), 10);

  if (numValue === 0) return "bg-gray-700/40";
  if (numValue === 1) return "bg-green-900/60";
  if (numValue === 2) return "bg-green-700/80";
  if (numValue <= 4) return "bg-green-500/90";
  if (numValue >= 5) return "bg-green-400";

  return "bg-gray-700/40";
};

const StatCard: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <div className="flex flex-col rounded-lg border border-white/10 bg-white/5 px-3 py-2">
    <span className="text-xs text-gray-400">{label}</span>
    <span className="text-lg font-semibold text-white">{value}</span>
  </div>
);

const ActivityHeatmapComponent: React.FC<{ hideLoadingState?: boolean }> = ({ hideLoadingState = false }) => {
  const { data, loading, error } = useActivityHeatmap();
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (scrollContainerRef.current && data?.heatmap && !loading) {
      scrollContainerRef.current.scrollLeft = scrollContainerRef.current.scrollWidth;
    }
  }, [data, loading]);

  const { weeks, monthLabels } = useMemo(() => {
    if (!data?.heatmap) return { weeks: [], monthLabels: [] };

    const allWeeks = data.heatmap;
    let previousMonth = "";
    const labels = allWeeks.flatMap((week, index) => {
      const firstVisibleDay = week.days.find((day) => day.in_range);
      if (!firstVisibleDay) return [];
      const date = new Date(`${firstVisibleDay.date}T00:00:00Z`);
      const monthKey = `${date.getUTCFullYear()}-${date.getUTCMonth()}`;
      if (monthKey === previousMonth) return [];
      previousMonth = monthKey;
      const rawLabel = date.toLocaleString("es-ES", { month: "short", timeZone: "UTC" }).replace(".", "");
      return [{ index, label: rawLabel.charAt(0).toUpperCase() + rawLabel.slice(1) }];
    });

    return {
      weeks: allWeeks,
      monthLabels: labels,
    };
  }, [data]);

  if (loading && !hideLoadingState) {
    return (
      <div className="flex items-center justify-center rounded-lg border border-white/10 bg-white/5 p-8">
        <Loader2 className="h-6 w-6 animate-spin text-blue-400" />
        <span className="ml-2 text-sm text-gray-300">Cargando mapa de actividad...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-4">
        <p className="text-sm text-red-300">Error: {error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Estadísticas */}
      {data?.estadisticas && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard label="Días activos" value={data.estadisticas.dias_con_actividad} />
          <StatCard label="Total de éxitos" value={data.estadisticas.total_exitos} />
          <StatCard
            label="Actividad %"
            value={`${(data.estadisticas.porcentaje_actividad * 100).toFixed(1)}%`}
          />
          <StatCard label="Promedio diario" value={data.estadisticas.promedio_diario} />
          <StatCard label="Mejor día" value={DAYS_OF_WEEK[parseInt(data.estadisticas.mejor_dia, 10)]} />
          <StatCard label="Total días" value={data.estadisticas.total_dias} />
        </div>
      )}

      {/* Heatmap - Estilo GitHub */}
      <div
        ref={scrollContainerRef}
        className="overflow-x-auto rounded-lg border border-white/10 bg-gray-950/40 p-4"
      >
        <div className="mx-auto w-max">
          <div className="mb-4 flex items-center justify-between gap-8 text-xs">
            <span className="font-medium text-gray-300">
              {data?.estadisticas.total_exitos} éxitos en los últimos 12 meses
            </span>
            {data?.rango_fechas && (
              <span className="text-gray-500">
                {data.rango_fechas.inicio} — {data.rango_fechas.fin}
              </span>
            )}
          </div>

          {/* Encabezados de meses */}
          <div className="mb-2 ml-10 grid h-4 gap-[3px] text-[11px] font-medium text-gray-400"
            style={{ gridTemplateColumns: `repeat(${weeks.length}, 0.75rem)` }}>
            {monthLabels.map(({ index, label }) => (
              <span key={`${label}-${index}`} className="whitespace-nowrap" style={{ gridColumnStart: index + 1 }}>
                {label}
              </span>
            ))}
          </div>

          {/* Grid de actividad */}
          <div className="flex gap-2">
            {/* Días de semana */}
            <div className="grid w-8 shrink-0 grid-rows-7 gap-[3px]">
              {DAYS_OF_WEEK.map((day, dayIdx) => (
                <div key={day} className="flex h-3 items-center text-[10px] font-medium text-gray-500">
                  {dayIdx === 1 || dayIdx === 3 || dayIdx === 5 ? day : ""}
                </div>
              ))}
            </div>

            {/* Semanas y días */}
            <div className="flex gap-[3px]">
              {weeks.map((week) => (
                <div key={week.week_index} className="flex flex-col gap-[3px]">
                  {week.days.map((day) => (
                    <div
                      key={day.date}
                      className={`h-3 w-3 rounded-[2px] transition-all ${
                        day.in_range
                          ? `${getActivityColor(day.value)} cursor-pointer hover:ring-1 hover:ring-blue-300`
                          : "invisible"
                      }`}
                      title={day.in_range
                        ? `${day.date}: ${day.value} éxito${parseInt(day.value, 10) !== 1 ? "s" : ""}`
                        : undefined}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* Leyenda */}
          <div className="mt-4 flex items-center justify-end gap-2 text-[10px]">
            <span className="text-gray-500">Menos</span>
            <div className="flex gap-0.5">
              <div className="h-2 w-2 rounded-[2px] bg-gray-700/40" />
              <div className="h-2 w-2 rounded-[2px] bg-green-900/60" />
              <div className="h-2 w-2 rounded-[2px] bg-green-700/80" />
              <div className="h-2 w-2 rounded-[2px] bg-green-500/90" />
              <div className="h-2 w-2 rounded-[2px] bg-green-400" />
            </div>
            <span className="text-gray-500">Más</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActivityHeatmapComponent;

import { Activity, BarChart3, Lightbulb, RotateCw, TrendingUp, Zap } from 'lucide-react';
import HabitTrendCard from '../../components/habits/HabitTrendCard';
import ConsejoCard from '../../components/ui/ConsejoCard';
import type { Habito } from '../../hooks/useHabitStats';
import type { Consejo } from '../../hooks/useCoachIA';

const sampleHabits: Habito[] = [
  { id: 'preview-reading', titulo: 'Leer 20 minutos', tipo: 'hacer', archivado: false, es_grupal: false, estadisticas: { tasa_exito: 86, total_exitos: 24, total_fallos: 4, total_registros: 28 }, rachas: { actual: 11, mejor: 18 }, registros_recientes: [] },
  { id: 'preview-training', titulo: 'Entrenamiento matutino', tipo: 'hacer', archivado: false, es_grupal: false, estadisticas: { tasa_exito: 72, total_exitos: 18, total_fallos: 7, total_registros: 25 }, rachas: { actual: 6, mejor: 14 }, registros_recientes: [] },
];

const sampleAdvice: Consejo = {
  id: 'preview-advice',
  tipo: 'mejora_habito',
  titulo: 'Protege tu mejor momento de la semana',
  contenido: 'Tu mayor constancia aparece entre **martes y jueves**. Programa una acción breve durante el fin de semana para mantener el ritmo.',
  leido: false,
  generado_en: new Date().toISOString(),
};

const heatmapValues = Array.from({ length: 24 * 7 }, (_, index) => (index * 7 + index % 5) % 4);
const heatmapColors = ['bg-gray-700/40', 'bg-green-900/60', 'bg-green-700/80', 'bg-green-500/90'];

const HeatmapStat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex flex-col rounded-lg border border-white/10 bg-white/5 px-3 py-2">
    <span className="text-xs text-gray-400">{label}</span>
    <span className="text-lg font-semibold text-white">{value}</span>
  </div>
);

export default function ReportsLockedPreview() {
  return (
    <div className="space-y-8 p-5 sm:p-7">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-blue-400" />
          <h1 className="text-3xl font-extrabold tracking-tight text-white">Reportes</h1>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><Activity className="h-5 w-5 text-green-400" /><h2 className="text-xl font-semibold text-white">Mapa de Actividad</h2></div>
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-gray-900/60 p-6">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              <HeatmapStat label="Días activos" value="64" /><HeatmapStat label="Total de éxitos" value="146" /><HeatmapStat label="Actividad %" value="76.2%" /><HeatmapStat label="Promedio diario" value="2.1" /><HeatmapStat label="Mejor día" value="Mié" /><HeatmapStat label="Total días" value="84" />
            </div>
            <div className="overflow-hidden rounded-lg border border-white/10 bg-gray-950/40 p-4">
              <div className="inline-block min-w-full">
                <div className="mb-3 flex justify-between pl-8 pr-2 text-[10px] font-medium text-gray-500"><span>Jun</span><span>Jul</span><span>Ago</span><span>Sep</span><span>Oct</span><span>Nov</span></div>
                <div className="flex gap-1">
                  <div className="flex flex-col justify-between text-[10px] font-medium text-gray-500"><div className="h-3">Dom</div><div className="h-3">Mar</div><div className="h-3">Jue</div></div>
                  <div className="flex gap-0.5">
                    {Array.from({ length: 24 }, (_, week) => (
                      <div key={week} className="flex flex-col gap-0.5">
                        {Array.from({ length: 7 }, (_, day) => { const value = heatmapValues[week * 7 + day]; return <div key={day} className={`h-3 w-3 rounded-[2px] ${heatmapColors[value]}`} />; })}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="mt-4 flex items-center gap-2 pl-8 text-[10px] text-gray-500"><span>Less</span><div className="flex gap-0.5">{heatmapColors.map((color) => <div key={color} className={`h-2 w-2 rounded-[2px] ${color}`} />)}</div><span>More</span></div>
              </div>
            </div>
            <div className="text-center text-xs text-gray-500">2026-08-21 — 2026-11-12</div>
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2"><TrendingUp className="h-5 w-5 text-blue-400" /><h2 className="text-xl font-semibold text-white">Tendencia de Hábitos</h2></div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-2">
          <div className="rounded-xl border border-white/10 bg-gray-900/60 p-4"><div className="mb-1 text-xs text-gray-400">Total de Hábitos</div><div className="text-2xl font-bold text-white">8</div></div>
          <div className="rounded-xl border border-white/10 bg-gray-900/60 p-4"><div className="mb-1 text-xs text-gray-400">En Racha</div><div className="text-2xl font-bold text-orange-400">5</div></div>
          <div className="rounded-xl border border-white/10 bg-gray-900/60 p-4"><div className="mb-1 text-xs text-gray-400">Tasa de Éxito Promedio</div><div className="text-2xl font-bold text-green-400">82%</div></div>
          <div className="rounded-xl border border-white/10 bg-gray-900/60 p-4"><div className="mb-1 text-xs text-gray-400">Total Registros</div><div className="text-2xl font-bold text-blue-400">146</div></div>
        </div>
        <div className="space-y-3">{sampleHabits.map((habit) => <HabitTrendCard key={habit.id} habito={habit} />)}</div>
      </section>

      <section className="space-y-6">
        <div className="flex items-center gap-3"><Lightbulb className="h-6 w-6 text-yellow-400" /><div><h2 className="text-2xl font-bold text-white">Coach con IA</h2><p className="text-sm text-gray-400">Consejos personalizados basados en tu progreso</p></div></div>
        <div className="grid grid-cols-2 gap-2"><button className="flex items-center justify-center gap-2 rounded-lg bg-gradient-to-r from-purple-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white"><Zap className="h-4 w-4" />Nuevo Consejo</button><button className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"><RotateCw className="h-4 w-4" />Recargar</button></div>
        <div className="rounded-lg border border-blue-400/20 bg-blue-900/20 px-4 py-2 text-sm text-blue-300">Consejos generados para <span className="font-semibold">12 de noviembre de 2026</span></div>
        <ConsejoCard consejo={sampleAdvice} />
        <div className="rounded-2xl border border-white/10 bg-gray-900/60 p-6"><h3 className="mb-3 text-base font-semibold text-white">💡 Consejos del Coach</h3><ul className="space-y-2 text-sm text-gray-300"><li><span className="mr-2 text-blue-400">•</span>Los consejos se generan diariamente basándose en tu progreso</li><li><span className="mr-2 text-blue-400">•</span>Marca los consejos como leídos para llevar un registro</li><li><span className="mr-2 text-blue-400">•</span>Sigue los consejos que te ayuden a mejorar tus hábitos</li></ul></div>
      </section>
    </div>
  );
}

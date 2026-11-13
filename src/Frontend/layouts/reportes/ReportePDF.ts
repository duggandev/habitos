import type { HabitReportData } from '@/lib/analytics';
import { generarPDF } from '../facturacion/BoletaPDF';

const escapeHtml = (value: string): string => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#039;');

const formatDate = (value: string): string => new Intl.DateTimeFormat('es-PE', {
  day: 'numeric', month: 'long', year: 'numeric',
}).format(new Date(`${value}T12:00:00`));

const formatShortDate = (value: string): string => new Intl.DateTimeFormat('es-PE', {
  day: '2-digit', month: 'short',
}).format(new Date(`${value}T12:00:00`));

function buildActivityBars(data: HabitReportData): string {
  const points = data.actividad_diaria.length > 31
    ? data.actividad_diaria.filter((_, index, items) => index % Math.ceil(items.length / 31) === 0)
    : data.actividad_diaria;
  const maxValue = Math.max(1, ...points.map((day) => day.exitos + day.fallos));

  return points.map((day, index) => {
    const total = day.exitos + day.fallos;
    const height = total === 0 ? 4 : Math.max(12, Math.round((total / maxValue) * 100));
    const successRatio = total ? Math.round((day.exitos / total) * 100) : 0;
    const showLabel = index === 0 || index === points.length - 1 || index === Math.floor(points.length / 2);
    return `<div class="bar-column"><div class="bar-value">${total || ''}</div><div class="bar-track" style="height:${height}px"><div class="bar-fail" style="height:${100 - successRatio}%"></div><div class="bar-success" style="height:${successRatio}%"></div></div><div class="bar-label">${showLabel ? formatShortDate(day.fecha) : ''}</div></div>`;
  }).join('');
}

function buildHabitCards(data: HabitReportData): string {
  return data.habitos.map((habit, index) => `
    <article class="habit-card">
      <div class="habit-rank">${String(index + 1).padStart(2, '0')}</div>
      <div class="habit-content">
        <div class="habit-header">
          <div><h3>${escapeHtml(habit.titulo)}</h3><p>${habit.tipo === 'hacer' ? 'Hábito para construir' : 'Hábito para dejar'}${habit.grupo ? ` · ${escapeHtml(habit.grupo)}` : ''}</p></div>
          <div class="rate ${habit.tasa_exito >= 70 ? 'rate-good' : habit.tasa_exito >= 40 ? 'rate-medium' : 'rate-low'}">${habit.tasa_exito}%</div>
        </div>
        <div class="progress"><span style="width:${habit.tasa_exito}%"></span></div>
        <div class="habit-stats"><span><strong>${habit.total_registros}</strong> registros</span><span><strong>${habit.total_exitos}</strong> éxitos</span><span><strong>${habit.racha_actual}</strong> días de racha</span><span><strong>${habit.mejor_racha}</strong> mejor racha</span></div>
      </div>
    </article>`).join('');
}

export function generarReporteHTML(data: HabitReportData, userName: string): string {
  const generatedAt = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeStyle: 'short' }).format(new Date());
  const period = `${formatDate(data.rango.inicio)} — ${formatDate(data.rango.fin)}`;
  const message = data.resumen.total_registros === 0
    ? 'Todavía no hay registros en este periodo. Cada pequeño avance cuenta.'
    : data.resumen.tasa_exito >= 80
      ? 'Excelente constancia. Tu progreso refleja un ritmo sólido y sostenible.'
      : data.resumen.tasa_exito >= 60
        ? 'Vas por buen camino. La regularidad será la clave para seguir avanzando.'
        : 'Este periodo es una nueva referencia. Enfócate en una mejora pequeña cada día.';

  return `<div class="report-shell">
    <style>
      * { box-sizing: border-box; }
      .report-shell { width: 760px; background: #f4f7fb; color: #172033; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; line-height: 1.45; }
      .hero { position: relative; overflow: hidden; min-height: 245px; padding: 42px 44px; color: white; background: linear-gradient(135deg, #111827 0%, #172554 50%, #1d4ed8 100%); }
      .hero:after { content: ''; position: absolute; right: -75px; top: -105px; width: 300px; height: 300px; border-radius: 999px; background: rgba(96,165,250,.18); border: 48px solid rgba(255,255,255,.04); }
      .brand { display: flex; align-items: center; gap: 11px; margin-bottom: 38px; font-size: 13px; font-weight: 800; letter-spacing: .15em; text-transform: uppercase; }
      .brand-mark { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 10px; color: #172554; background: #93c5fd; font-size: 18px; }
      .eyebrow { margin: 0 0 7px; color: #bfdbfe; font-size: 11px; font-weight: 700; letter-spacing: .14em; text-transform: uppercase; }
      .hero h1 { position: relative; z-index: 1; margin: 0; max-width: 520px; font-size: 36px; line-height: 1.08; letter-spacing: -.04em; }
      .hero-meta { position: relative; z-index: 1; display: flex; gap: 28px; margin-top: 24px; color: #dbeafe; font-size: 11px; }
      .hero-meta strong { display: block; margin-bottom: 2px; color: white; font-size: 13px; }
      .content { padding: 28px 34px 34px; }
      .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: -48px; position: relative; z-index: 2; }
      .metric { min-height: 92px; padding: 17px; border: 1px solid #e4eaf2; border-radius: 16px; background: white; box-shadow: 0 10px 30px rgba(15,23,42,.08); }
      .metric-label { color: #64748b; font-size: 10px; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; }
      .metric-value { margin-top: 7px; color: #0f172a; font-size: 25px; font-weight: 800; letter-spacing: -.03em; }
      .metric-value.blue { color: #2563eb; } .metric-value.green { color: #059669; } .metric-value.orange { color: #ea580c; }
      .insight { display: flex; gap: 14px; align-items: flex-start; margin: 24px 0; padding: 16px 18px; border: 1px solid #bfdbfe; border-radius: 14px; background: #eff6ff; color: #1e3a8a; }
      .insight-icon { display: grid; flex: 0 0 auto; place-items: center; width: 29px; height: 29px; border-radius: 9px; background: #dbeafe; font-weight: 900; }
      .insight strong { display: block; margin-bottom: 2px; font-size: 12px; } .insight p { margin: 0; font-size: 11px; }
      .section { margin-top: 26px; } .section-header { display: flex; align-items: flex-end; justify-content: space-between; margin-bottom: 13px; }
      .section-header h2 { margin: 0; color: #0f172a; font-size: 17px; letter-spacing: -.02em; } .section-header p { margin: 3px 0 0; color: #64748b; font-size: 10px; }
      .legend { display: flex; gap: 13px; color: #64748b; font-size: 9px; } .legend span:before { content: ''; display: inline-block; width: 7px; height: 7px; margin-right: 4px; border-radius: 2px; background: #2563eb; } .legend span:last-child:before { background: #f59e0b; }
      .chart { display: flex; align-items: flex-end; gap: 5px; height: 150px; padding: 16px 17px 9px; border: 1px solid #e4eaf2; border-radius: 16px; background: white; page-break-inside: avoid; }
      .bar-column { display: flex; flex: 1 1 0; min-width: 0; height: 124px; flex-direction: column; justify-content: flex-end; align-items: stretch; text-align: center; }
      .bar-value { height: 15px; color: #94a3b8; font-size: 8px; } .bar-track { display: flex; flex-direction: column; justify-content: flex-end; overflow: hidden; min-height: 4px; border-radius: 4px 4px 2px 2px; background: #e2e8f0; }
      .bar-success { background: #2563eb; } .bar-fail { background: #f59e0b; } .bar-label { height: 17px; padding-top: 5px; color: #94a3b8; font-size: 7px; white-space: nowrap; }
      .habit-list { display: grid; gap: 9px; } .habit-card { display: flex; gap: 13px; padding: 15px; border: 1px solid #e4eaf2; border-radius: 15px; background: white; page-break-inside: avoid; }
      .habit-rank { display: grid; place-items: center; flex: 0 0 34px; width: 34px; height: 34px; border-radius: 10px; color: #2563eb; background: #eff6ff; font-size: 11px; font-weight: 800; }
      .habit-content { min-width: 0; flex: 1; } .habit-header { display: flex; justify-content: space-between; gap: 14px; } .habit-header h3 { margin: 0; color: #172033; font-size: 12px; } .habit-header p { margin: 2px 0 0; color: #94a3b8; font-size: 9px; }
      .rate { flex: 0 0 auto; font-size: 14px; font-weight: 800; } .rate-good { color: #059669; } .rate-medium { color: #d97706; } .rate-low { color: #dc2626; }
      .progress { overflow: hidden; height: 5px; margin: 10px 0 9px; border-radius: 99px; background: #e9eef5; } .progress span { display: block; height: 100%; border-radius: inherit; background: linear-gradient(90deg, #2563eb, #60a5fa); }
      .habit-stats { display: grid; grid-template-columns: repeat(4, 1fr); color: #64748b; font-size: 8px; } .habit-stats strong { margin-right: 2px; color: #334155; font-size: 9px; }
      .empty { padding: 28px; border: 1px dashed #cbd5e1; border-radius: 15px; background: white; color: #64748b; text-align: center; font-size: 11px; }
      .footer { display: flex; justify-content: space-between; margin-top: 28px; padding-top: 14px; border-top: 1px solid #dbe3ee; color: #94a3b8; font-size: 8px; }
    </style>
    <header class="hero"><div class="brand"><span class="brand-mark">H</span> Hábitos</div><p class="eyebrow">Informe personal de progreso</p><h1>Tu constancia,<br>convertida en progreso.</h1><div class="hero-meta"><div><strong>${escapeHtml(userName)}</strong>Perfil del informe</div><div><strong>${escapeHtml(data.rango.etiqueta)}</strong>${period}</div></div></header>
    <main class="content">
      <div class="summary-grid"><div class="metric"><div class="metric-label">Cumplimiento</div><div class="metric-value green">${data.resumen.tasa_exito}%</div></div><div class="metric"><div class="metric-label">Registros</div><div class="metric-value blue">${data.resumen.total_registros}</div></div><div class="metric"><div class="metric-label">Hábitos activos</div><div class="metric-value">${data.resumen.total_habitos}</div></div><div class="metric"><div class="metric-label">Mejor racha</div><div class="metric-value orange">${data.resumen.mejor_racha}d</div></div></div>
      <div class="insight"><div class="insight-icon">↗</div><div><strong>Lectura rápida</strong><p>${message}</p></div></div>
      <section class="section"><div class="section-header"><div><h2>Actividad del periodo</h2><p>${data.resumen.total_exitos} éxitos y ${data.resumen.total_fallos} oportunidades de mejora.</p></div><div class="legend"><span>Éxitos</span><span>Fallos</span></div></div><div class="chart">${buildActivityBars(data)}</div></section>
      <section class="section"><div class="section-header"><div><h2>Progreso por hábito</h2><p>Ordenado por tasa de cumplimiento en el periodo seleccionado.</p></div></div><div class="habit-list">${data.habitos.length ? buildHabitCards(data) : '<div class="empty">No hay hábitos activos para mostrar en este informe.</div>'}</div></section>
      <footer class="footer"><span>Generado el ${escapeHtml(generatedAt)}</span><span>Hábitos · Informe privado para uso personal</span></footer>
    </main>
  </div>`;
}

export async function descargarReportePDF(data: HabitReportData, userName: string): Promise<void> {
  await generarPDF({
    filename: `reporte-habitos-${data.rango.inicio}-${data.rango.fin}.pdf`,
    html: generarReporteHTML(data, userName),
  });
}

import { requireUserId, supabase, throwIfError } from '@/lib/supabase';

export interface Plan { codigo: string; max_habitos: number | null; moneda: string; nombre: string; permite_grupos: boolean; precio_centavos: number }
export interface Suscripcion { ciclo: string; estado: string; id: string; periodo_fin: string | null; periodo_inicio: string | null; origen: string; entidad: string | null }
export interface Pago { id: string; tipo: string; descripcion: string; estado: string; fecha_pago: string; periodo_fin: string | null; moneda: string; monto_centavos: number; plan: string; codigo_plan: string; origen: string; entidad: string | null; cupon: string | null }
export interface ResumenUso { habitos_activos: number; habitos_archivados: number; habitos_grupales: number; grupos: number; registros_periodo: number; periodo_inicio: string; periodo_fin: string }
export interface FacturacionResponse { historial_pagos: Pago[]; plan: Plan; suscripcion: Suscripcion; resumen_uso: ResumenUso }
type BillingRecordRow = { id: string; record_type: string; description: string; status: string; event_date: string; period_end: string | null; currency: string; amount_cents: number; plan_name: string; plan_code: string; source: string; partner_name: string | null; coupon_code: string | null };
type HabitUsageRow = { id: string; group_id: string | null; archived: boolean };

export class FacturacionDAO {
  async obtenerFacturacionActual(token: string): Promise<FacturacionResponse> {
    if (!token) throw new Error('Token requerido'); const userId = await requireUserId();
    const now = new Date().toISOString();
    const [{ data: subscription, error }, { data: records, error: historyError }] = await Promise.all([supabase.from('subscriptions').select('*, plans(*), partners(name)').eq('user_id', userId).eq('status', 'activo').or(`period_end.is.null,period_end.gt.${now}`).single(), supabase.rpc('get_billing_history')]);
    throwIfError(error); throwIfError(historyError); const plan = subscription.plans;
    const currentMonthStart = new Date();
    currentMonthStart.setUTCDate(1);
    currentMonthStart.setUTCHours(0, 0, 0, 0);
    const usageStart = subscription.period_start ?? currentMonthStart.toISOString();
    const usageEnd = subscription.period_end ?? now;
    const [{ data: habits, error: habitsError }, { count: entryCount, error: entriesError }, { count: groupCount, error: groupsError }] = await Promise.all([
      supabase.from('habits').select('id,group_id,archived'),
      supabase.from('habit_entries').select('id', { count: 'exact', head: true }).eq('user_id', userId).gte('entry_date', usageStart.slice(0, 10)).lte('entry_date', usageEnd.slice(0, 10)),
      supabase.from('groups').select('id', { count: 'exact', head: true }),
    ]);
    throwIfError(habitsError); throwIfError(entriesError); throwIfError(groupsError);
    const visibleHabits = (habits ?? []) as HabitUsageRow[];
    const personalHabits = visibleHabits.filter((habit) => habit.group_id === null);
    const history = ((records ?? []) as BillingRecordRow[]).map((record) => ({
      id: record.id,
      tipo: record.record_type,
      descripcion: record.description,
      estado: record.status,
      fecha_pago: record.event_date,
      periodo_fin: record.period_end,
      moneda: record.currency,
      monto_centavos: record.amount_cents,
      plan: record.plan_name,
      codigo_plan: record.plan_code,
      origen: record.source,
      entidad: record.partner_name,
      cupon: record.coupon_code,
    }));
    return {
      historial_pagos: history,
      plan: { codigo: plan.code, max_habitos: plan.max_habits, moneda: plan.currency, nombre: plan.name, permite_grupos: plan.allows_groups, precio_centavos: plan.price_cents },
      suscripcion: { ciclo: subscription.cycle, estado: subscription.status, id: subscription.id, periodo_fin: subscription.period_end, periodo_inicio: subscription.period_start, origen: subscription.source, entidad: subscription.partners?.name ?? null },
      resumen_uso: {
        habitos_activos: personalHabits.filter((habit) => !habit.archived).length,
        habitos_archivados: personalHabits.filter((habit) => habit.archived).length,
        habitos_grupales: visibleHabits.filter((habit) => habit.group_id !== null && !habit.archived).length,
        grupos: groupCount ?? 0,
        registros_periodo: entryCount ?? 0,
        periodo_inicio: usageStart,
        periodo_fin: usageEnd,
      },
    };
  }
}

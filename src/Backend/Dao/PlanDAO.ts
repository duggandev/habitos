import { SuscripcionDTO } from '../Dto/PlanDTO';
import { PlanListDTO } from '../Dto/PlanListDTO';
import { requireUserId, supabase, throwIfError } from '@/lib/supabase';

type PlanRow = { id: string; code: string; name: string; description: string; price_cents: number; currency: string; max_habits: number | null; allows_groups: boolean; advanced_reports: boolean; coach_access: boolean };

const mapPlan = (row: PlanRow): PlanListDTO => ({ id: row.id, codigo: row.code, nombre: row.name, descripcion: row.description, precio_centavos: row.price_cents, moneda: row.currency, max_habitos: row.max_habits, permite_grupos: row.allows_groups, reportes_avanzados: row.advanced_reports, acceso_coach: row.coach_access });

export class PlanDAO {
  async obtenerPlanes(token: string | null, moneda = 'PEN'): Promise<PlanListDTO[]> { if (!token) throw new Error('Token requerido'); const { data, error } = await supabase.from('plans').select('*').eq('active', true).eq('currency', moneda).order('price_cents'); throwIfError(error); return (data ?? []).map(mapPlan); }
  async obtenerSuscripcionActual(token: string | null): Promise<SuscripcionDTO> { if (!token) throw new Error('Token requerido'); const userId = await requireUserId(); const now = new Date().toISOString(); const { data, error } = await supabase.from('subscriptions').select('*, plans(*), partners(id,name,slug,logo_url)').eq('user_id', userId).eq('status', 'activo').or(`period_end.is.null,period_end.gt.${now}`).single(); throwIfError(error); return { id: data.id, plan: mapPlan(data.plans), estado: data.status, ciclo: data.cycle, es_actual: true, periodo_inicio: data.period_start, periodo_fin: data.period_end ?? new Date(Date.now() + 30 * 86400000).toISOString(), origen: data.source ?? 'direct', socio: data.partners ? { id: data.partners.id, nombre: data.partners.name, slug: data.partners.slug, logo_url: data.partners.logo_url } : null }; }
}

import { requireUserId, supabase, throwIfError } from '@/lib/supabase';

export interface VerificacionPagoRequest { primer_nombre: string; primer_apellido: string; id_plan: string; codigo_seguridad?: string; codigo_cupon?: string; periodo: 'monthly' | 'annual' }
export interface PlanPagoResponse { id: string; codigo: string; nombre: string; precio_centavos: number }
export interface VerificacionPagoResponse { aprobado: boolean; pendiente?: boolean; id_pago?: string; id_historial?: string; remitente?: string; monto?: string; fecha_hora?: string; fecha_aplicacion?: string; plan?: PlanPagoResponse; error?: string; debug?: { nombre_buscado?: string; apellido_buscado?: string; codigo_seguridad?: string; pagos_encontrados?: number }; codigo?: string; pago_realizado?: string; precio_plan?: string }

export class PagoDAO {
  async verificarPago(token: string | null, datos: VerificacionPagoRequest): Promise<VerificacionPagoResponse> {
    if (!token) throw new Error('Token requerido'); const userId = await requireUserId(); const { data: plan, error: planError } = await supabase.from('plans').select('*').eq('id', datos.id_plan).single(); throwIfError(planError);
    const { data, error } = await supabase.from('payments').insert({ user_id: userId, plan_id: datos.id_plan, cycle: datos.periodo === 'annual' ? 'anual' : 'mensual', amount_cents: plan.price_cents, method: 'yape', sender_name: `${datos.primer_nombre} ${datos.primer_apellido}`.trim(), security_code: datos.codigo_seguridad || null, status: 'pendiente', metadata: { coupon_id: datos.codigo_cupon ?? null } }).select().single(); throwIfError(error);
    return { aprobado: false, pendiente: true, id_pago: data.id, id_historial: data.id, remitente: data.sender_name, monto: (data.amount_cents / 100).toFixed(2), fecha_hora: data.created_at, plan: { id: plan.id, codigo: plan.code, nombre: plan.name, precio_centavos: plan.price_cents } };
  }
}

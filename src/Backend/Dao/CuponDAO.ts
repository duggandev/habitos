import { CuponVerificacionResponse, RedimirCuponRequest, VerificacionCuponRequest } from '../Dto/CuponDTO';
import { supabase, throwIfError } from '@/lib/supabase';

export class CuponDAO {
  async verificarCupon(token: string | null, datos: VerificacionCuponRequest): Promise<CuponVerificacionResponse> {
    if (!token) throw new Error('Token requerido');
    const [{ data: coupon, error }, { data: plan, error: planError }] = await Promise.all([supabase.from('coupons').select('*').ilike('code', datos.codigo).eq('active', true).maybeSingle(), supabase.from('plans').select('*').eq('id', datos.id_plan).single()]);
    throwIfError(error); throwIfError(planError); if (!coupon) throw new Error('Cupón inválido o vencido'); if (coupon.plan_id && coupon.plan_id !== plan.id) throw new Error('El cupón no aplica a este plan'); if (coupon.cycle && coupon.cycle !== datos.ciclo) throw new Error('El cupón no aplica a este ciclo'); if (coupon.max_redemptions !== null && coupon.redemption_count >= coupon.max_redemptions) throw new Error('El cupón alcanzó su límite de usos');
    const original = plan.price_cents / 100; const final = Math.max(0, original * (1 - Number(coupon.discount_percent) / 100));
    return { valido: true, id: coupon.id, tipo_descuento: 'porcentaje', valor: Number(coupon.discount_percent), es_gratis: final === 0, precio_original: original, precio_final: final, flujo_sugerido: final === 0 ? 'gratis' : 'pago', plan: { id: plan.id, nombre: plan.name, codigo: plan.code } };
  }
  async redimirCupon(token: string | null, datos: RedimirCuponRequest): Promise<void> { if (!token) throw new Error('Token requerido'); const { error } = await supabase.rpc('redeem_coupon', { coupon_code: datos.codigo, target_plan: datos.id_plan, target_cycle: datos.ciclo }); throwIfError(error); }
}

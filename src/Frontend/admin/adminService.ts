import { supabase, throwIfError } from '@/lib/supabase';

export interface AdminUser {
  user_id: string;
  email: string;
  full_name: string;
  created_at: string;
  plan_code: 'free' | 'premium' | 'pro';
  plan_name: string;
  subscription_status: string;
  cycle: 'mensual' | 'anual';
  period_start: string | null;
  period_end: string | null;
  personal_habits: number;
  partner_id: string | null;
  partner_name: string | null;
  subscription_source: 'direct' | 'partner' | 'coupon' | 'admin';
}

export interface AdminCoupon {
  id: string;
  code: string;
  discount_percent: number;
  plan_code: string | null;
  plan_name: string | null;
  cycle: 'mensual' | 'anual' | null;
  max_redemptions: number | null;
  redemption_count: number;
  starts_at: string;
  expires_at: string | null;
  active: boolean;
  created_at: string;
  partner_id: string | null;
  partner_name: string | null;
}

export interface AdminPartner {
  id: string;
  slug: string;
  name: string;
  logo_url: string | null;
  active: boolean;
  created_at: string;
}

export interface NewCoupon {
  code: string;
  discountPercent: number;
  planCode: string | null;
  cycle: 'mensual' | 'anual' | null;
  maxUses: number | null;
  expiresAt: string | null;
  partnerId: string | null;
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  const { data, error } = await supabase.rpc('admin_list_users');
  throwIfError(error);
  return (data ?? []) as AdminUser[];
}

export async function setAdminUserPlan(userId: string, planCode: string, durationDays: number | null, partnerId: string | null) {
  const { error } = await supabase.rpc('admin_set_user_plan', {
    target_user_id: userId,
    target_plan_code: planCode,
    duration_days: planCode === 'free' ? null : durationDays,
    source_partner_id: planCode === 'free' ? null : partnerId,
  });
  throwIfError(error);
}

export async function listAdminCoupons(): Promise<AdminCoupon[]> {
  const { data, error } = await supabase.rpc('admin_list_coupons');
  throwIfError(error);
  return (data ?? []) as AdminCoupon[];
}

export async function createAdminCoupon(coupon: NewCoupon) {
  const { error } = await supabase.rpc('admin_create_coupon', {
    coupon_code: coupon.code,
    discount_percent: coupon.discountPercent,
    target_plan_code: coupon.planCode,
    target_cycle: coupon.cycle,
    max_uses: coupon.maxUses,
    expires_on: coupon.expiresAt,
    source_partner_id: coupon.partnerId,
  });
  throwIfError(error);
}

export async function toggleAdminCoupon(couponId: string, enabled: boolean) {
  const { error } = await supabase.rpc('admin_toggle_coupon', {
    coupon_id: couponId,
    enabled,
  });
  throwIfError(error);
}

export async function listAdminPartners(): Promise<AdminPartner[]> {
  const { data, error } = await supabase.rpc('admin_list_partners');
  throwIfError(error);
  return (data ?? []) as AdminPartner[];
}

export async function createAdminPartner(name: string, slug: string, logoUrl: string | null) {
  const { error } = await supabase.rpc('admin_create_partner', {
    partner_name: name,
    partner_slug: slug,
    partner_logo_url: logoUrl,
  });
  throwIfError(error);
}

export async function toggleAdminPartner(partnerId: string, enabled: boolean) {
  const { error } = await supabase.rpc('admin_toggle_partner', {
    partner_id: partnerId,
    enabled,
  });
  throwIfError(error);
}

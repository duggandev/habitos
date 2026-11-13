import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Building2, CheckCircle2, Handshake, Loader2, RefreshCw, Search, ShieldCheck, TicketPercent, UserCog, Users, X } from 'lucide-react';
import {
  createAdminPartner,
  createAdminCoupon,
  listAdminCoupons,
  listAdminPartners,
  listAdminUsers,
  setAdminUserPlan,
  toggleAdminCoupon,
  toggleAdminPartner,
  type AdminCoupon,
  type AdminPartner,
  type AdminUser,
} from './adminService';

type Section = 'users' | 'coupons' | 'partners';
type PlanChange = { user: AdminUser; planCode: string; durationDays: number | null; partnerId: string | null; partnerName: string | null };

const planLabel = (code: string) => code === 'pro' ? 'Pro Anual' : code === 'premium' ? 'Premium' : 'Free';

const formatDate = (value: string | null) => value
  ? new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(new Date(value))
  : 'Sin vencimiento';

const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Ocurrió un error inesperado';

export default function AdminPage() {
  const [section, setSection] = useState<Section>('users');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [coupons, setCoupons] = useState<AdminCoupon[]>([]);
  const [partners, setPartners] = useState<AdminPartner[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [userRows, couponRows, partnerRows] = await Promise.all([listAdminUsers(), listAdminCoupons(), listAdminPartners()]);
      setUsers(userRows);
      setCoupons(couponRows);
      setPartners(partnerRows);
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-amber-300" />
            <h1 className="text-3xl font-extrabold tracking-tight">Administración</h1>
          </div>
          <p className="mt-1 text-sm text-gray-400">Gestiona usuarios, suscripciones y cupones.</p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-sm font-medium text-gray-200 hover:bg-white/10 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </header>

      <div className="grid grid-cols-3 gap-3 sm:max-w-xl">
        <button type="button" onClick={() => setSection('users')} className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${section === 'users' ? 'border-blue-400/40 bg-blue-500/15 text-blue-300' : 'border-white/10 bg-gray-900/60 text-gray-400 hover:bg-white/5'}`}>
          <Users className="h-4 w-4" /> Usuarios
        </button>
        <button type="button" onClick={() => setSection('coupons')} className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${section === 'coupons' ? 'border-purple-400/40 bg-purple-500/15 text-purple-300' : 'border-white/10 bg-gray-900/60 text-gray-400 hover:bg-white/5'}`}>
          <TicketPercent className="h-4 w-4" /> Cupones
        </button>
        <button type="button" onClick={() => setSection('partners')} className={`flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold ${section === 'partners' ? 'border-amber-400/40 bg-amber-500/15 text-amber-300' : 'border-white/10 bg-gray-900/60 text-gray-400 hover:bg-white/5'}`}>
          <Handshake className="h-4 w-4" /> Socios
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}
      {notice && <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 text-sm text-emerald-300">{notice}</div>}

      {loading ? (
        <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-400" /></div>
      ) : section === 'users' ? (
        <UsersSection
          users={users}
          partners={partners}
          onChanged={async (message) => {
            setNotice(message);
            setUsers(await listAdminUsers());
          }}
          onError={(message) => setError(message)}
        />
      ) : section === 'coupons' ? (
        <CouponsSection
          coupons={coupons}
          partners={partners}
          onChanged={async (message) => {
            setNotice(message);
            setCoupons(await listAdminCoupons());
          }}
          onError={(message) => setError(message)}
        />
      ) : (
        <PartnersSection
          partners={partners}
          onChanged={async (message) => {
            setNotice(message);
            setPartners(await listAdminPartners());
          }}
          onError={(message) => setError(message)}
        />
      )}
    </div>
  );
}

function UsersSection({ users, partners, onChanged, onError }: { users: AdminUser[]; partners: AdminPartner[]; onChanged: (message: string) => Promise<void>; onError: (message: string) => void }) {
  const [query, setQuery] = useState('');
  const [savingUser, setSavingUser] = useState<string | null>(null);
  const [pendingChange, setPendingChange] = useState<PlanChange | null>(null);
  const [changeApplied, setChangeApplied] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const filteredUsers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return users;
    return users.filter((user) => `${user.full_name} ${user.email} ${user.plan_name}`.toLowerCase().includes(normalized));
  }, [query, users]);

  const changePlan = async () => {
    if (!pendingChange) return;
    const { user, planCode, durationDays, partnerId } = pendingChange;
    setSavingUser(user.user_id);
    setModalError(null);
    onError('');
    try {
      await setAdminUserPlan(user.user_id, planCode, durationDays, partnerId);
      await onChanged(`El plan de ${user.email} se actualizó a ${planLabel(planCode)}.`);
      setChangeApplied(true);
    } catch (changeError) {
      const message = errorMessage(changeError);
      setModalError(message);
      onError(message);
    } finally {
      setSavingUser(null);
    }
  };

  const closeModal = () => {
    if (savingUser) return;
    setPendingChange(null);
    setChangeApplied(false);
    setModalError(null);
  };

  return (
    <section className="space-y-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-gray-500" />
        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar por nombre, correo o plan" className="w-full rounded-xl border border-white/10 bg-gray-900/60 py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-gray-500 focus:border-blue-500 focus:outline-none" />
      </div>

      <div className="space-y-3">
        {filteredUsers.map((user) => (
          <UserManagementCard key={user.user_id} user={user} partners={partners} saving={savingUser === user.user_id} onSave={(planCode, durationDays, partnerId) => { const partnerName = partners.find((partner) => partner.id === partnerId)?.name ?? null; setChangeApplied(false); setModalError(null); setPendingChange({ user, planCode, durationDays, partnerId, partnerName }); }} />
        ))}
        {filteredUsers.length === 0 && <div className="rounded-xl border border-white/10 bg-gray-900/60 p-8 text-center text-gray-400">No se encontraron usuarios.</div>}
      </div>

      {pendingChange && (
        <PlanChangeModal
          change={pendingChange}
          saving={savingUser === pendingChange.user.user_id}
          applied={changeApplied}
          error={modalError}
          onConfirm={() => void changePlan()}
          onClose={closeModal}
        />
      )}
    </section>
  );
}

function PlanChangeModal({ change, saving, applied, error, onConfirm, onClose }: { change: PlanChange; saving: boolean; applied: boolean; error: string | null; onConfirm: () => void; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) onClose();
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [onClose, saving]);

  const { user, planCode, durationDays, partnerName } = change;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="plan-modal-title">
      <button type="button" aria-label="Cerrar modal" onClick={onClose} disabled={saving} className="absolute inset-0 bg-black/75 backdrop-blur-sm disabled:cursor-wait" />
      <div className="relative z-10 w-full max-w-md rounded-2xl border border-white/10 bg-gray-900 p-6 shadow-2xl shadow-black/60">
        <button type="button" onClick={onClose} disabled={saving} aria-label="Cerrar" className="absolute right-4 top-4 rounded-lg p-1.5 text-gray-500 hover:bg-white/5 hover:text-white disabled:opacity-40"><X className="h-5 w-5" /></button>

        {applied ? (
          <div className="py-3 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-500/15"><CheckCircle2 className="h-8 w-8 text-emerald-400" /></div>
            <h2 id="plan-modal-title" className="mt-4 text-2xl font-bold text-white">Plan aplicado</h2>
            <p className="mt-2 text-sm leading-6 text-gray-300">El usuario <strong>{user.email}</strong> ahora tiene el plan <strong className="text-emerald-300">{planLabel(planCode)}</strong>.</p>
            {durationDays && <p className="mt-1 text-sm text-gray-400">Duración otorgada: {durationDays} días.</p>}
            {partnerName && <p className="mt-1 text-sm text-amber-300">Beneficio otorgado por {partnerName}.</p>}
            <button type="button" onClick={onClose} className="mt-6 w-full rounded-lg bg-emerald-600 px-4 py-2.5 font-semibold text-white hover:bg-emerald-500">Entendido</button>
          </div>
        ) : (
          <>
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-500/15"><ShieldCheck className="h-6 w-6 text-blue-300" /></div>
            <h2 id="plan-modal-title" className="mt-4 text-xl font-bold text-white">Confirmar cambio de plan</h2>
            <p className="mt-2 text-sm text-gray-400">Revisa los datos antes de actualizar la suscripción.</p>

            <div className="mt-5 space-y-3 rounded-xl border border-white/10 bg-gray-950/60 p-4 text-sm">
              <div className="flex items-center justify-between gap-4"><span className="text-gray-500">Usuario</span><span className="truncate font-medium text-gray-200">{user.email}</span></div>
              <div className="flex items-center justify-between gap-4"><span className="text-gray-500">Plan actual</span><span className="text-gray-300">{user.plan_name}</span></div>
              <div className="flex items-center justify-between gap-4"><span className="text-gray-500">Nuevo plan</span><span className="font-semibold text-blue-300">{planLabel(planCode)}</span></div>
              {durationDays && <div className="flex items-center justify-between gap-4"><span className="text-gray-500">Duración</span><span className="text-gray-300">{durationDays} días</span></div>}
              <div className="flex items-center justify-between gap-4"><span className="text-gray-500">Procedencia</span><span className={partnerName ? 'font-medium text-amber-300' : 'text-gray-300'}>{partnerName ?? 'Asignación administrativa'}</span></div>
            </div>

            {error && <p className="mt-4 rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-white/10 px-4 py-2.5 font-semibold text-gray-300 hover:bg-white/5 disabled:opacity-50">Cancelar</button>
              <button type="button" onClick={onConfirm} disabled={saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 font-semibold text-white hover:bg-blue-500 disabled:opacity-50">{saving ? <><Loader2 className="h-4 w-4 animate-spin" />Aplicando...</> : 'Aplicar plan'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function UserManagementCard({ user, partners, saving, onSave }: { user: AdminUser; partners: AdminPartner[]; saving: boolean; onSave: (plan: string, days: number | null, partnerId: string | null) => void }) {
  const [plan, setPlan] = useState(user.plan_code);
  const [days, setDays] = useState(user.plan_code === 'pro' ? 365 : 30);
  const [partnerId, setPartnerId] = useState(user.partner_id ?? '');

  useEffect(() => {
    setPlan(user.plan_code);
    setDays(user.plan_code === 'pro' ? 365 : 30);
    setPartnerId(user.partner_id ?? '');
  }, [user.partner_id, user.plan_code]);

  return (
    <article className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <UserCog className="h-5 w-5 shrink-0 text-blue-400" />
            <h2 className="truncate font-semibold text-white">{user.full_name || 'Sin nombre'}</h2>
            <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${user.plan_code === 'free' ? 'bg-gray-700 text-gray-300' : 'bg-purple-500/15 text-purple-300'}`}>{user.plan_name}</span>
          </div>
          <p className="mt-1 truncate text-sm text-gray-400">{user.email}</p>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-gray-500">
            <span>{Number(user.personal_habits)} hábitos personales</span>
            <span>Registro: {formatDate(user.created_at)}</span>
            <span>Vence: {formatDate(user.period_end)}</span>
            {user.partner_name && <span className="font-medium text-amber-300">Premium por {user.partner_name}</span>}
          </div>
        </div>

        <div className="grid shrink-0 gap-2 sm:grid-cols-[140px_130px_100px_auto]">
          <select value={plan} onChange={(event) => { const value = event.target.value as AdminUser['plan_code']; setPlan(value); setDays(value === 'pro' ? 365 : 30); if (value === 'free') setPartnerId(''); }} className="rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-sm text-white">
            <option value="free">Free</option>
            <option value="premium">Premium</option>
            <option value="pro">Pro Anual</option>
          </select>
          <select value={partnerId} onChange={(event) => setPartnerId(event.target.value)} disabled={plan === 'free'} aria-label="Socio que otorga el plan" className="rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-sm text-white disabled:cursor-not-allowed disabled:opacity-50">
            <option value="">Sin socio</option>
            {partners.filter((partner) => partner.active || partner.id === user.partner_id).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
          </select>
          {plan === 'free' ? <div /> : (
            <label className="relative">
              <input type="number" min={1} max={3650} value={days} onChange={(event) => setDays(Number(event.target.value))} aria-label="Duración en días" className="w-full rounded-lg border border-white/10 bg-gray-800 px-3 py-2 pr-10 text-sm text-white" />
              <span className="pointer-events-none absolute right-3 top-2.5 text-xs text-gray-500">días</span>
            </label>
          )}
          <button type="button" onClick={() => onSave(plan, plan === 'free' ? null : days, plan === 'free' ? null : partnerId || null)} disabled={saving || (plan !== 'free' && (days < 1 || days > 3650))} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50">
            {saving ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : 'Aplicar plan'}
          </button>
        </div>
      </div>
    </article>
  );
}

function CouponsSection({ coupons, partners, onChanged, onError }: { coupons: AdminCoupon[]; partners: AdminPartner[]; onChanged: (message: string) => Promise<void>; onError: (message: string) => void }) {
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [discount, setDiscount] = useState(100);
  const [planCode, setPlanCode] = useState('premium');
  const [cycle, setCycle] = useState('mensual');
  const [maxUses, setMaxUses] = useState('1');
  const [expiresAt, setExpiresAt] = useState('');
  const [partnerId, setPartnerId] = useState('');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    onError('');
    try {
      await createAdminCoupon({
        code,
        discountPercent: discount,
        planCode: planCode || null,
        cycle: cycle ? cycle as 'mensual' | 'anual' : null,
        maxUses: maxUses ? Number(maxUses) : null,
        expiresAt: expiresAt ? new Date(expiresAt).toISOString() : null,
        partnerId: partnerId || null,
      });
      setCode('');
      await onChanged(`El cupón fue creado correctamente.`);
    } catch (createError) {
      onError(errorMessage(createError));
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (coupon: AdminCoupon) => {
    setToggling(coupon.id);
    onError('');
    try {
      await toggleAdminCoupon(coupon.id, !coupon.active);
      await onChanged(`El cupón ${coupon.code} fue ${coupon.active ? 'desactivado' : 'activado'}.`);
    } catch (toggleError) {
      onError(errorMessage(toggleError));
    } finally {
      setToggling(null);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-2xl border border-purple-400/20 bg-purple-500/5 p-5">
        <div className="mb-4 flex items-center gap-2"><TicketPercent className="h-5 w-5 text-purple-300" /><h2 className="text-lg font-semibold">Crear cupón</h2></div>
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm text-gray-300">Código<input required minLength={3} maxLength={40} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="CUENTASVIPX" className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">Descuento %<input required type="number" min={1} max={100} value={discount} onChange={(event) => setDiscount(Number(event.target.value))} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">Plan<select value={planCode} onChange={(event) => setPlanCode(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white"><option value="">Todos</option><option value="premium">Premium</option><option value="pro">Pro Anual</option></select></label>
          <label className="text-sm text-gray-300">Ciclo<select value={cycle} onChange={(event) => setCycle(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white"><option value="">Cualquiera</option><option value="mensual">Mensual</option><option value="anual">Anual</option></select></label>
          <label className="text-sm text-gray-300">Máximo de usos<input type="number" min={1} value={maxUses} onChange={(event) => setMaxUses(event.target.value)} placeholder="Sin límite" className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">Vencimiento<input type="datetime-local" value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">Socio asociado<select value={partnerId} onChange={(event) => setPartnerId(event.target.value)} className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white"><option value="">Sin socio</option>{partners.filter((partner) => partner.active).map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}</select></label>
        </div>
        <button disabled={creating} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-purple-600 px-5 py-2.5 font-semibold text-white hover:bg-purple-500 disabled:opacity-50">{creating && <Loader2 className="h-4 w-4 animate-spin" />}Crear cupón</button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Cupones existentes</h2>
        {coupons.map((coupon) => (
          <article key={coupon.id} className="flex flex-col gap-4 rounded-xl border border-white/10 bg-gray-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-lg font-bold text-white">{coupon.code}</span><span className={`rounded-full px-2 py-0.5 text-xs ${coupon.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-gray-700 text-gray-400'}`}>{coupon.active ? 'Activo' : 'Inactivo'}</span><span className="rounded-full bg-purple-500/15 px-2 py-0.5 text-xs text-purple-300">{coupon.discount_percent}%</span></div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-400">
                <span>{coupon.plan_name ?? 'Todos los planes'}</span><span>{coupon.cycle ?? 'Cualquier ciclo'}</span><span>Usos: {coupon.redemption_count}/{coupon.max_redemptions ?? '∞'}</span><span>Vence: {formatDate(coupon.expires_at)}</span>{coupon.partner_name && <span className="font-medium text-amber-300">Socio: {coupon.partner_name}</span>}
              </div>
            </div>
            <button type="button" onClick={() => void toggle(coupon)} disabled={toggling === coupon.id} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${coupon.active ? 'border border-red-400/20 bg-red-500/10 text-red-300 hover:bg-red-500/20' : 'border border-emerald-400/20 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'}`}>{toggling === coupon.id ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : coupon.active ? 'Desactivar' : 'Activar'}</button>
          </article>
        ))}
        {coupons.length === 0 && <div className="rounded-xl border border-white/10 bg-gray-900/60 p-8 text-center text-gray-400">Todavía no hay cupones.</div>}
      </section>
    </div>
  );
}

function PartnersSection({ partners, onChanged, onError }: { partners: AdminPartner[]; onChanged: (message: string) => Promise<void>; onError: (message: string) => void }) {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [creating, setCreating] = useState(false);
  const [toggling, setToggling] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    onError('');
    try {
      await createAdminPartner(name, slug, logoUrl || null);
      setName('');
      setSlug('');
      setLogoUrl('');
      await onChanged('El socio fue registrado correctamente.');
    } catch (createError) {
      onError(errorMessage(createError));
    } finally {
      setCreating(false);
    }
  };

  const toggle = async (partner: AdminPartner) => {
    setToggling(partner.id);
    onError('');
    try {
      await toggleAdminPartner(partner.id, !partner.active);
      await onChanged(`${partner.name} fue ${partner.active ? 'desactivado' : 'activado'}.`);
    } catch (toggleError) {
      onError(errorMessage(toggleError));
    } finally {
      setToggling(null);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={submit} className="rounded-2xl border border-amber-400/20 bg-amber-500/5 p-5">
        <div className="mb-4 flex items-center gap-2"><Handshake className="h-5 w-5 text-amber-300" /><h2 className="text-lg font-semibold">Registrar socio</h2></div>
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-300">Nombre<input required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} placeholder="Cuentasvipx" className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">Identificador<input required minLength={2} maxLength={50} pattern="[a-z0-9][a-z0-9-]+" value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/\s+/g, '-'))} placeholder="cuentasvipx" className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
          <label className="text-sm text-gray-300">URL del logo (opcional)<input type="url" value={logoUrl} onChange={(event) => setLogoUrl(event.target.value)} placeholder="https://..." className="mt-1 w-full rounded-lg border border-white/10 bg-gray-900 px-3 py-2 text-white" /></label>
        </div>
        <button disabled={creating} className="mt-4 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-5 py-2.5 font-semibold text-white hover:bg-amber-500 disabled:opacity-50">{creating && <Loader2 className="h-4 w-4 animate-spin" />}Registrar socio</button>
      </form>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Socios registrados</h2>
        {partners.map((partner) => (
          <article key={partner.id} className="flex flex-col gap-4 rounded-xl border border-white/10 bg-gray-900/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              {partner.logo_url ? <img src={partner.logo_url} alt="" className="h-10 w-10 rounded-lg bg-white object-contain p-1" /> : <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10"><Building2 className="h-5 w-5 text-amber-300" /></div>}
              <div><div className="flex items-center gap-2"><h3 className="font-semibold text-white">{partner.name}</h3><span className={`rounded-full px-2 py-0.5 text-xs ${partner.active ? 'bg-emerald-500/15 text-emerald-300' : 'bg-gray-700 text-gray-400'}`}>{partner.active ? 'Activo' : 'Inactivo'}</span></div><p className="mt-0.5 text-xs text-gray-500">{partner.slug}</p></div>
            </div>
            <button type="button" onClick={() => void toggle(partner)} disabled={toggling === partner.id} className={`rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50 ${partner.active ? 'border border-red-400/20 bg-red-500/10 text-red-300 hover:bg-red-500/20' : 'border border-emerald-400/20 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'}`}>{toggling === partner.id ? <Loader2 className="mx-auto h-4 w-4 animate-spin" /> : partner.active ? 'Desactivar' : 'Activar'}</button>
          </article>
        ))}
      </section>
    </div>
  );
}

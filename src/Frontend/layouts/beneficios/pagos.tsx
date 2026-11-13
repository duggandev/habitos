import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, Crown, Gift, MessageCircle, TicketPercent } from "lucide-react";
import { CuponExitoso } from "../../components/ui/CuponExitoso";
import { useAuth } from "@/Frontend/auth/AuthContext";
import { PlanControl } from "../../../Backend/Controlador/PlanControl";
import type { CuponVerificacionResponse } from "../../../Backend/Dto/CuponDTO";
import { CuponControl } from "../../../Backend/Controlador/CuponControl";

interface PlanInfo {
  code: string;
  name: string;
  price: number;
  period: "monthly" | "annual";
}

const getErrorMessage = (error: unknown, fallback: string) =>
  error instanceof Error ? error.message : fallback;

const CONTACTS = {
  premium: {
    display: "+51 933 826 740",
    whatsapp: "https://wa.me/51933826740",
  },
  cuentasVipX: {
    display: "+51 907 833 602",
    whatsapp: "https://wa.me/51907833602",
  },
} as const;

export default function ProcesoDePago() {
  const navigate = useNavigate();
  const location = useLocation();
  const { getToken } = useAuth();
  const planInfo = useMemo(() => location.state ? (location.state as PlanInfo) : null, [location.state]);
  const [error, setError] = useState("");
  const [planId, setPlanId] = useState<string | null>(null);
  const [cuponCodigo, setCuponCodigo] = useState("");
  const [cuponVerificado, setCuponVerificado] = useState<CuponVerificacionResponse | null>(null);
  const [aplicandoCupon, setAplicandoCupon] = useState(false);
  const [mostrarAnimacion, setMostrarAnimacion] = useState(false);
  const planControl = useMemo(() => new PlanControl(), []);
  const cuponControl = useMemo(() => new CuponControl(), []);

  useEffect(() => {
    const init = async () => {
      if (!location.state || !planInfo) {
        navigate("/perks", { replace: true });
        return;
      }

      try {
        const token = await getToken();
        const planes = await planControl.obtenerPlanes(token);
        const plan = planes.find((item) => item.codigo === planInfo.code);

        if (!plan) {
          setError("No se encontró el plan seleccionado.");
          navigate("/perks", { replace: true });
          return;
        }

        setPlanId(plan.id);
      } catch (loadError) {
        console.error("Error al obtener planes:", loadError);
        setError("No se pudo cargar la información del plan.");
      }
    };

    void init();
  }, [getToken, location.state, navigate, planControl, planInfo]);

  const handleCoupon = async () => {
    if (!cuponCodigo.trim()) {
      setError("Ingresa un código de cupón.");
      return;
    }
    if (!planId) {
      setError("Espera mientras terminamos de cargar el plan.");
      return;
    }

    setAplicandoCupon(true);
    setError("");

    try {
      const token = await getToken();
      const ciclo = planInfo?.period === "annual" ? "anual" : "mensual";
      const verificacion = await cuponControl.verificarCupon(token, {
        codigo: cuponCodigo.trim(),
        id_plan: planId,
        ciclo,
      });

      setCuponVerificado(verificacion);

      if (verificacion.flujo_sugerido === "gratis") {
        await cuponControl.redimirCupon(token, {
          codigo: cuponCodigo.trim(),
          id_plan: planId,
          ciclo,
        });
        setMostrarAnimacion(true);
      }
    } catch (couponError) {
      setError(getErrorMessage(couponError, "Cupón inválido."));
      setCuponVerificado(null);
    } finally {
      setAplicandoCupon(false);
    }
  };

  return (
    <div className="space-y-6">
      {mostrarAnimacion && (
        <CuponExitoso
          esGratis
          onRedirect="/dashboard"
          onFinish={() => setMostrarAnimacion(false)}
        />
      )}

      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => navigate("/perks")}
          aria-label="Volver a beneficios"
          className="rounded-lg border border-white/10 bg-white/5 p-2 text-gray-400 hover:bg-white/10 hover:text-white"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold">Adquirir Premium</h1>
          <p className="text-sm text-gray-400">
            Plan {planInfo?.name} · {planInfo?.period === "annual" ? "Anual" : "Mensual"}
          </p>
          <p className="text-sm font-semibold text-purple-400">
            S/ {planInfo?.price.toFixed(2)}
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-blue-400/30 bg-gradient-to-br from-blue-500/15 to-purple-500/10 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-blue-500/15 p-3">
              <Crown className="h-7 w-7 text-blue-300" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">¿Deseas adquirir Premium?</h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-gray-300">
                Escríbenos al <strong className="text-blue-300">{CONTACTS.premium.display}</strong> para ayudarte con la activación de tu plan.
              </p>
            </div>
          </div>
          <a
            href={CONTACTS.premium.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-500"
          >
            <MessageCircle className="h-5 w-5" />
            Escribir por WhatsApp
          </a>
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-emerald-500/15 to-cyan-500/10 p-6">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-emerald-500/15 p-3">
              <Gift className="h-7 w-7 text-emerald-300" />
            </div>
            <div>
              <div className="mb-2 inline-flex rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                Beneficio exclusivo
              </div>
              <h2 className="text-xl font-bold text-white">Hábitos Premium es completamente gratis para clientes de Cuentasvipx</h2>
              <p className="mt-1 max-w-xl text-sm leading-6 text-gray-300">
                Si eres cliente, escribe al <strong className="text-emerald-300">{CONTACTS.cuentasVipX.display}</strong> para solicitar tu activación sin costo.
              </p>
            </div>
          </div>
          <a
            href={CONTACTS.cuentasVipX.whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-3 font-semibold text-white hover:bg-emerald-500"
          >
            <MessageCircle className="h-5 w-5" />
            Soy cliente
          </a>
        </div>
      </section>

      <section className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
          <div className="mb-4 flex items-center gap-2">
            <TicketPercent className="h-5 w-5 text-purple-400" />
            <h2 className="text-lg font-semibold">¿Tienes un cupón?</h2>
          </div>

          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                placeholder="Ingresa tu código de cupón"
                value={cuponCodigo}
                onChange={(event) => {
                  setCuponCodigo(event.target.value.toUpperCase());
                  setCuponVerificado(null);
                  setError("");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") void handleCoupon();
                }}
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-white/5 px-4 py-2 text-white placeholder:text-gray-400"
              />
              <button
                type="button"
                onClick={() => void handleCoupon()}
                disabled={aplicandoCupon || !planId}
                className="rounded-lg bg-purple-600 px-6 py-2 font-medium text-white hover:bg-purple-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {aplicandoCupon ? "Verificando..." : "Aplicar"}
              </button>
            </div>

            {error && (
              <p className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-300">
                {error}
              </p>
            )}

            {cuponVerificado && (
              <div className="rounded-lg border border-green-500/30 bg-green-500/10 p-4 text-green-300">
                <p className="font-medium">¡Cupón aplicado!</p>
                <p className="mt-1 text-sm">
                  {cuponVerificado.es_gratis
                    ? "Tu plan gratuito está siendo activado."
                    : `Descuento del ${cuponVerificado.valor}% aplicado.`}
                </p>
                <p className="mt-2 text-sm">
                  Precio final:{" "}
                  <span className="font-semibold">S/ {cuponVerificado.precio_final.toFixed(2)}</span>
                  {!cuponVerificado.es_gratis && (
                    <span className="ml-2 text-gray-400 line-through">
                      S/ {cuponVerificado.precio_original.toFixed(2)}
                    </span>
                  )}
                </p>
                {!cuponVerificado.es_gratis && (
                  <p className="mt-2 text-xs text-green-200/80">
                    Al escribirnos, menciona este código para conservar el descuento.
                  </p>
                )}
              </div>
            )}
          </div>
      </section>
    </div>
  );
}

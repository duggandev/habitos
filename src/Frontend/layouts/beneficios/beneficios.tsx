import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/Frontend/auth/AuthContext";
import {
  Gift,
  Crown,
  Star,
  Info,
} from "lucide-react";
import { FeatureDisplay, type Feature } from "./FeatureDisplay";
import { PlanControl } from "../../../Backend/Controlador/PlanControl";
import { PlanDTO, SuscripcionDTO } from "../../../Backend/Dto/PlanDTO";
import { PlanListDTO } from "../../../Backend/Dto/PlanListDTO";

/* ------------------ Tipos y helpers ------------------ */
type Period = "monthly" | "annual";
type PlanCode = "free" | "premium" | "pro";

interface PlanUIConfig {
  color: "emerald" | "blue" | "purple";
  name: string;
  desc: string;
  features: (string | Feature)[];
  period: Period;
}

const PLAN_UI_CONFIG: Record<PlanCode, PlanUIConfig> = {
  free: {
    color: "emerald",
    name: "Free",
    desc: "Para comenzar tu viaje de hábitos.",
    period: "monthly",
    features: [
      "Seguimiento de hasta 3 hábitos",
      "Estadísticas básicas",
      "Recordatorios diarios",
      "Soporte por email",
    ],
  },
  premium: {
    color: "blue",
    name: "Premium",
    desc: "Hábitos ilimitados y funciones grupales.",
    period: "monthly",
    features: [
      "Seguimiento ilimitado de hábitos",
      "Estadísticas avanzadas",
      "Hábitos grupales",
      "Coaching IA",
      "Soporte prioritario",
      {
        text: "Exportación de datos",
        badge: "Disponible pronto"
      },
    ],
  },
  pro: {
    color: "purple",
    name: "Pro Anual",
    desc: "Todas las funciones con facturación anual.",
    period: "annual",
    features: [
      "Seguimiento ilimitado de hábitos",
      "Estadísticas avanzadas",
      "Hábitos grupales",
      "Coaching IA",
      "Facturación anual con ahorro",
      "Soporte prioritario",
    ],
  },
};

const colorClasses = (c: PlanUIConfig["color"]) => {
  switch (c) {
    case "emerald":
      return {
        text: "text-emerald-300",
        badge: "text-emerald-300",
        btn: "bg-emerald-600 hover:bg-emerald-700",
      };
    case "blue":
      return {
        text: "text-blue-300",
        badge: "text-blue-300",
        btn: "bg-blue-600 hover:bg-blue-700",
      };
    case "purple":
      return {
        text: "text-purple-300",
        badge: "text-purple-300",
        btn: "bg-purple-600 hover:bg-purple-700",
      };
  }
};

const Badge = ({ children }: { children: React.ReactNode }) => (
  <span className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-xs text-gray-300">
    {children}
  </span>
);

/* ------------------ Componente principal ------------------ */

const Beneficios: React.FC = () => {
  const navigate = useNavigate();
  const [currentSuscripcion, setCurrentSuscripcion] = useState<SuscripcionDTO | null>(null);
  const [availablePlans, setAvailablePlans] = useState<PlanListDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const planControl = useMemo(() => new PlanControl(), []);

  const { getToken } = useAuth();

  useEffect(() => {
    const cargarSuscripcion = async () => {
      try {
        setLoading(true);
        const token = await getToken();
        const [suscripcion, plans] = await Promise.all([
          planControl.obtenerSuscripcionActual(token),
          planControl.obtenerPlanes(token),
        ]);
        setCurrentSuscripcion(suscripcion);
        setAvailablePlans(plans);
        setError(null);
      } catch (err) {
        console.error('Error al cargar suscripción:', err);
        setError("Error al cargar la información del plan");
      } finally {
        setLoading(false);
      }
    };
    cargarSuscripcion();
  }, [getToken, planControl]);

  if (loading) {
    return (
      <div className="space-y-8 animate-pulse">
        {/* Header Skeleton */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="h-5 w-5 rounded bg-gray-700" />
            <div className="h-8 w-32 rounded bg-gray-700" />
          </div>
          <div className="flex items-center gap-2">
            <div className="h-8 w-40 rounded bg-gray-700" />
          </div>
        </div>

        {/* Current Plan Skeleton */}
        <div className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-3 w-full">
              <div className="flex items-center gap-2">
                <div className="h-6 w-32 rounded bg-gray-700" />
                <div className="h-6 w-24 rounded bg-gray-700" />
              </div>
              <div className="h-4 w-3/4 rounded bg-gray-700" />
            </div>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[...Array(6)].map((_, i) => (
              <div key={i} className="flex items-center gap-2">
                <div className="h-4 w-4 rounded bg-gray-700" />
                <div className="h-4 w-full rounded bg-gray-700" />
              </div>
            ))}
          </div>
        </div>

        {/* Upgrades Skeleton */}
        <div className="space-y-4">
          <div className="h-6 w-40 rounded bg-gray-700" />
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {[...Array(2)].map((_, i) => (
              <div key={i} className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
                <div className="space-y-4">
                  <div>
                    <div className="h-6 w-32 rounded bg-gray-700 mb-2" />
                    <div className="h-4 w-3/4 rounded bg-gray-700" />
                  </div>
                  <div className="space-y-3">
                    {[...Array(4)].map((_, j) => (
                      <div key={j} className="flex items-center gap-2">
                        <div className="h-4 w-4 rounded bg-gray-700" />
                        <div className="h-4 w-full rounded bg-gray-700" />
                      </div>
                    ))}
                  </div>
                  <div className="h-10 w-full rounded bg-gray-700" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Comparison Table Skeleton */}
        <div className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
          <div className="mb-3 flex items-center gap-2">
            <div className="h-4 w-4 rounded bg-gray-700" />
            <div className="h-5 w-48 rounded bg-gray-700" />
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="space-y-3">
                <div className="flex items-center gap-2">
                  <div className="h-5 w-5 rounded bg-gray-700" />
                  <div className="h-5 w-24 rounded bg-gray-700" />
                </div>
                <div className="space-y-2">
                  {[...Array(6)].map((_, j) => (
                    <div key={j} className="flex items-center gap-2">
                      <div className="h-4 w-4 rounded bg-gray-700" />
                      <div className="h-4 w-full rounded bg-gray-700" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }
  
  if (error || !currentSuscripcion)
    return (
      <div className="text-red-500">
        Error: {error || "No se pudo cargar la información del plan"}
      </div>
    );

  const serverPlan: PlanDTO = currentSuscripcion.plan;
  const effectiveCode: PlanCode = isPlanCode(serverPlan.codigo) ? serverPlan.codigo : "free";
  const effectiveName = serverPlan.nombre;
  const currentUI = PLAN_UI_CONFIG[effectiveCode];
  const getUpgradeCodes = (code: PlanCode): PlanCode[] =>
    code === "free" ? ["premium", "pro"] : code === "premium" ? ["pro"] : [];

  const upgradeCodes = getUpgradeCodes(effectiveCode);

  const upgrades = upgradeCodes.flatMap((code) => {
    const plan = availablePlans.find((item) => item.codigo === code);
    return plan ? [{ code, name: plan.nombre, price: plan.precio_centavos / 100, ui: PLAN_UI_CONFIG[code] }] : [];
  });

  const handleUpgrade = (code: PlanCode, name: string, price: number) => {
    const planUI = PLAN_UI_CONFIG[code];
    const planInfo = {
      code,
      name,
      price,
      period: planUI.period,
    };
    
    // Usar replace: false para mantener la historia de navegación
    navigate("/perks/payment", { 
      state: planInfo,
      replace: false
    });
  };


  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gift className="h-5 w-5 text-blue-400" />
          <h1 className="text-3xl font-extrabold tracking-tight">Beneficios</h1>
        </div>

  
      </div>

      {/* Tu plan actual */}
      <section className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2">
              <h2 className="text-lg font-semibold">Tu plan actual</h2>
              <Badge>Plan {effectiveName}</Badge>
              {currentSuscripcion.socio && <Badge>Por {currentSuscripcion.socio.nombre}</Badge>}
            </div>
            <p className="text-gray-400">{currentUI.desc}</p>
            {currentSuscripcion.socio && (
              <p className="text-sm font-medium text-amber-300">
                Beneficio otorgado por {currentSuscripcion.socio.nombre}
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {currentUI.features.map((feature, i) => (
            <FeatureDisplay key={i} feature={feature} />
          ))}
        </div>
      </section>

      {/* Upgrades disponibles */}
      <section className="space-y-4">
        <h3 className="text-lg font-semibold">Mejorar tu plan</h3>

        {upgrades.length === 0 ? (
          <div className="rounded-2xl border border-purple-400/20 bg-purple-500/10 p-4 text-purple-200">
            Ya estás en el plan más alto. ¡Gracias por apoyar el proyecto! 💜
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {upgrades.map(({ code, name, price, ui }) => (
              <div key={code} className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
                <div className="space-y-4">
                  <div>
                    <h3 className="text-lg font-semibold">{name}</h3>
                    <p className="text-sm text-gray-400">{ui.desc}</p>
                  </div>

                  <div className="space-y-2">
                    {ui.features.map((feature, i) => (
                      <FeatureDisplay key={i} feature={feature} />
                    ))}
                  </div>

                  <div className="pt-2">
                    <button
                      onClick={() => handleUpgrade(code, name, price)}
                      className={`w-full rounded-lg px-4 py-2 font-semibold text-white ${
                        code === "pro"
                          ? "bg-purple-600 hover:bg-purple-700"
                          : "bg-blue-600 hover:bg-blue-700"
                      }`}
                    >
                      Actualizar por S/. {price.toFixed(2)} {ui.period === "annual" ? "al año" : "al mes"}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Comparador */}
      <section className="rounded-2xl border border-white/10 bg-gray-900/60 p-5">
        <div className="mb-3 flex items-center gap-2">
          <Info className="h-4 w-4 text-gray-300" />
          <h4 className="text-base font-semibold">¿Qué incluye cada plan?</h4>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(Object.entries(PLAN_UI_CONFIG) as [PlanCode, PlanUIConfig][]).map(
            ([code, ui]) => {
              const colors = colorClasses(ui.color);
              return (
                <div key={code} className="space-y-3">
                  <div className="flex items-center gap-2">
                    {code === "pro" ? (
                      <Crown className={`h-5 w-5 ${colors.text}`} />
                    ) : (
                      <Star className={`h-5 w-5 ${colors.text}`} />
                    )}
                    <h5 className={`font-semibold ${colors.text}`}>
                      {ui.name}
                    </h5>
                  </div>
                  <div className="space-y-2">
                    {ui.features.map((feature, i) => (
                      <FeatureDisplay 
                        key={i} 
                        feature={feature} 
                        textColor="text-gray-400" 
                        checkColor="text-gray-500" 
                      />
                    ))}
                  </div>
                </div>
              );
            }
          )}
        </div>
      </section>
    </div>
  );
};

function isPlanCode(code: string): code is PlanCode {
  return code in PLAN_UI_CONFIG;
}

export default Beneficios;

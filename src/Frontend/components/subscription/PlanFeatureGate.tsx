import React from 'react';
import { Lock, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getPlanCapabilities, type PlanCapabilities } from '@/lib/planAccess';
import { useSubscription } from '@/Frontend/layouts/state/SubscriptionContext';

type Capability = keyof Pick<PlanCapabilities, 'canUseGroups' | 'canUseAdvancedReports' | 'canUseCoach'>;

interface PlanFeatureGateProps {
  capability: Capability;
  title: string;
  description: string;
  unlockLabel?: string;
  preview?: React.ReactNode;
  children: React.ReactNode;
}

export default function PlanFeatureGate({ capability, title, description, unlockLabel = 'Ver planes disponibles', preview, children }: PlanFeatureGateProps) {
  const navigate = useNavigate();
  const { subscription, isLoading } = useSubscription();

  if (isLoading) {
    return (
      <div className="flex min-h-64 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  if (!getPlanCapabilities(subscription?.plan)[capability]) {
    if (preview) {
      return (
        <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-gray-950">
          <div aria-hidden="true" className="pointer-events-none select-none opacity-70 blur-[0.8px]">
            {preview}
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-gray-950/5 via-gray-950/55 to-gray-950" />
          <div className="absolute inset-x-4 top-20 z-10 mx-auto max-w-xl rounded-2xl border border-amber-400/30 bg-gray-950/90 p-6 text-center shadow-2xl shadow-black/50 backdrop-blur-md sm:inset-x-8 sm:p-8">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-amber-400/30 bg-amber-500/10">
              <Lock className="h-6 w-6 text-amber-300" />
            </div>
            <div className="mt-3 text-xs font-bold uppercase tracking-[0.2em] text-amber-300">Vista previa</div>
            <h1 className="mt-2 text-2xl font-bold text-white">{title}</h1>
            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-gray-300">{description}</p>
            <button
              type="button"
              onClick={() => navigate('/perks')}
              className="mt-5 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
            >
              {unlockLabel}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="rounded-2xl border border-amber-400/20 bg-amber-500/10 p-8 text-center">
        <Lock className="mx-auto h-10 w-10 text-amber-300" />
        <h1 className="mt-4 text-2xl font-bold text-white">{title}</h1>
        <p className="mx-auto mt-2 max-w-lg text-gray-300">{description}</p>
        <button
          type="button"
          onClick={() => navigate('/perks')}
          className="mt-6 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700"
        >
          Ver planes disponibles
        </button>
      </div>
    );
  }

  return <>{children}</>;
}

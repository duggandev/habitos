export interface PlanEntitlements {
  codigo: string;
  max_habitos: number | null;
  permite_grupos: boolean;
  reportes_avanzados: boolean;
  acceso_coach: boolean;
}

export interface PlanCapabilities {
  hasUnlimitedHabits: boolean;
  canUseGroups: boolean;
  canUseAdvancedReports: boolean;
  canUseCoach: boolean;
}

export function getPlanCapabilities(plan?: PlanEntitlements | null): PlanCapabilities {
  return {
    hasUnlimitedHabits: plan?.max_habitos === null,
    canUseGroups: plan?.permite_grupos === true,
    canUseAdvancedReports: plan?.reportes_avanzados === true,
    canUseCoach: plan?.acceso_coach === true,
  };
}

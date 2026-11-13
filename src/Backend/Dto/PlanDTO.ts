export interface PlanDTO {
    id: string;
    codigo: string;
    nombre: string;
    precio_centavos: number;
    moneda: string;
    max_habitos: number | null;
    permite_grupos: boolean;
    reportes_avanzados: boolean;
    acceso_coach: boolean;
}

export interface SuscripcionDTO {
    id: string;
    plan: PlanDTO;
    estado: string;
    ciclo: string;
    es_actual: boolean;
    periodo_inicio: string;
    periodo_fin: string;
    origen: 'direct' | 'partner' | 'coupon' | 'admin';
    socio: {
        id: string;
        nombre: string;
        slug: string;
        logo_url: string | null;
    } | null;
}

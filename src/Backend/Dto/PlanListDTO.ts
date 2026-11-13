export interface PlanListDTO {
    id: string;
    codigo: string;
    nombre: string;
    precio_centavos: number;
    moneda: string;
    max_habitos: number | null;
    permite_grupos: boolean;
    reportes_avanzados: boolean;
    acceso_coach: boolean;
    descripcion: string;
}

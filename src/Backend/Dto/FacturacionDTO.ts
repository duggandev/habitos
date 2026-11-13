
export interface PlanDTO {
	codigo: string;
	max_habitos: number | null;
	moneda: string;
	nombre: string;
	permite_grupos: boolean;
	precio_centavos: number;
}

export interface SuscripcionDTO {
	ciclo: string;
	estado: string;
	id: string;
	periodo_fin: string | null;
	periodo_inicio: string | null;
	origen: string;
	entidad: string | null;
}

export interface PagoDTO {
	id: string;
	tipo: string;
	descripcion: string;
	estado: string;
	fecha_pago: string;
	periodo_fin: string | null;
	moneda: string;
	monto_centavos: number;
	plan: string;
	codigo_plan: string;
	origen: string;
	entidad: string | null;
	cupon: string | null;
}

export interface ResumenUsoDTO {
	habitos_activos: number;
	habitos_archivados: number;
	habitos_grupales: number;
	grupos: number;
	registros_periodo: number;
	periodo_inicio: string;
	periodo_fin: string;
}

export interface FacturacionDTO {
	historial_pagos: PagoDTO[];
	plan: PlanDTO;
	suscripcion: SuscripcionDTO;
	resumen_uso: ResumenUsoDTO;
}

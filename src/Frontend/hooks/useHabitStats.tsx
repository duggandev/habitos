import { useState, useEffect } from "react";
import { useAuth } from "@/Frontend/auth/AuthContext";
import { getHabitStatsData } from "@/lib/analytics";

export interface Estadisticas {
  tasa_exito: number;
  total_exitos: number;
  total_fallos: number;
  total_registros: number;
}

export interface Racha {
  actual: number;
  mejor: number;
}

export interface RegistroReciente {
  id: string;
  estado: "exito" | "fallo";
  fecha: string;
  comentario?: string;
}

export interface Grupo {
  id: string;
  nombre: string;
}

export interface Habito {
  id: string;
  titulo: string;
  tipo: "hacer" | "dejar";
  archivado: boolean;
  es_grupal: boolean;
  estadisticas: Estadisticas;
  rachas: Racha;
  registros_recientes: RegistroReciente[];
  grupo?: Grupo;
}

export interface ResumenGeneral {
  total_habitos: number;
  habitos_activos_con_racha: number;
  estadisticas: {
    total_registros: number;
    total_exitos: number;
    total_fallos: number;
    tasa_exito_promedio: number;
  };
}

export interface HabitStatsResponse {
  habitos: Habito[];
  resumen_general: ResumenGeneral;
}

export type HabitoDetalleResponse = Habito;

export const useHabitStats = () => {
  const { getToken } = useAuth();
  const [data, setData] = useState<HabitStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHabitStats = async () => {
      try {
        setLoading(true);
        setError(null);
        await getToken();
        const result = await getHabitStatsData();
        setData(result);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error desconocido");
      } finally {
        setLoading(false);
      }
    };

    fetchHabitStats();
  }, [getToken]);

  const getHabitoDetail = async (habitoId: string): Promise<HabitoDetalleResponse | null> => {
    try {
      await getToken();
      const result = await getHabitStatsData();
      return result.habitos.find((habito) => habito.id === habitoId) ?? null;
    } catch (err) {
      console.error("Error fetching habit detail:", err);
      return null;
    }
  };

  return { data, loading, error, getHabitoDetail };
};

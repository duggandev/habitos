import { useState, useEffect } from "react";
import { useAuth } from "@/Frontend/auth/AuthContext";
import { getHeatmapData } from "@/lib/analytics";

interface Day {
  date: string;
  day_of_week: number;
  value: string;
  in_range: boolean;
}

interface Week {
  days: Day[];
  week_index: number;
}

interface Estadisticas {
  dias_con_actividad: number;
  mejor_dia: string;
  porcentaje_actividad: number;
  promedio_diario: string;
  total_dias: number;
  total_exitos: string;
}

interface ActivityHeatmapData {
  estadisticas: Estadisticas;
  heatmap: Week[];
  periodo_semanas: number;
  rango_fechas: {
    inicio: string;
    fin: string;
  };
}

export const useActivityHeatmap = () => {
  const { getToken } = useAuth();
  const [data, setData] = useState<ActivityHeatmapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchHeatmapData = async () => {
      try {
        setLoading(true);
        await getToken();
        const result = await getHeatmapData();
        setData(result);
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Error al cargar el mapa de actividad");
        setData(null);
      } finally {
        setLoading(false);
      }
    };

    fetchHeatmapData();
  }, [getToken]);

  return { data, loading, error };
};

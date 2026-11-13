import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/Frontend/auth/AuthContext';
import { GrupoControl } from '../../../Backend/Controlador/GrupoControl';
import { GrupoRespuestaDTO } from '../../../Backend/Dto/GrupoDTO';
import { Users, Plus, Loader2, UserPlus } from 'lucide-react';

interface MisGruposProps {
  onCreateGroup?: () => void;
}

const MisGrupos: React.FC<MisGruposProps> = ({ onCreateGroup }) => {
  const navigate = useNavigate();
  const { getToken } = useAuth();
  const grupoControl = useMemo(() => new GrupoControl(), []);
  
  const [grupos, setGrupos] = useState<GrupoRespuestaDTO[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load user's groups
  useEffect(() => {
    const cargarGrupos = async () => {
      try {
        setIsLoading(true);
        const authToken = await getToken();
        if (!authToken) {
          setError('No hay token de autenticación. Por favor, inicia sesión.');
          setIsLoading(false);
          return;
        }

        const data = await grupoControl.obtenerGrupos(authToken);
        setGrupos(data);
      } catch (error) {
        console.error('Error al cargar grupos:', error);
        setError(error instanceof Error ? error.message : 'Error al cargar los grupos');
      } finally {
        setIsLoading(false);
      }
    };

    cargarGrupos();
  }, [getToken, grupoControl]);

  const handleViewGroup = (id: string) => {
    navigate(`/dashboard/grupal/${id}`);
  };

  const handleCreateGroup = () => {
    if (onCreateGroup) {
      onCreateGroup();
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-8">
        <Loader2 className="h-8 w-8 animate-spin text-emerald-400" />
        <p className="mt-2 text-sm text-gray-400">Cargando tus grupos...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-4">
        <p className="text-red-300">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="flex items-center gap-2 text-xl font-bold text-gray-100">
          <Users className="h-5 w-5 text-emerald-400" />
          Mis Grupos
        </h2>
        <button
          onClick={handleCreateGroup}
          className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 font-medium text-white transition-colors hover:bg-emerald-700"
        >
          <Plus className="h-4 w-4" />
          <span>Crear Grupo</span>
        </button>
      </div>

      {grupos.length === 0 ? (
        <div className="flex min-h-64 flex-col items-center justify-center rounded-xl border border-white/10 bg-gray-900/70 p-8 text-center shadow-sm">
          <div className="flex justify-center mb-4">
            <div className="rounded-full bg-emerald-500/10 p-3 ring-1 ring-emerald-500/20">
              <UserPlus className="h-8 w-8 text-emerald-400" />
            </div>
          </div>
          <h3 className="mb-2 text-lg font-semibold text-gray-100">No tienes grupos aún</h3>
          <p className="mb-6 text-sm text-gray-400">
            Crea tu primer grupo para comenzar a compartir hábitos con otros.
          </p>
          <button
            onClick={handleCreateGroup}
            className="rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Crear mi primer grupo
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {grupos.map((grupo) => (
            <div
              key={grupo.id}
              onClick={() => handleViewGroup(grupo.id)}
              className="cursor-pointer rounded-xl border border-white/10 bg-gray-900/70 p-5 shadow-sm transition hover:border-emerald-500/30 hover:bg-gray-800/80 hover:shadow-lg"
            >
              <h3 className="text-lg font-semibold text-gray-100">{grupo.nombre}</h3>
              {grupo.descripcion && (
                <p className="mt-1 line-clamp-2 text-sm text-gray-400">{grupo.descripcion}</p>
              )}
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs text-gray-500">
                  Creado el {new Date(grupo.fecha_creacion).toLocaleDateString()}
                </span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewGroup(grupo.id);
                  }}
                  className="text-sm font-medium text-emerald-400 hover:text-emerald-300"
                >
                  Ver detalles
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default MisGrupos;

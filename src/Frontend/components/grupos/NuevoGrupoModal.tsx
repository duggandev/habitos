import React, { useState } from 'react';
import { useAuth } from '@/Frontend/auth/AuthContext';
import { GrupoControl } from '../../../Backend/Controlador/GrupoControl';
import { X, Loader2, Check } from 'lucide-react';

interface NuevoGrupoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (grupoId: string) => void;
}

const NuevoGrupoModal: React.FC<NuevoGrupoModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { getToken } = useAuth();
  const grupoControl = new GrupoControl();
  
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!nombre.trim()) {
      setError('El nombre del grupo es obligatorio');
      return;
    }
    
    try {
      setIsLoading(true);
      setError(null);
      
      const authToken = await getToken();
      if (!authToken) {
        throw new Error('No hay token de autenticación. Por favor, inicia sesión.');
      }

      const grupo = {
        nombre: nombre.trim(),
        descripcion: descripcion.trim() || undefined
      };

      const result = await grupoControl.crearGrupo(grupo, authToken);
      
      setSuccess(true);
      
      // Clear form
      setNombre('');
      setDescripcion('');
      
      // Call callback if provided
      if (onSuccess) {
        setTimeout(() => {
          onSuccess(result.id);
        }, 1500); // Give time for the success message to be shown
      }
    } catch (error) {
      console.error('Error al crear grupo:', error);
      setError(error instanceof Error ? error.message : 'Error al crear el grupo');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-auto bg-black/70 p-4 backdrop-blur-sm">
      <div className="mx-4 w-full max-w-md rounded-xl border border-white/10 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/10 p-4">
          <h2 className="text-lg font-semibold text-gray-100">Crear Nuevo Grupo</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-gray-400 transition-colors hover:bg-gray-800 hover:text-white focus:outline-none"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        
        {success ? (
          <div className="p-6 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/15 ring-1 ring-emerald-500/30">
              <Check className="h-6 w-6 text-emerald-400" />
            </div>
            <h3 className="mb-2 text-lg font-semibold text-gray-100">¡Grupo creado con éxito!</h3>
            <p className="mb-5 text-sm text-gray-400">
              Tu nuevo grupo ha sido creado correctamente.
            </p>
            <button
              onClick={onClose}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700"
            >
              Cerrar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label htmlFor="nombre" className="mb-1 block text-sm font-medium text-gray-300">
                Nombre del grupo *
              </label>
              <input
                type="text"
                id="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-gray-100 placeholder:text-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                placeholder="Ej: Amigos del gimnasio"
                required
                maxLength={50}
              />
            </div>
            
            <div>
              <label htmlFor="descripcion" className="mb-1 block text-sm font-medium text-gray-300">
                Descripción (opcional)
              </label>
              <textarea
                id="descripcion"
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                rows={3}
                className="w-full resize-none rounded-lg border border-white/10 bg-gray-800 px-3 py-2 text-gray-100 placeholder:text-gray-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                placeholder="Una breve descripción del propósito del grupo"
                maxLength={200}
              />
              <p className="mt-1 text-xs text-gray-500">
                {descripcion.length}/200 caracteres
              </p>
            </div>
            
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3">
                <p className="text-sm text-red-300">{error}</p>
              </div>
            )}
            
            <div className="flex justify-end space-x-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-white/10 bg-gray-800 px-4 py-2 text-gray-300 transition-colors hover:bg-gray-700 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={isLoading || !nombre.trim()}
                className="flex items-center gap-1 rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Creando...</span>
                  </>
                ) : (
                  <span>Crear Grupo</span>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default NuevoGrupoModal;

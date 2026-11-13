import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import MisGrupos from '../../components/grupos/MisGrupos';
import NuevoGrupoModal from '../../components/grupos/NuevoGrupoModal';
import { Users, UserPlus } from 'lucide-react';

const GruposPage: React.FC = () => {
  const navigate = useNavigate();
  const [showCreateModal, setShowCreateModal] = useState(false);

  const handleOpenCreateModal = () => {
    setShowCreateModal(true);
  };

  const handleCloseCreateModal = () => {
    setShowCreateModal(false);
  };

  const handleGroupCreated = (grupoId: string) => {
    setShowCreateModal(false);
    // Navigate to the new group
    navigate(`/dashboard/grupal/${grupoId}`);
  };

  return (
    <div className="container mx-auto px-4 py-6 text-gray-100">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-100">
          <Users className="h-6 w-6 text-emerald-400" />
          Grupos
        </h1>
        <p className="mt-1 text-gray-400">
          Gestiona tus grupos y comparte hábitos con otras personas.
        </p>
      </div>

      {/* Invitar con link */}
      <div className="mb-6 flex flex-col justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 md:flex-row md:items-center">
        <div className="flex items-start md:items-center gap-3">
          <div className="rounded-full bg-emerald-500/15 p-2">
            <UserPlus className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h3 className="font-medium text-emerald-300">Invitar a un grupo</h3>
            <p className="text-sm text-gray-400">
              Puedes invitar a otras personas a tus grupos desde la página de detalles del grupo.
            </p>
          </div>
        </div>
        <button 
          onClick={() => navigate('/home')}
          className="mt-3 self-start rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white transition-colors hover:bg-emerald-700 md:mt-0 md:self-center"
        >
          Ver mis hábitos
        </button>
      </div>

      {/* Lista de grupos */}
      <MisGrupos onCreateGroup={handleOpenCreateModal} />

      {/* Modal de crear grupo */}
      {showCreateModal && (
        <NuevoGrupoModal 
          isOpen={showCreateModal}
          onClose={handleCloseCreateModal}
          onSuccess={handleGroupCreated}
        />
      )}
    </div>
  );
};

export default GruposPage;

import { Plus, UserPlus, Users } from 'lucide-react';

const sampleGroups = [
  {
    id: 'preview-fitness',
    name: 'Reto bienestar',
    description: 'Hábitos diarios de ejercicio, descanso y alimentación saludable.',
    createdAt: '05/10/2026',
  },
  {
    id: 'preview-reading',
    name: 'Club de lectura',
    description: 'Leemos 20 minutos al día y compartimos nuestro progreso semanal.',
    createdAt: '18/10/2026',
  },
  {
    id: 'preview-team',
    name: 'Equipo productivo',
    description: 'Rutinas de enfoque y organización para cumplir nuestras metas.',
    createdAt: '02/11/2026',
  },
];

export default function GroupsLockedPreview() {
  return (
    <div className="container mx-auto px-4 py-6">
      <div className="mb-6">
        <h1 className="flex items-center gap-2 text-2xl font-bold text-gray-100">
          <Users className="h-6 w-6 text-emerald-400" />
          Grupos
        </h1>
        <p className="mt-1 text-gray-400">
          Gestiona tus grupos y comparte hábitos con otras personas.
        </p>
      </div>

      <div className="mb-6 flex flex-col justify-between rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-4 md:flex-row md:items-center">
        <div className="flex items-start gap-3 md:items-center">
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
        <button type="button" className="mt-3 self-start rounded-lg bg-emerald-600 px-4 py-2 text-white md:mt-0 md:self-center">
          Ver mis hábitos
        </button>
      </div>

      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-100">
            <Users className="h-5 w-5 text-emerald-400" />
            Mis Grupos
          </h2>
          <button type="button" className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-2 text-white">
            <Plus className="h-4 w-4" />
            <span>Crear Grupo</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sampleGroups.map((group) => (
            <article key={group.id} className="rounded-lg border border-white/10 bg-gray-900/70 p-5 shadow-sm">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10">
                <Users className="h-5 w-5 text-emerald-400" />
              </div>
              <h3 className="text-lg font-medium text-gray-100">{group.name}</h3>
              <p className="mt-1 min-h-10 text-sm text-gray-400">{group.description}</p>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4">
                <span className="text-xs text-gray-500">Creado el {group.createdAt}</span>
                <button type="button" className="text-sm text-emerald-400">Ver detalles</button>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

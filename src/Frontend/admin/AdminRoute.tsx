import { Loader2, ShieldX } from 'lucide-react';
import { useAdminAccess } from './AdminContext';

export default function AdminRoute({ children }: { children: React.ReactNode }) {
  const { isAdmin, isLoading } = useAdminAccess();

  if (isLoading) {
    return <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-blue-400" /></div>;
  }

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-red-400/20 bg-red-500/10 p-8 text-center">
        <ShieldX className="mx-auto h-10 w-10 text-red-300" />
        <h1 className="mt-4 text-2xl font-bold text-white">Acceso denegado</h1>
        <p className="mt-2 text-gray-300">Esta sección está disponible únicamente para el administrador.</p>
      </div>
    );
  }

  return <>{children}</>;
}

import React from "react";
import { SignedIn, useAuth } from "@/Frontend/auth/AuthContext";

import { Header } from "../../landing/Header";
import { Hero } from "../../landing/Hero";
import { Features } from "../../landing/Features";
import { About } from "../../landing/About";
import { Descargas } from "../../landing/Descargas";
import { FAQ } from "../../landing/FAQ";
import { Footer } from "../../landing/Footer";
import { Auth } from "../../Frontend/pages/Auth";
import ErrorView from "../components/Error/ErrorView";
import ClearCache from "../components/ui/ClearCache";

import MainLayout from "../layouts/MainLayout";
import { HabitsProvider } from "../layouts/state/HabitsContext";
import { SubscriptionProvider } from "../layouts/state/SubscriptionContext";
import { Route, Routes } from "react-router-dom";
import PlanFeatureGate from "../components/subscription/PlanFeatureGate";
import ReportsLockedPreview from "../layouts/reportes/ReportsLockedPreview";
import GroupsLockedPreview from "../pages/grupos/GroupsLockedPreview";
import { AdminProvider } from "../admin/AdminContext";
import AdminRoute from "../admin/AdminRoute";

// Cada pantalla protegida se descarga solo cuando el usuario visita su ruta.
// Esto evita incluir dashboard, reportes, pagos, grupos y administracion en el
// JavaScript inicial de la landing.
const Inicio = React.lazy(() => import("../layouts/inicio/inicio"));
const Dashboard = React.lazy(() => import("../layouts/dashboard/Dashboard"));
const Reportes = React.lazy(() => import("../layouts/reportes/reportes"));
const Beneficios = React.lazy(() => import("../layouts/beneficios/beneficios"));
const SettingsPage = React.lazy(() => import("../layouts/ajustes/ajustes"));
const NuevaActividadModal = React.lazy(() => import("../components/modals/NuevaActividadModal"));
const NuevoHabitoGrupal = React.lazy(() => import("../components/modals/NuevoHabitoGrupal"));
const JoinGroupInvitation = React.lazy(() => import("../components/modals/JoinGroupInvitation"));
const HabitoGrupalDetalle = React.lazy(() => import("../components/habits/HabitoGrupalDetalle"));
const GrupoDetalle = React.lazy(() => import("../pages/grupos/GrupoDetalle"));
const GruposPage = React.lazy(() => import("../pages/grupos/GruposPage"));
const HabitDetailView = React.lazy(() => import("../layouts/inicio/detalles"));
const ProcesoDePago = React.lazy(() => import("../layouts/beneficios/pagos"));
const SearchResults = React.lazy(() => import("../pages/SearchResults"));
const Facturacion = React.lazy(() => import("../layouts/facturacion/Facturacion"));
const AdminPage = React.lazy(() => import("../admin/AdminPage"));


// ---------- Landing ----------
const LandingPage = () => {
  const [showLoginModal, setShowLoginModal] = React.useState(false);
  const [showRegisterModal, setShowRegisterModal] = React.useState(false);

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 transition-colors">
      <Header
        onLoginClick={() => setShowLoginModal(true)}
        onRegisterClick={() => setShowRegisterModal(true)}
      />
      <Hero onRegisterClick={() => setShowRegisterModal(true)} />
      <Features />
      <Descargas />
      <About />
      <FAQ />
      <Footer />

      {showLoginModal && <Auth mode="signIn" onClose={() => setShowLoginModal(false)} />}
      {showRegisterModal && <Auth mode="signUp" onClose={() => setShowRegisterModal(false)} />}
    </div>
  );
};

// ---------- Protected Wrapper (con provider + layout) ----------
const ProtectedLayout = ({ children }: { children: React.ReactNode }) => {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-gray-900 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500" />
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <ErrorView
        title="Acceso denegado"
        message="Necesitas iniciar sesión para acceder a esta página."
        showLoginButton={true}
      />
    );
  }

  return (
    <SignedIn>
      <SubscriptionProvider>
        <HabitsProvider>
          <AdminProvider>
            <MainLayout>{children}</MainLayout>
          </AdminProvider>
        </HabitsProvider>
      </SubscriptionProvider>
    </SignedIn>
  );
};

// ---------- Rutas ----------
const AppRoutes = () => {
  const { isSignedIn } = useAuth();

  return (
    <Routes>
      <Route
        path="/"
        element={
          isSignedIn ? (
            <ProtectedLayout>
              <Dashboard />
            </ProtectedLayout>
          ) : (
            <LandingPage />
          )
        }
      />

      {/* Home (lista) */}
      <Route
        path="/home/*"
        element={
          <ProtectedLayout>
            <Inicio />
          </ProtectedLayout>
        }
      />

      <Route
        path="/search"
        element={
          <ProtectedLayout>
            <SearchResults />
          </ProtectedLayout>
        }
      />

      {/* Detalles del hábito */}
      <Route
        path="/home/habit/:habitId"
        element={
          <ProtectedLayout>
            <HabitDetailView />
          </ProtectedLayout>
        }
      />

      {/* Nueva Actividad (página, no modal) */}
      <Route
        path="/home/nueva"
        element={
          <ProtectedLayout>
            <NuevaActividadModal />
          </ProtectedLayout>
        }
      />
      
      {/* Nuevo Hábito Grupal (página, no modal) */}
      <Route
        path="/home/grupal"
        element={
          <ProtectedLayout>
            <PlanFeatureGate
              capability="canUseGroups"
              title="Hábitos grupales no incluidos"
              description="Los hábitos y grupos compartidos están disponibles en Premium y Pro Anual."
            >
              <NuevoHabitoGrupal onSuccess={() => {}} />
            </PlanFeatureGate>
          </ProtectedLayout>
        }
      />

      {/* Otras secciones protegidas */}
      <Route
        path="/dashboard/*"
        element={
          <ProtectedLayout>
            <Dashboard />
          </ProtectedLayout>
        }
      />
      <Route
        path="/reports"
        element={
          <ProtectedLayout>
            <PlanFeatureGate
              capability="canUseAdvancedReports"
              title="Reportes avanzados no incluidos"
              description="El plan Free conserva las estadísticas básicas del dashboard. Los reportes detallados y el Coach IA están disponibles en Premium y Pro Anual."
              unlockLabel="Desbloquear reportes"
              preview={<ReportsLockedPreview />}
            >
              <Reportes />
            </PlanFeatureGate>
          </ProtectedLayout>
        }
      />
      <Route
        path="/perks/*"
        element={
          <ProtectedLayout>
            <Beneficios />
          </ProtectedLayout>
        }
      />
      <Route
        path="/billing"
        element={
          <ProtectedLayout>
            <Facturacion />
          </ProtectedLayout>
        }
      />
      <Route
        path="/settings/*"
        element={
          <ProtectedLayout>
            <SettingsPage />
          </ProtectedLayout>
        }
      />

      <Route
        path="/admin"
        element={
          <ProtectedLayout>
            <AdminRoute>
              <AdminPage />
            </AdminRoute>
          </ProtectedLayout>
        }
      />

      {/* Rutas de grupos */}
      <Route
        path="/dashboard/grupal"
        element={
          <ProtectedLayout>
            <PlanFeatureGate
              capability="canUseGroups"
              title="Grupos no incluidos"
              description="Actualiza a Premium o Pro Anual para crear grupos y compartir hábitos."
              unlockLabel="Desbloquear grupos"
              preview={<GroupsLockedPreview />}
            >
              <GruposPage />
            </PlanFeatureGate>
          </ProtectedLayout>
        }
      />
      <Route
        path="/dashboard/grupal/:id"
        element={
          <ProtectedLayout>
            <PlanFeatureGate
              capability="canUseGroups"
              title="Grupos no incluidos"
              description="Tu plan actual no permite consultar ni administrar grupos."
            >
              <GrupoDetalle />
            </PlanFeatureGate>
          </ProtectedLayout>
        }
      />
      
      {/* Ruta para detalles de un hábito grupal específico */}
      <Route
        path="/dashboard/grupal/habit/:id"
        element={
          <ProtectedLayout>
            <PlanFeatureGate
              capability="canUseGroups"
              title="Hábitos grupales no incluidos"
              description="Tu plan actual no permite consultar hábitos grupales."
            >
              <HabitoGrupalDetalle />
            </PlanFeatureGate>
          </ProtectedLayout>
        }
      />
      
      <Route
        path="/join-group"
        element={
          <ProtectedLayout>
            <JoinGroupInvitation />
          </ProtectedLayout>
        }
      />

      {/* Ruta de pagos */}
      <Route
        path="/perks/payment"
        element={
          <ProtectedLayout>
            <ProcesoDePago />
          </ProtectedLayout>
        }
      />

      {/* Ruta para limpiar caché - sin protección para que funcione siempre */}
      <Route
        path="/clearcookies"
        element={
          <div className="min-h-screen bg-gray-900">
            <ClearCache />
          </div>
        }
      />

      {/* Página de error para rutas no encontradas */}
      <Route 
        path="*" 
        element={
          <ErrorView 
            title="Página no encontrada"
            message="Lo sentimos, la página que buscas no existe. Puedes volver al inicio o iniciar sesión si aún no lo has hecho."
          />
        } 
      />
    </Routes>
  );
};

export default AppRoutes;

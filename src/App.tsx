import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import { Loader2 } from "lucide-react";

// Carregamento Preguiçoso (Code Splitting) para otimizar o tempo de carregamento inicial
const Login = lazy(() => import("@/pages/Login"));
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Pacientes = lazy(() => import("@/pages/Pacientes"));
const Procedimentos = lazy(() => import("@/pages/Procedimentos"));
const Solicitacoes = lazy(() => import("@/pages/Solicitacoes"));
const FilaRegulacao = lazy(() => import("@/pages/FilaRegulacao"));
const Transferencias = lazy(() => import("@/pages/Transferencias"));
const SolicitacaoViagem = lazy(() => import("@/pages/SolicitacaoViagem"));
const ProgramacaoViagem = lazy(() => import("@/pages/ProgramacaoViagem"));
const Vacinacao = lazy(() => import("@/pages/Vacinacao"));
const Farmacia = lazy(() => import("@/pages/Farmacia"));
const Almoxarifado = lazy(() => import("@/pages/Almoxarifado"));
const Vigilancia = lazy(() => import("@/pages/Vigilancia"));
const PostosSaude = lazy(() => import("@/pages/PostosSaude"));
const ESUS = lazy(() => import("@/pages/ESUS"));
const Relatorios = lazy(() => import("@/pages/Relatorios"));
const Auditoria = lazy(() => import("@/pages/Auditoria"));
const Configuracoes = lazy(() => import("@/pages/Configuracoes"));
const MasterPanel = lazy(() => import("@/pages/MasterPanel"));
const Usuarios = lazy(() => import("@/pages/Usuarios"));
const PoliclinicaRecepcao = lazy(() => import("@/pages/PoliclinicaRecepcao"));
const PoliclinicaTriagem = lazy(() => import("@/pages/PoliclinicaTriagem"));
const PoliclinicaConsulta = lazy(() => import("@/pages/PoliclinicaConsulta"));
const PrimeiroAcesso = lazy(() => import("@/pages/PrimeiroAcesso"));
const PortalTransparencia = lazy(() => import("@/pages/PortalTransparencia"));
const NotFound = lazy(() => import("./pages/NotFound"));

// Componente de carregamento
const LoadingSpinner = () => (
  <div className="flex h-screen w-full items-center justify-center bg-background">
    <Loader2 className="h-10 w-10 animate-spin text-primary opacity-20" />
  </div>
);

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<LoadingSpinner />}>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/" element={<Navigate to="/dashboard" replace />} />

              {/* Primeiro acesso — fora do AppLayout, mas requer autenticação */}
              <Route path="/primeiro-acesso" element={<PrimeiroAcesso />} />

              <Route path="/dashboard" element={<ProtectedRoute><AppLayout><Dashboard /></AppLayout></ProtectedRoute>} />
              <Route path="/pacientes" element={<ProtectedRoute><AppLayout><Pacientes /></AppLayout></ProtectedRoute>} />
              <Route path="/procedimentos" element={<ProtectedRoute><AppLayout><Procedimentos /></AppLayout></ProtectedRoute>} />
              <Route path="/solicitacoes" element={<ProtectedRoute><AppLayout><Solicitacoes /></AppLayout></ProtectedRoute>} />
              <Route path="/fila-regulacao" element={<ProtectedRoute><AppLayout><FilaRegulacao /></AppLayout></ProtectedRoute>} />
              <Route path="/transferencias" element={<ProtectedRoute><AppLayout><Transferencias /></AppLayout></ProtectedRoute>} />
              <Route path="/solicitacao-viagem" element={<ProtectedRoute><AppLayout><SolicitacaoViagem /></AppLayout></ProtectedRoute>} />
              <Route path="/programacao-viagem" element={<ProtectedRoute><AppLayout><ProgramacaoViagem /></AppLayout></ProtectedRoute>} />
              <Route path="/vacinacao" element={<ProtectedRoute><AppLayout><Vacinacao /></AppLayout></ProtectedRoute>} />
              <Route path="/farmacia" element={<ProtectedRoute><AppLayout><Farmacia /></AppLayout></ProtectedRoute>} />
              <Route path="/almoxarifado" element={<ProtectedRoute><AppLayout><Almoxarifado /></AppLayout></ProtectedRoute>} />
              <Route path="/vigilancia" element={<ProtectedRoute><AppLayout><Vigilancia /></AppLayout></ProtectedRoute>} />
              <Route path="/postos" element={<ProtectedRoute requireRole={['master_saas', 'admin_municipal']}><AppLayout><PostosSaude /></AppLayout></ProtectedRoute>} />
              <Route path="/esus" element={<ProtectedRoute><AppLayout><ESUS /></AppLayout></ProtectedRoute>} />
              <Route path="/relatorios" element={<ProtectedRoute><AppLayout><Relatorios /></AppLayout></ProtectedRoute>} />
              <Route path="/auditoria" element={<ProtectedRoute requireRole={['master_saas', 'admin_municipal']}><AppLayout><Auditoria /></AppLayout></ProtectedRoute>} />
              <Route path="/configuracoes" element={<ProtectedRoute><AppLayout><Configuracoes /></AppLayout></ProtectedRoute>} />
              <Route path="/usuarios" element={<ProtectedRoute requireRole={['master_saas', 'admin_municipal']}><AppLayout><Usuarios /></AppLayout></ProtectedRoute>} />
              <Route path="/master" element={<ProtectedRoute requireRole={['master_saas']}><AppLayout><MasterPanel /></AppLayout></ProtectedRoute>} />
              <Route path="/policlinica/recepcao" element={<ProtectedRoute><AppLayout><PoliclinicaRecepcao /></AppLayout></ProtectedRoute>} />
              <Route path="/policlinica/triagem" element={<ProtectedRoute><AppLayout><PoliclinicaTriagem /></AppLayout></ProtectedRoute>} />
              <Route path="/policlinica/consulta" element={<ProtectedRoute><AppLayout><PoliclinicaConsulta /></AppLayout></ProtectedRoute>} />

              {/* Portal da Transparência — rota pública por código IBGE */}
              <Route path="/consulta/:ibge" element={<PortalTransparencia />} />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;


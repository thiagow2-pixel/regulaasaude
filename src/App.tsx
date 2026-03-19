import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import { AppLayout } from "@/components/layout/AppLayout";
import Login from "@/pages/Login";
import Dashboard from "@/pages/Dashboard";
import Pacientes from "@/pages/Pacientes";
import Procedimentos from "@/pages/Procedimentos";
import Solicitacoes from "@/pages/Solicitacoes";
import FilaRegulacao from "@/pages/FilaRegulacao";
import Transferencias from "@/pages/Transferencias";
import SolicitacaoViagem from "@/pages/SolicitacaoViagem";
import ProgramacaoViagem from "@/pages/ProgramacaoViagem";
import Vacinacao from "@/pages/Vacinacao";
import Farmacia from "@/pages/Farmacia";
import Almoxarifado from "@/pages/Almoxarifado";
import Vigilancia from "@/pages/Vigilancia";
import PostosSaude from "@/pages/PostosSaude";
import ESUS from "@/pages/ESUS";
import Relatorios from "@/pages/Relatorios";
import Auditoria from "@/pages/Auditoria";
import Configuracoes from "@/pages/Configuracoes";
import MasterPanel from "@/pages/MasterPanel";
import Usuarios from "@/pages/Usuarios";
import PoliclinicaRecepcao from "@/pages/PoliclinicaRecepcao";
import PoliclinicaTriagem from "@/pages/PoliclinicaTriagem";
import PoliclinicaConsulta from "@/pages/PoliclinicaConsulta";
import PrimeiroAcesso from "@/pages/PrimeiroAcesso";
import PortalTransparencia from "@/pages/PortalTransparencia";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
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
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;


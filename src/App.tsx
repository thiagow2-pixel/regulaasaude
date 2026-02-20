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
import NotFound from "./pages/NotFound";
import { PlaceholderPage } from "@/components/PlaceholderPage";
import {
  Users, Stethoscope, ClipboardList, ListOrdered, ArrowLeftRight,
  Car, MapPin, Syringe, Pill, Package, AlertTriangle, Building2,
  RefreshCw, FileBarChart, History, Settings, Shield
} from "lucide-react";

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

            {/* Protected Routes */}
            <Route path="/dashboard" element={
              <ProtectedRoute>
                <AppLayout><Dashboard /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/pacientes" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Pacientes" description="Cadastro e gestão de pacientes" icon={<Users className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/procedimentos" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Procedimentos" description="Integração SIGTAP" icon={<Stethoscope className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/solicitacoes" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Solicitações de Regulação" icon={<ClipboardList className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/fila-regulacao" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Fila de Regulação" icon={<ListOrdered className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/transferencias" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Transferências" icon={<ArrowLeftRight className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/transporte" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Transporte" icon={<Car className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/viagens" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Programação de Viagem" icon={<MapPin className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/vacinacao" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Vacinação" icon={<Syringe className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/farmacia" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Farmácia" icon={<Pill className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/almoxarifado" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Almoxarifado" icon={<Package className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/vigilancia" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Vigilância Epidemiológica" icon={<AlertTriangle className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/postos" element={
              <ProtectedRoute requireRole={['master_saas', 'admin_municipal']}>
                <AppLayout><PlaceholderPage title="Postos de Saúde" icon={<Building2 className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/esus" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="e-SUS" description="Sincronização de filas" icon={<RefreshCw className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/relatorios" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Relatórios" description="Exportação PDF/Excel" icon={<FileBarChart className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/auditoria" element={
              <ProtectedRoute requireRole={['master_saas', 'admin_municipal']}>
                <AppLayout><PlaceholderPage title="Logs de Auditoria" icon={<History className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/configuracoes" element={
              <ProtectedRoute>
                <AppLayout><PlaceholderPage title="Configurações" icon={<Settings className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />
            <Route path="/master" element={
              <ProtectedRoute requireRole={['master_saas']}>
                <AppLayout><PlaceholderPage title="Painel Master SaaS" description="Gestão de municípios e planos" icon={<Shield className="w-12 h-12" />} /></AppLayout>
              </ProtectedRoute>
            } />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;

import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoadingSpinner } from "@/components/ui/Primitives";
import { LandingPage } from "@/pages/LandingPage";
import { AuthPage } from "@/pages/AuthPage";
import { OnboardingPage } from "@/pages/OnboardingPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { OrganizationProfilePage } from "@/pages/OrganizationProfilePage";
import { DocumentLibraryPage } from "@/pages/DocumentLibraryPage";
import { RFPWorkspacePage } from "@/pages/RFPWorkspacePage";
import { RequirementExplorerPage } from "@/pages/RequirementExplorerPage";
import { CompliancePage } from "@/pages/CompliancePage";
import { ProposalWorkspacePage } from "@/pages/ProposalWorkspacePage";
import { ProposalEditorPage } from "@/pages/ProposalEditorPage";
import { ReadinessPage } from "@/pages/ReadinessPage";
import { TeamPage } from "@/pages/TeamPage";
import { TasksPage } from "@/pages/TasksPage";
import { DeadlinesPage } from "@/pages/DeadlinesPage";
import { ExportsPage } from "@/pages/ExportsPage";
import { SettingsPage } from "@/pages/SettingsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15000,
    },
  },
});

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <LoadingSpinner label="Verifying session..." />;
  if (!user) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route
                path="/onboarding"
                element={
                  <ProtectedRoute>
                    <OnboardingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<Navigate to="/app/dashboard" replace />} />
                <Route path="dashboard" element={<DashboardPage />} />
                <Route path="organization" element={<OrganizationProfilePage />} />
                <Route path="documents" element={<DocumentLibraryPage />} />
                <Route path="rfps" element={<RFPWorkspacePage />} />
                <Route path="requirements" element={<RequirementExplorerPage />} />
                <Route path="compliance" element={<CompliancePage />} />
                <Route path="proposals" element={<ProposalWorkspacePage />} />
                <Route path="proposals/:id" element={<ProposalEditorPage />} />
                <Route path="readiness" element={<ReadinessPage />} />
                <Route path="team" element={<TeamPage />} />
                <Route path="tasks" element={<TasksPage />} />
                <Route path="deadlines" element={<DeadlinesPage />} />
                <Route path="exports" element={<ExportsPage />} />
                <Route path="settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;

import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import Dashboard from "@/pages/dashboard";
import Contacts from "@/pages/contacts";
import Pipeline from "@/pages/pipeline";
import AIInsights from "@/pages/ai-insights";
import Reports from "@/pages/reports";
import Settings from "@/pages/settings";
import KnowledgeManagement from "@/pages/knowledge-management";
import Automation from "@/pages/automation";
import Login from "@/pages/login";
import NotFound from "@/pages/not-found";

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    // Show loading spinner while checking authentication
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login />;
  }

  return <>{children}</>;
}

// Pre-defined protected route components to avoid inline creation
function ProtectedDashboard() {
  return (
    <ProtectedRoute>
      <Dashboard />
    </ProtectedRoute>
  );
}

function ProtectedContacts() {
  return (
    <ProtectedRoute>
      <Contacts />
    </ProtectedRoute>
  );
}

function ProtectedPipeline() {
  return (
    <ProtectedRoute>
      <Pipeline />
    </ProtectedRoute>
  );
}

function ProtectedAIInsights() {
  return (
    <ProtectedRoute>
      <AIInsights />
    </ProtectedRoute>
  );
}

function ProtectedReports() {
  return (
    <ProtectedRoute>
      <Reports />
    </ProtectedRoute>
  );
}

function ProtectedSettings() {
  return (
    <ProtectedRoute>
      <Settings />
    </ProtectedRoute>
  );
}

function ProtectedKnowledgeManagement() {
  return (
    <ProtectedRoute>
      <KnowledgeManagement />
    </ProtectedRoute>
  );
}

function ProtectedAutomation() {
  return (
    <ProtectedRoute>
      <Automation />
    </ProtectedRoute>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/login" component={Login} />
      <Route path="/" component={ProtectedDashboard} />
      <Route path="/contacts" component={ProtectedContacts} />
      <Route path="/pipeline" component={ProtectedPipeline} />
      <Route path="/ai-insights" component={ProtectedAIInsights} />
      <Route path="/reports" component={ProtectedReports} />
      <Route path="/settings" component={ProtectedSettings} />
      <Route path="/knowledge" component={ProtectedKnowledgeManagement} />
      <Route path="/automation" component={ProtectedAutomation} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;

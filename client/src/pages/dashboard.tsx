import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Sidebar } from "@/components/sidebar";
import { MetricsOverview } from "@/components/metrics-overview";
import { SalesPipeline } from "@/components/sales-pipeline";
import { LeadScoring } from "@/components/lead-scoring";
import { AiInsights } from "@/components/ai-insights";
import { ContactAnalysis } from "@/components/contact-analysis";
import { CrmSync } from "@/components/crm-sync";
import { Reports } from "@/components/reports";
import { Button } from "@/components/ui/button";
import { Plus, Bell } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const [showNotifications, setShowNotifications] = useState(false);
  
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["/api/metrics"],
  });

  const refreshMetricsMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch("/api/metrics/refresh", { method: "POST" });
      if (!response.ok) throw new Error("Failed to refresh metrics");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/metrics"] });
    },
  });

  // Auto-refresh metrics every 5 minutes
  useEffect(() => {
    const interval = setInterval(() => {
      refreshMetricsMutation.mutate();
    }, 5 * 60 * 1000);

    return () => clearInterval(interval);
  }, [refreshMetricsMutation]);

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-card border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Sales Dashboard</h1>
              <p className="text-sm text-muted-foreground">Welcome back! Here's your sales overview.</p>
            </div>
            <div className="flex items-center space-x-4">
              <button 
                className="relative p-2 text-muted-foreground hover:text-foreground"
                onClick={() => setShowNotifications(!showNotifications)}
                data-testid="button-notifications"
              >
                <Bell className="h-5 w-5" />
                <span className="absolute -top-1 -right-1 w-3 h-3 bg-destructive rounded-full"></span>
              </button>
              <Button 
                onClick={() => setLocation("/contacts")}
                data-testid="button-new-lead"
              >
                <Plus className="h-4 w-4 mr-2" />
                New Lead
              </Button>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          {/* Metrics Overview */}
          <MetricsOverview 
            metrics={metrics} 
            isLoading={metricsLoading}
            onRefresh={() => refreshMetricsMutation.mutate()}
          />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
            {/* Sales Pipeline */}
            <div className="lg:col-span-2">
              <SalesPipeline />
            </div>

            {/* Lead Scoring */}
            <LeadScoring />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* AI Insights */}
            <AiInsights />

            {/* Contact Analysis */}
            <ContactAnalysis />
          </div>

          {/* CRM Sync & Reports */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <CrmSync />
            <Reports />
          </div>
        </main>
      </div>
    </div>
  );
}

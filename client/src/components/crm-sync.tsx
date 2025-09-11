import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Database, Users, Info, RefreshCw, CheckCircle } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

export function CrmSync() {
  const [lastSync, setLastSync] = useState(new Date());
  
  const { data: contacts, isLoading: contactsLoading } = useQuery({
    queryKey: ["/api/contacts"],
  });

  const { data: metrics } = useQuery({
    queryKey: ["/api/metrics"],
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      // Simulate CRM sync process
      await new Promise(resolve => setTimeout(resolve, 2000));
      setLastSync(new Date());
      return { success: true, contactsProcessed: Array.isArray(contacts) ? contacts.length : 0 };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/metrics"] });
    },
  });

  if (contactsLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatTime = (date: Date) => {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / (1000 * 60));
    
    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffMins < 1440) return `${Math.floor(diffMins / 60)} hours ago`;
    return `${Math.floor(diffMins / 1440)} days ago`;
  };

  const contactsCount = Array.isArray(contacts) ? contacts.length : 0;
  const healthScore = metrics && typeof metrics === 'object' && 'crmHealthScore' in metrics ? metrics.crmHealthScore : 0;

  // Calculate data health metrics
  const cleanRecordsPercentage = contactsCount > 0 
    ? ((Array.isArray(contacts) ? contacts.filter((c: any) => c.email && c.company && c.phone).length : 0) / contactsCount * 100).toFixed(1)
    : "0.0";
  
  const duplicatesCount = 0; // Would be calculated based on duplicate detection logic

  return (
    <Card data-testid="card-crm-sync">
      <CardHeader className="border-b border-border">
        <CardTitle>CRM Integration</CardTitle>
        <p className="text-sm text-muted-foreground">Data sync and import status</p>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {/* Sync Status */}
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Database className="h-5 w-5 text-primary" />
              <div>
                <p className="text-sm font-medium text-foreground">Salesforce Sync</p>
                <p className="text-xs text-muted-foreground" data-testid="last-sync">
                  Last sync: {formatTime(lastSync)}
                </p>
              </div>
            </div>
            <Badge className="bg-chart-2/10 text-chart-2 hover:bg-chart-2/20" data-testid="sync-status">
              <CheckCircle className="h-3 w-3 mr-1" />
              Active
            </Badge>
          </div>

          {/* Contacts Processed */}
          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div className="flex items-center space-x-3">
              <Users className="h-5 w-5 text-chart-4" />
              <div>
                <p className="text-sm font-medium text-foreground">Contacts Imported</p>
                <p className="text-xs text-muted-foreground" data-testid="contacts-processed">
                  {contactsCount.toLocaleString()} contacts processed
                </p>
              </div>
            </div>
            <span className="text-sm font-medium text-foreground">Today</span>
          </div>

          {/* Data Health */}
          <div className="p-4 bg-accent rounded-lg">
            <div className="flex items-center space-x-2 mb-2">
              <Info className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium text-foreground">Data Health</span>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Clean Records</p>
                <p className="text-sm font-medium text-chart-2" data-testid="clean-records">
                  {cleanRecordsPercentage}%
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Duplicates Found</p>
                <p className="text-sm font-medium text-chart-1" data-testid="duplicates-count">
                  {duplicatesCount}
                </p>
              </div>
            </div>
          </div>

          {/* Sync Action */}
          <Button
            className="w-full bg-secondary text-secondary-foreground text-sm py-2 rounded-md hover:bg-secondary/80"
            onClick={() => syncMutation.mutate()}
            disabled={syncMutation.isPending}
            data-testid="button-sync-now"
          >
            {syncMutation.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
                Syncing...
              </>
            ) : (
              <>
                <RefreshCw className="h-4 w-4 mr-2" />
                Sync Now
              </>
            )}
          </Button>

          {syncMutation.isSuccess && (
            <div className="p-3 bg-chart-2/10 rounded-lg border border-chart-2/20">
              <p className="text-sm text-chart-2 font-medium">Sync completed successfully!</p>
              <p className="text-xs text-muted-foreground mt-1">
                {syncMutation.data?.contactsProcessed} contacts updated
              </p>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

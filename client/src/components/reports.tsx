import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Progress } from "@/components/ui/progress";
import { TrendingUp } from "lucide-react";

export function Reports() {
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["/api/metrics"],
  });

  const { data: deals, isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals"],
  });

  if (metricsLoading || dealsLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-6">
            {[1, 2, 3].map((i) => (
              <div key={i}>
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-2 w-full mb-1" />
                <Skeleton className="h-3 w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!metrics) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sales Reports</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Failed to load reports data</p>
        </CardContent>
      </Card>
    );
  }

  const salesVelocity = parseFloat((metrics && typeof metrics === 'object' && 'averageDealCycle' in metrics && metrics.averageDealCycle) || "18.5");
  const conversionRate = parseFloat((metrics && typeof metrics === 'object' && 'conversionRate' in metrics && metrics.conversionRate) || "24.3");
  const emailResponseRate = parseFloat((metrics && typeof metrics === 'object' && 'emailResponseRate' in metrics && metrics.emailResponseRate) || "31.2");
  
  // Calculate this month's performance
  const closedDeals = Array.isArray(deals) ? deals.filter((deal: any) => 
    deal.stage === "closed_won" && 
    new Date(deal.actualCloseDate || deal.updatedAt) >= new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  ) : [];
  
  const monthlyRevenue = closedDeals.reduce((sum: number, deal: any) => sum + parseFloat(deal.value), 0);

  return (
    <Card data-testid="card-reports">
      <CardHeader className="border-b border-border">
        <CardTitle>Sales Reports</CardTitle>
        <p className="text-sm text-muted-foreground">Conversion rates and sales velocity</p>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Sales Velocity */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-foreground">Sales Velocity</span>
              <span className="text-sm text-chart-2 font-medium">+15%</span>
            </div>
            <Progress value={78} className="h-2" data-testid="progress-velocity" />
            <p className="text-xs text-muted-foreground mt-1" data-testid="velocity-days">
              {salesVelocity} days avg. deal cycle
            </p>
          </div>

          {/* Lead to Customer Conversion */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-foreground">Lead to Customer</span>
              <span className="text-sm text-chart-4 font-medium" data-testid="conversion-percentage">
                {conversionRate}%
              </span>
            </div>
            <Progress value={conversionRate} className="h-2" data-testid="progress-conversion" />
            <p className="text-xs text-muted-foreground mt-1">Above 22% target</p>
          </div>

          {/* Email Response Rate */}
          <div>
            <div className="flex justify-between items-center mb-2">
              <span className="text-sm font-medium text-foreground">Email Response Rate</span>
              <span className="text-sm text-primary font-medium" data-testid="email-response-rate">
                {emailResponseRate}%
              </span>
            </div>
            <Progress value={emailResponseRate} className="h-2" data-testid="progress-email" />
            <p className="text-xs text-muted-foreground mt-1">Industry avg: 24%</p>
          </div>

          {/* This Month's Performance */}
          <div className="p-4 bg-gradient-to-r from-chart-1/10 to-chart-4/10 rounded-lg">
            <h4 className="text-sm font-medium text-foreground mb-2">This Month's Performance</h4>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-muted-foreground">Deals Closed</p>
                <p className="text-lg font-bold text-foreground" data-testid="deals-closed-count">
                  {closedDeals.length}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Revenue</p>
                <p className="text-lg font-bold text-foreground" data-testid="monthly-revenue">
                  ${(monthlyRevenue / 1000).toFixed(1)}k
                </p>
              </div>
            </div>
          </div>

          {/* View Reports Button */}
          <Button 
            className="w-full bg-primary text-primary-foreground text-sm py-2 rounded-md hover:bg-primary/90"
            data-testid="button-detailed-reports"
          >
            <TrendingUp className="h-4 w-4 mr-2" />
            View Detailed Reports
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Heart, Users, Percent, DollarSign, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";

interface MetricsProps {
  metrics?: {
    crmHealthScore: number;
    activeLeads: number;
    conversionRate: string;
    revenue: string;
  };
  isLoading: boolean;
  onRefresh: () => void;
}

export function MetricsOverview({ metrics, isLoading, onRefresh }: MetricsProps) {
  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
  });
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {[1, 2, 3, 4].map((i) => (
          <Card key={i}>
            <CardContent className="pt-6">
              <Skeleton className="h-8 w-24 mb-2" />
              <Skeleton className="h-4 w-16 mb-4" />
              <Skeleton className="h-2 w-full" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (!metrics) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card>
          <CardContent className="pt-6">
            <div className="text-center">
              <p className="text-sm text-muted-foreground">Failed to load metrics</p>
              <Button onClick={onRefresh} size="sm" className="mt-2">
                <RefreshCw className="h-4 w-4 mr-2" />
                Retry
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  const formatCurrency = (value: string) => {
    const num = parseFloat(value);
    const currencySymbol = user?.currencySymbol || "$";
    if (num >= 1000) {
      return `${currencySymbol}${(num / 1000).toFixed(1)}k`;
    }
    return `${currencySymbol}${num.toFixed(0)}`;
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {/* CRM Health Score */}
      <Card data-testid="card-crm-health">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">CRM Health Score</p>
              <div className="flex items-center mt-2">
                <span className="text-2xl font-bold text-foreground" data-testid="text-health-score">
                  {metrics.crmHealthScore}
                </span>
                <span className="text-sm text-muted-foreground ml-1">/100</span>
                <span className="text-xs text-chart-2 ml-2 font-medium">+5</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-chart-2/10 rounded-full flex items-center justify-center">
              <Heart className="h-6 w-6 text-chart-2" />
            </div>
          </div>
          <div className="mt-4">
            <div className="w-full bg-muted rounded-full h-2">
              <div 
                className="bg-chart-2 h-2 rounded-full transition-all duration-500" 
                style={{ width: `${metrics.crmHealthScore}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Active Leads */}
      <Card data-testid="card-active-leads">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Active Leads</p>
              <div className="flex items-center mt-2">
                <span className="text-2xl font-bold text-foreground" data-testid="text-active-leads">
                  {metrics.activeLeads}
                </span>
                <span className="text-xs text-chart-1 ml-2 font-medium">+12</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">23 new this week</p>
        </CardContent>
      </Card>

      {/* Conversion Rate */}
      <Card data-testid="card-conversion-rate">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Conversion Rate</p>
              <div className="flex items-center mt-2">
                <span className="text-2xl font-bold text-foreground" data-testid="text-conversion-rate">
                  {metrics.conversionRate}
                </span>
                <span className="text-sm text-muted-foreground ml-1">%</span>
                <span className="text-xs text-chart-2 ml-2 font-medium">+2.1%</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-chart-4/10 rounded-full flex items-center justify-center">
              <Percent className="h-6 w-6 text-chart-4" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">Above industry avg</p>
        </CardContent>
      </Card>

      {/* Revenue */}
      <Card data-testid="card-revenue">
        <CardContent className="pt-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Revenue This Month</p>
              <div className="flex items-center mt-2">
                <span className="text-2xl font-bold text-foreground" data-testid="text-revenue">
                  {formatCurrency(metrics.revenue)}
                </span>
                <span className="text-xs text-chart-2 ml-2 font-medium">+18%</span>
              </div>
            </div>
            <div className="w-12 h-12 bg-chart-2/10 rounded-full flex items-center justify-center">
              <DollarSign className="h-6 w-6 text-chart-2" />
            </div>
          </div>
          <p className="text-xs text-muted-foreground mt-4">$92k target</p>
        </CardContent>
      </Card>
    </div>
  );
}

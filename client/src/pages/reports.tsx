import { useQuery } from "@tanstack/react-query";
import { Sidebar } from "@/components/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BarChart, TrendingUp, TrendingDown, Users, DollarSign, Target, Calendar, Download } from "lucide-react";
import { useState } from "react";

export default function Reports() {
  const [timeRange, setTimeRange] = useState("30");

  // Fetch user preferences
  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
  });

  // Fetch metrics
  const { data: metrics, isLoading: metricsLoading } = useQuery({
    queryKey: ["/api/metrics"],
  });

  // Fetch deals by stage
  const { data: dealsByStage, isLoading: dealsLoading } = useQuery({
    queryKey: ["/api/deals/by-stage"],
  });

  // Fetch recent activities
  const { data: activities, isLoading: activitiesLoading } = useQuery({
    queryKey: ["/api/activities"],
  });

  const formatCurrency = (value: number) => {
    const currencyCode = user?.currency || 'USD';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currencyCode,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value);
  };

  const formatPercentage = (value: number) => {
    return `${(value * 100).toFixed(1)}%`;
  };

  const getChangeColor = (change: number) => {
    if (change > 0) return "text-green-600";
    if (change < 0) return "text-red-600";
    return "text-muted-foreground";
  };

  const getChangeIcon = (change: number) => {
    if (change > 0) return <TrendingUp className="h-4 w-4" />;
    if (change < 0) return <TrendingDown className="h-4 w-4" />;
    return null;
  };

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-card border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Reports & Analytics</h1>
              <p className="text-sm text-muted-foreground">Performance insights and metrics</p>
            </div>
            <div className="flex items-center space-x-4">
              <Select value={timeRange} onValueChange={setTimeRange}>
                <SelectTrigger className="w-32" data-testid="select-time-range">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="7">Last 7 days</SelectItem>
                  <SelectItem value="30">Last 30 days</SelectItem>
                  <SelectItem value="90">Last 90 days</SelectItem>
                  <SelectItem value="365">Last year</SelectItem>
                </SelectContent>
              </Select>
              <Button variant="outline" size="sm" data-testid="button-export-report">
                <Download className="h-4 w-4 mr-2" />
                Export
              </Button>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          {/* Key Metrics */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            {metricsLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <Skeleton className="h-4 w-20 mb-2" />
                        <Skeleton className="h-8 w-16" />
                        <Skeleton className="h-3 w-12" />
                      </div>
                      <Skeleton className="h-8 w-8 rounded" />
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : metrics ? (
              [
                {
                  title: "Total Revenue",
                  value: formatCurrency(metrics.totalRevenue || 0),
                  change: metrics.revenueGrowth || 0,
                  icon: DollarSign,
                },
                {
                  title: "Active Deals",
                  value: metrics.activeDeals || 0,
                  change: metrics.dealsGrowth || 0,
                  icon: Target,
                },
                {
                  title: "Conversion Rate",
                  value: formatPercentage(metrics.conversionRate || 0),
                  change: metrics.conversionGrowth || 0,
                  icon: TrendingUp,
                },
                {
                  title: "Total Contacts",
                  value: metrics.totalContacts || 0,
                  change: metrics.contactsGrowth || 0,
                  icon: Users,
                },
              ].map((metric, i) => (
                <Card key={i} data-testid={`card-metric-${i}`}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">{metric.title}</p>
                        <p className="text-2xl font-bold" data-testid={`text-metric-value-${i}`}>
                          {metric.value}
                        </p>
                        <div className={`flex items-center text-xs ${getChangeColor(metric.change)}`}>
                          {getChangeIcon(metric.change)}
                          <span className="ml-1" data-testid={`text-metric-change-${i}`}>
                            {metric.change > 0 ? '+' : ''}{formatPercentage(Math.abs(metric.change))}
                          </span>
                        </div>
                      </div>
                      <metric.icon className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              ))
            ) : null}
          </div>

          {/* Pipeline Analysis */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            <Card>
              <CardHeader>
                <CardTitle>Pipeline by Stage</CardTitle>
              </CardHeader>
              <CardContent>
                {dealsLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center justify-between">
                        <Skeleton className="h-4 w-24" />
                        <Skeleton className="h-4 w-16" />
                      </div>
                    ))}
                  </div>
                ) : dealsByStage ? (
                  <div className="space-y-4">
                    {Object.entries(dealsByStage).map(([stage, data]: [string, any]) => (
                      <div key={stage} className="flex items-center justify-between" data-testid={`row-stage-${stage}`}>
                        <div>
                          <p className="text-sm font-medium capitalize">
                            {stage.replace('_', ' ')}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {data.count} deals
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold" data-testid={`text-stage-value-${stage}`}>
                            {formatCurrency(data.value)}
                          </p>
                          <Badge variant="outline" className="text-xs" data-testid={`badge-stage-count-${stage}`}>
                            {data.count}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No pipeline data available</p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Activity</CardTitle>
              </CardHeader>
              <CardContent>
                {activitiesLoading ? (
                  <div className="space-y-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex items-center space-x-3">
                        <Skeleton className="w-2 h-2 rounded-full" />
                        <div className="flex-1">
                          <Skeleton className="h-4 w-full mb-1" />
                          <Skeleton className="h-3 w-20" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : activities && activities.length > 0 ? (
                  <div className="space-y-4">
                    {activities.slice(0, 5).map((activity: any) => {
                      const getActivityColor = (type: string) => {
                        const colors: Record<string, string> = {
                          email: 'bg-blue-500',
                          call: 'bg-green-500',
                          meeting: 'bg-purple-500',
                          note: 'bg-yellow-500',
                        };
                        return colors[type] || 'bg-gray-500';
                      };

                      const getTimeAgo = (date: string) => {
                        const now = new Date();
                        const activityDate = new Date(date);
                        const diffMs = now.getTime() - activityDate.getTime();
                        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
                        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
                        
                        if (diffHours < 1) return 'Just now';
                        if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
                        return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
                      };

                      return (
                        <div key={activity.id} className="flex items-center space-x-3" data-testid={`activity-${activity.id}`}>
                          <div className={`w-2 h-2 rounded-full ${getActivityColor(activity.type)}`}></div>
                          <div>
                            <p className="text-sm font-medium">
                              {activity.subject || `${activity.type.charAt(0).toUpperCase() + activity.type.slice(1)} activity`}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {getTimeAgo(activity.createdAt)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No recent activity</p>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Performance Summary */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <BarChart className="h-5 w-5" />
                <span>Performance Summary</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {metricsLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="text-center">
                      <Skeleton className="h-8 w-24 mx-auto mb-2" />
                      <Skeleton className="h-4 w-32 mx-auto" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <p className="text-2xl font-bold text-green-600" data-testid="text-health-score">
                      {metrics?.crmHealthScore || 0}%
                    </p>
                    <p className="text-sm text-muted-foreground">Pipeline Health Score</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-blue-600" data-testid="text-avg-days">
                      {metrics?.averageDaysToClose || 0}
                    </p>
                    <p className="text-sm text-muted-foreground">Average Days to Close</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold text-purple-600" data-testid="text-avg-deal-size">
                      {formatCurrency(metrics?.averageDealSize || 0)}
                    </p>
                    <p className="text-sm text-muted-foreground">Average Deal Size</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </main>
      </div>
    </div>
  );
}
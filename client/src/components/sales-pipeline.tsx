import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Bot } from "lucide-react";

const stageColors: Record<string, string> = {
  prospecting: "bg-chart-1",
  qualification: "bg-chart-4", 
  proposal: "bg-primary",
  negotiation: "bg-chart-2",
};

const stageLabels: Record<string, string> = {
  prospecting: "Prospecting",
  qualification: "Qualification", 
  proposal: "Proposal",
  negotiation: "Negotiation",
};

export function SalesPipeline() {
  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
  });

  const { data: pipelineData, isLoading } = useQuery({
    queryKey: ["/api/deals/by-stage"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-16 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!pipelineData) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Sales Pipeline</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">Failed to load pipeline data</p>
        </CardContent>
      </Card>
    );
  }

  const formatCurrency = (value: number) => {
    const currencySymbol = user?.currencySymbol || "$";
    if (value >= 1000) {
      return `${currencySymbol}${(value / 1000).toFixed(0)}k`;
    }
    return `${currencySymbol}${value.toFixed(0)}`;
  };

  return (
    <Card data-testid="card-pipeline">
      <CardHeader className="border-b border-border">
        <div className="flex items-center justify-between">
          <CardTitle>Sales Pipeline</CardTitle>
          <div className="flex items-center space-x-2">
            <span className="text-sm text-muted-foreground">Auto-triggers:</span>
            <Badge className="bg-chart-2/10 text-chart-2 hover:bg-chart-2/20">
              <Bot className="h-3 w-3 mr-1" />
              Active
            </Badge>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {Object.entries(pipelineData).map(([stage, data]) => (
            <div
              key={stage}
              className="flex justify-between items-center p-4 bg-muted/50 rounded-lg"
              data-testid={`stage-${stage}`}
            >
              <div className="flex items-center space-x-3">
                <div className={`w-3 h-3 ${stageColors[stage]} rounded-full`} />
                <span className="font-medium text-foreground">
                  {stageLabels[stage]}
                </span>
                <span className="text-sm text-muted-foreground" data-testid={`count-${stage}`}>
                  {data.count} leads
                </span>
              </div>
              <div className="text-sm font-medium text-foreground" data-testid={`value-${stage}`}>
                {formatCurrency(data.value)}
              </div>
            </div>
          ))}
        </div>
        
        <div className="mt-6 p-4 bg-accent rounded-lg">
          <div className="flex items-center space-x-2 mb-2">
            <Bot className="h-4 w-4 text-primary animate-pulse" />
            <span className="text-sm font-medium text-foreground">AI Automation Active</span>
          </div>
          <p className="text-xs text-muted-foreground">
            3 follow-ups scheduled, 2 proposals auto-generated, 1 meeting reminder sent
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

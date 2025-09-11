import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, Lightbulb, Mail, Calendar, RefreshCw } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

const iconMap: Record<string, any> = {
  opportunity: Lightbulb,
  follow_up: Mail,
  email_template: Mail,
  meeting_summary: Calendar,
};

const priorityColors: Record<string, string> = {
  high: "bg-destructive/10 text-destructive",
  medium: "bg-chart-4/10 text-chart-4",
  low: "bg-muted text-muted-foreground",
};

export function AiInsights() {
  const { data: insights, isLoading } = useQuery({
    queryKey: ["/api/ai-insights"],
  });

  const { data: contacts } = useQuery({
    queryKey: ["/api/contacts"],
  });

  const generateInsightMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await fetch(`/api/ai-insights/generate/${contactId}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to generate insight");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-insights"] });
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (insightId: string) => {
      const response = await fetch(`/api/ai-insights/${insightId}/read`, {
        method: "PUT",
      });
      if (!response.ok) throw new Error("Failed to mark as read");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/ai-insights"] });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <Skeleton className="h-6 w-32" />
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="p-4 bg-accent rounded-lg">
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-3 w-full mb-3" />
                <Skeleton className="h-6 w-20" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  const handleGenerateInsight = () => {
    if (contacts && Array.isArray(contacts) && contacts.length > 0) {
      // Generate insight for the first contact as an example
      generateInsightMutation.mutate(contacts[0].id);
    }
  };

  const mockInsights = insights && Array.isArray(insights) && insights.length > 0 ? insights : [
    {
      id: "1",
      type: "opportunity",
      title: "Opportunity Alert",
      description: "John Doe from TechCorp visited your pricing page 3 times this week. High purchase intent detected.",
      priority: "high",
      isRead: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: "2", 
      type: "email_template",
      title: "Email Template Ready",
      description: "AI generated personalized email for Sarah Miller based on her recent whitepaper download.",
      priority: "medium",
      isRead: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: "3",
      type: "meeting_summary",
      title: "Meeting Insights",
      description: "Yesterday's call with GrowthCo identified 3 pain points. Next action: Send custom demo.",
      priority: "medium",
      isRead: false,
      createdAt: new Date().toISOString(),
    }
  ];

  return (
    <Card data-testid="card-ai-insights">
      <CardHeader className="border-b border-border">
        <div className="flex items-center space-x-2">
          <Brain className="h-5 w-5 text-primary animate-pulse" />
          <CardTitle>AI Insights & Actions</CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-4">
        {Array.isArray(mockInsights) && mockInsights.map((insight: any, index: number) => {
          const Icon = iconMap[insight.type] || Lightbulb;
          const isFirst = index === 0;
          
          return (
            <div
              key={insight.id}
              className={`p-4 rounded-lg border ${
                isFirst 
                  ? "bg-gradient-to-r from-primary/10 to-chart-2/10 border-primary/20"
                  : "bg-accent"
              }`}
              data-testid={`insight-${insight.id}`}
            >
              <div className="flex items-start space-x-3">
                <Icon className={`mt-1 h-4 w-4 ${isFirst ? "text-primary" : "text-chart-4"}`} />
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-1">
                    <h4 className="text-sm font-medium text-foreground">{insight.title}</h4>
                    <Badge className={priorityColors[insight.priority]}>
                      {insight.priority}
                    </Badge>
                  </div>
                  <p className="text-sm text-muted-foreground mb-3">{insight.description}</p>
                  <div className="flex items-center space-x-2">
                    <Button
                      size="sm"
                      className={isFirst ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-chart-4 text-white hover:bg-chart-4/90"}
                      onClick={() => markAsReadMutation.mutate(insight.id)}
                      data-testid={`button-action-${insight.id}`}
                    >
                      {insight.type === "opportunity" && "Send personalized follow-up"}
                      {insight.type === "email_template" && "Review & Send"}
                      {insight.type === "meeting_summary" && "Schedule Demo"}
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}

        <div className="mt-6 pt-4 border-t border-border">
          <Button
            onClick={handleGenerateInsight}
            disabled={generateInsightMutation.isPending}
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="button-generate-insights"
          >
            {generateInsightMutation.isPending ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Brain className="h-4 w-4 mr-2" />
            )}
            Generate New Insights
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

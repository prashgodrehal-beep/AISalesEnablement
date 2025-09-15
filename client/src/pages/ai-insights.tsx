import { useQuery } from "@tanstack/react-query";
import { Sidebar } from "@/components/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Brain, TrendingUp, AlertCircle, Lightbulb, Target, Users } from "lucide-react";

interface AIInsight {
  id: string;
  type: string;
  title: string;
  description: string;
  priority: string;
  confidence: number;
  category: string;
  contactId?: string;
  dealId?: string;
  createdAt: string;
}

export default function AIInsights() {
  // Fetch AI insights
  const { data: insights, isLoading } = useQuery({
    queryKey: ["/api/ai-insights"],
  });

  const getPriorityColor = (priority: string) => {
    if (!priority) return "bg-gray-100 text-gray-800";
    switch (priority.toLowerCase()) {
      case "high": return "bg-red-100 text-red-800";
      case "medium": return "bg-yellow-100 text-yellow-800";
      case "low": return "bg-green-100 text-green-800";
      default: return "bg-gray-100 text-gray-800";
    }
  };

  const getCategoryIcon = (category: string) => {
    if (!category) return <Lightbulb className="h-4 w-4" />;
    switch (category.toLowerCase()) {
      case "lead_scoring": return <Target className="h-4 w-4" />;
      case "engagement": return <Users className="h-4 w-4" />;
      case "opportunity": return <TrendingUp className="h-4 w-4" />;
      case "risk": return <AlertCircle className="h-4 w-4" />;
      default: return <Lightbulb className="h-4 w-4" />;
    }
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const groupedInsights = Array.isArray(insights) ? insights.reduce((acc: any, insight: AIInsight) => {
    const category = insight.category || 'uncategorized';
    if (!acc[category]) {
      acc[category] = [];
    }
    acc[category].push(insight);
    return acc;
  }, {}) : {};

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-card border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">AI Insights</h1>
              <p className="text-sm text-muted-foreground">AI-powered recommendations and analysis</p>
            </div>
            <div className="flex items-center space-x-2">
              <Brain className="h-5 w-5 text-primary" />
              <span className="text-sm text-muted-foreground">Powered by AI</span>
            </div>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          {isLoading ? (
            <div className="space-y-6">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-4">
                  <Skeleton className="h-6 w-48" />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {[1, 2].map((j) => (
                      <Card key={j}>
                        <CardHeader>
                          <Skeleton className="h-5 w-32" />
                          <Skeleton className="h-4 w-24" />
                        </CardHeader>
                        <CardContent>
                          <Skeleton className="h-4 w-full mb-2" />
                          <Skeleton className="h-4 w-3/4" />
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : Object.keys(groupedInsights).length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <Brain className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground">No AI insights available yet.</p>
                <p className="text-sm text-muted-foreground mt-2">
                  Insights will appear as you add more contacts and deals to your pipeline.
                </p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-8">
              {Object.entries(groupedInsights).map(([category, categoryInsights]: [string, any]) => (
                <div key={category}>
                  <div className="flex items-center space-x-2 mb-4">
                    {getCategoryIcon(category)}
                    <h2 className="text-lg font-semibold capitalize">
                      {category.replace('_', ' ')} Insights
                    </h2>
                    <Badge variant="outline">{categoryInsights.length}</Badge>
                  </div>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {categoryInsights.map((insight: AIInsight) => (
                      <Card key={insight.id} data-testid={`card-insight-${insight.id}`}>
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="flex items-center space-x-2">
                              {getCategoryIcon(insight.category)}
                              <CardTitle className="text-base" data-testid={`text-insight-title-${insight.id}`}>
                                {insight.title}
                              </CardTitle>
                            </div>
                            <Badge className={`${getPriorityColor(insight.priority)} border-0 text-xs`}>
                              {insight.priority}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {formatDate(insight.createdAt)}
                          </p>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm text-foreground mb-3" data-testid={`text-insight-description-${insight.id}`}>
                            {insight.description}
                          </p>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <span className="text-xs text-muted-foreground">Confidence:</span>
                              <Badge variant="outline" className="text-xs" data-testid={`badge-confidence-${insight.id}`}>
                                {Math.round(insight.confidence * 100)}%
                              </Badge>
                            </div>
                            <Badge variant="outline" className="text-xs">
                              {insight.type}
                            </Badge>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Star, RefreshCw } from "lucide-react";
import { queryClient } from "@/lib/queryClient";
import { useLocation } from "wouter";

export function LeadScoring() {
  const [, setLocation] = useLocation();
  
  const { data: contacts, isLoading } = useQuery({
    queryKey: ["/api/contacts/top-scored", { limit: "3" }],
    queryFn: async () => {
      const response = await fetch("/api/contacts/top-scored?limit=3");
      if (!response.ok) throw new Error("Failed to fetch top scored contacts");
      return response.json();
    },
  });

  const scoreContactMutation = useMutation({
    mutationFn: async (contactId: string) => {
      const response = await fetch(`/api/lead-scoring/${contactId}`, {
        method: "POST",
      });
      if (!response.ok) throw new Error("Failed to score contact");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/contacts/top-scored"] });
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
              <div key={i} className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
                <div className="flex items-center space-x-3">
                  <Skeleton className="w-8 h-8 rounded-full" />
                  <div>
                    <Skeleton className="h-4 w-20 mb-1" />
                    <Skeleton className="h-3 w-24" />
                  </div>
                </div>
                <Skeleton className="h-6 w-8" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!contacts || (Array.isArray(contacts) && contacts.length === 0)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Top Scored Leads</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No leads available</p>
        </CardContent>
      </Card>
    );
  }

  const getScoreCategory = (score: number) => {
    if (score >= 90) return { label: "Hot lead", color: "text-chart-2" };
    if (score >= 80) return { label: "Warm lead", color: "text-chart-4" };
    if (score >= 70) return { label: "Qualified", color: "text-chart-1" };
    return { label: "Cold lead", color: "text-muted-foreground" };
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <Card data-testid="card-lead-scoring">
      <CardHeader className="border-b border-border">
        <CardTitle>Top Scored Leads</CardTitle>
        <p className="text-sm text-muted-foreground">AI-powered lead scoring</p>
      </CardHeader>
      <CardContent className="pt-6 space-y-4">
        {Array.isArray(contacts) && contacts.map((contact: any) => {
          const category = getScoreCategory(contact.score);
          return (
            <div
              key={contact.id}
              className="flex items-center justify-between p-3 bg-muted/50 rounded-lg"
              data-testid={`lead-${contact.id}`}
            >
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 bg-primary/10 rounded-full flex items-center justify-center">
                  <span className="text-xs font-medium text-primary" data-testid={`initials-${contact.id}`}>
                    {getInitials(contact.name)}
                  </span>
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground" data-testid={`name-${contact.id}`}>
                    {contact.name}
                  </p>
                  <p className="text-xs text-muted-foreground" data-testid={`company-${contact.id}`}>
                    {contact.company}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <div className="flex items-center space-x-1 mb-1">
                  <span className="text-sm font-bold text-chart-2" data-testid={`score-${contact.id}`}>
                    {contact.score}
                  </span>
                  <Star className="h-3 w-3 text-chart-4 fill-current" />
                </div>
                <span className={`text-xs ${category.color}`}>
                  {category.label}
                </span>
              </div>
            </div>
          );
        })}
        
        <div className="flex items-center justify-between mt-4">
          <Button 
            variant="ghost" 
            className="w-full text-sm text-primary hover:text-primary/80 font-medium"
            onClick={() => setLocation("/contacts")}
            data-testid="button-view-all-leads"
          >
            View all leads →
          </Button>
        </div>

        <div className="mt-4 pt-4 border-t border-border">
          <Button
            onClick={() => {
              if (Array.isArray(contacts)) {
                contacts.forEach((contact: any) => {
                  scoreContactMutation.mutate(contact.id);
                });
              }
            }}
            disabled={scoreContactMutation.isPending}
            size="sm"
            variant="outline"
            className="w-full"
            data-testid="button-refresh-scores"
          >
            {scoreContactMutation.isPending ? (
              <RefreshCw className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4 mr-2" />
            )}
            Refresh AI Scores
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

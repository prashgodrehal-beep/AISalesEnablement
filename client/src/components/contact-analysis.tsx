import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Phone, User, RefreshCw } from "lucide-react";
import { queryClient } from "@/lib/queryClient";

export function ContactAnalysis() {
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);
  
  const { data: contacts, isLoading } = useQuery({
    queryKey: ["/api/contacts/top-scored", { limit: "1" }],
    queryFn: async () => {
      const response = await fetch("/api/contacts/top-scored?limit=1");
      if (!response.ok) throw new Error("Failed to fetch top scored contacts");
      return response.json();
    },
  });

  const generateEmailMutation = useMutation({
    mutationFn: async ({ contactId, purpose }: { contactId: string; purpose: string }) => {
      const response = await fetch(`/api/email-templates/generate/${contactId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose, context: "Behavioral analysis follow-up" }),
      });
      if (!response.ok) throw new Error("Failed to generate email");
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/email-templates"] });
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
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-12 w-full" />
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!contacts || (Array.isArray(contacts) && contacts.length === 0)) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Contact Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No contacts available for analysis</p>
        </CardContent>
      </Card>
    );
  }

  const contact = Array.isArray(contacts) ? contacts[0] : null;

  if (!contact) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Contact Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">No contact available for analysis</p>
        </CardContent>
      </Card>
    );
  }
  const behavioralData = contact.behavioralData || {};

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const getEngagementLevel = (score: number) => {
    if (score >= 90) return { label: "Ready to buy", color: "bg-chart-2/10 text-chart-2" };
    if (score >= 80) return { label: "Highly engaged", color: "bg-chart-4/10 text-chart-4" };
    if (score >= 70) return { label: "Engaged", color: "bg-primary/10 text-primary" };
    return { label: "Low engagement", color: "bg-muted text-muted-foreground" };
  };

  const engagementLevel = getEngagementLevel(contact.engagementScore || contact.score);

  const calculateEmailOpenRate = () => {
    const opens = behavioralData.emailOpens || 0;
    const total = behavioralData.totalEmails || 1;
    return ((opens / total) * 100).toFixed(0);
  };

  return (
    <Card data-testid="card-contact-analysis">
      <CardHeader className="border-b border-border">
        <CardTitle>Contact Analysis</CardTitle>
        <p className="text-sm text-muted-foreground">AI-powered behavioral insights</p>
      </CardHeader>
      <CardContent className="pt-6">
        <div className="space-y-4">
          {/* Contact Overview */}
          <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                <span className="text-sm font-medium text-primary" data-testid="contact-initials">
                  {getInitials(contact.name)}
                </span>
              </div>
              <div>
                <p className="text-sm font-medium text-foreground" data-testid="contact-name">
                  {contact.name}
                </p>
                <p className="text-xs text-muted-foreground" data-testid="contact-company">
                  {contact.company}
                </p>
                <p className="text-xs text-muted-foreground">
                  Engagement Score: <span data-testid="engagement-score">{contact.engagementScore || contact.score}</span>/100
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge className={engagementLevel.color} data-testid="engagement-level">
                {engagementLevel.label}
              </Badge>
            </div>
          </div>

          {/* Behavioral Patterns */}
          <div className="p-3 bg-muted/50 rounded-lg">
            <h4 className="text-sm font-medium text-foreground mb-2">Behavioral Patterns</h4>
            <div className="space-y-2">
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Email Opens</span>
                <span className="text-chart-2 font-medium" data-testid="email-open-rate">
                  {behavioralData.emailOpens || 0}/{behavioralData.totalEmails || 0} ({calculateEmailOpenRate()}%)
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Website Visits</span>
                <span className="text-chart-4 font-medium" data-testid="website-visits">
                  {behavioralData.websiteVisits || 0} times
                </span>
              </div>
              <div className="flex justify-between text-xs">
                <span className="text-muted-foreground">Content Downloaded</span>
                <span className="text-chart-1 font-medium" data-testid="content-downloads">
                  {behavioralData.contentDownloads || 0} resources
                </span>
              </div>
              {behavioralData.pricingPageViews && (
                <div className="flex justify-between text-xs">
                  <span className="text-muted-foreground">Pricing Page Views</span>
                  <span className="text-destructive font-medium" data-testid="pricing-views">
                    {behavioralData.pricingPageViews} times
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Next Best Action */}
          <div className="p-3 bg-accent rounded-lg">
            <h4 className="text-sm font-medium text-foreground mb-2">Next Best Action</h4>
            <p className="text-xs text-muted-foreground mb-2">
              Based on interaction history and buying signals
            </p>
            <div className="space-y-2">
              <Button
                className="w-full bg-primary text-primary-foreground text-xs py-2 rounded-md hover:bg-primary/90"
                onClick={() => generateEmailMutation.mutate({ 
                  contactId: contact.id, 
                  purpose: "discovery_call" 
                })}
                disabled={generateEmailMutation.isPending}
                data-testid="button-schedule-call"
              >
                {generateEmailMutation.isPending ? (
                  <RefreshCw className="h-3 w-3 mr-2 animate-spin" />
                ) : (
                  <Phone className="h-3 w-3 mr-2" />
                )}
                Schedule Discovery Call
              </Button>
              
              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                onClick={() => generateEmailMutation.mutate({ 
                  contactId: contact.id, 
                  purpose: "follow_up" 
                })}
                disabled={generateEmailMutation.isPending}
                data-testid="button-generate-email"
              >
                {generateEmailMutation.isPending ? (
                  <RefreshCw className="h-3 w-3 mr-2 animate-spin" />
                ) : (
                  <User className="h-3 w-3 mr-2" />
                )}
                Generate AI Email
              </Button>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

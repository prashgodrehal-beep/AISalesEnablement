import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, DollarSign, Calendar, User, TrendingUp, Filter, FileText, Clock, AlertCircle, CheckCircle, Pencil } from "lucide-react";
import { DealDetailDialog } from "@/components/DealDetailDialog";

interface Deal {
  id: string;
  title: string;
  value: string;
  stage: string;
  probability: number;
  expectedCloseDate?: string;
  createdAt: string;
  contact: {
    name: string;
    email: string;
    company: string;
  };
}

const stages = [
  { id: "prospecting", label: "Prospecting", color: "bg-gray-100 text-gray-800" },
  { id: "qualification", label: "Qualification", color: "bg-blue-100 text-blue-800" },
  { id: "proposal", label: "Proposal", color: "bg-yellow-100 text-yellow-800" },
  { id: "negotiation", label: "Negotiation", color: "bg-orange-100 text-orange-800" },
  { id: "closed_won", label: "Closed Won", color: "bg-green-100 text-green-800" },
  { id: "closed_lost", label: "Closed Lost", color: "bg-red-100 text-red-800" }
];

// Helper function to calculate days running
const calculateDaysRunning = (createdAt: string): number => {
  const created = new Date(createdAt);
  const now = new Date();
  const diffTime = Math.abs(now.getTime() - created.getTime());
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
};

// Helper function to determine deal status
const getDealStatus = (expectedCloseDate?: string): { status: 'on-track' | 'delayed' | 'no-date'; color: string; text: string } => {
  if (!expectedCloseDate) {
    return { status: 'no-date', color: 'text-gray-500', text: 'No date set' };
  }
  
  const closeDate = new Date(expectedCloseDate);
  const now = new Date();
  
  if (closeDate < now) {
    return { status: 'delayed', color: 'text-red-600', text: 'Delayed' };
  }
  
  return { status: 'on-track', color: 'text-green-600', text: 'On track' };
};

export default function Pipeline() {
  const [selectedStage, setSelectedStage] = useState("all");
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<{ id: string; title: string } | null>(null);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    value: "",
    stage: "prospecting",
    contactId: "",
    probability: 50,
    expectedCloseDate: ""
  });
  const [editFormData, setEditFormData] = useState({
    value: "",
    probability: 50,
    expectedCloseDate: ""
  });
  const { toast } = useToast();

  // Fetch user preferences
  const { data: user } = useQuery({
    queryKey: ["/api/auth/user"],
  });

  // Fetch deals
  const { data: deals, isLoading } = useQuery({
    queryKey: ["/api/deals"],
  });

  // Fetch contacts for deal creation
  const { data: contacts } = useQuery({
    queryKey: ["/api/contacts"],
  });

  // Create deal mutation
  const createDealMutation = useMutation({
    mutationFn: async (dealData: any) => {
      const response = await apiRequest("POST", "/api/deals", dealData);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      setIsDialogOpen(false);
      setFormData({ title: "", value: "", stage: "prospecting", contactId: "", probability: 50, expectedCloseDate: "" });
      toast({
        title: "Success",
        description: "Deal created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create deal",
        variant: "destructive",
      });
    }
  });

  // Update deal stage mutation
  const updateDealStageMutation = useMutation({
    mutationFn: async ({ dealId, stage }: { dealId: string; stage: string }) => {
      const response = await apiRequest("PUT", `/api/deals/${dealId}`, { stage });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      toast({
        title: "Success",
        description: "Deal stage updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update deal stage",
        variant: "destructive",
      });
    }
  });

  // Update deal mutation (for editing value, probability, close date)
  const updateDealMutation = useMutation({
    mutationFn: async ({ dealId, updates }: { dealId: string; updates: any }) => {
      const response = await apiRequest("PUT", `/api/deals/${dealId}`, updates);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      setIsEditDialogOpen(false);
      setEditingDeal(null);
      toast({
        title: "Success",
        description: "Deal updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update deal",
        variant: "destructive",
      });
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const dealData = {
      contactId: formData.contactId,
      title: formData.title,
      value: String(formData.value),
      stage: formData.stage,
      probability: formData.probability, // Send as integer (0-100) as expected by database
      expectedCloseDate: formData.expectedCloseDate || undefined, // Send as ISO string, backend will handle conversion
      notes: ""
    };
    createDealMutation.mutate(dealData);
  };

  const handleStageChange = (dealId: string, newStage: string) => {
    updateDealStageMutation.mutate({ dealId, stage: newStage });
  };

  const handleEditDeal = (deal: Deal) => {
    setEditingDeal(deal);
    setEditFormData({
      value: deal.value,
      probability: deal.probability,
      expectedCloseDate: deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toISOString().split('T')[0] : ""
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateDeal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDeal) return;
    
    const updates = {
      value: String(editFormData.value),
      probability: editFormData.probability,
      expectedCloseDate: editFormData.expectedCloseDate || undefined
    };
    
    updateDealMutation.mutate({ dealId: editingDeal.id, updates });
  };

  const filteredDeals = Array.isArray(deals) ? deals.filter((deal: Deal) => 
    selectedStage === "all" || deal.stage === selectedStage
  ) : [];

  const getStageConfig = (stageId: string) => {
    return stages.find(s => s.id === stageId) || stages[0];
  };

  const formatCurrency = (value: string) => {
    const num = parseFloat(value);
    const currency = user?.preferences?.currency || 'USD';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return "Not set";
    const timezone = user?.preferences?.timezone || 'UTC';
    return new Date(dateString).toLocaleDateString('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  return (
    <div className="flex h-screen bg-background">
      <Sidebar />
      
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className="bg-card border-b border-border px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Sales Pipeline</h1>
              <p className="text-sm text-muted-foreground">Track and manage your deals</p>
            </div>
            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
              <DialogTrigger asChild>
                <Button data-testid="button-new-deal">
                  <Plus className="h-4 w-4 mr-2" />
                  New Deal
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Add New Deal</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <Label htmlFor="title">Deal Title</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      placeholder="Deal title"
                      required
                      data-testid="input-deal-title"
                    />
                  </div>
                  <div>
                    <Label htmlFor="value">Deal Value</Label>
                    <Input
                      id="value"
                      type="number"
                      value={formData.value}
                      onChange={(e) => setFormData({ ...formData, value: e.target.value })}
                      placeholder="10000"
                      required
                      data-testid="input-deal-value"
                    />
                  </div>
                  <div>
                    <Label htmlFor="contact">Contact</Label>
                    <Select value={formData.contactId} onValueChange={(value) => setFormData({ ...formData, contactId: value })}>
                      <SelectTrigger data-testid="select-deal-contact">
                        <SelectValue placeholder="Select a contact" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.isArray(contacts) && contacts.map((contact: any) => (
                          <SelectItem key={contact.id} value={contact.id}>
                            {contact.name} - {contact.company}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="stage">Stage</Label>
                    <Select value={formData.stage} onValueChange={(value) => setFormData({ ...formData, stage: value })}>
                      <SelectTrigger data-testid="select-deal-stage">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {stages.filter(s => s.id !== "closed_won" && s.id !== "closed_lost").map((stage) => (
                          <SelectItem key={stage.id} value={stage.id}>
                            {stage.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="probability">Probability (%)</Label>
                    <Input
                      id="probability"
                      type="number"
                      min="0"
                      max="100"
                      value={formData.probability}
                      onChange={(e) => setFormData({ ...formData, probability: parseInt(e.target.value) })}
                      data-testid="input-deal-probability"
                    />
                  </div>
                  <div>
                    <Label htmlFor="expectedCloseDate">Expected Close Date</Label>
                    <Input
                      id="expectedCloseDate"
                      type="date"
                      value={formData.expectedCloseDate}
                      onChange={(e) => setFormData({ ...formData, expectedCloseDate: e.target.value })}
                      data-testid="input-deal-close-date"
                    />
                  </div>
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={createDealMutation.isPending}
                    data-testid="button-save-deal"
                  >
                    {createDealMutation.isPending ? "Creating..." : "Create Deal"}
                  </Button>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 overflow-y-auto p-6 bg-muted/20">
          {/* Stage Filter */}
          <div className="flex items-center space-x-4 mb-6">
            <Filter className="h-4 w-4 text-muted-foreground" />
            <Select value={selectedStage} onValueChange={setSelectedStage}>
              <SelectTrigger className="w-48" data-testid="select-filter-stage">
                <SelectValue placeholder="Filter by stage" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Stages</SelectItem>
                {stages.map((stage) => (
                  <SelectItem key={stage.id} value={stage.id}>
                    {stage.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Pipeline Summary */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
            {stages.slice(0, 4).map((stage) => {
              const stageDeals = Array.isArray(deals) ? deals.filter((deal: Deal) => deal.stage === stage.id) : [];
              const totalValue = stageDeals.reduce((sum, deal) => sum + parseFloat(deal.value || "0"), 0);
              
              return (
                <Card key={stage.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-medium text-muted-foreground">{stage.label}</p>
                        <p className="text-2xl font-bold">{stageDeals.length}</p>
                        <p className="text-sm text-muted-foreground">{formatCurrency(totalValue.toString())}</p>
                      </div>
                      <TrendingUp className="h-8 w-8 text-muted-foreground" />
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Deals Grid */}
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i}>
                  <CardHeader>
                    <Skeleton className="h-6 w-32" />
                    <Skeleton className="h-4 w-24" />
                  </CardHeader>
                  <CardContent>
                    <Skeleton className="h-4 w-full mb-2" />
                    <Skeleton className="h-4 w-3/4" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredDeals.length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <p className="text-muted-foreground">No deals found. Create your first deal to get started.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredDeals.map((deal: Deal) => {
                const stageConfig = getStageConfig(deal.stage);
                return (
                  <Card key={deal.id} data-testid={`card-deal-${deal.id}`}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <CardTitle className="text-lg" data-testid={`text-deal-title-${deal.id}`}>
                              {deal.title}
                            </CardTitle>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => handleEditDeal(deal)}
                              data-testid={`button-edit-deal-${deal.id}`}
                            >
                              <Pencil className="h-3 w-3" />
                            </Button>
                          </div>
                          <p className="text-sm text-muted-foreground" data-testid={`text-deal-contact-${deal.id}`}>
                            {deal.contact?.name || 'Unknown Contact'} - {deal.contact?.company || 'Unknown Company'}
                          </p>
                        </div>
                        <Badge className={`${stageConfig.color} border-0`} data-testid={`badge-stage-${deal.id}`}>
                          {stageConfig.label}
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="flex items-center text-sm">
                          <DollarSign className="h-4 w-4 mr-2 text-green-600" />
                          <span className="font-semibold" data-testid={`text-deal-value-${deal.id}`}>
                            {formatCurrency(deal.value)}
                          </span>
                        </div>
                        <div className="flex items-center text-sm text-muted-foreground">
                          <TrendingUp className="h-4 w-4 mr-2" />
                          <span data-testid={`text-deal-probability-${deal.id}`}>
                            {deal.probability}% probability
                          </span>
                        </div>
                        <div className="flex items-center text-sm text-muted-foreground">
                          <User className="h-4 w-4 mr-2" />
                          <span data-testid={`text-deal-contact-email-${deal.id}`}>
                            {deal.contact?.email || 'no-email@unknown.com'}
                          </span>
                        </div>
                      </div>

                      {/* Deal Timeline & Status */}
                      <div className="mt-3 p-3 bg-muted/50 rounded-lg space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center">
                            <Clock className="h-4 w-4 mr-2 text-blue-600" />
                            <span className="font-medium" data-testid={`text-days-running-${deal.id}`}>
                              {calculateDaysRunning(deal.createdAt)} days running
                            </span>
                          </div>
                        </div>
                        
                        <div className="flex items-center justify-between text-sm">
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-2 text-purple-600" />
                            <span className="font-medium">Close Date:</span>
                          </div>
                          <span className="font-semibold" data-testid={`text-deal-close-date-${deal.id}`}>
                            {formatDate(deal.expectedCloseDate)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-sm">
                          {(() => {
                            const dealStatus = getDealStatus(deal.expectedCloseDate);
                            const StatusIcon = dealStatus.status === 'delayed' ? AlertCircle : 
                                             dealStatus.status === 'on-track' ? CheckCircle : Clock;
                            return (
                              <>
                                <div className="flex items-center">
                                  <StatusIcon className={`h-4 w-4 mr-2 ${dealStatus.color}`} />
                                  <span className="font-medium">Status:</span>
                                </div>
                                <span className={`font-bold ${dealStatus.color}`} data-testid={`text-deal-status-${deal.id}`}>
                                  {dealStatus.text}
                                </span>
                              </>
                            );
                          })()}
                        </div>
                      </div>
                      
                      {/* Stage Management */}
                      <div className="mt-4 pt-4 border-t border-border">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Stage:</span>
                          <Select 
                            value={deal.stage} 
                            onValueChange={(newStage) => handleStageChange(deal.id, newStage)}
                            disabled={updateDealStageMutation.isPending}
                          >
                            <SelectTrigger className="w-32 h-8" data-testid={`select-stage-${deal.id}`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {stages.map((stage) => (
                                <SelectItem key={stage.id} value={stage.id}>
                                  {stage.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>

                      {/* AI Coaching */}
                      <div className="mt-3">
                        <Button
                          variant="outline"
                          size="sm"
                          className="w-full"
                          onClick={() => setSelectedDeal({ id: deal.id, title: deal.title })}
                          data-testid={`button-ai-coaching-${deal.id}`}
                        >
                          <FileText className="h-4 w-4 mr-2" />
                          AI Coaching
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </main>
      </div>

      {selectedDeal && (
        <DealDetailDialog
          dealId={selectedDeal.id}
          dealTitle={selectedDeal.title}
          open={!!selectedDeal}
          onOpenChange={(open) => !open && setSelectedDeal(null)}
        />
      )}

      {/* Edit Deal Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Deal: {editingDeal?.title}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateDeal} className="space-y-4">
            <div>
              <Label htmlFor="edit-value">Deal Value</Label>
              <Input
                id="edit-value"
                type="number"
                value={editFormData.value}
                onChange={(e) => setEditFormData({ ...editFormData, value: e.target.value })}
                placeholder="10000"
                required
                data-testid="input-edit-deal-value"
              />
            </div>
            <div>
              <Label htmlFor="edit-probability">Probability (%)</Label>
              <Input
                id="edit-probability"
                type="number"
                min="0"
                max="100"
                value={editFormData.probability}
                onChange={(e) => setEditFormData({ ...editFormData, probability: parseInt(e.target.value) })}
                data-testid="input-edit-deal-probability"
              />
            </div>
            <div>
              <Label htmlFor="edit-expectedCloseDate">Expected Close Date</Label>
              <Input
                id="edit-expectedCloseDate"
                type="date"
                value={editFormData.expectedCloseDate}
                onChange={(e) => setEditFormData({ ...editFormData, expectedCloseDate: e.target.value })}
                data-testid="input-edit-deal-close-date"
              />
            </div>
            <Button 
              type="submit" 
              className="w-full" 
              disabled={updateDealMutation.isPending}
              data-testid="button-save-edit-deal"
            >
              {updateDealMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
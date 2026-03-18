import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Upload, FileText, Download, Trash2, Sparkles,
  MessageSquare, Loader2, CheckCircle, AlertCircle, Clock,
  ArrowRight, CalendarClock, Mail, Check, X, Bot
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";

interface DealDetailDialogProps {
  dealId: string;
  dealTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

interface Document {
  id: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  uploadedAt: string;
}

interface Suggestion {
  id: string;
  title: string;
  body: string;
  suggestionType: string;
  confidence: string;
  isRead: boolean;
  createdAt: string;
}

interface ProposedAction {
  actionType: 'update_stage' | 'create_task' | 'draft_email';
  description: string;
  payload: any;
}

interface AgentResponse {
  message: string;
  proposedActions: ProposedAction[];
}

interface ChatEntry {
  role: 'user' | 'agent';
  text: string;
  proposedActions?: ProposedAction[];
  dismissedActions?: Set<number>;
}

const ACTION_ICONS: Record<string, React.ReactNode> = {
  update_stage: <ArrowRight className="h-4 w-4 text-blue-600" />,
  create_task:  <CalendarClock className="h-4 w-4 text-amber-600" />,
  draft_email:  <Mail className="h-4 w-4 text-purple-600" />,
};

const ACTION_COLORS: Record<string, string> = {
  update_stage: 'border-blue-200 bg-blue-50 dark:bg-blue-950/30',
  create_task:  'border-amber-200 bg-amber-50 dark:bg-amber-950/30',
  draft_email:  'border-purple-200 bg-purple-50 dark:bg-purple-950/30',
};

export function DealDetailDialog({ dealId, dealTitle, open, onOpenChange }: DealDetailDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [dismissedByEntry, setDismissedByEntry] = useState<Record<number, Set<number>>>({});
  const { toast } = useToast();

  const { data: documents, isLoading: documentsLoading } = useQuery<Document[]>({
    queryKey: ['/api/deals', dealId, 'documents'],
    enabled: open,
  });

  const { data: suggestions, isLoading: suggestionsLoading } = useQuery<Suggestion[]>({
    queryKey: ['/api/deals', dealId, 'suggestions'],
    enabled: open,
  });

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const response = await fetch(`/api/deals/${dealId}/documents`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });
      if (!response.ok) throw new Error('Upload failed');
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'documents'] });
      setSelectedFile(null);
      toast({ title: "Success", description: "Document uploaded. Processing will begin shortly." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to upload document", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await apiRequest("DELETE", `/api/deals/${dealId}/documents/${documentId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'documents'] });
      toast({ title: "Success", description: "Document deleted." });
    },
  });

  const generateInsightsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/deals/${dealId}/generate-insights`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'suggestions'] });
      toast({ title: "Success", description: "AI insights generated successfully." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to generate insights", variant: "destructive" });
    },
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (suggestionId: string) => {
      const response = await apiRequest("PATCH", `/api/deals/${dealId}/suggestions/${suggestionId}/read`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'suggestions'] });
    },
  });

  // Agentic chat — uses the dedicated /agent endpoint
  const askAgentMutation = useMutation({
    mutationFn: async (userMessage: string): Promise<AgentResponse> => {
      const response = await apiRequest("POST", `/api/deals/${dealId}/agent`, { message: userMessage });
      return response.json();
    },
    onSuccess: (data, userMessage) => {
      setChatHistory(prev => [
        ...prev,
        { role: 'user', text: userMessage },
        { role: 'agent', text: data.message, proposedActions: data.proposedActions },
      ]);
      setMessage("");
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to get agent response", variant: "destructive" });
    },
  });

  // Execute an approved proposed action — each action type hits its own dedicated endpoint
  const executeActionMutation = useMutation({
    mutationFn: async ({ actionType, payload }: { actionType: string; payload: any }) => {
      if (actionType === 'update_stage') {
        // Hit the existing deal update endpoint directly
        const response = await apiRequest("PUT", `/api/deals/${payload.dealId}`, { stage: payload.newStage });
        return response.json();
      }

      if (actionType === 'create_task') {
        // Hit the existing activities endpoint directly
        const response = await apiRequest("POST", `/api/activities`, {
          contactId: payload.contactId || '',
          dealId: payload.dealId,
          type: payload.activityType,
          subject: payload.subject,
          scheduledAt: payload.suggestedDate,
        });
        return response.json();
      }

      if (actionType === 'draft_email') {
        // Hit the new dedicated save-email-template endpoint
        const response = await apiRequest("POST", `/api/email-templates`, {
          contactId: payload.contactId || '',
          subject: payload.subject,
          content: payload.body,
          type: 'proposal',
        });
        return response.json();
      }

      throw new Error(`Unknown actionType: ${actionType}`);
    },
    onSuccess: (_data, { actionType }) => {
      const labels: Record<string, string> = {
        update_stage: "Deal stage updated in the pipeline.",
        create_task:  "Follow-up task scheduled.",
        draft_email:  "Email draft saved to templates.",
      };
      toast({ title: "Action Applied", description: labels[actionType] || "Action executed successfully." });
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activities'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-templates'] });
    },
    onError: (error: any) => {
      toast({ title: "Action Failed", description: error.message || "Could not execute action.", variant: "destructive" });
    },
  });

  const handleApproveAction = (entryIndex: number, actionIndex: number, action: ProposedAction) => {
    executeActionMutation.mutate({ actionType: action.actionType, payload: action.payload });
    // Mark as dismissed after approval so button disappears
    setDismissedByEntry(prev => {
      const set = new Set(prev[entryIndex] ?? []);
      set.add(actionIndex);
      return { ...prev, [entryIndex]: set };
    });
  };

  const handleDismissAction = (entryIndex: number, actionIndex: number) => {
    setDismissedByEntry(prev => {
      const set = new Set(prev[entryIndex] ?? []);
      set.add(actionIndex);
      return { ...prev, [entryIndex]: set };
    });
  };

  const handleSendMessage = () => {
    const trimmed = message.trim();
    if (trimmed) askAgentMutation.mutate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) setSelectedFile(e.target.files[0]);
  };

  const handleDownload = async (documentId: string, originalName: string) => {
    try {
      const response = await fetch(`/api/deals/${dealId}/documents/${documentId}/download`, { credentials: 'include' });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = originalName;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch {
      toast({ title: "Error", description: "Failed to download document", variant: "destructive" });
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'processed': return <CheckCircle className="h-4 w-4 text-green-600" />;
      case 'processing': return <Loader2 className="h-4 w-4 text-blue-600 animate-spin" />;
      case 'failed': return <AlertCircle className="h-4 w-4 text-red-600" />;
      default: return <Clock className="h-4 w-4 text-gray-600" />;
    }
  };

  const getSuggestionColor = (type: string) => {
    switch (type) {
      case 'strategy': return 'bg-purple-100 text-purple-800';
      case 'next_steps': return 'bg-blue-100 text-blue-800';
      case 'risks': return 'bg-red-100 text-red-800';
      case 'opportunities': return 'bg-green-100 text-green-800';
      case 'communication': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>{dealTitle} — AI Coach</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="ask" className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="ask" data-testid="tab-ask">
              <Bot className="h-4 w-4 mr-1" /> SIA Agent
            </TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights">AI Insights</TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents">Documents</TabsTrigger>
          </TabsList>

          {/* ─── AGENTIC CHAT TAB ─────────────────────────────────── */}
          <TabsContent value="ask" className="flex-1 overflow-hidden flex flex-col gap-3">
            <p className="text-xs text-muted-foreground px-1">
              Ask SIA anything about this deal. She can propose CRM actions — like moving the pipeline stage, scheduling a follow-up, or drafting an email — that you review before applying.
            </p>

            {/* Chat history */}
            <ScrollArea className="flex-1 rounded-md border p-3 space-y-3 min-h-0">
              {chatHistory.length === 0 && (
                <div className="flex flex-col items-center justify-center h-32 text-muted-foreground text-sm gap-2">
                  <Bot className="h-8 w-8 opacity-40" />
                  <p>No conversation yet. Ask SIA something about this deal.</p>
                  <div className="flex flex-wrap gap-2 mt-1 justify-center">
                    {["What risks should I watch for?", "Draft a follow-up email", "Move this to Proposal stage"].map(hint => (
                      <button
                        key={hint}
                        onClick={() => { setMessage(hint); }}
                        className="text-xs border rounded-full px-3 py-1 hover:bg-muted transition-colors"
                      >
                        {hint}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {chatHistory.map((entry, entryIndex) => (
                  <div key={entryIndex} className={`flex flex-col gap-1 ${entry.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {/* Message bubble */}
                    <div className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm whitespace-pre-wrap ${
                      entry.role === 'user'
                        ? 'bg-primary text-primary-foreground rounded-br-sm'
                        : 'bg-muted rounded-bl-sm'
                    }`}>
                      {entry.role === 'agent' && (
                        <span className="font-semibold text-xs text-muted-foreground block mb-1">SIA</span>
                      )}
                      {entry.text}
                    </div>

                    {/* Proposed actions (Human-in-the-Loop cards) */}
                    {entry.role === 'agent' && entry.proposedActions && entry.proposedActions.length > 0 && (
                      <div className="w-full max-w-[90%] space-y-2 mt-1">
                        <p className="text-xs text-muted-foreground font-medium px-1">Proposed Actions — review before applying:</p>
                        {entry.proposedActions.map((action, actionIndex) => {
                          const isDismissed = dismissedByEntry[entryIndex]?.has(actionIndex);
                          if (isDismissed) return null;
                          return (
                            <div
                              key={actionIndex}
                              className={`border rounded-xl px-4 py-3 flex items-start justify-between gap-3 ${ACTION_COLORS[action.actionType]}`}
                              data-testid={`proposed-action-${entryIndex}-${actionIndex}`}
                            >
                              <div className="flex items-start gap-2 flex-1 min-w-0">
                                <span className="mt-0.5 shrink-0">{ACTION_ICONS[action.actionType]}</span>
                                <div className="min-w-0">
                                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">
                                    {action.actionType.replace(/_/g, ' ')}
                                  </p>
                                  <p className="text-sm">{action.description}</p>
                                  {action.actionType === 'draft_email' && action.payload?.body && (
                                    <details className="mt-2">
                                      <summary className="text-xs text-muted-foreground cursor-pointer hover:underline">Preview email body</summary>
                                      <pre className="text-xs mt-1 whitespace-pre-wrap font-sans text-foreground/80 border-l-2 pl-2 ml-1">{action.payload.body}</pre>
                                    </details>
                                  )}
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 px-2 text-green-700 border-green-300 hover:bg-green-100"
                                  onClick={() => handleApproveAction(entryIndex, actionIndex, action)}
                                  disabled={executeActionMutation.isPending}
                                  data-testid={`button-approve-action-${entryIndex}-${actionIndex}`}
                                >
                                  <Check className="h-3.5 w-3.5 mr-1" /> Apply
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className="h-7 px-2 text-muted-foreground hover:text-destructive"
                                  onClick={() => handleDismissAction(entryIndex, actionIndex)}
                                  data-testid={`button-dismiss-action-${entryIndex}-${actionIndex}`}
                                >
                                  <X className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}

                {/* Typing indicator */}
                {askAgentMutation.isPending && (
                  <div className="flex items-start gap-2">
                    <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-2 text-sm text-muted-foreground flex items-center gap-2">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      SIA is thinking…
                    </div>
                  </div>
                )}
              </div>
            </ScrollArea>

            {/* Input area */}
            <div className="flex gap-2 items-end">
              <Textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder='e.g. "They agreed to the pricing, move to Proposal" or "Draft a follow-up email"'
                rows={2}
                className="resize-none flex-1"
                data-testid="textarea-agent-message"
              />
              <Button
                onClick={handleSendMessage}
                disabled={!message.trim() || askAgentMutation.isPending}
                data-testid="button-send-message"
                className="self-end"
              >
                {askAgentMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MessageSquare className="h-4 w-4" />}
              </Button>
            </div>
          </TabsContent>

          {/* ─── AI INSIGHTS TAB ──────────────────────────────────── */}
          <TabsContent value="insights" className="flex-1 overflow-auto">
            <div className="space-y-4">
              <Card>
                <CardContent className="pt-6">
                  <Button
                    onClick={() => generateInsightsMutation.mutate()}
                    disabled={generateInsightsMutation.isPending}
                    className="w-full"
                    data-testid="button-generate-insights"
                  >
                    {generateInsightsMutation.isPending ? (
                      <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating Insights...</>
                    ) : (
                      <><Sparkles className="h-4 w-4 mr-2" />Generate AI Insights</>
                    )}
                  </Button>
                </CardContent>
              </Card>

              {suggestionsLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : suggestions && suggestions.length > 0 ? (
                <ScrollArea className="h-[400px]">
                  <div className="space-y-3">
                    {suggestions.map((suggestion) => (
                      <Card key={suggestion.id} className={suggestion.isRead ? 'opacity-60' : ''} data-testid={`suggestion-${suggestion.id}`}>
                        <CardHeader>
                          <div className="flex items-start justify-between">
                            <div className="space-y-1 flex-1">
                              <div className="flex items-center gap-2">
                                <Badge className={getSuggestionColor(suggestion.suggestionType)}>
                                  {suggestion.suggestionType.replace('_', ' ')}
                                </Badge>
                                <Badge variant="outline">
                                  {Math.round(parseFloat(suggestion.confidence) * 100)}% confidence
                                </Badge>
                              </div>
                              <CardTitle className="text-base">{suggestion.title}</CardTitle>
                            </div>
                            {!suggestion.isRead && (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => markAsReadMutation.mutate(suggestion.id)}
                                data-testid={`button-mark-read-${suggestion.id}`}
                              >
                                Mark as read
                              </Button>
                            )}
                          </div>
                        </CardHeader>
                        <CardContent>
                          <p className="text-sm whitespace-pre-wrap">{suggestion.body}</p>
                          <p className="text-xs text-muted-foreground mt-2">
                            {new Date(suggestion.createdAt).toLocaleString()}
                          </p>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <Card>
                  <CardContent className="py-8">
                    <p className="text-sm text-muted-foreground text-center">
                      No AI insights generated yet. Click the button above to generate insights based on your uploaded documents.
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>

          {/* ─── DOCUMENTS TAB ────────────────────────────────────── */}
          <TabsContent value="documents" className="flex-1 overflow-auto">
            <div className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Upload Document</CardTitle>
                  <CardDescription>
                    Upload emails, call summaries, proposals, or other deal-related documents
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <Input
                        type="file"
                        onChange={handleFileSelect}
                        accept=".txt,.md,.json"
                        data-testid="input-file-upload"
                      />
                    </div>
                    <Button
                      onClick={() => selectedFile && uploadMutation.mutate(selectedFile)}
                      disabled={!selectedFile || uploadMutation.isPending}
                      data-testid="button-upload-document"
                    >
                      {uploadMutation.isPending ? (
                        <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                      ) : (
                        <><Upload className="h-4 w-4 mr-2" />Upload</>
                      )}
                    </Button>
                  </div>
                  {selectedFile && (
                    <p className="text-sm text-muted-foreground">
                      Selected: {selectedFile.name} ({formatFileSize(selectedFile.size)})
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Uploaded Documents</CardTitle>
                </CardHeader>
                <CardContent>
                  {documentsLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-16 w-full" />
                      <Skeleton className="h-16 w-full" />
                    </div>
                  ) : documents && documents.length > 0 ? (
                    <ScrollArea className="h-[300px]">
                      <div className="space-y-2">
                        {documents.map((doc) => (
                          <div
                            key={doc.id}
                            className="flex items-center justify-between p-3 border rounded-lg"
                            data-testid={`document-${doc.id}`}
                          >
                            <div className="flex items-center gap-3 flex-1">
                              <FileText className="h-5 w-5 text-muted-foreground" />
                              <div className="flex-1">
                                <p className="font-medium text-sm">{doc.originalName}</p>
                                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                  <span>{formatFileSize(doc.sizeBytes)}</span>
                                  <span>•</span>
                                  <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                {getStatusIcon(doc.status)}
                                <span className="text-xs capitalize">{doc.status}</span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => handleDownload(doc.id, doc.originalName)}
                                data-testid={`button-download-${doc.id}`}
                              >
                                <Download className="h-4 w-4" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => deleteMutation.mutate(doc.id)}
                                data-testid={`button-delete-${doc.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </ScrollArea>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No documents uploaded yet
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  Upload, FileText, Download, Trash2, Sparkles, Send,
  Loader2, CheckCircle, AlertCircle, Clock,
  ArrowRight, CalendarClock, Mail, Check, X, Bot, Zap
} from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";

// ─── Types ────────────────────────────────────────────────────────────────────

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

type ActionState = 'pending' | 'applying' | 'applied' | 'dismissed';

interface ChatEntry {
  role: 'user' | 'agent';
  text: string;
  proposedActions?: ProposedAction[];
}

// ─── Action config ────────────────────────────────────────────────────────────

const ACTION_CONFIG: Record<ProposedAction['actionType'], {
  label: string;
  icon: React.ReactNode;
  gradient: string;
  border: string;
  iconBg: string;
  applyLabel: string;
}> = {
  update_stage: {
    label: 'Move Pipeline Stage',
    icon: <ArrowRight className="h-4 w-4" />,
    gradient: 'from-blue-50 to-indigo-50 dark:from-blue-950/40 dark:to-indigo-950/40',
    border: 'border-blue-200 dark:border-blue-800',
    iconBg: 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-300',
    applyLabel: 'Move Stage',
  },
  create_task: {
    label: 'Schedule Follow-Up',
    icon: <CalendarClock className="h-4 w-4" />,
    gradient: 'from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40',
    border: 'border-amber-200 dark:border-amber-800',
    iconBg: 'bg-amber-100 text-amber-600 dark:bg-amber-900 dark:text-amber-300',
    applyLabel: 'Schedule Task',
  },
  draft_email: {
    label: 'Email Draft Ready',
    icon: <Mail className="h-4 w-4" />,
    gradient: 'from-purple-50 to-violet-50 dark:from-purple-950/40 dark:to-violet-950/40',
    border: 'border-purple-200 dark:border-purple-800',
    iconBg: 'bg-purple-100 text-purple-600 dark:bg-purple-900 dark:text-purple-300',
    applyLabel: 'Save Draft',
  },
};

const QUICK_PROMPTS = [
  { label: '⚠️ What are the risks?', message: 'What risks should I be aware of with this deal?' },
  { label: '✉️ Draft a follow-up email', message: 'Draft a professional follow-up email for this deal.' },
  { label: '📈 Move to next stage', message: 'The prospect is ready to move forward. Update the stage.' },
  { label: '📅 Schedule a call', message: 'Remind me to schedule a follow-up call for tomorrow.' },
];

// ─── Sub-components ───────────────────────────────────────────────────────────

function TypingDots() {
  return (
    <div className="flex items-center gap-1 px-1 py-0.5">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="w-2 h-2 rounded-full bg-muted-foreground/50 animate-bounce"
          style={{ animationDelay: `${i * 0.15}s`, animationDuration: '0.8s' }}
        />
      ))}
    </div>
  );
}

interface ActionCardProps {
  action: ProposedAction;
  state: ActionState;
  onApply: () => void;
  onDismiss: () => void;
}

function ActionCard({ action, state, onApply, onDismiss }: ActionCardProps) {
  const config = ACTION_CONFIG[action.actionType];

  if (state === 'dismissed') return null;

  return (
    <div
      className={`relative rounded-xl border bg-gradient-to-br ${config.gradient} ${config.border} overflow-hidden transition-all duration-300 ${state === 'applied' ? 'opacity-70' : ''}`}
      data-testid={`action-card-${action.actionType}`}
    >
      {/* Applied overlay */}
      {state === 'applied' && (
        <div className="absolute inset-0 flex items-center justify-center bg-white/60 dark:bg-black/40 rounded-xl z-10">
          <div className="flex items-center gap-2 text-green-600 font-semibold text-sm">
            <CheckCircle className="h-5 w-5" />
            Applied to CRM
          </div>
        </div>
      )}

      <div className="p-3 flex items-start gap-3">
        {/* Icon badge */}
        <div className={`shrink-0 rounded-lg p-2 ${config.iconBg}`}>
          {config.icon}
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-0.5">
            {config.label}
          </p>
          <p className="text-sm font-medium leading-snug">{action.description}</p>

          {/* Extra detail for email drafts */}
          {action.actionType === 'draft_email' && action.payload?.body && (
            <details className="mt-2 group">
              <summary className="text-xs text-muted-foreground cursor-pointer select-none hover:text-foreground transition-colors list-none flex items-center gap-1">
                <span className="group-open:rotate-90 transition-transform inline-block">▶</span>
                Preview email body
              </summary>
              <div className="mt-2 p-2 rounded-lg bg-white/70 dark:bg-black/20 border border-white/50 text-xs text-foreground/80 whitespace-pre-wrap font-mono leading-relaxed max-h-32 overflow-y-auto">
                {action.payload.body}
              </div>
            </details>
          )}

          {/* Extra detail for stage move */}
          {action.actionType === 'update_stage' && action.payload?.newStage && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Moving to:</span>
              <Badge variant="secondary" className="text-xs capitalize py-0">
                {action.payload.newStage.replace(/_/g, ' ')}
              </Badge>
            </div>
          )}

          {/* Extra detail for task */}
          {action.actionType === 'create_task' && action.payload?.suggestedDate && (
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Scheduled:</span>
              <span className="text-xs font-medium">
                {new Date(action.payload.suggestedDate).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
              </span>
            </div>
          )}
        </div>

        {/* Action buttons */}
        {state === 'pending' && (
          <div className="shrink-0 flex flex-col gap-1.5">
            <Button
              size="sm"
              className="h-7 px-3 text-xs bg-white dark:bg-zinc-800 text-green-700 dark:text-green-400 border border-green-300 dark:border-green-700 hover:bg-green-50 dark:hover:bg-green-950 shadow-sm"
              variant="outline"
              onClick={onApply}
              data-testid={`button-apply-${action.actionType}`}
            >
              <Check className="h-3 w-3 mr-1" />
              {config.applyLabel}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 px-3 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              onClick={onDismiss}
              data-testid={`button-dismiss-${action.actionType}`}
            >
              <X className="h-3 w-3 mr-1" />
              Dismiss
            </Button>
          </div>
        )}

        {state === 'applying' && (
          <div className="shrink-0 flex items-center justify-center w-20">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function DealDetailDialog({ dealId, dealTitle, open, onOpenChange }: DealDetailDialogProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [message, setMessage] = useState("");
  const [chatHistory, setChatHistory] = useState<ChatEntry[]>([]);
  const [actionStates, setActionStates] = useState<Record<string, ActionState>>({});
  const scrollRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Auto-scroll chat to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatHistory, actionStates]);

  const actionKey = (entryIndex: number, actionIndex: number) => `${entryIndex}-${actionIndex}`;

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
      toast({ title: "Document uploaded", description: "Processing will begin shortly." });
    },
    onError: () => toast({ title: "Upload failed", variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (documentId: string) => {
      const response = await apiRequest("DELETE", `/api/deals/${dealId}/documents/${documentId}`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'documents'] });
      toast({ title: "Document deleted" });
    },
  });

  const generateInsightsMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest("POST", `/api/deals/${dealId}/generate-insights`);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'suggestions'] });
      toast({ title: "Insights generated", description: "AI has analysed this deal." });
    },
    onError: () => toast({ title: "Failed to generate insights", variant: "destructive" }),
  });

  const markAsReadMutation = useMutation({
    mutationFn: async (suggestionId: string) => {
      const response = await apiRequest("PATCH", `/api/deals/${dealId}/suggestions/${suggestionId}/read`);
      return response.json();
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['/api/deals', dealId, 'suggestions'] }),
  });

  // Agentic chat
  const askAgentMutation = useMutation({
    mutationFn: async (userMessage: string): Promise<AgentResponse> => {
      const response = await apiRequest("POST", `/api/deals/${dealId}/agent`, { message: userMessage });
      return response.json();
    },
    onSuccess: (data, userMessage) => {
      const entryIndex = chatHistory.length + 1; // +1 because we're adding user message first
      setChatHistory(prev => [
        ...prev,
        { role: 'user', text: userMessage },
        { role: 'agent', text: data.message, proposedActions: data.proposedActions },
      ]);
      // Initialise all actions as 'pending'
      if (data.proposedActions?.length) {
        const agentEntryIndex = chatHistory.length + 1;
        setActionStates(prev => {
          const next = { ...prev };
          data.proposedActions.forEach((_, i) => {
            next[actionKey(agentEntryIndex, i)] = 'pending';
          });
          return next;
        });
      }
      setMessage("");
    },
    onError: () => toast({ title: "SIA couldn't respond", description: "Please try again.", variant: "destructive" }),
  });

  // Execute an approved action — each type hits its own endpoint
  const executeActionMutation = useMutation({
    mutationFn: async ({ actionType, payload, key }: { actionType: string; payload: any; key: string }) => {
      setActionStates(prev => ({ ...prev, [key]: 'applying' }));

      if (actionType === 'update_stage') {
        const response = await apiRequest("PUT", `/api/deals/${payload.dealId}`, { stage: payload.newStage });
        return response.json();
      }
      if (actionType === 'create_task') {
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
    onSuccess: (_data, { actionType, key }) => {
      setActionStates(prev => ({ ...prev, [key]: 'applied' }));
      const labels: Record<string, string> = {
        update_stage: 'Deal moved to new stage.',
        create_task: 'Follow-up scheduled in your activities.',
        draft_email: 'Email draft saved to templates.',
      };
      toast({ title: '✓ Applied', description: labels[actionType] || 'Action applied.' });
      queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
      queryClient.invalidateQueries({ queryKey: ['/api/activities'] });
      queryClient.invalidateQueries({ queryKey: ['/api/email-templates'] });
    },
    onError: (_err, { key }) => {
      setActionStates(prev => ({ ...prev, [key]: 'pending' }));
      toast({ title: 'Action failed', description: 'Could not execute. Please try again.', variant: 'destructive' });
    },
  });

  const handleApprove = (entryIndex: number, actionIndex: number, action: ProposedAction) => {
    const key = actionKey(entryIndex, actionIndex);
    executeActionMutation.mutate({ actionType: action.actionType, payload: action.payload, key });
  };

  const handleDismiss = (entryIndex: number, actionIndex: number) => {
    setActionStates(prev => ({ ...prev, [actionKey(entryIndex, actionIndex)]: 'dismissed' }));
  };

  const handleSend = () => {
    const trimmed = message.trim();
    if (trimmed && !askAgentMutation.isPending) askAgentMutation.mutate(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const handleQuickPrompt = (msg: string) => {
    if (!askAgentMutation.isPending) askAgentMutation.mutate(msg);
  };

  const handleDownload = async (documentId: string, originalName: string) => {
    try {
      const response = await fetch(`/api/deals/${dealId}/documents/${documentId}/download`, { credentials: 'include' });
      if (!response.ok) throw new Error('Download failed');
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = originalName;
      document.body.appendChild(a); a.click();
      window.URL.revokeObjectURL(url); document.body.removeChild(a);
    } catch {
      toast({ title: "Download failed", variant: "destructive" });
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
      case 'strategy': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/50 dark:text-purple-300';
      case 'next_steps': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/50 dark:text-blue-300';
      case 'risks': return 'bg-red-100 text-red-800 dark:bg-red-900/50 dark:text-red-300';
      case 'opportunities': return 'bg-green-100 text-green-800 dark:bg-green-900/50 dark:text-green-300';
      case 'communication': return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/50 dark:text-yellow-300';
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
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden flex flex-col p-0">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 pt-5 pb-3 border-b shrink-0">
          <div>
            <h2 className="text-lg font-semibold leading-none">{dealTitle}</h2>
            <p className="text-xs text-muted-foreground mt-0.5">AI Deal Coach</p>
          </div>
        </div>

        <Tabs defaultValue="agent" className="flex-1 overflow-hidden flex flex-col">
          <TabsList className="mx-6 mt-2 grid w-[calc(100%-3rem)] grid-cols-3 shrink-0">
            <TabsTrigger value="agent" data-testid="tab-ask" className="gap-1.5">
              <Zap className="h-3.5 w-3.5" /> SIA Agent
            </TabsTrigger>
            <TabsTrigger value="insights" data-testid="tab-insights" className="gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> Insights
            </TabsTrigger>
            <TabsTrigger value="documents" data-testid="tab-documents" className="gap-1.5">
              <FileText className="h-3.5 w-3.5" /> Documents
            </TabsTrigger>
          </TabsList>

          {/* ══════════════════════════════════════════════════════════════
              SIA AGENT TAB
          ══════════════════════════════════════════════════════════════ */}
          <TabsContent value="agent" className="flex-1 overflow-hidden flex flex-col m-0 px-6 pb-4 pt-3 gap-3">

            {/* Chat scroll area */}
            <div
              ref={scrollRef}
              className="flex-1 overflow-y-auto rounded-xl border bg-muted/20 p-4 space-y-5 min-h-0 scroll-smooth"
            >
              {/* Empty state */}
              {chatHistory.length === 0 && !askAgentMutation.isPending && (
                <div className="flex flex-col items-center justify-center h-full gap-4 py-6 text-center">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-lg">
                    <Bot className="h-7 w-7 text-white" />
                  </div>
                  <div>
                    <p className="font-semibold text-sm">Meet SIA — your Sales Intelligence Agent</p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-xs">
                      Ask anything about this deal. SIA can move stages, schedule tasks, and draft emails — all with your approval.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 justify-center max-w-sm">
                    {QUICK_PROMPTS.map(p => (
                      <button
                        key={p.message}
                        onClick={() => handleQuickPrompt(p.message)}
                        className="text-xs border rounded-full px-3 py-1.5 bg-background hover:bg-muted transition-colors shadow-sm"
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Messages */}
              <div className="space-y-5">
                {chatHistory.map((entry, entryIndex) => (
                  <div key={entryIndex} className={`flex gap-2.5 ${entry.role === 'user' ? 'justify-end' : 'justify-start'}`}>

                    {/* SIA avatar */}
                    {entry.role === 'agent' && (
                      <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow">
                        <Bot className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}

                    <div className={`flex flex-col gap-2 ${entry.role === 'user' ? 'items-end max-w-[75%]' : 'items-start max-w-[85%]'}`}>
                      {/* Bubble */}
                      <div className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap shadow-sm ${
                        entry.role === 'user'
                          ? 'bg-primary text-primary-foreground rounded-br-sm'
                          : 'bg-background border rounded-bl-sm'
                      }`}>
                        {entry.role === 'agent' && (
                          <span className="text-[10px] font-bold uppercase tracking-widest text-violet-500 block mb-1">SIA</span>
                        )}
                        {entry.text}
                      </div>

                      {/* ── Proposed Action Cards ── */}
                      {entry.role === 'agent' && entry.proposedActions && entry.proposedActions.length > 0 && (
                        <div className="w-full space-y-2">
                          <div className="flex items-center gap-1.5 px-1">
                            <Zap className="h-3 w-3 text-amber-500" />
                            <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                              {entry.proposedActions.length} action{entry.proposedActions.length > 1 ? 's' : ''} proposed — review &amp; apply
                            </p>
                          </div>
                          {entry.proposedActions.map((action, actionIndex) => {
                            const key = actionKey(entryIndex, actionIndex);
                            const state: ActionState = actionStates[key] ?? 'pending';
                            return (
                              <ActionCard
                                key={actionIndex}
                                action={action}
                                state={state}
                                onApply={() => handleApprove(entryIndex, actionIndex, action)}
                                onDismiss={() => handleDismiss(entryIndex, actionIndex)}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {/* Typing indicator */}
                {askAgentMutation.isPending && (
                  <div className="flex gap-2.5 justify-start">
                    <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shrink-0 mt-1 shadow">
                      <Bot className="h-3.5 w-3.5 text-white" />
                    </div>
                    <div className="bg-background border rounded-2xl rounded-bl-sm px-4 py-3 shadow-sm">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-violet-500 block mb-1">SIA</span>
                      <TypingDots />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Input bar */}
            <div className="flex gap-2 items-end shrink-0">
              <Textarea
                value={message}
                onChange={e => setMessage(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder='Message SIA… e.g. "They agreed to pricing, move to Proposal and draft a summary email"'
                rows={2}
                className="resize-none flex-1 text-sm rounded-xl"
                data-testid="textarea-agent-message"
                disabled={askAgentMutation.isPending}
              />
              <Button
                onClick={handleSend}
                disabled={!message.trim() || askAgentMutation.isPending}
                className="self-end rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 hover:from-violet-600 hover:to-indigo-700 text-white shadow"
                data-testid="button-send-message"
              >
                {askAgentMutation.isPending
                  ? <Loader2 className="h-4 w-4 animate-spin" />
                  : <Send className="h-4 w-4" />
                }
              </Button>
            </div>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════
              AI INSIGHTS TAB
          ══════════════════════════════════════════════════════════════ */}
          <TabsContent value="insights" className="flex-1 overflow-auto m-0 px-6 pb-4 pt-3">
            <div className="space-y-4">
              <Button
                onClick={() => generateInsightsMutation.mutate()}
                disabled={generateInsightsMutation.isPending}
                className="w-full"
                data-testid="button-generate-insights"
              >
                {generateInsightsMutation.isPending
                  ? <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Generating…</>
                  : <><Sparkles className="h-4 w-4 mr-2" />Generate AI Insights</>
                }
              </Button>

              {suggestionsLoading ? (
                <div className="space-y-3">
                  <Skeleton className="h-32 w-full" />
                  <Skeleton className="h-32 w-full" />
                </div>
              ) : suggestions && suggestions.length > 0 ? (
                <div className="space-y-3">
                  {suggestions.map(suggestion => (
                    <Card key={suggestion.id} className={suggestion.isRead ? 'opacity-60' : ''} data-testid={`suggestion-${suggestion.id}`}>
                      <CardHeader className="pb-2">
                        <div className="flex items-start justify-between">
                          <div className="space-y-1 flex-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge className={getSuggestionColor(suggestion.suggestionType)}>
                                {suggestion.suggestionType.replace('_', ' ')}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {Math.round(parseFloat(suggestion.confidence) * 100)}% confidence
                              </Badge>
                            </div>
                            <CardTitle className="text-sm">{suggestion.title}</CardTitle>
                          </div>
                          {!suggestion.isRead && (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-xs shrink-0"
                              onClick={() => markAsReadMutation.mutate(suggestion.id)}
                              data-testid={`button-mark-read-${suggestion.id}`}
                            >
                              Mark read
                            </Button>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-sm whitespace-pre-wrap text-muted-foreground">{suggestion.body}</p>
                        <p className="text-xs text-muted-foreground mt-2">{new Date(suggestion.createdAt).toLocaleString()}</p>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                  <Sparkles className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-sm text-muted-foreground">No insights yet — click Generate to analyse this deal.</p>
                </div>
              )}
            </div>
          </TabsContent>

          {/* ══════════════════════════════════════════════════════════════
              DOCUMENTS TAB
          ══════════════════════════════════════════════════════════════ */}
          <TabsContent value="documents" className="flex-1 overflow-auto m-0 px-6 pb-4 pt-3">
            <div className="space-y-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Upload Document</CardTitle>
                  <CardDescription className="text-xs">
                    Upload emails, call summaries, proposals, or contracts. SIA will read them to give better coaching.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Input
                      type="file"
                      onChange={e => e.target.files?.[0] && setSelectedFile(e.target.files[0])}
                      accept=".txt,.md,.json"
                      className="flex-1 text-sm"
                      data-testid="input-file-upload"
                    />
                    <Button
                      onClick={() => selectedFile && uploadMutation.mutate(selectedFile)}
                      disabled={!selectedFile || uploadMutation.isPending}
                      data-testid="button-upload-document"
                      size="sm"
                    >
                      {uploadMutation.isPending
                        ? <><Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />Uploading</>
                        : <><Upload className="h-3.5 w-3.5 mr-1.5" />Upload</>
                      }
                    </Button>
                  </div>
                  {selectedFile && (
                    <p className="text-xs text-muted-foreground">
                      {selectedFile.name} · {formatFileSize(selectedFile.size)}
                    </p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Uploaded Documents</CardTitle>
                </CardHeader>
                <CardContent>
                  {documentsLoading ? (
                    <div className="space-y-2">
                      <Skeleton className="h-14 w-full" />
                      <Skeleton className="h-14 w-full" />
                    </div>
                  ) : documents && documents.length > 0 ? (
                    <div className="space-y-2 max-h-72 overflow-y-auto">
                      {documents.map(doc => (
                        <div key={doc.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/30 transition-colors" data-testid={`document-${doc.id}`}>
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                            <div className="min-w-0">
                              <p className="font-medium text-sm truncate">{doc.originalName}</p>
                              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                                <span>{formatFileSize(doc.sizeBytes)}</span>
                                <span>·</span>
                                <span>{new Date(doc.uploadedAt).toLocaleDateString()}</span>
                                <span>·</span>
                                {getStatusIcon(doc.status)}
                                <span className="capitalize">{doc.status}</span>
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0" onClick={() => handleDownload(doc.id, doc.originalName)} data-testid={`button-download-${doc.id}`}>
                              <Download className="h-3.5 w-3.5" />
                            </Button>
                            <Button size="sm" variant="ghost" className="h-7 w-7 p-0 hover:text-destructive" onClick={() => deleteMutation.mutate(doc.id)} data-testid={`button-delete-${doc.id}`}>
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex flex-col items-center justify-center py-10 text-center gap-2">
                      <FileText className="h-8 w-8 text-muted-foreground/40" />
                      <p className="text-sm text-muted-foreground">No documents yet</p>
                    </div>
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

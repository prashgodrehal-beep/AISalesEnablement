import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Clock, Mail, Upload, Bot, Plus, Save, Play, Pause, Settings, FileSpreadsheet, Calendar, Users, TrendingUp, Download, CheckCircle } from "lucide-react";

interface AutomationRule {
  id: string;
  name: string;
  type: string;
  isActive: boolean;
  schedule: string;
  recipients: string[];
  conditions: any;
  settings: any;
  lastRun?: string;
  nextRun?: string;
  createdAt: string;
}

interface PipelineUpload {
  id: string;
  filename: string;
  originalName: string;
  rowCount: number;
  status: string;
  uploadedAt: string;
  errorMessage?: string;
}

const automationTypes = [
  { id: "daily_report", label: "Daily Sales Report", icon: Calendar, description: "Send daily activity reports to sales reps" },
  { id: "weekly_analytics", label: "Weekly Analytics", icon: TrendingUp, description: "Weekly performance reports for sales managers" },
  { id: "inactivity_nudge", label: "Inactivity Alerts", icon: Mail, description: "Alert reps about stale leads requiring follow-up" },
  { id: "custom", label: "Custom Automation", icon: Bot, description: "Create custom AI-powered automations" }
];

function ImportExcelPipeline() {
  const [salesHeadEmail, setSalesHeadEmail] = useState("");
  const [createRules, setCreateRules] = useState(true);
  const { toast } = useToast();

  // Import Excel pipeline mutation
  const importExcelMutation = useMutation({
    mutationFn: async (data: { fileName: string; salesHeadEmail?: string; createAutomationRules: boolean }) => {
      const response = await apiRequest("POST", "/api/excel/import-specific-file", data);
      return response.json();
    },
    onSuccess: (data) => {
      toast({ 
        title: "Import Successful!", 
        description: `Imported ${data.import.importedContacts} contacts, ${data.import.importedDeals} deals, and created ${data.automation.rulesCreated} automation rules.`
      });
      queryClient.invalidateQueries({ queryKey: ["/api/contacts"] });
      queryClient.invalidateQueries({ queryKey: ["/api/deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automation/rules"] });
    },
    onError: (error: any) => {
      toast({ 
        title: "Import Failed", 
        description: error.message || "Failed to import Excel pipeline data", 
        variant: "destructive" 
      });
    }
  });

  const handleImportPipeline = () => {
    if (!salesHeadEmail && createRules) {
      toast({
        title: "Email Required",
        description: "Please provide sales head email for automation rules",
        variant: "destructive"
      });
      return;
    }

    importExcelMutation.mutate({
      fileName: "sales_pipeline_b2b_1757857140959.xlsx",
      salesHeadEmail: salesHeadEmail || undefined,
      createAutomationRules: createRules
    });
  };

  return (
    <div className="space-y-6">
      <div className="border-2 border-blue-200 rounded-lg p-4 bg-blue-50 dark:bg-blue-950">
        <div className="flex items-center gap-2 mb-2">
          <FileSpreadsheet className="w-5 h-5 text-blue-600" />
          <span className="font-medium text-blue-900 dark:text-blue-100">Excel File Ready for Import</span>
        </div>
        <p className="text-sm text-blue-700 dark:text-blue-300 mb-3">
          Your B2B sales pipeline Excel file contains <strong>100+ deals</strong> with sales reps: Ramesh Kumar, Priya Nair, Sunil Verma, and others.
        </p>
        <div className="text-xs text-blue-600 dark:text-blue-400">
          File: sales_pipeline_b2b_1757857140959.xlsx • 12 sheets • Deals, Contacts, Products, Users
        </div>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="sales-head-email">Sales Head Email (for weekly analytics reports)</Label>
          <Input
            id="sales-head-email"
            type="email"
            placeholder="manager@company.com"
            value={salesHeadEmail}
            onChange={(e) => setSalesHeadEmail(e.target.value)}
            data-testid="input-sales-head-email"
            className="mt-1"
          />
          <p className="text-xs text-muted-foreground mt-1">
            The sales manager who will receive weekly analytics and team performance reports
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <Switch
            id="create-automation-rules"
            checked={createRules}
            onCheckedChange={setCreateRules}
            data-testid="switch-create-rules"
          />
          <Label htmlFor="create-automation-rules">Create default AI automation rules</Label>
        </div>

        {createRules && (
          <div className="bg-gray-50 dark:bg-gray-900 p-3 rounded border text-sm">
            <p className="font-medium mb-2">Default automation rules that will be created:</p>
            <ul className="space-y-1 text-muted-foreground">
              <li>• <strong>Daily Sales Activity Report</strong> - 8 AM weekdays for all sales reps</li>
              <li>• <strong>Weekly Analytics Report</strong> - 9 AM Mondays for sales head</li>
              <li>• <strong>Stale Lead Alert System</strong> - 10 AM daily for inactive leads (7+ days)</li>
            </ul>
          </div>
        )}
      </div>

      <Button
        onClick={handleImportPipeline}
        disabled={importExcelMutation.isPending}
        className="w-full"
        data-testid="button-import-pipeline"
      >
        <Download className="w-4 h-4 mr-2" />
        {importExcelMutation.isPending ? "Importing Pipeline Data..." : "Import Pipeline & Setup AI Agent"}
      </Button>

      {importExcelMutation.isSuccess && (
        <div className="flex items-center gap-2 text-green-600 bg-green-50 dark:bg-green-950 p-3 rounded">
          <CheckCircle className="w-5 h-5" />
          <span className="text-sm font-medium">Pipeline imported successfully! AI automation rules are now active.</span>
        </div>
      )}
    </div>
  );
}

export default function Automation() {
  const [selectedTab, setSelectedTab] = useState("rules");
  const [isCreatingRule, setIsCreatingRule] = useState(false);
  const [ruleFormData, setRuleFormData] = useState({
    name: "",
    type: "daily_report",
    schedule: "0 8 * * 1-5", // 8 AM weekdays
    recipients: "",
    conditions: {},
    settings: {}
  });
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const { toast } = useToast();

  // Fetch automation rules
  const { data: automationRules, isLoading: rulesLoading } = useQuery({
    queryKey: ["/api/automation/rules"],
  });

  // Fetch automation logs
  const { data: automationLogs, isLoading: logsLoading } = useQuery({
    queryKey: ["/api/automation/logs"],
  });

  // Fetch pipeline uploads
  const { data: pipelineUploads, isLoading: uploadsLoading } = useQuery({
    queryKey: ["/api/automation/uploads"],
  });

  // Create automation rule mutation
  const createRuleMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/automation/rules", {
      ...data,
      recipients: data.recipients.split(",").map((email: string) => email.trim()).filter(Boolean)
    }).then(res => res.json()),
    onSuccess: () => {
      toast({ title: "Success", description: "Automation rule created successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/automation/rules"] });
      setIsCreatingRule(false);
      setRuleFormData({
        name: "",
        type: "daily_report",
        schedule: "0 8 * * 1-5",
        recipients: "",
        conditions: {},
        settings: {}
      });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create automation rule", variant: "destructive" });
    }
  });

  // Toggle rule mutation
  const toggleRuleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => 
      apiRequest("PATCH", `/api/automation/rules/${id}`, { isActive }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automation/rules"] });
    }
  });

  // Upload pipeline mutation
  const uploadPipelineMutation = useMutation({
    mutationFn: (file: File) => {
      const formData = new FormData();
      formData.append("file", file);
      return fetch("/api/automation/upload-pipeline", {
        method: "POST",
        body: formData
      }).then(res => res.json());
    },
    onSuccess: () => {
      toast({ title: "Success", description: "Pipeline uploaded successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/automation/uploads"] });
      setUploadedFile(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to upload pipeline", variant: "destructive" });
    }
  });

  // Test automation mutation
  const testAutomationMutation = useMutation({
    mutationFn: (ruleId: string) => apiRequest("POST", `/api/automation/test/${ruleId}`).then(res => res.json()),
    onSuccess: () => {
      toast({ title: "Success", description: "Test automation executed successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/automation/logs"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to execute test automation", variant: "destructive" });
    }
  });

  const handleSubmitRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ruleFormData.name || !ruleFormData.recipients) {
      toast({ title: "Error", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    createRuleMutation.mutate(ruleFormData);
  };

  const handleFileUpload = () => {
    if (!uploadedFile) {
      toast({ title: "Error", description: "Please select a file to upload", variant: "destructive" });
      return;
    }
    uploadPipelineMutation.mutate(uploadedFile);
  };

  const getAutomationIcon = (type: string) => {
    const automation = automationTypes.find(t => t.id === type);
    return automation?.icon || Bot;
  };

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Agent Automation</h1>
          <p className="text-muted-foreground mt-1">
            Configure automated nudges, reports, and sales coaching workflows
          </p>
        </div>
        <Button
          onClick={() => setIsCreatingRule(true)}
          data-testid="button-create-rule"
        >
          <Plus className="w-4 h-4 mr-2" />
          Create Rule
        </Button>
      </div>

      <Tabs value={selectedTab} onValueChange={setSelectedTab} className="space-y-6">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="rules" data-testid="tab-rules">
            <Settings className="w-4 h-4 mr-2" />
            Automation Rules
          </TabsTrigger>
          <TabsTrigger value="uploads" data-testid="tab-uploads">
            <Upload className="w-4 h-4 mr-2" />
            Pipeline Uploads
          </TabsTrigger>
          <TabsTrigger value="logs" data-testid="tab-logs">
            <Clock className="w-4 h-4 mr-2" />
            Execution Logs
          </TabsTrigger>
          <TabsTrigger value="settings" data-testid="tab-settings">
            <Bot className="w-4 h-4 mr-2" />
            AI Settings
          </TabsTrigger>
        </TabsList>

        <TabsContent value="rules" className="space-y-4">
          {isCreatingRule && (
            <Card>
              <CardHeader>
                <CardTitle>Create Automation Rule</CardTitle>
                <CardDescription>Set up automated actions for your sales team</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmitRule} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="rule-name">Rule Name *</Label>
                      <Input
                        id="rule-name"
                        value={ruleFormData.name}
                        onChange={(e) => setRuleFormData({ ...ruleFormData, name: e.target.value })}
                        placeholder="e.g., Daily Sales Nudge"
                        data-testid="input-rule-name"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="rule-type">Automation Type</Label>
                      <Select value={ruleFormData.type} onValueChange={(value) => setRuleFormData({ ...ruleFormData, type: value })}>
                        <SelectTrigger data-testid="select-rule-type">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {automationTypes.map((type) => (
                            <SelectItem key={type.id} value={type.id}>
                              {type.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="schedule">Schedule (Cron Format)</Label>
                    <Input
                      id="schedule"
                      value={ruleFormData.schedule}
                      onChange={(e) => setRuleFormData({ ...ruleFormData, schedule: e.target.value })}
                      placeholder="0 8 * * 1-5 (8 AM weekdays)"
                      data-testid="input-schedule"
                    />
                    <p className="text-sm text-muted-foreground">
                      Examples: "0 8 * * 1-5" (8 AM weekdays), "0 9 * * 1" (9 AM Mondays)
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="recipients">Email Recipients *</Label>
                    <Textarea
                      id="recipients"
                      value={ruleFormData.recipients}
                      onChange={(e) => setRuleFormData({ ...ruleFormData, recipients: e.target.value })}
                      placeholder="user1@company.com, user2@company.com"
                      data-testid="textarea-recipients"
                    />
                    <p className="text-sm text-muted-foreground">
                      Comma-separated email addresses
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <Button 
                      type="submit" 
                      disabled={createRuleMutation.isPending}
                      data-testid="button-save-rule"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {createRuleMutation.isPending ? "Creating..." : "Create Rule"}
                    </Button>
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => setIsCreatingRule(false)}
                      data-testid="button-cancel-rule"
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-4">
            {rulesLoading ? (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">Loading automation rules...</div>
                </CardContent>
              </Card>
            ) : automationRules && Array.isArray(automationRules) && automationRules.length > 0 ? (
              automationRules.map((rule: AutomationRule) => {
                const IconComponent = getAutomationIcon(rule.type);
                return (
                  <Card key={rule.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <IconComponent className="w-6 h-6 text-primary" />
                          <div>
                            <CardTitle className="text-lg">{rule.name}</CardTitle>
                            <CardDescription>
                              {automationTypes.find(t => t.id === rule.type)?.description}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={rule.isActive}
                            onCheckedChange={(checked) => toggleRuleMutation.mutate({ id: rule.id, isActive: checked })}
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => testAutomationMutation.mutate(rule.id)}
                            disabled={testAutomationMutation.isPending}
                            data-testid={`button-test-${rule.id}`}
                          >
                            <Play className="w-4 h-4 mr-1" />
                            Test
                          </Button>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-4 text-sm">
                        <div>
                          <strong>Schedule:</strong> {rule.schedule}
                        </div>
                        <div>
                          <strong>Recipients:</strong> {rule.recipients.length} emails
                        </div>
                        {rule.lastRun && (
                          <div>
                            <strong>Last Run:</strong> {new Date(rule.lastRun).toLocaleString()}
                          </div>
                        )}
                        {rule.nextRun && (
                          <div>
                            <strong>Next Run:</strong> {new Date(rule.nextRun).toLocaleString()}
                          </div>
                        )}
                      </div>
                      <div className="flex gap-2 mt-3">
                        <Badge variant={rule.isActive ? "default" : "secondary"}>
                          {rule.isActive ? "Active" : "Inactive"}
                        </Badge>
                        <Badge variant="outline">{rule.type.replace("_", " ")}</Badge>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            ) : (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">
                    <Bot className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No automation rules found.</p>
                    <p className="text-sm">Create your first rule to start automating sales workflows.</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="uploads" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Import Excel Pipeline Data</CardTitle>
              <CardDescription>
                Import your B2B sales pipeline Excel file to populate contacts, deals, and set up automated AI coaching rules
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ImportExcelPipeline />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Upload Pipeline Data</CardTitle>
              <CardDescription>
                Upload Excel files to update your sales pipeline with bulk data
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                  <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 text-gray-400" />
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => setUploadedFile(e.target.files?.[0] || null)}
                    className="hidden"
                    id="file-upload"
                    data-testid="input-file-upload"
                  />
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer text-sm text-muted-foreground hover:text-foreground"
                  >
                    <div>Drop Excel file here or click to browse</div>
                    <div className="text-xs mt-1">Supports .xlsx, .xls, .csv formats</div>
                  </label>
                  {uploadedFile && (
                    <div className="mt-3 text-sm font-medium text-foreground">
                      Selected: {uploadedFile.name}
                    </div>
                  )}
                </div>
                
                <Button
                  onClick={handleFileUpload}
                  disabled={!uploadedFile || uploadPipelineMutation.isPending}
                  data-testid="button-upload-pipeline"
                >
                  <Upload className="w-4 h-4 mr-2" />
                  {uploadPipelineMutation.isPending ? "Uploading..." : "Upload Pipeline"}
                </Button>
              </div>
            </CardContent>
          </Card>

          <div className="grid gap-4">
            {uploadsLoading ? (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">Loading upload history...</div>
                </CardContent>
              </Card>
            ) : pipelineUploads && Array.isArray(pipelineUploads) && pipelineUploads.length > 0 ? (
              pipelineUploads.map((upload: PipelineUpload) => (
                <Card key={upload.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium">{upload.originalName}</div>
                        <div className="text-sm text-muted-foreground">
                          {upload.rowCount} rows • {new Date(upload.uploadedAt).toLocaleString()}
                        </div>
                      </div>
                      <Badge variant={upload.status === "completed" ? "default" : upload.status === "error" ? "destructive" : "secondary"}>
                        {upload.status}
                      </Badge>
                    </div>
                    {upload.errorMessage && (
                      <div className="mt-2 text-sm text-destructive">
                        Error: {upload.errorMessage}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">
                    <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No pipeline uploads found.</p>
                    <p className="text-sm">Upload your first Excel file to get started.</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="logs" className="space-y-4">
          <div className="grid gap-4">
            {logsLoading ? (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">Loading execution logs...</div>
                </CardContent>
              </Card>
            ) : automationLogs && Array.isArray(automationLogs) && automationLogs.length > 0 ? (
              automationLogs.map((log: any) => (
                <Card key={log.id}>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-2">
                      <div className="font-medium">{log.ruleName || `Rule ${log.ruleId}`}</div>
                      <div className="flex items-center gap-2">
                        <Badge variant={log.status === "success" ? "default" : "destructive"}>
                          {log.status}
                        </Badge>
                        <span className="text-sm text-muted-foreground">
                          {new Date(log.executedAt).toLocaleString()}
                        </span>
                      </div>
                    </div>
                    {log.message && (
                      <div className="text-sm text-muted-foreground">{log.message}</div>
                    )}
                    {log.recipientCount > 0 && (
                      <div className="text-sm text-muted-foreground">
                        Sent to {log.recipientCount} recipients
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))
            ) : (
              <Card>
                <CardContent className="p-6">
                  <div className="text-center text-muted-foreground">
                    <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p>No execution logs found.</p>
                    <p className="text-sm">Logs will appear here when automations run.</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </TabsContent>

        <TabsContent value="settings" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>AI Agent Settings</CardTitle>
              <CardDescription>
                Configure global settings for AI-powered automation
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-medium">Email Simulation Mode</div>
                    <div className="text-sm text-muted-foreground">
                      Simulate email sending for testing (requires SENDGRID_API_KEY for real emails)
                    </div>
                  </div>
                  <Switch defaultChecked />
                </div>
                
                <Separator />
                
                <div className="space-y-2">
                  <Label>Inactivity Threshold (Days)</Label>
                  <Input type="number" defaultValue="7" placeholder="7" />
                  <p className="text-sm text-muted-foreground">
                    Send nudges when leads haven't been contacted for this many days
                  </p>
                </div>
                
                <div className="space-y-2">
                  <Label>Default Send Time</Label>
                  <Input type="time" defaultValue="08:00" />
                  <p className="text-sm text-muted-foreground">
                    Default time for scheduled email automations
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
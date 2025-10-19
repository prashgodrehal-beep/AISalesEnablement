import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { BookOpen, Brain, Users, Lightbulb, MessageSquare, Award, Target, Plus, Save, Database, Upload, FileText, Loader2, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

interface KnowledgeEntry {
  id: string;
  title: string;
  content: string;
  category: string;
  tags: string[];
  isActive: boolean;
  version: number;
  createdAt: string;
  updatedAt: string;
}

const categories = [
  { id: "product_info", label: "Product Information", icon: Target, description: "Product features, pricing, and benefits" },
  { id: "customer_personas", label: "Customer Personas", icon: Users, description: "Target customer profiles and pain points" },
  { id: "sales_processes", label: "Sales Processes", icon: Lightbulb, description: "Methodologies, frameworks, and best practices" },
  { id: "objections", label: "Objection Handling", icon: MessageSquare, description: "Common objections and response strategies" },
  { id: "coaching_scenarios", label: "Coaching Scenarios", icon: Brain, description: "Specific sales situations and guidance" },
  { id: "case_studies", label: "Case Studies", icon: Award, description: "Success stories and customer examples" },
  { id: "competitor_analysis", label: "Competitive Intel", icon: BookOpen, description: "Competitive landscape and positioning" }
];

export default function KnowledgeManagement() {
  const [selectedCategory, setSelectedCategory] = useState("product_info");
  const [isAddingNew, setIsAddingNew] = useState(false);
  const [formData, setFormData] = useState({
    title: "",
    content: "",
    category: selectedCategory,
    tags: ""
  });
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  // Fetch knowledge by category
  const { data: knowledgeEntries, isLoading } = useQuery({
    queryKey: ["knowledge", selectedCategory],
    queryFn: () => fetch(`/api/knowledge-base/category/${selectedCategory}`).then(res => res.json()),
    enabled: !!selectedCategory
  });

  // Seed training data mutation
  const seedDataMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/knowledge-base/seed-training-data").then(res => res.json()),
    onSuccess: () => {
      toast({ title: "Success", description: "Training data seeded successfully" });
      queryClient.invalidateQueries({ queryKey: ["knowledge"] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to seed training data", variant: "destructive" });
    }
  });

  // Add new knowledge entry mutation
  const addKnowledgeMutation = useMutation({
    mutationFn: (data: any) => apiRequest("POST", "/api/knowledge-base/prompts", {
      ...data,
      tags: data.tags.split(",").map((tag: string) => tag.trim()).filter(Boolean)
    }).then(res => res.json()),
    onSuccess: () => {
      toast({ title: "Success", description: "Knowledge entry added successfully" });
      queryClient.invalidateQueries({ queryKey: ["knowledge", selectedCategory] });
      setIsAddingNew(false);
      setFormData({ title: "", content: "", category: selectedCategory, tags: "" });
      setUploadedFile(null);
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to add knowledge entry", variant: "destructive" });
    }
  });

  // Delete knowledge entry mutation
  const deleteKnowledgeMutation = useMutation({
    mutationFn: (id: string) => apiRequest("DELETE", `/api/knowledge-base/${id}`).then(res => res.json()),
    onSuccess: () => {
      toast({ title: "Success", description: "Knowledge entry deleted successfully" });
      queryClient.invalidateQueries({ queryKey: ["knowledge", selectedCategory] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete knowledge entry", variant: "destructive" });
    }
  });

  // Document upload and analysis mutation
  const uploadDocumentMutation = useMutation({
    mutationFn: async (file: File) => {
      const formDataUpload = new FormData();
      formDataUpload.append('document', file);
      
      const response = await fetch('/api/knowledge-base/analyze-document', {
        method: 'POST',
        body: formDataUpload,
        credentials: 'include'
      });
      
      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.message || 'Failed to analyze document');
      }
      
      return response.json();
    },
    onSuccess: (data) => {
      // Auto-fill form with extracted data
      setFormData({
        title: data.title,
        content: data.content,
        category: data.category,
        tags: Array.isArray(data.tags) ? data.tags.join(', ') : ''
      });
      setSelectedCategory(data.category);
      toast({ 
        title: "Document Analyzed", 
        description: `Extracted knowledge with ${data.confidence}% confidence. Review and edit before saving.` 
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Analysis Failed", 
        description: error.message || "Failed to analyze document", 
        variant: "destructive" 
      });
      setUploadedFile(null);
    }
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.content) {
      toast({ title: "Error", description: "Please fill in all required fields", variant: "destructive" });
      return;
    }
    addKnowledgeMutation.mutate(formData);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setUploadedFile(file);
      uploadDocumentMutation.mutate(file);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const categoryInfo = categories.find(cat => cat.id === selectedCategory);
  const IconComponent = categoryInfo?.icon || BookOpen;

  return (
    <div className="container mx-auto p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">AI Knowledge Management</h1>
          <p className="text-muted-foreground mt-1">
            Manage training data and coaching prompts for your AI sales agent
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => seedDataMutation.mutate()}
            disabled={seedDataMutation.isPending}
            variant="outline"
            data-testid="button-seed-data"
          >
            <Database className="w-4 h-4 mr-2" />
            {seedDataMutation.isPending ? "Seeding..." : "Seed Training Data"}
          </Button>
          <Button
            onClick={() => setIsAddingNew(true)}
            data-testid="button-add-knowledge"
          >
            <Plus className="w-4 h-4 mr-2" />
            Add Knowledge
          </Button>
        </div>
      </div>

      <Tabs value={selectedCategory} onValueChange={setSelectedCategory} className="space-y-6">
        <TabsList className="grid w-full grid-cols-7 gap-1">
          {categories.map((category) => {
            const Icon = category.icon;
            return (
              <TabsTrigger
                key={category.id}
                value={category.id}
                className="flex flex-col items-center p-3 h-auto"
                data-testid={`tab-${category.id}`}
              >
                <Icon className="w-4 h-4 mb-1" />
                <span className="text-xs">{category.label.split(' ')[0]}</span>
              </TabsTrigger>
            );
          })}
        </TabsList>

        {categories.map((category) => (
          <TabsContent key={category.id} value={category.id} className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-3">
                  <category.icon className="w-6 h-6 text-primary" />
                  <div>
                    <CardTitle>{category.label}</CardTitle>
                    <CardDescription>{category.description}</CardDescription>
                  </div>
                </div>
              </CardHeader>
            </Card>

            {isAddingNew && selectedCategory === category.id && (
              <Card>
                <CardHeader>
                  <CardTitle>Add New {category.label} Entry</CardTitle>
                  <CardDescription>
                    Manually enter details or upload a document to auto-extract information
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-4">
                    {/* Document Upload Section */}
                    <div className="border-2 border-dashed rounded-lg p-4 bg-muted/50">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".txt,.md,.json,.pdf,.xls,.xlsx"
                        onChange={handleFileSelect}
                        className="hidden"
                        data-testid="input-document-upload"
                      />
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <FileText className="w-5 h-5 text-muted-foreground" />
                          <div>
                            <p className="text-sm font-medium">Upload Document</p>
                            <p className="text-xs text-muted-foreground">
                              {uploadedFile 
                                ? `Selected: ${uploadedFile.name}` 
                                : 'TXT, MD, JSON, PDF, or Excel (max 10MB)'}
                            </p>
                          </div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={handleUploadClick}
                          disabled={uploadDocumentMutation.isPending}
                          data-testid="button-upload-document"
                        >
                          {uploadDocumentMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Analyzing...
                            </>
                          ) : (
                            <>
                              <Upload className="w-4 h-4 mr-2" />
                              Choose File
                            </>
                          )}
                        </Button>
                      </div>
                      {uploadDocumentMutation.isPending && (
                        <div className="mt-3 text-xs text-muted-foreground">
                          AI is analyzing your document and extracting key information...
                        </div>
                      )}
                    </div>

                    <Separator className="my-4" />

                    <div className="space-y-2">
                      <Label htmlFor="title">Title *</Label>
                      <Input
                        id="title"
                        value={formData.title}
                        onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                        placeholder="Enter a descriptive title..."
                        data-testid="input-knowledge-title"
                      />
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="content">Content *</Label>
                      <Textarea
                        id="content"
                        value={formData.content}
                        onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                        placeholder="Enter detailed content and guidance..."
                        className="min-h-[120px]"
                        data-testid="textarea-knowledge-content"
                      />
                    </div>

                    <div className="space-y-2">
                      <Label htmlFor="tags">Tags (comma-separated)</Label>
                      <Input
                        id="tags"
                        value={formData.tags}
                        onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                        placeholder="e.g., discovery, qualification, objection"
                        data-testid="input-knowledge-tags"
                      />
                    </div>

                    <div className="flex gap-2">
                      <Button 
                        type="submit" 
                        disabled={addKnowledgeMutation.isPending}
                        data-testid="button-save-knowledge"
                      >
                        <Save className="w-4 h-4 mr-2" />
                        {addKnowledgeMutation.isPending ? "Saving..." : "Save Entry"}
                      </Button>
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => setIsAddingNew(false)}
                        data-testid="button-cancel-knowledge"
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            )}

            <div className="grid gap-4">
              {isLoading ? (
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center text-muted-foreground">Loading knowledge entries...</div>
                  </CardContent>
                </Card>
              ) : knowledgeEntries && knowledgeEntries.length > 0 ? (
                knowledgeEntries.map((entry: KnowledgeEntry) => (
                  <Card key={entry.id}>
                    <CardHeader>
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <CardTitle className="text-lg">{entry.title}</CardTitle>
                          <div className="flex gap-2 mt-2">
                            {entry.tags && entry.tags.map((tag: string, index: number) => (
                              <Badge key={index} variant="secondary" className="text-xs">
                                {tag}
                              </Badge>
                            ))}
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="flex items-center gap-2 text-sm text-muted-foreground">
                            <span>v{entry.version}</span>
                            {entry.isActive && <Badge variant="outline">Active</Badge>}
                          </div>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="h-8 w-8 p-0 text-destructive hover:text-destructive hover:bg-destructive/10"
                                data-testid={`button-delete-knowledge-${entry.id}`}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Delete Knowledge Entry?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  Are you sure you want to delete "{entry.title}"? This action cannot be undone.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel data-testid="button-cancel-delete">Cancel</AlertDialogCancel>
                                <AlertDialogAction
                                  onClick={() => deleteKnowledgeMutation.mutate(entry.id)}
                                  disabled={deleteKnowledgeMutation.isPending}
                                  className="bg-destructive hover:bg-destructive/90"
                                  data-testid="button-confirm-delete"
                                >
                                  {deleteKnowledgeMutation.isPending ? "Deleting..." : "Delete"}
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {entry.content}
                      </p>
                      <Separator className="my-3" />
                      <div className="text-xs text-muted-foreground">
                        Created: {new Date(entry.createdAt).toLocaleDateString()}
                        {entry.updatedAt !== entry.createdAt && (
                          <> • Updated: {new Date(entry.updatedAt).toLocaleDateString()}</>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <Card>
                  <CardContent className="p-6">
                    <div className="text-center text-muted-foreground">
                      <IconComponent className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p>No {category.label.toLowerCase()} entries found.</p>
                      <p className="text-sm">Add your first entry to start training the AI agent.</p>
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
import { 
  type Contact, 
  type InsertContact,
  type Deal,
  type InsertDeal,
  type Activity,
  type InsertActivity,
  type AiInsight,
  type InsertAiInsight,
  type EmailTemplate,
  type InsertEmailTemplate,
  type Metrics,
  type User,
  type InsertUser,
  type AgentNotification,
  type InsertAgentNotification,
  type PipelineHealth,
  type InsertPipelineHealth,
  type DataHygiene,
  type InsertDataHygiene,
  type PostCallAction,
  type InsertPostCallAction,
  type KnowledgeBase,
  type InsertKnowledgeBase,
  type DailyBriefing,
  type InsertDailyBriefing
} from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Contacts
  getContacts(): Promise<Contact[]>;
  getContact(id: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContact(id: string, contact: Partial<Contact>): Promise<Contact | undefined>;
  getTopScoredContacts(limit?: number): Promise<Contact[]>;

  // Deals
  getDeals(): Promise<Deal[]>;
  getDeal(id: string): Promise<Deal | undefined>;
  createDeal(deal: InsertDeal): Promise<Deal>;
  updateDeal(id: string, deal: Partial<Deal>): Promise<Deal | undefined>;
  getDealsByStage(): Promise<Record<string, Deal[]>>;
  getDealsByContact(contactId: string): Promise<Deal[]>;

  // Activities
  getActivities(): Promise<Activity[]>;
  getActivity(id: string): Promise<Activity | undefined>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  getActivitiesByContact(contactId: string): Promise<Activity[]>;

  // AI Insights
  getAiInsights(): Promise<AiInsight[]>;
  getAiInsight(id: string): Promise<AiInsight | undefined>;
  createAiInsight(insight: InsertAiInsight): Promise<AiInsight>;
  markInsightAsRead(id: string): Promise<void>;
  getUnreadInsights(): Promise<AiInsight[]>;

  // Email Templates
  getEmailTemplates(): Promise<EmailTemplate[]>;
  createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate>;
  getEmailTemplatesByContact(contactId: string): Promise<EmailTemplate[]>;

  // Metrics
  getCurrentMetrics(): Promise<Metrics | undefined>;
  updateMetrics(metrics: Partial<Metrics>): Promise<Metrics>;
  
  // AGENTIC CRM FEATURES
  
  // Users
  getUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<User>): Promise<User | undefined>;
  
  // Agent Notifications
  getNotifications(userId?: string): Promise<AgentNotification[]>;
  getNotification(id: string): Promise<AgentNotification | undefined>;
  createNotification(notification: InsertAgentNotification): Promise<AgentNotification>;
  markNotificationRead(id: string): Promise<void>;
  getUnreadNotifications(userId: string): Promise<AgentNotification[]>;
  
  // Pipeline Health
  getPipelineHealth(): Promise<PipelineHealth[]>;
  getDealHealth(dealId: string): Promise<PipelineHealth | undefined>;
  updateDealHealth(dealId: string, health: Partial<PipelineHealth>): Promise<PipelineHealth>;
  getAtRiskDeals(): Promise<PipelineHealth[]>;
  
  // Data Hygiene
  getDataHygieneIssues(): Promise<DataHygiene[]>;
  createHygieneIssue(issue: InsertDataHygiene): Promise<DataHygiene>;
  resolveHygieneIssue(id: string, resolvedBy: string): Promise<void>;
  getUnresolvedIssues(): Promise<DataHygiene[]>;
  
  // Post-Call Actions
  getPostCallActions(): Promise<PostCallAction[]>;
  createPostCallAction(action: InsertPostCallAction): Promise<PostCallAction>;
  getActionsByContact(contactId: string): Promise<PostCallAction[]>;
  completeAction(id: string): Promise<void>;
  
  // Knowledge Base
  getKnowledgeBase(): Promise<KnowledgeBase[]>;
  createKnowledgeEntry(entry: InsertKnowledgeBase): Promise<KnowledgeBase>;
  searchKnowledge(query: string, category?: string): Promise<KnowledgeBase[]>;
  
  // Daily Briefings
  getDailyBriefing(userId: string, date: Date): Promise<DailyBriefing | undefined>;
  createDailyBriefing(briefing: InsertDailyBriefing): Promise<DailyBriefing>;
  getLatestBriefings(userId: string, limit?: number): Promise<DailyBriefing[]>;
}

export class MemStorage implements IStorage {
  private contacts: Map<string, Contact>;
  private deals: Map<string, Deal>;
  private activities: Map<string, Activity>;
  private aiInsights: Map<string, AiInsight>;
  private emailTemplates: Map<string, EmailTemplate>;
  private metrics: Metrics | undefined;
  
  // Agentic feature storage
  private users: Map<string, User>;
  private notifications: Map<string, AgentNotification>;
  private pipelineHealth: Map<string, PipelineHealth>;
  private dataHygiene: Map<string, DataHygiene>;
  private postCallActions: Map<string, PostCallAction>;
  private knowledgeBase: Map<string, KnowledgeBase>;
  private dailyBriefings: Map<string, DailyBriefing>;

  constructor() {
    this.contacts = new Map();
    this.deals = new Map();
    this.activities = new Map();
    this.aiInsights = new Map();
    this.emailTemplates = new Map();
    
    // Initialize agentic features
    this.users = new Map();
    this.notifications = new Map();
    this.pipelineHealth = new Map();
    this.dataHygiene = new Map();
    this.postCallActions = new Map();
    this.knowledgeBase = new Map();
    this.dailyBriefings = new Map();
    
    this.initializeData();
  }

  private initializeData() {
    // Initialize with current metrics
    this.metrics = {
      id: randomUUID(),
      date: new Date(),
      crmHealthScore: 87,
      activeLeads: 142,
      conversionRate: "24.3",
      revenue: "84200",
      dealsClosed: 23,
      emailResponseRate: "31.2",
      averageDealCycle: "18.5",
    };

    // Initialize sample contacts with real engagement data
    const sampleContacts: Contact[] = [
      {
        id: randomUUID(),
        name: "John Doe",
        email: "john.doe@techcorp.com",
        company: "TechCorp Inc.",
        phone: "+1-555-0123",
        score: 94,
        engagementScore: 94,
        status: "prospect",
        source: "website",
        lastInteraction: new Date(Date.now() - 1000 * 60 * 60 * 24), // 1 day ago
        behavioralData: {
          emailOpens: 8,
          totalEmails: 10,
          websiteVisits: 15,
          contentDownloads: 3,
          pricingPageViews: 3
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30),
        updatedAt: new Date(),
      },
      {
        id: randomUUID(),
        name: "Sarah Miller",
        email: "sarah.miller@innovatelab.com",
        company: "InnovateLab",
        phone: "+1-555-0124",
        score: 87,
        engagementScore: 87,
        status: "prospect",
        source: "referral",
        lastInteraction: new Date(Date.now() - 1000 * 60 * 60 * 12), // 12 hours ago
        behavioralData: {
          emailOpens: 6,
          totalEmails: 8,
          websiteVisits: 8,
          contentDownloads: 2,
          whitepaperDownloads: 1
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 15),
        updatedAt: new Date(),
      },
      {
        id: randomUUID(),
        name: "Robert Johnson",
        email: "robert.johnson@growthco.com",
        company: "GrowthCo",
        phone: "+1-555-0125",
        score: 82,
        engagementScore: 82,
        status: "prospect",
        source: "cold_outreach",
        lastInteraction: new Date(Date.now() - 1000 * 60 * 60 * 48), // 2 days ago
        behavioralData: {
          emailOpens: 5,
          totalEmails: 7,
          websiteVisits: 12,
          contentDownloads: 1,
          meetingScheduled: true
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 7),
        updatedAt: new Date(),
      }
    ];

    sampleContacts.forEach(contact => {
      this.contacts.set(contact.id, contact);
    });

    // Initialize sample deals
    const contactIds = Array.from(this.contacts.keys());
    const sampleDeals: Deal[] = [
      {
        id: randomUUID(),
        contactId: contactIds[0],
        title: "Enterprise Software License",
        value: "45000",
        stage: "proposal",
        probability: 75,
        expectedCloseDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 14),
        actualCloseDate: null,
        notes: "High-value enterprise deal, strong buying signals",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 20),
        updatedAt: new Date(),
      },
      {
        id: randomUUID(),
        contactId: contactIds[1],
        title: "Startup Package",
        value: "12000",
        stage: "qualification",
        probability: 60,
        expectedCloseDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 21),
        actualCloseDate: null,
        notes: "Growing startup, budget approved",
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10),
        updatedAt: new Date(),
      }
    ];

    sampleDeals.forEach(deal => {
      this.deals.set(deal.id, deal);
    });
    
    // Initialize sample users for agentic features
    const sampleUsers: User[] = [
      {
        id: randomUUID(),
        name: "Sarah Chen",
        email: "sarah.chen@company.com",
        role: "sales_manager",
        preferences: {
          notificationFrequency: "daily",
          dashboardLayout: "compact"
        },
        lastLogin: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      }
    ];
    
    sampleUsers.forEach(user => {
      this.users.set(user.id, user);
    });
    
    // Initialize sample pipeline health for deals
    const dealIds = Array.from(this.deals.keys());
    const samplePipelineHealth: PipelineHealth[] = [
      {
        id: randomUUID(),
        dealId: dealIds[0],
        healthStatus: "healthy",
        riskScore: 25,
        riskFactors: [],
        stagnationDays: 3,
        lastContactDate: new Date(Date.now() - 1000 * 60 * 60 * 24),
        expectedProgressDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 7),
        aiRecommendation: "Continue with proposal presentation next week",
        lastAssessment: new Date(),
        updatedAt: new Date(),
      },
      {
        id: randomUUID(),
        dealId: dealIds[1],
        healthStatus: "at_risk",
        riskScore: 65,
        riskFactors: ["no_contact_7_days", "stage_duration_exceeded"],
        stagnationDays: 8,
        lastContactDate: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8),
        expectedProgressDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        aiRecommendation: "Urgent: Schedule follow-up call to re-engage prospect",
        lastAssessment: new Date(),
        updatedAt: new Date(),
      }
    ];
    
    samplePipelineHealth.forEach(health => {
      this.pipelineHealth.set(health.dealId, health);
    });
  }

  // Contacts
  async getContacts(): Promise<Contact[]> {
    return Array.from(this.contacts.values());
  }

  async getContact(id: string): Promise<Contact | undefined> {
    return this.contacts.get(id);
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const id = randomUUID();
    const contact: Contact = {
      ...insertContact,
      id,
      company: insertContact.company || null,
      phone: insertContact.phone || null,
      score: 0,
      engagementScore: 0,
      status: "active",
      source: insertContact.source || null,
      behavioralData: insertContact.behavioralData || null,
      lastInteraction: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.contacts.set(id, contact);
    return contact;
  }

  async updateContact(id: string, updates: Partial<Contact>): Promise<Contact | undefined> {
    const contact = this.contacts.get(id);
    if (!contact) return undefined;
    
    const updated = { ...contact, ...updates, updatedAt: new Date() };
    this.contacts.set(id, updated);
    return updated;
  }

  async getTopScoredContacts(limit = 10): Promise<Contact[]> {
    return Array.from(this.contacts.values())
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, limit);
  }

  // Deals
  async getDeals(): Promise<Deal[]> {
    return Array.from(this.deals.values());
  }

  async getDeal(id: string): Promise<Deal | undefined> {
    return this.deals.get(id);
  }

  async createDeal(insertDeal: InsertDeal): Promise<Deal> {
    const id = randomUUID();
    const deal: Deal = {
      ...insertDeal,
      id,
      probability: insertDeal.probability || 0,
      expectedCloseDate: insertDeal.expectedCloseDate || null,
      notes: insertDeal.notes || null,
      actualCloseDate: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.deals.set(id, deal);
    return deal;
  }

  async updateDeal(id: string, updates: Partial<Deal>): Promise<Deal | undefined> {
    const deal = this.deals.get(id);
    if (!deal) return undefined;
    
    const updated = { ...deal, ...updates, updatedAt: new Date() };
    this.deals.set(id, updated);
    return updated;
  }

  async getDealsByStage(): Promise<Record<string, Deal[]>> {
    const deals = Array.from(this.deals.values());
    const stages = {
      prospecting: deals.filter(d => d.stage === "prospecting"),
      qualification: deals.filter(d => d.stage === "qualification"),
      proposal: deals.filter(d => d.stage === "proposal"),
      negotiation: deals.filter(d => d.stage === "negotiation"),
    };
    return stages;
  }

  async getDealsByContact(contactId: string): Promise<Deal[]> {
    return Array.from(this.deals.values()).filter(d => d.contactId === contactId);
  }

  // Activities
  async getActivities(): Promise<Activity[]> {
    return Array.from(this.activities.values());
  }

  async getActivity(id: string): Promise<Activity | undefined> {
    return this.activities.get(id);
  }

  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const id = randomUUID();
    const activity: Activity = {
      ...insertActivity,
      id,
      dealId: insertActivity.dealId || null,
      subject: insertActivity.subject || null,
      content: insertActivity.content || null,
      scheduledAt: insertActivity.scheduledAt || null,
      completedAt: null,
      createdAt: new Date(),
    };
    this.activities.set(id, activity);
    return activity;
  }

  async getActivitiesByContact(contactId: string): Promise<Activity[]> {
    return Array.from(this.activities.values()).filter(a => a.contactId === contactId);
  }

  // AI Insights
  async getAiInsights(): Promise<AiInsight[]> {
    return Array.from(this.aiInsights.values());
  }

  async getAiInsight(id: string): Promise<AiInsight | undefined> {
    return this.aiInsights.get(id);
  }

  async createAiInsight(insertInsight: InsertAiInsight): Promise<AiInsight> {
    const id = randomUUID();
    const insight: AiInsight = {
      ...insertInsight,
      id,
      contactId: insertInsight.contactId || null,
      dealId: insertInsight.dealId || null,
      priority: insertInsight.priority || "medium",
      metadata: insertInsight.metadata || null,
      actionable: true,
      isRead: false,
      createdAt: new Date(),
    };
    this.aiInsights.set(id, insight);
    return insight;
  }

  async markInsightAsRead(id: string): Promise<void> {
    const insight = this.aiInsights.get(id);
    if (insight) {
      insight.isRead = true;
      this.aiInsights.set(id, insight);
    }
  }

  async getUnreadInsights(): Promise<AiInsight[]> {
    return Array.from(this.aiInsights.values()).filter(i => !i.isRead);
  }

  // Email Templates
  async getEmailTemplates(): Promise<EmailTemplate[]> {
    return Array.from(this.emailTemplates.values());
  }

  async createEmailTemplate(insertTemplate: InsertEmailTemplate): Promise<EmailTemplate> {
    const id = randomUUID();
    const template: EmailTemplate = {
      ...insertTemplate,
      id,
      generatedBy: "ai",
      createdAt: new Date(),
    };
    this.emailTemplates.set(id, template);
    return template;
  }

  async getEmailTemplatesByContact(contactId: string): Promise<EmailTemplate[]> {
    return Array.from(this.emailTemplates.values()).filter(t => t.contactId === contactId);
  }

  // Metrics
  async getCurrentMetrics(): Promise<Metrics | undefined> {
    return this.metrics;
  }

  async updateMetrics(updates: Partial<Metrics>): Promise<Metrics> {
    this.metrics = {
      ...this.metrics!,
      ...updates,
      date: new Date(),
    };
    return this.metrics;
  }
  
  // AGENTIC CRM FEATURES IMPLEMENTATION
  
  // Users
  async getUsers(): Promise<User[]> {
    return Array.from(this.users.values());
  }
  
  async getUser(id: string): Promise<User | undefined> {
    return this.users.get(id);
  }
  
  async createUser(insertUser: InsertUser): Promise<User> {
    const id = randomUUID();
    const user: User = {
      ...insertUser,
      id,
      role: insertUser.role || "sales_rep",
      preferences: insertUser.preferences || null,
      lastLogin: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.users.set(id, user);
    return user;
  }
  
  async updateUser(id: string, updates: Partial<User>): Promise<User | undefined> {
    const user = this.users.get(id);
    if (!user) return undefined;
    
    const updated = { ...user, ...updates, updatedAt: new Date() };
    this.users.set(id, updated);
    return updated;
  }
  
  // Agent Notifications
  async getNotifications(userId?: string): Promise<AgentNotification[]> {
    const notifications = Array.from(this.notifications.values());
    if (userId) {
      return notifications.filter(n => n.userId === userId);
    }
    return notifications;
  }
  
  async getNotification(id: string): Promise<AgentNotification | undefined> {
    return this.notifications.get(id);
  }
  
  async createNotification(insertNotification: InsertAgentNotification): Promise<AgentNotification> {
    const id = randomUUID();
    const notification: AgentNotification = {
      ...insertNotification,
      id,
      priority: insertNotification.priority || "medium",
      actionRequired: insertNotification.actionRequired || false,
      metadata: insertNotification.metadata || null,
      deliveryMethod: insertNotification.deliveryMethod || "dashboard",
      scheduledFor: insertNotification.scheduledFor || null,
      isRead: false,
      createdAt: new Date(),
    };
    this.notifications.set(id, notification);
    return notification;
  }
  
  async markNotificationRead(id: string): Promise<void> {
    const notification = this.notifications.get(id);
    if (notification) {
      notification.isRead = true;
      this.notifications.set(id, notification);
    }
  }
  
  async getUnreadNotifications(userId: string): Promise<AgentNotification[]> {
    return Array.from(this.notifications.values())
      .filter(n => n.userId === userId && !n.isRead);
  }
  
  // Pipeline Health
  async getPipelineHealth(): Promise<PipelineHealth[]> {
    return Array.from(this.pipelineHealth.values());
  }
  
  async getDealHealth(dealId: string): Promise<PipelineHealth | undefined> {
    return this.pipelineHealth.get(dealId);
  }
  
  async updateDealHealth(dealId: string, updates: Partial<PipelineHealth>): Promise<PipelineHealth> {
    const existing = this.pipelineHealth.get(dealId);
    const health: PipelineHealth = {
      ...existing,
      ...updates,
      id: existing?.id || randomUUID(),
      dealId,
      updatedAt: new Date(),
    } as PipelineHealth;
    
    this.pipelineHealth.set(dealId, health);
    return health;
  }
  
  async getAtRiskDeals(): Promise<PipelineHealth[]> {
    return Array.from(this.pipelineHealth.values())
      .filter(h => h.healthStatus === "at_risk" || h.healthStatus === "critical");
  }
  
  // Data Hygiene (Basic implementations)
  async getDataHygieneIssues(): Promise<DataHygiene[]> {
    return Array.from(this.dataHygiene.values());
  }
  
  async createHygieneIssue(insertIssue: InsertDataHygiene): Promise<DataHygiene> {
    const id = randomUUID();
    const issue: DataHygiene = {
      ...insertIssue,
      id,
      severity: insertIssue.severity || "medium",
      autoFixable: insertIssue.autoFixable || false,
      isResolved: false,
      resolvedBy: null,
      resolvedAt: null,
      createdAt: new Date(),
    };
    this.dataHygiene.set(id, issue);
    return issue;
  }
  
  async resolveHygieneIssue(id: string, resolvedBy: string): Promise<void> {
    const issue = this.dataHygiene.get(id);
    if (issue) {
      issue.isResolved = true;
      issue.resolvedBy = resolvedBy;
      issue.resolvedAt = new Date();
      this.dataHygiene.set(id, issue);
    }
  }
  
  async getUnresolvedIssues(): Promise<DataHygiene[]> {
    return Array.from(this.dataHygiene.values())
      .filter(i => !i.isResolved);
  }
  
  // Post-Call Actions (Basic implementations)
  async getPostCallActions(): Promise<PostCallAction[]> {
    return Array.from(this.postCallActions.values());
  }
  
  async createPostCallAction(insertAction: InsertPostCallAction): Promise<PostCallAction> {
    const id = randomUUID();
    const action: PostCallAction = {
      ...insertAction,
      id,
      dealId: insertAction.dealId || null,
      priority: insertAction.priority || "medium",
      dueDate: insertAction.dueDate || null,
      aiGenerated: true,
      isCompleted: false,
      completedAt: null,
      createdAt: new Date(),
    };
    this.postCallActions.set(id, action);
    return action;
  }
  
  async getActionsByContact(contactId: string): Promise<PostCallAction[]> {
    return Array.from(this.postCallActions.values())
      .filter(a => a.contactId === contactId);
  }
  
  async completeAction(id: string): Promise<void> {
    const action = this.postCallActions.get(id);
    if (action) {
      action.isCompleted = true;
      action.completedAt = new Date();
      this.postCallActions.set(id, action);
    }
  }
  
  // Knowledge Base (Basic implementations)
  async getKnowledgeBase(): Promise<KnowledgeBase[]> {
    return Array.from(this.knowledgeBase.values());
  }
  
  async createKnowledgeEntry(insertEntry: InsertKnowledgeBase): Promise<KnowledgeBase> {
    const id = randomUUID();
    const entry: KnowledgeBase = {
      ...insertEntry,
      id,
      tags: insertEntry.tags || null,
      embedding: insertEntry.embedding || null,
      createdBy: insertEntry.createdBy || null,
      isActive: true,
      version: 1,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.knowledgeBase.set(id, entry);
    return entry;
  }
  
  async searchKnowledge(query: string, category?: string): Promise<KnowledgeBase[]> {
    const entries = Array.from(this.knowledgeBase.values())
      .filter(e => e.isActive);
    
    if (category) {
      return entries.filter(e => e.category === category && 
        (e.title.toLowerCase().includes(query.toLowerCase()) ||
         e.content.toLowerCase().includes(query.toLowerCase())));
    }
    
    return entries.filter(e => 
      e.title.toLowerCase().includes(query.toLowerCase()) ||
      e.content.toLowerCase().includes(query.toLowerCase()));
  }
  
  // Daily Briefings (Basic implementations)
  async getDailyBriefing(userId: string, date: Date): Promise<DailyBriefing | undefined> {
    return Array.from(this.dailyBriefings.values())
      .find(b => b.userId === userId && 
        b.date.toDateString() === date.toDateString());
  }
  
  async createDailyBriefing(insertBriefing: InsertDailyBriefing): Promise<DailyBriefing> {
    const id = randomUUID();
    const briefing: DailyBriefing = {
      ...insertBriefing,
      id,
      topDeals: insertBriefing.topDeals || null,
      atRiskDeals: insertBriefing.atRiskDeals || null,
      suggestions: insertBriefing.suggestions || null,
      kpis: insertBriefing.kpis || null,
      generatedAt: new Date(),
    };
    this.dailyBriefings.set(id, briefing);
    return briefing;
  }
  
  async getLatestBriefings(userId: string, limit = 7): Promise<DailyBriefing[]> {
    return Array.from(this.dailyBriefings.values())
      .filter(b => b.userId === userId)
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, limit);
  }
}

export const storage = new MemStorage();

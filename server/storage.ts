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
  type Metrics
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
}

export class MemStorage implements IStorage {
  private contacts: Map<string, Contact>;
  private deals: Map<string, Deal>;
  private activities: Map<string, Activity>;
  private aiInsights: Map<string, AiInsight>;
  private emailTemplates: Map<string, EmailTemplate>;
  private metrics: Metrics | undefined;

  constructor() {
    this.contacts = new Map();
    this.deals = new Map();
    this.activities = new Map();
    this.aiInsights = new Map();
    this.emailTemplates = new Map();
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
      score: 0,
      engagementScore: 0,
      status: "active",
      source: insertContact.source || null,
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
      content: insertActivity.content || null,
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
}

export const storage = new MemStorage();

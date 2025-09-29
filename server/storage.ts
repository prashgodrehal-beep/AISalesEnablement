import { eq, desc, and, or, sql, lte, gte } from "drizzle-orm";
import { db } from "./db";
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
  type UpsertUser,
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
  type InsertDailyBriefing,
  type AutomationRule,
  type InsertAutomationRule,
  type AutomationLog,
  type InsertAutomationLog,
  type PipelineUpload,
  type InsertPipelineUpload,
  contacts,
  deals,
  activities,
  aiInsights,
  metrics,
  emailTemplates,
  users,
  agentNotifications,
  pipelineHealth,
  dataHygiene,
  postCallActions,
  knowledgeBase,
  dailyBriefings,
  automationRules,
  automationLogs,
  pipelineUploads,
} from "@shared/schema";

export interface IStorage {
  // Contacts
  getContacts(): Promise<Contact[]>;
  getContact(id: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact): Promise<Contact>;
  updateContact(id: string, contact: Partial<Contact>): Promise<Contact | undefined>;
  deleteContact(id: string): Promise<void>;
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
  
  // Users - Required for Replit Auth
  getUsers(): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, user: Partial<User>): Promise<User | undefined>;
  
  // Agent Notifications
  getNotifications(userId?: string): Promise<AgentNotification[]>;
  getUnreadNotifications(userId: string): Promise<AgentNotification[]>;
  createNotification(notification: InsertAgentNotification): Promise<AgentNotification>;
  markNotificationRead(id: string): Promise<void>;
  
  // Pipeline Health
  getPipelineHealth(): Promise<PipelineHealth[]>;
  getAtRiskDeals(): Promise<PipelineHealth[]>;
  getDealHealth(dealId: string): Promise<PipelineHealth | undefined>;
  updateDealHealth(dealId: string, updates: Partial<PipelineHealth>): Promise<PipelineHealth | undefined>;
  
  // Data Hygiene
  getDataHygieneIssues(): Promise<DataHygiene[]>;
  getUnresolvedIssues(): Promise<DataHygiene[]>;
  createHygieneIssue(issue: InsertDataHygiene): Promise<DataHygiene>;
  resolveHygieneIssue(id: string, resolvedBy: string): Promise<void>;
  
  // Post-Call Actions
  getPostCallActions(): Promise<PostCallAction[]>;
  getActionsByContact(contactId: string): Promise<PostCallAction[]>;
  createPostCallAction(action: InsertPostCallAction): Promise<PostCallAction>;
  completeAction(id: string): Promise<void>;
  
  // Knowledge Base
  getKnowledgeBase(): Promise<KnowledgeBase[]>;
  searchKnowledge(query: string, category?: string): Promise<KnowledgeBase[]>;
  createKnowledgeEntry(entry: InsertKnowledgeBase): Promise<KnowledgeBase>;
  
  // Daily Briefings
  getLatestBriefings(userId: string, limit?: number): Promise<DailyBriefing[]>;
  getDailyBriefing(userId: string, date: Date): Promise<DailyBriefing | undefined>;
  createDailyBriefing(briefing: InsertDailyBriefing): Promise<DailyBriefing>;
}

export class DatabaseStorage implements IStorage {
  // Contacts
  async getContacts(): Promise<Contact[]> {
    return await db.select().from(contacts).orderBy(desc(contacts.createdAt));
  }

  async getContact(id: string): Promise<Contact | undefined> {
    const [contact] = await db.select().from(contacts).where(eq(contacts.id, id));
    return contact || undefined;
  }

  async createContact(insertContact: InsertContact): Promise<Contact> {
    const [contact] = await db
      .insert(contacts)
      .values({
        ...insertContact,
        behavioralData: insertContact.behavioralData || null,
      })
      .returning();
    return contact;
  }

  async updateContact(id: string, contactUpdate: Partial<Contact>): Promise<Contact | undefined> {
    const [contact] = await db
      .update(contacts)
      .set({ ...contactUpdate, updatedAt: new Date() })
      .where(eq(contacts.id, id))
      .returning();
    return contact || undefined;
  }

  async deleteContact(id: string): Promise<void> {
    await db
      .delete(contacts)
      .where(eq(contacts.id, id));
  }

  async getTopScoredContacts(limit: number = 10): Promise<Contact[]> {
    return await db
      .select()
      .from(contacts)
      .orderBy(desc(contacts.score))
      .limit(limit);
  }

  // Deals
  async getDeals(): Promise<Deal[]> {
    return await db.select().from(deals).orderBy(desc(deals.createdAt));
  }

  async getDeal(id: string): Promise<Deal | undefined> {
    const [deal] = await db.select().from(deals).where(eq(deals.id, id));
    return deal || undefined;
  }

  async createDeal(insertDeal: InsertDeal): Promise<Deal> {
    const [deal] = await db
      .insert(deals)
      .values(insertDeal)
      .returning();
    return deal;
  }

  async updateDeal(id: string, dealUpdate: Partial<Deal>): Promise<Deal | undefined> {
    const [deal] = await db
      .update(deals)
      .set({ ...dealUpdate, updatedAt: new Date() })
      .where(eq(deals.id, id))
      .returning();
    return deal || undefined;
  }

  async getDealsByStage(): Promise<Record<string, Deal[]>> {
    const allDeals = await this.getDeals();
    const dealsByStage: Record<string, Deal[]> = {};
    
    for (const deal of allDeals) {
      if (!dealsByStage[deal.stage]) {
        dealsByStage[deal.stage] = [];
      }
      dealsByStage[deal.stage].push(deal);
    }
    
    return dealsByStage;
  }

  async getDealsByContact(contactId: string): Promise<Deal[]> {
    return await db
      .select()
      .from(deals)
      .where(eq(deals.contactId, contactId))
      .orderBy(desc(deals.createdAt));
  }

  // Activities
  async getActivities(): Promise<Activity[]> {
    return await db.select().from(activities).orderBy(desc(activities.createdAt));
  }

  async getActivity(id: string): Promise<Activity | undefined> {
    const [activity] = await db.select().from(activities).where(eq(activities.id, id));
    return activity || undefined;
  }

  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const [activity] = await db
      .insert(activities)
      .values(insertActivity)
      .returning();
    return activity;
  }

  async getActivitiesByContact(contactId: string): Promise<Activity[]> {
    return await db
      .select()
      .from(activities)
      .where(eq(activities.contactId, contactId))
      .orderBy(desc(activities.createdAt));
  }

  // AI Insights
  async getAiInsights(): Promise<AiInsight[]> {
    return await db.select().from(aiInsights).orderBy(desc(aiInsights.createdAt));
  }

  async getAiInsight(id: string): Promise<AiInsight | undefined> {
    const [insight] = await db.select().from(aiInsights).where(eq(aiInsights.id, id));
    return insight || undefined;
  }

  async createAiInsight(insertInsight: InsertAiInsight): Promise<AiInsight> {
    const [insight] = await db
      .insert(aiInsights)
      .values(insertInsight)
      .returning();
    return insight;
  }

  async markInsightAsRead(id: string): Promise<void> {
    await db
      .update(aiInsights)
      .set({ isRead: true })
      .where(eq(aiInsights.id, id));
  }

  async getUnreadInsights(): Promise<AiInsight[]> {
    return await db
      .select()
      .from(aiInsights)
      .where(eq(aiInsights.isRead, false))
      .orderBy(desc(aiInsights.createdAt));
  }

  // Email Templates
  async getEmailTemplates(): Promise<EmailTemplate[]> {
    return await db.select().from(emailTemplates).orderBy(desc(emailTemplates.createdAt));
  }

  async createEmailTemplate(insertTemplate: InsertEmailTemplate): Promise<EmailTemplate> {
    const [template] = await db
      .insert(emailTemplates)
      .values(insertTemplate)
      .returning();
    return template;
  }

  async getEmailTemplatesByContact(contactId: string): Promise<EmailTemplate[]> {
    return await db
      .select()
      .from(emailTemplates)
      .where(eq(emailTemplates.contactId, contactId))
      .orderBy(desc(emailTemplates.createdAt));
  }

  // Metrics
  async getCurrentMetrics(): Promise<Metrics | undefined> {
    const [metric] = await db.select().from(metrics).orderBy(desc(metrics.date)).limit(1);
    return metric || undefined;
  }

  async updateMetrics(metricsUpdate: Partial<Metrics>): Promise<Metrics> {
    const existingMetrics = await this.getCurrentMetrics();
    
    if (existingMetrics) {
      const [updated] = await db
        .update(metrics)
        .set({ ...metricsUpdate, date: new Date() })
        .where(eq(metrics.id, existingMetrics.id))
        .returning();
      return updated;
    } else {
      const [created] = await db
        .insert(metrics)
        .values({
          date: new Date(),
          crmHealthScore: 0,
          activeLeads: 0,
          conversionRate: "0",
          revenue: "0",
          dealsClosed: 0,
          ...metricsUpdate,
        })
        .returning();
      return created;
    }
  }

  // Users
  async getUsers(): Promise<User[]> {
    return await db.select().from(users).orderBy(desc(users.createdAt));
  }

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  // Required for Replit Auth
  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, userUpdate: Partial<User>): Promise<User | undefined> {
    const [user] = await db
      .update(users)
      .set({ ...userUpdate, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user || undefined;
  }

  // Agent Notifications
  async getNotifications(userId?: string): Promise<AgentNotification[]> {
    if (userId) {
      return await db
        .select()
        .from(agentNotifications)
        .where(eq(agentNotifications.userId, userId))
        .orderBy(desc(agentNotifications.createdAt));
    }
    return await db.select().from(agentNotifications).orderBy(desc(agentNotifications.createdAt));
  }

  async getUnreadNotifications(userId: string): Promise<AgentNotification[]> {
    return await db
      .select()
      .from(agentNotifications)
      .where(and(
        eq(agentNotifications.userId, userId),
        eq(agentNotifications.isRead, false)
      ))
      .orderBy(desc(agentNotifications.createdAt));
  }

  async createNotification(insertNotification: InsertAgentNotification): Promise<AgentNotification> {
    const [notification] = await db
      .insert(agentNotifications)
      .values(insertNotification)
      .returning();
    return notification;
  }

  async markNotificationRead(id: string): Promise<void> {
    await db
      .update(agentNotifications)
      .set({ isRead: true })
      .where(eq(agentNotifications.id, id));
  }

  // Pipeline Health
  async getPipelineHealth(): Promise<PipelineHealth[]> {
    return await db.select().from(pipelineHealth).orderBy(desc(pipelineHealth.lastAssessment));
  }

  async getAtRiskDeals(): Promise<PipelineHealth[]> {
    return await db
      .select()
      .from(pipelineHealth)
      .where(gte(pipelineHealth.riskScore, 70))
      .orderBy(desc(pipelineHealth.riskScore));
  }

  async getDealHealth(dealId: string): Promise<PipelineHealth | undefined> {
    const [health] = await db
      .select()
      .from(pipelineHealth)
      .where(eq(pipelineHealth.dealId, dealId));
    return health || undefined;
  }

  async updateDealHealth(dealId: string, updates: Partial<PipelineHealth>): Promise<PipelineHealth | undefined> {
    const [health] = await db
      .update(pipelineHealth)
      .set({ ...updates, lastAssessment: new Date() })
      .where(eq(pipelineHealth.dealId, dealId))
      .returning();
    return health || undefined;
  }

  // Data Hygiene
  async getDataHygieneIssues(): Promise<DataHygiene[]> {
    return await db.select().from(dataHygiene).orderBy(desc(dataHygiene.createdAt));
  }

  async getUnresolvedIssues(): Promise<DataHygiene[]> {
    return await db
      .select()
      .from(dataHygiene)
      .where(eq(dataHygiene.isResolved, false))
      .orderBy(desc(dataHygiene.createdAt));
  }

  async createHygieneIssue(insertIssue: InsertDataHygiene): Promise<DataHygiene> {
    const [issue] = await db
      .insert(dataHygiene)
      .values(insertIssue)
      .returning();
    return issue;
  }

  async resolveHygieneIssue(id: string, resolvedBy: string): Promise<void> {
    await db
      .update(dataHygiene)
      .set({ 
        isResolved: true, 
        resolvedAt: new Date(),
        resolvedBy 
      })
      .where(eq(dataHygiene.id, id));
  }

  // Post-Call Actions
  async getPostCallActions(): Promise<PostCallAction[]> {
    return await db.select().from(postCallActions).orderBy(desc(postCallActions.createdAt));
  }

  async getActionsByContact(contactId: string): Promise<PostCallAction[]> {
    return await db
      .select()
      .from(postCallActions)
      .where(eq(postCallActions.contactId, contactId))
      .orderBy(desc(postCallActions.createdAt));
  }

  async createPostCallAction(insertAction: InsertPostCallAction): Promise<PostCallAction> {
    const [action] = await db
      .insert(postCallActions)
      .values(insertAction)
      .returning();
    return action;
  }

  async completeAction(id: string): Promise<void> {
    await db
      .update(postCallActions)
      .set({ 
        isCompleted: true, 
        completedAt: new Date() 
      })
      .where(eq(postCallActions.id, id));
  }

  // Knowledge Base
  async getKnowledgeBase(): Promise<KnowledgeBase[]> {
    return await db.select().from(knowledgeBase).orderBy(desc(knowledgeBase.createdAt));
  }

  async searchKnowledge(query: string, category?: string): Promise<KnowledgeBase[]> {
    let whereCondition;
    
    if (query && query.trim()) {
      // If there's a query, search in title, content, and tags
      whereCondition = or(
        sql`${knowledgeBase.title} ILIKE ${'%' + query + '%'}`,
        sql`${knowledgeBase.content} ILIKE ${'%' + query + '%'}`,
        sql`${knowledgeBase.tags} ILIKE ${'%' + query + '%'}`
      );
    } else {
      // If no query, get all active entries
      whereCondition = eq(knowledgeBase.isActive, true);
    }

    if (category) {
      whereCondition = and(
        whereCondition,
        eq(knowledgeBase.category, category)
      );
    }

    return await db
      .select()
      .from(knowledgeBase)
      .where(whereCondition)
      .orderBy(desc(knowledgeBase.createdAt));
  }

  async createKnowledgeEntry(insertEntry: InsertKnowledgeBase): Promise<KnowledgeBase> {
    const [entry] = await db
      .insert(knowledgeBase)
      .values(insertEntry)
      .returning();
    return entry;
  }

  // Daily Briefings
  async getLatestBriefings(userId: string, limit: number = 7): Promise<DailyBriefing[]> {
    return await db
      .select()
      .from(dailyBriefings)
      .where(eq(dailyBriefings.userId, userId))
      .orderBy(desc(dailyBriefings.date))
      .limit(limit);
  }

  async getDailyBriefing(userId: string, date: Date): Promise<DailyBriefing | undefined> {
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    
    const [briefing] = await db
      .select()
      .from(dailyBriefings)
      .where(and(
        eq(dailyBriefings.userId, userId),
        gte(dailyBriefings.date, startOfDay),
        lte(dailyBriefings.date, endOfDay)
      ));
    return briefing || undefined;
  }

  async createDailyBriefing(insertBriefing: InsertDailyBriefing): Promise<DailyBriefing> {
    const [briefing] = await db
      .insert(dailyBriefings)
      .values(insertBriefing)
      .returning();
    return briefing;
  }

  // Automation Rules
  async getAutomationRules(): Promise<AutomationRule[]> {
    return await db
      .select()
      .from(automationRules)
      .orderBy(desc(automationRules.createdAt));
  }

  async getAutomationRule(id: string): Promise<AutomationRule | undefined> {
    const [rule] = await db
      .select()
      .from(automationRules)
      .where(eq(automationRules.id, id));
    return rule;
  }

  async createAutomationRule(insertRule: InsertAutomationRule): Promise<AutomationRule> {
    const [rule] = await db
      .insert(automationRules)
      .values(insertRule)
      .returning();
    return rule;
  }

  async updateAutomationRule(id: string, updates: Partial<AutomationRule>): Promise<AutomationRule> {
    const [rule] = await db
      .update(automationRules)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(automationRules.id, id))
      .returning();
    return rule;
  }

  async deleteAutomationRule(id: string): Promise<void> {
    await db
      .delete(automationRules)
      .where(eq(automationRules.id, id));
  }

  async getActiveAutomationRules(): Promise<AutomationRule[]> {
    return await db
      .select()
      .from(automationRules)
      .where(eq(automationRules.isActive, true))
      .orderBy(desc(automationRules.createdAt));
  }

  // Automation Logs
  async getAutomationLogs(limit: number = 50): Promise<AutomationLog[]> {
    return await db
      .select()
      .from(automationLogs)
      .orderBy(desc(automationLogs.executedAt))
      .limit(limit);
  }

  async createAutomationLog(insertLog: InsertAutomationLog): Promise<AutomationLog> {
    const [log] = await db
      .insert(automationLogs)
      .values(insertLog)
      .returning();
    return log;
  }

  async getAutomationLogsByRule(ruleId: string): Promise<AutomationLog[]> {
    return await db
      .select()
      .from(automationLogs)
      .where(eq(automationLogs.ruleId, ruleId))
      .orderBy(desc(automationLogs.executedAt));
  }

  // Pipeline Uploads
  async getPipelineUploads(): Promise<PipelineUpload[]> {
    return await db
      .select()
      .from(pipelineUploads)
      .orderBy(desc(pipelineUploads.uploadedAt));
  }

  async createPipelineUpload(insertUpload: InsertPipelineUpload): Promise<PipelineUpload> {
    const [upload] = await db
      .insert(pipelineUploads)
      .values(insertUpload)
      .returning();
    return upload;
  }

  async updatePipelineUpload(id: string, updates: Partial<PipelineUpload>): Promise<PipelineUpload> {
    const [upload] = await db
      .update(pipelineUploads)
      .set(updates)
      .where(eq(pipelineUploads.id, id))
      .returning();
    return upload;
  }
}

export const storage = new DatabaseStorage();
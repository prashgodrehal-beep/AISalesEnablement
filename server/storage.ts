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
  type Organization,
  type InsertOrganization,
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
  type DealDocument,
  type InsertDealDocument,
  type DealDocumentChunk,
  type InsertDealDocumentChunk,
  type DealAiSuggestion,
  type InsertDealAiSuggestion,
  contacts,
  deals,
  activities,
  aiInsights,
  metrics,
  emailTemplates,
  users,
  organizations,
  agentNotifications,
  pipelineHealth,
  dataHygiene,
  postCallActions,
  knowledgeBase,
  dailyBriefings,
  automationRules,
  automationLogs,
  pipelineUploads,
  dealDocuments,
  dealDocumentChunks,
  dealAiSuggestions,
} from "@shared/schema";

export interface IStorage {
  // Contacts
  getContacts(organizationId: string, assignedUserId?: string): Promise<Contact[]>;
  getContact(id: string, organizationId: string): Promise<Contact | undefined>;
  createContact(contact: InsertContact & { organizationId: string }): Promise<Contact>;
  updateContact(id: string, contact: Partial<Contact>, organizationId: string): Promise<Contact | undefined>;
  deleteContact(id: string, organizationId: string): Promise<void>;
  getTopScoredContacts(organizationId: string, limit?: number, assignedUserId?: string): Promise<Contact[]>;

  // Deals
  getDeals(organizationId: string, assignedUserId?: string): Promise<Deal[]>;
  getDeal(id: string, organizationId: string): Promise<Deal | undefined>;
  createDeal(deal: InsertDeal & { organizationId: string }): Promise<Deal>;
  updateDeal(id: string, deal: Partial<Deal>, organizationId: string): Promise<Deal | undefined>;
  getDealsByStage(organizationId: string, assignedUserId?: string): Promise<Record<string, Deal[]>>;
  getDealsByContact(contactId: string, organizationId: string): Promise<Deal[]>;

  // Activities
  getActivities(organizationId: string, userId?: string): Promise<Activity[]>;
  getActivity(id: string, organizationId: string): Promise<Activity | undefined>;
  createActivity(activity: InsertActivity): Promise<Activity>;
  getActivitiesByContact(contactId: string, organizationId: string): Promise<Activity[]>;

  // AI Insights
  getAiInsights(organizationId: string, userId?: string): Promise<AiInsight[]>;
  getAiInsight(id: string, organizationId: string): Promise<AiInsight | undefined>;
  createAiInsight(insight: InsertAiInsight): Promise<AiInsight>;
  markInsightAsRead(id: string, organizationId: string): Promise<void>;
  getUnreadInsights(organizationId: string, userId?: string): Promise<AiInsight[]>;

  // Email Templates
  getEmailTemplates(organizationId: string, userId?: string): Promise<EmailTemplate[]>;
  createEmailTemplate(template: InsertEmailTemplate): Promise<EmailTemplate>;
  getEmailTemplatesByContact(contactId: string, organizationId: string): Promise<EmailTemplate[]>;

  // Metrics
  getCurrentMetrics(organizationId: string): Promise<Metrics | undefined>;
  updateMetrics(metrics: Partial<Metrics>, organizationId: string): Promise<Metrics>;
  
  // AGENTIC CRM FEATURES
  
  // Organizations
  getOrganization(id: string): Promise<Organization | undefined>;
  createOrganization(organization: InsertOrganization): Promise<Organization>;
  updateOrganization(id: string, organization: Partial<Organization>): Promise<Organization | undefined>;
  
  // Users - Required for Replit Auth
  getUsers(organizationId?: string): Promise<User[]>;
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createUser(user: UpsertUser): Promise<User>;
  updateUser(id: string, user: Partial<User>): Promise<User | undefined>;
  deleteUser(id: string): Promise<void>;
  
  // Agent Notifications
  getNotifications(organizationId: string, userId?: string): Promise<AgentNotification[]>;
  getUnreadNotifications(userId: string, organizationId: string): Promise<AgentNotification[]>;
  createNotification(notification: InsertAgentNotification): Promise<AgentNotification>;
  markNotificationRead(id: string, organizationId: string): Promise<void>;
  
  // Pipeline Health
  getPipelineHealth(organizationId: string): Promise<PipelineHealth[]>;
  getAtRiskDeals(organizationId: string): Promise<PipelineHealth[]>;
  getDealHealth(dealId: string, organizationId: string): Promise<PipelineHealth | undefined>;
  updateDealHealth(dealId: string, updates: Partial<PipelineHealth>, organizationId: string): Promise<PipelineHealth | undefined>;
  
  // Data Hygiene
  getDataHygieneIssues(organizationId: string): Promise<DataHygiene[]>;
  getUnresolvedIssues(organizationId: string): Promise<DataHygiene[]>;
  createHygieneIssue(issue: InsertDataHygiene): Promise<DataHygiene>;
  resolveHygieneIssue(id: string, resolvedBy: string, organizationId: string): Promise<void>;
  
  // Post-Call Actions
  getPostCallActions(organizationId: string): Promise<PostCallAction[]>;
  getActionsByContact(contactId: string, organizationId: string): Promise<PostCallAction[]>;
  createPostCallAction(action: InsertPostCallAction): Promise<PostCallAction>;
  completeAction(id: string, organizationId: string): Promise<void>;
  
  // Knowledge Base
  getKnowledgeBase(organizationId: string): Promise<KnowledgeBase[]>;
  searchKnowledge(query: string, organizationId: string, category?: string): Promise<KnowledgeBase[]>;
  createKnowledgeEntry(entry: InsertKnowledgeBase): Promise<KnowledgeBase>;
  deleteKnowledgeEntry(id: string, organizationId: string): Promise<void>;
  
  // Daily Briefings
  getLatestBriefings(userId: string, organizationId: string, limit?: number): Promise<DailyBriefing[]>;
  getDailyBriefing(userId: string, organizationId: string, date: Date): Promise<DailyBriefing | undefined>;
  createDailyBriefing(briefing: InsertDailyBriefing): Promise<DailyBriefing>;
  
  // Deal Documents
  getDealDocuments(dealId: string, organizationId: string): Promise<DealDocument[]>;
  getDealDocument(id: string, organizationId: string): Promise<DealDocument | undefined>;
  createDealDocument(document: InsertDealDocument): Promise<DealDocument>;
  updateDealDocument(id: string, updates: Partial<DealDocument>, organizationId: string): Promise<DealDocument | undefined>;
  updateDealDocumentStatus(id: string, status: string, organizationId: string): Promise<void>;
  deleteDealDocument(id: string, organizationId: string): Promise<void>;
  
  // Deal Document Chunks
  createDocumentChunk(chunk: InsertDealDocumentChunk): Promise<DealDocumentChunk>;
  getDocumentChunks(documentId: string, organizationId: string): Promise<DealDocumentChunk[]>;
  getDocumentChunksForDeal(dealId: string, organizationId: string): Promise<DealDocumentChunk[]>;
  
  // Deal AI Suggestions
  getDealSuggestions(dealId: string, organizationId: string): Promise<DealAiSuggestion[]>;
  createDealSuggestion(suggestion: InsertDealAiSuggestion): Promise<DealAiSuggestion>;
  markSuggestionAsRead(id: string, organizationId: string): Promise<void>;
}

export class DatabaseStorage implements IStorage {
  // Contacts
  async getContacts(organizationId: string, assignedUserId?: string): Promise<Contact[]> {
    const conditions = [eq(contacts.organizationId, organizationId)];
    if (assignedUserId) {
      conditions.push(eq(contacts.assignedUserId, assignedUserId));
    }
    return await db.select().from(contacts)
      .where(and(...conditions))
      .orderBy(desc(contacts.createdAt));
  }

  async getContact(id: string, organizationId: string): Promise<Contact | undefined> {
    const [contact] = await db.select().from(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.organizationId, organizationId)));
    return contact || undefined;
  }

  async createContact(insertContact: InsertContact & { organizationId: string }): Promise<Contact> {
    const [contact] = await db
      .insert(contacts)
      .values(insertContact)
      .returning();
    return contact;
  }

  async updateContact(id: string, contactUpdate: Partial<Contact>, organizationId: string): Promise<Contact | undefined> {
    const [contact] = await db
      .update(contacts)
      .set({ ...contactUpdate, updatedAt: new Date() })
      .where(and(eq(contacts.id, id), eq(contacts.organizationId, organizationId)))
      .returning();
    return contact || undefined;
  }

  async deleteContact(id: string, organizationId: string): Promise<void> {
    await db
      .delete(contacts)
      .where(and(eq(contacts.id, id), eq(contacts.organizationId, organizationId)));
  }

  async getTopScoredContacts(organizationId: string, limit: number = 10, assignedUserId?: string): Promise<Contact[]> {
    const conditions = [eq(contacts.organizationId, organizationId)];
    if (assignedUserId) {
      conditions.push(eq(contacts.assignedUserId, assignedUserId));
    }
    return await db
      .select()
      .from(contacts)
      .where(and(...conditions))
      .orderBy(desc(contacts.score))
      .limit(limit);
  }

  // Deals
  async getDeals(organizationId: string, assignedUserId?: string): Promise<Deal[]> {
    const conditions = [eq(deals.organizationId, organizationId)];
    if (assignedUserId) {
      conditions.push(eq(deals.assignedUserId, assignedUserId));
    }
    return await db.select().from(deals)
      .where(and(...conditions))
      .orderBy(desc(deals.createdAt));
  }

  async getDeal(id: string, organizationId: string): Promise<Deal | undefined> {
    const [deal] = await db.select().from(deals)
      .where(and(eq(deals.id, id), eq(deals.organizationId, organizationId)));
    return deal || undefined;
  }

  async createDeal(insertDeal: InsertDeal & { organizationId: string }): Promise<Deal> {
    const [deal] = await db
      .insert(deals)
      .values(insertDeal)
      .returning();
    return deal;
  }

  async updateDeal(id: string, dealUpdate: Partial<Deal>, organizationId: string): Promise<Deal | undefined> {
    const [deal] = await db
      .update(deals)
      .set({ ...dealUpdate, updatedAt: new Date() })
      .where(and(eq(deals.id, id), eq(deals.organizationId, organizationId)))
      .returning();
    return deal || undefined;
  }

  async getDealsByStage(organizationId: string, assignedUserId?: string): Promise<Record<string, Deal[]>> {
    const allDeals = await this.getDeals(organizationId, assignedUserId);
    const dealsByStage: Record<string, Deal[]> = {};
    
    for (const deal of allDeals) {
      if (!dealsByStage[deal.stage]) {
        dealsByStage[deal.stage] = [];
      }
      dealsByStage[deal.stage].push(deal);
    }
    
    return dealsByStage;
  }

  async getDealsByContact(contactId: string, organizationId: string): Promise<Deal[]> {
    return await db
      .select()
      .from(deals)
      .where(and(eq(deals.contactId, contactId), eq(deals.organizationId, organizationId)))
      .orderBy(desc(deals.createdAt));
  }

  // Activities
  async getActivities(organizationId: string, userId?: string): Promise<Activity[]> {
    const conditions = [eq(activities.organizationId, organizationId)];
    if (userId) {
      conditions.push(eq(activities.userId, userId));
    }
    return await db.select().from(activities)
      .where(and(...conditions))
      .orderBy(desc(activities.createdAt));
  }

  async getActivity(id: string, organizationId: string): Promise<Activity | undefined> {
    const [activity] = await db.select().from(activities)
      .where(and(eq(activities.id, id), eq(activities.organizationId, organizationId)));
    return activity || undefined;
  }

  async createActivity(insertActivity: InsertActivity): Promise<Activity> {
    const [activity] = await db
      .insert(activities)
      .values(insertActivity)
      .returning();
    return activity;
  }

  async getActivitiesByContact(contactId: string, organizationId: string): Promise<Activity[]> {
    return await db
      .select()
      .from(activities)
      .where(and(eq(activities.contactId, contactId), eq(activities.organizationId, organizationId)))
      .orderBy(desc(activities.createdAt));
  }

  // AI Insights
  async getAiInsights(organizationId: string, userId?: string): Promise<AiInsight[]> {
    if (!userId) {
      // Admin users see all insights
      return await db.select().from(aiInsights)
        .where(eq(aiInsights.organizationId, organizationId))
        .orderBy(desc(aiInsights.createdAt));
    }
    
    // Non-admin users see insights for their assigned contacts/deals
    return await db.select({
      id: aiInsights.id,
      organizationId: aiInsights.organizationId,
      contactId: aiInsights.contactId,
      dealId: aiInsights.dealId,
      type: aiInsights.type,
      title: aiInsights.title,
      description: aiInsights.description,
      actionable: aiInsights.actionable,
      priority: aiInsights.priority,
      metadata: aiInsights.metadata,
      createdAt: aiInsights.createdAt,
      isRead: aiInsights.isRead,
    })
    .from(aiInsights)
    .leftJoin(contacts, eq(aiInsights.contactId, contacts.id))
    .leftJoin(deals, eq(aiInsights.dealId, deals.id))
    .where(
      and(
        eq(aiInsights.organizationId, organizationId),
        or(
          eq(contacts.assignedUserId, userId),
          eq(deals.assignedUserId, userId)
        )
      )
    )
    .orderBy(desc(aiInsights.createdAt));
  }

  async getAiInsight(id: string, organizationId: string): Promise<AiInsight | undefined> {
    const [insight] = await db.select().from(aiInsights)
      .where(and(eq(aiInsights.id, id), eq(aiInsights.organizationId, organizationId)));
    return insight || undefined;
  }

  async createAiInsight(insertInsight: InsertAiInsight): Promise<AiInsight> {
    const [insight] = await db
      .insert(aiInsights)
      .values(insertInsight)
      .returning();
    return insight;
  }

  async markInsightAsRead(id: string, organizationId: string): Promise<void> {
    await db
      .update(aiInsights)
      .set({ isRead: true })
      .where(and(eq(aiInsights.id, id), eq(aiInsights.organizationId, organizationId)));
  }

  async getUnreadInsights(organizationId: string, userId?: string): Promise<AiInsight[]> {
    if (!userId) {
      // Admin users see all unread insights
      return await db
        .select()
        .from(aiInsights)
        .where(and(eq(aiInsights.isRead, false), eq(aiInsights.organizationId, organizationId)))
        .orderBy(desc(aiInsights.createdAt));
    }
    
    // Non-admin users see unread insights for their assigned contacts/deals
    return await db.select({
      id: aiInsights.id,
      organizationId: aiInsights.organizationId,
      contactId: aiInsights.contactId,
      dealId: aiInsights.dealId,
      type: aiInsights.type,
      title: aiInsights.title,
      description: aiInsights.description,
      actionable: aiInsights.actionable,
      priority: aiInsights.priority,
      metadata: aiInsights.metadata,
      createdAt: aiInsights.createdAt,
      isRead: aiInsights.isRead,
    })
    .from(aiInsights)
    .leftJoin(contacts, eq(aiInsights.contactId, contacts.id))
    .leftJoin(deals, eq(aiInsights.dealId, deals.id))
    .where(
      and(
        eq(aiInsights.isRead, false),
        eq(aiInsights.organizationId, organizationId),
        or(
          eq(contacts.assignedUserId, userId),
          eq(deals.assignedUserId, userId)
        )
      )
    )
    .orderBy(desc(aiInsights.createdAt));
  }

  // Email Templates
  async getEmailTemplates(organizationId: string, userId?: string): Promise<EmailTemplate[]> {
    if (userId) {
      // Non-admin users can only see templates for contacts assigned to them
      return await db.select({
        id: emailTemplates.id,
        organizationId: emailTemplates.organizationId,
        contactId: emailTemplates.contactId,
        subject: emailTemplates.subject,
        content: emailTemplates.content,
        type: emailTemplates.type,
        generatedBy: emailTemplates.generatedBy,
        createdAt: emailTemplates.createdAt,
      })
      .from(emailTemplates)
      .leftJoin(contacts, eq(emailTemplates.contactId, contacts.id))
      .where(
        and(
          eq(emailTemplates.organizationId, organizationId),
          eq(contacts.assignedUserId, userId)
        )
      )
      .orderBy(desc(emailTemplates.createdAt));
    }
    
    // Admin users see all templates in the organization
    return await db.select().from(emailTemplates)
      .where(eq(emailTemplates.organizationId, organizationId))
      .orderBy(desc(emailTemplates.createdAt));
  }

  async createEmailTemplate(insertTemplate: InsertEmailTemplate): Promise<EmailTemplate> {
    const [template] = await db
      .insert(emailTemplates)
      .values(insertTemplate)
      .returning();
    return template;
  }

  async getEmailTemplatesByContact(contactId: string, organizationId: string): Promise<EmailTemplate[]> {
    return await db
      .select()
      .from(emailTemplates)
      .where(and(eq(emailTemplates.contactId, contactId), eq(emailTemplates.organizationId, organizationId)))
      .orderBy(desc(emailTemplates.createdAt));
  }

  // Metrics
  async getCurrentMetrics(organizationId: string): Promise<Metrics | undefined> {
    const [metric] = await db.select().from(metrics)
      .where(eq(metrics.organizationId, organizationId))
      .orderBy(desc(metrics.date)).limit(1);
    return metric || undefined;
  }

  async updateMetrics(metricsUpdate: Partial<Metrics>, organizationId: string): Promise<Metrics> {
    const existingMetrics = await this.getCurrentMetrics(organizationId);
    
    if (existingMetrics) {
      const [updated] = await db
        .update(metrics)
        .set({ ...metricsUpdate, date: new Date() })
        .where(and(eq(metrics.id, existingMetrics.id), eq(metrics.organizationId, organizationId)))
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
          organizationId,
        })
        .returning();
      return created;
    }
  }

  // Users
  async getUsers(organizationId?: string): Promise<User[]> {
    if (organizationId) {
      return await db.select().from(users)
        .where(eq(users.organizationId, organizationId))
        .orderBy(desc(users.createdAt));
    }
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

  async createUser(insertUser: UpsertUser): Promise<User> {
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

  async deleteUser(id: string): Promise<void> {
    await db
      .delete(users)
      .where(eq(users.id, id));
  }

  // Organizations
  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org || undefined;
  }

  async createOrganization(insertOrganization: InsertOrganization): Promise<Organization> {
    const [org] = await db
      .insert(organizations)
      .values(insertOrganization)
      .returning();
    return org;
  }

  async updateOrganization(id: string, orgUpdate: Partial<Organization>): Promise<Organization | undefined> {
    const [org] = await db
      .update(organizations)
      .set({ ...orgUpdate, updatedAt: new Date() })
      .where(eq(organizations.id, id))
      .returning();
    return org || undefined;
  }

  // Agent Notifications
  async getNotifications(organizationId: string, userId?: string): Promise<AgentNotification[]> {
    if (userId) {
      return await db
        .select()
        .from(agentNotifications)
        .where(and(eq(agentNotifications.userId, userId), eq(agentNotifications.organizationId, organizationId)))
        .orderBy(desc(agentNotifications.createdAt));
    }
    return await db.select().from(agentNotifications)
      .where(eq(agentNotifications.organizationId, organizationId))
      .orderBy(desc(agentNotifications.createdAt));
  }

  async getUnreadNotifications(userId: string, organizationId: string): Promise<AgentNotification[]> {
    return await db
      .select()
      .from(agentNotifications)
      .where(and(
        eq(agentNotifications.userId, userId),
        eq(agentNotifications.isRead, false),
        eq(agentNotifications.organizationId, organizationId)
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

  async markNotificationRead(id: string, organizationId: string): Promise<void> {
    await db
      .update(agentNotifications)
      .set({ isRead: true })
      .where(and(eq(agentNotifications.id, id), eq(agentNotifications.organizationId, organizationId)));
  }

  // Pipeline Health
  async getPipelineHealth(organizationId: string): Promise<PipelineHealth[]> {
    return await db.select().from(pipelineHealth)
      .where(eq(pipelineHealth.organizationId, organizationId))
      .orderBy(desc(pipelineHealth.lastAssessment));
  }

  async getAtRiskDeals(organizationId: string): Promise<PipelineHealth[]> {
    return await db
      .select()
      .from(pipelineHealth)
      .where(and(gte(pipelineHealth.riskScore, 70), eq(pipelineHealth.organizationId, organizationId)))
      .orderBy(desc(pipelineHealth.riskScore));
  }

  async getDealHealth(dealId: string, organizationId: string): Promise<PipelineHealth | undefined> {
    const [health] = await db
      .select()
      .from(pipelineHealth)
      .where(and(eq(pipelineHealth.dealId, dealId), eq(pipelineHealth.organizationId, organizationId)));
    return health || undefined;
  }

  async updateDealHealth(dealId: string, updates: Partial<PipelineHealth>, organizationId: string): Promise<PipelineHealth | undefined> {
    const [health] = await db
      .update(pipelineHealth)
      .set({ ...updates, lastAssessment: new Date() })
      .where(and(eq(pipelineHealth.dealId, dealId), eq(pipelineHealth.organizationId, organizationId)))
      .returning();
    return health || undefined;
  }

  // Data Hygiene
  async getDataHygieneIssues(organizationId: string): Promise<DataHygiene[]> {
    return await db.select().from(dataHygiene)
      .where(eq(dataHygiene.organizationId, organizationId))
      .orderBy(desc(dataHygiene.createdAt));
  }

  async getUnresolvedIssues(organizationId: string): Promise<DataHygiene[]> {
    return await db
      .select()
      .from(dataHygiene)
      .where(and(eq(dataHygiene.isResolved, false), eq(dataHygiene.organizationId, organizationId)))
      .orderBy(desc(dataHygiene.createdAt));
  }

  async createHygieneIssue(insertIssue: InsertDataHygiene): Promise<DataHygiene> {
    const [issue] = await db
      .insert(dataHygiene)
      .values(insertIssue)
      .returning();
    return issue;
  }

  async resolveHygieneIssue(id: string, resolvedBy: string, organizationId: string): Promise<void> {
    await db
      .update(dataHygiene)
      .set({ 
        isResolved: true, 
        resolvedAt: new Date(),
        resolvedBy 
      })
      .where(and(eq(dataHygiene.id, id), eq(dataHygiene.organizationId, organizationId)));
  }

  // Post-Call Actions
  async getPostCallActions(organizationId: string): Promise<PostCallAction[]> {
    return await db.select().from(postCallActions)
      .where(eq(postCallActions.organizationId, organizationId))
      .orderBy(desc(postCallActions.createdAt));
  }

  async getActionsByContact(contactId: string, organizationId: string): Promise<PostCallAction[]> {
    return await db
      .select()
      .from(postCallActions)
      .where(and(eq(postCallActions.contactId, contactId), eq(postCallActions.organizationId, organizationId)))
      .orderBy(desc(postCallActions.createdAt));
  }

  async createPostCallAction(insertAction: InsertPostCallAction): Promise<PostCallAction> {
    const [action] = await db
      .insert(postCallActions)
      .values(insertAction)
      .returning();
    return action;
  }

  async completeAction(id: string, organizationId: string): Promise<void> {
    await db
      .update(postCallActions)
      .set({ 
        isCompleted: true, 
        completedAt: new Date() 
      })
      .where(and(eq(postCallActions.id, id), eq(postCallActions.organizationId, organizationId)));
  }

  // Knowledge Base
  async getKnowledgeBase(organizationId: string): Promise<KnowledgeBase[]> {
    return await db.select().from(knowledgeBase)
      .where(eq(knowledgeBase.organizationId, organizationId))
      .orderBy(desc(knowledgeBase.createdAt));
  }

  async searchKnowledge(query: string, organizationId: string, category?: string): Promise<KnowledgeBase[]> {
    let whereCondition;
    
    if (query && query.trim()) {
      // If there's a query, search in title, content, and tags
      whereCondition = and(
        or(
          sql`${knowledgeBase.title} ILIKE ${'%' + query + '%'}`,
          sql`${knowledgeBase.content} ILIKE ${'%' + query + '%'}`,
          sql`${knowledgeBase.tags} ILIKE ${'%' + query + '%'}`
        ),
        eq(knowledgeBase.organizationId, organizationId)
      );
    } else {
      // If no query, get all active entries
      whereCondition = and(
        eq(knowledgeBase.isActive, true),
        eq(knowledgeBase.organizationId, organizationId)
      );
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

  async deleteKnowledgeEntry(id: string, organizationId: string): Promise<void> {
    await db
      .delete(knowledgeBase)
      .where(and(
        eq(knowledgeBase.id, id),
        eq(knowledgeBase.organizationId, organizationId)
      ));
  }

  // Daily Briefings
  async getLatestBriefings(userId: string, organizationId: string, limit: number = 7): Promise<DailyBriefing[]> {
    return await db
      .select()
      .from(dailyBriefings)
      .where(and(eq(dailyBriefings.userId, userId), eq(dailyBriefings.organizationId, organizationId)))
      .orderBy(desc(dailyBriefings.date))
      .limit(limit);
  }

  async getDailyBriefing(userId: string, organizationId: string, date: Date): Promise<DailyBriefing | undefined> {
    const startOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const endOfDay = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    
    const [briefing] = await db
      .select()
      .from(dailyBriefings)
      .where(and(
        eq(dailyBriefings.userId, userId),
        eq(dailyBriefings.organizationId, organizationId),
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
  async getPipelineUploads(organizationId?: string): Promise<PipelineUpload[]> {
    const conditions = [];
    if (organizationId) {
      conditions.push(eq(pipelineUploads.organizationId, organizationId));
    }
    
    return await db
      .select()
      .from(pipelineUploads)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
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

  async deletePipelineUpload(id: string, organizationId: string): Promise<void> {
    await db
      .delete(pipelineUploads)
      .where(and(
        eq(pipelineUploads.id, id),
        eq(pipelineUploads.organizationId, organizationId)
      ));
  }

  // Deal Documents
  async getDealDocuments(dealId: string, organizationId: string): Promise<DealDocument[]> {
    return await db
      .select()
      .from(dealDocuments)
      .where(and(
        eq(dealDocuments.dealId, dealId),
        eq(dealDocuments.organizationId, organizationId)
      ))
      .orderBy(desc(dealDocuments.uploadedAt));
  }

  async getDealDocument(id: string, organizationId: string): Promise<DealDocument | undefined> {
    const [document] = await db
      .select()
      .from(dealDocuments)
      .where(and(
        eq(dealDocuments.id, id),
        eq(dealDocuments.organizationId, organizationId)
      ));
    return document;
  }

  async createDealDocument(insertDocument: InsertDealDocument): Promise<DealDocument> {
    const [document] = await db
      .insert(dealDocuments)
      .values(insertDocument)
      .returning();
    return document;
  }

  async updateDealDocument(id: string, updates: Partial<DealDocument>, organizationId: string): Promise<DealDocument | undefined> {
    const [document] = await db
      .update(dealDocuments)
      .set(updates)
      .where(and(
        eq(dealDocuments.id, id),
        eq(dealDocuments.organizationId, organizationId)
      ))
      .returning();
    return document;
  }

  async deleteDealDocument(id: string, organizationId: string): Promise<void> {
    await db
      .delete(dealDocuments)
      .where(and(
        eq(dealDocuments.id, id),
        eq(dealDocuments.organizationId, organizationId)
      ));
  }

  async updateDealDocumentStatus(id: string, status: string, organizationId: string): Promise<void> {
    await db
      .update(dealDocuments)
      .set({ status })
      .where(and(
        eq(dealDocuments.id, id),
        eq(dealDocuments.organizationId, organizationId)
      ));
  }

  // Deal Document Chunks
  async getDocumentChunks(documentId: string, organizationId: string): Promise<DealDocumentChunk[]> {
    return await db
      .select()
      .from(dealDocumentChunks)
      .where(and(
        eq(dealDocumentChunks.documentId, documentId),
        eq(dealDocumentChunks.organizationId, organizationId)
      ))
      .orderBy(dealDocumentChunks.chunkIndex);
  }

  async createDocumentChunk(insertChunk: InsertDealDocumentChunk): Promise<DealDocumentChunk> {
    const [chunk] = await db
      .insert(dealDocumentChunks)
      .values(insertChunk)
      .returning();
    return chunk;
  }

  async getDocumentChunksForDeal(dealId: string, organizationId: string): Promise<DealDocumentChunk[]> {
    return await db
      .select()
      .from(dealDocumentChunks)
      .where(and(
        eq(dealDocumentChunks.dealId, dealId),
        eq(dealDocumentChunks.organizationId, organizationId)
      ))
      .orderBy(dealDocumentChunks.chunkIndex);
  }

  // Deal AI Suggestions
  async getDealSuggestions(dealId: string, organizationId: string): Promise<DealAiSuggestion[]> {
    return await db
      .select()
      .from(dealAiSuggestions)
      .where(and(
        eq(dealAiSuggestions.dealId, dealId),
        eq(dealAiSuggestions.organizationId, organizationId)
      ))
      .orderBy(desc(dealAiSuggestions.createdAt));
  }

  async createDealSuggestion(insertSuggestion: InsertDealAiSuggestion): Promise<DealAiSuggestion> {
    const [suggestion] = await db
      .insert(dealAiSuggestions)
      .values(insertSuggestion)
      .returning();
    return suggestion;
  }

  async markSuggestionAsRead(id: string, organizationId: string): Promise<void> {
    await db
      .update(dealAiSuggestions)
      .set({ isRead: true })
      .where(and(
        eq(dealAiSuggestions.id, id),
        eq(dealAiSuggestions.organizationId, organizationId)
      ));
  }
}

export const storage = new DatabaseStorage();
import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, json, index, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Authentication Tables - Required for Replit Auth

// Session storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// Organizations table for multi-tenancy
export const organizations = pgTable("organizations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  domain: text("domain").unique(), // Optional company domain
  settings: json("settings"), // organization settings
  plan: text("plan").default("free"), // free, pro, enterprise
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  name: text("name").notNull(),
  email: text("email").notNull(),
  company: text("company"),
  phone: text("phone"),
  score: integer("score").default(0),
  engagementScore: integer("engagement_score").default(0),
  status: text("status").default("active"), // active, inactive, prospect
  source: text("source"), // website, referral, cold_outreach, etc.
  lastInteraction: timestamp("last_interaction"),
  behavioralData: json("behavioral_data"), // email opens, website visits, downloads
  assignedUserId: varchar("assigned_user_id"), // Assigned sales rep
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const deals = pgTable("deals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  contactId: varchar("contact_id").notNull(),
  title: text("title").notNull(),
  value: decimal("value", { precision: 10, scale: 2 }).notNull(),
  stage: text("stage").notNull(), // prospecting, qualification, proposal, negotiation, closed_won, closed_lost
  probability: integer("probability").default(0),
  expectedCloseDate: timestamp("expected_close_date"),
  actualCloseDate: timestamp("actual_close_date"),
  notes: text("notes"),
  assignedUserId: varchar("assigned_user_id"), // Assigned sales rep
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  contactId: varchar("contact_id").notNull(),
  dealId: varchar("deal_id"),
  userId: varchar("user_id"), // User who created the activity
  type: text("type").notNull(), // email, call, meeting, note
  subject: text("subject"),
  content: text("content"),
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const aiInsights = pgTable("ai_insights", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  contactId: varchar("contact_id"),
  dealId: varchar("deal_id"),
  type: text("type").notNull(), // opportunity, follow_up, email_template, meeting_summary
  title: text("title").notNull(),
  description: text("description").notNull(),
  actionable: boolean("actionable").default(true),
  priority: text("priority").default("medium"), // high, medium, low
  metadata: json("metadata"), // additional data for the insight
  createdAt: timestamp("created_at").defaultNow(),
  isRead: boolean("is_read").default(false),
});

export const emailTemplates = pgTable("email_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  contactId: varchar("contact_id").notNull(),
  subject: text("subject").notNull(),
  content: text("content").notNull(),
  type: text("type").notNull(), // follow_up, proposal, welcome, nurture
  generatedBy: text("generated_by").default("ai"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const metrics = pgTable("metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  date: timestamp("date").defaultNow(),
  crmHealthScore: integer("crm_health_score").default(0),
  activeLeads: integer("active_leads").default(0),
  conversionRate: decimal("conversion_rate", { precision: 5, scale: 2 }).default("0"),
  revenue: decimal("revenue", { precision: 12, scale: 2 }).default("0"),
  dealsClosed: integer("deals_closed").default(0),
  emailResponseRate: decimal("email_response_rate", { precision: 5, scale: 2 }).default("0"),
  averageDealCycle: decimal("average_deal_cycle", { precision: 5, scale: 1 }).default("0"),
});

// AGENTIC CRM FEATURES

// User storage table.
// (IMPORTANT) This table is mandatory for Replit Auth, don't drop it.
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  organizationId: varchar("organization_id"), // Multi-tenant support  
  role: text("role").default("sales_rep"), // sales_rep, sales_manager, admin
  preferences: json("preferences"), // notification preferences, dashboard config
  isActive: boolean("is_active").default(true),
  invitedBy: varchar("invited_by"), // Who invited this user
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Agent notifications/briefings
export const agentNotifications = pgTable("agent_notifications", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  userId: varchar("user_id").notNull(),
  type: text("type").notNull(), // daily_briefing, deal_alert, follow_up_reminder, hygiene_alert
  title: text("title").notNull(),
  message: text("message").notNull(),
  priority: text("priority").default("medium"), // high, medium, low
  actionRequired: boolean("action_required").default(false),
  metadata: json("metadata"), // deal_id, contact_id, etc.
  isRead: boolean("is_read").default(false),
  deliveryMethod: text("delivery_method").default("dashboard"), // dashboard, email, slack
  scheduledFor: timestamp("scheduled_for"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Pipeline health tracking
export const pipelineHealth = pgTable("pipeline_health", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  dealId: varchar("deal_id").notNull().unique(),
  healthStatus: text("health_status").notNull(), // healthy, at_risk, critical
  riskScore: integer("risk_score").default(0), // 0-100
  riskFactors: json("risk_factors"), // ["no_contact_7_days", "stage_duration_exceeded"]
  stagnationDays: integer("stagnation_days").default(0),
  lastContactDate: timestamp("last_contact_date"),
  expectedProgressDate: timestamp("expected_progress_date"),
  aiRecommendation: text("ai_recommendation"),
  lastAssessment: timestamp("last_assessment").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// CRM Data hygiene tracking
export const dataHygiene = pgTable("data_hygiene", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  recordType: text("record_type").notNull(), // contact, deal, activity
  recordId: varchar("record_id").notNull(),
  issueType: text("issue_type").notNull(), // missing_email, missing_phone, duplicate, stale_data
  severity: text("severity").default("medium"), // high, medium, low
  description: text("description").notNull(),
  autoFixable: boolean("auto_fixable").default(false),
  isResolved: boolean("is_resolved").default(false),
  resolvedBy: varchar("resolved_by"),
  resolvedAt: timestamp("resolved_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Post-call action suggestions
export const postCallActions = pgTable("post_call_actions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  activityId: varchar("activity_id").notNull(), // linked to call activity
  contactId: varchar("contact_id").notNull(),
  dealId: varchar("deal_id"),
  actionType: text("action_type").notNull(), // follow_up_email, schedule_demo, update_deal, send_proposal
  suggestion: text("suggestion").notNull(),
  aiGenerated: boolean("ai_generated").default(true),
  priority: text("priority").default("medium"),
  dueDate: timestamp("due_date"),
  isCompleted: boolean("is_completed").default(false),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Company knowledge base for AI training
export const knowledgeBase = pgTable("knowledge_base", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  title: text("title").notNull(),
  content: text("content").notNull(),
  category: text("category").notNull(), // product_info, case_studies, objections, email_templates, competitor_analysis
  tags: json("tags"), // searchable tags for retrieval
  embedding: json("embedding"), // vector embedding for RAG
  isActive: boolean("is_active").default(true),
  version: integer("version").default(1),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Daily briefing summaries
export const dailyBriefings = pgTable("daily_briefings", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  userId: varchar("user_id").notNull(),
  date: timestamp("date").notNull(),
  topDeals: json("top_deals"), // top 3 deals to follow up
  atRiskDeals: json("at_risk_deals"), // deals at risk
  suggestions: json("suggestions"), // AI suggestions for the day
  kpis: json("kpis"), // key performance indicators
  generatedAt: timestamp("generated_at").defaultNow(),
});

// AI Automation Rules
export const automationRules = pgTable("automation_rules", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  name: text("name").notNull(),
  type: text("type").notNull(), // daily_report, weekly_analytics, inactivity_nudge, custom
  isActive: boolean("is_active").default(true),
  schedule: text("schedule").notNull(), // cron-like schedule
  recipients: json("recipients").notNull(), // email list
  conditions: json("conditions"), // trigger conditions
  settings: json("settings"), // rule-specific settings
  lastRun: timestamp("last_run"),
  nextRun: timestamp("next_run"),
  createdBy: varchar("created_by"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Automation Logs
export const automationLogs = pgTable("automation_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  ruleId: varchar("rule_id").notNull(),
  status: text("status").notNull(), // success, error, skipped
  message: text("message"),
  executedAt: timestamp("executed_at").defaultNow(),
  recipientCount: integer("recipient_count").default(0),
  errorDetails: json("error_details"),
});

// Pipeline Uploads
export const pipelineUploads = pgTable("pipeline_uploads", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  rowCount: integer("row_count").default(0),
  status: text("status").default("processing"), // processing, completed, error
  uploadedBy: varchar("uploaded_by"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
  processedAt: timestamp("processed_at"),
  errorMessage: text("error_message"),
  mappings: json("mappings"), // column mappings
});

// Deal Documents - Store uploaded documents for AI training
export const dealDocuments = pgTable("deal_documents", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  dealId: varchar("deal_id").notNull(),
  uploadedBy: varchar("uploaded_by").notNull(),
  filename: text("filename").notNull(),
  originalName: text("original_name").notNull(),
  storagePath: text("storage_path").notNull(), // Path to stored file
  mimeType: text("mime_type").notNull(), // application/pdf, text/plain, etc.
  sizeBytes: integer("size_bytes").notNull(),
  status: text("status").default("uploaded"), // uploaded, processing, processed, failed
  summary: text("summary"), // AI-generated summary
  processedAt: timestamp("processed_at"),
  uploadedAt: timestamp("uploaded_at").defaultNow(),
});

// Deal Document Chunks - Store processed text chunks with embeddings
export const dealDocumentChunks = pgTable("deal_document_chunks", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  dealId: varchar("deal_id").notNull(), // Direct deal reference for easier querying
  documentId: varchar("document_id").notNull(),
  chunkIndex: integer("chunk_index").notNull(),
  content: text("content").notNull(),
  tokenCount: integer("token_count").default(0),
  embedding: json("embedding"), // Vector embedding for semantic search
  createdAt: timestamp("created_at").defaultNow(),
});

// Deal AI Suggestions - AI-generated insights from uploaded documents
export const dealAiSuggestions = pgTable("deal_ai_suggestions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  organizationId: varchar("organization_id").notNull(), // Multi-tenant support
  dealId: varchar("deal_id").notNull(),
  sourceDocumentIds: json("source_document_ids"), // Array of document IDs used for this suggestion
  suggestionType: text("suggestion_type").notNull(), // coaching, next_steps, risk_alert, opportunity
  title: text("title").notNull(),
  body: text("body").notNull(),
  confidence: decimal("confidence", { precision: 3, scale: 2 }), // 0.00 to 1.00
  createdByModel: text("created_by_model").default("gpt-4"), // AI model used
  isRead: boolean("is_read").default(false),
  createdAt: timestamp("created_at").defaultNow(),
});

// Insert schemas
export const insertOrganizationSchema = createInsertSchema(organizations).pick({
  name: true,
  domain: true,
  settings: true,
  plan: true,
});

export const insertContactSchema = createInsertSchema(contacts).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertDealSchema = createInsertSchema(deals).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  updatedAt: true,
}).extend({
  value: z.union([z.string(), z.number()]).transform(val => String(val)), // Accept number or string, convert to string
  probability: z.union([z.number(), z.string()]).transform(val => Number(val)), // Accept number or string, convert to number
  expectedCloseDate: z.union([z.date(), z.string(), z.undefined()]).optional().transform(val => {
    if (!val) return undefined;
    if (typeof val === 'string') return new Date(val);
    return val;
  }), // Accept Date, ISO string, or undefined
});

export const insertActivitySchema = createInsertSchema(activities).omit({
  id: true,
  organizationId: true,
  createdAt: true,
});

export const insertAiInsightSchema = createInsertSchema(aiInsights).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isRead: true,
});

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  generatedBy: true,
});

// Authentication schema - Required for Replit Auth
export const upsertUserSchema = createInsertSchema(users).pick({
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  profileImageUrl: true,
  organizationId: true,
  role: true,
  preferences: true,
  isActive: true,
  invitedBy: true,
});

export const insertAgentNotificationSchema = createInsertSchema(agentNotifications).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isRead: true,
});

export const insertPipelineHealthSchema = createInsertSchema(pipelineHealth).omit({
  id: true,
  organizationId: true,
  lastAssessment: true,
});

export const insertDataHygieneSchema = createInsertSchema(dataHygiene).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isResolved: true,
  resolvedAt: true,
  resolvedBy: true,
});

export const insertPostCallActionSchema = createInsertSchema(postCallActions).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isCompleted: true,
  completedAt: true,
});

export const insertKnowledgeBaseSchema = createInsertSchema(knowledgeBase).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isActive: true,
});

export const insertDailyBriefingSchema = createInsertSchema(dailyBriefings).omit({
  id: true,
  organizationId: true,
});

export const insertAutomationRuleSchema = createInsertSchema(automationRules).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  updatedAt: true,
});

export const insertAutomationLogSchema = createInsertSchema(automationLogs).omit({
  id: true,
  executedAt: true,
});

export const insertPipelineUploadSchema = createInsertSchema(pipelineUploads).omit({
  id: true,
  organizationId: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertDealDocumentSchema = createInsertSchema(dealDocuments).omit({
  id: true,
  organizationId: true,
  uploadedAt: true,
  processedAt: true,
});

export const insertDealDocumentChunkSchema = createInsertSchema(dealDocumentChunks).omit({
  id: true,
  organizationId: true,
  createdAt: true,
});

export const insertDealAiSuggestionSchema = createInsertSchema(dealAiSuggestions).omit({
  id: true,
  organizationId: true,
  createdAt: true,
  isRead: true,
});

// Types
export type Organization = typeof organizations.$inferSelect;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type Contact = typeof contacts.$inferSelect;
export type InsertContact = z.infer<typeof insertContactSchema>;
export type Deal = typeof deals.$inferSelect;
export type InsertDeal = z.infer<typeof insertDealSchema>;
export type Activity = typeof activities.$inferSelect;
export type InsertActivity = z.infer<typeof insertActivitySchema>;
export type AiInsight = typeof aiInsights.$inferSelect;
export type InsertAiInsight = z.infer<typeof insertAiInsightSchema>;
export type EmailTemplate = typeof emailTemplates.$inferSelect;
export type InsertEmailTemplate = z.infer<typeof insertEmailTemplateSchema>;
export type Metrics = typeof metrics.$inferSelect;

// Authentication types - Required for Replit Auth
export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type User = typeof users.$inferSelect;

// Agentic feature types
export type AgentNotification = typeof agentNotifications.$inferSelect;
export type InsertAgentNotification = z.infer<typeof insertAgentNotificationSchema>;
export type PipelineHealth = typeof pipelineHealth.$inferSelect;
export type InsertPipelineHealth = z.infer<typeof insertPipelineHealthSchema>;
export type DataHygiene = typeof dataHygiene.$inferSelect;
export type InsertDataHygiene = z.infer<typeof insertDataHygieneSchema>;
export type PostCallAction = typeof postCallActions.$inferSelect;
export type InsertPostCallAction = z.infer<typeof insertPostCallActionSchema>;
export type KnowledgeBase = typeof knowledgeBase.$inferSelect;
export type InsertKnowledgeBase = z.infer<typeof insertKnowledgeBaseSchema>;
export type DailyBriefing = typeof dailyBriefings.$inferSelect;
export type InsertDailyBriefing = z.infer<typeof insertDailyBriefingSchema>;
export type AutomationRule = typeof automationRules.$inferSelect;
export type InsertAutomationRule = z.infer<typeof insertAutomationRuleSchema>;
export type AutomationLog = typeof automationLogs.$inferSelect;
export type InsertAutomationLog = z.infer<typeof insertAutomationLogSchema>;
export type PipelineUpload = typeof pipelineUploads.$inferSelect;
export type InsertPipelineUpload = z.infer<typeof insertPipelineUploadSchema>;
export type DealDocument = typeof dealDocuments.$inferSelect;
export type InsertDealDocument = z.infer<typeof insertDealDocumentSchema>;
export type DealDocumentChunk = typeof dealDocumentChunks.$inferSelect;
export type InsertDealDocumentChunk = z.infer<typeof insertDealDocumentChunkSchema>;
export type DealAiSuggestion = typeof dealAiSuggestions.$inferSelect;
export type InsertDealAiSuggestion = z.infer<typeof insertDealAiSuggestionSchema>;

import { sql } from "drizzle-orm";
import { pgTable, text, varchar, integer, decimal, timestamp, boolean, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const contacts = pgTable("contacts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  company: text("company"),
  phone: text("phone"),
  score: integer("score").default(0),
  engagementScore: integer("engagement_score").default(0),
  status: text("status").default("active"), // active, inactive, prospect
  source: text("source"), // website, referral, cold_outreach, etc.
  lastInteraction: timestamp("last_interaction"),
  behavioralData: json("behavioral_data"), // email opens, website visits, downloads
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const deals = pgTable("deals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").notNull(),
  title: text("title").notNull(),
  value: decimal("value", { precision: 10, scale: 2 }).notNull(),
  stage: text("stage").notNull(), // prospecting, qualification, proposal, negotiation, closed_won, closed_lost
  probability: integer("probability").default(0),
  expectedCloseDate: timestamp("expected_close_date"),
  actualCloseDate: timestamp("actual_close_date"),
  notes: text("notes"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const activities = pgTable("activities", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  contactId: varchar("contact_id").notNull(),
  dealId: varchar("deal_id"),
  type: text("type").notNull(), // email, call, meeting, note
  subject: text("subject"),
  content: text("content"),
  scheduledAt: timestamp("scheduled_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const aiInsights = pgTable("ai_insights", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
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
  contactId: varchar("contact_id").notNull(),
  subject: text("subject").notNull(),
  content: text("content").notNull(),
  type: text("type").notNull(), // follow_up, proposal, welcome, nurture
  generatedBy: text("generated_by").default("ai"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const metrics = pgTable("metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  date: timestamp("date").defaultNow(),
  crmHealthScore: integer("crm_health_score").default(0),
  activeLeads: integer("active_leads").default(0),
  conversionRate: decimal("conversion_rate", { precision: 5, scale: 2 }).default("0"),
  revenue: decimal("revenue", { precision: 12, scale: 2 }).default("0"),
  dealsClosed: integer("deals_closed").default(0),
  emailResponseRate: decimal("email_response_rate", { precision: 5, scale: 2 }).default("0"),
  averageDealCycle: decimal("average_deal_cycle", { precision: 5, scale: 1 }).default("0"),
});

// Insert schemas
export const insertContactSchema = createInsertSchema(contacts).pick({
  name: true,
  email: true,
  company: true,
  phone: true,
  source: true,
  behavioralData: true,
});

export const insertDealSchema = createInsertSchema(deals).pick({
  contactId: true,
  title: true,
  value: true,
  stage: true,
  probability: true,
  expectedCloseDate: true,
  notes: true,
});

export const insertActivitySchema = createInsertSchema(activities).pick({
  contactId: true,
  dealId: true,
  type: true,
  subject: true,
  content: true,
  scheduledAt: true,
});

export const insertAiInsightSchema = createInsertSchema(aiInsights).pick({
  contactId: true,
  dealId: true,
  type: true,
  title: true,
  description: true,
  priority: true,
  metadata: true,
});

export const insertEmailTemplateSchema = createInsertSchema(emailTemplates).pick({
  contactId: true,
  subject: true,
  content: true,
  type: true,
});

// Types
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

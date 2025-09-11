import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { openaiService } from "./services/openai";
import { 
  insertContactSchema, 
  insertDealSchema, 
  insertActivitySchema,
  insertUserSchema,
  insertAgentNotificationSchema,
  insertPipelineHealthSchema,
  insertDataHygieneSchema,
  insertPostCallActionSchema,
  insertKnowledgeBaseSchema,
  insertDailyBriefingSchema
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Contacts endpoints
  app.get("/api/contacts", async (req, res) => {
    try {
      const contacts = await storage.getContacts();
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/top-scored", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 10;
      const contacts = await storage.getTopScoredContacts(limit);
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch top scored contacts" });
    }
  });

  app.get("/api/contacts/:id", async (req, res) => {
    try {
      const contact = await storage.getContact(req.params.id);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch contact" });
    }
  });

  app.post("/api/contacts", async (req, res) => {
    try {
      const validatedData = insertContactSchema.parse(req.body);
      const contact = await storage.createContact(validatedData);
      res.status(201).json(contact);
    } catch (error) {
      res.status(400).json({ message: "Invalid contact data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/contacts/:id", async (req, res) => {
    try {
      const contact = await storage.updateContact(req.params.id, req.body);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      res.json(contact);
    } catch (error) {
      res.status(500).json({ message: "Failed to update contact" });
    }
  });

  // Deals endpoints
  app.get("/api/deals", async (req, res) => {
    try {
      const deals = await storage.getDeals();
      res.json(deals);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  app.get("/api/deals/by-stage", async (req, res) => {
    try {
      const dealsByStage = await storage.getDealsByStage();
      
      // Calculate totals for each stage
      const pipelineData = {
        prospecting: {
          count: dealsByStage.prospecting?.length || 0,
          value: dealsByStage.prospecting?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: dealsByStage.prospecting || []
        },
        qualification: {
          count: dealsByStage.qualification?.length || 0,
          value: dealsByStage.qualification?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: dealsByStage.qualification || []
        },
        proposal: {
          count: dealsByStage.proposal?.length || 0,
          value: dealsByStage.proposal?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: dealsByStage.proposal || []
        },
        negotiation: {
          count: dealsByStage.negotiation?.length || 0,
          value: dealsByStage.negotiation?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: dealsByStage.negotiation || []
        }
      };
      
      res.json(pipelineData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pipeline data" });
    }
  });

  app.post("/api/deals", async (req, res) => {
    try {
      const validatedData = insertDealSchema.parse(req.body);
      const deal = await storage.createDeal(validatedData);
      res.status(201).json(deal);
    } catch (error) {
      res.status(400).json({ message: "Invalid deal data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Activities endpoints
  app.get("/api/activities", async (req, res) => {
    try {
      const activities = await storage.getActivities();
      res.json(activities);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch activities" });
    }
  });

  app.post("/api/activities", async (req, res) => {
    try {
      const validatedData = insertActivitySchema.parse(req.body);
      const activity = await storage.createActivity(validatedData);
      res.status(201).json(activity);
    } catch (error) {
      res.status(400).json({ message: "Invalid activity data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI Insights endpoints
  app.get("/api/ai-insights", async (req, res) => {
    try {
      const insights = await storage.getAiInsights();
      res.json(insights);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch AI insights" });
    }
  });

  app.get("/api/ai-insights/unread", async (req, res) => {
    try {
      const insights = await storage.getUnreadInsights();
      res.json(insights);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unread insights" });
    }
  });

  app.post("/api/ai-insights/generate/:contactId", async (req, res) => {
    try {
      const contact = await storage.getContact(req.params.contactId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      const insight = await openaiService.analyzeContactBehavior(contact, contact.behavioralData);
      const aiInsight = await storage.createAiInsight({
        contactId: contact.id,
        dealId: null,
        type: insight.type,
        title: insight.title,
        description: insight.description,
        priority: insight.priority,
        metadata: insight.metadata
      });

      res.json(aiInsight);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate AI insight", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/ai-insights/:id/read", async (req, res) => {
    try {
      await storage.markInsightAsRead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark insight as read" });
    }
  });

  // Email Templates endpoints
  app.get("/api/email-templates", async (req, res) => {
    try {
      const templates = await storage.getEmailTemplates();
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch email templates" });
    }
  });

  app.post("/api/email-templates/generate/:contactId", async (req, res) => {
    try {
      const { purpose, context } = req.body;
      const contact = await storage.getContact(req.params.contactId);
      
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      const template = await openaiService.generateEmailTemplate(contact, purpose, context);
      const emailTemplate = await storage.createEmailTemplate({
        contactId: contact.id,
        subject: template.subject,
        content: template.content,
        type: template.type
      });

      res.json(emailTemplate);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate email template", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Lead Scoring endpoints
  app.post("/api/lead-scoring/:contactId", async (req, res) => {
    try {
      const contact = await storage.getContact(req.params.contactId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }

      const deals = await storage.getDealsByContact(contact.id);
      const activities = await storage.getActivitiesByContact(contact.id);
      
      const leadScore = await openaiService.scoreContact(contact, { deals, activities });
      
      // Update contact score
      await storage.updateContact(contact.id, { 
        score: leadScore.score,
        engagementScore: leadScore.score 
      });

      res.json(leadScore);
    } catch (error) {
      res.status(500).json({ message: "Failed to score contact", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Metrics endpoints
  app.get("/api/metrics", async (req, res) => {
    try {
      const metrics = await storage.getCurrentMetrics();
      if (!metrics) {
        return res.status(404).json({ message: "Metrics not found" });
      }
      res.json(metrics);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch metrics" });
    }
  });

  app.post("/api/metrics/refresh", async (req, res) => {
    try {
      // Calculate real-time metrics
      const contacts = await storage.getContacts();
      const deals = await storage.getDeals();
      
      const activeLeads = contacts.filter(c => c.status === "prospect").length;
      const closedDeals = deals.filter(d => d.stage === "closed_won");
      const totalRevenue = closedDeals.reduce((sum, deal) => sum + parseFloat(deal.value), 0);
      
      // Calculate conversion rate
      const totalContacts = contacts.length;
      const conversionRate = totalContacts > 0 ? (closedDeals.length / totalContacts) * 100 : 0;
      
      // Calculate CRM health score based on data completeness and activity
      let healthScore = 50; // Base score
      
      // Data completeness (40 points max)
      const completeContacts = contacts.filter(c => c.company && c.phone && c.email).length;
      const completenessRatio = totalContacts > 0 ? completeContacts / totalContacts : 0;
      healthScore += Math.round(completenessRatio * 40);
      
      // Recent activity (10 points max)
      const recentActivity = contacts.filter(c => 
        c.lastInteraction && new Date(c.lastInteraction) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
      ).length;
      const activityRatio = totalContacts > 0 ? recentActivity / totalContacts : 0;
      healthScore += Math.round(activityRatio * 10);
      
      const metrics = await storage.updateMetrics({
        crmHealthScore: Math.min(100, healthScore),
        activeLeads,
        conversionRate: conversionRate.toFixed(1),
        revenue: totalRevenue.toFixed(2),
        dealsClosed: closedDeals.length,
      });

      res.json(metrics);
    } catch (error) {
      res.status(500).json({ message: "Failed to refresh metrics", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI-powered bulk actions
  app.post("/api/ai/analyze-pipeline", async (req, res) => {
    try {
      const deals = await storage.getDeals();
      const notifications = [];
      
      for (const deal of deals) {
        const health = await storage.getDealHealth(deal.id);
        if (health && health.riskScore && health.riskScore > 60) {
          // Create high-priority notification for at-risk deals
          const notification = await storage.createNotification({
            userId: 'system', // This would be dynamic based on deal owner
            type: 'deal_alert',
            title: `Deal at Risk: ${deal.title}`,
            message: `${deal.title} (${deal.value}) has been identified as at-risk with ${health.stagnationDays} days of stagnation`,
            priority: 'high',
            actionRequired: true,
            metadata: { dealId: deal.id, riskScore: health.riskScore }
          });
          notifications.push(notification);
        }
      }
      
      res.json({ analyzed: deals.length, notifications: notifications.length, alerts: notifications });
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze pipeline", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/ai/generate-daily-actions", async (req, res) => {
    try {
      const { userId } = req.body;
      const contacts = await storage.getContacts();
      const deals = await storage.getDeals();
      const actions = [];
      
      // Generate follow-up actions for stale contacts
      const staleContacts = contacts.filter(c => {
        const lastInteraction = c.lastInteraction ? new Date(c.lastInteraction) : null;
        const daysSince = lastInteraction ? (Date.now() - lastInteraction.getTime()) / (1000 * 60 * 60 * 24) : 999;
        return daysSince > 7;
      });
      
      for (const contact of staleContacts.slice(0, 3)) {
        const notification = await storage.createNotification({
          userId: userId || 'system',
          type: 'follow_up_reminder',
          title: `Follow-up Required: ${contact.name}`,
          message: `${contact.name} from ${contact.company} hasn't been contacted in over 7 days`,
          priority: 'medium',
          actionRequired: true,
          metadata: { contactId: contact.id, daysSinceContact: 7 }
        });
        actions.push(notification);
      }
      
      res.json({ generated: actions.length, actions });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate daily actions", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Data hygiene analysis endpoint
  app.post("/api/data-hygiene/analyze", async (req, res) => {
    try {
      const contacts = await storage.getContacts();
      const deals = await storage.getDeals();
      const issues = [];
      
      // Check for missing contact information
      for (const contact of contacts) {
        if (!contact.email) {
          const issue = await storage.createHygieneIssue({
            recordType: 'contact',
            recordId: contact.id,
            issueType: 'missing_email',
            severity: 'high',
            description: `Contact ${contact.name} is missing email address`,
            autoFixable: false
          });
          issues.push(issue);
        }
        
        if (!contact.phone) {
          const issue = await storage.createHygieneIssue({
            recordType: 'contact',
            recordId: contact.id,
            issueType: 'missing_phone',
            severity: 'medium',
            description: `Contact ${contact.name} is missing phone number`,
            autoFixable: false
          });
          issues.push(issue);
        }
        
        if (!contact.company) {
          const issue = await storage.createHygieneIssue({
            recordType: 'contact',
            recordId: contact.id,
            issueType: 'missing_company',
            severity: 'medium',
            description: `Contact ${contact.name} is missing company information`,
            autoFixable: false
          });
          issues.push(issue);
        }
      }
      
      // Check for stale deals
      for (const deal of deals) {
        const lastUpdate = deal.updatedAt ? new Date(deal.updatedAt) : new Date(deal.createdAt);
        const daysSinceUpdate = (Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24);
        
        if (daysSinceUpdate > 30 && deal.stage !== 'closed_won' && deal.stage !== 'closed_lost') {
          const issue = await storage.createHygieneIssue({
            recordType: 'deal',
            recordId: deal.id,
            issueType: 'stale_data',
            severity: 'medium',
            description: `Deal ${deal.title} hasn't been updated in ${Math.round(daysSinceUpdate)} days`,
            autoFixable: false
          });
          issues.push(issue);
        }
      }
      
      res.json({ analyzed: { contacts: contacts.length, deals: deals.length }, issues: issues.length, newIssues: issues });
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze data hygiene", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AGENTIC CRM FEATURES API ROUTES

  // Users endpoints
  app.get("/api/users", async (req, res) => {
    try {
      const users = await storage.getUsers();
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", async (req, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/users", async (req, res) => {
    try {
      const validatedData = insertUserSchema.parse(req.body);
      const user = await storage.createUser(validatedData);
      res.status(201).json(user);
    } catch (error) {
      res.status(400).json({ message: "Invalid user data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Agent Notifications endpoints
  app.get("/api/notifications", async (req, res) => {
    try {
      const userId = req.query.userId as string;
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/unread/:userId", async (req, res) => {
    try {
      const notifications = await storage.getUnreadNotifications(req.params.userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unread notifications" });
    }
  });

  app.post("/api/notifications", async (req, res) => {
    try {
      const validatedData = insertAgentNotificationSchema.parse(req.body);
      const notification = await storage.createNotification(validatedData);
      res.status(201).json(notification);
    } catch (error) {
      res.status(400).json({ message: "Invalid notification data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/notifications/:id/read", async (req, res) => {
    try {
      await storage.markNotificationRead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Pipeline Health endpoints
  app.get("/api/pipeline-health", async (req, res) => {
    try {
      const pipelineHealth = await storage.getPipelineHealth();
      res.json(pipelineHealth);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pipeline health" });
    }
  });

  app.get("/api/pipeline-health/at-risk", async (req, res) => {
    try {
      const atRiskDeals = await storage.getAtRiskDeals();
      res.json(atRiskDeals);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch at-risk deals" });
    }
  });

  app.get("/api/pipeline-health/:dealId", async (req, res) => {
    try {
      const health = await storage.getDealHealth(req.params.dealId);
      if (!health) {
        return res.status(404).json({ message: "Deal health not found" });
      }
      res.json(health);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch deal health" });
    }
  });

  app.put("/api/pipeline-health/:dealId", async (req, res) => {
    try {
      const updates = req.body;
      const health = await storage.updateDealHealth(req.params.dealId, updates);
      res.json(health);
    } catch (error) {
      res.status(500).json({ message: "Failed to update deal health" });
    }
  });

  // Data Hygiene endpoints
  app.get("/api/data-hygiene", async (req, res) => {
    try {
      const issues = await storage.getDataHygieneIssues();
      res.json(issues);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch hygiene issues" });
    }
  });

  app.get("/api/data-hygiene/unresolved", async (req, res) => {
    try {
      const issues = await storage.getUnresolvedIssues();
      res.json(issues);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unresolved issues" });
    }
  });

  app.post("/api/data-hygiene", async (req, res) => {
    try {
      const validatedData = insertDataHygieneSchema.parse(req.body);
      const issue = await storage.createHygieneIssue(validatedData);
      res.status(201).json(issue);
    } catch (error) {
      res.status(400).json({ message: "Invalid hygiene issue data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/data-hygiene/:id/resolve", async (req, res) => {
    try {
      const { resolvedBy } = req.body;
      await storage.resolveHygieneIssue(req.params.id, resolvedBy);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to resolve hygiene issue" });
    }
  });

  // Post-Call Actions endpoints
  app.get("/api/post-call-actions", async (req, res) => {
    try {
      const actions = await storage.getPostCallActions();
      res.json(actions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch post-call actions" });
    }
  });

  app.get("/api/post-call-actions/contact/:contactId", async (req, res) => {
    try {
      const actions = await storage.getActionsByContact(req.params.contactId);
      res.json(actions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch actions by contact" });
    }
  });

  app.post("/api/post-call-actions", async (req, res) => {
    try {
      const validatedData = insertPostCallActionSchema.parse(req.body);
      const action = await storage.createPostCallAction(validatedData);
      res.status(201).json(action);
    } catch (error) {
      res.status(400).json({ message: "Invalid post-call action data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/post-call-actions/:id/complete", async (req, res) => {
    try {
      await storage.completeAction(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to complete action" });
    }
  });

  // Knowledge Base endpoints
  app.get("/api/knowledge-base", async (req, res) => {
    try {
      const entries = await storage.getKnowledgeBase();
      res.json(entries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch knowledge base" });
    }
  });

  app.get("/api/knowledge-base/search", async (req, res) => {
    try {
      const query = req.query.q as string;
      const category = req.query.category as string;
      const results = await storage.searchKnowledge(query, category);
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to search knowledge base" });
    }
  });

  app.post("/api/knowledge-base", async (req, res) => {
    try {
      const validatedData = insertKnowledgeBaseSchema.parse(req.body);
      const entry = await storage.createKnowledgeEntry(validatedData);
      res.status(201).json(entry);
    } catch (error) {
      res.status(400).json({ message: "Invalid knowledge base data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Daily Briefings endpoints
  app.get("/api/daily-briefings/:userId", async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 7;
      const briefings = await storage.getLatestBriefings(req.params.userId, limit);
      res.json(briefings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch briefings" });
    }
  });

  app.get("/api/daily-briefings/:userId/today", async (req, res) => {
    try {
      const today = new Date();
      const briefing = await storage.getDailyBriefing(req.params.userId, today);
      if (!briefing) {
        return res.status(404).json({ message: "No briefing found for today" });
      }
      res.json(briefing);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch today's briefing" });
    }
  });

  app.post("/api/daily-briefings", async (req, res) => {
    try {
      const validatedData = insertDailyBriefingSchema.parse(req.body);
      const briefing = await storage.createDailyBriefing(validatedData);
      res.status(201).json(briefing);
    } catch (error) {
      res.status(400).json({ message: "Invalid briefing data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI-powered briefing generation
  app.post("/api/daily-briefings/generate/:userId", async (req, res) => {
    try {
      const userId = req.params.userId;
      const today = new Date();
      
      // Get user data
      const contacts = await storage.getContacts();
      const deals = await storage.getDeals();
      const atRiskDeals = await storage.getAtRiskDeals();
      
      // Generate AI briefing content
      const topDeals = deals
        .filter(d => d.stage !== "closed_won" && d.stage !== "closed_lost")
        .sort((a, b) => parseFloat(b.value) - parseFloat(a.value))
        .slice(0, 3);
      
      const briefingData = {
        userId,
        date: today,
        topDeals: topDeals.map(d => ({ id: d.id, title: d.title, value: d.value, stage: d.stage })),
        atRiskDeals: atRiskDeals.map(h => ({ dealId: h.dealId, riskScore: h.riskScore, recommendation: h.aiRecommendation })),
        suggestions: [
          "Focus on moving proposal stage deals to negotiation",
          "Follow up with prospects who haven't been contacted in 7+ days",
          "Review and update stale deal probabilities"
        ],
        kpis: {
          activeDealValue: deals.reduce((sum, d) => sum + parseFloat(d.value), 0),
          avgDealSize: deals.length > 0 ? deals.reduce((sum, d) => sum + parseFloat(d.value), 0) / deals.length : 0,
          dealsAtRisk: atRiskDeals.length
        }
      };
      
      const briefing = await storage.createDailyBriefing(briefingData);
      res.status(201).json(briefing);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate briefing", error: error instanceof Error ? error.message : String(error) });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

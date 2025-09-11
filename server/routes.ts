import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { openaiService } from "./services/openai";
import { insertContactSchema, insertDealSchema, insertActivitySchema } from "@shared/schema";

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

  const httpServer = createServer(app);
  return httpServer;
}

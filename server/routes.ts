import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { openaiService } from "./services/openai";
import { automationService } from "./services/automation";
import { schedulerService } from "./services/scheduler";
import { excelService } from "./services/excel";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertAutomationRuleSchema, insertPipelineUploadSchema, insertDealDocumentSchema } from "@shared/schema";
import { fileStorage } from "./services/fileStorage";
import { documentProcessingService } from "./services/documentProcessing";
import { dealAiCoachService } from "./services/dealAiCoach";
import multer from "multer";
import path from "path";
import { 
  insertContactSchema, 
  insertDealSchema, 
  insertActivitySchema,
  upsertUserSchema,
  insertAgentNotificationSchema,
  insertPipelineHealthSchema,
  insertDataHygieneSchema,
  insertPostCallActionSchema,
  insertKnowledgeBaseSchema,
  insertDailyBriefingSchema
} from "@shared/schema";

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const user = await storage.getUser(userId);
      
      // Helper function to get currency symbol
      const getCurrencySymbol = (currencyCode: string): string => {
        const symbols: Record<string, string> = {
          'USD': '$',
          'EUR': '€',
          'GBP': '£',
          'JPY': '¥',
          'INR': '₹'
        };
        return symbols[currencyCode] || '$';
      };
      
      // Flatten preferences for easier access on frontend
      const currency = user?.preferences?.currency || 'USD';
      const timezone = user?.preferences?.timezone || 'UTC';
      const dateFormat = user?.preferences?.dateFormat || 'MM/dd/yyyy';
      
      res.json({
        ...user,
        currency,
        currencySymbol: getCurrencySymbol(currency),
        timezone,
        dateFormat
      });
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // User preferences endpoint
  app.patch('/api/auth/user/preferences', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const { preferences } = req.body;
      
      // Get current user
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      // Merge new preferences with existing ones
      const updatedPreferences = {
        ...user.preferences,
        ...preferences
      };
      
      // Update user with new preferences
      const updatedUser = await storage.updateUser(userId, {
        preferences: updatedPreferences,
        updatedAt: new Date()
      });
      
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating preferences:", error);
      res.status(500).json({ message: "Failed to update preferences" });
    }
  });

  // Helper function to get organization ID from authenticated request
  async function getOrganizationId(req: any): Promise<string> {
    const userId = req.user.claims.sub;
    const user = await storage.getUser(userId);
    if (!user?.organizationId) {
      throw new Error('User organization not found');
    }
    return user.organizationId;
  }

  // Helper function to get user context for role-based filtering
  async function getUserContext(req: any): Promise<{ userId: string; organizationId: string; role: string; isAdmin: boolean }> {
    const userId = req.user.claims.sub;
    const user = await storage.getUser(userId);
    if (!user?.organizationId) {
      throw new Error('User organization not found');
    }
    return {
      userId,
      organizationId: user.organizationId,
      role: user.role || 'sales_rep',
      isAdmin: user.role === 'admin'
    };
  }

  // Contacts endpoints - Protected
  app.get("/api/contacts", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const contacts = await storage.getContacts(organizationId, isAdmin ? undefined : userId);
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch contacts" });
    }
  });

  app.get("/api/contacts/top-scored", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const limit = parseInt(req.query.limit as string) || 10;
      const contacts = await storage.getTopScoredContacts(organizationId, limit, isAdmin ? undefined : userId);
      res.json(contacts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch top scored contacts" });
    }
  });

  app.get("/api/contacts/:id", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const contact = await storage.getContact(req.params.id, organizationId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      // Non-admin users can only access contacts assigned to them
      if (!isAdmin && contact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      res.json(contact);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch contact" });
    }
  });

  app.post("/api/contacts", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const validatedData = insertContactSchema.parse(req.body);
      const contact = await storage.createContact({ ...validatedData, organizationId });
      
      // Send response immediately
      res.status(201).json(contact);
      
      // Automatically generate AI insights for new contact (async, non-blocking)
      openaiService.analyzeContactBehavior(contact, contact.behavioralData || {})
        .then(async (insight) => {
          await storage.createAiInsight({
            contactId: contact.id,
            dealId: null,
            type: insight.type,
            title: insight.title,
            description: insight.description,
            priority: insight.priority,
            metadata: insight.metadata,
            organizationId
          });
          console.log(`[AI INSIGHTS] Generated insight for new contact: ${contact.name}`);
        })
        .catch((insightError) => {
          console.warn(`[AI INSIGHTS] Failed to generate insight for contact ${contact.id}:`, insightError);
        });
    } catch (error) {
      res.status(400).json({ message: "Invalid contact data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/contacts/:id", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // First, verify the contact exists and check permissions
      const existingContact = await storage.getContact(req.params.id, organizationId);
      if (!existingContact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only update contacts assigned to them
      if (!isAdmin && existingContact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const validatedData = insertContactSchema.partial().parse(req.body);
      const contact = await storage.updateContact(req.params.id, validatedData, organizationId);
      res.json(contact);
    } catch (error) {
      res.status(400).json({ message: "Invalid contact data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/contacts/:id", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // First, verify the contact exists and check permissions
      const existingContact = await storage.getContact(req.params.id, organizationId);
      if (!existingContact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only delete contacts assigned to them
      if (!isAdmin && existingContact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      await storage.deleteContact(req.params.id, organizationId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete contact" });
    }
  });

  // Deals endpoints
  app.get("/api/deals", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin} = await getUserContext(req);
      const deals = await storage.getDeals(organizationId, isAdmin ? undefined : userId);
      
      // Populate contact information for each deal
      const dealsWithContacts = await Promise.all(deals.map(async (deal) => {
        if (deal.contactId) {
          const contact = await storage.getContact(deal.contactId, organizationId);
          return { ...deal, contact };
        }
        return deal;
      }));
      
      res.json(dealsWithContacts);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch deals" });
    }
  });

  app.get("/api/deals/by-stage", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const dealsByStage = await storage.getDealsByStage(organizationId, isAdmin ? undefined : userId);
      
      // Populate contact information for deals in each stage
      const populateDealsWithContacts = async (deals: any[]) => {
        return await Promise.all(deals.map(async (deal) => {
          if (deal.contactId) {
            const contact = await storage.getContact(deal.contactId, organizationId);
            return { ...deal, contact };
          }
          return deal;
        }));
      };
      
      // Calculate totals for each stage with contact information
      const pipelineData = {
        prospecting: {
          count: dealsByStage.prospecting?.length || 0,
          value: dealsByStage.prospecting?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: await populateDealsWithContacts(dealsByStage.prospecting || [])
        },
        qualification: {
          count: dealsByStage.qualification?.length || 0,
          value: dealsByStage.qualification?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: await populateDealsWithContacts(dealsByStage.qualification || [])
        },
        proposal: {
          count: dealsByStage.proposal?.length || 0,
          value: dealsByStage.proposal?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: await populateDealsWithContacts(dealsByStage.proposal || [])
        },
        negotiation: {
          count: dealsByStage.negotiation?.length || 0,
          value: dealsByStage.negotiation?.reduce((sum, deal) => sum + parseFloat(deal.value), 0) || 0,
          deals: await populateDealsWithContacts(dealsByStage.negotiation || [])
        }
      };
      
      res.json(pipelineData);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pipeline data" });
    }
  });

  app.post("/api/deals", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const validatedData = insertDealSchema.parse(req.body);
      const deal = await storage.createDeal({ ...validatedData, organizationId });
      
      // Send response immediately
      res.status(201).json(deal);
      
      // Automatically generate AI insights for new deal (async, non-blocking)
      storage.getContact(deal.contactId, organizationId)
        .then(async (contact) => {
          if (contact) {
            const insight = await openaiService.generateDealInsights(deal, contact);
            
            // Determine priority based on deal probability (handle null values)
            const probability = deal.probability || 0;
            const priority = probability > 75 ? 'high' : probability > 50 ? 'medium' : 'low';
            
            await storage.createAiInsight({
              contactId: contact.id,
              dealId: deal.id,
              type: 'opportunity',
              title: `New Deal: ${deal.title}`,
              description: `${insight.description} Deal value: $${deal.value} in ${deal.stage} stage.`,
              priority: priority,
              metadata: { 
                ...insight.metadata,
                dealValue: deal.value,
                dealStage: deal.stage,
                dealProbability: probability
              },
              organizationId
            });
            console.log(`[AI INSIGHTS] Generated insight for new deal: ${deal.title}`);
          }
        })
        .catch((insightError) => {
          console.warn(`[AI INSIGHTS] Failed to generate insight for deal ${deal.id}:`, insightError);
        });
    } catch (error) {
      res.status(400).json({ message: "Invalid deal data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/deals/:id", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // First, verify the deal exists and check permissions
      const existingDeal = await storage.getDeal(req.params.id, organizationId);
      if (!existingDeal) {
        return res.status(404).json({ message: "Deal not found" });
      }
      
      // Non-admin users can only update deals assigned to them
      if (!isAdmin && existingDeal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      const validatedData = insertDealSchema.partial().parse(req.body);
      const deal = await storage.updateDeal(req.params.id, validatedData, organizationId);
      res.json(deal);
    } catch (error) {
      res.status(400).json({ message: "Invalid deal data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Deal Documents endpoints
  const dealDocumentUpload = multer({ 
    dest: 'uploads/temp',
    limits: { fileSize: 25 * 1024 * 1024 } // 25MB limit
  });

  app.post("/api/deals/:dealId/documents", isAuthenticated, dealDocumentUpload.single('file'), async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Verify the deal exists and user has access
      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only upload to deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Store the file using fileStorage service
      const fileResult = await fileStorage.storeFile(req.file, organizationId, req.params.dealId);

      // Create document record in database
      const document = await storage.createDealDocument({
        dealId: req.params.dealId,
        uploadedBy: userId,
        filename: fileResult.storagePath.split('/').pop() || req.file.originalname,
        originalName: req.file.originalname,
        storagePath: fileResult.storagePath,
        mimeType: req.file.mimetype,
        sizeBytes: fileResult.sizeBytes,
        status: 'uploaded',
        organizationId
      });

      // Trigger async document processing
      documentProcessingService.processDocument(document).catch(error => {
        console.error(`[DOC PROCESSING] Failed to process document ${document.id}:`, error);
      });

      res.status(201).json(document);
    } catch (error) {
      res.status(400).json({ message: "Failed to upload document", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/deals/:dealId/documents", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Verify the deal exists and user has access
      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only view documents for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const documents = await storage.getDealDocuments(req.params.dealId, organizationId);
      res.json(documents);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch documents" });
    }
  });

  app.get("/api/deals/:dealId/documents/:documentId/download", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Verify document exists and belongs to the organization
      const document = await storage.getDealDocument(req.params.documentId, organizationId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Verify the deal and access
      const deal = await storage.getDeal(document.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only download documents for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const filePath = fileStorage.getFilePath(document.storagePath);
      res.download(filePath, document.originalName);
    } catch (error) {
      res.status(500).json({ message: "Failed to download document", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/deals/:dealId/documents/:documentId", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Verify document exists and belongs to the organization
      const document = await storage.getDealDocument(req.params.documentId, organizationId);
      if (!document) {
        return res.status(404).json({ message: "Document not found" });
      }

      // Verify the deal and access
      const deal = await storage.getDeal(document.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only delete documents for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Delete file from storage
      await fileStorage.deleteFile(document.storagePath);

      // Delete document record from database
      await storage.deleteDealDocument(req.params.documentId, organizationId);

      res.json({ message: "Document deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete document", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Deal AI Coaching endpoints
  app.post("/api/deals/:dealId/generate-insights", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Verify the deal exists and user has access
      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only generate insights for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Generate and save AI coaching suggestions
      await dealAiCoachService.saveDealSuggestions(req.params.dealId, organizationId, userId);

      // Return the newly generated suggestions
      const suggestions = await storage.getDealSuggestions(req.params.dealId, organizationId);
      res.status(201).json(suggestions);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate insights", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/deals/:dealId/suggestions", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Verify the deal exists and user has access
      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only view suggestions for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const suggestions = await storage.getDealSuggestions(req.params.dealId, organizationId);
      res.json(suggestions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch suggestions" });
    }
  });

  app.post("/api/deals/:dealId/ask", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);

      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      // Accept both "message" and legacy "question" field names
      const userMessage = req.body.message || req.body.question;
      if (!userMessage || typeof userMessage !== 'string') {
        return res.status(400).json({ message: "message is required" });
      }

      const agentResponse = await dealAiCoachService.interactWithAgent(
        req.params.dealId,
        organizationId,
        userId,
        userMessage
      );

      res.json(agentResponse);
    } catch (error) {
      res.status(500).json({ message: "Failed to process agent request", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // --- Proactive Agent Interaction Endpoint ---
  app.post("/api/deals/:dealId/agent", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const { message } = req.body;

      if (!message || typeof message !== 'string') {
        return res.status(400).json({ message: "Message is required" });
      }

      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const agentResponse = await dealAiCoachService.interactWithAgent(
        req.params.dealId,
        organizationId,
        userId,
        message
      );

      res.json(agentResponse);
    } catch (error) {
      console.error(`[AGENT ROUTE] Error:`, error);
      res.status(500).json({
        message: "Agent failed to process request",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  // Execute an approved action proposed by the agent
  app.post("/api/deals/:dealId/execute-action", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId } = await getUserContext(req);
      const { actionType, payload } = req.body;

      if (!actionType || !payload) {
        return res.status(400).json({ message: "actionType and payload are required" });
      }

      if (actionType === 'update_stage') {
        const updated = await storage.updateDeal(payload.dealId, organizationId, { stage: payload.newStage });
        return res.json({ success: true, updated });
      }

      if (actionType === 'create_task') {
        const activity = await storage.createActivity({
          contactId: payload.contactId || '',
          dealId: payload.dealId,
          userId,
          type: payload.activityType,
          subject: payload.subject,
          scheduledAt: new Date(payload.suggestedDate),
          organizationId,
        } as any);
        return res.json({ success: true, activity });
      }

      if (actionType === 'draft_email') {
        const template = await storage.createEmailTemplate({
          contactId: payload.contactId || '',
          subject: payload.subject,
          content: payload.body,
          type: 'proposal',
          generatedBy: 'agent',
          organizationId,
        } as any);
        return res.json({ success: true, template });
      }

      return res.status(400).json({ message: `Unknown actionType: ${actionType}` });
    } catch (error) {
      console.error("[EXECUTE-ACTION] Error:", error);
      res.status(500).json({ message: "Failed to execute action", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/deals/:dealId/suggestions/:suggestionId/read", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // First, fetch and verify the suggestion exists and belongs to this organization
      const suggestions = await storage.getDealSuggestions(req.params.dealId, organizationId);
      const suggestion = suggestions.find(s => s.id === req.params.suggestionId);
      
      if (!suggestion) {
        return res.status(404).json({ message: "Suggestion not found" });
      }

      // Verify the suggestion belongs to the specified deal
      if (suggestion.dealId !== req.params.dealId) {
        return res.status(403).json({ message: "Suggestion does not belong to this deal" });
      }

      // Verify the deal exists and user has access
      const deal = await storage.getDeal(req.params.dealId, organizationId);
      if (!deal) {
        return res.status(404).json({ message: "Deal not found" });
      }

      // Non-admin users can only mark suggestions as read for deals assigned to them
      if (!isAdmin && deal.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      await storage.markSuggestionAsRead(req.params.suggestionId, organizationId);
      res.json({ message: "Suggestion marked as read" });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark suggestion as read" });
    }
  });

  // Activities endpoints
  app.get("/api/activities", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const activities = await storage.getActivities(organizationId, isAdmin ? undefined : userId);
      res.json(activities);
    } catch (error) {
      console.error("Error fetching activities:", error);
      res.status(500).json({ message: "Failed to fetch activities", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/activities", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const validatedData = insertActivitySchema.parse(req.body);
      const activity = await storage.createActivity({ ...validatedData, organizationId });
      res.status(201).json(activity);
    } catch (error) {
      res.status(400).json({ message: "Invalid activity data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI Insights endpoints
  app.get("/api/ai-insights", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const insights = await storage.getAiInsights(organizationId, isAdmin ? undefined : userId);
      res.json(insights);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch AI insights" });
    }
  });

  app.get("/api/ai-insights/unread", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const insights = await storage.getUnreadInsights(organizationId, isAdmin ? undefined : userId);
      res.json(insights);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unread insights" });
    }
  });

  app.post("/api/ai-insights/generate/:contactId", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const contact = await storage.getContact(req.params.contactId, organizationId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only generate insights for contacts assigned to them
      if (!isAdmin && contact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const insight = await openaiService.analyzeContactBehavior(contact, contact.behavioralData);
      const aiInsight = await storage.createAiInsight({
        contactId: contact.id,
        dealId: null,
        type: insight.type,
        title: insight.title,
        description: insight.description,
        priority: insight.priority,
        metadata: insight.metadata,
        organizationId
      });

      res.json(aiInsight);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate AI insight", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/ai-insights/:id/read", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // First, get the insight to verify permissions
      const insight = await storage.getAiInsight(req.params.id, organizationId);
      if (!insight) {
        return res.status(404).json({ message: "AI insight not found" });
      }
      
      // Non-admin users can only mark insights as read for their assigned contacts/deals
      if (!isAdmin) {
        let hasAccess = false;
        if (insight.contactId) {
          const contact = await storage.getContact(insight.contactId, organizationId);
          hasAccess = contact?.assignedUserId === userId;
        }
        if (!hasAccess && insight.dealId) {
          const deal = await storage.getDeal(insight.dealId, organizationId);
          hasAccess = deal?.assignedUserId === userId;
        }
        if (!hasAccess) {
          return res.status(403).json({ message: "Access denied" });
        }
      }
      
      await storage.markInsightAsRead(req.params.id, organizationId);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark insight as read" });
    }
  });

  // Email Templates endpoints
  app.get("/api/email-templates", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const templates = await storage.getEmailTemplates(organizationId, isAdmin ? undefined : userId);
      res.json(templates);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch email templates" });
    }
  });

  // --- Save Agent-Drafted Email Template ---
  app.post("/api/email-templates", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const { contactId, subject, content, type } = req.body;

      if (!subject || !content) {
        return res.status(400).json({ message: "subject and content are required" });
      }

      // If a contactId is provided, verify the contact exists and the user has access
      if (contactId) {
        const contact = await storage.getContact(contactId, organizationId);
        if (!contact) {
          return res.status(404).json({ message: "Contact not found" });
        }
        if (!isAdmin && contact.assignedUserId !== userId) {
          return res.status(403).json({ message: "Access denied" });
        }
      }

      const emailTemplate = await storage.createEmailTemplate({
        contactId: contactId || '',
        subject,
        content,
        type: type || 'follow_up',
        generatedBy: 'agent',
        organizationId,
      } as any);

      res.status(201).json(emailTemplate);
    } catch (error) {
      res.status(400).json({
        message: "Failed to save email template",
        error: error instanceof Error ? error.message : String(error)
      });
    }
  });

  app.post("/api/email-templates/generate/:contactId", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const { purpose, context } = req.body;
      const contact = await storage.getContact(req.params.contactId, organizationId);
      
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only generate templates for contacts assigned to them
      if (!isAdmin && contact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const template = await openaiService.generateEmailTemplate(contact, purpose, context);
      const emailTemplate = await storage.createEmailTemplate({
        contactId: contact.id,
        subject: template.subject,
        content: template.content,
        type: template.type,
        organizationId
      });

      res.json(emailTemplate);
    } catch (error) {
      res.status(500).json({ message: "Failed to generate email template", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Lead Scoring endpoints
  app.post("/api/lead-scoring/:contactId", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const contact = await storage.getContact(req.params.contactId, organizationId);
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only score contacts assigned to them
      if (!isAdmin && contact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }

      const deals = await storage.getDealsByContact(contact.id, organizationId);
      const activities = await storage.getActivitiesByContact(contact.id, organizationId);
      
      const leadScore = await openaiService.scoreContact(contact, { deals, activities });
      
      // Update contact score
      await storage.updateContact(contact.id, { 
        score: leadScore.score,
        engagementScore: leadScore.score 
      }, organizationId);

      res.json(leadScore);
    } catch (error) {
      res.status(500).json({ message: "Failed to score contact", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Metrics endpoints
  app.get("/api/metrics", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      
      // Calculate real-time metrics
      const contacts = await storage.getContacts(organizationId, isAdmin ? undefined : userId);
      const deals = await storage.getDeals(organizationId, isAdmin ? undefined : userId);
      
      const closedDeals = deals.filter(d => d.stage === "closed_won");
      const totalRevenue = closedDeals.reduce((sum, deal) => sum + parseFloat(deal.value || '0'), 0);
      const totalContacts = contacts.length;
      const conversionRate = totalContacts > 0 ? (closedDeals.length / totalContacts) : 0;
      
      // Calculate average deal size
      const totalDealValue = deals.reduce((sum, deal) => sum + parseFloat(deal.value || '0'), 0);
      const averageDealSize = deals.length > 0 ? totalDealValue / deals.length : 0;
      
      // Calculate average days to close
      const daysToClose = closedDeals
        .filter(d => d.createdAt && d.expectedCloseDate)
        .map(d => {
          const created = new Date(d.createdAt!);
          const closed = new Date(d.expectedCloseDate!);
          return Math.ceil((closed.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
        });
      const averageDaysToClose = daysToClose.length > 0 
        ? Math.round(daysToClose.reduce((sum, days) => sum + days, 0) / daysToClose.length)
        : 0;
      
      // Get stored metrics
      const storedMetrics = await storage.getCurrentMetrics(organizationId);
      
      res.json({
        ...storedMetrics,
        totalRevenue,
        activeDeals: deals.filter(d => d.stage !== 'closed_won' && d.stage !== 'closed_lost').length,
        conversionRate,
        totalContacts,
        revenueGrowth: 0.15, // TODO: Calculate from historical data
        dealsGrowth: 0.08,
        conversionGrowth: 0.05,
        contactsGrowth: 0.12,
        averageDealSize,
        averageDaysToClose,
      });
    } catch (error) {
      console.error("Error fetching metrics:", error);
      res.status(500).json({ message: "Failed to fetch metrics" });
    }
  });

  app.post("/api/metrics/refresh", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      // Calculate real-time metrics (admins see all, non-admins see only their data)
      const contacts = await storage.getContacts(organizationId, isAdmin ? undefined : userId);
      const deals = await storage.getDeals(organizationId, isAdmin ? undefined : userId);
      
      const activeLeads = contacts.filter(c => c.status === "prospect").length;
      const closedDeals = deals.filter(d => d.stage === "closed_won");
      const totalRevenue = closedDeals.reduce((sum, deal) => sum + parseFloat(deal.value), 0);
      
      // Calculate conversion rate
      const totalContacts = contacts.length;
      const conversionRate = totalContacts > 0 ? (closedDeals.length / totalContacts) : 0;
      
      // Calculate average deal size (from all deals)
      const totalDealValue = deals.reduce((sum, deal) => sum + parseFloat(deal.value || '0'), 0);
      const averageDealSize = deals.length > 0 ? totalDealValue / deals.length : 0;
      
      // Calculate average days to close (from closed deals that have both created and expected close dates)
      const daysToClose = closedDeals
        .filter(d => d.createdAt && d.expectedCloseDate)
        .map(d => {
          const created = new Date(d.createdAt!);
          const closed = new Date(d.expectedCloseDate!);
          return Math.ceil((closed.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));
        });
      const averageDaysToClose = daysToClose.length > 0 
        ? Math.round(daysToClose.reduce((sum, days) => sum + days, 0) / daysToClose.length)
        : 0;
      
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
      }, organizationId);

      // Return enhanced metrics with calculated values
      res.json({
        ...metrics,
        totalRevenue,
        activeDeals: deals.filter(d => d.stage !== 'closed_won' && d.stage !== 'closed_lost').length,
        conversionRate,
        totalContacts,
        revenueGrowth: 0.15, // TODO: Calculate actual growth from historical data
        dealsGrowth: 0.08,
        conversionGrowth: 0.05,
        contactsGrowth: 0.12,
        averageDealSize,
        averageDaysToClose,
      });
    } catch (error) {
      res.status(500).json({ message: "Failed to refresh metrics", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI-powered bulk actions
  app.post("/api/ai/analyze-pipeline", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const deals = await storage.getDeals(organizationId);
      const notifications = [];
      
      for (const deal of deals) {
        const health = await storage.getDealHealth(deal.id, organizationId);
        if (health && health.riskScore && health.riskScore > 60) {
          // Create high-priority notification for at-risk deals
          const notification = await storage.createNotification({
            userId: 'system', // This would be dynamic based on deal owner
            type: 'deal_alert',
            title: `Deal at Risk: ${deal.title}`,
            message: `${deal.title} (${deal.value}) has been identified as at-risk with ${health.stagnationDays} days of stagnation`,
            priority: 'high',
            actionRequired: true,
            metadata: { dealId: deal.id, riskScore: health.riskScore },
            organizationId
          });
          notifications.push(notification);
        }
      }
      
      res.json({ analyzed: deals.length, notifications: notifications.length, alerts: notifications });
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze pipeline", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/ai/generate-daily-actions", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const { userId } = req.body;
      const contacts = await storage.getContacts(organizationId);
      const deals = await storage.getDeals(organizationId);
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
          metadata: { contactId: contact.id, daysSinceContact: 7 },
          organizationId
        });
        actions.push(notification);
      }
      
      res.json({ generated: actions.length, actions });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate daily actions", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Data hygiene analysis endpoint
  app.post("/api/data-hygiene/analyze", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const contacts = await storage.getContacts(organizationId);
      const deals = await storage.getDeals(organizationId);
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
            autoFixable: false,
            organizationId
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
            autoFixable: false,
            organizationId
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
            autoFixable: false,
            organizationId
          });
          issues.push(issue);
        }
      }
      
      // Check for stale deals
      for (const deal of deals) {
        const lastUpdate = deal.updatedAt ? new Date(deal.updatedAt) : new Date(deal.createdAt || Date.now());
        const daysSinceUpdate = (Date.now() - lastUpdate.getTime()) / (1000 * 60 * 60 * 24);
        
        if (daysSinceUpdate > 30 && deal.stage !== 'closed_won' && deal.stage !== 'closed_lost') {
          const issue = await storage.createHygieneIssue({
            recordType: 'deal',
            recordId: deal.id,
            issueType: 'stale_data',
            severity: 'medium',
            description: `Deal ${deal.title} hasn't been updated in ${Math.round(daysSinceUpdate)} days`,
            autoFixable: false,
            organizationId
          });
          issues.push(issue);
        }
      }
      
      res.json({ analyzed: { contacts: contacts.length, deals: deals.length }, issues: issues.length, newIssues: issues });
    } catch (error) {
      res.status(500).json({ message: "Failed to analyze data hygiene", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Knowledge Base Management for AI Training
  app.post("/api/knowledge-base/seed-training-data", isAuthenticated, async (req, res) => {
    try {
      const trainingData = [
        // Product Information
        {
          title: "Enterprise CRM Platform",
          content: "Our flagship CRM platform designed for mid-market to enterprise companies. Key features include advanced pipeline management, AI-powered insights, custom workflows, and robust integrations. Pricing starts at $50/user/month with annual contracts. ROI typically achieved within 6 months.",
          category: "product_info",
          tags: ["CRM", "enterprise", "pipeline", "AI", "workflows"]
        },
        {
          title: "Sales Analytics Suite",
          content: "Advanced reporting and analytics module that provides real-time insights into sales performance, forecasting, and team productivity. Includes customizable dashboards, automated reports, and predictive analytics. Add-on pricing: $20/user/month.",
          category: "product_info",
          tags: ["analytics", "reporting", "forecasting", "dashboards"]
        },
        // Customer Personas
        {
          title: "VP of Sales - Growth Stage Company",
          content: "Typically manages 10-50 sales reps, focused on scaling processes and improving predictability. Pain points: lack of visibility into pipeline, inconsistent processes, difficulty forecasting. Values: data-driven insights, process automation, team productivity tools. Decision timeline: 3-6 months.",
          category: "customer_personas",
          tags: ["VP", "sales", "growth", "scaling", "management"]
        },
        {
          title: "Sales Operations Manager",
          content: "Responsible for optimizing sales processes, managing tech stack, and providing insights to leadership. Pain points: data silos, manual reporting, integration challenges. Values: efficiency, automation, clean data. Decision timeline: 2-4 months. Technical evaluation focus.",
          category: "customer_personas",
          tags: ["operations", "technical", "efficiency", "automation"]
        },
        // Sales Process
        {
          title: "Discovery Call Framework - BANT+",
          content: "Our proven discovery methodology: Budget (realistic range), Authority (decision makers), Need (pain points and impact), Timeline (urgency and constraints), plus Champion (internal advocate) and Process (buying process). Always qualify these elements before moving to demo stage.",
          category: "sales_processes",
          tags: ["discovery", "BANT", "qualification", "methodology"]
        },
        {
          title: "Demo Best Practices",
          content: "Structure: Problem confirmation (5 min) → Solution overview (10 min) → Specific use case walkthrough (15 min) → Next steps (5 min). Always customize to their specific pain points. Record demo for follow-up. Ensure technical stakeholders are included for enterprise deals.",
          category: "sales_processes",
          tags: ["demo", "presentation", "structure", "best-practices"]
        },
        // Objection Handling
        {
          title: "Price Objection - Too Expensive",
          content: "Response framework: 1) Acknowledge concern 2) Reframe around ROI: 'Let's look at the cost of not solving this problem' 3) Break down value: show 6-month payback calculation 4) Offer phased implementation or pilot program 5) Reference similar customer success stories.",
          category: "objections",
          tags: ["price", "ROI", "value", "objection-handling"]
        },
        {
          title: "Competitive Objection - Already Using Salesforce",
          content: "Position our differentiation: 1) AI-powered insights vs manual reporting 2) Modern user experience vs legacy interface 3) Faster implementation (30 days vs 6 months) 4) Specialized for mid-market vs enterprise-focused 5) Offer side-by-side comparison or pilot.",
          category: "objections",
          tags: ["competitive", "salesforce", "differentiation", "positioning"]
        },
        // Coaching Scenarios
        {
          title: "Stalled Deal Recovery",
          content: "When deals stagnate: 1) Re-engage with discovery questions about changing priorities 2) Propose timeline reset meeting 3) Involve executive sponsor 4) Create urgency with limited-time incentive 5) If no response after 3 attempts, mark as closed-lost and nurture for future.",
          category: "coaching_scenarios",
          tags: ["stalled", "recovery", "re-engagement", "urgency"]
        },
        {
          title: "Multi-Threading Strategy",
          content: "For enterprise deals, identify and engage: 1) Economic buyer (budget authority) 2) Technical evaluator (implementation) 3) End user champion (daily usage) 4) Procurement contact (contracting). Map influence and communication preferences for each. Never rely on single contact.",
          category: "coaching_scenarios",
          tags: ["enterprise", "multi-threading", "stakeholders", "strategy"]
        }
      ];
      
      const organizationId = await getOrganizationId(req);
      const createdEntries = [];
      for (const entry of trainingData) {
        const created = await storage.createKnowledgeEntry({ ...entry, organizationId });
        createdEntries.push(created);
      }
      
      res.json({ message: "Training data seeded successfully", entries: createdEntries.length, data: createdEntries });
    } catch (error) {
      res.status(500).json({ message: "Failed to seed training data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI Coaching endpoint that uses knowledge base
  app.post("/api/ai-coaching/:contactId", isAuthenticated, async (req, res) => {
    try {
      const { organizationId, userId, isAdmin } = await getUserContext(req);
      const { context, scenario } = req.body;
      const contact = await storage.getContact(req.params.contactId, organizationId);
      
      if (!contact) {
        return res.status(404).json({ message: "Contact not found" });
      }
      
      // Non-admin users can only get coaching for contacts assigned to them
      if (!isAdmin && contact.assignedUserId !== userId) {
        return res.status(403).json({ message: "Access denied" });
      }
      
      // Get relevant knowledge based on scenario
      const relevantKnowledge = await storage.searchKnowledge(scenario || 'sales process', organizationId, undefined);
      
      // Generate coaching insight using knowledge context
      const coachingInsight = await openaiService.generateCoachingInsight(contact, context || 'General coaching request', relevantKnowledge);
      
      // Save as AI insight for tracking
      const aiInsight = await storage.createAiInsight({
        contactId: contact.id,
        type: 'coaching',
        title: coachingInsight.title,
        description: coachingInsight.description,
        priority: coachingInsight.priority,
        metadata: coachingInsight.metadata,
        organizationId
      });
      
      res.json({ coaching: coachingInsight, insight: aiInsight });
    } catch (error) {
      res.status(500).json({ message: "Failed to generate coaching", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Knowledge base management endpoints
  app.post("/api/knowledge-base/prompts", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const { title, content, category, tags, scenario } = req.body;
      
      console.log('[KNOWLEDGE] Creating entry:', { title, content: content?.substring(0, 100), category, tags, organizationId });
      
      const entry = await storage.createKnowledgeEntry({
        title,
        content,
        category: category || 'coaching_scenarios',
        tags: tags || [scenario || 'general'],
        organizationId
      });
      
      console.log('[KNOWLEDGE] Entry created successfully:', entry.id);
      res.status(201).json({ message: "New coaching prompt added", entry });
    } catch (error) {
      console.error('[KNOWLEDGE] Failed to create entry:', error);
      res.status(500).json({ message: "Failed to add prompt", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Upload and analyze document to extract knowledge
  const knowledgeUpload = multer({ 
    dest: 'uploads/temp',
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
      // Accept text-based files and Excel files
      const allowedMimeTypes = [
        'text/plain', 
        'text/markdown', 
        'application/json', 
        'application/pdf',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      ];
      const allowedExtensions = ['.txt', '.md', '.json', '.pdf', '.xls', '.xlsx'];
      const ext = path.extname(file.originalname).toLowerCase();
      
      if (allowedMimeTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
        cb(null, true);
      } else {
        cb(new Error('Only text, markdown, JSON, PDF, and Excel files are allowed'));
      }
    }
  });

  app.post("/api/knowledge-base/analyze-document", isAuthenticated, knowledgeUpload.single('document'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const fs = await import('fs/promises');
      let fileContent: string;
      
      // Check if file is Excel
      const ext = path.extname(req.file.originalname).toLowerCase();
      if (ext === '.xlsx' || ext === '.xls') {
        // Parse Excel file and extract text from all sheets
        const XLSX = await import('xlsx');
        const buffer = await fs.readFile(req.file.path);
        const workbook = XLSX.read(buffer, { type: 'buffer' });
        
        // Extract text from all sheets
        let excelText = '';
        workbook.SheetNames.forEach(sheetName => {
          const worksheet = workbook.Sheets[sheetName];
          const csvContent = XLSX.utils.sheet_to_csv(worksheet);
          excelText += `\n\n=== Sheet: ${sheetName} ===\n${csvContent}`;
        });
        
        fileContent = excelText;
      } else {
        // Read as text file
        fileContent = await fs.readFile(req.file.path, 'utf-8');
      }
      
      // Analyze document using AI
      const analysis = await openaiService.analyzeKnowledgeDocument(fileContent);
      
      // Clean up temp file
      await fs.unlink(req.file.path);
      
      res.json({
        ...analysis,
        originalFilename: req.file.originalname
      });
    } catch (error) {
      // Clean up temp file on error
      if (req.file) {
        const fs = await import('fs/promises');
        await fs.unlink(req.file.path).catch(() => {});
      }
      res.status(500).json({ message: "Failed to analyze document", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Get knowledge by category for training review
  app.get("/api/knowledge-base/category/:category", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const knowledge = await storage.searchKnowledge('', organizationId, req.params.category);
      res.json(knowledge);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch knowledge", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Delete knowledge entry
  app.delete("/api/knowledge-base/:id", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      await storage.deleteKnowledgeEntry(req.params.id, organizationId);
      res.json({ message: "Knowledge entry deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete knowledge entry", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AUTOMATION & AI AGENT FEATURES API ROUTES
  
  // Automation Rules
  app.get("/api/automation/rules", isAuthenticated, async (req, res) => {
    try {
      // Note: Automation rules may be global or organization-specific depending on requirements
      // For now, fetching all rules but this may need organizationId filtering in the future
      const rules = await storage.getAutomationRules();
      res.json(rules);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch automation rules", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/automation/rules", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const validatedData = insertAutomationRuleSchema.parse(req.body);
      const rule = await storage.createAutomationRule({ ...validatedData, organizationId });
      
      // Schedule the rule if it's active
      if (rule.isActive) {
        await schedulerService.scheduleRule(rule);
      }
      
      res.status(201).json(rule);
    } catch (error) {
      res.status(400).json({ message: "Invalid automation rule data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/automation/rules/:id", isAuthenticated, async (req, res) => {
    try {
      const rule = await storage.updateAutomationRule(req.params.id, req.body);
      
      // If the rule was activated/deactivated or schedule changed, update scheduler
      if (req.body.isActive !== undefined || req.body.schedule) {
        if (rule.isActive) {
          await schedulerService.scheduleRule(rule);
        } else {
          schedulerService.unscheduleRule(rule.id);
        }
      }
      
      res.json(rule);
    } catch (error) {
      res.status(500).json({ message: "Failed to update automation rule", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/automation/rules/:id", isAuthenticated, async (req, res) => {
    try {
      // Unschedule the rule first
      schedulerService.unscheduleRule(req.params.id);
      
      await storage.deleteAutomationRule(req.params.id);
      res.json({ message: "Automation rule deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete automation rule", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Test automation endpoint
  app.post("/api/automation/test/:ruleId", isAuthenticated, async (req, res) => {
    try {
      const result = await automationService.executeRule(req.params.ruleId, true); // test mode
      res.json(result);
    } catch (error) {
      res.status(500).json({ message: "Failed to execute test automation", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Automation Logs
  app.get("/api/automation/logs", isAuthenticated, async (req, res) => {
    try {
      // Note: Automation logs may be global or organization-specific depending on requirements
      const logs = await storage.getAutomationLogs();
      res.json(logs);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch automation logs", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Pipeline Uploads
  const upload = multer({ 
    dest: 'uploads/',
    fileFilter: (req, file, cb) => {
      const allowedTypes = ['.xlsx', '.xls', '.csv'];
      const ext = path.extname(file.originalname).toLowerCase();
      if (allowedTypes.includes(ext)) {
        cb(null, true);
      } else {
        cb(new Error('Only Excel and CSV files are allowed'));
      }
    },
    limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
  });

  app.post("/api/automation/upload-pipeline", isAuthenticated, upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      const organizationId = await getOrganizationId(req);
      
      // Create upload record first
      const uploadRecord = await storage.createPipelineUpload({
        organizationId,
        filename: req.file.filename,
        originalName: req.file.originalname,
        rowCount: 0,
        status: "processing",
        uploadedBy: "system"
      });

      // Actually process the Excel file
      try {
        const parsedData = excelService.parseExcelFile(req.file.path);
        const importResults = await excelService.importPipelineData(parsedData, organizationId);
        
        // Update upload record with success
        await storage.updatePipelineUpload(uploadRecord.id, {
          status: "completed",
          rowCount: parsedData.statistics.totalRows,
          processedAt: new Date()
        });
        
        res.status(201).json({ 
          message: "File uploaded and imported successfully", 
          upload: uploadRecord,
          import: importResults 
        });
      } catch (error) {
        // Update upload record with error
        await storage.updatePipelineUpload(uploadRecord.id, {
          status: "error",
          errorMessage: error instanceof Error ? error.message : String(error),
          processedAt: new Date()
        });
        
        throw error;
      }
    } catch (error) {
      res.status(500).json({ message: "Failed to upload file", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.get("/api/automation/uploads", isAuthenticated, async (req, res) => {
    try {
      const { organizationId } = await getUserContext(req);
      const uploads = await storage.getPipelineUploads(organizationId);
      res.json(uploads);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pipeline uploads", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/automation/uploads/:id", isAuthenticated, async (req, res) => {
    try {
      const { organizationId } = await getUserContext(req);
      await storage.deletePipelineUpload(req.params.id, organizationId);
      res.status(204).send();
    } catch (error) {
      res.status(500).json({ message: "Failed to delete pipeline upload", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Scheduler management endpoints
  app.get("/api/automation/scheduler/status", isAuthenticated, async (req, res) => {
    try {
      const status = schedulerService.getStatus();
      res.json(status);
    } catch (error) {
      res.status(500).json({ message: "Failed to get scheduler status", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/automation/scheduler/reload", isAuthenticated, async (req, res) => {
    try {
      await schedulerService.reloadRules();
      res.json({ message: "Scheduler reloaded successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to reload scheduler", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.post("/api/automation/scheduler/trigger/:ruleId", isAuthenticated, async (req, res) => {
    try {
      await schedulerService.triggerRule(req.params.ruleId);
      res.json({ message: "Rule triggered successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to trigger rule", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AGENTIC CRM FEATURES API ROUTES

  // Users endpoints
  app.get("/api/users", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const users = await storage.getUsers(organizationId);
      res.json(users);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.get("/api/users/:id", isAuthenticated, async (req, res) => {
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

  app.post("/api/users", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const validatedData = upsertUserSchema.parse(req.body);
      const user = await storage.createUser({ ...validatedData, organizationId });
      res.status(201).json(user);
    } catch (error) {
      res.status(400).json({ message: "Invalid user data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.patch("/api/users/:id", isAuthenticated, async (req, res) => {
    try {
      const user = await storage.updateUser(req.params.id, req.body);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      res.status(500).json({ message: "Failed to update user", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.delete("/api/users/:id", isAuthenticated, async (req, res) => {
    try {
      const organizationId = await getOrganizationId(req);
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      if (user.organizationId !== organizationId) {
        return res.status(403).json({ message: "Access denied" });
      }
      await storage.deleteUser(req.params.id);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      res.status(500).json({ message: "Failed to delete user", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Agent Notifications endpoints
  app.get("/api/notifications", isAuthenticated, async (req, res) => {
    try {
      const userId = req.query.userId as string;
      const notifications = await storage.getNotifications(userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch notifications" });
    }
  });

  app.get("/api/notifications/unread/:userId", isAuthenticated, async (req, res) => {
    try {
      const notifications = await storage.getUnreadNotifications(req.params.userId);
      res.json(notifications);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unread notifications" });
    }
  });

  app.post("/api/notifications", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertAgentNotificationSchema.parse(req.body);
      const notification = await storage.createNotification(validatedData);
      res.status(201).json(notification);
    } catch (error) {
      res.status(400).json({ message: "Invalid notification data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/notifications/:id/read", isAuthenticated, async (req, res) => {
    try {
      await storage.markNotificationRead(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to mark notification as read" });
    }
  });

  // Pipeline Health endpoints
  app.get("/api/pipeline-health", isAuthenticated, async (req, res) => {
    try {
      const pipelineHealth = await storage.getPipelineHealth();
      res.json(pipelineHealth);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch pipeline health" });
    }
  });

  app.get("/api/pipeline-health/at-risk", isAuthenticated, async (req, res) => {
    try {
      const atRiskDeals = await storage.getAtRiskDeals();
      res.json(atRiskDeals);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch at-risk deals" });
    }
  });

  app.get("/api/pipeline-health/:dealId", isAuthenticated, async (req, res) => {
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

  app.put("/api/pipeline-health/:dealId", isAuthenticated, async (req, res) => {
    try {
      const updates = req.body;
      const health = await storage.updateDealHealth(req.params.dealId, updates);
      res.json(health);
    } catch (error) {
      res.status(500).json({ message: "Failed to update deal health" });
    }
  });

  // Data Hygiene endpoints
  app.get("/api/data-hygiene", isAuthenticated, async (req, res) => {
    try {
      const issues = await storage.getDataHygieneIssues();
      res.json(issues);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch hygiene issues" });
    }
  });

  app.get("/api/data-hygiene/unresolved", isAuthenticated, async (req, res) => {
    try {
      const issues = await storage.getUnresolvedIssues();
      res.json(issues);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch unresolved issues" });
    }
  });

  app.post("/api/data-hygiene", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertDataHygieneSchema.parse(req.body);
      const issue = await storage.createHygieneIssue(validatedData);
      res.status(201).json(issue);
    } catch (error) {
      res.status(400).json({ message: "Invalid hygiene issue data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/data-hygiene/:id/resolve", isAuthenticated, async (req, res) => {
    try {
      const { resolvedBy } = req.body;
      await storage.resolveHygieneIssue(req.params.id, resolvedBy);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to resolve hygiene issue" });
    }
  });

  // Post-Call Actions endpoints
  app.get("/api/post-call-actions", isAuthenticated, async (req, res) => {
    try {
      const actions = await storage.getPostCallActions();
      res.json(actions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch post-call actions" });
    }
  });

  app.get("/api/post-call-actions/contact/:contactId", isAuthenticated, async (req, res) => {
    try {
      const actions = await storage.getActionsByContact(req.params.contactId);
      res.json(actions);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch actions by contact" });
    }
  });

  app.post("/api/post-call-actions", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertPostCallActionSchema.parse(req.body);
      const action = await storage.createPostCallAction(validatedData);
      res.status(201).json(action);
    } catch (error) {
      res.status(400).json({ message: "Invalid post-call action data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  app.put("/api/post-call-actions/:id/complete", isAuthenticated, async (req, res) => {
    try {
      await storage.completeAction(req.params.id);
      res.json({ success: true });
    } catch (error) {
      res.status(500).json({ message: "Failed to complete action" });
    }
  });

  // User Management / Team endpoints
  app.get("/api/users", isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.user as any)?.organizationId;
      const users = await storage.getUsers(organizationId);
      res.json(users);
    } catch (error) {
      console.error('[ERROR] Failed to fetch users:', error);
      res.status(500).json({ message: "Failed to fetch users" });
    }
  });

  app.post("/api/users", isAuthenticated, async (req, res) => {
    try {
      const organizationId = (req.user as any)?.organizationId;
      const userData = {
        ...req.body,
        organizationId: organizationId || 'default-org',
        isActive: true,
      };
      const user = await storage.createUser(userData);
      res.status(201).json(user);
    } catch (error) {
      console.error('[ERROR] Failed to create user:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Handle duplicate email error specifically
      if (errorMessage.includes('duplicate') || errorMessage.includes('unique constraint')) {
        return res.status(400).json({ message: "A user with this email already exists" });
      }
      
      res.status(400).json({ message: "Failed to create user", error: errorMessage });
    }
  });

  app.patch("/api/users/:id", isAuthenticated, async (req, res) => {
    try {
      const user = await storage.updateUser(req.params.id, req.body);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      res.json(user);
    } catch (error) {
      console.error('[ERROR] Failed to update user:', error);
      res.status(500).json({ message: "Failed to update user" });
    }
  });

  app.delete("/api/users/:id", isAuthenticated, async (req, res) => {
    try {
      await storage.deleteUser(req.params.id);
      res.json({ message: "User deleted successfully" });
    } catch (error) {
      console.error('[ERROR] Failed to delete user:', error);
      res.status(500).json({ message: "Failed to delete user" });
    }
  });

  // Knowledge Base endpoints
  app.get("/api/knowledge-base", isAuthenticated, async (req, res) => {
    try {
      const entries = await storage.getKnowledgeBase();
      res.json(entries);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch knowledge base" });
    }
  });

  app.get("/api/knowledge-base/search", isAuthenticated, async (req, res) => {
    try {
      const query = req.query.q as string;
      const category = req.query.category as string;
      const results = await storage.searchKnowledge(query, category);
      res.json(results);
    } catch (error) {
      res.status(500).json({ message: "Failed to search knowledge base" });
    }
  });

  app.post("/api/knowledge-base", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertKnowledgeBaseSchema.parse(req.body);
      const entry = await storage.createKnowledgeEntry(validatedData);
      res.status(201).json(entry);
    } catch (error) {
      res.status(400).json({ message: "Invalid knowledge base data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // Daily Briefings endpoints
  app.get("/api/daily-briefings/:userId", isAuthenticated, async (req, res) => {
    try {
      const limit = parseInt(req.query.limit as string) || 7;
      const briefings = await storage.getLatestBriefings(req.params.userId, limit);
      res.json(briefings);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch briefings" });
    }
  });

  app.get("/api/daily-briefings/:userId/today", isAuthenticated, async (req, res) => {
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

  app.post("/api/daily-briefings", isAuthenticated, async (req, res) => {
    try {
      const validatedData = insertDailyBriefingSchema.parse(req.body);
      const briefing = await storage.createDailyBriefing(validatedData);
      res.status(201).json(briefing);
    } catch (error) {
      res.status(400).json({ message: "Invalid briefing data", error: error instanceof Error ? error.message : String(error) });
    }
  });

  // AI-powered briefing generation
  app.post("/api/daily-briefings/generate/:userId", isAuthenticated, async (req, res) => {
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

  // Excel Pipeline Import endpoints
  app.post("/api/excel/parse-pipeline", isAuthenticated, upload.single('excelFile'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      // Parse the Excel file
      const parsedData = excelService.parseExcelFile(req.file.path);
      
      res.json({
        success: true,
        data: parsedData,
        summary: {
          totalRows: parsedData.statistics.totalRows,
          contacts: parsedData.statistics.validContacts,
          deals: parsedData.statistics.validDeals,
          teamMembers: Array.from(parsedData.teamMembers),
          stages: Array.from(parsedData.statistics.stages),
          sources: Array.from(parsedData.statistics.sources)
        }
      });
    } catch (error) {
      res.status(500).json({ 
        message: "Failed to parse Excel file", 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  app.post("/api/excel/import-pipeline", isAuthenticated, upload.single('excelFile'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file uploaded" });
      }

      console.log(`[EXCEL IMPORT] Processing file: ${req.file.originalname}, size: ${req.file.size} bytes`);

      // Validate file size
      if (req.file.size < 100) {
        return res.status(400).json({ 
          message: "Invalid Excel file", 
          error: "File appears to be empty or corrupted. Please upload a valid Excel file (.xlsx or .xls)." 
        });
      }

      const { salesHeadEmail, createAutomationRules } = req.body;

      // Parse the Excel file
      let parsedData;
      try {
        parsedData = excelService.parseExcelFile(req.file.path);
        console.log(`[EXCEL IMPORT] Parsed successfully: ${parsedData.statistics.validContacts} contacts, ${parsedData.statistics.validDeals} deals`);
      } catch (parseError) {
        console.error('[EXCEL IMPORT] Parse error:', parseError);
        return res.status(400).json({
          message: "Failed to parse Excel file",
          error: parseError instanceof Error ? parseError.message : "Invalid Excel file format. Please ensure the file has 'Contacts' and/or 'Leads_Deals' sheets."
        });
      }
      
      // Get organization ID from authenticated user
      const organizationId = await getOrganizationId(req);
      
      // Import the data into the system
      const importResults = await excelService.importPipelineData(parsedData, organizationId);
      console.log(`[EXCEL IMPORT] Import completed: ${importResults.importedContacts} contacts, ${importResults.importedDeals} deals`);
      
      // Create default automation rules if requested
      let automationRules = [];
      if (createAutomationRules === 'true') {
        const defaultRules = excelService.generateDefaultAutomationRules(parsedData, salesHeadEmail);
        
        for (const rule of defaultRules) {
          try {
            const createdRule = await storage.createAutomationRule(rule);
            automationRules.push(createdRule);
          } catch (error) {
            console.error(`Failed to create automation rule ${rule.name}:`, error);
          }
        }
        
        // Initialize new rules in scheduler
        await schedulerService.reloadRules();
      }
      
      res.json({
        success: true,
        import: importResults,
        automation: {
          rulesCreated: automationRules.length,
          rules: automationRules
        },
        data: parsedData.statistics
      });
    } catch (error) {
      console.error('[EXCEL IMPORT] Error:', error);
      res.status(500).json({ 
        message: "Failed to import pipeline data", 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  app.post("/api/excel/import-specific-file", isAuthenticated, async (req, res) => {
    try {
      const { fileName, salesHeadEmail, createAutomationRules } = req.body;
      
      if (!fileName) {
        return res.status(400).json({ message: "File name is required" });
      }

      const filePath = `attached_assets/${fileName}`;
      
      // Parse the Excel file
      const parsedData = excelService.parseExcelFile(filePath);
      
      // Get organization ID from authenticated user
      const organizationId = await getOrganizationId(req);
      
      // Import the data into the system
      const importResults = await excelService.importPipelineData(parsedData, organizationId);
      
      // Create default automation rules if requested
      let automationRules = [];
      if (createAutomationRules) {
        const defaultRules = excelService.generateDefaultAutomationRules(parsedData, salesHeadEmail);
        
        for (const rule of defaultRules) {
          try {
            const createdRule = await storage.createAutomationRule(rule);
            automationRules.push(createdRule);
            
            // Add to scheduler
            await schedulerService.scheduleRule(createdRule);
          } catch (error) {
            console.error(`Failed to create automation rule ${rule.name}:`, error);
          }
        }
      }
      
      res.json({
        success: true,
        import: importResults,
        automation: {
          rulesCreated: automationRules.length,
          rules: automationRules
        },
        data: {
          totalRows: parsedData.statistics.totalRows,
          contacts: parsedData.statistics.validContacts,
          deals: parsedData.statistics.validDeals,
          teamMembers: Array.from(parsedData.teamMembers),
          stages: Array.from(parsedData.statistics.stages),
          sources: Array.from(parsedData.statistics.sources)
        }
      });
    } catch (error) {
      res.status(500).json({ 
        message: "Failed to import pipeline data", 
        error: error instanceof Error ? error.message : String(error) 
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}

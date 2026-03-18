import { openai } from "./openai";
import { storage } from "../storage";
import { documentProcessingService } from "./documentProcessing";
import type { Deal, Contact, DealDocument } from "@shared/schema";

interface CoachingSuggestion {
  title: string;
  content: string;
  category: 'strategy' | 'next_steps' | 'risks' | 'opportunities' | 'communication';
  priority: 'high' | 'medium' | 'low';
  actionItems?: string[];
}

export interface ProposedAction {
  actionType: 'update_stage' | 'create_task' | 'draft_email';
  description: string;
  payload: any;
}

export interface AgentResponse {
  message: string;
  proposedActions: ProposedAction[];
}

class DealAiCoachService {

  async generateDealCoaching(
    dealId: string,
    organizationId: string
  ): Promise<CoachingSuggestion[]> {
    try {
      console.log(`[DEAL AI COACH] Generating coaching for deal: ${dealId}`);

      const deal = await storage.getDeal(dealId, organizationId);
      if (!deal) {
        throw new Error("Deal not found");
      }

      const contact = await storage.getContact(deal.contactId, organizationId);
      const documents = await storage.getDealDocuments(dealId, organizationId);

      let documentContext = "";
      if (documents.length > 0) {
        const processedDocs = documents.filter(doc => doc.status === 'processed');

        if (processedDocs.length > 0) {
          const queryContext = `${deal.title} ${deal.stage} ${contact?.company || ''} ${deal.notes || ''}`;
          const relevantChunks = await documentProcessingService.findRelevantChunks(
            dealId,
            queryContext,
            organizationId,
            8
          );

          if (relevantChunks.length > 0) {
            documentContext = `\n\nRelevant Document Insights:\n${relevantChunks.map((chunk, i) =>
              `${i + 1}. ${chunk.content.substring(0, 500)}...`
            ).join('\n\n')}`;
          }
        }
      }

      const prompt = `You are an expert sales coach analyzing a deal to provide strategic coaching and actionable insights.

Deal Information:
- Title: ${deal.title}
- Value: $${deal.value}
- Stage: ${deal.stage}
- Probability: ${deal.probability || 0}%
- Expected Close: ${deal.expectedCloseDate ? new Date(deal.expectedCloseDate).toLocaleDateString() : 'Not set'}
- Notes: ${deal.notes || 'None'}

Contact Information:
- Name: ${contact?.name || 'Unknown'}
- Company: ${contact?.company || 'Unknown'}
- Email: ${contact?.email || 'Unknown'}
- Engagement Score: ${contact?.engagementScore || 0}
${documentContext}

Based on this information, provide strategic coaching suggestions across these categories:
1. Strategy - Overall deal strategy and positioning
2. Next Steps - Immediate actions to move the deal forward
3. Risks - Potential risks and how to mitigate them
4. Opportunities - Opportunities to expand or accelerate the deal
5. Communication - Communication strategies and messaging advice

Return a JSON array of coaching suggestions with this structure:
{
  "suggestions": [
    {
      "title": "Brief descriptive title",
      "content": "Detailed coaching insight and reasoning",
      "category": "strategy | next_steps | risks | opportunities | communication",
      "priority": "high | medium | low",
      "actionItems": ["specific action 1", "specific action 2"]
    }
  ]
}

Provide 3-5 high-quality, actionable suggestions.`;

      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          {
            role: "system",
            content: "You are an expert sales coach who provides strategic, actionable coaching based on deal data and document analysis. Focus on practical insights that sales reps can immediately act on."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{"suggestions":[]}');
      console.log(`[DEAL AI COACH] Generated ${result.suggestions?.length || 0} suggestions for deal ${dealId}`);

      return result.suggestions || [];
    } catch (error) {
      console.error(`[DEAL AI COACH] Error generating coaching:`, error);
      throw new Error(`Failed to generate coaching: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async saveDealSuggestions(
    dealId: string,
    organizationId: string,
    userId: string
  ): Promise<void> {
    try {
      console.log(`[DEAL AI COACH] Saving AI suggestions for deal: ${dealId}`);

      const suggestions = await this.generateDealCoaching(dealId, organizationId);

      for (const suggestion of suggestions) {
        const actionItemsText = suggestion.actionItems?.length
          ? `\n\nAction Items:\n${suggestion.actionItems.map((item, i) => `${i + 1}. ${item}`).join('\n')}`
          : '';

        await storage.createDealSuggestion({
          dealId,
          organizationId,
          suggestionType: suggestion.category,
          title: suggestion.title,
          body: `${suggestion.content}${actionItemsText}`,
          confidence: suggestion.priority === 'high' ? '0.90' : suggestion.priority === 'medium' ? '0.70' : '0.50',
          createdByModel: 'gpt-4o'
        });
      }

      console.log(`[DEAL AI COACH] Saved ${suggestions.length} suggestions for deal ${dealId}`);
    } catch (error) {
      console.error(`[DEAL AI COACH] Error saving suggestions:`, error);
      throw error;
    }
  }

  /**
   * UPGRADED: Agentic Chat Assistant with Tool-Calling Router.
   * Replaces analyzeSpecificQuestion with a Human-In-The-Loop agent that can
   * propose CRM actions (stage moves, follow-up tasks, email drafts).
   */
  async interactWithAgent(
    dealId: string,
    organizationId: string,
    userId: string,
    userMessage: string
  ): Promise<AgentResponse> {
    try {
      console.log(`[AGENT ROUTER] Processing message for deal ${dealId}: ${userMessage}`);

      const deal = await storage.getDeal(dealId, organizationId);
      if (!deal) throw new Error("Deal not found");

      const contact = deal.contactId ? await storage.getContact(deal.contactId, organizationId) : null;

      // 1. Context Retrieval (RAG)
      const relevantChunks = await documentProcessingService.findRelevantChunks(
        dealId,
        userMessage,
        organizationId,
        5
      );

      const documentContext = relevantChunks.length > 0
        ? `\n\nRelevant Context from CRM Documents:\n${relevantChunks.map((chunk, i) => `${i + 1}. ${chunk.content}`).join('\n')}`
        : "";

      // 2. Define the Tools (Actions the AI can propose)
      const tools = [
        {
          type: "function" as const,
          function: {
            name: "update_deal_stage",
            description: "Move the deal to a new pipeline stage based on conversation context.",
            parameters: {
              type: "object",
              properties: {
                newStage: {
                  type: "string",
                  enum: ["prospecting", "qualification", "proposal", "negotiation", "closed_won", "closed_lost"],
                  description: "The new stage to move the deal to."
                },
                reasoning: { type: "string", description: "Why this stage is appropriate now." }
              },
              required: ["newStage", "reasoning"]
            }
          }
        },
        {
          type: "function" as const,
          function: {
            name: "create_follow_up_task",
            description: "Schedule a follow-up task or meeting for the sales rep.",
            parameters: {
              type: "object",
              properties: {
                activityType: { type: "string", enum: ["email", "call", "meeting"] },
                subject: { type: "string" },
                suggestedDate: { type: "string", description: "ISO date string for when to follow up." }
              },
              required: ["activityType", "subject", "suggestedDate"]
            }
          }
        },
        {
          type: "function" as const,
          function: {
            name: "draft_email_proposal",
            description: "Draft a proposal or outreach email to send to the contact.",
            parameters: {
              type: "object",
              properties: {
                subject: { type: "string" },
                body: { type: "string", description: "The full text body of the email draft." }
              },
              required: ["subject", "body"]
            }
          }
        }
      ];

      const systemPrompt = `You are SIA (Sales Intelligence Agent), an expert proactive sales enabler.
Deal: ${deal.title} (Current Stage: ${deal.stage}) - Value: $${deal.value}
Contact: ${contact?.name ?? 'Unknown'} at ${contact?.company ?? 'Unknown'}
${documentContext}

Your goal is to help the rep advance this deal, handle objections, and plan follow-ups.
If the user's message implies a CRM action (e.g., "they agreed to terms", "remind me to call tomorrow", "draft a proposal"), use the available tools to propose those actions.
Always be concise, context-aware, and actionable.`;

      // 3. Call OpenAI with Tools enabled
      const response = await openai.chat.completions.create({
        model: "gpt-4o",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userMessage }
        ],
        tools,
        tool_choice: "auto",
      });

      const responseMessage = response.choices[0].message;
      const aiText = responseMessage.content || "I have analyzed the request and prepared the following actions for your review.";
      const proposedActions: ProposedAction[] = [];

      // 4. Parse Tool Calls into Human-In-The-Loop actions
      if (responseMessage.tool_calls && responseMessage.tool_calls.length > 0) {
        for (const toolCall of responseMessage.tool_calls) {
          const args = JSON.parse(toolCall.function.arguments);

          if (toolCall.function.name === "update_deal_stage") {
            proposedActions.push({
              actionType: 'update_stage',
              description: `Move deal to "${args.newStage}" — ${args.reasoning}`,
              payload: { dealId, newStage: args.newStage }
            });
          } else if (toolCall.function.name === "create_follow_up_task") {
            proposedActions.push({
              actionType: 'create_task',
              description: `Schedule ${args.activityType}: "${args.subject}" on ${new Date(args.suggestedDate).toLocaleDateString()}`,
              payload: { dealId, contactId: contact?.id, ...args }
            });
          } else if (toolCall.function.name === "draft_email_proposal") {
            proposedActions.push({
              actionType: 'draft_email',
              description: `Draft email: "${args.subject}"`,
              payload: { dealId, contactId: contact?.id, ...args }
            });
          }
        }
      }

      console.log(`[AGENT ROUTER] Generated response with ${proposedActions.length} proposed actions.`);

      return { message: aiText, proposedActions };

    } catch (error) {
      console.error(`[AGENT ROUTER] Error:`, error);
      throw new Error(`Agent failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  // Kept for backwards compatibility — delegates to interactWithAgent internally
  async analyzeSpecificQuestion(
    dealId: string,
    organizationId: string,
    question: string
  ): Promise<string> {
    const result = await this.interactWithAgent(dealId, organizationId, '', question);
    return result.message;
  }
}

export const dealAiCoachService = new DealAiCoachService();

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
        model: "gpt-5",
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
          createdByModel: 'gpt-5'
        });
      }

      console.log(`[DEAL AI COACH] Saved ${suggestions.length} suggestions for deal ${dealId}`);
    } catch (error) {
      console.error(`[DEAL AI COACH] Error saving suggestions:`, error);
      throw error;
    }
  }

  async analyzeSpecificQuestion(
    dealId: string,
    organizationId: string,
    question: string
  ): Promise<string> {
    try {
      console.log(`[DEAL AI COACH] Answering question for deal ${dealId}: ${question}`);

      const deal = await storage.getDeal(dealId, organizationId);
      if (!deal) {
        throw new Error("Deal not found");
      }

      const contact = await storage.getContact(deal.contactId, organizationId);
      
      const relevantChunks = await documentProcessingService.findRelevantChunks(
        dealId,
        question,
        organizationId,
        5
      );

      const documentContext = relevantChunks.length > 0
        ? `\n\nRelevant Information from Deal Documents:\n${relevantChunks.map((chunk, i) => 
            `${i + 1}. ${chunk.content}`
          ).join('\n\n')}`
        : "";

      const prompt = `You are a sales coach helping with a specific question about a deal.

Deal: ${deal.title} (${deal.stage}) - $${deal.value}
Contact: ${contact?.name} at ${contact?.company}

Question: ${question}
${documentContext}

Provide a clear, actionable answer based on the deal information and any relevant document insights.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert sales coach. Provide clear, actionable answers based on deal data and document context."
          },
          {
            role: "user",
            content: prompt
          }
        ],
      });

      const answer = response.choices[0].message.content || "I couldn't generate an answer to your question.";
      console.log(`[DEAL AI COACH] Generated answer for question about deal ${dealId}`);
      
      return answer;
    } catch (error) {
      console.error(`[DEAL AI COACH] Error analyzing question:`, error);
      throw new Error(`Failed to analyze question: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const dealAiCoachService = new DealAiCoachService();

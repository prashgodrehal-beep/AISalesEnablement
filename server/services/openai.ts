import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
export const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY_ENV_VAR || "default_key" 
});

export interface ContactInsight {
  type: 'opportunity' | 'follow_up' | 'email_template' | 'meeting_summary';
  title: string;
  description: string;
  priority: 'high' | 'medium' | 'low';
  actionRecommendation: string;
  metadata?: any;
}

export interface EmailTemplate {
  subject: string;
  content: string;
  type: 'follow_up' | 'proposal' | 'welcome' | 'nurture';
}

export interface LeadScore {
  score: number;
  confidence: number;
  factors: string[];
  nextAction: string;
}

export class OpenAIService {
  
  // Enhanced method that incorporates knowledge base for coaching
  async generateCoachingInsight(contact: any, context: string, knowledgeContext?: any[]): Promise<ContactInsight> {
    try {
      // Build context from knowledge base
      let knowledgePrompt = "";
      if (knowledgeContext && knowledgeContext.length > 0) {
        knowledgePrompt = `\n\nCompany Knowledge Context:\n${knowledgeContext.map(k => `- ${k.category.toUpperCase()}: ${k.title}\n  ${k.content}`).join('\n')}`;
      }
      
      const prompt = `You are an AI sales coach with deep knowledge of our company's products, processes, and customer personas. 
      
      Contact Profile:
      - Name: ${contact.name}
      - Company: ${contact.company}
      - Current Score: ${contact.score}
      - Engagement Level: ${contact.engagementScore}
      
      Context: ${context}
      
      Behavioral Data:
      ${JSON.stringify(contact.behavioralData || {}, null, 2)}
      ${knowledgePrompt}
      
      Based on our sales methodology and customer personas, provide coaching guidance in JSON format with:
      - type: 'coaching' | 'opportunity' | 'warning'
      - title: specific coaching point
      - description: detailed coaching advice
      - priority: 'high' | 'medium' | 'low'
      - actionRecommendation: specific next steps
      - salesTechnique: recommended approach or methodology
      - customerPersona: identified persona match
      - metadata: additional coaching context`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert sales coach who provides personalized guidance based on company knowledge, customer personas, and proven sales methodologies. Always reference specific techniques and tailor advice to the customer's profile."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        type: result.type || 'coaching',
        title: result.title || 'Sales Coaching',
        description: result.description || 'Coaching guidance provided',
        priority: result.priority || 'medium',
        actionRecommendation: result.actionRecommendation || 'Continue following sales process',
        metadata: {
          salesTechnique: result.salesTechnique,
          customerPersona: result.customerPersona,
          ...result.metadata
        }
      };
    } catch (error) {
      throw new Error(`Failed to generate coaching insight: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  async analyzeContactBehavior(contact: any, behavioralData: any, knowledgeContext?: any[]): Promise<ContactInsight> {
    try {
      // Incorporate knowledge base context for more informed analysis
      let contextPrompt = "";
      if (knowledgeContext && knowledgeContext.length > 0) {
        const personas = knowledgeContext.filter(k => k.category === 'customer_personas');
        const objections = knowledgeContext.filter(k => k.category === 'objections');
        const products = knowledgeContext.filter(k => k.category === 'product_info');
        
        contextPrompt = `\n\nKnowledge Context:\n`;
        if (personas.length > 0) contextPrompt += `Customer Personas: ${personas.map(p => p.title).join(', ')}\n`;
        if (products.length > 0) contextPrompt += `Products: ${products.map(p => p.title).join(', ')}\n`;
        if (objections.length > 0) contextPrompt += `Common Objections: ${objections.map(o => o.title).join(', ')}\n`;
      }
      
      const prompt = `Analyze this contact's behavior using our company knowledge and provide sales insights:
      
      Contact: ${contact.name} from ${contact.company}
      Email: ${contact.email}
      Current Score: ${contact.score}
      
      Behavioral Data:
      - Email Opens: ${behavioralData.emailOpens || 0} out of ${behavioralData.totalEmails || 0}
      - Website Visits: ${behavioralData.websiteVisits || 0}
      - Content Downloads: ${behavioralData.contentDownloads || 0}
      - Pricing Page Views: ${behavioralData.pricingPageViews || 0}
      - Recent Activity: ${contact.lastInteraction}
      ${contextPrompt}
      
      Provide insights in JSON format with: type, title, description, priority, actionRecommendation, and metadata.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a sales AI assistant that analyzes customer behavior and provides actionable insights. Respond with JSON format only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        type: result.type || 'opportunity',
        title: result.title || 'Contact Analysis',
        description: result.description || 'Behavioral analysis completed',
        priority: result.priority || 'medium',
        actionRecommendation: result.actionRecommendation || 'Follow up with contact',
        metadata: result.metadata || {}
      };
    } catch (error) {
      throw new Error(`Failed to analyze contact behavior: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async generateEmailTemplate(contact: any, purpose: string, context?: string): Promise<EmailTemplate> {
    try {
      const prompt = `Generate a personalized email template for:
      
      Contact: ${contact.name} from ${contact.company}
      Purpose: ${purpose}
      Context: ${context || 'Standard follow-up'}
      
      Recent behavior indicates: ${contact.behavioralData ? JSON.stringify(contact.behavioralData) : 'Standard engagement'}
      
      Create a professional, personalized email in JSON format with: subject, content, and type.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a sales email expert. Create personalized, professional email templates based on contact behavior and context. Respond with JSON format only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        subject: result.subject || `Follow up with ${contact.name}`,
        content: result.content || `Hi ${contact.name},\n\nI wanted to follow up on our conversation...`,
        type: result.type || 'follow_up'
      };
    } catch (error) {
      throw new Error(`Failed to generate email template: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async scoreContact(contact: any, historicalData?: any): Promise<LeadScore> {
    try {
      const prompt = `Score this lead based on available data:
      
      Contact Information:
      - Name: ${contact.name}
      - Company: ${contact.company}
      - Source: ${contact.source}
      - Current Score: ${contact.score}
      
      Behavioral Data:
      ${JSON.stringify(contact.behavioralData || {})}
      
      Historical Context:
      ${JSON.stringify(historicalData || {})}
      
      Provide a lead score (0-100), confidence level (0-1), key factors, and next recommended action in JSON format.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a lead scoring expert. Analyze contact data and provide accurate scoring with confidence levels and actionable recommendations. Respond with JSON format only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        score: Math.max(0, Math.min(100, result.score || 50)),
        confidence: Math.max(0, Math.min(1, result.confidence || 0.5)),
        factors: result.factors || ['Behavioral analysis', 'Engagement metrics'],
        nextAction: result.nextAction || 'Schedule follow-up call'
      };
    } catch (error) {
      throw new Error(`Failed to score contact: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async analyzeMeetingNotes(notes: string, participants: string[]): Promise<ContactInsight> {
    try {
      const prompt = `Analyze these meeting notes and extract key insights:
      
      Meeting Notes: ${notes}
      Participants: ${participants.join(', ')}
      
      Extract key insights, next actions, pain points identified, and opportunities in JSON format.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a sales meeting analyzer. Extract actionable insights from meeting notes including pain points, opportunities, and next steps. Respond with JSON format only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        type: 'meeting_summary',
        title: result.title || 'Meeting Analysis',
        description: result.description || 'Meeting insights extracted',
        priority: result.priority || 'medium',
        actionRecommendation: result.actionRecommendation || 'Follow up on discussed points',
        metadata: {
          painPoints: result.painPoints || [],
          opportunities: result.opportunities || [],
          nextSteps: result.nextSteps || []
        }
      };
    } catch (error) {
      throw new Error(`Failed to analyze meeting notes: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async generateDealInsights(deal: any, contact: any): Promise<ContactInsight> {
    try {
      const prompt = `Analyze this deal and provide strategic insights:
      
      Deal: ${deal.title}
      Value: $${deal.value}
      Stage: ${deal.stage}
      Probability: ${deal.probability}%
      
      Contact: ${contact.name} from ${contact.company}
      Behavioral Data: ${JSON.stringify(contact.behavioralData || {})}
      
      Provide strategic insights for moving this deal forward in JSON format.`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are a sales strategy expert. Analyze deals and provide insights for advancement. Consider contact behavior, deal stage, and market factors. Respond with JSON format only."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        type: 'opportunity',
        title: result.title || 'Deal Analysis',
        description: result.description || 'Strategic insights for deal advancement',
        priority: result.priority || 'medium',
        actionRecommendation: result.actionRecommendation || 'Continue nurturing relationship',
        metadata: result.metadata || {}
      };
    } catch (error) {
      throw new Error(`Failed to generate deal insights: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  async analyzeKnowledgeDocument(documentContent: string): Promise<{
    title: string;
    content: string;
    category: string;
    tags: string[];
    confidence: number;
  }> {
    try {
      const prompt = `Analyze the following document and extract structured knowledge for our sales knowledge base.

Available categories (choose the best match):
- product_info: Product features, pricing, and benefits
- customer_personas: Target customer profiles and pain points
- sales_processes: Methodologies, frameworks, and best practices
- objections: Common objections and response strategies
- coaching_scenarios: Specific sales situations and guidance
- case_studies: Success stories and customer examples
- competitor_analysis: Competitive landscape and positioning

Document Content:
${documentContent.substring(0, 4000)}

Provide a JSON response with:
- title: A clear, descriptive title (max 100 characters)
- content: The key information formatted for our knowledge base (preserve important details but make it concise)
- category: The most appropriate category from the list above
- tags: Array of 3-7 relevant searchable tags
- confidence: Your confidence level (0-100) in the categorization`;

      const response = await openai.chat.completions.create({
        model: "gpt-5",
        messages: [
          {
            role: "system",
            content: "You are an expert at analyzing sales and business documents. Extract key information and categorize it appropriately for a sales knowledge base. Be accurate and concise."
          },
          {
            role: "user",
            content: prompt
          }
        ],
        response_format: { type: "json_object" },
      });

      const result = JSON.parse(response.choices[0].message.content || '{}');
      
      return {
        title: result.title || 'Untitled Document',
        content: result.content || documentContent.substring(0, 1000),
        category: result.category || 'product_info',
        tags: Array.isArray(result.tags) ? result.tags : ['general'],
        confidence: result.confidence || 50
      };
    } catch (error) {
      throw new Error(`Failed to analyze document: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
}

export const openaiService = new OpenAIService();

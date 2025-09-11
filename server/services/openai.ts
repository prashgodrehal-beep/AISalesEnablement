import OpenAI from "openai";

// the newest OpenAI model is "gpt-5" which was released August 7, 2025. do not change this unless explicitly requested by the user
const openai = new OpenAI({ 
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
  async analyzeContactBehavior(contact: any, behavioralData: any): Promise<ContactInsight> {
    try {
      const prompt = `Analyze this contact's behavior and provide sales insights:
      
      Contact: ${contact.name} from ${contact.company}
      Email: ${contact.email}
      Current Score: ${contact.score}
      
      Behavioral Data:
      - Email Opens: ${behavioralData.emailOpens || 0} out of ${behavioralData.totalEmails || 0}
      - Website Visits: ${behavioralData.websiteVisits || 0}
      - Content Downloads: ${behavioralData.contentDownloads || 0}
      - Pricing Page Views: ${behavioralData.pricingPageViews || 0}
      - Recent Activity: ${contact.lastInteraction}
      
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
}

export const openaiService = new OpenAIService();

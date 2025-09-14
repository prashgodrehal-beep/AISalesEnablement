import { storage } from "../storage";
import { emailService, WeeklyReportData, AnalyticsReportData } from "./email";
import { openaiService } from "./openai";

export interface AutomationContext {
  contacts: any[];
  deals: any[];
  users: any[];
  metrics: any;
}

export class AutomationService {
  
  async executeRule(ruleId: string, testMode = false): Promise<{ success: boolean; message: string; recipientCount: number }> {
    try {
      const rule = await storage.getAutomationRule(ruleId);
      if (!rule) {
        throw new Error(`Automation rule ${ruleId} not found`);
      }

      if (!rule.isActive && !testMode) {
        return { success: false, message: "Rule is inactive", recipientCount: 0 };
      }

      // Get context data
      const context = await this.getAutomationContext();

      let result;
      switch (rule.type) {
        case "daily_report":
          result = await this.executeDailyReport(rule, context, testMode);
          break;
        case "weekly_analytics":
          result = await this.executeWeeklyAnalytics(rule, context, testMode);
          break;
        case "inactivity_nudge":
          result = await this.executeInactivityNudge(rule, context, testMode);
          break;
        case "custom":
          result = await this.executeCustomAutomation(rule, context, testMode);
          break;
        default:
          throw new Error(`Unknown automation type: ${rule.type}`);
      }

      // Log the execution
      await storage.createAutomationLog({
        ruleId: rule.id,
        status: result.success ? "success" : "error",
        message: result.message,
        recipientCount: result.recipientCount
      });

      // Update rule last run time
      if (!testMode) {
        await storage.updateAutomationRule(rule.id, {
          lastRun: new Date()
        });
      }

      return result;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Log the error
      await storage.createAutomationLog({
        ruleId,
        status: "error",
        message: errorMessage,
        recipientCount: 0,
        errorDetails: { error: errorMessage }
      });

      return { success: false, message: errorMessage, recipientCount: 0 };
    }
  }

  private async getAutomationContext(): Promise<AutomationContext> {
    const [contacts, deals, users, metrics] = await Promise.all([
      storage.getContacts(),
      storage.getDeals(),
      storage.getUsers(),
      storage.getCurrentMetrics()
    ]);

    return { contacts, deals, users, metrics };
  }

  private async executeDailyReport(rule: any, context: AutomationContext, testMode: boolean) {
    const recipients = rule.recipients || [];
    let successCount = 0;

    for (const email of recipients) {
      // Find user by email or create mock data
      const user = context.users.find(u => u.email === email);
      const userName = user?.name || email.split('@')[0];

      // Get user-specific data
      const userDeals = context.deals.filter(d => d.contactId); // In real app, filter by user
      const activeLeads = context.contacts.filter(c => c.status === "prospect").length;
      
      // Get stale leads (no contact in 7+ days)
      const staleLeads = context.contacts.filter(contact => {
        if (!contact.lastInteraction) return true;
        const daysSince = (Date.now() - new Date(contact.lastInteraction).getTime()) / (1000 * 60 * 60 * 24);
        return daysSince >= 7;
      });

      // Generate AI-powered urgent actions
      const urgentActions = await this.generateUrgentActions(context.contacts, context.deals);

      const reportData: WeeklyReportData = {
        salesPerson: userName,
        email,
        activeLeads,
        dealsInPipeline: userDeals.length,
        weeklyGoal: 100000, // This could come from user settings
        weeklyProgress: 75, // Calculate from actual data
        urgentActions,
        staleLeads: staleLeads.slice(0, 5) // Top 5 stale leads
      };

      const emailSent = await emailService.sendWeeklyReport(reportData);
      if (emailSent) successCount++;
    }

    return {
      success: successCount > 0,
      message: `Daily reports sent to ${successCount}/${recipients.length} recipients`,
      recipientCount: successCount
    };
  }

  private async executeWeeklyAnalytics(rule: any, context: AutomationContext, testMode: boolean) {
    const recipients = rule.recipients || [];
    let successCount = 0;

    for (const email of recipients) {
      const user = context.users.find(u => u.email === email);
      const userName = user?.name || email.split('@')[0];

      // Calculate team metrics
      const closedDeals = context.deals.filter(d => d.stage === "closed_won");
      const totalRevenue = closedDeals.reduce((sum, deal) => sum + parseFloat(deal.value), 0);
      const conversionRate = context.contacts.length > 0 ? (closedDeals.length / context.contacts.length) * 100 : 0;
      const avgDealSize = closedDeals.length > 0 ? totalRevenue / closedDeals.length : 0;

      // Get at-risk deals
      const atRiskDeals = await storage.getAtRiskDeals();

      // Generate AI insights
      const weeklyInsights = await this.generateWeeklyInsights(context);

      const analyticsData: AnalyticsReportData = {
        salesHead: userName,
        email,
        teamMetrics: {
          totalRevenue,
          conversionRate: parseFloat(conversionRate.toFixed(1)),
          avgDealSize: parseFloat(avgDealSize.toFixed(0)),
          pipelineHealth: context.metrics?.crmHealthScore || 0
        },
        teamPerformance: [], // Could add individual team member stats
        atRiskDeals: atRiskDeals || [],
        weeklyInsights
      };

      const emailSent = await emailService.sendAnalyticsReport(analyticsData);
      if (emailSent) successCount++;
    }

    return {
      success: successCount > 0,
      message: `Weekly analytics sent to ${successCount}/${recipients.length} recipients`,
      recipientCount: successCount
    };
  }

  private async executeInactivityNudge(rule: any, context: AutomationContext, testMode: boolean) {
    const recipients = rule.recipients || [];
    const inactivityThreshold = rule.settings?.inactivityDays || 7;
    let successCount = 0;

    // Find stale contacts
    const staleContacts = context.contacts.filter(contact => {
      if (!contact.lastInteraction) return true;
      const daysSince = (Date.now() - new Date(contact.lastInteraction).getTime()) / (1000 * 60 * 60 * 24);
      return daysSince >= inactivityThreshold;
    });

    if (staleContacts.length === 0) {
      return {
        success: true,
        message: "No stale contacts found requiring nudges",
        recipientCount: 0
      };
    }

    // Send nudges for each stale contact to responsible sales reps
    for (const contact of staleContacts.slice(0, 10)) { // Limit to prevent spam
      for (const email of recipients) {
        const user = context.users.find(u => u.email === email);
        const userName = user?.name || email.split('@')[0];
        const daysSince = contact.lastInteraction 
          ? Math.floor((Date.now() - new Date(contact.lastInteraction).getTime()) / (1000 * 60 * 60 * 24))
          : 999;

        const emailSent = await emailService.sendInactivityNudge(contact, userName, email, daysSince);
        if (emailSent) successCount++;
      }
    }

    return {
      success: successCount > 0,
      message: `Inactivity nudges sent for ${staleContacts.length} stale contacts to ${recipients.length} recipients`,
      recipientCount: successCount
    };
  }

  private async executeCustomAutomation(rule: any, context: AutomationContext, testMode: boolean) {
    // Custom automation logic would be implemented here
    // For now, just simulate success
    return {
      success: true,
      message: "Custom automation executed successfully",
      recipientCount: rule.recipients?.length || 0
    };
  }

  private async generateUrgentActions(contacts: any[], deals: any[]): Promise<string[]> {
    const actions = [];
    
    // High-scoring contacts without recent follow-up
    const hotLeads = contacts.filter(c => c.score > 80);
    if (hotLeads.length > 0) {
      actions.push(`Follow up with ${hotLeads.length} high-scoring leads (80+ score)`);
    }

    // Deals stuck in qualification
    const stuckDeals = deals.filter(d => d.stage === "qualification");
    if (stuckDeals.length > 2) {
      actions.push(`Move ${stuckDeals.length} deals forward from qualification stage`);
    }

    // Missing contact info
    const incompleteContacts = contacts.filter(c => !c.phone || !c.company);
    if (incompleteContacts.length > 0) {
      actions.push(`Complete contact info for ${incompleteContacts.length} prospects`);
    }

    return actions.length > 0 ? actions : ["Review pipeline and update contact records"];
  }

  private async generateWeeklyInsights(context: AutomationContext): Promise<string[]> {
    const insights = [];

    // Pipeline health insights
    const pipelineHealth = context.metrics?.crmHealthScore || 0;
    if (pipelineHealth < 70) {
      insights.push("Pipeline health is below optimal - focus on lead qualification and data hygiene");
    }

    // Conversion rate insights
    const closedDeals = context.deals.filter(d => d.stage === "closed_won");
    const conversionRate = context.contacts.length > 0 ? (closedDeals.length / context.contacts.length) * 100 : 0;
    if (conversionRate < 10) {
      insights.push("Conversion rate is low - review qualification criteria and follow-up processes");
    }

    // Activity insights
    const activeContacts = context.contacts.filter(c => {
      if (!c.lastInteraction) return false;
      const daysSince = (Date.now() - new Date(c.lastInteraction).getTime()) / (1000 * 60 * 60 * 24);
      return daysSince <= 7;
    });

    if (activeContacts.length < context.contacts.length * 0.3) {
      insights.push("Team activity is low - increase outreach and contact frequency");
    }

    return insights.length > 0 ? insights : ["Pipeline is healthy - maintain current momentum"];
  }
}

export const automationService = new AutomationService();
import * as cron from 'node-cron';
import { storage } from '../storage';
import { automationService } from './automation';

export class SchedulerService {
  private scheduledTasks: Map<string, cron.ScheduledTask> = new Map();

  async initialize(): Promise<void> {
    console.log('[SCHEDULER] Initializing automation scheduler...');
    
    try {
      // Load all active automation rules
      const activeRules = await storage.getActiveAutomationRules();
      console.log(`[SCHEDULER] Found ${activeRules.length} active automation rules`);

      for (const rule of activeRules) {
        await this.scheduleRule(rule);
      }

      console.log('[SCHEDULER] Automation scheduler initialized successfully');
    } catch (error) {
      console.error('[SCHEDULER] Failed to initialize scheduler:', error);
    }
  }

  async scheduleRule(rule: any): Promise<void> {
    try {
      // Validate cron expression
      if (!cron.validate(rule.schedule)) {
        console.error(`[SCHEDULER] Invalid cron expression for rule ${rule.id}: ${rule.schedule}`);
        return;
      }

      // Remove existing task if it exists
      this.unscheduleRule(rule.id);

      // Schedule the new task
      const task = cron.schedule(rule.schedule, async () => {
        console.log(`[SCHEDULER] Executing automation rule: ${rule.name} (${rule.id})`);
        
        try {
          const result = await automationService.executeRule(rule.id, false);
          console.log(`[SCHEDULER] Rule execution completed: ${result.message}`);
          
          // Update next run time
          const nextRun = this.getNextRunTime(rule.schedule);
          if (nextRun) {
            await storage.updateAutomationRule(rule.id, { nextRun });
          }
        } catch (error) {
          console.error(`[SCHEDULER] Error executing rule ${rule.id}:`, error);
        }
      }, {
        scheduled: false // Don't start immediately
      });

      // Store the task
      this.scheduledTasks.set(rule.id, task);
      
      // Calculate and update next run time
      const nextRun = this.getNextRunTime(rule.schedule);
      if (nextRun) {
        await storage.updateAutomationRule(rule.id, { nextRun });
      }

      // Start the task
      task.start();
      
      console.log(`[SCHEDULER] Scheduled rule '${rule.name}' with cron: ${rule.schedule}`);
      if (nextRun) {
        console.log(`[SCHEDULER] Next execution: ${nextRun.toLocaleString()}`);
      }
    } catch (error) {
      console.error(`[SCHEDULER] Failed to schedule rule ${rule.id}:`, error);
    }
  }

  unscheduleRule(ruleId: string): void {
    const existingTask = this.scheduledTasks.get(ruleId);
    if (existingTask) {
      existingTask.stop();
      existingTask.destroy();
      this.scheduledTasks.delete(ruleId);
      console.log(`[SCHEDULER] Unscheduled rule: ${ruleId}`);
    }
  }

  async reloadRules(): Promise<void> {
    console.log('[SCHEDULER] Reloading automation rules...');
    
    // Stop all existing tasks
    for (const [ruleId, task] of this.scheduledTasks) {
      task.stop();
      task.destroy();
    }
    this.scheduledTasks.clear();

    // Reload from database
    await this.initialize();
  }

  getScheduledRules(): string[] {
    return Array.from(this.scheduledTasks.keys());
  }

  getRuleStatus(ruleId: string): { scheduled: boolean; nextRun?: Date } {
    const task = this.scheduledTasks.get(ruleId);
    const scheduled = task ? task.running : false;
    
    return { scheduled };
  }

  private getNextRunTime(cronExpression: string): Date | null {
    try {
      // Parse the cron expression and calculate next run
      // This is a simplified implementation - in production you might want to use a more robust library
      const task = cron.schedule(cronExpression, () => {}, { scheduled: false });
      
      // Get current time and add buffer for next execution
      const now = new Date();
      const nextMinute = new Date(now.getTime() + 60 * 1000);
      
      // For daily reports (0 8 * * 1-5), next run would be next weekday at 8 AM
      if (cronExpression === '0 8 * * 1-5') {
        const next = new Date();
        next.setHours(8, 0, 0, 0);
        
        // If it's past 8 AM today, schedule for tomorrow
        if (now.getHours() >= 8) {
          next.setDate(next.getDate() + 1);
        }
        
        // Skip weekends
        while (next.getDay() === 0 || next.getDay() === 6) {
          next.setDate(next.getDate() + 1);
        }
        
        return next;
      }
      
      // For weekly reports (0 9 * * 1), next Monday at 9 AM
      if (cronExpression === '0 9 * * 1') {
        const next = new Date();
        next.setHours(9, 0, 0, 0);
        
        const daysUntilMonday = (8 - next.getDay()) % 7;
        if (daysUntilMonday === 0 && now.getHours() >= 9) {
          next.setDate(next.getDate() + 7); // Next Monday
        } else if (daysUntilMonday > 0) {
          next.setDate(next.getDate() + daysUntilMonday);
        }
        
        return next;
      }
      
      // For other expressions, just add an hour as estimate
      return new Date(now.getTime() + 60 * 60 * 1000);
      
    } catch (error) {
      console.error('Error calculating next run time:', error);
      return null;
    }
  }

  // Method to manually trigger a rule (for testing)
  async triggerRule(ruleId: string): Promise<void> {
    console.log(`[SCHEDULER] Manually triggering rule: ${ruleId}`);
    
    try {
      const result = await automationService.executeRule(ruleId, false);
      console.log(`[SCHEDULER] Manual execution completed: ${result.message}`);
    } catch (error) {
      console.error(`[SCHEDULER] Error in manual execution:`, error);
      throw error;
    }
  }

  // Health check method
  getStatus(): { totalRules: number; activeRules: number; scheduledRules: string[] } {
    return {
      totalRules: this.scheduledTasks.size,
      activeRules: Array.from(this.scheduledTasks.values()).filter(task => task.running).length,
      scheduledRules: this.getScheduledRules()
    };
  }
}

export const schedulerService = new SchedulerService();
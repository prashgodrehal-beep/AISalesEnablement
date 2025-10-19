import * as XLSX from 'xlsx';
import { readFileSync } from 'fs';
import { storage } from '../storage';

export interface ExcelPipelineRow {
  companyName?: string;
  contactName?: string;
  email?: string;
  phone?: string;
  dealTitle?: string;
  dealValue?: number;
  stage?: string;
  probability?: number;
  expectedCloseDate?: string;
  lastContactDate?: string;
  source?: string;
  notes?: string;
  assignedTo?: string;
}

export interface ParsedPipelineData {
  contacts: Array<{
    name: string;
    email: string;
    company: string;
    phone?: string;
    source?: string;
    lastInteraction?: string;
    assignedTo?: string;
  }>;
  deals: Array<{
    title: string;
    value: string;
    stage: string;
    probability?: number;
    expectedCloseDate?: string;
    notes?: string;
    contactEmail: string;
  }>;
  teamMembers: Set<string>;
  statistics: {
    totalRows: number;
    validContacts: number;
    validDeals: number;
    stages: Set<string>;
    sources: Set<string>;
  };
}

export class ExcelService {
  
  parseExcelFile(filePath: string): ParsedPipelineData {
    try {
      console.log('Reading Excel file from path:', filePath);
      const buffer = readFileSync(filePath);
      console.log('File buffer size:', buffer.length);
      
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      console.log('Workbook parsed successfully. Sheets:', workbook.SheetNames);
      
      // Validate Excel format
      const hasContactsSheet = workbook.Sheets['Contacts'];
      const hasDealsSheet = workbook.Sheets['Deals'] || workbook.Sheets['Leads_Deals'];
      
      if (!hasContactsSheet && !hasDealsSheet) {
        throw new Error(
          `Invalid Excel format: File must contain at least one of these sheets: "Contacts" or "Deals" (or "Leads_Deals"). ` +
          `Found sheets: ${workbook.SheetNames.join(', ')}. ` +
          `Please check the format guide in the Automation page.`
        );
      }
      
      // Process multiple sheets: Contacts first, then Leads_Deals
      const contacts: any[] = [];
      const deals: any[] = [];
      const teamMembers = new Set<string>();
      const stages = new Set<string>();
      const sources = new Set<string>();
      let totalRows = 0;
      
      // Process Contacts sheet first if it exists
      if (workbook.Sheets['Contacts']) {
        console.log('Processing Contacts sheet...');
        const contactsData = this.processContactsSheet(workbook.Sheets['Contacts']);
        contacts.push(...contactsData.contacts);
        totalRows += contactsData.totalRows;
        console.log(`Processed ${contactsData.contacts.length} contacts from Contacts sheet`);
      }
      
      // Process Deals sheet if it exists (check both "Deals" and "Leads_Deals")
      const dealsSheet = workbook.Sheets['Deals'] || workbook.Sheets['Leads_Deals'];
      if (dealsSheet) {
        const sheetName = workbook.Sheets['Deals'] ? 'Deals' : 'Leads_Deals';
        console.log(`Processing ${sheetName} sheet...`);
        const dealsData = this.processDealsSheet(dealsSheet);
        deals.push(...dealsData.deals);
        dealsData.teamMembers.forEach(member => teamMembers.add(member));
        dealsData.stages.forEach(stage => stages.add(stage));
        dealsData.sources.forEach(source => sources.add(source));
        totalRows += dealsData.totalRows;
        console.log(`Processed ${dealsData.deals.length} deals from ${sheetName} sheet`);
      }
      
      return {
        contacts,
        deals,
        teamMembers,
        statistics: {
          totalRows,
          validContacts: contacts.length,
          validDeals: deals.length,
          stages,
          sources
        }
      };
    } catch (error) {
      throw new Error(`Failed to parse Excel file: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  
  private processContactsSheet(worksheet: any) {
    const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];
    const contacts: any[] = [];
    
    if (rawData.length < 2) return { contacts: [], totalRows: 0 };
    
    const headers = rawData[0].map((header: any) => String(header).toLowerCase().trim().replace(/[^a-z0-9]/g, ''));
    console.log('Contacts sheet headers:', headers);
    
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      const contact: any = {};
      
      headers.forEach((header: string, index: number) => {
        const value = row[index];
        if (value !== undefined && value !== '') {
          contact[header] = String(value).trim();
        }
      });
      
      // Create contact if we have essential fields
      if (contact.email || (contact.contactname && contact.accountname)) {
        contacts.push({
          name: contact.contactname || contact.accountname || this.extractNameFromEmail(contact.email || ''),
          email: contact.email ? contact.email.toLowerCase() : this.generateEmailFromName(contact.accountname || contact.contactname || ''),
          company: contact.accountname || 'Unknown Company',
          phone: contact.phone,
          source: 'Excel Import - Contacts',
          lastInteraction: undefined,
          assignedTo: undefined,
          contactId: contact.contactid,
          accountId: contact.accountid
        });
      }
    }
    
    return { contacts, totalRows: rawData.length - 1 };
  }
  
  private processDealsSheet(worksheet: any) {
    const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as any[][];
    const deals: any[] = [];
    const teamMembers = new Set<string>();
    const stages = new Set<string>();
    const sources = new Set<string>();
    
    if (rawData.length < 2) return { deals: [], teamMembers, stages, sources, totalRows: 0 };
    
    const headers = rawData[0].map((header: any) => String(header).toLowerCase().trim().replace(/[^a-z0-9]/g, ''));
    console.log('Deals sheet headers:', headers);
    
    for (let i = 1; i < rawData.length; i++) {
      const row = rawData[i];
      const deal: any = {};
      
      headers.forEach((header: string, index: number) => {
        const value = row[index];
        if (value !== undefined && value !== '') {
          deal[header] = String(value).trim();
        }
      });
      
      // Capture team members and metadata
      if (deal.source) sources.add(deal.source);
      if (deal.owner || deal.assigneduser) teamMembers.add(deal.owner || deal.assigneduser);
      if (deal.stage) stages.add(deal.stage);
      
      // Accept multiple naming conventions for deal fields
      const dealTitle = deal.dealname || deal.title;
      const dealValue = deal.dealvalue || deal.value;
      const accountName = deal.accountname;
      const dealProbability = deal.probability || deal.probabality;
      const contactEmail = deal.contactemail;
      
      // Create deal if we have essential fields
      if (dealTitle && dealValue && accountName) {
        // Use provided contact email or generate from account name
        const finalContactEmail = contactEmail || this.generateEmailFromName(accountName);
        
        deals.push({
          title: dealTitle,
          value: this.parseValue(dealValue).toString(),
          stage: this.normalizeStage(deal.stage || 'prospecting'),
          probability: this.parseProbability(dealProbability),
          expectedCloseDate: this.parseDate(deal.expectedclosedate || deal.expectedclosuredate),
          notes: deal.notes,
          contactEmail: finalContactEmail,
          accountName: accountName,
          owner: deal.owner || deal.assigneduser
        });
      }
    }
    
    return { deals: deals, teamMembers, stages, sources, totalRows: rawData.length - 1 };
  }
  
  private extractNameFromEmail(email: string): string {
    const localPart = email.split('@')[0];
    return localPart.replace(/[._]/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  }
  
  private generateEmailFromName(name: string): string {
    const cleaned = name.toLowerCase().replace(/[^a-z0-9]/g, '');
    return `${cleaned}@company.com`;
  }
  
  private parseDate(dateStr?: string): string | undefined {
    if (!dateStr) return undefined;
    
    try {
      if (!isNaN(Number(dateStr))) {
        const excelDate = XLSX.SSF.parse_date_code(Number(dateStr));
        return new Date(excelDate.y, excelDate.m - 1, excelDate.d).toISOString();
      }
      
      const date = new Date(dateStr);
      return isNaN(date.getTime()) ? undefined : date.toISOString();
    } catch (error) {
      return undefined;
    }
  }
  
  private parseValue(valueStr?: string): number {
    if (!valueStr) return 0;
    
    const cleaned = String(valueStr).replace(/[^0-9.,]/g, '');
    const number = parseFloat(cleaned.replace(/,/g, ''));
    
    return isNaN(number) ? 0 : number;
  }
  
  private parseProbability(probStr?: string): number | undefined {
    if (!probStr) return undefined;
    
    const cleaned = String(probStr).replace(/[^0-9.]/g, '');
    const number = parseFloat(cleaned);
    
    if (isNaN(number)) return undefined;
    
    // Convert to integer percentage (0-100)
    // If number is between 0-1 (e.g., 0.5), multiply by 100 to get 50
    // If already > 1 (e.g., 75), use as is
    const percentage = number > 1 ? Math.round(number) : Math.round(number * 100);
    return Math.min(100, Math.max(0, percentage));
  }
  
  private normalizeStage(stage: string): string {
    const normalized = stage.toLowerCase().trim();
    
    if (normalized.includes('prospect') || normalized.includes('lead')) {
      return 'prospecting';
    } else if (normalized.includes('qualify') || normalized.includes('discovery')) {
      return 'qualification';
    } else if (normalized.includes('proposal') || normalized.includes('quote')) {
      return 'proposal';
    } else if (normalized.includes('negotiat') || normalized.includes('closing') || normalized.includes('close')) {
      return 'negotiation';
    } else if (normalized.includes('won') || normalized.includes('closed')) {
      return 'closed_won';
    } else if (normalized.includes('lost')) {
      return 'closed_lost';
    }
    
    return 'prospecting';
  }
  
  async importPipelineData(parsedData: ParsedPipelineData, organizationId: string): Promise<{
    importedContacts: number;
    importedDeals: number;
    createdTeamMembers: string[];
  }> {
    const results = {
      importedContacts: 0,
      importedDeals: 0,
      createdTeamMembers: [] as string[]
    };
    
    console.log(`[Excel Import] Starting import for organization ${organizationId}`);
    
    try {
      // Import contacts first
      for (const contactData of parsedData.contacts) {
        try {
          const existingContacts = await storage.getContacts();
          const exists = existingContacts.find(c => c.email === contactData.email);
          
          if (!exists) {
            await storage.createContact({
              organizationId,
              name: contactData.name,
              email: contactData.email,
              company: contactData.company,
              phone: contactData.phone || null,
              source: contactData.source || 'Excel Import',
              behavioralData: {
                lastInteraction: contactData.lastInteraction,
                assignedTo: contactData.assignedTo
              }
            });
            results.importedContacts++;
            console.log(`[Excel Import] Created contact: ${contactData.email}`);
          } else {
            console.log(`[Excel Import] Contact already exists: ${contactData.email}`);
          }
        } catch (error) {
          console.error(`Failed to import contact ${contactData.email}:`, error);
        }
      }
      
      // Import deals
      const contacts = await storage.getContacts();
      for (const dealData of parsedData.deals) {
        try {
          // Find the contact for this deal by email
          let contact = contacts.find(c => c.email === dealData.contactEmail);
          
          // If no contact found, create one from deal data
          if (!contact && dealData.contactEmail) {
            const newContact = await storage.createContact({
              organizationId,
              name: dealData.contactEmail.split('@')[0].replace(/[._]/g, ' '),
              email: dealData.contactEmail,
              company: (dealData as any).accountName || 'Unknown Company',
              phone: null,
              source: 'Excel Import - Deals',
              behavioralData: {}
            });
            contact = newContact;
            results.importedContacts++;
            console.log(`[Excel Import] Created contact from deal: ${dealData.contactEmail}`);
          }
          
          if (contact) {
            await storage.createDeal({
              organizationId,
              contactId: contact.id,
              title: dealData.title,
              value: dealData.value,
              stage: dealData.stage,
              probability: dealData.probability !== undefined ? dealData.probability : 50,
              expectedCloseDate: dealData.expectedCloseDate ? new Date(dealData.expectedCloseDate) : undefined,
              notes: dealData.notes
            });
            results.importedDeals++;
            console.log(`[Excel Import] Created deal: ${dealData.title}`);
          }
        } catch (error) {
          console.error(`Failed to import deal ${dealData.title}:`, error);
        }
      }
      
      // Create team member records
      for (const memberName of parsedData.teamMembers) {
        try {
          const email = `${memberName.toLowerCase().replace(/\s+/g, '.')}@company.com`;
          const existingUsers = await storage.getUsers();
          const exists = existingUsers.find(u => u.email === email);
          
          if (!exists) {
            await storage.createUser({
              name: memberName,
              email,
              role: 'sales_rep'
            });
            results.createdTeamMembers.push(memberName);
          }
        } catch (error) {
          console.error(`Failed to create team member ${memberName}:`, error);
        }
      }
      
      return results;
      
    } catch (error) {
      throw new Error(`Failed to import pipeline data: ${error instanceof Error ? error.message : String(error)}`);
    }
  }
  
  generateDefaultAutomationRules(parsedData: ParsedPipelineData, salesHeadEmail?: string): any[] {
    const rules = [];
    
    const teamEmails = Array.from(parsedData.teamMembers).map(name => 
      `${name.toLowerCase().replace(/\s+/g, '.')}@company.com`
    );
    
    if (teamEmails.length > 0) {
      rules.push({
        name: "Daily Sales Activity Report",
        type: "daily_report",
        isActive: true,
        schedule: "0 8 * * 1-5",
        recipients: teamEmails,
        conditions: {
          inactivityThreshold: 7
        },
        settings: {
          includeStaleLeads: true,
          includeUrgentActions: true
        }
      });
    }
    
    if (salesHeadEmail) {
      rules.push({
        name: "Weekly Sales Analytics Report",
        type: "weekly_analytics",
        isActive: true,
        schedule: "0 9 * * 1",
        recipients: [salesHeadEmail],
        conditions: {},
        settings: {
          includeTeamPerformance: true,
          includeAtRiskDeals: true
        }
      });
    }
    
    if (teamEmails.length > 0) {
      rules.push({
        name: "Stale Lead Alert System",
        type: "inactivity_nudge",
        isActive: true,
        schedule: "0 10 * * *",
        recipients: teamEmails,
        conditions: {
          inactivityThreshold: 7
        },
        settings: {
          maxAlertsPerDay: 5,
          prioritizeHighValueDeals: true
        }
      });
    }
    
    return rules;
  }
}

export const excelService = new ExcelService();
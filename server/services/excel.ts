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
      // Use fs.readFileSync + XLSX.read instead of XLSX.readFile
      console.log('Reading Excel file from path:', filePath);
      const buffer = readFileSync(filePath);
      console.log('File buffer size:', buffer.length);
      
      const workbook = XLSX.read(buffer, { type: 'buffer' });
      console.log('Workbook parsed successfully. Sheets:', workbook.SheetNames);
      const sheetName = workbook.SheetNames[0]; // Use first sheet
      const worksheet = workbook.Sheets[sheetName];
      
      // Convert to JSON with header mapping
      const rawData = XLSX.utils.sheet_to_json(worksheet, { 
        header: 1,
        defval: '' 
      }) as any[][];
      
      if (rawData.length < 2) {
        throw new Error('Excel file must have at least a header row and one data row');
      }
      
      // Get headers and normalize them
      const headers = rawData[0].map((header: any) => 
        String(header).toLowerCase().trim().replace(/[^a-z0-9]/g, '')
      );
      
      // Map common column variations to standard fields
      const columnMappings = this.createColumnMappings(headers);
      
      const contacts: any[] = [];
      const deals: any[] = [];
      const teamMembers = new Set<string>();
      const stages = new Set<string>();
      const sources = new Set<string>();
      
      // Process data rows
      for (let i = 1; i < rawData.length; i++) {
        const row = rawData[i];
        const rowData: ExcelPipelineRow = {};
        
        // Map row data using column mappings
        headers.forEach((header, index) => {
          const value = row[index];
          const mappedField = columnMappings[header];
          if (mappedField && value !== undefined && value !== '') {
            (rowData as any)[mappedField] = String(value).trim();
          }
        });
        
        // Skip empty rows
        if (!rowData.companyName && !rowData.contactName && !rowData.dealTitle) {
          continue;
        }
        
        // Extract and validate contact data
        if (rowData.contactName && rowData.email) {
          const contact = {
            name: rowData.contactName,
            email: rowData.email.toLowerCase(),
            company: rowData.companyName || 'Unknown Company',
            phone: rowData.phone,
            source: rowData.source || 'Excel Import',
            lastInteraction: this.parseDate(rowData.lastContactDate),
            assignedTo: rowData.assignedTo
          };
          
          // Check for duplicate contacts by email
          if (!contacts.find(c => c.email === contact.email)) {
            contacts.push(contact);
          }
          
          if (rowData.source) sources.add(rowData.source);
          if (rowData.assignedTo) teamMembers.add(rowData.assignedTo);
        }
        
        // Extract deal data
        if (rowData.dealTitle && rowData.dealValue && rowData.email) {
          const deal = {
            title: rowData.dealTitle,
            value: this.parseValue(rowData.dealValue),
            stage: this.normalizeStage(rowData.stage || 'prospecting'),
            probability: this.parseProbability(rowData.probability),
            expectedCloseDate: this.parseDate(rowData.expectedCloseDate),
            notes: rowData.notes,
            contactEmail: rowData.email.toLowerCase()
          };
          
          deals.push(deal);
          stages.add(deal.stage);
        }
      }
      
      return {
        contacts,
        deals,
        teamMembers,
        statistics: {
          totalRows: rawData.length - 1,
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
  
  private createColumnMappings(headers: string[]): Record<string, string> {
    const mappings: Record<string, string> = {};
    
    headers.forEach(header => {
      // Company name variations
      if (header.includes('company') || header.includes('organization') || header.includes('account')) {
        mappings[header] = 'companyName';
      }
      // Contact name variations
      else if (header.includes('contact') || header.includes('name') || header.includes('person')) {
        mappings[header] = 'contactName';
      }
      // Email variations
      else if (header.includes('email') || header.includes('mail')) {
        mappings[header] = 'email';
      }
      // Phone variations
      else if (header.includes('phone') || header.includes('tel') || header.includes('mobile')) {
        mappings[header] = 'phone';
      }
      // Deal title variations
      else if (header.includes('deal') || header.includes('opportunity') || header.includes('title')) {
        mappings[header] = 'dealTitle';
      }
      // Deal value variations
      else if (header.includes('value') || header.includes('amount') || header.includes('revenue') || header.includes('price')) {
        mappings[header] = 'dealValue';
      }
      // Stage variations
      else if (header.includes('stage') || header.includes('status') || header.includes('phase')) {
        mappings[header] = 'stage';
      }
      // Probability variations
      else if (header.includes('probability') || header.includes('chance') || header.includes('likelihood')) {
        mappings[header] = 'probability';
      }
      // Date variations
      else if (header.includes('close') || header.includes('expected')) {
        mappings[header] = 'expectedCloseDate';
      }
      else if (header.includes('lastcontact') || header.includes('interaction')) {
        mappings[header] = 'lastContactDate';
      }
      // Source variations
      else if (header.includes('source') || header.includes('channel') || header.includes('origin')) {
        mappings[header] = 'source';
      }
      // Assigned to variations
      else if (header.includes('assigned') || header.includes('owner') || header.includes('rep')) {
        mappings[header] = 'assignedTo';
      }
      // Notes variations
      else if (header.includes('note') || header.includes('comment') || header.includes('description')) {
        mappings[header] = 'notes';
      }
    });
    
    return mappings;
  }
  
  private parseDate(dateStr?: string): string | undefined {
    if (!dateStr) return undefined;
    
    try {
      // Handle Excel serial dates
      if (!isNaN(Number(dateStr))) {
        const excelDate = XLSX.SSF.parse_date_code(Number(dateStr));
        return new Date(excelDate.y, excelDate.m - 1, excelDate.d).toISOString();
      }
      
      // Handle regular date strings
      const date = new Date(dateStr);
      return isNaN(date.getTime()) ? undefined : date.toISOString();
    } catch (error) {
      return undefined;
    }
  }
  
  private parseValue(valueStr?: string): string {
    if (!valueStr) return '0';
    
    // Remove currency symbols and formatting
    const cleaned = String(valueStr).replace(/[^0-9.,]/g, '');
    const number = parseFloat(cleaned.replace(/,/g, ''));
    
    return isNaN(number) ? '0' : number.toString();
  }
  
  private parseProbability(probStr?: string): number | undefined {
    if (!probStr) return undefined;
    
    const cleaned = String(probStr).replace(/[^0-9.]/g, '');
    const number = parseFloat(cleaned);
    
    if (isNaN(number)) return undefined;
    
    // Convert percentage to decimal if needed
    return number > 1 ? number / 100 : number;
  }
  
  private normalizeStage(stage: string): string {
    const normalized = stage.toLowerCase().trim();
    
    // Map common stage variations to standard stages
    if (normalized.includes('prospect') || normalized.includes('lead')) {
      return 'prospecting';
    } else if (normalized.includes('qualify') || normalized.includes('discovery')) {
      return 'qualification';
    } else if (normalized.includes('proposal') || normalized.includes('quote')) {
      return 'proposal';
    } else if (normalized.includes('negotiat') || normalized.includes('closing')) {
      return 'negotiation';
    } else if (normalized.includes('won') || normalized.includes('closed')) {
      return 'closed_won';
    } else if (normalized.includes('lost')) {
      return 'closed_lost';
    }
    
    return 'prospecting'; // Default stage
  }
  
  async importPipelineData(parsedData: ParsedPipelineData): Promise<{
    importedContacts: number;
    importedDeals: number;
    createdTeamMembers: string[];
  }> {
    const results = {
      importedContacts: 0,
      importedDeals: 0,
      createdTeamMembers: [] as string[]
    };
    
    try {
      // Import contacts first
      for (const contactData of parsedData.contacts) {
        try {
          // Check if contact already exists
          const existingContacts = await storage.getContacts();
          const exists = existingContacts.find(c => c.email === contactData.email);
          
          if (!exists) {
            await storage.createContact({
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
          }
        } catch (error) {
          console.error(`Failed to import contact ${contactData.email}:`, error);
        }
      }
      
      // Import deals
      const contacts = await storage.getContacts();
      for (const dealData of parsedData.deals) {
        try {
          // Find the contact for this deal
          const contact = contacts.find(c => c.email === dealData.contactEmail);
          if (contact) {
            await storage.createDeal({
              contactId: contact.id,
              title: dealData.title,
              value: dealData.value,
              stage: dealData.stage,
              probability: dealData.probability || 0.5,
              expectedCloseDate: dealData.expectedCloseDate ? new Date(dealData.expectedCloseDate) : undefined,
              notes: dealData.notes
            });
            results.importedDeals++;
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
    
    // Get list of team member emails
    const teamEmails = Array.from(parsedData.teamMembers).map(name => 
      `${name.toLowerCase().replace(/\s+/g, '.')}@company.com`
    );
    
    // Daily report for sales reps
    if (teamEmails.length > 0) {
      rules.push({
        name: "Daily Sales Activity Report",
        type: "daily_report",
        isActive: true,
        schedule: "0 8 * * 1-5", // 8 AM weekdays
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
    
    // Weekly analytics for sales head
    if (salesHeadEmail) {
      rules.push({
        name: "Weekly Sales Analytics Report",
        type: "weekly_analytics",
        isActive: true,
        schedule: "0 9 * * 1", // 9 AM Mondays
        recipients: [salesHeadEmail],
        conditions: {},
        settings: {
          includeTeamPerformance: true,
          includeAtRiskDeals: true
        }
      });
    }
    
    // Inactivity nudges
    if (teamEmails.length > 0) {
      rules.push({
        name: "Stale Lead Alert System",
        type: "inactivity_nudge",
        isActive: true,
        schedule: "0 10 * * *", // 10 AM daily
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
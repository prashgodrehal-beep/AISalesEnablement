import { db } from "./db";
import { contacts, deals, activities, users, pipelineHealth, agentNotifications } from "@shared/schema";

export async function seedDatabase() {
  console.log("🌱 Seeding database...");

  // Create test users
  const [user1] = await db.insert(users).values({
    name: "Sarah Johnson",
    email: "sarah@company.com",
    role: "sales_manager",
    preferences: { notifications: true, dailyBriefing: true }
  }).returning();

  const [user2] = await db.insert(users).values({
    name: "Mike Chen",
    email: "mike@company.com", 
    role: "sales_rep",
    preferences: { notifications: true, dailyBriefing: true }
  }).returning();

  // Create test contacts
  const [contact1] = await db.insert(contacts).values({
    name: "Alex Rodriguez",
    email: "alex@techcorp.com",
    company: "TechCorp Solutions",
    phone: "+1-555-0123",
    score: 85,
    engagementScore: 78,
    status: "active",
    source: "website",
    behavioralData: {
      emailOpens: 12,
      websiteVisits: 8,
      downloadCount: 3,
      lastActivity: "2024-01-10"
    }
  }).returning();

  const [contact2] = await db.insert(contacts).values({
    name: "Jennifer Smith",
    email: "jennifer@innovate.io",
    company: "Innovate Inc",
    phone: "+1-555-0456",
    score: 92,
    engagementScore: 89,
    status: "active",
    source: "referral",
    behavioralData: {
      emailOpens: 18,
      websiteVisits: 15,
      downloadCount: 5,
      lastActivity: "2024-01-12"
    }
  }).returning();

  const [contact3] = await db.insert(contacts).values({
    name: "David Kim",
    email: "david@startup.co",
    company: "Startup Co",
    phone: "+1-555-0789",
    score: 67,
    engagementScore: 45,
    status: "active",
    source: "cold_outreach",
    behavioralData: {
      emailOpens: 4,
      websiteVisits: 2,
      downloadCount: 1,
      lastActivity: "2024-01-08"
    }
  }).returning();

  // Create test deals
  const [deal1] = await db.insert(deals).values({
    contactId: contact1.id,
    title: "Enterprise Software License",
    value: "45000.00",
    stage: "proposal",
    probability: 75,
    expectedCloseDate: new Date("2024-02-15"),
    notes: "Large enterprise deal, need to address security concerns"
  }).returning();

  const [deal2] = await db.insert(deals).values({
    contactId: contact2.id,
    title: "Professional Services Package",
    value: "28000.00",
    stage: "negotiation",
    probability: 90,
    expectedCloseDate: new Date("2024-01-25"),
    notes: "Almost ready to close, final pricing negotiations"
  }).returning();

  const [deal3] = await db.insert(deals).values({
    contactId: contact3.id,
    title: "Starter Plan Subscription",
    value: "12000.00",
    stage: "qualification",
    probability: 40,
    expectedCloseDate: new Date("2024-03-01"),
    notes: "Need to qualify budget and decision-making process"
  }).returning();

  // Create test activities
  await db.insert(activities).values([
    {
      contactId: contact1.id,
      dealId: deal1.id,
      type: "call",
      subject: "Discovery Call",
      content: "Discussed technical requirements and implementation timeline",
      completedAt: new Date("2024-01-10T14:30:00"),
    },
    {
      contactId: contact2.id,
      dealId: deal2.id,
      type: "email",
      subject: "Proposal Follow-up",
      content: "Sent detailed proposal with pricing options",
      completedAt: new Date("2024-01-12T09:15:00"),
    },
    {
      contactId: contact3.id,
      dealId: deal3.id,
      type: "meeting",
      subject: "Initial Demo",
      content: "Product demonstration and Q&A session",
      scheduledAt: new Date("2024-01-18T16:00:00"),
    }
  ]);

  // Create pipeline health records
  await db.insert(pipelineHealth).values([
    {
      dealId: deal1.id,
      healthStatus: "healthy",
      riskScore: 25,
      riskFactors: ["stage_duration_normal"],
      stagnationDays: 5,
      lastContactDate: new Date("2024-01-10"),
      expectedProgressDate: new Date("2024-01-20"),
      aiRecommendation: "Schedule technical review meeting with security team"
    },
    {
      dealId: deal2.id,
      healthStatus: "healthy",
      riskScore: 15,
      riskFactors: [],
      stagnationDays: 2,
      lastContactDate: new Date("2024-01-12"),
      expectedProgressDate: new Date("2024-01-18"),
      aiRecommendation: "Follow up on final pricing approval"
    },
    {
      dealId: deal3.id,
      healthStatus: "at_risk",
      riskScore: 75,
      riskFactors: ["no_contact_7_days", "low_engagement"],
      stagnationDays: 8,
      lastContactDate: new Date("2024-01-08"),
      expectedProgressDate: new Date("2024-01-15"),
      aiRecommendation: "Urgent: Contact to requalify and assess continued interest"
    }
  ]);

  // Create sample notifications
  await db.insert(agentNotifications).values([
    {
      userId: user1.id,
      type: "deal_alert",
      title: "Deal at Risk",
      message: "Starter Plan Subscription deal has been stagnant for 8 days without contact",
      priority: "high",
      actionRequired: true,
      metadata: { dealId: deal3.id, contactId: contact3.id }
    },
    {
      userId: user2.id,
      type: "follow_up_reminder",
      title: "Follow-up Required",
      message: "Enterprise Software License deal requires technical review scheduling",
      priority: "medium",
      actionRequired: true,
      metadata: { dealId: deal1.id, contactId: contact1.id }
    },
    {
      userId: user1.id,
      type: "daily_briefing",
      title: "Daily Sales Briefing",
      message: "Your daily briefing is ready with 3 priority actions",
      priority: "medium",
      actionRequired: false,
      metadata: { briefingDate: new Date().toISOString() }
    }
  ]);

  console.log("✅ Database seeded successfully!");
  console.log(`Created: ${[user1, user2].length} users, ${[contact1, contact2, contact3].length} contacts, ${[deal1, deal2, deal3].length} deals`);
}

// Export for manual running
seedDatabase().catch(console.error);
# Overview

This is an AI-powered Sales Enablement System built as a full-stack web application. The system leverages artificial intelligence to enhance sales processes through automated insights, lead scoring, contact analysis, and intelligent recommendations. It provides a comprehensive dashboard for sales teams to manage contacts, track pipeline health, and receive AI-generated insights to improve sales performance.

The application focuses on automating routine sales tasks, providing data-driven insights, and enabling sales representatives to make more informed decisions through AI-powered analytics and recommendations.

# User Preferences

Preferred communication style: Simple, everyday language.

# Recent Changes

**2025-10-19**: Implemented Team Management in Settings
- **Team Management Tab**: Added new "Team" tab in Settings page for managing sales team members
- **Add Team Members**: Created dialog-based form to add new team members with first name, last name, email, and role (Sales Representative, Sales Manager, or Administrator)
- **Delete Team Members**: Implemented delete functionality with confirmation dialog showing member name before removal
- **Backend Endpoints**: Created complete CRUD API for user management (GET, POST, PATCH, DELETE /api/users)
- **Error Handling**: Added proper validation for duplicate emails with user-friendly error messages
- **Real-time Updates**: Team list automatically refreshes after add/delete operations using React Query cache invalidation
- **UI Components**: Team members displayed in cards with avatar, name, email, and role badge; empty state when no members exist
- **Security**: All endpoints protected with authentication middleware and organization-level data isolation
- **Files Changed**: server/routes.ts (user endpoints), server/storage.ts (deleteUser method), client/src/pages/settings.tsx (TeamManagement component)
- **Testing**: Comprehensive e2e tests verify add/delete workflows with unique emails and proper error handling

**2025-10-19**: Enhanced Knowledge Management - Added Excel Upload and Delete Functionality
- **Excel File Support**: Extended document upload to accept Excel files (.xlsx, .xls) in addition to TXT, MD, JSON, and PDF
- **Intelligent Excel Processing**: Backend extracts text from all Excel sheets, converts to CSV format, and sends to AI for analysis
- **AI Analysis**: OpenAI GPT-4 analyzes Excel content and automatically categorizes it (product info, sales processes, customer personas, etc.)
- **Delete Functionality**: Added delete button with confirmation dialog to each knowledge entry card
- **Storage Integration**: Implemented `deleteKnowledgeEntry` method in storage layer with organization-level security
- **User Experience**: Users can now upload structured data from Excel and easily remove outdated knowledge entries
- **Files Changed**: server/routes.ts (analyze-document endpoint, DELETE endpoint), server/storage.ts (delete method), client/src/pages/knowledge-management.tsx
- **Testing**: Comprehensive e2e tests verify Excel upload with AI analysis and delete workflow with confirmation dialog

**2025-10-19**: Fixed Excel Sheet Name Recognition - Both "Deals" and "Leads_Deals" Now Supported
- **Issue**: User uploaded Excel file with "Deals" sheet but code only recognized "Leads_Deals" - contacts imported but deals didn't
- **Root Cause**: Hard-coded sheet name check for "Leads_Deals" only in parseExcelFile method
- **Solution**: Updated Excel parser to accept BOTH "Deals" and "Leads_Deals" sheet names for maximum flexibility
- **Documentation Update**: Enhanced Excel import guide in Automation page with clearer format instructions, exact column names, and explanation that Organization ID is automatic
- **Files Changed**: server/services/excel.ts (parseExcelFile method), client/src/pages/automation.tsx (format guide)
- **User Impact**: Excel files with either "Deals" or "Leads_Deals" sheet names now work seamlessly

**2025-10-19**: Fixed Excel Import Feature - Data Now Saves Correctly
- **Critical Issue**: Excel imports were parsing successfully but NO data was being saved to database (contacts/deals/uploads stayed empty)
- **Root Cause**: Missing `organizationId` field when creating contacts and deals - database requires it but code wasn't providing it
- **Database Fix**: Added missing `organization_id` column to pipeline_uploads table (was causing 500 errors on Automation uploads)
- **Solution Implemented**:
  - Updated `excelService.importPipelineData()` to accept `organizationId` parameter
  - Modified all 3 import endpoints to pass organizationId from authenticated user
  - Updated storage interface signatures for `createContact` and `createDeal` to require organizationId
  - Fixed Automation upload endpoint (was missing authentication middleware and actual import logic)
  - Added comprehensive logging to track import progress
- **Files Changed**: server/services/excel.ts, server/routes.ts (3 endpoints), server/storage.ts
- **User Impact**: Excel imports now ACTUALLY WORK - contacts and deals appear in the system immediately after upload
- **Both Upload Locations Fixed**: Settings (simple import) and Automation (advanced with history) both now functional

**2025-10-19**: Fixed Import Excel Button in Settings
- **Issue**: Import Excel button in Settings > Data tab was not clickable or functional  
- **Solution**: Added complete file upload system with hidden file input, click handler, and mutation
- **Improvements**: File validation (.xlsx/.xls only), loading state, success/error toasts

**2025-10-18**: Implemented AI-Powered Knowledge Management with Document Upload
- **Document Upload Feature**: Added ability to upload TXT, MD, JSON, and PDF files (max 10MB) for automatic knowledge extraction
- **AI Auto-Fill**: OpenAI GPT-4 analyzes uploaded documents and automatically extracts title, content, category, and relevant tags
- **Database Fix**: Added missing `organization_id` column to knowledge_base table for multi-tenant support
- **Cache Invalidation Fix**: Fixed query cache invalidation to properly refresh knowledge list after saving new entries
- **Endpoints**: POST /api/knowledge-base/analyze-document for AI analysis, POST /api/knowledge-base/prompts for saving entries
- **User Experience**: Users can now upload documents instead of manually typing, making knowledge management significantly faster and easier
- **Testing**: Comprehensive e2e tests verify both manual entry and document upload workflows work correctly

**2025-10-18**: Fixed stuck button issue when creating contacts and deals
- **Issue**: Create button remained in "Creating..." state indefinitely, requiring page refresh to see created items
- **Root Cause**: Backend was blocking HTTP response while generating AI insights via OpenAI, causing frontend to wait indefinitely
- **Solution**: Moved AI insight generation to run asynchronously after sending immediate HTTP response (201 status)
- **Impact**: Contact and deal creation now completes instantly with proper UI feedback, while AI insights generate in the background
- **Technical Details**: Modified POST /api/contacts and POST /api/deals to send response immediately, then trigger AI analysis non-blocking

**2025-09-30**: Completed AI-powered Deal Document Management and Coaching System
- **Document Upload & Processing**: Implemented secure file upload system for deal-specific documents (.txt, .md, .json) with automatic text extraction and intelligent chunking (1000 chars with 200 overlap)
- **RAG-Based AI Coaching**: Built Retrieval-Augmented Generation engine using OpenAI embeddings (text-embedding-3-small) and GPT-4 for context-aware insights
- **AI Insight Categories**: System generates insights across 5 categories (strategy, next_steps, risks, opportunities, communication) with confidence scoring
- **Interactive Q&A**: Deal-specific question answering using semantic search over document chunks
- **Frontend Integration**: Created comprehensive DealDetailDialog component with 3 tabs (Documents, AI Insights, Ask AI) accessible from pipeline page
- **Database Schema**: Added 3 new tables (deal_documents, deal_document_chunks, deal_ai_suggestions) with multi-tenant isolation
- **Security**: Implemented RBAC enforcement and path traversal protection across all document endpoints

**2025-09-14**: Completed comprehensive Excel pipeline data integration and AI automation system setup
- **Excel Multi-Sheet Processing**: Successfully implemented processing for both Contacts and Leads_Deals sheets
- **Data Import Achievement**: Imported 314 real contacts with emails and 5 deals from user's B2B pipeline Excel file  
- **Sales Team Configuration**: Configured 7 sales team members (Ramesh Kumar, Priya Nair, Sunil Verma, Karthik Rao, Meera Jain, Anita Sharma, Ravi Iyer) with proper email addresses
- **AI Automation Rules**: Created and activated 3 automation rules running on cron schedules:
  - Daily Sales Activity Report (8 AM weekdays for all sales reps)
  - Weekly Sales Analytics Report (9 AM Mondays for manager)
  - Stale Lead Alert System (10 AM daily for inactive leads 7+ days)
- **Complete Integration**: AI agent now runs automation rules based on imported pipeline data with configured sales team members

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript for type safety and modern development
- **Routing**: Wouter for lightweight client-side routing
- **State Management**: TanStack Query (React Query) for server state management and caching
- **UI Framework**: Shadcn/ui components built on Radix UI primitives for accessible, composable components
- **Styling**: Tailwind CSS with CSS variables for theming and responsive design
- **Build Tool**: Vite for fast development and optimized production builds

## Backend Architecture
- **Runtime**: Node.js with Express.js framework for REST API endpoints
- **Language**: TypeScript with ES modules for modern JavaScript features
- **Database ORM**: Drizzle ORM for type-safe database operations
- **Database**: PostgreSQL with Neon serverless driver for scalable data storage
- **API Design**: RESTful endpoints organized by resource (contacts, deals, activities, insights)

## Data Storage Design
- **Schema**: Comprehensive relational schema including contacts, deals, activities, AI insights, email templates, and metrics
- **Behavioral Tracking**: JSON fields for storing behavioral data like email opens, website visits, and engagement metrics
- **Lead Scoring**: Built-in scoring system with engagement tracking and automated updates
- **Pipeline Management**: Deal stages with probability tracking and automated health monitoring

## AI Integration Architecture
- **AI Service**: OpenAI GPT-4 integration for generating insights, email templates, and lead scoring
- **Document Intelligence**: RAG-based document analysis with text-embedding-3-small for semantic search and GPT-4 for insight generation
- **Insight Generation**: Automated analysis of contact behavior patterns and sales opportunities
- **Email Automation**: AI-generated email templates based on contact context and sales stage
- **Lead Scoring**: Machine learning-powered scoring based on behavioral data and engagement patterns
- **Deal Coaching**: AI-powered document analysis providing strategic insights, risk assessment, and actionable recommendations

## Development & Deployment
- **Development**: Hot module replacement with Vite development server
- **Production Build**: ESBuild for server bundling and Vite for client optimization
- **Database Migration**: Drizzle Kit for schema management and migrations
- **Environment**: Replit-optimized with cartographer plugin for development insights

## Key Features
- **Dashboard**: Real-time metrics overview with CRM health scoring
- **Contact Management**: Comprehensive contact profiles with behavioral tracking
- **Pipeline Visualization**: Sales pipeline with stage-based deal tracking
- **AI Insights**: Automated opportunity identification and follow-up recommendations
- **Lead Scoring**: Dynamic scoring system with engagement-based calculations
- **Email Templates**: AI-generated email content based on contact context
- **Reports**: Performance analytics and pipeline health monitoring

# External Dependencies

## Database & Storage
- **Neon Database**: Serverless PostgreSQL database for scalable data storage
- **Drizzle ORM**: Type-safe database toolkit for schema management and queries

## AI & Machine Learning
- **OpenAI API**: GPT-5 integration for AI-powered insights, email generation, and contact analysis
- **Behavioral Analytics**: Custom scoring algorithms for lead qualification and engagement tracking

## UI & Styling
- **Radix UI**: Unstyled, accessible UI primitives for building design systems
- **Tailwind CSS**: Utility-first CSS framework for rapid UI development
- **Lucide React**: Modern icon library for consistent iconography

## Development Tools
- **TypeScript**: Static type checking for enhanced developer experience
- **Vite**: Modern build tool with fast hot module replacement
- **ESBuild**: Fast JavaScript bundler for production builds
- **TanStack Query**: Powerful data synchronization for server state management

## Deployment & Hosting
- **Replit**: Cloud-based development and hosting platform
- **Node.js**: JavaScript runtime for server-side execution
- **Express.js**: Web application framework for building REST APIs
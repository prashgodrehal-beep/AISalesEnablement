# Overview

This is an AI-powered Sales Enablement System designed to enhance sales processes through automated insights, lead scoring, contact analysis, and intelligent recommendations. It provides a comprehensive dashboard for sales teams to manage contacts, track pipeline health, and receive AI-generated insights to improve sales performance. The application aims to automate routine sales tasks, provide data-driven insights, and enable sales representatives to make informed decisions through AI-powered analytics and recommendations.

# User Preferences

Preferred communication style: Simple, everyday language.

# System Architecture

## Frontend Architecture
- **Framework**: React 18 with TypeScript
- **Routing**: Wouter
- **State Management**: TanStack Query (React Query)
- **UI Framework**: Shadcn/ui components built on Radix UI
- **Styling**: Tailwind CSS with CSS variables
- **Build Tool**: Vite

## Backend Architecture
- **Runtime**: Node.js with Express.js
- **Language**: TypeScript with ES modules
- **Database ORM**: Drizzle ORM
- **Database**: PostgreSQL with Neon serverless driver
- **API Design**: RESTful endpoints

## Data Storage Design
- **Schema**: Relational schema for contacts, deals, activities, AI insights, email templates, and metrics.
- **Behavioral Tracking**: JSON fields for engagement data.
- **Lead Scoring**: Built-in scoring system with automated updates.
- **Pipeline Management**: Deal stages with probability tracking.

## AI Integration Architecture
- **AI Service**: OpenAI GPT-4 for insights, email templates, and lead scoring.
- **Document Intelligence**: RAG-based analysis with OpenAI embeddings (text-embedding-3-small) and GPT-4.
- **Insight Generation**: Automated analysis of contact behavior and sales opportunities.
- **Email Automation**: AI-generated email templates.
- **Lead Scoring**: Machine learning-powered scoring.
- **Deal Coaching**: AI-powered document analysis for strategic insights, risks, and recommendations.

## Development & Deployment
- **Development**: Hot module replacement with Vite.
- **Production Build**: ESBuild for server, Vite for client.
- **Database Migration**: Drizzle Kit.
- **Environment**: Replit-optimized with cartographer plugin.

## Key Features
- **Dashboard**: Real-time metrics and CRM health.
- **Contact Management**: Comprehensive profiles with behavioral tracking.
- **Pipeline Visualization**: Stage-based deal tracking.
- **AI Insights**: Automated opportunity identification.
- **Lead Scoring**: Dynamic, engagement-based scoring.
- **Email Templates**: AI-generated content.
- **Reports**: Performance analytics and pipeline health.
- **Knowledge Management**: Document upload (TXT, MD, JSON, PDF, Excel) with AI analysis and categorization.
- **Team Management**: CRUD operations for sales team members.
- **Excel Import**: Robust import of Contacts and Deals with validation, duplicate handling, and flexible column/sheet name recognition.

# External Dependencies

## Database & Storage
- **Neon Database**: Serverless PostgreSQL.
- **Drizzle ORM**: Type-safe database toolkit.

## AI & Machine Learning
- **OpenAI API**: GPT-4 integration.
- **Behavioral Analytics**: Custom scoring algorithms.

## UI & Styling
- **Radix UI**: Unstyled, accessible UI primitives.
- **Tailwind CSS**: Utility-first CSS framework.
- **Lucide React**: Icon library.

## Development Tools
- **TypeScript**: Static type checking.
- **Vite**: Modern build tool.
- **ESBuild**: Fast JavaScript bundler.
- **TanStack Query**: Data synchronization for server state.

## Deployment & Hosting
- **Replit**: Cloud-based development and hosting.
- **Node.js**: JavaScript runtime.
- **Express.js**: Web application framework.
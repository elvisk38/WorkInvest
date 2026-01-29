# WorkInvest - Digital Gig Economy Platform

## Overview

WorkInvest is a digital gig economy platform connecting job seekers with employers. The platform enables employers to post short-term digital tasks (data entry, content writing, field work) while job seekers can browse, apply, and get paid via integrated M-Pesa wallet functionality. Built as a full-stack TypeScript application with a modern glassmorphism UI design.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: React 18 with TypeScript, using Vite as the build tool
- **Routing**: Wouter (lightweight React router)
- **State Management**: TanStack Query (React Query) for server state, with custom hooks for data fetching
- **UI Components**: shadcn/ui component library built on Radix UI primitives
- **Styling**: Tailwind CSS with custom glassmorphism design system (backdrop-blur effects, glass cards)
- **Animations**: Framer Motion for page transitions and interactive elements
- **Forms**: React Hook Form with Zod validation

### Backend Architecture
- **Runtime**: Node.js with Express 5
- **Language**: TypeScript (ESM modules)
- **Authentication**: Passport.js with local strategy, session-based auth using express-session
- **Session Storage**: PostgreSQL via connect-pg-simple
- **API Pattern**: RESTful endpoints defined in shared/routes.ts with Zod schemas for request/response validation

### Data Storage
- **Database**: PostgreSQL
- **ORM**: Drizzle ORM with drizzle-zod for schema-to-validation integration
- **Schema Location**: shared/schema.ts (shared between frontend and backend)
- **Migrations**: Drizzle Kit with migrations output to ./migrations

### Key Data Models
- **Users**: Supports roles (seeker, employer, admin) with M-Pesa phone integration
- **Jobs**: Posted by employers with categories, job types (casual/professional/contract), budgets, status workflow (open → assigned → submitted → approved/rejected → completed → paid)
  - `assignedSeekerId`: Tracks which seeker is assigned to the job
  - `jobType`: casual (CV optional), professional/contract (CV required)
  - `isPaid`, `paidAt`, `paidAmount`: Payment tracking fields
- **Applications**: Modern application form with comprehensive fields:
  - coverLetter, phoneNumber, experience, skills, availability, expectedRate, portfolioUrl, cvUrl
  - CV is optional for casual jobs but mandatory for professional/contract jobs
- **Wallets**: Each user has a wallet for tracking earnings/payments
- **Transactions**: Deposit/withdrawal/payment records with types (deposit, withdrawal, payment_in, payment_out)
- **Notifications**: In-app notification system

### Job Workflow
1. **Employer posts job** → Status: `open`
2. **Seekers apply** → Application status: `pending`
3. **Employer assigns job** → Job status: `assigned`, Application status: `approved`
4. **Seeker submits work** → Job status: `submitted`
5. **Employer reviews** → Job status: `approved` or `rejected`
6. **Employer pays** → Money transfers from employer wallet to seeker wallet, Job status: `paid`/`completed`

### Payment Flow (Employer → Seeker)
- When employer approves work and processes payment:
  1. System checks employer has sufficient wallet balance
  2. Deducts amount from employer wallet (payment_out transaction)
  3. Credits amount to seeker wallet (payment_in transaction)
  4. Updates job with payment details (isPaid, paidAt, paidAmount)
  5. Sends notification to seeker about payment received

### Authentication Flow
- Password hashing using Node.js crypto (scrypt)
- Session cookies with 7-day expiration
- Password reset tokens stored in database
- Protected routes on frontend check auth state via /api/auth/me endpoint
- Separate admin login portal at /admin-login for super admin access

### Security Features
- **Rate Limiting**: Login (10/15min), registration (5/hour), password reset (3/hour)
- **Input Validation**: Server-side validation for username format, email, Kenyan phone numbers
- **Password Strength**: Real-time visual indicator with strength requirements
- **Database Indexes**: Added on high-traffic columns (users, jobs, applications, transactions)
- **Super Admin**: Separate authentication with username "superadmin"

### API Structure
All API routes defined in shared/routes.ts with:
- Type-safe route definitions including path, method, input schema, and response schemas
- buildUrl helper for parameterized routes
- Consistent error response schemas

### Build System
- Development: tsx for TypeScript execution, Vite dev server with HMR
- Production: esbuild bundles server to dist/index.cjs, Vite builds client to dist/public
- Static serving in production via Express

## External Dependencies

### Database
- **PostgreSQL**: Primary database, connection via DATABASE_URL environment variable
- **Drizzle ORM**: Schema management and queries
- **connect-pg-simple**: Session storage in PostgreSQL

### Payment Integration
- **M-Pesa**: Wallet deposit/withdrawal simulates STK push via /api/wallet endpoints (phone number based)

### UI Framework Dependencies
- **Radix UI**: Full suite of accessible primitives (dialog, dropdown, tabs, etc.)
- **Tailwind CSS**: Utility-first styling with custom design tokens
- **Framer Motion**: Animation library for glassmorphism effects
- **Recharts**: Data visualization for earnings/wallet charts
- **Lucide React**: Icon library

### Development Tools
- **Vite**: Frontend build tool with React plugin
- **Replit plugins**: Runtime error overlay, cartographer, dev banner (development only)
- **TypeScript**: Strict mode enabled, path aliases configured (@/, @shared/)
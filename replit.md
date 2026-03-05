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
  - `allocationFeePaid`, `allocationFeePaidAt`: Tracks if seeker paid the 100 KES allocation fee to start working
  - Allocation fee can be paid via wallet balance OR Paystack inline popup (M-Pesa, card, bank)
- **Wallets**: Each user has a wallet for tracking earnings/payments
- **Transactions**: Deposit/withdrawal/payment records with types (deposit, withdrawal, payment_in, payment_out)
- **Notifications**: In-app notification system

### Job Workflow
1. **Employer posts job** → Status: `open`
2. **Seekers apply** → Application status: `pending`
3. **Employer assigns job** → Job status: `assigned`, Application status: `approved`
4. **Seeker pays allocation fee** → KES 100 from seeker wallet to platform wallet (required to start work)
5. **Seeker submits work** → Job status: `submitted`
6. **Employer reviews** → Job status: `approved` or `rejected`
7. **Employer pays** → Money transfers from employer wallet to seeker wallet, Job status: `paid`/`completed`

### Payment Flow (Escrow-Based)

#### Wallet Types
- **User Wallets**: Personal wallets for seekers and employers
- **Escrow Wallets**: Per-job escrow holding funds until work completion
- **Platform Wallet**: Collects commission fees (10% default, configurable)

#### Wallet Deposit Flow (Paystack Inline Integration)
1. **User clicks Deposit** → Enters amount, clicks "Pay via Paystack"
2. **Server initializes Paystack transaction** → Creates pending transaction record, returns accessCode
3. **Paystack Inline popup opens** → SDK loaded from `js.paystack.co/v1/inline.js`, popup opens on same page (no redirect)
4. **User pays in popup** → M-Pesa, card, or bank transfer
5. **Popup callback fires** → Frontend calls `/api/wallet/verify-deposit` with reference
6. **Server verifies with Paystack API** → Checks idempotency, credits wallet atomically
7. **Webhook backup** → `/api/paystack/webhook` handles `charge.success` events with raw body HMAC verification
- **Public Key Endpoint**: GET `/api/paystack/public-key` returns the public key to frontend for Paystack Inline SDK
- **Key Source**: Paystack keys read from DB `platformConfig` table first, falling back to environment variables (PAYSTACK_SECRET_KEY, PAYSTACK_PUBLIC_KEY). Keys cached for 60s per key type.
- **Admin Key Management**: Admin can view/update Paystack API keys from Admin Portal → Settings tab. Keys stored in `platformConfig` override env vars. GET `/api/admin/settings/paystack` returns masked keys + status, PUT updates keys and clears cache.

#### Escrow Funding Flow (Pesapal Integration)
1. **Employer posts job** → System creates escrow wallet for job
2. **Employer funds escrow** → Pesapal order created with job budget
3. **Pesapal IPN received** → System verifies via Transaction Status API:
   - Validates order reference matches escrow funding record
   - Validates paid amount >= expected escrow amount
   - Checks idempotency (prevents double-crediting)
4. **On verified payment** → Credits escrow wallet with amount

#### Payment Release Flow
When employer approves work and releases payment:
1. **Atomic transaction** with row locking (FOR UPDATE)
2. **Ledger-first**: All transaction records created before balance updates
3. **Platform fee deducted** (PLATFORM_FEE_PERCENT, default 10%)
4. **Seeker receives** remaining amount (90% of escrow)
5. **Job marked as paid** with payment details

#### M-Pesa Withdrawal Flow (Daraja B2C)
1. **Seeker requests withdrawal** → Balance frozen immediately
2. **Admin processes request** → M-Pesa B2C payment initiated
3. **M-Pesa callback received**:
   - Validates conversation ID matches request
   - Checks idempotency (prevents double-processing)
   - On success: deducts frozen balance, creates transaction
   - On failure: unfreezes balance, notifies user

#### Refund Flow
- For cancelled/rejected jobs, escrow funds returned to employer wallet
- Uses same atomic transfer mechanism with ledger records

#### Withdrawal Limits
- Minimum: KES 100 (configurable via MIN_WITHDRAWAL_AMOUNT)
- Maximum: KES 150,000 (configurable via MAX_WITHDRAWAL_AMOUNT)
- Escrow wallets blocked from direct withdrawals

### Legacy Payment Flow (Direct Transfer)
- Still available for backward compatibility
- Transfers directly from employer wallet to seeker wallet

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
- **Pesapal**: Escrow funding via IPN callbacks, verified through Transaction Status API
- **M-Pesa Daraja B2C**: Job seeker withdrawals with balance freezing and callback handling
- **Environment Variables Required**:
  - PESAPAL_CONSUMER_KEY, PESAPAL_CONSUMER_SECRET
  - MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_INITIATOR_NAME, MPESA_SECURITY_CREDENTIAL, MPESA_SHORTCODE
  - APP_URL (for callback URLs)

### UI Framework Dependencies
- **Radix UI**: Full suite of accessible primitives (dialog, dropdown, tabs, etc.)
- **Tailwind CSS**: Utility-first styling with custom design tokens
- **Framer Motion**: Animation library for glassmorphism effects
- **Recharts**: Data visualization for earnings/wallet charts
- **Lucide React**: Icon library

### Public Pages
- **Auth Page** (`/`, `/auth`): Split-screen login/register with animated tabs, glassmorphism design
- **Become a Member** (`/become-member`): Marketing landing page with hero, stats, benefits, how-it-works, pricing plans, testimonials, and CTA sections. Uses framer-motion scroll animations.
- **Admin Login** (`/admin-login`): Separate admin authentication portal
- **Reset Password** (`/reset-password`): Password recovery flow

### SEO Implementation
- **react-helmet-async**: Dynamic meta tag management per page
- **SEO Component**: Reusable component at `client/src/components/SEO.tsx`
- **Open Graph Tags**: Facebook/LinkedIn sharing optimization
- **Twitter Card Tags**: Twitter sharing optimization
- **JSON-LD Structured Data**: Job posting schema for Google rich results
- **Organization Schema**: Global organization data for search engines

### Development Tools
- **Vite**: Frontend build tool with React plugin
- **Replit plugins**: Runtime error overlay, cartographer, dev banner (development only)
- **TypeScript**: Strict mode enabled, path aliases configured (@/, @shared/)
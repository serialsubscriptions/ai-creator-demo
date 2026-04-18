# AI Startup Advisor

A Next.js application that demonstrates a clean integration with the **[Serial Subscriptions Platform](https://serialsubscriptions.com/)** (also referenced as SSI Platform Integration). This application provides an AI-powered conversational interface for creating and refining brand messaging, showcasing how to build a multi-tenant SaaS application with subscription management, usage tracking, and role-based access control.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fserialsubscriptions%2Fai-creator-demo&env=DATABASE_URL,OPENAI_API_KEY,SSI_STORAGE_BACKEND,SSI_STORAGE_URL,SSI_COOKIE_DOMAIN,SSI_STORAGE_CONTAINER&envDefaults=%7B%22SSI_STORAGE_BACKEND%22%3A%22redis%22%2C%22SSI_STORAGE_URL%22%3A%22redis%3A%2F%2F%3AREDIS-PASSWORD%40REDIS-HOST%3A6379%2F0%22%2C%22SSI_COOKIE_DOMAIN%22%3A%22YOUR-SUBDOMAIN.cerealstack.com%22%2C%22SSI_STORAGE_CONTAINER%22%3A%22YOUR-SUBDOMAIN%22%7D&integration-ids=oac_4nMvFhFSbAGAK6MU5mUFFILs,oac_4nMvFhFSbAGAK6MU5mUFFILs)

## Overview

This demonstration application showcases:

- **Serial Subscriptions Platform Integration**: A clean, production-ready example of integrating with the [Serial Subscriptions Platform](https://serialsubscriptions.com/) for multi-tenant organizations, user management, role-based permissions, usage tracking, payment processing, and subscription management
- **Multi-Phase Conversational AI**: An intelligent chat interface that guides users through collecting brand information, target audience details, and generating brand descriptions using large language models
- **Production-Ready Deployment**: Designed for easy deployment with PostgreSQL database and scalable with Redis integration
- **Multi-Tenant Architecture**: Supports multiple organizations with multiple users per organization, each with appropriate role-based permissions

The application demonstrates how to build a SaaS product that leverages the Serial Subscriptions Platform for all subscription, billing, and access control needs, allowing developers to focus on their core application logic.

## Key Features

### Serial Subscriptions Platform Integration
- **Multi-Tenant Organizations**: Full support for multiple organizations with isolated data and resources
- **Role-Based Access Control**: User roles and permissions managed by the Serial Subscriptions Platform
- **Usage Tracking**: Built-in usage tracking and analytics provided by the platform
- **Payment Integration**: Subscription and billing management handled by the platform
- **Session Management**: Secure session-based authentication and authorization

### Application Features
- **Conversational AI Interface**: Multi-phase chat workflow powered by LangChain and OpenAI
- **Brand Management**: Create, read, update, and delete brands with associated target audiences
- **Per-Brand Usage Tracking**: Chat API endpoints are gated by both authorization and brand ID, enabling per-brand usage tracking and analytics that integrate with the Serial Subscriptions Platform
- **Real-Time Streaming**: Responsive chat experience with streaming AI responses

## Technology Stack

- **Framework**: Next.js 15 with App Router
- **AI/LLM**: LangChain.js, OpenAI (GPT-4o-mini)
- **UI**: React 18, Tailwind CSS
- **Database**: PostgreSQL with Prisma ORM
- **Platform Integration**: [Serial Subscriptions Platform](https://serialsubscriptions.com/) (SSI Platform Integration) for authentication, authorization, usage tracking, payments, and subscription management
- **Scalability**: Can be enhanced with Redis integration for production scaling

## Project Structure

```
app/
├── brand-messaging-demo/    # Main Next.js application
│   ├── app/                 # Application routes and components
│   ├── prisma/              # Database schema and migrations
│   └── components/          # Reusable React components
└── docs/                    # Additional documentation
```

## Environment Variables

The following environment variables are required for the application to function:

### Serial Subscriptions Platform Configuration

- **`SSI_STORAGE_BACKEND`** (default: `redis`) - Storage backend type for session management. Used by the Serial Subscriptions Platform SDK to store session data.
- **`SSI_STORAGE_URL`** - Connection URL for the storage backend (e.g., Redis connection string). Required when using Redis or other external storage backends.
- **`SSI_STORAGE_SSL`** (default: `true`) - Whether to use SSL/TLS for storage backend connections. Set to `true` for secure connections, `false` for local development without SSL.
- **`SSI_CLIENT_SECRET`** - Client secret for your application registered with the Serial Subscriptions Platform. Used for authentication and authorization with the platform.

### AI/LLM Configuration

- **`OPENAI_API_KEY`** - API key for OpenAI. Used by the LangChain integration to power the conversational AI interface for brand messaging generation.

### Database Configuration

- **`DATABASE_URL`** - PostgreSQL database connection string for Prisma. Must be a valid PostgreSQL connection URL (e.g., `postgresql://user:password@host:port/database`).

## Getting Started

See the [detailed documentation](./docs/) for:
- API usage examples
- Database schema information
- LangChain architecture details
- CRUD backend examples

## Security & Authorization

The application leverages the Serial Subscriptions Platform for comprehensive security and access control:

- **Session-based authentication** via Serial Subscriptions Platform integration
- **Multi-tenant isolation** ensuring organizations can only access their own data
- **Role-based access control** with user roles and permissions managed by the platform
- **Brand-scoped access**: The chat API endpoint requires both valid authorization and a brand ID, ensuring that usage can be tracked and attributed on a per-brand basis for accurate billing and analytics

## Documentation

For detailed information about specific aspects of the application, please refer to the documentation in the `docs/` directory:

- `API_USAGE_EXAMPLE.md` - API endpoint usage examples
- `CRUD-BACKEND-EXAMPLE.md` - Backend CRUD operation patterns
- `DATABASE_TABLES.md` - Database schema documentation
- `LANGCHAIN-ARCHITECTURE.md` - AI workflow architecture details

## License

[Add your license information here]


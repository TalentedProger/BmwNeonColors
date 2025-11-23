# BMW Preloader Experience

## Overview

This is a full-stack web application featuring a BMW-themed 3D preloader animation. The project showcases a modern, minimalist preloader with a rotating BMW car model, particle smoke effects, and a circular progress indicator. Built with React, Three.js, and Express, it demonstrates advanced 3D graphics rendering in the browser with smooth animations powered by GSAP.

The application serves as a loading experience before transitioning to the main content, emphasizing visual polish and performance.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture

**Framework**: React 18 with TypeScript
- **Build Tool**: Vite with custom configuration for client-side rendering
- **UI Component Library**: Extensive use of Radix UI primitives with shadcn/ui components
- **Styling**: TailwindCSS with custom theme configuration and PostCSS processing
- **3D Graphics**: Three.js for WebGL rendering with React Three Fiber integration

**Key Design Decisions**:
- **Component-based structure**: Modular UI components stored in `client/src/components/ui/`
- **3D Preloader**: Custom `Preloader.tsx` component handles the entire BMW loading animation sequence
- **State Management**: Zustand stores for game state (`useGame`) and audio control (`useAudio`)
- **Type Safety**: Full TypeScript coverage with strict compiler options
- **Path Aliases**: Clean imports using `@/` for client source and `@shared/` for shared code

**Preloader Implementation**:
- Three.js scene with perspective camera
- OBJLoader for loading 3D car model
- Particle system for smoke effects using THREE.Points
- GSAP for smooth animations and transitions
- BMW brand color scheme (#0066B1 blue, #0B0B0D dark background)
- Progress visualization with 36 vertical strokes appearing in sequence
- Circular car rotation animation at 5-unit radius

### Backend Architecture

**Framework**: Express.js with TypeScript
- **Runtime**: Node.js with ES modules
- **Development Server**: tsx for hot-reloading during development
- **Production Build**: esbuild for bundling server code

**Key Design Decisions**:
- **Dual Server Modes**: Separate entry points for development (`index-dev.ts`) and production (`index-prod.ts`)
- **Development**: Vite middleware integration for HMR and live reloading
- **Production**: Static file serving from pre-built dist directory
- **Session Storage**: In-memory storage with interface-based design (`IStorage`) for easy database migration
- **Logging**: Custom logging middleware with timestamp formatting and request/response tracking
- **API Structure**: Routes prefixed with `/api` for clear separation from static content

### Data Storage

**Current Implementation**: In-memory storage (`MemStorage` class)
- User storage with auto-incrementing IDs
- Map-based data structure for fast lookups
- Implements `IStorage` interface for consistency

**Database Schema** (Drizzle ORM - PostgreSQL ready):
- **Users table**: `id` (serial primary key), `username` (unique text), `password` (text)
- Zod validation schemas for type-safe insertions
- Migration support configured via Drizzle Kit

**Design Rationale**:
- Interface abstraction allows seamless transition from memory to PostgreSQL
- Drizzle ORM provides type-safe database operations
- Schema co-located with validation using Zod for single source of truth

### External Dependencies

**Database**:
- **Neon Serverless PostgreSQL**: Configured via `@neondatabase/serverless` driver
- Connection via `DATABASE_URL` environment variable
- Drizzle ORM for schema management and migrations

**3D Graphics & Animation**:
- **Three.js**: Core WebGL rendering library
- **@react-three/fiber**: React renderer for Three.js
- **@react-three/drei**: Helper utilities and abstractions
- **@react-three/postprocessing**: Visual effects pipeline
- **GSAP**: High-performance animation library
- **vite-plugin-glsl**: GLSL shader support in Vite

**UI Component Libraries**:
- **Radix UI**: Comprehensive collection of unstyled, accessible components (30+ primitives)
- **TailwindCSS**: Utility-first CSS framework
- **class-variance-authority**: Type-safe variant management
- **cmdk**: Command palette component
- **Lucide React**: Icon library

**State Management & Data Fetching**:
- **Zustand**: Lightweight state management with middleware support
- **TanStack Query**: Server state management and caching
- **zustand/middleware**: Subscription-based state updates

**Development Tools**:
- **TypeScript**: Static typing across frontend and backend
- **Vite**: Fast build tool with HMR
- **esbuild**: Production bundler for server code
- **tsx**: TypeScript execution for development
- **@replit/vite-plugin-runtime-error-modal**: Enhanced error reporting

**Fonts & Typography**:
- **@fontsource/inter**: Self-hosted Inter font family

**Session Management**:
- **connect-pg-simple**: PostgreSQL session store for Express
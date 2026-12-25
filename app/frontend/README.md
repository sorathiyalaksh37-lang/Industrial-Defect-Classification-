# Industrial Defect Classification - Frontend

React + TypeScript + Vite + Tailwind CSS 4 frontend application for industrial anomaly detection and localization.

## Phase 6 Development Status

- ✅ **Step 6.1:** Frontend Architecture and Environment Audit (Complete)
- ✅ **Step 6.2:** Frontend Project Initialization and Base Configuration (Complete)
- ⏳ **Step 6.3:** API Client Implementation (Pending)
- ⏳ **Step 6.4:** Core Components (Pending)
- ⏳ **Step 6.5:** Pages & Routing (Pending)
- ⏳ **Step 6.6:** Integration & Testing (Pending)
- ⏳ **Step 6.7:** Polish & Documentation (Pending)

## Technology Stack

| Component | Version | Purpose |
| :--- | :--- | :--- |
| React | 19.3.1 | UI framework |
| Vite | 8.4.6 | Build tool and dev server |
| TypeScript | 7.1.2 | Type-safe development |
| Tailwind CSS | 4.3.5 | Utility-first styling |
| Axios | 1.23.0 | HTTP client |
| React Router | 7.18.8 | Client-side routing |
| Recharts | 3.11.3 | Data visualization |
| Lucide React | 1.96.0 | Icon library |

## Project Structure

```
app/frontend/
├── public/                   # Static assets
├── src/
│   ├── api/                  # Backend API client
│   │   └── client.ts         # Centralized Axios instance
│   ├── components/           # Reusable UI components
│   │   ├── common/           # Generic reusable components
│   │   ├── layout/           # Layout components
│   │   ├── inspection/       # Inspection-specific components
│   │   └── dashboard/        # Dashboard-specific components
│   ├── hooks/                # Custom React hooks
│   ├── pages/                # Page components
│   ├── types/                # TypeScript interfaces
│   ├── utils/                # Utility functions
│   ├── config/               # Frontend configuration
│   │   └── constants.ts      # API config and constants
│   ├── App.tsx               # Root component
│   ├── main.tsx              # Entry point
│   └── index.css             # Global styles + Tailwind
├── .env.example              # Environment variable template
├── .env.development          # Development configuration (gitignored)
├── package.json              # Dependencies and scripts
├── tsconfig.json             # TypeScript configuration
├── tsconfig.app.json         # TypeScript app configuration
├── tsconfig.node.json        # TypeScript node configuration
├── vite.config.ts            # Vite configuration
└── README.md                 # This file
```

## Setup Instructions

### Prerequisites

- Node.js v25.4.0 or compatible
- npm v11.7.0 or compatible
- Backend API running on `http://127.0.0.1:8000`

### Installation

```bash
cd app/frontend
npm install
```

### Environment Configuration

Copy `.env.example` to `.env.development` and configure:

```bash
cp .env.example .env.development
```

Edit `.env.development`:

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_API_TIMEOUT_MS=30000
VITE_MAX_UPLOAD_SIZE_MB=10
VITE_MAX_BATCH_SIZE=16
```

### Backend CORS Configuration

The backend must be configured to allow requests from the frontend origin.

Add to project root `.env`:

```env
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173
```

Restart the backend server after modifying `.env`.

## Development

### Start Development Server

```bash
npm run dev
```

The application will be available at `http://localhost:5173/`

Hot Module Replacement (HMR) is enabled for instant updates during development.

### Type Checking

```bash
npm run build
```

TypeScript compilation is performed before building.

### Linting

```bash
npm run lint
```

Uses Oxlint for fast code linting.

## Production Build

```bash
npm run build
```

Builds the application for production in the `dist/` directory.

### Preview Production Build

```bash
npm run preview
```

Preview the production build locally.

## Backend API Integration

The frontend communicates with the FastAPI backend using:

- **Base URL:** Configured via `VITE_API_BASE_URL`
- **Endpoints:**
  - `GET /health` — Backend health check
  - `GET /categories` — List supported categories
  - `POST /predict` — Single-image inspection
  - `POST /predict/batch` — Batch inspection

All API calls use the centralized Axios client in `src/api/client.ts`.

## Development Workflow

1. Start backend server: `uvicorn app.backend.main:app --host 127.0.0.1 --port 8000`
2. Configure backend CORS in root `.env`
3. Start frontend dev server: `npm run dev`
4. Access application at `http://localhost:5173/`
5. Make changes and see instant updates via HMR

## Phase 6 - Step 6.2 Deliverables

✅ **Completed:**
- React 19.3.1 + Vite 8.4.6 + TypeScript 7.1.2 initialization
- Tailwind CSS 4.3.5 configured with Vite plugin
- Runtime dependencies installed (axios, react-router-dom, recharts, lucide-react)
- Folder structure created following Phase 6.1 architecture
- Centralized Axios client with error handling
- Environment variable configuration (.env.example, .env.development)
- Global styles with Tailwind CSS 4
- Temporary verification UI displaying configuration
- TypeScript compilation verified (no errors)
- Production build successful
- Development server running and accessible

## Next Steps

**Phase 6 - Step 6.3:** API Client Implementation
- Create TypeScript interfaces for all backend API responses
- Implement API methods: `getHealth()`, `getCategories()`, `predict()`, `predictBatch()`
- Add error handling and retry logic
- Write API client unit tests

## Documentation References

- Phase 6.1 Audit: `../../docs/phase6/PHASE6_FRONTEND_ARCHITECTURE_AUDIT.md`
- Backend API: `../../docs/phase5/PHASE5_FINAL_BACKEND_DOCUMENTATION.md`
- Backend Handoff: `../../docs/phase5/PHASE5_FINAL_HANDOFF_REPORT.md`

## License

Internal project - Industrial Defect Classification (MVTec AD)

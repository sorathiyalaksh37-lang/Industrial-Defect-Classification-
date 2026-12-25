# Phase 6 – Step 6.1: Frontend Architecture and Environment Audit

> **Status:** Step 6.1 Complete — Architecture audit, technology stack recommendation, and integration analysis prepared. No implementation or package installation performed.

---

## 1. Executive Summary

This document presents a comprehensive audit of the existing project environment, recommended frontend technology stack, proposed architecture, and backend integration strategy for Phase 6 of the Industrial Defect Classification project.

**Key Findings:**
- Phase 5 backend is complete with 4 working endpoints and 62 passing tests
- No existing frontend implementation exists (`app/frontend/` does not exist)
- Node.js v25.4.0 and npm v11.7.0 are available and compatible
- Backend CORS is opt-in and requires explicit origin configuration
- All 4 backend endpoints are fully documented and verified

**Recommendation:** Proceed with React + Vite + TypeScript + Tailwind CSS stack for a modern, maintainable industrial SaaS dashboard.

---

## 2. Existing Project Environment Audit

### 2.1 Project Structure (Verified)

```
Industrial-Defect-Classification--1/
├── app/
│   └── backend/              ✅ Complete (Phase 5)
│       ├── __init__.py
│       ├── config.py
│       ├── inference.py
│       ├── main.py
│       ├── memory_bank_manager.py
│       ├── model_manager.py
│       ├── preprocessing.py
│       ├── schemas.py
│       ├── serializer.py
│       └── routes/
│           ├── __init__.py
│           ├── health.py
│           ├── categories.py
│           └── predictions.py
├── docs/
│   └── phase5/               ✅ 15 documentation files
├── notebooks/                ✅ Phase 1-4 complete
├── tests/
│   └── phase5/               ✅ 62 passing tests
├── requirements.txt          ✅ ML dependencies
├── requirements-backend.txt  ✅ FastAPI dependencies
├── .env.example              ✅ Configuration template
└── README.md                 ✅ Project overview
```

### 2.2 Frontend Environment Status

**Findings:**
- ❌ `app/frontend/` directory does not exist
- ❌ No `package.json` or frontend dependencies
- ❌ No React, Vite, or TypeScript configuration
- ❌ No Tailwind CSS configuration
- ✅ Node.js **v25.4.0** installed and compatible
- ✅ npm **v11.7.0** installed and compatible

**Conclusion:** Clean slate for frontend implementation. No existing work to preserve.

### 2.3 Backend Environment Status (Phase 5)

**Verified Backend Implementation:**
- Python 3.13.9 running in `.venv`
- FastAPI 0.168.4 application fully functional
- 4 endpoints implemented and tested:
  - `GET /health`
  - `GET /categories`
  - `POST /predict`
  - `POST /predict/batch`
- 15 MVTec AD categories supported (10 objects + 5 textures)
- 3 calibration methods available
- 2 post-processing methods available
- Base64 PNG heatmap/mask visualization
- Comprehensive error handling with structured `ErrorResponse`
- Thread-safe lazy loading of model and memory banks

**Backend Server Configuration:**
- Default URL: `http://127.0.0.1:8000`
- CORS: Disabled by default, requires explicit origin configuration via `IDC_CORS_ALLOW_ORIGINS`
- Swagger UI: `http://127.0.0.1:8000/docs`
- ReDoc: `http://127.0.0.1:8000/redoc`

---

## 3. Recommended Frontend Technology Stack

### 3.1 Core Framework: React 18+

**Rationale:**
- Industry-standard component-based UI library
- Excellent TypeScript support
- Large ecosystem of compatible libraries
- Strong community and documentation
- Familiar to most frontend developers
- Efficient virtual DOM for real-time updates

**Use Cases:**
- Real-time inspection result updates
- Interactive anomaly visualization controls
- Reusable dashboard components
- State management for inspection history

### 3.2 Build Tool: Vite 6+

**Rationale:**
- Lightning-fast development server with HMR (Hot Module Replacement)
- Optimized production builds with Rollup
- Native ES modules support
- Superior performance compared to Webpack/CRA
- Official React + TypeScript template available
- Minimal configuration required

**Benefits:**
- Sub-second dev server startup
- Instant HMR for rapid development
- Optimized code splitting for production
- Built-in TypeScript and JSX support

### 3.3 Language: TypeScript 5+

**Rationale:**
- Type safety for backend API integration
- Compile-time error detection
- Enhanced IDE autocomplete and refactoring
- Self-documenting interfaces for API responses
- Prevents runtime type errors in production
- Better maintainability for multi-step inspection workflows

**Critical Use Cases:**
- Strong typing for `PredictionResponse` and `BatchPredictionResponse`
- Type-safe API client methods
- Form state validation
- Component prop validation

### 3.4 Styling: Tailwind CSS 4+

**Rationale:**
- Utility-first CSS for rapid UI development
- Consistent design system out of the box
- No CSS naming conflicts
- Excellent responsive design support
- PurgeCSS integration for minimal bundle size
- Professional industrial dashboard aesthetics

**Use Cases:**
- Responsive grid layouts for image galleries
- Professional status indicators (normal/anomalous/uncalibrated)
- Consistent spacing and typography
- Dark/light theme support (future)

### 3.5 HTTP Client: Axios 1+

**Rationale:**
- Superior `multipart/form-data` handling for image uploads
- Automatic JSON serialization/deserialization
- Request/response interceptors for error handling
- Progress tracking for batch uploads
- Better error messages than native `fetch`
- Cancel token support for long-running requests

**Critical Use Cases:**
- `FormData` construction for `/predict` and `/predict/batch`
- Base64 PNG decoding for heatmaps/masks
- Centralized error handling
- Upload progress indicators

### 3.6 Routing: React Router 7+

**Rationale:**
- Declarative client-side routing
- Code splitting by route
- URL-based navigation for dashboard sections
- Preserves browser history for inspection results

**Planned Routes:**
- `/` — Dashboard overview
- `/inspect/single` — Single-image inspection
- `/inspect/batch` — Batch inspection
- `/history` — Inspection history (future)
- `/settings` — Configuration (future)

### 3.7 Charts: Recharts 2+

**Rationale:**
- React-native chart library
- Responsive and customizable
- Excellent for anomaly score visualization
- Line/bar/area charts for threshold comparison
- Built on D3 primitives

**Use Cases:**
- Anomaly score timeline
- Threshold visualization (image vs pixel)
- Batch result distribution
- Category statistics

### 3.8 Icons: Lucide React 0.4+

**Rationale:**
- Modern, clean icon set
- Tree-shakable (only imports used icons)
- Consistent styling with Tailwind
- Industrial/technical aesthetic

**Use Cases:**
- Upload indicators
- Status badges (success/warning/error)
- Navigation icons
- Action buttons (download, refresh)

---

## 4. Proposed Frontend Architecture

### 4.1 Directory Structure

```
app/frontend/
├── public/                   # Static assets
│   └── favicon.ico
├── src/
│   ├── api/                  # Backend API client
│   │   ├── client.ts         # Axios instance + config
│   │   ├── health.ts         # GET /health
│   │   ├── categories.ts     # GET /categories
│   │   └── predictions.ts    # POST /predict, /predict/batch
│   ├── components/           # Reusable UI components
│   │   ├── common/           # Generic reusable components
│   │   │   ├── Button.tsx
│   │   │   ├── Card.tsx
│   │   │   ├── Badge.tsx
│   │   │   ├── Spinner.tsx
│   │   │   └── ErrorMessage.tsx
│   │   ├── layout/           # Layout components
│   │   │   ├── Header.tsx
│   │   │   ├── Sidebar.tsx
│   │   │   └── Layout.tsx
│   │   ├── inspection/       # Inspection-specific components
│   │   │   ├── ImageUploader.tsx
│   │   │   ├── CategorySelector.tsx
│   │   │   ├── CalibrationSelector.tsx
│   │   │   ├── InspectionForm.tsx
│   │   │   ├── ResultCard.tsx
│   │   │   ├── AnomalyVisualization.tsx
│   │   │   ├── HeatmapDisplay.tsx
│   │   │   └── BatchResultsTable.tsx
│   │   └── dashboard/        # Dashboard-specific components
│   │       ├── HealthStatus.tsx
│   │       ├── SystemInfo.tsx
│   │       └── QuickStats.tsx
│   ├── hooks/                # Custom React hooks
│   │   ├── useBackendHealth.ts
│   │   ├── useCategories.ts
│   │   ├── usePrediction.ts
│   │   └── useBatchPrediction.ts
│   ├── pages/                # Page components
│   │   ├── Dashboard.tsx
│   │   ├── SingleInspection.tsx
│   │   └── BatchInspection.tsx
│   ├── types/                # TypeScript interfaces
│   │   ├── api.ts            # API request/response types
│   │   ├── common.ts         # Shared types
│   │   └── index.ts          # Type exports
│   ├── utils/                # Utility functions
│   │   ├── formatters.ts     # Number/date formatting
│   │   ├── validators.ts     # Input validation
│   │   └── imageHelpers.ts   # Image processing utilities
│   ├── config/               # Frontend configuration
│   │   └── constants.ts      # API URL, limits, etc.
│   ├── App.tsx               # Root component + routing
│   ├── main.tsx              # Entry point
│   └── index.css             # Global styles + Tailwind
├── index.html                # HTML template
├── package.json              # Dependencies
├── tsconfig.json             # TypeScript config
├── tsconfig.node.json        # Node TypeScript config
├── vite.config.ts            # Vite configuration
├── tailwind.config.js        # Tailwind configuration
├── postcss.config.js         # PostCSS config
└── .env.development          # Local backend URL
```

### 4.2 Architecture Principles

1. **Separation of Concerns:**
   - API client logic isolated in `src/api/`
   - Business logic in custom hooks (`src/hooks/`)
   - Presentation logic in components (`src/components/`)
   - Pages orchestrate components and hooks

2. **Type Safety:**
   - All API responses mapped to TypeScript interfaces in `src/types/api.ts`
   - Strict typing enforced throughout the application
   - No `any` types in production code

3. **Reusability:**
   - Generic components in `src/components/common/`
   - Domain-specific components in feature directories
   - Custom hooks for state management and side effects

4. **Performance:**
   - Code splitting by route via React Router
   - Lazy loading of heavy components (charts, image viewers)
   - Optimized re-renders via `React.memo` and `useMemo`
   - Base64 image caching to prevent redundant decoding

5. **Error Handling:**
   - Centralized error boundary at root level
   - Per-component error states for resilience
   - User-friendly error messages
   - Automatic retry logic for transient failures

6. **Accessibility:**
   - Semantic HTML throughout
   - ARIA labels for interactive elements
   - Keyboard navigation support
   - High contrast status indicators

---

## 5. Backend API Integration Analysis

### 5.1 Endpoint: `GET /health`

**Purpose:** Backend health check and system status

**Request:**
```typescript
// No parameters required
```

**Response Schema (Verified from `schemas.py`):**
```typescript
interface HealthResponse {
  status: "ok" | "degraded";
  app_name: string;
  app_version: string;
  device: string;  // "mps" | "cuda" | "cpu"
  backbone_loaded: boolean;
  cached_memory_banks: number;
  supported_categories_count: number;
}
```

**Frontend Integration:**
- Poll every 30 seconds on dashboard
- Display status badge (green/yellow)
- Show device type and model load status
- Alert user if status becomes "degraded"

**Error Handling:**
- Timeout after 5 seconds
- Display "Backend Unavailable" warning
- Provide manual refresh button

---

### 5.2 Endpoint: `GET /categories`

**Purpose:** List all supported categories and configuration options

**Request:**
```typescript
// No parameters required
```

**Response Schema (Verified from `schemas.py`):**
```typescript
interface CategoryItem {
  name: string;
  category_type: "Object" | "Texture";
  memory_bank_available: boolean;
  calibration_available: boolean;
}

interface CategoriesResponse {
  categories: CategoryItem[];
  supported_calibration_methods: string[];  // ["global_pooled_p99", "img_bal_p99_cov95", "robust_med_2mad"]
  supported_post_processing_methods: string[];  // ["none", "cc_min64"]
}
```

**Frontend Integration:**
- Fetch once on application load
- Populate category dropdown selector
- Populate calibration method selector
- Populate post-processing selector
- Display badge if memory bank or calibration unavailable
- Cache response in React context/state

**Error Handling:**
- Block inspection if categories cannot be fetched
- Display "Configuration Error" message
- Provide manual retry button

---

### 5.3 Endpoint: `POST /predict`

**Purpose:** Single-image anomaly detection and localization

**Request Schema (Verified from `predictions.py`):**
```typescript
interface PredictRequest {
  category: string;                    // Required
  file: File;                          // Required (UploadFile)
  calibration_method?: string;         // Optional: "global_pooled_p99" (default) | "img_bal_p99_cov95" | "robust_med_2mad"
  post_processing?: string;            // Optional: "none" (default) | "cc_min64"
  include_heatmaps?: boolean;          // Optional: true (default)
  include_masks?: boolean;             // Optional: true (default)
}
```

**FormData Construction:**
```typescript
const formData = new FormData();
formData.append("category", category);
formData.append("file", file);
formData.append("calibration_method", calibrationMethod);
formData.append("post_processing", postProcessing);
formData.append("include_heatmaps", includeHeatmaps.toString());
formData.append("include_masks", includeMasks.toString());
```

**Response Schema (Verified from `schemas.py`):**
```typescript
interface HeatmapPayload {
  mime_type: "image/png";
  width: number;
  height: number;
  data_base64: string;
  score_min: number;
  score_max: number;
  colormap: "jet";
}

interface MaskPayload {
  mime_type: "image/png";
  width: number;
  height: number;
  data_base64: string;
}

interface ModelInfoPublic {
  backbone: string;
  weights: string;
  feature_layers: string[];
  feature_dim: number;
  memory_bank_shape: number[];
  gaussian_sigma: number;
}

interface PredictionResponse {
  prediction_id: string;
  category: string;
  anomaly_score: number;
  image_threshold: number | null;
  pixel_threshold: number | null;
  is_anomalous: boolean | null;        // null when uncalibrated
  calibration_status: "calibrated" | "uncalibrated";
  calibration_method: string;
  post_processing: string;
  anomalous_pixel_pct: number | null;  // 0.0 to 100.0
  connected_components: number | null;
  image_width: number;
  image_height: number;
  patch_grid_width: number;
  patch_grid_height: number;
  inference_ms: number;
  device: string;
  model_info: ModelInfoPublic;
  heatmap: HeatmapPayload | null;
  post_processed_heatmap: HeatmapPayload | null;
  binary_mask: MaskPayload | null;
  post_processed_mask: MaskPayload | null;
}
```

**Critical Frontend Handling:**

1. **`is_anomalous === null`:**
   - Display as **"Uncalibrated"** status badge (yellow/warning)
   - Do NOT display as "Normal"
   - Explain that calibration thresholds are unavailable

2. **Base64 Image Decoding:**
   ```typescript
   const imageSrc = `data:${heatmap.mime_type};base64,${heatmap.data_base64}`;
   <img src={imageSrc} alt="Anomaly Heatmap" />
   ```

3. **Anomaly Score Visualization:**
   - Display score with 4 decimal places
   - Show threshold line on chart
   - Highlight if score > threshold

4. **Heatmap Visualization:**
   - Display original heatmap and post-processed heatmap side-by-side
   - Show score range (`score_min` to `score_max`) as legend
   - Allow zoom/pan for detailed inspection

5. **Error Handling:**
   - `400 INVALID_IMAGE` — "Invalid image file format or size"
   - `400 INVALID_CALIBRATION` — "Invalid calibration method"
   - `400 INFERENCE_ERROR` — "Inference failed, please try again"
   - `503 MODEL_UNAVAILABLE` — "Backend model unavailable"
   - `503 MEMORY_BANK_UNAVAILABLE` — "Category memory bank unavailable"
   - `500 SERIALIZATION_ERROR` — "Result serialization failed"

---

### 5.4 Endpoint: `POST /predict/batch`

**Purpose:** Sequential batch inspection of multiple images

**Request Schema (Verified from `predictions.py`):**
```typescript
interface BatchPredictRequest {
  category: string;                    // Required (shared across batch)
  files: File[];                       // Required (1 to 16 images)
  calibration_method?: string;         // Optional
  post_processing?: string;            // Optional
  include_heatmaps?: boolean;          // Optional: true (default)
  include_masks?: boolean;             // Optional: true (default)
}
```

**FormData Construction:**
```typescript
const formData = new FormData();
formData.append("category", category);
files.forEach(file => formData.append("files", file));
formData.append("calibration_method", calibrationMethod);
formData.append("post_processing", postProcessing);
formData.append("include_heatmaps", includeHeatmaps.toString());
formData.append("include_masks", includeMasks.toString());
```

**Response Schema (Verified from `schemas.py`):**
```typescript
interface ErrorResponse {
  error_code: string;
  message: string;
  request_id: string | null;
}

interface BatchPredictionItem {
  filename: string;
  status: "ok" | "error";
  prediction: PredictionResponse | null;  // Present when status === "ok"
  error: ErrorResponse | null;            // Present when status === "error"
}

interface BatchPredictionResponse {
  total: number;
  succeeded: number;
  failed: number;
  results: BatchPredictionItem[];  // Ordered by upload sequence
}
```

**Critical Frontend Handling:**

1. **Per-Image Error Isolation:**
   - Render successful results normally
   - Display error message for failed items
   - Do NOT discard entire batch on partial failure

2. **Progress Tracking:**
   - Show upload progress bar
   - Display "Processing X of Y images..."
   - Update results incrementally (if streaming supported in future)

3. **Result Table:**
   - Column: Filename
   - Column: Status badge (success/error)
   - Column: Anomaly score (if available)
   - Column: Decision (Normal/Anomalous/Uncalibrated)
   - Row action: View detailed result with heatmaps

4. **Batch Limits:**
   - Maximum 16 images per batch (backend enforced)
   - Warn user if selection exceeds limit
   - Suggest splitting into multiple batches

5. **Error Handling:**
   - Same error codes as `/predict`
   - Additional: `400 INFERENCE_ERROR` if batch size > 16
   - Display summary: "X succeeded, Y failed"

---

## 6. CORS and Environment Configuration

### 6.1 Backend CORS Configuration (Verified from `config.py` and `main.py`)

**Current Status:**
- CORS middleware is **opt-in only**
- Disabled by default when `IDC_CORS_ALLOW_ORIGINS` is not set
- Wildcard `*` is **explicitly rejected** by `BackendSettings`
- Requires explicit origin URLs

**Required Configuration for Frontend Development:**

Create or modify `.env` in project root:
```env
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173
```

If using a different port:
```env
IDC_CORS_ALLOW_ORIGINS=http://localhost:3000
```

Multiple origins (comma-separated):
```env
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173,http://localhost:3000
```

**CORS Middleware Settings (from `main.py`):**
```python
allow_origins=list(cfg.cors_allow_origins),
allow_credentials=True,
allow_methods=["GET", "POST", "OPTIONS"],
allow_headers=["*"],
```

### 6.2 Frontend Environment Configuration

**Proposed `.env.development` (Vite convention):**
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_API_TIMEOUT_MS=30000
VITE_MAX_UPLOAD_SIZE_MB=10
VITE_MAX_BATCH_SIZE=16
```

**Proposed `.env.production`:**
```env
VITE_API_BASE_URL=https://api.production-domain.com
VITE_API_TIMEOUT_MS=60000
VITE_MAX_UPLOAD_SIZE_MB=10
VITE_MAX_BATCH_SIZE=16
```

**TypeScript Configuration Access:**
```typescript
export const API_CONFIG = {
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000",
  timeout: parseInt(import.meta.env.VITE_API_TIMEOUT_MS || "30000"),
  maxUploadSizeMB: parseFloat(import.meta.env.VITE_MAX_UPLOAD_SIZE_MB || "10"),
  maxBatchSize: parseInt(import.meta.env.VITE_MAX_BATCH_SIZE || "16"),
};
```

---

## 7. UI/UX Design Direction

### 7.1 Visual Design Principles

**Industrial SaaS Dashboard Aesthetic:**
- Clean, professional, data-focused interface
- High contrast for factory floor visibility
- Minimal decoration, maximum information density
- Consistent spacing and alignment
- Clear visual hierarchy

**Color Palette (Tailwind-based):**
- **Primary:** Blue (`blue-600`) — Actions, links, primary buttons
- **Success:** Green (`green-600`) — Normal results, success states
- **Warning:** Yellow (`yellow-600`) — Uncalibrated, warnings
- **Danger:** Red (`red-600`) — Anomalous results, errors
- **Neutral:** Gray (`gray-600`) — Text, borders, backgrounds
- **Background:** Light gray (`gray-50`) or white

**Typography:**
- **Headings:** `font-bold`, `text-2xl` / `text-xl` / `text-lg`
- **Body:** `font-normal`, `text-base`
- **Labels:** `font-medium`, `text-sm`
- **Monospace:** Code, IDs, scores (`font-mono`)

### 7.2 Page Layouts

#### Dashboard (`/`)
```
+----------------------------------------------------------+
| [Header: Logo | Navigation | Backend Status]             |
+----------------------------------------------------------+
| [System Health Card]  [Supported Categories Card]        |
| - Status: OK          - 15 categories                    |
| - Device: MPS         - Memory banks: 15/15              |
| - Uptime: 2h 34m      - Calibration: 15/15               |
+----------------------------------------------------------+
| [Quick Actions]                                          |
| [Single Inspection Button] [Batch Inspection Button]     |
+----------------------------------------------------------+
```

#### Single Image Inspection (`/inspect/single`)
```
+----------------------------------------------------------+
| [Header: Logo | Navigation | Backend Status]             |
+----------------------------------------------------------+
| [Upload Section]                                         |
| +------------------------------------------------------+ |
| | [Drag & Drop or Click to Upload]                     | |
| | Supported: PNG, JPG, BMP, TIFF                       | |
| | Max size: 10 MB                                      | |
| +------------------------------------------------------+ |
| [Category Selector] [Calibration Selector]               |
| [Post-processing Selector] [Inspect Button]              |
+----------------------------------------------------------+
| [Results Section] (Visible after inspection)             |
| +------------------------+-------------------------------+ |
| | [Original Image]       | [Anomaly Heatmap]            | |
| +------------------------+-------------------------------+ |
| | [Binary Mask]          | [Post-processed Heatmap]     | |
| +------------------------+-------------------------------+ |
| [Anomaly Score: 2.9352] [Threshold: 1.9020]              |
| [Decision: ANOMALOUS]   [Pixel %: 12.5%]                 |
| [Inference Time: 79.8 ms] [Device: MPS]                  |
+----------------------------------------------------------+
```

#### Batch Inspection (`/inspect/batch`)
```
+----------------------------------------------------------+
| [Header: Logo | Navigation | Backend Status]             |
+----------------------------------------------------------+
| [Upload Section]                                         |
| +------------------------------------------------------+ |
| | [Select Multiple Files] (1-16 images)                | |
| +------------------------------------------------------+ |
| [Category Selector] [Calibration Selector]               |
| [Post-processing Selector] [Inspect Batch Button]        |
+----------------------------------------------------------+
| [Progress Bar: 8/16 images processed]                    |
+----------------------------------------------------------+
| [Results Table]                                          |
| Filename       | Status     | Score  | Decision          |
| image_1.png    | ✓ Success  | 0.8521 | Normal            |
| image_2.png    | ✓ Success  | 2.9352 | Anomalous         |
| image_3.png    | ✗ Error    | -      | Invalid image     |
| [View Details] | [Download CSV]                         |
+----------------------------------------------------------+
```

### 7.3 Key UI Components

1. **Status Badge:**
   - Green: "Normal" (is_anomalous === false)
   - Red: "Anomalous" (is_anomalous === true)
   - Yellow: "Uncalibrated" (is_anomalous === null)
   - Gray: "Processing" or "Unknown"

2. **Anomaly Score Display:**
   - Large number with 4 decimal places
   - Threshold line on comparison chart
   - Color-coded based on decision

3. **Image Visualization Grid:**
   - 2×2 grid: Original | Heatmap | Mask | Post-processed
   - Zoom/pan controls
   - Toggle visibility for each layer

4. **Upload Component:**
   - Drag-and-drop zone
   - File type validation (client-side)
   - Size validation (client-side)
   - Preview thumbnail before upload

5. **Error Messages:**
   - Toast notifications for transient errors
   - Inline error messages for form validation
   - Full-page error boundary for critical failures

### 7.4 Responsive Design

**Breakpoints (Tailwind defaults):**
- **Mobile:** `< 640px` — Stacked single column
- **Tablet:** `640px - 1024px` — 2-column grid
- **Desktop:** `> 1024px` — 3-column grid

**Priority:**
- Desktop-first design (factory floor monitors)
- Tablet support for portable quality control devices
- Mobile support for monitoring/notifications only

---

## 8. Potential Integration Risks and Mitigation

### 8.1 Risk: CORS Configuration Errors

**Symptom:** Browser blocks API requests with CORS error

**Mitigation:**
- Document explicit `.env` configuration requirement
- Provide validation script to test CORS before frontend dev
- Display helpful error message if CORS fails
- Include troubleshooting guide in frontend README

### 8.2 Risk: Base64 Decoding Performance

**Symptom:** Browser freezes when decoding large base64 heatmaps

**Mitigation:**
- Use `include_heatmaps=false` and `include_masks=false` for batch operations
- Implement lazy loading for visualization panels
- Add "Show Visualizations" toggle to defer decoding
- Cache decoded images to prevent redundant work

### 8.3 Risk: Batch Upload Timeout

**Symptom:** Large batch requests timeout before completion

**Mitigation:**
- Warn users about estimated processing time (16 images × 65ms ≈ 1 second)
- Increase Axios timeout for batch endpoint (60 seconds)
- Display progress indicator during upload
- Suggest splitting batches > 10 images

### 8.4 Risk: Type Mismatch Between Frontend and Backend

**Symptom:** Runtime errors due to incorrect TypeScript interfaces

**Mitigation:**
- Generate TypeScript types directly from Pydantic schemas (future automation)
- Validate response schemas with Zod or io-ts
- Write integration tests that call real backend
- Document schema source in `src/types/api.ts`

### 8.5 Risk: Image Upload Size Exceeds Limit

**Symptom:** Backend returns `400 INVALID_IMAGE` for large files

**Mitigation:**
- Implement client-side file size validation (10 MB limit)
- Display error before upload attempt
- Show file size in upload preview
- Suggest image compression tools

### 8.6 Risk: Backend Model Not Loaded

**Symptom:** First prediction request fails or times out

**Mitigation:**
- Poll `/health` to check `backbone_loaded` status
- Display "Warming up backend..." message during first load
- Set higher timeout for first prediction (60 seconds)
- Cache model after first successful prediction

### 8.7 Risk: Uncalibrated Category Selected

**Symptom:** Prediction returns `is_anomalous: null`

**Mitigation:**
- Display calibration status badge in category selector
- Warn user before submission if calibration unavailable
- Explain "Uncalibrated" status in result display
- Provide numerical score even without decision

---

## 9. Implementation Handoff for Step 6.2

### 9.1 Recommended Implementation Order

**Phase 6.2 — Foundation Setup:**
1. Initialize Vite + React + TypeScript project in `app/frontend/`
2. Install dependencies (React, TypeScript, Tailwind, Axios, React Router, Recharts, Lucide)
3. Configure Tailwind CSS
4. Create `.env.development` with backend URL
5. Set up folder structure as defined in Section 4.1

**Phase 6.3 — API Client:**
1. Create TypeScript interfaces in `src/types/api.ts` (map all Pydantic schemas)
2. Implement Axios client with CORS configuration
3. Implement API methods: `getHealth()`, `getCategories()`, `predict()`, `predictBatch()`
4. Add error handling and retry logic
5. Write API client unit tests

**Phase 6.4 — Core Components:**
1. Create layout components (Header, Sidebar, Layout)
2. Create common components (Button, Card, Badge, Spinner)
3. Create inspection form components (ImageUploader, CategorySelector)
4. Create result display components (ResultCard, HeatmapDisplay)
5. Write component unit tests

**Phase 6.5 — Pages & Routing:**
1. Implement Dashboard page
2. Implement Single Inspection page
3. Implement Batch Inspection page
4. Configure React Router
5. Add navigation between pages

**Phase 6.6 — Integration & Testing:**
1. Configure backend CORS (`IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`)
2. Run backend server: `uvicorn app.backend.main:app --host 127.0.0.1 --port 8000`
3. Run frontend dev server: `npm run dev`
4. Test all 4 endpoints end-to-end
5. Test error scenarios (invalid files, missing backend, etc.)
6. Write integration tests

**Phase 6.7 — Polish & Documentation:**
1. Add loading states and error boundaries
2. Implement responsive design breakpoints
3. Add keyboard navigation and ARIA labels
4. Optimize bundle size (code splitting, lazy loading)
5. Write frontend README with setup instructions
6. Create user guide for quality control operators

### 9.2 Package Installation Command (Step 6.2)

```bash
cd app/frontend
npm create vite@latest . -- --template react-ts
npm install
npm install -D tailwindcss postcss autoprefixer
npm install axios react-router-dom recharts lucide-react
npx tailwindcss init -p
```

### 9.3 Backend Configuration for Frontend Development (Step 6.2)

Create or modify `.env` in project root:
```bash
echo "IDC_CORS_ALLOW_ORIGINS=http://localhost:5173" >> .env
```

Start backend:
```bash
source .venv/bin/activate
.venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000
```

Verify CORS configuration:
```bash
curl -H "Origin: http://localhost:5173" -H "Access-Control-Request-Method: POST" -X OPTIONS http://127.0.0.1:8000/predict -v
```

### 9.4 Critical Configuration Files for Step 6.2

**`app/frontend/vite.config.ts`:**
```typescript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      // Optional: Proxy API calls to avoid CORS during development
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      }
    }
  }
})
```

**`app/frontend/tailwind.config.js`:**
```javascript
/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {},
  },
  plugins: [],
}
```

**`app/frontend/.env.development`:**
```env
VITE_API_BASE_URL=http://127.0.0.1:8000
VITE_API_TIMEOUT_MS=30000
VITE_MAX_UPLOAD_SIZE_MB=10
VITE_MAX_BATCH_SIZE=16
```

---

## 10. Preservation Audit

### 10.1 Files Inspected (Read-Only)

✅ No modifications made to any existing files:
- `README.md`
- `app/backend/**/*.py` (all backend modules)
- `docs/phase5/**/*.md` (all Phase 5 documentation)
- `notebooks/**/*.ipynb` (all Phase 1-4 notebooks)
- `tests/phase5/**/*.py` (all backend tests)
- `requirements.txt` and `requirements-backend.txt`
- `.env.example`
- `.gitignore`

### 10.2 Files Created

✅ New documentation only:
- `docs/phase6/PHASE6_FRONTEND_ARCHITECTURE_AUDIT.md` (this document)

### 10.3 Directories Created

✅ Documentation directory only:
- `docs/phase6/`

### 10.4 No Implementation Performed

✅ Confirmed:
- ❌ No `app/frontend/` directory created
- ❌ No `package.json` created
- ❌ No dependencies installed
- ❌ No React/Vite initialization performed
- ❌ No frontend source code written
- ❌ No configuration files created in `app/frontend/`
- ❌ No existing files modified
- ❌ No git commits made

---

## 11. Verification Checklist

### 11.1 Backend API Verification

✅ All API details verified against actual source code:
- `GET /health` — Verified from `app/backend/routes/health.py` and `schemas.py`
- `GET /categories` — Verified from `app/backend/routes/categories.py` and `schemas.py`
- `POST /predict` — Verified from `app/backend/routes/predictions.py` and `schemas.py`
- `POST /predict/batch` — Verified from `app/backend/routes/predictions.py` and `schemas.py`

✅ Request/response schemas mapped directly from Pydantic models:
- `HealthResponse`
- `CategoriesResponse` with `CategoryItem`
- `PredictionResponse` with `HeatmapPayload`, `MaskPayload`, `ModelInfoPublic`
- `BatchPredictionResponse` with `BatchPredictionItem`
- `ErrorResponse`

✅ CORS configuration verified from `config.py` and `main.py`:
- Opt-in only via `IDC_CORS_ALLOW_ORIGINS`
- Wildcard `*` rejected
- Default disabled

### 11.2 Environment Verification

✅ Node.js and npm compatibility confirmed:
- Node.js v25.4.0 installed
- npm v11.7.0 installed
- Both versions support React 18, Vite 6, TypeScript 5

✅ Backend environment confirmed:
- Python 3.13.9 in `.venv`
- FastAPI 0.168.4
- 62 passing backend tests
- Phase 5 complete and functional

✅ Project structure verified:
- No existing frontend files
- Backend isolated in `app/backend/`
- Clean slate for frontend implementation

---

## 12. Final Recommendation

**Proceed to Phase 6 – Step 6.2** with the following actions:

1. **Initialize Frontend Project:**
   - Create `app/frontend/` directory
   - Initialize Vite + React + TypeScript
   - Install recommended dependencies
   - Set up Tailwind CSS

2. **Configure Backend CORS:**
   - Add `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173` to `.env`
   - Restart backend server
   - Verify CORS headers in browser network inspector

3. **Implement API Client:**
   - Map all Pydantic schemas to TypeScript interfaces
   - Create Axios client with error handling
   - Test against live backend

4. **Build Core UI:**
   - Start with dashboard and health status display
   - Implement single-image inspection flow
   - Add batch inspection capability

**Estimated Timeline for Full Frontend Implementation (Phase 6.2–6.7):**
- **Phase 6.2 (Setup):** 2-3 hours
- **Phase 6.3 (API Client):** 4-6 hours
- **Phase 6.4 (Components):** 8-10 hours
- **Phase 6.5 (Pages & Routing):** 6-8 hours
- **Phase 6.6 (Integration):** 4-6 hours
- **Phase 6.7 (Polish):** 4-6 hours
- **Total:** 28-39 hours (3.5-5 working days)

**No Blockers Identified:** All prerequisites are met for immediate frontend development.

---

## Document Metadata

- **Created:** December 25, 2024
- **Phase:** 6 (Frontend Development)
- **Step:** 6.1 (Architecture Audit)
- **Status:** Complete
- **Next Step:** Phase 6 – Step 6.2 (Frontend Project Initialization)
- **Backend Version:** Phase 5 Complete (v0.1.0)
- **Node.js Version:** v25.4.0
- **npm Version:** v11.7.0

---

**End of Phase 6 – Step 6.1 Audit Report**

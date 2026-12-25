# CORS Configuration Guide - Frontend ↔ Backend Integration

## Overview

The Industrial Defect Classification frontend requires CORS (Cross-Origin Resource Sharing) to be configured on the backend to allow HTTP requests from the React development server.

## Why CORS Configuration is Required

- **Frontend URL:** `http://localhost:5173` (Vite dev server)
- **Backend URL:** `http://127.0.0.1:8000` (FastAPI server)
- **Different origins** → Browser blocks requests by default

## Backend CORS Configuration

The FastAPI backend has **opt-in CORS** using the `IDC_CORS_ALLOW_ORIGINS` environment variable.

### Step 1: Check if `.env` exists in project root

```bash
ls -la .env
```

### Step 2: Configure CORS Origin

If `.env` **does not exist**, create it:

```bash
cat > .env << 'EOF'
# Backend CORS Configuration for Frontend Development
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173
EOF
```

If `.env` **already exists**, add this line:

```bash
echo "IDC_CORS_ALLOW_ORIGINS=http://localhost:5173" >> .env
```

**Important:**
- Use `http://localhost:5173` (not `http://127.0.0.1:5173`)
- Do NOT use wildcard `*` (explicitly rejected by backend validation)
- Multiple origins can be comma-separated

### Step 3: Restart Backend Server

CORS configuration is loaded at startup. Restart the backend:

```bash
# Stop existing server (Ctrl+C)
source .venv/bin/activate
.venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000
```

## Verification

### Test 1: Check Backend Health Endpoint

```bash
curl http://127.0.0.1:8000/health
```

Expected output:
```json
{
  "status": "ok",
  "app_name": "Industrial Defect Classification API",
  ...
}
```

### Test 2: Check CORS Headers

```bash
curl -H "Origin: http://localhost:5173" \
     -H "Access-Control-Request-Method: POST" \
     -X OPTIONS \
     http://127.0.0.1:8000/predict \
     -v
```

Expected headers in response:
```
Access-Control-Allow-Origin: http://localhost:5173
Access-Control-Allow-Methods: GET, POST, OPTIONS
Access-Control-Allow-Credentials: true
```

### Test 3: Verify in Browser

1. Start frontend: `cd app/frontend && npm run dev`
2. Open browser console: `http://localhost:5173`
3. No CORS errors should appear
4. Backend API calls should succeed

## Common Issues

### Issue 1: "No 'Access-Control-Allow-Origin' header present"

**Cause:** Backend CORS not configured or server not restarted.

**Solution:**
1. Verify `.env` contains `IDC_CORS_ALLOW_ORIGINS=http://localhost:5173`
2. Restart backend server
3. Clear browser cache

### Issue 2: "CORS policy: Credentials flag is 'true'"

**Cause:** Frontend sending credentials to non-matching origin.

**Solution:** Ensure exact origin match (including protocol and port).

### Issue 3: Backend rejects wildcard `*`

**Cause:** Backend explicitly validates and rejects `IDC_CORS_ALLOW_ORIGINS=*`

**Solution:** Use explicit origin: `http://localhost:5173`

## Production Configuration

For production deployment, replace with production frontend URL:

```env
IDC_CORS_ALLOW_ORIGINS=https://your-production-domain.com
```

Multiple origins:
```env
IDC_CORS_ALLOW_ORIGINS=http://localhost:5173,https://production-domain.com
```

## Security Notes

- ✅ Explicit origins only (wildcard rejected)
- ✅ Credentials allowed for authenticated requests (future)
- ✅ Limited methods: `GET`, `POST`, `OPTIONS`
- ⚠️ `.env` is gitignored to prevent accidental commits
- ⚠️ Never expose internal backend URLs in production frontend

## References

- Backend Configuration: `app/backend/config.py` → `BackendSettings.cors_allow_origins`
- Backend CORS Middleware: `app/backend/main.py` → `CORSMiddleware`
- Backend Documentation: `docs/phase5/PHASE5_FINAL_BACKEND_DOCUMENTATION.md`
- Frontend Architecture: `docs/phase6/PHASE6_FRONTEND_ARCHITECTURE_AUDIT.md`

# Industrial Defect Classification (MVTec AD)

End-to-end industrial anomaly detection and localization using **PyTorch**, **PatchCore** (`wide_resnet50_2`), and a **FastAPI** backend across all **15 MVTec AD categories**.

## Project Phases
- **Phases 1–3:** Dataset exploration, EDA, and preprocessing (`notebooks/01_dataset_exploration.ipynb`, `notebooks/02_image_preprocessing.ipynb`).
- **Phase 4:** Baseline CNN Autoencoder (`bottle`, `cable`), 15-category PatchCore baselines, validation-only pixel-score archive, calibration stability & post-processing analysis (`notebooks/03_model_architecture.ipynb`).
- **Phase 5:** FastAPI backend (`app/backend/`) exposing `/health`, `/categories`, `/predict`, and `/predict/batch` with `62` passing automated tests.

## Quick Start (Backend API)

```bash
source .venv/bin/activate
pip install -r requirements-backend.txt
.venv/bin/python -m uvicorn app.backend.main:app --host 127.0.0.1 --port 8000
```

- Swagger UI: `http://127.0.0.1:8000/docs`
- Health check: `http://127.0.0.1:8000/health`
- Full documentation: [PHASE5_FINAL_BACKEND_DOCUMENTATION.md](docs/phase5/PHASE5_FINAL_BACKEND_DOCUMENTATION.md)
- Frontend handoff report: [PHASE5_FINAL_HANDOFF_REPORT.md](docs/phase5/PHASE5_FINAL_HANDOFF_REPORT.md)

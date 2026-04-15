# Smart Marker | 智能排料系统

Digital fabric nesting and marker making system for the apparel and luggage industry.
服装与箱包行业数字化排料系统。

## Quick Start | 快速启动

### Prerequisites | 前置条件
- Docker Desktop (Windows/Mac/Linux)
- OR: Node.js 20+ and Python 3.11+ for local dev

### Option A — Docker (recommended) | Docker 一键启动

```bash
cd smart-marker
docker compose up --build
```

- Frontend: http://localhost:5173
- Backend API: http://localhost:8000/docs (Swagger UI)

### Option B — Local Development | 本地开发

**Backend:**
```bash
cd backend
pip install -r requirements.txt
# Set up PostgreSQL and set DATABASE_URL, or use SQLite for quick testing
export DATABASE_URL=postgresql://marker:marker_pass@localhost:5432/smartmarker
uvicorn app.main:app --reload
```

**Frontend:**
```bash
cd frontend
npm install
npm run dev
```

---

## Architecture | 架构

```
Frontend (React 18 + Ant Design + Konva.js)
  │  REST API
Backend (Python FastAPI + Shapely)
  │
PostgreSQL
```

## Modules | 功能模块

| Module | EN | 中文 |
|---|---|---|
| 1 | Fabric Configuration | 面料配置 |
| 2 | Pattern Library | 纸样库 |
| 3 | Order Configuration | 订单配置 |
| 4 | Nesting Engine (NFP+SA) | 嵌套算法引擎 |
| 5 | Marker Canvas (Konva) | 排料画布 |
| 6 | Reports & Export | 报告与导出 |
| 7 | Project Management | 项目管理 |

## Nesting Algorithm | 排料算法

- **Phase 1**: No-Fit Polygon (NFP) via Minkowski difference
- **Phase 2**: Bottom-Left heuristic placement
- **Phase 3**: Simulated Annealing optimization
- Efficiency formula: `Σ(piece areas) / (width × length) × 100`

## Key Formulas | 关键公式

```
Total material = marker_length × (1 + shrinkage_factor)
Efficiency %   = Σ(piece areas) / (usable_width × marker_length) × 100
```

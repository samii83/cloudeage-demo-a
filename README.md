# CloudEagle AI Integration Studio

CloudEagle AI Integration Studio is a full-stack demo for turning an OpenAPI description into a reviewable Python API client. Analyze a JSON or YAML spec, generate code with Groq, validate its syntax, and record a simulated deployment approval.

> **Demo boundary:** generated Python is never executed by the backend. Validation checks syntax only; it does not call the described API, run connectivity tests, or deploy to production.

## What it does

- **Dashboard:** view integration counts, approval status, activity, and backend health.
- **Analyze an API:** upload or paste an OpenAPI JSON/YAML document and inspect its title, version, base URL, operations, authentication schemes, parameters, request/response details, and schemas.
- **Generate a client:** send the parsed API description to Groq and review/edit the returned Python source in the code editor.
- **Validate syntax:** run Python `ast.parse` against the generated source and inspect validation logs.
- **Approve a demo deployment:** review the integration and security checklist, then record a simulated approval. Nothing is deployed.
- **Keep demo state:** generated integrations and activity are stored in the browser's local storage.

The app also includes a sample API specification at `frontend/public/sample-openapi.yaml`, so the analysis workflow can be tried without preparing a spec.

## Project structure

```text
cloud-eagle-demo/
├── backend/
│   ├── .env                  # Local secrets; ignored by Git (do not upload)
│   ├── .env.example          # Safe backend environment template
│   ├── __init__.py
│   ├── generator.py          # Groq/OpenAI SDK integration and generation prompt
│   ├── main.py               # FastAPI app, CORS, and REST endpoints
│   ├── parser.py             # OpenAPI JSON/YAML parsing and extraction
│   ├── schemas.py            # Request and response models
│   └── validator.py          # Python AST syntax validation
├── frontend/
│   ├── .env                  # Optional local frontend settings; ignored by Git
│   ├── .env.example          # Safe VITE_API_BASE_URL template
│   ├── public/
│   │   └── sample-openapi.yaml
│   ├── src/
│   │   ├── App.tsx           # Dashboard, navigation, and integration workflow
│   │   ├── main.tsx          # React entry point
│   │   ├── styles.css        # Tailwind layers and global styles
│   │   └── vite-env.d.ts     # Vite environment variable types
│   ├── index.html
│   ├── package-lock.json
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── vite.config.ts
├── .env.example              # Optional safe backend environment template
├── .gitignore
├── README.md
└── requirements.txt          # Python dependencies for the backend
```

## Technology

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Prism.js code highlighting
- **Backend:** Python, FastAPI, Uvicorn, Pydantic
- **AI:** Groq API through the OpenAI Python SDK
- **Specification parsing:** JSON and YAML (PyYAML)
- **Validation:** Python AST parsing; generated code is not executed
- **Hosting:** Vercel for the frontend and Render for the backend

## Run locally

Requirements: Node.js 20+ and Python 3.10+.

Open two PowerShell terminals at the project root.

### 1. Start the backend

```powershell
py -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item backend\.env.example backend\.env
```

Open `backend\.env` and set `GROQ_API_KEY` for code generation. The API health and analysis endpoints do not require a Groq key. Then run:

```powershell
$env:PORT = "8000"
python -m uvicorn backend.main:app --host 0.0.0.0 --port $env:PORT --reload
```

The API is at `http://127.0.0.1:8000`. Interactive API documentation is at `http://127.0.0.1:8000/docs`; health check: `http://127.0.0.1:8000/api/health`.

### 2. Start the frontend

```powershell
Set-Location frontend
npm install
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The frontend defaults to the local backend at `http://127.0.0.1:8000`. To override it, copy `frontend\.env.example` to `frontend\.env.local`, set `VITE_API_BASE_URL`, and restart Vite. Set the backend **origin only**; the app adds `/api`.

## API endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Backend health; does not depend on Groq |
| `POST` | `/api/analyze` | Parse an OpenAPI JSON or YAML specification |
| `POST` | `/api/generate` | Generate a Python client using the configured Groq model |
| `POST` | `/api/validate` | Validate Python syntax with `ast.parse` |

The `/api/generate` endpoint returns a clear error if Groq is unavailable or not configured. It does not substitute mock code.

## Configuration

### Backend environment

| Variable | Required | Description |
|---|---:|---|
| `GROQ_API_KEY` | For generation | Secret Groq API key. Keep it on the backend only. |
| `GROQ_MODEL` | For generation | Groq model name, for example `llama-3.3-70b-versatile`. |
| `FRONTEND_URL` | In production | Allowed frontend origin for CORS, e.g. `https://your-app.vercel.app`. Multiple origins may be comma-separated. |
| `PORT` | In production | Port provided by the hosting platform and used by Uvicorn. |

For local development, the backend loads values from `backend/.env` (copy `backend/.env.example` there). The optional root `.env.example` contains the same safe defaults for convenience. On Render, set the variables in the service's **Environment** settings; a local `.env` file is not needed.

### Frontend environment

| Variable | Required | Description |
|---|---:|---|
| `VITE_API_BASE_URL` | No | Backend origin, without `/api`. Defaults to `http://127.0.0.1:8000` for local development. |

Vite embeds `VITE_*` values into the public frontend build. **Never place `GROQ_API_KEY` or other secrets in frontend variables.**

## Deploy to Vercel and Render

Deploy the backend first so you can set its URL in the Vercel frontend.

### Render — FastAPI backend

1. Create a Render **Web Service** from this repository. Leave the root directory at the repository root.
2. Set the build command to `pip install -r requirements.txt`.
3. Set the start command to:

   ```sh
   uvicorn backend.main:app --host 0.0.0.0 --port $PORT
   ```

4. Add `GROQ_API_KEY`, `GROQ_MODEL`, and `FRONTEND_URL` in the Render environment settings. `FRONTEND_URL` should be the deployed Vercel origin. The health endpoint works without Groq credentials.
5. Deploy and verify `https://<your-render-service>.onrender.com/api/health`.

### Vercel — React frontend

1. Import the repository into Vercel and set **Root Directory** to `frontend`.
2. Use `npm run build` for the build command and `dist` for the output directory.
3. Add `VITE_API_BASE_URL` with the Render service origin, such as `https://<your-render-service>.onrender.com` (do not append `/api`).
4. Deploy the frontend. If its URL changes, update Render's `FRONTEND_URL` and redeploy/restart the backend so CORS uses the new origin.

## Security and limitations

- The Groq key is read by the backend and is never required or embedded in frontend code.
- `.env` files, local environment overrides, and common key/certificate files are excluded by `.gitignore`. Do not commit credentials.
- API specs are treated as untrusted input in the code-generation prompt.
- Generated Python is displayed and syntax-checked only. It is not executed in the backend process.
- Deployment approval is a local demo state, not a production deployment workflow.
- The app does not provide user authentication, authorization, or real API connectivity testing.

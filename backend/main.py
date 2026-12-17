import os

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.generator import GenerationError, generate_client
from backend.parser import SpecificationError, parse_specification
from backend.schemas import AnalyzeRequest, GenerateRequest, ValidateRequest
from backend.validator import validate_python


app = FastAPI(title="CloudEagle AI Integration Studio API", version="1.0.0")
frontend_origins = [
    origin.strip().rstrip("/")
    for origin in os.getenv("FRONTEND_URL", "").split(",")
    if origin.strip()
]
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        *frontend_origins,
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health():
    return {"status": "ok", "service": "CloudEagle AI Integration Studio"}


@app.post("/api/analyze")
def analyze(request: AnalyzeRequest):
    try:
        return parse_specification(request.specification)
    except SpecificationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@app.post("/api/generate")
def generate(request: GenerateRequest):
    try:
        code = generate_client(request.integration_name, request.analysis)
    except GenerationError as exc:
        status = 503 if "not configured" in str(exc) else 502
        raise HTTPException(status_code=status, detail=str(exc)) from exc
    return {"code": code, "filename": "client.py"}


@app.post("/api/validate")
def validate(request: ValidateRequest):
    result = validate_python(request.code)
    return {
        **result,
        "files": 1,
        "status": "Passed" if result["valid"] else "Failed",
        "logs": [result["message"]],
    }

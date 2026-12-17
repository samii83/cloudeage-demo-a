from typing import Any

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    specification: str | dict[str, Any]


class GenerateRequest(BaseModel):
    integration_name: str = Field(min_length=1, max_length=120)
    analysis: dict[str, Any]


class ValidateRequest(BaseModel):
    code: str = Field(min_length=1, max_length=200_000)


class EndpointInfo(BaseModel):
    path: str
    method: str
    operation_id: str | None = None
    summary: str | None = None
    parameters: list[dict[str, Any]] = Field(default_factory=list)
    request_body: dict[str, Any] | None = None
    responses: dict[str, Any] = Field(default_factory=dict)


class AnalysisResponse(BaseModel):
    title: str
    version: str
    base_url: str | None = None
    endpoints: list[EndpointInfo]
    authentication: list[dict[str, Any]]
    schemas: dict[str, Any]

import json
from typing import Any

import yaml


HTTP_METHODS = {"get", "post", "put", "patch", "delete", "options", "head"}


class SpecificationError(ValueError):
    pass


def _load_specification(specification: str | dict[str, Any]) -> dict[str, Any]:
    if isinstance(specification, dict):
        data = specification
    else:
        try:
            data = json.loads(specification)
        except json.JSONDecodeError:
            try:
                data = yaml.safe_load(specification)
            except yaml.YAMLError as exc:
                raise SpecificationError(f"Could not parse JSON or YAML: {exc}") from exc

    if not isinstance(data, dict):
        raise SpecificationError("The API specification must be a JSON or YAML object.")
    if not isinstance(data.get("openapi") or data.get("swagger"), str):
        raise SpecificationError("This document is missing an OpenAPI or Swagger version.")
    if not isinstance(data.get("paths"), dict):
        raise SpecificationError("This document is missing a valid paths object.")
    return data


def _resolve_security_schemes(spec: dict[str, Any]) -> list[dict[str, Any]]:
    components = spec.get("components") or {}
    schemes = components.get("securitySchemes") or spec.get("securityDefinitions") or {}
    if not isinstance(schemes, dict):
        return []
    return [
        {"name": name, **details}
        for name, details in schemes.items()
        if isinstance(details, dict)
    ]


def _schema_details(document: dict[str, Any]) -> dict[str, Any]:
    if document.get("openapi", "").startswith("3"):
        schemas = (document.get("components") or {}).get("schemas") or {}
    else:
        schemas = (document.get("definitions") or {})
    return schemas if isinstance(schemas, dict) else {}


def parse_specification(specification: str | dict[str, Any]) -> dict[str, Any]:
    document = _load_specification(specification)
    info = document.get("info") or {}
    if not isinstance(info, dict):
        raise SpecificationError("The specification info field must be an object.")

    servers = document.get("servers") or []
    base_url = None
    if servers and isinstance(servers[0], dict):
        base_url = servers[0].get("url")
    if not base_url and document.get("host"):
        scheme = (document.get("schemes") or ["https"])[0]
        base_url = f"{scheme}://{document['host']}{document.get('basePath', '')}"

    endpoints = []
    for path, path_item in document["paths"].items():
        if not isinstance(path_item, dict):
            continue
        path_parameters = path_item.get("parameters") or []
        for method, operation in path_item.items():
            if method.lower() not in HTTP_METHODS or not isinstance(operation, dict):
                continue
            parameters = path_parameters + (operation.get("parameters") or [])
            request_body = operation.get("requestBody")
            if not request_body and operation.get("parameters"):
                body = next(
                    (item for item in operation["parameters"] if item.get("in") == "body"),
                    None,
                )
                if body:
                    request_body = {"description": body.get("description"), "schema": body.get("schema")}
            endpoints.append({
                "path": str(path),
                "method": method.upper(),
                "operation_id": operation.get("operationId"),
                "summary": operation.get("summary") or operation.get("description"),
                "parameters": parameters,
                "request_body": request_body,
                "responses": operation.get("responses") or {},
            })

    return {
        "title": str(info.get("title") or "Untitled API"),
        "version": str(info.get("version") or "Not specified"),
        "base_url": base_url,
        "endpoints": endpoints,
        "authentication": _resolve_security_schemes(document),
        "schemas": _schema_details(document),
    }

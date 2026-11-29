"""Thin async client for the KamSathi Operations API.

The agent never touches the database. Every action goes through the Ops API, which
re-validates permissions and confirmation, and writes the audit record.
"""
from __future__ import annotations

from typing import Any

import httpx
from opentelemetry import propagate, trace

from .config import settings

_client: httpx.AsyncClient | None = None
tracer = trace.get_tracer("kamsathi.agent.ops_client")


def client() -> httpx.AsyncClient:
    global _client
    if _client is None or _client.is_closed:
        _client = httpx.AsyncClient(base_url=settings.ops_api_url, timeout=httpx.Timeout(8.0, connect=3.0))
    return _client


class OpsError(Exception):
    def __init__(self, status: int, code: str, message: str):
        super().__init__(message)
        self.status, self.code, self.message = status, code, message


async def call(
    method: str,
    path: str,
    *,
    worker_id: str,
    session_id: str | None = None,
    language: str | None = None,
    params: dict[str, Any] | None = None,
    body: dict[str, Any] | None = None,
) -> dict[str, Any]:
    headers = {"x-service-key": settings.ops_service_key, "x-worker-id": worker_id}
    if session_id:
        headers["x-session-id"] = session_id
    if language:
        headers["x-language"] = language
    try:
        with tracer.start_as_current_span("ops_api.request", attributes={"http.request.method": method, "url.path": path}) as span:
            propagate.inject(headers)
            r = await client().request(method, path, headers=headers, params=params, json=body)
            span.set_attribute("http.response.status_code", r.status_code)
    except httpx.HTTPError as e:
        raise OpsError(503, "ops_unavailable", f"Operations system unreachable: {type(e).__name__}") from e
    data = r.json() if r.headers.get("content-type", "").startswith("application/json") else {}
    if r.status_code >= 400:
        raise OpsError(r.status_code, data.get("error", "error"), data.get("message", r.reason_phrase))
    return data


async def worker_from_token(token: str) -> dict[str, Any]:
    """Validates an app login token by asking the Ops API who it belongs to."""
    try:
        r = await client().get("/v1/me/context", headers={"authorization": f"Bearer {token}"})
    except httpx.HTTPError as e:
        raise OpsError(503, "ops_unavailable", "Operations system unreachable") from e
    if r.status_code != 200:
        raise OpsError(r.status_code, "unauthorized", "Invalid or expired login")
    return r.json()


async def session_event(worker_id: str, session_id: str, type_: str, data: dict | None = None) -> None:
    try:
        await call("POST", "/v1/sessions/events", worker_id=worker_id, session_id=session_id, body={"type": type_, "data": data})
    except OpsError:
        pass  # metrics only; never break a conversation over it

"""OpenTelemetry setup for local ADK traces and Google Cloud Trace export."""
from __future__ import annotations

import logging
import os
from pathlib import Path

from google.adk.telemetry.google_cloud import get_gcp_exporters
from google.adk.telemetry.setup import OTelHooks, maybe_set_otel_providers
from opentelemetry.sdk.trace.export import BatchSpanProcessor, ConsoleSpanExporter

log = logging.getLogger("kamsathi.telemetry")


def configure_telemetry() -> None:
    """Configure safe, content-free traces before ADK runners are created."""
    os.environ.setdefault("OTEL_SERVICE_NAME", "kamsathi-agent")
    os.environ.setdefault("ADK_CAPTURE_MESSAGE_CONTENT_IN_SPANS", "false")
    os.environ.setdefault("OTEL_INSTRUMENTATION_GENAI_CAPTURE_MESSAGE_CONTENT", "NO_CONTENT")

    config_dir = Path(os.environ.get("CLOUDSDK_CONFIG", Path.home() / ".config/gcloud"))
    adc_file = config_dir / "application_default_credentials.json"
    cloud_runtime = bool(os.environ.get("K_SERVICE") or os.environ.get("GOOGLE_APPLICATION_CREDENTIALS") or adc_file.exists())
    if cloud_runtime:
        try:
            hooks = get_gcp_exporters(enable_cloud_tracing=True)
            if hooks.span_processors:
                maybe_set_otel_providers([hooks])
                log.info("OpenTelemetry trace export enabled for Google Cloud Trace")
                return
        except Exception as exc:  # noqa: BLE001
            log.warning("Cloud Trace exporter unavailable (%s); using local trace output", type(exc).__name__)

    maybe_set_otel_providers([OTelHooks(span_processors=[BatchSpanProcessor(ConsoleSpanExporter())])])
    log.info("OpenTelemetry trace output enabled for local development")

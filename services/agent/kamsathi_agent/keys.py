"""Gemini API key pool: spreads sessions across keys and fails over when one hits its quota.

Keys come from GOOGLE_API_KEY plus the comma-separated GOOGLE_API_KEY_FALLBACKS. A key that
returns a quota or overload error cools down for a while and the next healthy key is used.
On Vertex AI (GOOGLE_GENAI_USE_VERTEXAI=TRUE) there are no keys and the pool holds one entry.
"""
from __future__ import annotations

import itertools
import os
import threading
import time

COOLDOWN_SECONDS = float(os.getenv("KAMSATHI_KEY_COOLDOWN_SECONDS", "90"))
_RETRYABLE = ("429", "RESOURCE_EXHAUSTED", "quota", "503", "UNAVAILABLE", "overloaded", "high demand")


def _load_keys() -> list[str | None]:
    if os.getenv("GOOGLE_GENAI_USE_VERTEXAI", "").upper() in ("1", "TRUE"):
        return [None]
    keys = [os.getenv("GOOGLE_API_KEY", "").strip()]
    keys += [k.strip() for k in os.getenv("GOOGLE_API_KEY_FALLBACKS", "").split(",")]
    unique = list(dict.fromkeys(k for k in keys if k))
    return unique or [None]


def is_retryable(err: BaseException | str | None) -> bool:
    text = str(err or "")
    return any(t.lower() in text.lower() for t in _RETRYABLE)


class KeyPool:
    def __init__(self, keys: list[str | None] | None = None):
        self.keys = keys if keys is not None else _load_keys()
        self._cool_until = [0.0] * len(self.keys)
        self._rr = itertools.cycle(range(len(self.keys)))
        self._lock = threading.Lock()

    def __len__(self) -> int:
        return len(self.keys)

    def order(self) -> list[int]:
        """Key indexes to try for a new session: healthy keys first (round robin), then cooling ones."""
        with self._lock:
            start = next(self._rr)
            idx = [(start + i) % len(self.keys) for i in range(len(self.keys))]
            now = time.monotonic()
            return sorted(idx, key=lambda i: self._cool_until[i] > now)

    def cool_down(self, index: int) -> None:
        with self._lock:
            self._cool_until[index] = time.monotonic() + COOLDOWN_SECONDS

    def status(self) -> list[dict]:
        now = time.monotonic()
        return [{"key": i + 1, "cooling_seconds": max(0, round(self._cool_until[i] - now))} for i in range(len(self.keys))]


pool = KeyPool()

import os
import socket
import subprocess
import time
from pathlib import Path

import httpx
import pytest

OPS_DIR = Path(__file__).resolve().parents[2] / "ops-api"


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


PORT = _free_port()
os.environ["OPS_API_URL"] = f"http://127.0.0.1:{PORT}"
os.environ["OPS_SERVICE_KEY"] = "test-key"


@pytest.fixture(scope="session", autouse=True)
def ops_api():
    env = {**os.environ, "PORT": str(PORT), "OPS_DB_PATH": ":memory:", "OPS_SERVICE_KEY": "test-key"}
    proc = subprocess.Popen(["node", "--no-warnings", "src/server.js"], cwd=OPS_DIR, env=env,
                            stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    for _ in range(50):
        try:
            if httpx.get(f"http://127.0.0.1:{PORT}/health").status_code == 200:
                break
        except httpx.HTTPError:
            time.sleep(0.1)
    else:
        proc.kill()
        raise RuntimeError("ops-api did not start")
    yield f"http://127.0.0.1:{PORT}"
    proc.terminate()
    proc.wait(5)


class FakeToolContext:
    def __init__(self, worker_id: str, language: str = "hi"):
        self.state = {"worker_id": worker_id, "session_id": "pytest", "language": language}


@pytest.fixture
def ramesh():
    return FakeToolContext("W-101")

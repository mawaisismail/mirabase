import os
import sys
from pathlib import Path

import pytest

# No telemetry export from Agent Framework's OpenTelemetry spans; these tests make no call beyond 127.0.0.1.
os.environ["OTEL_SDK_DISABLED"] = "true"

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "_testing"))

from fakes import FakeServer  # noqa: E402


@pytest.fixture
def server():
    fake = FakeServer()
    yield fake
    fake.stop()

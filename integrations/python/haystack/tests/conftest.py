import os
import sys
from pathlib import Path

import pytest

# No usage statistics from Haystack; these tests make no call beyond 127.0.0.1.
os.environ["HAYSTACK_TELEMETRY_ENABLED"] = "False"

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "_testing"))

from fakes import SPACE, FakeServer  # noqa: E402

KEY = "mb_test_key"


@pytest.fixture
def server(monkeypatch):
    fake = FakeServer()
    fake.with_default_space(SPACE)
    monkeypatch.setenv("MIRABASE_API_KEY", KEY)
    monkeypatch.setenv("MIRABASE_API_URL", fake.url)
    yield fake
    fake.stop()

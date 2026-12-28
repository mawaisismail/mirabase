import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "_testing"))

from fakes import FakeServer  # noqa: E402


@pytest.fixture
def server():
    fake = FakeServer()
    yield fake
    fake.stop()

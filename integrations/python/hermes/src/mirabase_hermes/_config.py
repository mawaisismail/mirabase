"""The settings of one profile, and the profile they belong to.

``<hermes_home>/mirabase/config.json`` holds ``space`` (required), ``owners`` and ``home``: the profile home the
settings were first used in. A copied or imported profile brings the file along, and Hermes calls no hook for one, so a
``home`` that is not where the file lies is what tells a copy from the original.
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path
from typing import Any


def config_path(home: Path) -> Path:
    return home / "mirabase" / "config.json"


def read_config(home: Path) -> dict[str, Any]:
    """``{}`` when there is no file."""
    try:
        config = json.loads(config_path(home).read_text(encoding="utf-8"))
    except FileNotFoundError:
        return {}
    if not isinstance(config, dict):
        raise ValueError("not a JSON object")
    return config


def claim(home: Path, config: dict[str, Any]) -> None:
    """Record that the settings belong to the profile at ``home``."""
    path = config_path(home)
    # Replaced in one step: a crash leaves the old file or the new one, never half of one. Sessions can start at once,
    # in threads of one process too, so each writes a file of its own.
    descriptor, new = tempfile.mkstemp(dir=path.parent)
    with os.fdopen(descriptor, "w", encoding="utf-8") as file:
        file.write(json.dumps({**config, "home": str(home.resolve())}, indent=2) + "\n")
    os.replace(new, path)


def copied_from(home: Path, config: dict[str, Any]) -> str | None:
    """The other profile home these settings belong to, or ``None`` when they are this profile's."""
    recorded = config.get("home")
    return None if recorded is None or recorded == str(home.resolve()) else str(recorded)


def renamed(old_home: Path, home: Path) -> None:
    """The profile moved from ``old_home`` to ``home``. Settings of a third profile stay as they are: renaming a copy
    does not make it the original."""
    config = read_config(home)
    if config.get("home") == str(old_home.resolve()):
        claim(home, config)


def clear(home: Path) -> None:
    """Remove what a new profile got from the one it was cloned from: the settings and the unsent turns."""
    if read_config(home).get("home") == str(home.resolve()):
        return
    for path in (config_path(home), *config_path(home).parent.glob("outbox.db*")):
        path.unlink(missing_ok=True)

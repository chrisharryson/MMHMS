from __future__ import annotations

import sys
from pathlib import Path


def ensure_repo_on_path() -> Path:
    """Ensure the MMHMS repo root is on sys.path so we can import existing ML modules unchanged."""
    # backend/app/ -> backend/ -> repo root
    repo_root = Path(__file__).resolve().parents[3]
    repo_root_str = str(repo_root)
    if repo_root_str not in sys.path:
        sys.path.insert(0, repo_root_str)
    return repo_root

"""Editor hosting configuration."""

from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class AppConfig:
    """Keep local hosting independent of the current working directory."""

    root: Path = Path(__file__).resolve().parent.parent
    host: str = "127.0.0.1"
    port: int = 8000

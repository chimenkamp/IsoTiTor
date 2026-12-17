"""Verify the shell launcher from outside a copy of the project."""

from __future__ import annotations

import os
import sys
from pathlib import Path
from select import select
from shutil import copy2, copytree, ignore_patterns, which
from subprocess import PIPE, STDOUT, CompletedProcess, Popen, run
from tempfile import TemporaryDirectory
from unittest import TestCase
from urllib.request import urlopen

from src.configuration import AppConfig

ROOT: Path = AppConfig().root
LAUNCHER: str = "start.sh"
KIT: Path = Path("isometric-factory-kit")
BUILD: Path = Path("dist/index.html")
TIMEOUT_SECONDS: float = 10.0


class LauncherTests(TestCase):
    """Exercise Python-only startup and missing prerequisites without downloading."""

    root: Path
    environment: dict[str, str]

    def setUp(self) -> None:
        """
        Isolate the app in a directory with spaces, a free port and no npm.

        :return: None.
        """
        folder: TemporaryDirectory[str] = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name) / "Isometric Tiles workspace"
        self.root.mkdir()
        for name in (
            LAUNCHER,
            "main.py",
            "index.html",
            "package.json",
            "package-lock.json",
            "tsconfig.json",
        ):
            copy2(ROOT / name, self.root / name)
        for directory in ("src", "public", "dist"):
            copytree(
                ROOT / directory,
                self.root / directory,
                ignore=ignore_patterns("__pycache__"),
            )
        for path in (KIT / "manifest.json", KIT / "examples/factory-layout.json"):
            (self.root / path).parent.mkdir(parents=True, exist_ok=True)
            copy2(ROOT / path, self.root / path)
        config: Path = self.root / "src/configuration.py"
        port: str = f"port: int = {AppConfig().port}"
        config.write_text(config.read_text().replace(port, "port: int = 0"))
        (self.root / BUILD).touch()
        for program in ("dirname", "find"):
            resolved: str | None = which(program)
            assert resolved is not None
            (self.root / program).symlink_to(resolved)
        (self.root / "python3").symlink_to(sys.executable)
        self.environment = {**os.environ, "PATH": str(self.root)}

    def test_launch(self) -> None:
        """
        Fetch the built page using only the launcher and Python.

        :return: None.
        """
        with Popen(
            [self.root / LAUNCHER],
            cwd=self.root.parent,
            env=self.environment,
            stdout=PIPE,
            stderr=STDOUT,
            text=True,
        ) as process:
            try:
                assert process.stdout is not None
                self.assertTrue(select([process.stdout], [], [], TIMEOUT_SECONDS)[0])
                line: str = process.stdout.readline().strip()
                self.assertTrue(line.startswith("Open http://127.0.0.1:"), line)
                with urlopen(
                    line.removeprefix("Open "), timeout=TIMEOUT_SECONDS
                ) as page:
                    self.assertEqual(page.read(), (self.root / BUILD).read_bytes())
            finally:
                process.terminate()

    def check_requirement(self, tool: str) -> None:
        """
        Check the diagnostic for a missing program.

        :param tool: Missing command that should be mentioned.
        :return: None.
        """
        result: CompletedProcess[str] = run(
            [self.root / LAUNCHER],
            cwd=self.root.parent,
            env=self.environment,
            check=False,
            capture_output=True,
            text=True,
            timeout=TIMEOUT_SECONDS,
        )
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("Isometric Tiles", result.stderr)
        self.assertIn(tool, result.stderr)

    def test_missing_build(self) -> None:
        """
        Detect a missing production page.

        :return: None.
        """
        (self.root / BUILD).unlink()
        self.check_requirement("npm")

    def test_new_source(self) -> None:
        """
        Detect a newer asset definition in a nested directory.

        :return: None.
        """
        nested: Path = self.root / "src/tiles"
        nested.mkdir(exist_ok=True)
        tile: Path = nested / "project.ts"
        copy2(ROOT / "src/project.ts", tile)
        tile.touch()
        self.check_requirement("npm")

    def test_new_public_asset(self) -> None:
        """
        Detect artwork added under the public tiles directory.

        :return: None.
        """
        nested: Path = self.root / "public/tiles"
        nested.mkdir(exist_ok=True)
        tile: Path = nested / "forklift.png"
        copy2(ROOT / KIT / "png/logistics/forklift--r000.png", tile)
        tile.touch()
        self.check_requirement("npm")

    def test_missing_python(self) -> None:
        """
        Identify a missing Python interpreter before starting a build.

        :return: None.
        """
        (self.root / "python3").unlink()
        self.check_requirement("python3")

    def test_missing_assembled_tiles(self) -> None:
        """
        Recover a build missing the expansion artwork.

        :return: None.
        """
        folder: Path = self.root / "dist/tiles"
        if folder.is_dir():
            folder.rename(self.root / "unused-art")
        self.check_requirement("npm")

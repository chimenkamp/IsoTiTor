"""Serve the editor and its original factory artwork on one origin."""

from errno import EADDRINUSE
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import ClassVar
from urllib.parse import unquote

from src.configuration import AppConfig

BUILD: str = "dist"
INDEX: str = "index.html"
KIT: str = "isometric-factory-kit"
MANIFEST: str = "manifest.json"
NOT_FOUND: str = ""


class EditorServer(ThreadingHTTPServer):
    """Allow simultaneous asset requests from multiple browser windows."""

    request_queue_size: int = 64


class EditorHandler(SimpleHTTPRequestHandler):
    """Limit GET and HEAD requests to files in the two public directories."""

    protocol_version: str = "HTTP/1.1"
    disable_nagle_algorithm: ClassVar[bool] = True

    def translate_path(self, path: str) -> str:
        """
        Resolve public files and reject directory or out-of-root requests.

        :param path: Request path, potentially including a query string.
        :return: File name or an empty name for the standard handler's 404.
        """
        route: str = unquote(path.partition("?")[0]).removeprefix("/")
        relative: Path = Path(route or INDEX)
        if relative.is_absolute() or any(p.startswith(".") for p in relative.parts):
            return NOT_FOUND
        in_kit: bool = relative.is_relative_to(KIT)
        base: Path = Path(self.directory) / (KIT if in_kit else BUILD)
        filename: Path = relative.relative_to(KIT) if in_kit else relative
        try:
            target: Path = (base / filename).resolve(strict=True)
            if target.is_relative_to(base) and target.is_file():
                return str(target)
        except (OSError, ValueError, RuntimeError):
            # Missing files, invalid path bytes and symlink loops are all 404s.
            return NOT_FOUND
        return NOT_FOUND


def create_server(config: AppConfig) -> ThreadingHTTPServer:
    """
    Verify the installation and bind the local HTTP server.

    :param config: Editor location and listening address.
    :return: Bound HTTP server.
    """
    root: Path = config.root.resolve()
    if not (root / BUILD / INDEX).is_file():
        raise SystemExit("Editor build missing. Run npm install and npm run build.")
    if not (root / KIT / MANIFEST).is_file():
        raise SystemExit(f"Factory kit missing. Restore {root / KIT / MANIFEST}.")
    handler: partial[EditorHandler] = partial(EditorHandler, directory=str(root))
    try:
        return EditorServer((config.host, config.port), handler)
    except OSError as error:
        if error.errno != EADDRINUSE:
            raise
        raise SystemExit(
            f"Port {config.port} is already in use. If Isometric Tiles is running, "
            f"open http://{config.host}:{config.port}/"
        ) from error


def run_server(config: AppConfig) -> None:
    """
    Serve the editor until the user presses Ctrl+C.

    :param config: Local hosting configuration.
    :return: None.
    """
    server: ThreadingHTTPServer = create_server(config)
    with server:
        print(f"Open http://{config.host}:{server.server_port}/", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("Editor stopped.")

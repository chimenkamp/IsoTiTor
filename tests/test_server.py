"""Verify the editor's local HTTP routes and startup diagnostics."""

from __future__ import annotations

from http import HTTPStatus
from http.client import HTTPConnection, HTTPResponse
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import copyfile
from socket import socket
from tempfile import TemporaryDirectory
from threading import Thread
from unittest import TestCase

from src.configuration import AppConfig
from src.server import create_server

KIT: str = "isometric-factory-kit"
MANIFEST: Path = Path(KIT) / "manifest.json"
INDEX: bytes = b"<title>Editor</title>"
EPHEMERAL_PORT: int = 0
TIMEOUT_SECONDS: float = 5.0
POLL_SECONDS: float = 0.01


class ServerTests(TestCase):
    """Make HTTP requests against a disposable build and real kit manifest."""

    root: Path
    server: ThreadingHTTPServer

    def setUp(self) -> None:
        """
        Start a loopback server and register cleanup in shutdown order.

        :return: None.
        """
        folder: TemporaryDirectory[str] = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        build: Path = self.root / "dist"
        build.mkdir()
        (build / "index.html").write_bytes(INDEX)
        (self.root / KIT).mkdir()
        copyfile(AppConfig().root / MANIFEST, self.root / MANIFEST)
        self.server = create_server(AppConfig(root=self.root, port=EPHEMERAL_PORT))
        self.addCleanup(self.server.server_close)
        worker: Thread = Thread(target=self.server.serve_forever, args=(POLL_SECONDS,))
        worker.start()
        self.addCleanup(worker.join)
        self.addCleanup(self.server.shutdown)

    def request(self, target: str) -> tuple[int, bytes]:
        """
        Fetch an unmodified HTTP request target from the test server.

        :param target: Path including any query string.
        :return: Status and response body.
        """
        client: HTTPConnection = HTTPConnection(
            AppConfig().host, self.server.server_port, timeout=TIMEOUT_SECONDS
        )
        try:
            client.request("GET", target)
            response: HTTPResponse = client.getresponse()
            return response.status, response.read()
        finally:
            client.close()

    def test_keep_alive(self) -> None:
        """
        Load multiple editor resources over one TCP connection.

        :return: None.
        """
        client: HTTPConnection = HTTPConnection(
            AppConfig().host, self.server.server_port, timeout=TIMEOUT_SECONDS
        )
        self.addCleanup(client.close)
        client.request("GET", "/")
        self.assertEqual(client.getresponse().read(), INDEX)
        self.assertIsNotNone(client.sock)
        connection: socket | None = client.sock
        client.request("GET", f"/{MANIFEST}")
        self.assertEqual(
            client.getresponse().read(), (AppConfig().root / MANIFEST).read_bytes()
        )
        self.assertIs(client.sock, connection)

    def test_build(self) -> None:
        """
        Check the entry point and nested build assets.

        :return: None.
        """
        assets: Path = self.root / "dist" / "assets"
        assets.mkdir()
        script: bytes = b"export const value = 1"
        (assets / "app.js").write_bytes(script)
        self.assertEqual(self.request("/"), (HTTPStatus.OK, INDEX))
        self.assertEqual(self.request("/assets/app.js?v=1"), (HTTPStatus.OK, script))

    def test_manifest(self) -> None:
        """
        Serve the original kit manifest without copying it to the build.

        :return: None.
        """
        expected: bytes = (AppConfig().root / MANIFEST).read_bytes()
        self.assertEqual(self.request(f"/{MANIFEST}"), (HTTPStatus.OK, expected))

    def test_private_paths(self) -> None:
        """
        Deny directory listings, traversal, hidden files and symlink escapes.

        :return: None.
        """
        secret: Path = self.root / "private.txt"
        secret.write_bytes(b"private")
        (self.root / "dist" / "escaped").symlink_to(secret)
        (self.root / KIT / ".hidden").write_bytes(b"hidden")
        paths: tuple[str, ...] = (
            f"/{KIT}/",
            f"/{KIT}/.hidden",
            "/private.txt",
            "/../private.txt",
            f"/{KIT}/%2e%2e/private.txt",
            "/escaped",
            "/%00",
            "/missing",
        )
        for path in paths:
            with self.subTest(path=path):
                self.assertEqual(self.request(path)[0], HTTPStatus.NOT_FOUND)

    def test_missing_build(self) -> None:
        """
        Provide the build command when the bundle is missing.

        :return: None.
        """
        config: AppConfig = AppConfig(root=self.root / KIT, port=EPHEMERAL_PORT)
        with self.assertRaisesRegex(SystemExit, "npm run build"):
            create_server(config)

    def test_missing_kit(self) -> None:
        """
        Identify a missing kit before starting the editor.

        :return: None.
        """
        incomplete: Path = self.root / "incomplete"
        build: Path = incomplete / "dist"
        build.mkdir(parents=True)
        (build / "index.html").write_bytes(INDEX)
        config: AppConfig = AppConfig(root=incomplete, port=EPHEMERAL_PORT)
        with self.assertRaisesRegex(SystemExit, "manifest.json"):
            create_server(config)

    def test_address_in_use(self) -> None:
        """
        Identify a duplicate launch and include the existing local address.

        :return: None.
        """
        config: AppConfig = AppConfig(root=self.root, port=self.server.server_port)
        address: str = f"http://{config.host}:{config.port}/"
        with self.assertRaises(SystemExit) as failure:
            create_server(config)
        self.assertIn("already in use", str(failure.exception))
        self.assertIn("Isometric Tiles", str(failure.exception))
        self.assertIn(address, str(failure.exception))

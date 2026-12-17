"""Start the local tile editor."""

from src.configuration import AppConfig
from src.server import run_server


def main() -> None:
    """
    Configure and start the editor.

    :return: None.
    """
    config: AppConfig = AppConfig()
    run_server(config)


if __name__ == "__main__":
    main()

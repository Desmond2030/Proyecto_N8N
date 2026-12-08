"""Entrypoint to launch both the shared FastAPI API and the web UI."""

import argparse
import os
from pathlib import Path
import sys

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

import uvicorn  # noqa: E402


def parse_reload(value: str) -> bool:
    """Reject typos rather than silently changing the development mode."""
    normalized = value.strip().lower()
    if normalized in {"1", "true", "yes", "on"}:
        return True
    if normalized in {"0", "false", "no", "off"}:
        return False
    raise argparse.ArgumentTypeError("WEB_RELOAD debe ser true o false")


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Servidor F&E Anime Figures (FastAPI + Web UI)")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument(
        "--reload", action=argparse.BooleanOptionalAction,
        default=None, help="Recarga de Python; por defecto usa WEB_RELOAD o false",
    )
    args = parser.parse_args(argv)
    if not 1 <= args.port <= 65535:
        parser.error("--port debe estar entre 1 y 65535")
    try:
        reload_enabled = args.reload if args.reload is not None else parse_reload(
            os.getenv("WEB_RELOAD", "false")
        )
    except argparse.ArgumentTypeError as exc:
        parser.error(str(exc))
    uvicorn.run(
        "UI.api.main:app", host=args.host, port=args.port,
        reload=reload_enabled,
        reload_dirs=[str(Path(__file__).resolve().parent)] if reload_enabled else None,
        proxy_headers=True,
        forwarded_allow_ips=os.getenv("FORWARDED_ALLOW_IPS", "127.0.0.1"),
    )


if __name__ == "__main__":
    main()

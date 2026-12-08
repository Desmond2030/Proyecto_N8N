"""Unit tests for UI.api.run launcher flags, WEB_RELOAD parsing, and proxy forwarding."""

from __future__ import annotations

import argparse
import os
from pathlib import Path
import unittest
from unittest import mock

from UI.api import run as run_mod


class RunLauncherTests(unittest.TestCase):
    def test_parse_reload_accepts_valid_booleans_and_rejects_typos(self) -> None:
        for val in ("1", "true", "TRUE", " yes ", "on"):
            self.assertTrue(run_mod.parse_reload(val))
        for val in ("0", "false", "FALSE", " no ", "off"):
            self.assertFalse(run_mod.parse_reload(val))
        for bad in ("tru", "maybe", ""):
            with self.assertRaises(argparse.ArgumentTypeError):
                run_mod.parse_reload(bad)

    def test_main_defaults_without_env_reload(self) -> None:
        env = {k: v for k, v in os.environ.items() if k not in {"WEB_RELOAD", "FORWARDED_ALLOW_IPS"}}
        with mock.patch.dict(os.environ, env, clear=True), mock.patch("UI.api.run.uvicorn.run") as run_mock:
            run_mod.main([])
        run_mock.assert_called_once_with(
            "UI.api.main:app",
            host="127.0.0.1",
            port=8000,
            reload=False,
            reload_dirs=None,
            proxy_headers=True,
            forwarded_allow_ips="127.0.0.1",
        )

    def test_main_web_reload_env_and_cli_override(self) -> None:
        expected_dir = str(Path(run_mod.__file__).resolve().parent)
        with mock.patch.dict(os.environ, {"WEB_RELOAD": "true", "FORWARDED_ALLOW_IPS": "172.18.0.5"}, clear=False):
            with mock.patch("UI.api.run.uvicorn.run") as run_mock:
                run_mod.main(["--host", "0.0.0.0", "--port", "8010"])
            run_mock.assert_called_once_with(
                "UI.api.main:app",
                host="0.0.0.0",
                port=8010,
                reload=True,
                reload_dirs=[expected_dir],
                proxy_headers=True,
                forwarded_allow_ips="172.18.0.5",
            )

            with mock.patch("UI.api.run.uvicorn.run") as no_reload_mock:
                run_mod.main(["--no-reload"])
            self.assertFalse(no_reload_mock.call_args.kwargs["reload"])
            self.assertIsNone(no_reload_mock.call_args.kwargs["reload_dirs"])

        with mock.patch.dict(os.environ, {"WEB_RELOAD": "false"}, clear=False):
            with mock.patch("UI.api.run.uvicorn.run") as cli_reload_mock:
                run_mod.main(["--reload"])
            self.assertTrue(cli_reload_mock.call_args.kwargs["reload"])
            self.assertEqual(cli_reload_mock.call_args.kwargs["reload_dirs"], [expected_dir])

    def test_main_rejects_invalid_port_or_reload_value(self) -> None:
        with self.assertRaises(SystemExit):
            run_mod.main(["--port", "70000"])
        with mock.patch.dict(os.environ, {"WEB_RELOAD": "invalid_val"}, clear=False):
            with self.assertRaises(SystemExit):
                run_mod.main([])


if __name__ == "__main__":
    unittest.main()

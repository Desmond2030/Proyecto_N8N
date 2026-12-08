"""Prueba SQL en un cluster temporal aislado; no conecta al PostgreSQL del proyecto."""
from __future__ import annotations

import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--pg-bin", required=True, type=Path)
    args = parser.parse_args()
    sql_dir = Path(__file__).resolve().parents[1]
    root = Path(tempfile.mkdtemp(prefix="fe-sql-")).resolve()
    data = root / "data"
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = str(sock.getsockname()[1])
    env = dict(os.environ)
    for key in tuple(env):
        if key.startswith("PG"):
            env.pop(key)
    env["PGCLIENTENCODING"] = "UTF8"
    env["PGCONNECT_TIMEOUT"] = "5"

    def run(executable: str, *argv: str, check: bool = True) -> subprocess.CompletedProcess:
        executable_path = args.pg_bin / (executable + (".exe" if os.name == "nt" else ""))
        # Archivos en lugar de pipes: procesos internos de initdb en Windows
        # pueden heredar un pipe e impedir que communicate() termine.
        with tempfile.TemporaryFile() as stdout, tempfile.TemporaryFile() as stderr:
            result = subprocess.run(
                [str(executable_path), *argv], stdout=stdout, stderr=stderr,
                env=env, timeout=60, stdin=subprocess.DEVNULL,
                creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            )
            stdout.seek(0)
            stderr.seek(0)
            result.stdout = stdout.read().decode("utf-8", errors="replace")
            result.stderr = stderr.read().decode("utf-8", errors="replace")
        if check and result.returncode:
            raise RuntimeError(f"{executable} fallo:\n{result.stdout}\n{result.stderr}")
        return result

    def psql(*argv: str, db: str = "fe_anime_figures", check: bool = True):
        return run("psql", "-X", "-h", "127.0.0.1", "-p", port, "-U", "fe_test",
                   "-d", db, "-v", "ON_ERROR_STOP=1", *argv, check=check)

    def query(sql: str, check: bool = True):
        return psql("-At", "-c", sql, check=check)

    started = False
    try:
        print(run("postgres", "--version").stdout.strip(), flush=True)
        run("initdb", "-D", str(data), "-U", "fe_test", "--auth=trust", "--encoding=UTF8", "--no-locale")
        # Solo loopback, puerto efímero y directorio creado por este proceso.
        run("pg_ctl", "-D", str(data), "-l", str(root / "server.log"), "-w", "start",
            "-o", f"-h 127.0.0.1 -p {port}")
        started = True
        psql("-f", str(sql_dir / "00_crear_base.sql"), db="postgres")
        psql("-f", str(sql_dir / "01_esquema.sql"))
        psql("-f", str(sql_dir / "02_operaciones.sql"))
        psql("-f", str(sql_dir / "04_seed_catalogo.sql"))
        assert query("SELECT count(*) FROM public.catalogo_productos WHERE stock = 0").stdout.strip() == "12"
        templates = "\n".join(line for line in (sql_dir / "03_consultas_n8n.sql").read_text(encoding="utf-8").splitlines()
                              if not line.lstrip().startswith("--"))
        statements = [statement.strip() for statement in templates.split(";") if statement.strip()]
        assert len(statements) == 11, len(statements)
        for index, statement in enumerate(statements):
            psql("-c", f"PREPARE plantilla_{index} AS {statement}")
        result = psql("-f", str(sql_dir / "tests" / "regresion.sql"))
        print(result.stderr.strip(), flush=True)
        assert query("SHOW timezone").stdout.strip() == "UTC"
        tables = json.loads(query("SELECT json_agg(tablename ORDER BY tablename) FROM pg_tables WHERE schemaname='public'").stdout)
        assert tables == sorted(["clientes", "catalogo_productos", "movimientos_inventario",
                                 "pedidos", "pedido_items", "logistica_entregas", "solicitudes_operador"])
        query("INSERT INTO catalogo_productos (id,sku,nombre,categoria,subtema,precio,stock) "
              "VALUES ('race','TEST-RACE','Prueba','prueba','prueba',100,1)")

        def prepare(key: str) -> str:
            # Valores constantes de pruebas, nunca interpolar datos de usuarios así.
            sql = "SELECT id FROM preparar_pedido('" + key + "','race@example.invalid','Prueba'," \
                  "'[{\"producto_id\":\"race\",\"cantidad\":1}]')"
            return query(sql).stdout.strip()

        with ThreadPoolExecutor(max_workers=2) as pool:
            ids = list(pool.map(prepare, ["race-same", "race-same"]))
        assert ids[0] == ids[1], ids
        other = prepare("race-other")

        def confirm(order_id: str):
            return query(f"SELECT id FROM confirmar_ticket('{order_id}','T-' || '{order_id}',now())", check=False)

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(confirm, [ids[0], other]))
        assert sum(r.returncode == 0 for r in results) == 1, results
        assert "Stock insuficiente" in next(r.stderr for r in results if r.returncode)
        assert query("SELECT stock FROM catalogo_productos WHERE id='race'").stdout.strip() == "0"
        assert query("SELECT count(*) FROM movimientos_inventario WHERE producto_id='race'").stdout.strip() == "1"
        winner = query("SELECT id FROM pedidos WHERE ticket_enviado").stdout.strip()
        with ThreadPoolExecutor(max_workers=2) as pool:
            retries = list(pool.map(confirm, [winner, winner]))
        assert all(r.returncode == 0 for r in retries)
        assert query("SELECT count(*) FROM movimientos_inventario WHERE producto_id='race'").stdout.strip() == "1"

        query("CREATE ROLE fe_n8n_test NOLOGIN; GRANT USAGE ON SCHEMA public TO fe_n8n_test; "
              "GRANT EXECUTE ON FUNCTION public.confirmar_ticket(uuid,text,timestamptz) TO fe_n8n_test")
        assert query("SET ROLE fe_n8n_test; UPDATE catalogo_productos SET stock=5", check=False).returncode != 0
        assert query("SET ROLE fe_n8n_test; SELECT password_hash FROM clientes", check=False).returncode != 0
        query(f"SET ROLE fe_n8n_test; SELECT id FROM confirmar_ticket('{winner}','T-' || '{winner}',now())")
        print("OK: siete tablas, once consultas parametrizadas, UTC, regresion SQL, preparacion concurrente, ultima unidad, "
              "confirmacion repetida y permisos del rol n8n.", flush=True)
    finally:
        if started:
            run("pg_ctl", "-D", str(data), "-w", "stop", "-m", "fast")
        # Comprobar el destino absoluto antes de eliminar solo nuestro cluster temporal.
        temp_root = Path(tempfile.gettempdir()).resolve()
        if root.parent != temp_root or not root.name.startswith("fe-sql-"):
            raise RuntimeError(f"Ruta temporal inesperada; no se elimina: {root}")
        shutil.rmtree(root)


if __name__ == "__main__":
    main()

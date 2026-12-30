#!/usr/bin/env python3
"""
Safe online SQLite backup & restore-verification utility for GoodDeeds.space.

Uses sqlite3.Connection.backup() so snapshots are ACID-consistent even while the
live server is actively serving traffic in WAL mode. Runs PRAGMA integrity_check
on every created backup and supports optional retention pruning and restore tests.

Usage:
  python3 scripts/backup_sqlite.py                     # backup DB_PATH -> ./backups/
  python3 scripts/backup_sqlite.py --dest /var/data/backups --keep 14
  python3 scripts/backup_sqlite.py --verify-restore /path/to/backup.db
"""

import argparse
import datetime
import os
import sqlite3
import sys
import tempfile


def resolve_default_db_path() -> str:
    env_path = (os.environ.get("DB_PATH") or "").strip()
    if env_path:
        return env_path
    repo_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    return os.path.join(repo_root, "gooddeeds.db")


def create_verified_backup(src_db_path: str, dest_file_path: str) -> dict:
    """
    Creates an online WAL-safe SQLite backup from src_db_path to dest_file_path,
    verifies PRAGMA integrity_check == 'ok', and returns summary metadata.
    """
    if not os.path.exists(src_db_path):
        raise FileNotFoundError(f"Source database not found: {src_db_path}")

    dest_dir = os.path.dirname(os.path.abspath(dest_file_path))
    if dest_dir:
        os.makedirs(dest_dir, exist_ok=True)

    tmp_path = f"{dest_file_path}.tmp.{os.getpid()}"
    src_conn = None
    dst_conn = None
    try:
        src_conn = sqlite3.connect(src_db_path, timeout=30.0)
        dst_conn = sqlite3.connect(tmp_path)
        src_conn.backup(dst_conn)
        dst_conn.commit()

        check_row = dst_conn.execute("PRAGMA integrity_check").fetchone()
        integrity = str(check_row[0]) if check_row else "unknown"
        if integrity.lower() != "ok":
            raise RuntimeError(f"Backup integrity_check failed: {integrity}")

        tables = [
            r[0]
            for r in dst_conn.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            ).fetchall()
        ]
        user_count = 0
        if "users" in tables:
            user_count = int(dst_conn.execute("SELECT COUNT(*) FROM users").fetchone()[0] or 0)
        dst_conn.close()
        dst_conn = None
        src_conn.close()
        src_conn = None

        os.replace(tmp_path, dest_file_path)
        size_bytes = os.path.getsize(dest_file_path)
        return {
            "source": src_db_path,
            "destination": dest_file_path,
            "size_bytes": size_bytes,
            "integrity": integrity,
            "table_count": len(tables),
            "user_count": user_count,
        }
    except Exception:
        if dst_conn is not None:
            try:
                dst_conn.close()
            except Exception:
                pass
        if src_conn is not None:
            try:
                src_conn.close()
            except Exception:
                pass
        if os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except OSError:
                pass
        raise


def verify_restore_snapshot(backup_path: str) -> dict:
    """
    Copies backup_path into an isolated temporary file, runs PRAGMA integrity_check,
    and reports key table row counts to verify the snapshot is cleanly restorable.
    """
    if not os.path.exists(backup_path):
        raise FileNotFoundError(f"Backup file not found: {backup_path}")
    with tempfile.TemporaryDirectory(prefix="gooddeeds-restore-check-") as td:
        test_db = os.path.join(td, "restored.db")
        src = sqlite3.connect(backup_path)
        dst = sqlite3.connect(test_db)
        try:
            src.backup(dst)
            dst.commit()
            integrity = dst.execute("PRAGMA integrity_check").fetchone()[0]
            if str(integrity).lower() != "ok":
                raise RuntimeError(f"Restored DB failed integrity_check: {integrity}")
            counts = {}
            for tbl in ("users", "groups", "feed_items", "volunteer_profiles", "dm_threads", "service_hours"):
                exists = dst.execute(
                    "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (tbl,)
                ).fetchone()
                if exists:
                    counts[tbl] = int(dst.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0] or 0)
            return {"backup": backup_path, "integrity": integrity, "counts": counts}
        finally:
            dst.close()
            src.close()


def prune_old_backups(dest_dir: str, keep: int) -> list:
    if keep <= 0 or not os.path.isdir(dest_dir):
        return []
    candidates = sorted(
        [
            os.path.join(dest_dir, f)
            for f in os.listdir(dest_dir)
            if f.startswith("gooddeeds-backup-") and f.endswith(".db")
        ],
        reverse=True,
    )
    removed = []
    for old_path in candidates[keep:]:
        try:
            os.remove(old_path)
            removed.append(old_path)
        except OSError:
            pass
    return removed


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(description="Safe online SQLite backup for GoodDeeds.space")
    parser.add_argument("--db", default=resolve_default_db_path(), help="Path to source SQLite DB")
    parser.add_argument("--dest", default="backups", help="Directory to store backup snapshots")
    parser.add_argument("--keep", type=int, default=14, help="Number of recent backups to retain (0 = keep all)")
    parser.add_argument("--verify-restore", dest="verify_restore", default="", help="Verify restoring an existing backup file")
    args = parser.parse_args(argv)

    if args.verify_restore:
        info = verify_restore_snapshot(args.verify_restore)
        print(f"✅ Restore verification OK ({info['integrity']}): {info['counts']}")
        return 0

    ts = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%d-%H%M%S")
    out_file = os.path.join(args.dest, f"gooddeeds-backup-{ts}.db")
    res = create_verified_backup(args.db, out_file)
    pruned = prune_old_backups(args.dest, args.keep)
    print(
        f"✅ Backup created: {res['destination']} "
        f"({res['size_bytes']} bytes, {res['table_count']} tables, {res['user_count']} users, integrity={res['integrity']})"
    )
    if pruned:
        print(f"🧹 Pruned {len(pruned)} old backup(s)")
    return 0


if __name__ == "__main__":
    sys.exit(main())

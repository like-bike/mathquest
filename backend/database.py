import sqlite3
import hashlib
import os
import secrets
from pathlib import Path
from contextlib import contextmanager
from typing import Any
import httpx

DB_PATH = Path(__file__).parent / "mathquest.db"
TURSO_URL = os.getenv("TURSO_DATABASE_URL", "").strip()
TURSO_TOKEN = os.getenv("TURSO_AUTH_TOKEN", "").strip()


def _normalize_turso_http_url(url: str) -> str:
    url = url.strip().rstrip("/")
    if url.startswith("libsql://"):
        url = "https://" + url[len("libsql://"):]
    return f"{url}/v2/pipeline"


class _TursoRow(dict):
    """Row object compatible with sqlite3.Row dict-style & index-style access."""
    def __init__(self, columns: list[str], values: list[Any]):
        super().__init__(zip(columns, values))
        self._values = values

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return super().__getitem__(key)


class _TursoCursor:
    def __init__(self, rows: list[_TursoRow], lastrowid: int | None = None):
        self._rows = rows
        self.lastrowid = lastrowid

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return self._rows


class _TursoConnection:
    """Zero-C-extension HTTP client for Turso Cloud SQLite (Hrana v2 pipeline API)."""
    def __init__(self, url: str, token: str):
        self.endpoint = _normalize_turso_http_url(url)
        self.headers = {
            "Authorization": f"Bearer {token}",
            "Content-Type": "application/json",
        }
        self._client = httpx.Client(timeout=20.0)

    @staticmethod
    def _encode_arg(val: Any) -> dict[str, Any]:
        if val is None:
            return {"type": "null"}
        if isinstance(val, bool):
            return {"type": "integer", "value": "1" if val else "0"}
        if isinstance(val, int):
            return {"type": "integer", "value": str(val)}
        if isinstance(val, float):
            return {"type": "float", "value": val}
        return {"type": "text", "value": str(val)}

    @staticmethod
    def _decode_cell(cell: dict[str, Any]) -> Any:
        t = cell.get("type")
        if t == "null":
            return None
        if t == "integer":
            return int(cell["value"])
        if t == "float":
            return float(cell["value"])
        return cell.get("value")

    def execute(self, sql: str, params: tuple | list = ()):
        stmt: dict[str, Any] = {"sql": sql}
        if params:
            stmt["args"] = [self._encode_arg(p) for p in params]
        payload = {
            "requests": [
                {"type": "execute", "stmt": stmt},
                {"type": "close"},
            ]
        }
        resp = self._client.post(self.endpoint, headers=self.headers, json=payload)
        if resp.status_code >= 400:
            raise RuntimeError(f"Turso DB error ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        first = (data.get("results") or [{}])[0]
        if first.get("type") == "error":
            raise RuntimeError(f"Turso SQL error: {first.get('error', {}).get('message')}")
        res = first.get("response", {}).get("result", {})
        cols = [c.get("name", f"col{i}") for i, c in enumerate(res.get("cols") or [])]
        rows = [
            _TursoRow(cols, [self._decode_cell(cell) for cell in r])
            for r in (res.get("rows") or [])
        ]
        last_id_raw = res.get("last_insert_rowid")
        lastrowid = int(last_id_raw) if last_id_raw is not None else None
        return _TursoCursor(rows, lastrowid=lastrowid)

    def executescript(self, script: str):
        statements = [s.strip() for s in script.split(";") if s.strip()]
        reqs = [{"type": "execute", "stmt": {"sql": s}} for s in statements]
        reqs.append({"type": "close"})
        resp = self._client.post(self.endpoint, headers=self.headers, json={"requests": reqs})
        if resp.status_code >= 400:
            raise RuntimeError(f"Turso script error ({resp.status_code}): {resp.text[:300]}")
        data = resp.json()
        for item in data.get("results") or []:
            if item.get("type") == "error":
                raise RuntimeError(f"Turso SQL error: {item.get('error', {}).get('message')}")

    def commit(self):
        pass

    def rollback(self):
        pass

    def close(self):
        self._client.close()


def is_cloud_db() -> bool:
    return bool(TURSO_URL and TURSO_TOKEN)


def get_connection():
    if is_cloud_db():
        return _TursoConnection(TURSO_URL, TURSO_TOKEN)
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


@contextmanager
def db_session():
    conn = get_connection()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def hash_password(password: str, salt: str | None = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        salt, _ = stored_hash.split("$", 1)
    except ValueError:
        return False
    return secrets.compare_digest(hash_password(password, salt), stored_hash)


def _ensure_column(conn, table: str, column: str, definition: str):
    cols = {row["name"] for row in conn.execute(f"PRAGMA table_info({table})").fetchall()}
    if column not in cols:
        conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {definition}")


def init_db():
    with db_session() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                username TEXT UNIQUE NOT NULL,
                email TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                display_name TEXT NOT NULL,
                avatar_color TEXT NOT NULL DEFAULT '#06b6d4',
                bio TEXT NOT NULL DEFAULT '数理探索者',
                xp INTEGER NOT NULL DEFAULT 0,
                streak_days INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS courses (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                slug TEXT UNIQUE NOT NULL,
                order_index INTEGER NOT NULL UNIQUE,
                title TEXT NOT NULL,
                short_title TEXT NOT NULL,
                edition TEXT NOT NULL,
                publisher TEXT NOT NULL,
                description TEXT NOT NULL,
                accent_color TEXT NOT NULL DEFAULT 'cyan',
                badge_text TEXT NOT NULL DEFAULT '',
                video_series_title TEXT NOT NULL DEFAULT '',
                video_series_url TEXT NOT NULL DEFAULT '',
                video_lecturer TEXT NOT NULL DEFAULT '',
                video_avg_duration TEXT NOT NULL DEFAULT ''
            );

            CREATE TABLE IF NOT EXISTS chapters (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                course_id INTEGER NOT NULL,
                order_index INTEGER NOT NULL,
                volume TEXT NOT NULL DEFAULT '全册',
                title TEXT NOT NULL,
                subtitle TEXT NOT NULL,
                description TEXT NOT NULL,
                difficulty TEXT NOT NULL,
                video_title TEXT NOT NULL,
                video_url TEXT NOT NULL DEFAULT '',
                external_video_url TEXT NOT NULL DEFAULT '',
                video_lecturer TEXT NOT NULL DEFAULT '',
                video_duration TEXT NOT NULL DEFAULT '15:00',
                key_points_json TEXT NOT NULL DEFAULT '[]',
                formulas_json TEXT NOT NULL DEFAULT '[]',
                resources_json TEXT NOT NULL DEFAULT '[]',
                UNIQUE (course_id, order_index),
                FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS levels (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                chapter_id INTEGER NOT NULL,
                order_index INTEGER NOT NULL,
                title TEXT NOT NULL,
                question_type TEXT NOT NULL DEFAULT 'choice',
                difficulty TEXT NOT NULL,
                xp_reward INTEGER NOT NULL DEFAULT 50,
                prompt TEXT NOT NULL,
                options_json TEXT NOT NULL DEFAULT '[]',
                expected_answer TEXT NOT NULL,
                accepted_answers_json TEXT NOT NULL DEFAULT '[]',
                solution TEXT NOT NULL,
                hints_json TEXT NOT NULL DEFAULT '[]',
                FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_progress (
                user_id INTEGER NOT NULL,
                level_id INTEGER NOT NULL,
                status TEXT NOT NULL DEFAULT 'not_started',
                last_answer TEXT NOT NULL DEFAULT '',
                attempts INTEGER NOT NULL DEFAULT 0,
                completed_at TEXT,
                PRIMARY KEY (user_id, level_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_models (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                name TEXT NOT NULL,
                provider TEXT NOT NULL,
                auth_type TEXT NOT NULL DEFAULT 'api',
                base_url TEXT NOT NULL DEFAULT '',
                api_key TEXT NOT NULL DEFAULT '',
                model_id TEXT NOT NULL DEFAULT '',
                account_identifier TEXT NOT NULL DEFAULT '',
                plan_name TEXT NOT NULL DEFAULT '',
                web_url TEXT NOT NULL DEFAULT '',
                quota_unit TEXT NOT NULL DEFAULT 'tokens',
                quota_limit_tokens INTEGER NOT NULL DEFAULT 100000,
                quota_limit_messages INTEGER NOT NULL DEFAULT 30,
                used_tokens INTEGER NOT NULL DEFAULT 0,
                used_requests INTEGER NOT NULL DEFAULT 0,
                is_logged_in INTEGER NOT NULL DEFAULT 1,
                is_default INTEGER NOT NULL DEFAULT 0,
                is_builtin INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS chat_messages (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                model_id_ref INTEGER,
                level_id INTEGER,
                course_slug TEXT DEFAULT '',
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                tokens_used INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL DEFAULT (datetime('now')),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS wrong_book (
                user_id INTEGER NOT NULL,
                level_id INTEGER NOT NULL,
                last_wrong_answer TEXT NOT NULL DEFAULT '',
                wrong_count INTEGER NOT NULL DEFAULT 1,
                psychology TEXT NOT NULL DEFAULT '',
                plain_explanation TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY (user_id, level_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_study_time (
                user_id INTEGER NOT NULL,
                study_date TEXT NOT NULL,
                minutes INTEGER NOT NULL DEFAULT 0,
                PRIMARY KEY (user_id, study_date),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS quest_claims (
                user_id INTEGER NOT NULL,
                quest_key TEXT NOT NULL,
                claim_period TEXT NOT NULL,
                reward_questions INTEGER NOT NULL DEFAULT 0,
                claimed_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY (user_id, quest_key, claim_period),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
            );

            CREATE TABLE IF NOT EXISTS user_chapter_notes (
                user_id INTEGER NOT NULL,
                chapter_id INTEGER NOT NULL,
                content TEXT NOT NULL DEFAULT '',
                updated_at TEXT NOT NULL DEFAULT (datetime('now')),
                PRIMARY KEY (user_id, chapter_id),
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (chapter_id) REFERENCES chapters(id) ON DELETE CASCADE
            );
            """
        )

        _ensure_column(conn, "chat_messages", "course_slug", "TEXT DEFAULT ''")
        _ensure_column(conn, "users", "last_active_date", "TEXT NOT NULL DEFAULT ''")
        _ensure_column(conn, "wrong_book", "review_stage", "INTEGER NOT NULL DEFAULT 0")
        _ensure_column(conn, "wrong_book", "last_reviewed_at", "TEXT NOT NULL DEFAULT ''")
        conn.execute("UPDATE user_models SET auth_type = 'builtin' WHERE is_builtin = 1")

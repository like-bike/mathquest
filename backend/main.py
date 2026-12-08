import json
import os
import random
import secrets
import webbrowser
from datetime import date, datetime, timedelta
from pathlib import Path
from typing import Any
from urllib.parse import urlparse
from fastapi import FastAPI, Depends, HTTPException, Header, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from database import init_db, db_session, hash_password, verify_password, is_cloud_db
from seed_data import seed_all, ensure_default_models, FREE_STARTER_QUESTIONS
from math_grader import grade_math_answer, build_wrong_answer_analysis
from ai_service import call_ai_model
from ocr_service import recognize_answer_image
from knowledge_notes import get_chapter_knowledge_notes

app = FastAPI(title="MathQuest API", version="1.1.0")

UPLOADS_DIR = Path(__file__).parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
ANSWER_IMAGES_DIR = UPLOADS_DIR / "answers"
ANSWER_IMAGES_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/api/videos", StaticFiles(directory=str(UPLOADS_DIR)), name="videos")
app.mount("/api/answer-images", StaticFiles(directory=str(ANSWER_IMAGES_DIR)), name="answer_images")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()
    seed_all()


# ---------- Serialization Helpers ----------

ADMIN_USERNAMES = {
    u.strip().lower()
    for u in os.getenv("ADMIN_USERNAMES", "demo").split(",")
    if u.strip()
}


def _is_admin_user(row) -> bool:
    return int(row["id"]) == 1 or str(row["username"]).lower() in ADMIN_USERNAMES


def _serialize_user(row) -> dict[str, Any]:
    return {
        "id": row["id"],
        "username": row["username"],
        "email": row["email"],
        "display_name": row["display_name"],
        "avatar_color": row["avatar_color"],
        "bio": row["bio"],
        "xp": row["xp"],
        "streak_days": row["streak_days"],
        "created_at": row["created_at"],
        "is_admin": _is_admin_user(row),
    }


def _mask_key(api_key: str) -> str:
    if not api_key:
        return ""
    if len(api_key) <= 8:
        return "****"
    return f"{api_key[:4]}...{api_key[-4:]}"


def _serialize_model(row) -> dict[str, Any]:
    auth_type = row["auth_type"] or ("builtin" if row["is_builtin"] else "api")
    quota_unit = row["quota_unit"] or ("messages" if auth_type in ("account", "builtin") else "tokens")
    used_tokens = int(row["used_tokens"] or 0)
    used_requests = int(row["used_requests"] or 0)
    limit_tokens = max(1, int(row["quota_limit_tokens"] or 1))
    limit_messages = max(1, int(row["quota_limit_messages"] or FREE_STARTER_QUESTIONS))

    if quota_unit == "messages":
        remaining_messages = max(0, limit_messages - used_requests)
        usage_percent = min(100.0, round(used_requests / limit_messages * 100, 1))
        remaining_tokens = 0
    else:
        remaining_tokens = max(0, limit_tokens - used_tokens)
        usage_percent = min(100.0, round(used_tokens / limit_tokens * 100, 1))
        remaining_messages = max(0, limit_messages - used_requests)

    return {
        "id": row["id"],
        "name": row["name"],
        "provider": row["provider"],
        "auth_type": auth_type,
        "base_url": row["base_url"],
        "api_key_masked": _mask_key(row["api_key"]),
        "has_api_key": bool(row["api_key"]),
        "model_id": row["model_id"],
        "account_identifier": row["account_identifier"] or "",
        "plan_name": row["plan_name"] or "",
        "web_url": row["web_url"] or "",
        "quota_unit": quota_unit,
        "quota_limit_tokens": limit_tokens,
        "quota_limit_messages": limit_messages,
        "used_tokens": used_tokens,
        "remaining_tokens": remaining_tokens,
        "used_requests": used_requests,
        "remaining_messages": remaining_messages,
        "usage_percent": usage_percent,
        "is_logged_in": bool(row["is_logged_in"]),
        "is_default": bool(row["is_default"]),
        "is_builtin": bool(row["is_builtin"]),
        "created_at": row["created_at"],
    }


def get_current_user(authorization: str | None = Header(default=None)):
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="请先登录")
    token = authorization.split(" ", 1)[1].strip()
    with db_session() as conn:
        row = conn.execute(
            """
            SELECT u.* FROM sessions s
            JOIN users u ON u.id = s.user_id
            WHERE s.token = ?
            """,
            (token,),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
        return dict(row)


def require_admin(user=Depends(get_current_user)):
    if not _is_admin_user(user):
        raise HTTPException(status_code=403, detail="仅站长账号可查看全站统计数据")
    return user


# ---------- Schemas ----------

class RegisterReq(BaseModel):
    username: str = Field(min_length=2, max_length=32)
    email: str = Field(min_length=3, max_length=80)
    password: str = Field(min_length=4, max_length=64)
    display_name: str | None = None


class LoginReq(BaseModel):
    username: str
    password: str


class ProfileUpdateReq(BaseModel):
    display_name: str = Field(min_length=1, max_length=40)
    email: str = Field(min_length=3, max_length=80)
    bio: str = Field(max_length=200)
    avatar_color: str = Field(default="#06b6d4")


class PasswordUpdateReq(BaseModel):
    old_password: str
    new_password: str = Field(min_length=4, max_length=64)


class VideoUpdateReq(BaseModel):
    video_title: str | None = None
    video_url: str


def _touch_user_streak(conn, user_id: int):
    """Update real daily learning streak when a user practices."""
    today = date.today().isoformat()
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    row = conn.execute(
        "SELECT streak_days, last_active_date FROM users WHERE id = ?", (user_id,)
    ).fetchone()
    if not row:
        return
    last = (row["last_active_date"] or "").strip()
    if last == today:
        return
    new_streak = (int(row["streak_days"] or 0) + 1) if last == yesterday else 1
    conn.execute(
        "UPDATE users SET streak_days = ?, last_active_date = ? WHERE id = ?",
        (new_streak, today, user_id),
    )


def _record_wrong_book(conn, user_id: int, level_id: int, wrong_answer: str, wrong_analysis: dict[str, Any] | None):
    existing = conn.execute(
        "SELECT wrong_count FROM wrong_book WHERE user_id = ? AND level_id = ?",
        (user_id, level_id),
    ).fetchone()
    psy = (wrong_analysis or {}).get("psychology", "")
    plain = (wrong_analysis or {}).get("plain_explanation", "")
    if existing:
        conn.execute(
            """
            UPDATE wrong_book
            SET last_wrong_answer = ?, wrong_count = wrong_count + 1,
                psychology = ?, plain_explanation = ?, updated_at = datetime('now')
            WHERE user_id = ? AND level_id = ?
            """,
            (wrong_answer.strip(), psy, plain, user_id, level_id),
        )
    else:
        conn.execute(
            """
            INSERT INTO wrong_book (user_id, level_id, last_wrong_answer, wrong_count, psychology, plain_explanation)
            VALUES (?, ?, ?, 1, ?, ?)
            """,
            (user_id, level_id, wrong_answer.strip(), psy, plain),
        )


class AnswerReq(BaseModel):
    answer: str


class MockExamGenReq(BaseModel):
    course_slug: str = "all"
    count: int = Field(default=10, ge=3, le=20)


class MockExamGradeReq(BaseModel):
    answers: dict[str, str]


class ModelCreateReq(BaseModel):
    name: str = Field(min_length=1, max_length=60)
    provider: str = Field(default="custom")
    auth_type: str = Field(default="api")
    base_url: str = Field(default="", max_length=300)
    api_key: str = Field(default="")
    model_id: str = Field(default="", max_length=120)
    account_identifier: str = Field(default="", max_length=120)
    plan_name: str = Field(default="", max_length=60)
    web_url: str = Field(default="", max_length=300)
    quota_unit: str = Field(default="tokens")
    quota_limit_tokens: int = Field(default=500000, ge=0)
    quota_limit_messages: int = Field(default=50, ge=1)
    is_logged_in: bool = True
    is_default: bool = False


class ModelUpdateReq(BaseModel):
    name: str | None = None
    provider: str | None = None
    base_url: str | None = None
    api_key: str | None = None
    model_id: str | None = None
    account_identifier: str | None = None
    plan_name: str | None = None
    web_url: str | None = None
    quota_limit_tokens: int | None = None
    quota_limit_messages: int | None = None


class ChatReq(BaseModel):
    message: str = Field(min_length=1, max_length=4000)
    model_id_ref: int | None = None
    level_id: int | None = None
    course_slug: str | None = None
    user_answer: str | None = None


class OpenExternalReq(BaseModel):
    url: str


ALLOWED_EXTERNAL_HOSTS = {
    "www.bilibili.com",
    "bilibili.com",
    "m.bilibili.com",
    "ocw.mit.edu",
    "www.smartedu.cn",
    "smartedu.cn",
    "www.icourse163.org",
}


# ---------- Health ----------

@app.get("/api/health")
def health():
    return {
        "status": "ok",
        "service": "MathQuest API v1",
        "storage": "turso-cloud" if is_cloud_db() else "local-sqlite",
    }


@app.post("/api/open-external")
def open_external_url(req: OpenExternalReq):
    parsed = urlparse(req.url.strip())
    if parsed.scheme != "https" or parsed.hostname not in ALLOWED_EXTERNAL_HOSTS:
        raise HTTPException(status_code=400, detail="仅允许跳转到受信任的教学公开课网站")
    try:
        webbrowser.open(req.url.strip(), new=2)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"唤起系统浏览器失败：{exc}")
    return {"ok": True}


# ---------- Auth Routes ----------

@app.post("/api/auth/register")
def register(req: RegisterReq):
    with db_session() as conn:
        exists = conn.execute("SELECT id FROM users WHERE username = ?", (req.username.strip(),)).fetchone()
        if exists:
            raise HTTPException(status_code=400, detail="用户名已存在")
        cur = conn.execute(
            """
            INSERT INTO users (username, email, password_hash, display_name)
            VALUES (?, ?, ?, ?)
            """,
            (
                req.username.strip(),
                req.email.strip(),
                hash_password(req.password),
                (req.display_name or req.username).strip(),
            ),
        )
        user_id = cur.lastrowid
        ensure_default_models(conn, user_id)
        token = secrets.token_urlsafe(32)
        conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user_id))
        user = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return {
            "token": token,
            "user": _serialize_user(user),
            "welcome_gift": f"欢迎加入 MathQuest！已自动为你的新账号发放 {FREE_STARTER_QUESTIONS} 次免费 AI 数学提问额度。",
        }


@app.post("/api/auth/login")
def login(req: LoginReq):
    with db_session() as conn:
        user = conn.execute("SELECT * FROM users WHERE username = ?", (req.username.strip(),)).fetchone()
        if not user or not verify_password(req.password, user["password_hash"]):
            raise HTTPException(status_code=401, detail="用户名或密码错误")
        ensure_default_models(conn, user["id"])
        token = secrets.token_urlsafe(32)
        conn.execute("INSERT INTO sessions (token, user_id) VALUES (?, ?)", (token, user["id"]))
        return {"token": token, "user": _serialize_user(user)}


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    if authorization and authorization.startswith("Bearer "):
        token = authorization.split(" ", 1)[1].strip()
        with db_session() as conn:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
    return {"ok": True}


@app.get("/api/auth/me")
def me(user=Depends(get_current_user)):
    return {"user": _serialize_user(user)}


@app.put("/api/auth/profile")
def update_profile(req: ProfileUpdateReq, user=Depends(get_current_user)):
    with db_session() as conn:
        conn.execute(
            "UPDATE users SET display_name = ?, email = ?, bio = ?, avatar_color = ? WHERE id = ?",
            (req.display_name.strip(), req.email.strip(), req.bio.strip(), req.avatar_color, user["id"]),
        )
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user["id"],)).fetchone()
        return {"user": _serialize_user(updated)}


@app.put("/api/auth/password")
def update_password(req: PasswordUpdateReq, user=Depends(get_current_user)):
    if not verify_password(req.old_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="原密码不正确")
    with db_session() as conn:
        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (hash_password(req.new_password), user["id"]),
        )
    return {"ok": True, "message": "密码已更新"}


# ---------- Multi-Course Dashboard ----------

@app.get("/api/dashboard")
def get_dashboard(user=Depends(get_current_user)):
    with db_session() as conn:
        courses_rows = conn.execute("SELECT * FROM courses ORDER BY order_index ASC").fetchall()
        total_levels = conn.execute("SELECT COUNT(*) AS cnt FROM levels").fetchone()["cnt"]
        completed_levels = conn.execute(
            "SELECT COUNT(*) AS cnt FROM user_progress WHERE user_id = ? AND status = 'completed'",
            (user["id"],),
        ).fetchone()["cnt"]

        course_summaries = []
        chapter_progress = []
        global_next_level = None

        for course in courses_rows:
            chapters = conn.execute(
                "SELECT * FROM chapters WHERE course_id = ? ORDER BY order_index ASC",
                (course["id"],),
            ).fetchall()

            c_total_levels = 0
            c_done_levels = 0
            c_done_chapters = 0
            c_next_level = None

            for ch in chapters:
                lv_rows = conn.execute(
                    """
                    SELECT l.id, l.title, l.order_index, l.difficulty, l.xp_reward,
                           COALESCE(p.status, 'not_started') AS status
                    FROM levels l
                    LEFT JOIN user_progress p ON p.level_id = l.id AND p.user_id = ?
                    WHERE l.chapter_id = ?
                    ORDER BY l.order_index ASC
                    """,
                    (user["id"], ch["id"]),
                ).fetchall()
                done_cnt = sum(1 for r in lv_rows if r["status"] == "completed")
                c_total_levels += len(lv_rows)
                c_done_levels += done_cnt
                if lv_rows and done_cnt == len(lv_rows):
                    c_done_chapters += 1

                if c_next_level is None:
                    for r in lv_rows:
                        if r["status"] != "completed":
                            c_next_level = {
                                "id": r["id"],
                                "title": r["title"],
                                "chapter_id": ch["id"],
                                "chapter_title": ch["title"],
                                "course_slug": course["slug"],
                                "course_title": course["title"],
                                "difficulty": r["difficulty"],
                                "xp_reward": r["xp_reward"],
                            }
                            break

                chapter_progress.append(
                    {
                        "id": ch["id"],
                        "course_id": course["id"],
                        "course_slug": course["slug"],
                        "course_short_title": course["short_title"],
                        "accent_color": course["accent_color"],
                        "order_index": ch["order_index"],
                        "volume": ch["volume"],
                        "title": ch["title"],
                        "difficulty": ch["difficulty"],
                        "completed": done_cnt,
                        "total": len(lv_rows),
                        "percent": round(done_cnt / len(lv_rows) * 100) if lv_rows else 0,
                    }
                )

            if global_next_level is None and c_next_level is not None:
                global_next_level = c_next_level

            course_summaries.append(
                {
                    "id": course["id"],
                    "slug": course["slug"],
                    "order_index": course["order_index"],
                    "title": course["title"],
                    "short_title": course["short_title"],
                    "edition": course["edition"],
                    "publisher": course["publisher"],
                    "description": course["description"],
                    "accent_color": course["accent_color"],
                    "badge_text": course["badge_text"],
                    "video_series_title": course["video_series_title"],
                    "video_series_url": course["video_series_url"],
                    "video_lecturer": course["video_lecturer"],
                    "video_avg_duration": course["video_avg_duration"],
                    "total_chapters": len(chapters),
                    "completed_chapters": c_done_chapters,
                    "total_levels": c_total_levels,
                    "completed_levels": c_done_levels,
                    "percent": round(c_done_levels / c_total_levels * 100) if c_total_levels else 0,
                    "next_level": c_next_level,
                }
            )

        models = conn.execute(
            "SELECT * FROM user_models WHERE user_id = ? ORDER BY is_default DESC, id ASC",
            (user["id"],),
        ).fetchall()
        serialized_models = [_serialize_model(m) for m in models]
        active_model = next((m for m in serialized_models if m["is_default"]), serialized_models[0] if serialized_models else None)
        free_model = next((m for m in serialized_models if m["is_builtin"]), None)

        return {
            "user": _serialize_user(user),
            "stats": {
                "completed_levels": completed_levels,
                "total_levels": total_levels,
                "completion_percent": round(completed_levels / total_levels * 100) if total_levels else 0,
                "total_courses": len(course_summaries),
                "total_chapters": len(chapter_progress),
                "xp": user["xp"],
                "streak_days": user["streak_days"],
                "total_tokens_used": sum(m["used_tokens"] for m in serialized_models),
                "total_requests": sum(m["used_requests"] for m in serialized_models),
                "free_questions_remaining": free_model["remaining_messages"] if free_model else 0,
                "free_questions_limit": free_model["quota_limit_messages"] if free_model else FREE_STARTER_QUESTIONS,
            },
            "next_level": global_next_level,
            "courses": course_summaries,
            "chapter_progress": chapter_progress,
            "active_model": active_model,
            "models": serialized_models,
        }


# ---------- Courses, Chapters & Levels ----------

@app.get("/api/chapters")
def list_chapters(course: str | None = None, user=Depends(get_current_user)):
    with db_session() as conn:
        if course:
            rows = conn.execute(
                """
                SELECT ch.*, c.slug AS course_slug, c.title AS course_title,
                       c.short_title AS course_short_title, c.accent_color AS accent_color
                FROM chapters ch
                JOIN courses c ON c.id = ch.course_id
                WHERE c.slug = ?
                ORDER BY ch.order_index ASC
                """,
                (course,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT ch.*, c.slug AS course_slug, c.title AS course_title,
                       c.short_title AS course_short_title, c.accent_color AS accent_color
                FROM chapters ch
                JOIN courses c ON c.id = ch.course_id
                ORDER BY c.order_index ASC, ch.order_index ASC
                """
            ).fetchall()

        result = []
        for ch in rows:
            levels = conn.execute(
                """
                SELECT l.id, l.chapter_id, l.order_index, l.title, l.question_type,
                       l.difficulty, l.xp_reward,
                       COALESCE(p.status, 'not_started') AS status,
                       COALESCE(p.attempts, 0) AS attempts
                FROM levels l
                LEFT JOIN user_progress p ON p.level_id = l.id AND p.user_id = ?
                WHERE l.chapter_id = ?
                ORDER BY l.order_index ASC
                """,
                (user["id"], ch["id"]),
            ).fetchall()
            lv_list = [dict(lv) for lv in levels]
            done_cnt = sum(1 for lv in lv_list if lv["status"] == "completed")
            ext_url = ch["external_video_url"] or ""
            key_pts = json.loads(ch["key_points_json"] or "[]")
            formulas_list = json.loads(ch["formulas_json"] or "[]")
            result.append(
                {
                    "id": ch["id"],
                    "course_id": ch["course_id"],
                    "course_slug": ch["course_slug"],
                    "course_title": ch["course_title"],
                    "course_short_title": ch["course_short_title"],
                    "accent_color": ch["accent_color"],
                    "order_index": ch["order_index"],
                    "volume": ch["volume"],
                    "title": ch["title"],
                    "subtitle": ch["subtitle"],
                    "description": ch["description"],
                    "difficulty": ch["difficulty"],
                    "video_title": ch["video_title"],
                    "video_url": ch["video_url"],
                    "external_video_url": ext_url,
                    "download_cmd": "",
                    "video_lecturer": ch["video_lecturer"],
                    "video_duration": ch["video_duration"],
                    "key_points": key_pts,
                    "formulas": formulas_list,
                    "knowledge_notes": get_chapter_knowledge_notes(
                        ch["course_slug"], ch["order_index"], key_pts, formulas_list
                    ),
                    "resources": json.loads(ch["resources_json"] or "[]"),
                    "completed_count": done_cnt,
                    "total_count": len(lv_list),
                    "levels": lv_list,
                }
            )
        return {"chapters": result}


@app.put("/api/chapters/{chapter_id}/video")
def update_chapter_video(chapter_id: int, req: VideoUpdateReq, user=Depends(get_current_user)):
    with db_session() as conn:
        ch = conn.execute("SELECT id, video_title FROM chapters WHERE id = ?", (chapter_id,)).fetchone()
        if not ch:
            raise HTTPException(status_code=404, detail="章节不存在")
        new_title = req.video_title.strip() if req.video_title else ch["video_title"]
        conn.execute(
            "UPDATE chapters SET video_title = ?, video_url = ? WHERE id = ?",
            (new_title, req.video_url.strip(), chapter_id),
        )
    return {"ok": True, "video_title": new_title, "video_url": req.video_url.strip()}


@app.post("/api/chapters/{chapter_id}/upload-video")
async def upload_chapter_video(chapter_id: int, file: UploadFile = File(...), user=Depends(get_current_user)):
    suffix = Path(file.filename or "video.mp4").suffix.lower()
    if suffix not in {".mp4", ".webm", ".ogg", ".mov"}:
        raise HTTPException(status_code=400, detail="仅支持 .mp4 / .webm / .ogg / .mov 视频格式")
    dest = UPLOADS_DIR / f"chapter_{chapter_id}{suffix}"
    content = await file.read()
    dest.write_bytes(content)
    video_url = f"/api/videos/{dest.name}"
    with db_session() as conn:
        conn.execute("UPDATE chapters SET video_url = ? WHERE id = ?", (video_url, chapter_id))
    return {"ok": True, "video_url": video_url}


@app.get("/api/levels/{level_id}")
def get_level(level_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        lv = conn.execute("SELECT * FROM levels WHERE id = ?", (level_id,)).fetchone()
        if not lv:
            raise HTTPException(status_code=404, detail="关卡不存在")
        ch = conn.execute(
            """
            SELECT ch.*, c.slug AS course_slug, c.title AS course_title, c.accent_color AS accent_color
            FROM chapters ch
            JOIN courses c ON c.id = ch.course_id
            WHERE ch.id = ?
            """,
            (lv["chapter_id"],),
        ).fetchone()
        prog = conn.execute(
            "SELECT * FROM user_progress WHERE user_id = ? AND level_id = ?",
            (user["id"], level_id),
        ).fetchone()

        # Next / prev level within the same course
        course_level_ids = [
            r["id"]
            for r in conn.execute(
                """
                SELECT l.id FROM levels l
                JOIN chapters ch ON ch.id = l.chapter_id
                WHERE ch.course_id = ?
                ORDER BY ch.order_index ASC, l.order_index ASC
                """,
                (ch["course_id"],),
            ).fetchall()
        ]
        idx = course_level_ids.index(level_id) if level_id in course_level_ids else -1
        prev_id = course_level_ids[idx - 1] if idx > 0 else None
        next_id = course_level_ids[idx + 1] if 0 <= idx < len(course_level_ids) - 1 else None

        return {
            "id": lv["id"],
            "chapter_id": lv["chapter_id"],
            "chapter_title": ch["title"],
            "course_slug": ch["course_slug"],
            "course_title": ch["course_title"],
            "accent_color": ch["accent_color"],
            "order_index": lv["order_index"],
            "title": lv["title"],
            "question_type": lv["question_type"],
            "difficulty": lv["difficulty"],
            "xp_reward": lv["xp_reward"],
            "prompt": lv["prompt"],
            "options": json.loads(lv["options_json"] or "[]"),
            "expected_answer": lv["expected_answer"],
            "solution": lv["solution"],
            "hints": json.loads(lv["hints_json"] or "[]"),
            "status": prog["status"] if prog else "not_started",
            "last_answer": prog["last_answer"] if prog else "",
            "attempts": prog["attempts"] if prog else 0,
            "prev_level_id": prev_id,
            "next_level_id": next_id,
        }


@app.post("/api/levels/{level_id}/recognize-image")
async def recognize_level_image(
    level_id: int,
    file: UploadFile = File(...),
    model_id_ref: int | None = Form(default=None),
    user=Depends(get_current_user),
):
    suffix = Path(file.filename or "answer.png").suffix.lower()
    if suffix not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
        raise HTTPException(status_code=400, detail="请上传 PNG / JPG / WEBP / BMP 格式的图片")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="图片大小不能超过 10MB")

    with db_session() as conn:
        lv = conn.execute("SELECT * FROM levels WHERE id = ?", (level_id,)).fetchone()
        if not lv:
            raise HTTPException(status_code=404, detail="关卡不存在")
        model_row = None
        if model_id_ref is not None:
            m = conn.execute(
                "SELECT * FROM user_models WHERE id = ? AND user_id = ?",
                (model_id_ref, user["id"]),
            ).fetchone()
            if m:
                model_row = dict(m)
        else:
            m = conn.execute(
                "SELECT * FROM user_models WHERE user_id = ? ORDER BY is_default DESC, id ASC LIMIT 1",
                (user["id"],),
            ).fetchone()
            if m:
                model_row = dict(m)

    filename = f"u{user['id']}_lv{level_id}_{secrets.token_hex(6)}{suffix}"
    dest = ANSWER_IMAGES_DIR / filename
    dest.write_bytes(content)

    try:
        ocr_res = await recognize_answer_image(
            dest,
            question_prompt=lv["prompt"],
            question_type=lv["question_type"],
            model_row=model_row,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"图片识别失败：{exc}")

    return {
        "ok": True,
        "image_url": f"/api/answer-images/{filename}",
        "engine": ocr_res["engine"],
        "raw_text": ocr_res["raw_text"],
        "extracted_answer": ocr_res["extracted_answer"],
    }


@app.post("/api/levels/{level_id}/submit")
def submit_level(level_id: int, req: AnswerReq, user=Depends(get_current_user)):
    with db_session() as conn:
        lv = conn.execute(
            """
            SELECT l.*, ch.title AS chapter_title, c.title AS course_title
            FROM levels l
            JOIN chapters ch ON ch.id = l.chapter_id
            JOIN courses c ON c.id = ch.course_id
            WHERE l.id = ?
            """,
            (level_id,),
        ).fetchone()
        if not lv:
            raise HTTPException(status_code=404, detail="关卡不存在")

        accepted = json.loads(lv["accepted_answers_json"] or "[]")
        options = json.loads(lv["options_json"] or "[]")
        hints = json.loads(lv["hints_json"] or "[]")
        grade = grade_math_answer(lv["question_type"], req.answer, lv["expected_answer"], accepted)
        passed = grade["passed"]

        wrong_analysis = None
        if not passed:
            wrong_analysis = build_wrong_answer_analysis(
                course_title=lv["course_title"],
                chapter_title=lv["chapter_title"],
                level_title=lv["title"],
                question_type=lv["question_type"],
                prompt=lv["prompt"],
                options=options,
                user_answer=req.answer,
                expected_answer=lv["expected_answer"],
                hints=hints,
                solution=lv["solution"],
            )
            _record_wrong_book(conn, user["id"], level_id, req.answer, wrong_analysis)

        _touch_user_streak(conn, user["id"])

        existing = conn.execute(
            "SELECT * FROM user_progress WHERE user_id = ? AND level_id = ?",
            (user["id"], level_id),
        ).fetchone()
        already_completed = existing and existing["status"] == "completed"
        new_status = "completed" if (passed or already_completed) else "in_progress"
        attempts = (existing["attempts"] if existing else 0) + 1

        if existing:
            conn.execute(
                """
                UPDATE user_progress
                SET status = ?, last_answer = ?, attempts = ?,
                    completed_at = CASE WHEN ? = 'completed' AND completed_at IS NULL THEN datetime('now') ELSE completed_at END
                WHERE user_id = ? AND level_id = ?
                """,
                (new_status, req.answer.strip(), attempts, new_status, user["id"], level_id),
            )
        else:
            conn.execute(
                """
                INSERT INTO user_progress (user_id, level_id, status, last_answer, attempts, completed_at)
                VALUES (?, ?, ?, ?, ?, CASE WHEN ? = 'completed' THEN datetime('now') ELSE NULL END)
                """,
                (user["id"], level_id, new_status, req.answer.strip(), attempts, new_status),
            )

        xp_gained = 0
        bonus_questions = 0
        if passed and not already_completed:
            xp_gained = lv["xp_reward"]
            conn.execute("UPDATE users SET xp = xp + ? WHERE id = ?", (xp_gained, user["id"]))
            # Milestone reward: every 5 newly completed levels grants +5 bonus free AI questions!
            total_done = conn.execute(
                "SELECT COUNT(*) AS cnt FROM user_progress WHERE user_id = ? AND status = 'completed'",
                (user["id"],),
            ).fetchone()["cnt"]
            if total_done > 0 and total_done % 5 == 0:
                bonus_questions = 5
                conn.execute(
                    "UPDATE user_models SET quota_limit_messages = quota_limit_messages + ? WHERE user_id = ? AND is_builtin = 1",
                    (bonus_questions, user["id"]),
                )

        total_xp = conn.execute("SELECT xp FROM users WHERE id = ?", (user["id"],)).fetchone()["xp"]

        return {
            "passed": passed,
            "feedback": grade["feedback"],
            "solution": lv["solution"] if passed else "",
            "wrong_analysis": wrong_analysis,
            "xp_gained": xp_gained,
            "bonus_questions": bonus_questions,
            "total_xp": total_xp,
            "status": new_status,
        }


# ---------- Models & Quota Routes ----------

@app.get("/api/models")
def list_models(user=Depends(get_current_user)):
    with db_session() as conn:
        rows = conn.execute(
            "SELECT * FROM user_models WHERE user_id = ? ORDER BY is_default DESC, id ASC",
            (user["id"],),
        ).fetchall()
        return {"models": [_serialize_model(r) for r in rows]}


@app.post("/api/models")
def create_model(req: ModelCreateReq, user=Depends(get_current_user)):
    auth_type = req.auth_type if req.auth_type in ("api", "account") else "api"
    quota_unit = "messages" if auth_type == "account" else (req.quota_unit if req.quota_unit in ("tokens", "messages") else "tokens")
    with db_session() as conn:
        if req.is_default:
            conn.execute("UPDATE user_models SET is_default = 0 WHERE user_id = ?", (user["id"],))
        cur = conn.execute(
            """
            INSERT INTO user_models (
                user_id, name, provider, auth_type, base_url, api_key, model_id,
                account_identifier, plan_name, web_url, quota_unit,
                quota_limit_tokens, quota_limit_messages, is_logged_in, is_default, is_builtin
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
            """,
            (
                user["id"],
                req.name.strip(),
                req.provider.strip(),
                auth_type,
                req.base_url.strip(),
                req.api_key.strip(),
                req.model_id.strip(),
                req.account_identifier.strip(),
                req.plan_name.strip(),
                req.web_url.strip(),
                quota_unit,
                req.quota_limit_tokens,
                req.quota_limit_messages,
                1 if req.is_logged_in else 0,
                1 if req.is_default else 0,
            ),
        )
        row = conn.execute("SELECT * FROM user_models WHERE id = ?", (cur.lastrowid,)).fetchone()
        return {"model": _serialize_model(row)}


@app.put("/api/models/{model_id}")
def update_model(model_id: int, req: ModelUpdateReq, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM user_models WHERE id = ? AND user_id = ?", (model_id, user["id"])
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="模型不存在")
        updates = {}
        for field in (
            "name", "provider", "base_url", "api_key", "model_id",
            "account_identifier", "plan_name", "web_url",
            "quota_limit_tokens", "quota_limit_messages",
        ):
            val = getattr(req, field)
            if val is not None:
                updates[field] = val.strip() if isinstance(val, str) else val
        if updates:
            set_clause = ", ".join(f"{k} = ?" for k in updates)
            conn.execute(
                f"UPDATE user_models SET {set_clause} WHERE id = ?",
                (*updates.values(), model_id),
            )
        updated = conn.execute("SELECT * FROM user_models WHERE id = ?", (model_id,)).fetchone()
        return {"model": _serialize_model(updated)}


@app.post("/api/models/{model_id}/default")
def set_default_model(model_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT id FROM user_models WHERE id = ? AND user_id = ?", (model_id, user["id"])
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="模型不存在")
        conn.execute("UPDATE user_models SET is_default = 0 WHERE user_id = ?", (user["id"],))
        conn.execute("UPDATE user_models SET is_default = 1 WHERE id = ?", (model_id,))
    return {"ok": True}


@app.post("/api/models/{model_id}/reset-quota")
def reset_model_quota(model_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM user_models WHERE id = ? AND user_id = ?", (model_id, user["id"])
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="模型不存在")
        conn.execute(
            "UPDATE user_models SET used_tokens = 0, used_requests = 0 WHERE id = ?",
            (model_id,),
        )
        updated = conn.execute("SELECT * FROM user_models WHERE id = ?", (model_id,)).fetchone()
        return {"model": _serialize_model(updated)}


@app.post("/api/models/{model_id}/toggle-login")
def toggle_model_login(model_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM user_models WHERE id = ? AND user_id = ?", (model_id, user["id"])
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="模型不存在")
        new_val = 0 if row["is_logged_in"] else 1
        conn.execute("UPDATE user_models SET is_logged_in = ? WHERE id = ?", (new_val, model_id))
        updated = conn.execute("SELECT * FROM user_models WHERE id = ?", (model_id,)).fetchone()
        return {"model": _serialize_model(updated)}


@app.delete("/api/models/{model_id}")
def delete_model(model_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM user_models WHERE id = ? AND user_id = ?", (model_id, user["id"])
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="模型不存在")
        if row["is_builtin"]:
            raise HTTPException(status_code=400, detail="内置免费数学导师不可删除")
        was_default = bool(row["is_default"])
        conn.execute("DELETE FROM user_models WHERE id = ?", (model_id,))
        if was_default:
            conn.execute(
                "UPDATE user_models SET is_default = 1 WHERE user_id = ? AND is_builtin = 1",
                (user["id"],),
            )
    return {"ok": True}


# ---------- AI Math Tutor Chat Routes ----------

@app.get("/api/ai/history")
def get_chat_history(level_id: int | None = None, user=Depends(get_current_user)):
    with db_session() as conn:
        if level_id is not None:
            rows = conn.execute(
                "SELECT * FROM chat_messages WHERE user_id = ? AND level_id = ? ORDER BY id ASC LIMIT 60",
                (user["id"], level_id),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM chat_messages WHERE user_id = ? AND level_id IS NULL ORDER BY id ASC LIMIT 60",
                (user["id"],),
            ).fetchall()
        return {
            "messages": [
                {
                    "id": r["id"],
                    "role": r["role"],
                    "content": r["content"],
                    "tokens_used": r["tokens_used"],
                    "created_at": r["created_at"],
                }
                for r in rows
            ]
        }


@app.delete("/api/ai/history")
def clear_chat_history(level_id: int | None = None, user=Depends(get_current_user)):
    with db_session() as conn:
        if level_id is not None:
            conn.execute(
                "DELETE FROM chat_messages WHERE user_id = ? AND level_id = ?",
                (user["id"], level_id),
            )
        else:
            conn.execute(
                "DELETE FROM chat_messages WHERE user_id = ? AND level_id IS NULL",
                (user["id"],),
            )
    return {"ok": True}


@app.post("/api/ai/chat-image")
async def ai_chat_image(
    file: UploadFile = File(...),
    question: str = Form(default="请帮我识别图片里的数学题，并用通俗易懂的步骤详细讲解思路。"),
    model_id_ref: int | None = Form(default=None),
    level_id: int | None = Form(default=None),
    course_slug: str = Form(default=""),
    user=Depends(get_current_user),
):
    suffix = Path(file.filename or "question.png").suffix.lower()
    if suffix not in {".png", ".jpg", ".jpeg", ".webp", ".bmp"}:
        raise HTTPException(status_code=400, detail="请上传 PNG / JPG / WEBP / BMP 格式的题目图片")
    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="图片大小不能超过 10MB")

    filename = f"ai_u{user['id']}_{secrets.token_hex(6)}{suffix}"
    dest = ANSWER_IMAGES_DIR / filename
    dest.write_bytes(content)

    try:
        ocr_res = await recognize_answer_image(
            dest,
            question_prompt=question,
            question_type="expression",
            model_row=None,
        )
        raw_text = (ocr_res.get("raw_text") or "").strip()
    except Exception:
        raw_text = ""

    combined_msg = (
        f"【我上传了一张数学题图片】\n图片识别文字：\n{raw_text}\n\n我的问题：{question}"
        if raw_text
        else f"【我上传了一张数学题图片，但本地 OCR 未能完整识别文字】\n我的问题：{question}"
    )

    chat_res = await ai_chat(
        ChatReq(
            message=combined_msg,
            model_id_ref=model_id_ref,
            level_id=level_id,
            course_slug=course_slug or None,
        ),
        user=user,
    )
    return {
        **chat_res,
        "image_url": f"/api/answer-images/{filename}",
        "ocr_text": raw_text,
    }


@app.post("/api/ai/chat")
async def ai_chat(req: ChatReq, user=Depends(get_current_user)):
    with db_session() as conn:
        if req.model_id_ref is not None:
            model_row = conn.execute(
                "SELECT * FROM user_models WHERE id = ? AND user_id = ?",
                (req.model_id_ref, user["id"]),
            ).fetchone()
        else:
            model_row = conn.execute(
                "SELECT * FROM user_models WHERE user_id = ? ORDER BY is_default DESC, id ASC LIMIT 1",
                (user["id"],),
            ).fetchone()

        if not model_row:
            raise HTTPException(status_code=400, detail="请先在「模型与额度」中添加可用模型")

        model_dict = dict(model_row)
        quota_unit = model_dict.get("quota_unit") or "messages"
        if quota_unit == "messages":
            if int(model_dict["used_requests"] or 0) >= int(model_dict["quota_limit_messages"] or 0):
                raise HTTPException(
                    status_code=402,
                    detail="当前免费提问次数已用完！你可以前往「学习任务领额度」通过学习时长或做题免费领取更多次数，也可以在「模型与免费额度」中接入自有 API 或网页账号继续使用。",
                )
        else:
            if int(model_dict["used_tokens"] or 0) >= int(model_dict["quota_limit_tokens"] or 0):
                raise HTTPException(
                    status_code=402,
                    detail="当前模型 Token 额度已达上限，请在「模型与额度」中调高限额、重置计数或切换模型。",
                )

        level_context = None
        if req.level_id is not None:
            lv = conn.execute(
                """
                SELECT l.*, ch.title AS chapter_title, c.title AS course_title
                FROM levels l
                JOIN chapters ch ON ch.id = l.chapter_id
                JOIN courses c ON c.id = ch.course_id
                WHERE l.id = ?
                """,
                (req.level_id,),
            ).fetchone()
            if lv:
                level_context = {
                    "course_title": lv["course_title"],
                    "chapter_title": lv["chapter_title"],
                    "title": lv["title"],
                    "prompt": lv["prompt"],
                    "solution": lv["solution"],
                    "hints": json.loads(lv["hints_json"] or "[]"),
                    "user_answer": req.user_answer or "",
                }

        if req.level_id is not None:
            hist_rows = conn.execute(
                "SELECT role, content FROM chat_messages WHERE user_id = ? AND level_id = ? ORDER BY id DESC LIMIT 10",
                (user["id"], req.level_id),
            ).fetchall()
        else:
            hist_rows = conn.execute(
                "SELECT role, content FROM chat_messages WHERE user_id = ? AND level_id IS NULL ORDER BY id DESC LIMIT 10",
                (user["id"],),
            ).fetchall()
        history = [{"role": r["role"], "content": r["content"]} for r in reversed(hist_rows)]

    try:
        result = await call_ai_model(
            model_dict,
            history,
            req.message,
            level_context=level_context,
            course_slug=req.course_slug or "",
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    tokens_used = int(result.get("tokens_used", 0))
    reply = result.get("reply", "")

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO chat_messages (user_id, model_id_ref, level_id, course_slug, role, content, tokens_used)
            VALUES (?, ?, ?, ?, 'user', ?, 0)
            """,
            (user["id"], model_dict["id"], req.level_id, req.course_slug or "", req.message),
        )
        conn.execute(
            """
            INSERT INTO chat_messages (user_id, model_id_ref, level_id, course_slug, role, content, tokens_used)
            VALUES (?, ?, ?, ?, 'assistant', ?, ?)
            """,
            (user["id"], model_dict["id"], req.level_id, req.course_slug or "", reply, tokens_used),
        )
        conn.execute(
            """
            UPDATE user_models
            SET used_tokens = used_tokens + ?, used_requests = used_requests + 1
            WHERE id = ?
            """,
            (tokens_used, model_dict["id"]),
        )
        updated_model = conn.execute("SELECT * FROM user_models WHERE id = ?", (model_dict["id"],)).fetchone()

    return {
        "reply": reply,
        "tokens_used": tokens_used,
        "handoff_url": result.get("handoff_url"),
        "handoff_prompt": result.get("handoff_prompt"),
        "model": _serialize_model(updated_model),
    }


# ---------- Wrong Book, Mock Exam & Leaderboard ----------

EBBINGHAUS_INTERVALS = [1, 3, 7, 14]


def _compute_ebbinghaus(row_dict: dict) -> dict:
    stage = int(row_dict.get("review_stage") or 0)
    base_str = (row_dict.get("last_reviewed_at") or row_dict.get("updated_at") or "")[:10]
    today_d = date.today()
    try:
        base_d = date.fromisoformat(base_str) if base_str else today_d
    except ValueError:
        base_d = today_d

    if stage >= len(EBBINGHAUS_INTERVALS):
        row_dict["review_stage"] = stage
        row_dict["next_review_date"] = ""
        row_dict["is_due_today"] = False
        row_dict["due_label"] = "已完成 4 轮复习 · 稳固掌握"
        return row_dict

    interval = EBBINGHAUS_INTERVALS[stage]
    next_d = base_d + timedelta(days=interval)
    diff = (next_d - today_d).days
    row_dict["review_stage"] = stage
    row_dict["next_review_date"] = next_d.isoformat()
    if diff <= 0:
        row_dict["is_due_today"] = True
        row_dict["due_label"] = f"今日待复习（第 {stage + 1} 轮 · {interval}天记忆周期）"
    else:
        row_dict["is_due_today"] = False
        row_dict["due_label"] = f"{diff} 天后复习（第 {stage + 1} 轮 · {interval}天周期）"
    return row_dict


@app.get("/api/wrong-book")
def list_wrong_book(user=Depends(get_current_user)):
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT wb.*, l.title AS level_title, l.question_type, l.difficulty, l.prompt,
                   l.expected_answer, l.solution,
                   ch.id AS chapter_id, ch.title AS chapter_title, ch.volume,
                   c.slug AS course_slug, c.title AS course_title, c.short_title AS course_short_title,
                   COALESCE(p.status, 'not_started') AS progress_status
            FROM wrong_book wb
            JOIN levels l ON l.id = wb.level_id
            JOIN chapters ch ON ch.id = l.chapter_id
            JOIN courses c ON c.id = ch.course_id
            LEFT JOIN user_progress p ON p.level_id = l.id AND p.user_id = wb.user_id
            WHERE wb.user_id = ?
            ORDER BY wb.updated_at DESC
            """,
            (user["id"],),
        ).fetchall()
        items = [_compute_ebbinghaus(dict(r)) for r in rows]
        # Sort due-today items to the top
        items.sort(key=lambda x: (0 if x["is_due_today"] else 1, x.get("updated_at") or ""), reverse=False)
        due_count = sum(1 for x in items if x["is_due_today"])
        return {"items": items, "due_count": due_count}


@app.post("/api/wrong-book/{level_id}/review")
def mark_wrong_book_reviewed(level_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT * FROM wrong_book WHERE user_id = ? AND level_id = ?",
            (user["id"], level_id),
        ).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="错题记录不存在")
        next_stage = min(len(EBBINGHAUS_INTERVALS), int(row["review_stage"] or 0) + 1)
        now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
        conn.execute(
            "UPDATE wrong_book SET review_stage = ?, last_reviewed_at = ? WHERE user_id = ? AND level_id = ?",
            (next_stage, now_str, user["id"], level_id),
        )
        updated = conn.execute(
            "SELECT * FROM wrong_book WHERE user_id = ? AND level_id = ?",
            (user["id"], level_id),
        ).fetchone()
        return {"ok": True, "item": _compute_ebbinghaus(dict(updated))}


class ChapterNoteReq(BaseModel):
    content: str = Field(default="", max_length=12000)


@app.get("/api/chapters/{chapter_id}/note")
def get_chapter_note(chapter_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        row = conn.execute(
            "SELECT content, updated_at FROM user_chapter_notes WHERE user_id = ? AND chapter_id = ?",
            (user["id"], chapter_id),
        ).fetchone()
        return {
            "chapter_id": chapter_id,
            "content": row["content"] if row else "",
            "updated_at": row["updated_at"] if row else "",
        }


@app.put("/api/chapters/{chapter_id}/note")
def save_chapter_note(chapter_id: int, req: ChapterNoteReq, user=Depends(get_current_user)):
    now_str = datetime.utcnow().strftime("%Y-%m-%d %H:%M:%S")
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO user_chapter_notes (user_id, chapter_id, content, updated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(user_id, chapter_id) DO UPDATE SET
                content = excluded.content,
                updated_at = excluded.updated_at
            """,
            (user["id"], chapter_id, req.content.strip(), now_str),
        )
    return {"ok": True, "chapter_id": chapter_id, "content": req.content.strip(), "updated_at": now_str}


@app.get("/api/notes/export")
def export_user_study_notes(course_slug: str = "all", user=Depends(get_current_user)):
    with db_session() as conn:
        note_rows = conn.execute(
            "SELECT chapter_id, content, updated_at FROM user_chapter_notes WHERE user_id = ?",
            (user["id"],),
        ).fetchall()
        note_map = {r["chapter_id"]: r["content"] for r in note_rows if (r["content"] or "").strip()}

        if course_slug and course_slug != "all":
            ch_rows = conn.execute(
                """
                SELECT ch.*, c.slug AS course_slug, c.title AS course_title, c.short_title AS course_short_title
                FROM chapters ch JOIN courses c ON c.id = ch.course_id
                WHERE c.slug = ?
                ORDER BY ch.order_index ASC
                """,
                (course_slug,),
            ).fetchall()
        else:
            ch_rows = conn.execute(
                """
                SELECT ch.*, c.slug AS course_slug, c.title AS course_title, c.short_title AS course_short_title
                FROM chapters ch JOIN courses c ON c.id = ch.course_id
                ORDER BY c.order_index ASC, ch.order_index ASC
                """
            ).fetchall()

        chapters_out = []
        for ch in ch_rows:
            kps = json.loads(ch["key_points_json"] or "[]")
            fms = json.loads(ch["formulas_json"] or "[]")
            chapters_out.append(
                {
                    "chapter_id": ch["id"],
                    "course_slug": ch["course_slug"],
                    "course_title": ch["course_title"],
                    "title": ch["title"],
                    "volume": ch["volume"],
                    "key_points": kps,
                    "formulas": fms,
                    "personal_note": note_map.get(ch["id"], ""),
                }
            )
        return {"chapters": chapters_out, "personal_notes_count": len(note_map)}


@app.get("/api/activity-heatmap")
def get_activity_heatmap(days: int = 90, user=Depends(get_current_user)):
    days = max(14, min(180, days))
    today_d = date.today()
    start_d = today_d - timedelta(days=days - 1)
    start_iso = start_d.isoformat()

    with db_session() as conn:
        time_rows = conn.execute(
            "SELECT study_date, minutes FROM user_study_time WHERE user_id = ? AND study_date >= ?",
            (user["id"], start_iso),
        ).fetchall()
        min_map = {r["study_date"]: int(r["minutes"] or 0) for r in time_rows}

        solved_rows = conn.execute(
            """
            SELECT substr(completed_at, 1, 10) AS d, COUNT(*) AS cnt
            FROM user_progress
            WHERE user_id = ? AND status = 'completed' AND completed_at IS NOT NULL AND substr(completed_at, 1, 10) >= ?
            GROUP BY substr(completed_at, 1, 10)
            """,
            (user["id"], start_iso),
        ).fetchall()
        solved_map = {r["d"]: int(r["cnt"] or 0) for r in solved_rows}

    grid = []
    total_active_days = 0
    total_minutes = 0
    total_solved = 0
    for offset in range(days):
        d_iso = (start_d + timedelta(days=offset)).isoformat()
        m = min_map.get(d_iso, 0)
        s = solved_map.get(d_iso, 0)
        score = m + s * 5
        if score == 0:
            level = 0
        elif score < 10:
            level = 1
        elif score < 25:
            level = 2
        elif score < 50:
            level = 3
        else:
            level = 4
        if score > 0:
            total_active_days += 1
        total_minutes += m
        total_solved += s
        grid.append({"date": d_iso, "minutes": m, "solved": s, "level": level})

    return {
        "days": grid,
        "total_active_days": total_active_days,
        "total_minutes": total_minutes,
        "total_solved": total_solved,
    }


@app.delete("/api/wrong-book/{level_id}")
def remove_wrong_book_item(level_id: int, user=Depends(get_current_user)):
    with db_session() as conn:
        conn.execute(
            "DELETE FROM wrong_book WHERE user_id = ? AND level_id = ?",
            (user["id"], level_id),
        )
    return {"ok": True}


@app.post("/api/mock-exam/generate")
def generate_mock_exam(req: MockExamGenReq, user=Depends(get_current_user)):
    with db_session() as conn:
        if req.course_slug and req.course_slug != "all":
            rows = conn.execute(
                """
                SELECT l.id, l.title, l.question_type, l.difficulty, l.xp_reward,
                       l.prompt, l.options_json, ch.title AS chapter_title,
                       c.slug AS course_slug, c.title AS course_title, c.short_title AS course_short_title
                FROM levels l
                JOIN chapters ch ON ch.id = l.chapter_id
                JOIN courses c ON c.id = ch.course_id
                WHERE c.slug = ?
                """,
                (req.course_slug,),
            ).fetchall()
        else:
            rows = conn.execute(
                """
                SELECT l.id, l.title, l.question_type, l.difficulty, l.xp_reward,
                       l.prompt, l.options_json, ch.title AS chapter_title,
                       c.slug AS course_slug, c.title AS course_title, c.short_title AS course_short_title
                FROM levels l
                JOIN chapters ch ON ch.id = l.chapter_id
                JOIN courses c ON c.id = ch.course_id
                """
            ).fetchall()

        pool = [dict(r) for r in rows]
        picked = random.sample(pool, min(req.count, len(pool)))
        questions = []
        for q in picked:
            questions.append(
                {
                    "id": q["id"],
                    "title": q["title"],
                    "question_type": q["question_type"],
                    "difficulty": q["difficulty"],
                    "prompt": q["prompt"],
                    "options": json.loads(q["options_json"] or "[]"),
                    "chapter_title": q["chapter_title"],
                    "course_slug": q["course_slug"],
                    "course_title": q["course_title"],
                    "course_short_title": q["course_short_title"],
                }
            )
        return {"questions": questions, "total": len(questions), "duration_minutes": max(10, len(questions) * 2)}


@app.post("/api/mock-exam/grade")
def grade_mock_exam(req: MockExamGradeReq, user=Depends(get_current_user)):
    if not req.answers:
        raise HTTPException(status_code=400, detail="请至少作答一题后再交卷")

    results = []
    correct_cnt = 0
    weak_chapters: dict[str, int] = {}

    with db_session() as conn:
        for lv_id_str, ans in req.answers.items():
            try:
                lv_id = int(lv_id_str)
            except ValueError:
                continue
            lv = conn.execute(
                """
                SELECT l.*, ch.title AS chapter_title, c.title AS course_title
                FROM levels l
                JOIN chapters ch ON ch.id = l.chapter_id
                JOIN courses c ON c.id = ch.course_id
                WHERE l.id = ?
                """,
                (lv_id,),
            ).fetchone()
            if not lv:
                continue
            accepted = json.loads(lv["accepted_answers_json"] or "[]")
            options = json.loads(lv["options_json"] or "[]")
            hints = json.loads(lv["hints_json"] or "[]")
            g = grade_math_answer(lv["question_type"], ans, lv["expected_answer"], accepted)
            passed = g["passed"]
            wa = None
            if passed:
                correct_cnt += 1
            else:
                ch_label = f"{lv['course_title']} · {lv['chapter_title']}"
                weak_chapters[ch_label] = weak_chapters.get(ch_label, 0) + 1
                wa = build_wrong_answer_analysis(
                    course_title=lv["course_title"],
                    chapter_title=lv["chapter_title"],
                    level_title=lv["title"],
                    question_type=lv["question_type"],
                    prompt=lv["prompt"],
                    options=options,
                    user_answer=ans,
                    expected_answer=lv["expected_answer"],
                    hints=hints,
                    solution=lv["solution"],
                )
                _record_wrong_book(conn, user["id"], lv_id, ans, wa)

            results.append(
                {
                    "level_id": lv_id,
                    "title": lv["title"],
                    "chapter_title": lv["chapter_title"],
                    "course_title": lv["course_title"],
                    "user_answer": ans,
                    "expected_answer": lv["expected_answer"],
                    "passed": passed,
                    "solution": lv["solution"],
                    "wrong_analysis": wa,
                }
            )

        total = max(1, len(results))
        score = round(correct_cnt / total * 100)
        xp_bonus = correct_cnt * 20
        if xp_bonus > 0:
            conn.execute("UPDATE users SET xp = xp + ? WHERE id = ?", (xp_bonus, user["id"]))
        _touch_user_streak(conn, user["id"])

    weak_list = sorted(weak_chapters.items(), key=lambda x: x[1], reverse=True)
    return {
        "score": score,
        "correct_count": correct_cnt,
        "total_count": len(results),
        "xp_gained": xp_bonus,
        "weak_chapters": [{"chapter": k, "wrong_count": v} for k, v in weak_list],
        "results": results,
    }


@app.get("/api/leaderboard")
def get_leaderboard(user=Depends(get_current_user)):
    with db_session() as conn:
        rows = conn.execute(
            """
            SELECT u.id, u.display_name, u.avatar_color, u.xp, u.streak_days,
                   (SELECT COUNT(*) FROM user_progress p WHERE p.user_id = u.id AND p.status = 'completed') AS completed_levels
            FROM users u
            ORDER BY u.xp DESC, completed_levels DESC, u.id ASC
            LIMIT 20
            """
        ).fetchall()
        items = []
        for idx, r in enumerate(rows, start=1):
            items.append(
                {
                    "rank": idx,
                    "user_id": r["id"],
                    "display_name": r["display_name"],
                    "avatar_color": r["avatar_color"],
                    "xp": int(r["xp"] or 0),
                    "streak_days": int(r["streak_days"] or 1),
                    "completed_levels": int(r["completed_levels"] or 0),
                    "is_me": int(r["id"]) == int(user["id"]),
                }
            )
        return {"leaderboard": items}


# ---------- Study Quests & Free AI Quota Rewards ----------

QUEST_DEFINITIONS = [
    # Daily repeatable quests
    {
        "key": "daily_checkin",
        "category": "daily",
        "title": "每日学习报到",
        "description": "今日在站内专注学习满 1 分钟即可领取每日见面礼",
        "metric": "today_minutes",
        "target": 1,
        "unit": "分钟",
        "reward_questions": 3,
    },
    {
        "key": "daily_study_10",
        "category": "daily",
        "title": "专注学习 10 分钟",
        "description": "今日累计在线学习（看讲义、看视频、刷题均计时）满 10 分钟",
        "metric": "today_minutes",
        "target": 10,
        "unit": "分钟",
        "reward_questions": 5,
    },
    {
        "key": "daily_study_30",
        "category": "daily",
        "title": "深度自习 30 分钟",
        "description": "今日累计在线专注学习满 30 分钟，奖励丰厚免费提问次数",
        "metric": "today_minutes",
        "target": 30,
        "unit": "分钟",
        "reward_questions": 10,
    },
    {
        "key": "daily_solve_3",
        "category": "daily",
        "title": "今日通关 3 道题",
        "description": "今日新通关任意 3 道课后习题（所有学科均可计入）",
        "metric": "today_completed",
        "target": 3,
        "unit": "题",
        "reward_questions": 6,
    },
    {
        "key": "daily_solve_8",
        "category": "daily",
        "title": "今日通关 8 道题",
        "description": "今日新通关 8 道课后习题，解锁高阶每日刷题奖励",
        "metric": "today_completed",
        "target": 8,
        "unit": "题",
        "reward_questions": 12,
    },
    # Lifetime milestone quests
    {
        "key": "mile_levels_10",
        "category": "milestone",
        "title": "初露锋芒 · 累计通关 10 题",
        "description": "累计通关 10 道大学数学题，奖励 10 次免费 AI 提问",
        "metric": "total_completed",
        "target": 10,
        "unit": "题",
        "reward_questions": 10,
    },
    {
        "key": "mile_levels_30",
        "category": "milestone",
        "title": "数理进阶 · 累计通关 30 题",
        "description": "累计通关 30 道课后题，稳步夯实多学科基础",
        "metric": "total_completed",
        "target": 30,
        "unit": "题",
        "reward_questions": 20,
    },
    {
        "key": "mile_levels_80",
        "category": "milestone",
        "title": "学霸冲刺 · 累计通关 80 题",
        "description": "累计通关 80 道题，奖励 35 次免费云端 AI 提问额度",
        "metric": "total_completed",
        "target": 80,
        "unit": "题",
        "reward_questions": 35,
    },
    {
        "key": "mile_study_120",
        "category": "milestone",
        "title": "持之以恒 · 累计学习 120 分钟",
        "description": "在 MathQuest 累计专注学习满 2 小时",
        "metric": "total_minutes",
        "target": 120,
        "unit": "分钟",
        "reward_questions": 15,
    },
    {
        "key": "mile_three_courses",
        "category": "milestone",
        "title": "多科全开 · 全面发展",
        "description": "在任意 3 门及以上学科中各至少通关 1 道题",
        "metric": "courses_touched",
        "target": 3,
        "unit": "科",
        "reward_questions": 15,
    },
]


def _compute_quest_metrics(conn, user_id: int) -> dict[str, int]:
    today = date.today().isoformat()
    row_today = conn.execute(
        "SELECT minutes FROM user_study_time WHERE user_id = ? AND study_date = ?",
        (user_id, today),
    ).fetchone()
    today_minutes = int(row_today["minutes"]) if row_today else 0

    total_minutes = int(
        conn.execute(
            "SELECT COALESCE(SUM(minutes), 0) AS s FROM user_study_time WHERE user_id = ?",
            (user_id,),
        ).fetchone()["s"]
        or 0
    )
    today_completed = int(
        conn.execute(
            """
            SELECT COUNT(*) AS cnt FROM user_progress
            WHERE user_id = ? AND status = 'completed' AND date(completed_at) = date('now')
            """,
            (user_id,),
        ).fetchone()["cnt"]
        or 0
    )
    total_completed = int(
        conn.execute(
            "SELECT COUNT(*) AS cnt FROM user_progress WHERE user_id = ? AND status = 'completed'",
            (user_id,),
        ).fetchone()["cnt"]
        or 0
    )
    courses_touched = int(
        conn.execute(
            """
            SELECT COUNT(DISTINCT ch.course_id) AS cnt
            FROM user_progress p
            JOIN levels l ON l.id = p.level_id
            JOIN chapters ch ON ch.id = l.chapter_id
            WHERE p.user_id = ? AND p.status = 'completed'
            """,
            (user_id,),
        ).fetchone()["cnt"]
        or 0
    )
    return {
        "today_minutes": today_minutes,
        "total_minutes": total_minutes,
        "today_completed": today_completed,
        "total_completed": total_completed,
        "courses_touched": courses_touched,
    }


@app.post("/api/quests/heartbeat")
def quest_study_heartbeat(user=Depends(get_current_user)):
    """Record +1 active learning minute for today (called every 60s while tab is visible)."""
    today = date.today().isoformat()
    with db_session() as conn:
        row = conn.execute(
            "SELECT minutes FROM user_study_time WHERE user_id = ? AND study_date = ?",
            (user["id"], today),
        ).fetchone()
        if row:
            # Cap at 720 minutes (12h) per day to prevent abuse
            new_min = min(720, int(row["minutes"]) + 1)
            conn.execute(
                "UPDATE user_study_time SET minutes = ? WHERE user_id = ? AND study_date = ?",
                (new_min, user["id"], today),
            )
        else:
            new_min = 1
            conn.execute(
                "INSERT INTO user_study_time (user_id, study_date, minutes) VALUES (?, ?, 1)",
                (user["id"], today),
            )
        return {"ok": True, "today_minutes": new_min}


@app.get("/api/quests")
def list_quests(user=Depends(get_current_user)):
    today = date.today().isoformat()
    with db_session() as conn:
        metrics = _compute_quest_metrics(conn, user["id"])
        claimed_rows = conn.execute(
            "SELECT quest_key, claim_period FROM quest_claims WHERE user_id = ?",
            (user["id"],),
        ).fetchall()
        claimed_set = {(r["quest_key"], r["claim_period"]) for r in claimed_rows}

        free_row = conn.execute(
            "SELECT * FROM user_models WHERE user_id = ? AND is_builtin = 1 LIMIT 1",
            (user["id"],),
        ).fetchone()
        free_model = _serialize_model(free_row) if free_row else None

        quests = []
        claimable_count = 0
        for q in QUEST_DEFINITIONS:
            period = today if q["category"] == "daily" else "lifetime"
            progress = metrics.get(q["metric"], 0)
            claimed = (q["key"], period) in claimed_set
            can_claim = (not claimed) and (progress >= q["target"])
            if can_claim:
                claimable_count += 1
            quests.append(
                {
                    "key": q["key"],
                    "category": q["category"],
                    "title": q["title"],
                    "description": q["description"],
                    "progress": min(progress, q["target"]),
                    "raw_progress": progress,
                    "target": q["target"],
                    "unit": q["unit"],
                    "reward_questions": q["reward_questions"],
                    "claimed": claimed,
                    "can_claim": can_claim,
                }
            )

        return {
            "metrics": metrics,
            "claimable_count": claimable_count,
            "free_remaining": free_model["remaining_messages"] if free_model else 0,
            "free_limit": free_model["quota_limit_messages"] if free_model else FREE_STARTER_QUESTIONS,
            "quests": quests,
        }


@app.post("/api/quests/{quest_key}/claim")
def claim_quest(quest_key: str, user=Depends(get_current_user)):
    q_def = next((q for q in QUEST_DEFINITIONS if q["key"] == quest_key), None)
    if not q_def:
        raise HTTPException(status_code=404, detail="任务不存在")

    today = date.today().isoformat()
    period = today if q_def["category"] == "daily" else "lifetime"

    with db_session() as conn:
        already = conn.execute(
            "SELECT 1 FROM quest_claims WHERE user_id = ? AND quest_key = ? AND claim_period = ?",
            (user["id"], quest_key, period),
        ).fetchone()
        if already:
            raise HTTPException(status_code=400, detail="该任务奖励已领取过啦！")

        metrics = _compute_quest_metrics(conn, user["id"])
        if metrics.get(q_def["metric"], 0) < q_def["target"]:
            raise HTTPException(status_code=400, detail="尚未达到任务目标，再学习一会儿就能领取！")

        reward = q_def["reward_questions"]
        conn.execute(
            """
            INSERT INTO quest_claims (user_id, quest_key, claim_period, reward_questions)
            VALUES (?, ?, ?, ?)
            """,
            (user["id"], quest_key, period, reward),
        )
        # Only increase built-in free starter model quota; user's own API/account models stay untouched!
        ensure_default_models(conn, user["id"])
        conn.execute(
            "UPDATE user_models SET quota_limit_messages = quota_limit_messages + ? WHERE user_id = ? AND is_builtin = 1",
            (reward, user["id"]),
        )
        free_row = conn.execute(
            "SELECT * FROM user_models WHERE user_id = ? AND is_builtin = 1 LIMIT 1",
            (user["id"],),
        ).fetchone()
        return {
            "ok": True,
            "reward_questions": reward,
            "message": f"领取成功！已为你的免费 AI 提问额度增加 +{reward} 次（不影响你自行接入的其他大模型）。",
            "model": _serialize_model(free_row),
        }


# ---------- Owner-Only Admin Analytics ----------

@app.get("/api/admin/stats")
def get_admin_stats(admin=Depends(require_admin)):
    with db_session() as conn:
        total_users = conn.execute("SELECT COUNT(*) AS cnt FROM users").fetchone()["cnt"]
        new_users_today = conn.execute(
            "SELECT COUNT(*) AS cnt FROM users WHERE date(created_at) = date('now')"
        ).fetchone()["cnt"]
        active_sessions = conn.execute("SELECT COUNT(*) AS cnt FROM sessions").fetchone()["cnt"]
        logged_in_users = conn.execute(
            "SELECT COUNT(DISTINCT user_id) AS cnt FROM sessions"
        ).fetchone()["cnt"]

        total_attempts = conn.execute(
            "SELECT COALESCE(SUM(attempts), 0) AS cnt FROM user_progress"
        ).fetchone()["cnt"]
        total_completed = conn.execute(
            "SELECT COUNT(*) AS cnt FROM user_progress WHERE status = 'completed'"
        ).fetchone()["cnt"]
        total_ai_questions = conn.execute(
            "SELECT COUNT(*) AS cnt FROM chat_messages WHERE role = 'user'"
        ).fetchone()["cnt"]

        active_learners = conn.execute(
            """
            SELECT COUNT(*) AS cnt FROM (
                SELECT user_id FROM user_progress
                UNION
                SELECT user_id FROM chat_messages WHERE role = 'user'
            )
            """
        ).fetchone()["cnt"]

        course_stats_rows = conn.execute(
            """
            SELECT c.slug, c.title, c.short_title, c.accent_color,
                   COUNT(DISTINCT p.user_id) AS learners,
                   COALESCE(SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END), 0) AS completed_count,
                   COALESCE(SUM(p.attempts), 0) AS attempts_count
            FROM courses c
            LEFT JOIN chapters ch ON ch.course_id = c.id
            LEFT JOIN levels l ON l.chapter_id = ch.id
            LEFT JOIN user_progress p ON p.level_id = l.id
            GROUP BY c.id
            ORDER BY c.order_index ASC
            """
        ).fetchall()

        user_rows = conn.execute(
            """
            SELECT u.id, u.username, u.display_name, u.email, u.xp, u.streak_days, u.created_at,
                   (SELECT COUNT(*) FROM user_progress p WHERE p.user_id = u.id AND p.status = 'completed') AS completed_levels,
                   (SELECT COALESCE(SUM(p.attempts), 0) FROM user_progress p WHERE p.user_id = u.id) AS total_attempts,
                   (SELECT COUNT(*) FROM chat_messages m WHERE m.user_id = u.id AND m.role = 'user') AS ai_questions,
                   (SELECT COUNT(*) FROM sessions s WHERE s.user_id = u.id) AS active_sessions
            FROM users u
            ORDER BY u.id DESC
            LIMIT 200
            """
        ).fetchall()

        # Last 14 days daily trend (new users, active learners, solved count)
        today_d = date.today()
        start_14 = (today_d - timedelta(days=13)).isoformat()
        new_u_rows = conn.execute(
            "SELECT substr(created_at, 1, 10) AS d, COUNT(*) AS cnt FROM users WHERE substr(created_at, 1, 10) >= ? GROUP BY d",
            (start_14,),
        ).fetchall()
        new_u_map = {r["d"]: int(r["cnt"] or 0) for r in new_u_rows}

        act_rows = conn.execute(
            "SELECT study_date AS d, COUNT(DISTINCT user_id) AS cnt FROM user_study_time WHERE study_date >= ? GROUP BY d",
            (start_14,),
        ).fetchall()
        act_map = {r["d"]: int(r["cnt"] or 0) for r in act_rows}

        sol_rows = conn.execute(
            "SELECT substr(completed_at, 1, 10) AS d, COUNT(*) AS cnt FROM user_progress WHERE status = 'completed' AND completed_at IS NOT NULL AND substr(completed_at, 1, 10) >= ? GROUP BY d",
            (start_14,),
        ).fetchall()
        sol_map = {r["d"]: int(r["cnt"] or 0) for r in sol_rows}

        daily_trend = []
        for offset in range(14):
            d_iso = (today_d - timedelta(days=13 - offset)).isoformat()
            daily_trend.append(
                {
                    "date": d_iso,
                    "label": d_iso[5:],
                    "new_users": new_u_map.get(d_iso, 0),
                    "active_learners": act_map.get(d_iso, 0),
                    "solved_count": sol_map.get(d_iso, 0),
                }
            )

        # Top 10 most-missed questions across the whole site
        hardest_rows = conn.execute(
            """
            SELECT l.id AS level_id, l.title AS level_title, l.difficulty,
                   ch.title AS chapter_title, c.short_title AS course_short_title,
                   COUNT(DISTINCT wb.user_id) AS wrong_users,
                   COALESCE(SUM(wb.wrong_count), 0) AS total_wrongs
            FROM wrong_book wb
            JOIN levels l ON l.id = wb.level_id
            JOIN chapters ch ON ch.id = l.chapter_id
            JOIN courses c ON c.id = ch.course_id
            GROUP BY l.id
            ORDER BY total_wrongs DESC, wrong_users DESC
            LIMIT 10
            """
        ).fetchall()

        return {
            "summary": {
                "total_users": int(total_users or 0),
                "new_users_today": int(new_users_today or 0),
                "active_learners": int(active_learners or 0),
                "logged_in_users": int(logged_in_users or 0),
                "active_sessions": int(active_sessions or 0),
                "total_attempts": int(total_attempts or 0),
                "total_completed": int(total_completed or 0),
                "total_ai_questions": int(total_ai_questions or 0),
            },
            "courses": [dict(r) for r in course_stats_rows],
            "users": [dict(r) for r in user_rows],
            "daily_trend": daily_trend,
            "hardest_levels": [dict(r) for r in hardest_rows],
        }


# ---------- Production SPA Static Hosting (Serves frontend/dist on the same port) ----------

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if FRONTEND_DIST.exists() and (FRONTEND_DIST / "index.html").exists():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend_assets")

    @app.get("/{full_path:path}")
    def serve_spa(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="API endpoint not found")
        target = (FRONTEND_DIST / full_path).resolve()
        if full_path and target.is_file() and str(target).startswith(str(FRONTEND_DIST.resolve())):
            return FileResponse(target)
        return FileResponse(FRONTEND_DIST / "index.html")

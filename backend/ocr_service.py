import base64
import mimetypes
import platform
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any
import httpx


SCRIPT_PATH = Path(__file__).parent / "ocr_winrt.ps1"


def _extract_math_answer(raw_text: str, question_type: str) -> str:
    """Extract the most likely final math answer from raw OCR text."""
    text = (raw_text or "").strip()
    if not text:
        return ""

    # Normalize common OCR punctuation & math symbols
    cleaned = (
        text.replace("：", ":")
        .replace("＝", "=")
        .replace("（", "(")
        .replace("）", ")")
        .replace("−", "-")
        .replace("—", "-")
        .replace("×", "*")
        .replace("÷", "/")
        .replace("π", "pi")
        .replace("√", "sqrt")
    )

    if question_type == "choice":
        # Look for explicit answer markers like "答案: B", "选B", "B.", or standalone A/B/C/D
        m = re.search(r"(?:答案|选|选择|结果|answer)[:：\s]*([A-Da-d])\b", cleaned, re.IGNORECASE)
        if m:
            return m.group(1).upper()
        # Look for standalone A-D on the last non-empty line or anywhere
        lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]
        for ln in reversed(lines):
            m2 = re.search(r"\b([A-Da-d])\b", ln)
            if m2:
                return m2.group(1).upper()
        m3 = re.search(r"([A-Da-d])", cleaned)
        if m3:
            return m3.group(1).upper()
        return lines[-1] if lines else ""

    # Numeric / expression extraction
    lines = [ln.strip() for ln in cleaned.splitlines() if ln.strip()]

    # Priority 1: Explicit "答案:" / "答:" / "结果:"
    for ln in reversed(lines):
        m = re.search(r"(?:答案|答|结果|结论|最终答案|answer)[:\s]+(.+)$", ln, re.IGNORECASE)
        if m:
            candidate = m.group(1).strip().rstrip("。.;,，")
            if "=" in candidate:
                candidate = candidate.split("=")[-1].strip()
            return re.sub(r"\s+", "", candidate)

    # Priority 2: Last line containing "=" (e.g. "lim = 5/2" -> "5/2")
    for ln in reversed(lines):
        if "=" in ln:
            rhs = ln.split("=")[-1].strip().rstrip("。.;,，")
            if rhs and re.search(r"[0-9a-zA-Z]", rhs):
                return re.sub(r"\s+", "", rhs)

    # Priority 3: Last line with math tokens
    for ln in reversed(lines):
        tokens = re.findall(r"[-+]?(?:sqrt\([^)]+\)|[0-9]+(?:\.[0-9]+)?|pi|e)(?:\s*[/^*+-]\s*(?:sqrt\([^)]+\)|[0-9]+(?:\.[0-9]+)?|pi|e))*", ln, re.IGNORECASE)
        if tokens:
            return re.sub(r"\s+", "", tokens[-1])

    return re.sub(r"\s+", "", lines[-1]) if lines else ""


def _run_windows_ocr(image_path: Path) -> str:
    proc = subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(SCRIPT_PATH),
            "-ImagePath",
            str(image_path),
        ],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=25,
    )
    if proc.returncode != 0:
        raise RuntimeError(proc.stderr.strip() or "本地 OCR 引擎识别失败")
    return proc.stdout.strip()


async def _try_vision_llm_ocr(
    image_path: Path,
    model_row: dict[str, Any],
    question_prompt: str,
    question_type: str,
) -> tuple[str, str] | None:
    """If user has an OpenAI-compatible vision API model configured, use it for handwritten math OCR."""
    auth_type = model_row.get("auth_type") or ""
    base_url = (model_row.get("base_url") or "").rstrip("/")
    model_id = (model_row.get("model_id") or "").strip()
    api_key = (model_row.get("api_key") or "").strip()

    if auth_type != "api" or not base_url or not model_id:
        return None

    vision_hints = ("gpt-4o", "gpt-4.1", "vision", "vl", "gemini", "claude", "glm-4v", "qvq", "o3", "o4")
    if not any(h in model_id.lower() for h in vision_hints):
        return None

    mime, _ = mimetypes.guess_type(str(image_path))
    mime = mime or "image/png"
    b64 = base64.b64encode(image_path.read_bytes()).decode("ascii")
    endpoint = base_url if base_url.endswith("/chat/completions") else f"{base_url}/chat/completions"

    instruction = (
        f"请识别这张数学答题图片中的手写或印刷内容。当前题目：{question_prompt}\n"
        f"请严格按两行输出：\n"
        f"RAW: <图片中识别出的完整文字/推导>\n"
        f"ANSWER: <仅输出最终答案，选择题只输出单个字母 A/B/C/D，计算题用纯 ASCII 数学表达式如 5/2、pi/2、e^2、sqrt(20)>"
    )
    payload = {
        "model": model_id,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": instruction},
                    {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{b64}"}},
                ],
            }
        ],
        "temperature": 0.1,
    }
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    try:
        async with httpx.AsyncClient(timeout=35.0) as client:
            resp = await client.post(endpoint, headers=headers, json=payload)
            if resp.status_code >= 400:
                return None
            data = resp.json()
        content = (data.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()
        if not content:
            return None
        raw_match = re.search(r"RAW:\s*(.+?)(?:\nANSWER:|$)", content, re.DOTALL | re.IGNORECASE)
        ans_match = re.search(r"ANSWER:\s*(.+)$", content, re.IGNORECASE | re.MULTILINE)
        raw_text = raw_match.group(1).strip() if raw_match else content
        extracted = ans_match.group(1).strip() if ans_match else _extract_math_answer(raw_text, question_type)
        return raw_text, extracted
    except Exception:
        return None


def _run_tesseract_ocr(image_path: Path) -> str:
    tesseract_bin = shutil.which("tesseract")
    if not tesseract_bin:
        raise RuntimeError("未检测到本地 Tesseract OCR，请配置视觉大模型 API（如 gpt-4o / qwen-vl）或手动输入答案。")
    proc = subprocess.run(
        [tesseract_bin, str(image_path), "stdout", "-l", "chi_sim+eng", "--psm", "6"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=25,
    )
    if proc.returncode != 0:
        # Fallback to eng only if chi_sim language pack is missing
        proc2 = subprocess.run(
            [tesseract_bin, str(image_path), "stdout", "--psm", "6"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=25,
        )
        if proc2.returncode != 0:
            raise RuntimeError(proc.stderr.strip() or "Tesseract OCR 识别失败")
        return proc2.stdout.strip()
    return proc.stdout.strip()


async def recognize_answer_image(
    image_path: Path,
    question_prompt: str,
    question_type: str,
    model_row: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Recognize math answer from uploaded image using Vision LLM, Windows WinRT OCR, or Linux Tesseract OCR."""
    if model_row:
        vision_res = await _try_vision_llm_ocr(image_path, model_row, question_prompt, question_type)
        if vision_res:
            raw_text, extracted = vision_res
            return {
                "engine": f"视觉大模型 ({model_row.get('model_id')})",
                "raw_text": raw_text,
                "extracted_answer": extracted,
            }

    if platform.system() == "Windows" and SCRIPT_PATH.exists():
        raw_text = _run_windows_ocr(image_path)
        engine_name = "本地离线 OCR (Windows WinRT)"
    else:
        raw_text = _run_tesseract_ocr(image_path)
        engine_name = "云端离线 OCR (Tesseract)"

    extracted = _extract_math_answer(raw_text, question_type)
    return {
        "engine": engine_name,
        "raw_text": raw_text,
        "extracted_answer": extracted,
    }

import os
from typing import Any
import httpx


SYSTEM_PROMPT_BASE = (
    "你是 MathQuest（数理通关学院）的专属大学数学导师，精通《数学分析》（华师大第六版）、"
    "《解析几何》（高等教育出版社第五版，吕林根）、《高等数学》（同济第八版）、《高等代数》（北京大学第六版）、"
    "《概率论与数理统计》（浙大第五版）、《常微分方程》（王高雄第四版）与《复变函数论》（钟玉泉第五版）。"
    "当用户在做通关题时，优先给出核心定理、几何直观、推导思路与易错点提示，避免在用户未要求时直接给最终答案。"
    "回复请使用简洁清晰的中文；行内数学公式请用 $...$ 包裹，独立公式请用 $$...$$ 包裹，以便网页端用 KaTeX 优雅渲染。"
)


def _builtin_math_tutor_reply(
    message: str,
    level_context: dict[str, Any] | None,
    course_slug: str = "",
) -> tuple[str, int]:
    """Built-in free starter math tutor with rich topic guidance across all 3 math courses."""
    msg = message.strip()
    lower = msg.lower()
    parts: list[str] = []

    if level_context:
        course_title = level_context.get("course_title", "")
        chapter_title = level_context.get("chapter_title", "")
        title = level_context.get("title", "")
        prompt = level_context.get("prompt", "")
        user_answer = level_context.get("user_answer", "")
        hints = level_context.get("hints", [])
        solution = level_context.get("solution", "")

        parts.append(f"**正在辅导：{course_title} · {chapter_title} — {title}**\n")
        if any(k in lower for k in ["答案", "解析", "完整步骤", "直接给", "不会做"]):
            parts.append(f"**核心推导解析**：\n{solution}\n")
        elif any(k in lower for k in ["提示", "思路", "怎么", "hint", "卡住", "第一步"]):
            if hints:
                parts.append("**分步通关思路**：\n" + "\n".join(f"{i+1}. {h}" for i, h in enumerate(hints)) + "\n")
            else:
                parts.append("建议先列出题目涉及的定义或定理条件，再逐步化简计算。\n")
        else:
            if user_answer:
                parts.append(f"我看到你当前填写的答案是 `{user_answer}`。你可以核对一下：\n")
            parts.append(
                "1. 先确认题干中的关键条件（如定义域、连续性、方向向量或积分上下限）。\n"
                "2. 检查符号与系数（例如负号、常数项 `+ C`、系数 `1/2` 或 `π`）。\n"
            )
            if hints:
                parts.append(f"**小提示**：{hints[0]}\n")
            parts.append("如果你想看完整推导，可以直接回复「给我完整解析」。")
    else:
        if any(k in lower for k in ["ε-δ", "epsilon", "极限", "数列", "海涅", "柯西"]):
            parts.append(
                "**数学分析 · 极限核心方法速查**：\n"
                "- **ε-N / ε-δ 证明套路**：从 `|f(x) - A|` 出发，适当放大为 `M·|x - x₀|`（先限制 `|x - x₀| < δ₁` 控制分母/系数），令 `δ = min(δ₁, ε/M)`。\n"
                "- **数列极限四大工具**：单调有界定理、迫敛性（夹逼准则）、Stolz 定理、Cauchy 收敛准则。\n"
                "- **函数极限化简**：等价无穷小替换（乘除因子可用，加减需用泰勒展开！）、两个重要极限 `lim(sin x / x)=1`、`lim(1+1/x)^x=e`。"
            )
        elif any(k in lower for k in ["中值定理", "罗尔", "拉格朗日", "柯西中值", "泰勒"]):
            parts.append(
                "**微分中值定理与泰勒公式速查**：\n"
                "- **罗尔定理**：需验证三条件——闭区间连续、开区间可导、端点值相等 `f(a)=f(b)`。\n"
                "- **拉格朗日中值定理**：`f(b) - f(a) = f'(ξ)(b - a)`，常用于证明不等式或估计函数增量。\n"
                "- **构造辅助函数技巧**：观察结论中 `f'(ξ)` 与 `f(ξ)` 的组合，用积分还原法构造 `F(x)`（如 `f'(x)+f(x)` 乘 `e^x`）。\n"
                "- **泰勒公式**：求高阶极限用**佩亚诺余项** `o((x-x₀)^n)`；证明不等式/估计误差用**拉格朗日余项**。"
            )
        elif any(k in lower for k in ["积分", "分部", "换元", "反常", "格林", "高斯", "斯托克斯"]):
            parts.append(
                "**积分学核心技巧速查**：\n"
                "- **分部积分口诀（反对幂指三）**：把排在后面的优先凑进 `dv`：`∫u dv = uv - ∫v du`。\n"
                "- **定积分对称性**：对称区间 `[-a, a]` 上，奇函数积分为 `0`，偶函数为 `2∫₀ᵃ`。\n"
                "- **三大曲线曲面积分公式**：\n"
                "  1. **格林公式**（平面闭曲线 → 二重积分）：`∮ Pdx + Qdy = ∬ (∂Q/∂x - ∂P/∂y) dxdy`\n"
                "  2. **高斯公式**（闭曲面 → 三重积分）：`∯ P dydz + Q dzdx + R dxdy = ∭ (∂P/∂x + ∂Q/∂y + ∂R/∂z) dV`\n"
                "  3. **斯托克斯公式**（空间闭曲线 → 曲面积分）：旋度通量等于沿边界曲线环量。"
            )
        elif any(k in lower for k in ["级数", "收敛", "幂级数", "傅里叶", "一致收敛"]):
            parts.append(
                "**级数与一致收敛速查**：\n"
                "- **正项级数审敛**：先看通项是否趋于 0（必要条件），再用比较法、比值法（达朗贝尔）、根值法（柯西）或积分判别法。\n"
                "- **一致收敛判别**：Weierstrass M 判别法最常用；乘积型级数用 Dirichlet / Abel 判别法。\n"
                "- **幂级数收敛半径**：`R = 1 / lim |a_{n+1}/a_n|`，别忘了单独检验两个端点的敛散性！"
            )
        elif any(k in lower for k in ["多项式", "行列式", "矩阵", "二次型", "线性空间", "线性变换", "特征值", "若尔当", "jordan", "λ-矩阵", "欧氏", "欧几里得", "双线性", "辛空间", "高等代数", "高代"]):
            parts.append(
                "**高等代数（北京大学第六版）核心速查**：\n"
                "- **多项式与整除**：无重因式 ⇔ `(f, f') = 1`；有理数域不可约优先试 Eisenstein 判别法。\n"
                "- **行列式与矩阵**：`|kA| = k^n|A|`，`|A*| = |A|^{n-1}`，`(AB)^{-1} = B^{-1}A^{-1}`；基础解系维数 `= n - r(A)`。\n"
                "- **二次型与正定**：合同变换 `B = C^T A C`，正定 ⇔ 顺序主子式全 `> 0` ⇔ 特征值全 `> 0`。\n"
                "- **线性空间与变换**：基变换 `η = εA ⇒ X = AY`；秩-零度定理 `dim(Im σ) + dim(Ker σ) = dim V`。\n"
                "- **λ-矩阵与欧氏/辛空间**：初等因子 `(λ-λ₀)^k` 一一对应 `k` 阶 Jordan 块；实对称阵必可正交对角化；辛空间维数必为偶数。"
            )
        elif any(k in lower for k in ["概率", "贝叶斯", "正态", "方差", "期望", "泊松", "卡方", "似然", "假设检验", "大数定律"]):
            parts.append(
                "**概率论与数理统计（浙大第五版）核心速查**：\n"
                "- **事件与独立**：`P(A∪B)=P(A)+P(B)-P(AB)`；独立 `P(AB)=P(A)P(B)` 与互斥完全不同。\n"
                "- **数字特征**：`D(X)=E(X²)-[E(X)]²`，`D(aX+b)=a²D(X)`；独立正态/泊松/二项具有可加性。\n"
                "- **统计与检验**：样本方差分母 `n-1`；MLE 先取对数 `ln L(θ)` 再求导；一类弃真 `α`，二类取伪 `β`。"
            )
        elif any(k in lower for k in ["常微分", "lipschitz", "picard", "wronski", "欧拉方程", "矩阵指数", "李雅普诺夫", "稳定性"]):
            parts.append(
                "**常微分方程（王高雄第四版）核心速查**：\n"
                "- **一阶解法**：变量分离、齐次 `u=y/x`、一阶线性积分因子 `e^{∫Pdx}`、恰当方程 `∂M/∂y=∂N/∂x`。\n"
                "- **理论与高阶**：连续保存在，Lipschitz 保唯一；欧拉方程作 `x=e^t` 换元；常系数方程组 `X(t)=e^{At}X₀`。\n"
                "- **稳定性**：常系数零解渐近稳定 ⇔ 特征值实部全 `< 0`；Lyapunov 直接法找正定 `V` 使 `dV/dt` 负定。"
            )
        elif any(k in lower for k in ["复变", "解析函数", "柯西-黎曼", "洛朗", "奇点", "留数", "儒歇", "rouché"]):
            parts.append(
                "**复变函数论（钟玉泉第五版）核心速查**：\n"
                "- **解析与 C-R 条件**：`u_x = v_y, u_y = -v_x`；解析函数实虚部均为调和函数。\n"
                "- **柯西积分与级数**：`∮ f(z)/(z-z₀) dz = 2πi f(z₀)`；泰勒收敛半径 = 到最近奇点距离。\n"
                "- **奇点与留数**：看洛朗负幂项个数区分可去/极点/本性奇点；`∮ f(z)dz = 2πi ∑ Res(f, zₖ)`。"
            )
        elif any(k in lower for k in ["向量", "平面", "直线", "曲面", "二次曲线", "解析几何", "混合积", "不变量"]):
            parts.append(
                "**解析几何（吕林根第五版）核心速查**：\n"
                "- **向量三积**：数量积 `a·b` 判垂直；向量积 `a×b` 求法向量与平行四边形面积；混合积 `(a, b, c)` 求平行六面体体积与判共面。\n"
                "- **平面与直线**：点到平面距离 `d = |Ax₀+By₀+Cz₀+D| / √(A²+B²+C²)`；异面直线距离用公垂线方向 `v₁×v₂` 投影计算。\n"
                "- **旋转曲面规律**：曲线绕某坐标轴旋转时，该轴坐标不变，另一坐标替换为其余两坐标平方和的平方根。\n"
                "- **二次曲线分类**：利用三大正交不变量 `I₁, I₂, I₃` 可不经坐标变换直接判断椭圆、双曲线、抛物线及退化情形！"
            )
        elif any(k in lower for k in ["微分方程", "通解", "特解", "齐次", "伯努利", "特征方程"]):
            parts.append(
                "**常微分方程（同济第八版第七章）速查**：\n"
                "- **一阶线性方程** `y' + P(x)y = Q(x)`：公式法 `y = e^(-∫Pdx) [∫ Q(x)e^(∫Pdx) dx + C]`。\n"
                "- **二阶常系数齐次** `y'' + py' + qy = 0`：解特征方程 `r² + pr + q = 0`：\n"
                "  - 两不等实根：`C₁e^(r₁x) + C₂e^(r₂x)`\n"
                "  - 重实根：`e^(rx)(C₁ + C₂x)`\n"
                "  - 共轭复根 `α±βi`：`e^(αx)(C₁cos βx + C₂sin βx)`。"
            )
        else:
            course_hint = {
                "math-analysis": "《数学分析（第六版）》",
                "analytic-geometry": "《解析几何（第五版）》",
                "advanced-math": "《高等数学（同济第八版）》",
            }.get(course_slug, "数学分析 / 解析几何 / 高等数学")
            parts.append(
                f"收到你的数学提问：「{msg}」\n\n"
                f"我正在为你辅导 **{course_hint}**！你可以试着这样向我提问以获得更精准的推导：\n"
                "- 问定理与技巧：如「ε-δ 怎么证极限」「拉格朗日中值定理怎么构造辅助函数」「二次曲线不变量怎么分类」\n"
                "- 问计算方法：如「分部积分口诀」「二阶常系数微分方程通解」「格林公式和高斯公式区别」\n"
                "- 在任意**通关练习**中直接向我提问，我会自动读取当前题目并逐步引导你！\n\n"
                "💡 提示：新账号已获赠 **30 次免费 AI 提问额度**；你也可以在 **「模型与额度」** 中接入 DeepSeek / OpenAI / 通义千问 / 智谱 / Ollama 或网页账号，获得完整云端大模型深度推导。"
            )

    reply = "\n".join(parts)
    est_tokens = max(32, (len(msg) + len(reply)) // 2)
    return reply, est_tokens


def _build_handoff_prompt(user_message: str, level_context: dict[str, Any] | None, course_slug: str = "") -> str:
    if not level_context:
        return f"你好，我正在系统学习大学数学（数学分析/解析几何/高等数学），请用清晰严谨且通俗的方式帮我解答：\n{user_message}"
    sections = [
        f"我正在做《{level_context.get('course_title', '')}》-「{level_context.get('chapter_title', '')}」的通关题《{level_context.get('title', '')}》，请给我思路引导和关键定理提示：",
        f"【题目内容】\n{level_context.get('prompt', '')}",
    ]
    if level_context.get("user_answer"):
        sections.append(f"【我目前的答案】\n{level_context.get('user_answer', '')}")
    sections.append(f"【我的问题】\n{user_message}")
    return "\n\n".join(sections)


async def call_ai_model(
    model_row: dict[str, Any],
    history: list[dict[str, str]],
    user_message: str,
    level_context: dict[str, Any] | None = None,
    course_slug: str = "",
) -> dict[str, Any]:
    """Call built-in free starter math tutor, OpenAI-compatible API, or account web handoff."""
    auth_type = model_row.get("auth_type") or ("builtin" if model_row.get("is_builtin") else "api")

    if auth_type == "builtin" or model_row.get("is_builtin") or model_row.get("provider") == "builtin":
        # If admin configured a public free cloud LLM via env vars, use it for starter free questions!
        free_base = os.getenv("FREE_LLM_BASE_URL", "").strip().rstrip("/")
        free_key = os.getenv("FREE_LLM_API_KEY", "").strip()
        free_model = os.getenv("FREE_LLM_MODEL_ID", "").strip()
        if free_base and free_model:
            try:
                cloud_row = {
                    **model_row,
                    "auth_type": "api",
                    "is_builtin": False,
                    "provider": "cloud-free",
                    "base_url": free_base,
                    "api_key": free_key,
                    "model_id": free_model,
                }
                return await call_ai_model(cloud_row, history, user_message, level_context, course_slug)
            except Exception:
                pass
        reply, tokens = _builtin_math_tutor_reply(user_message, level_context, course_slug=course_slug)
        return {"reply": reply, "tokens_used": tokens, "model_used": model_row["name"]}

    base_url = (model_row.get("base_url") or "").rstrip("/")

    if auth_type == "account" and not base_url:
        handoff_prompt = _build_handoff_prompt(user_message, level_context, course_slug=course_slug)
        web_url = model_row.get("web_url") or ""
        plan_info = model_row.get("plan_name") or "账号订阅额度"
        acct_info = model_row.get("account_identifier") or "已绑定账号"
        reply = (
            f"**已为你整理好发往「{model_row['name']}」（{acct_info} · {plan_info}）的数学辅导上下文！**\n\n"
            f"请点击下方按钮**一键复制完整题目上下文并直达网页端**继续提问；本次已计入 1 次账号额度消耗。\n\n"
            f"```text\n{handoff_prompt}\n```"
        )
        return {
            "reply": reply,
            "tokens_used": 0,
            "model_used": model_row["name"],
            "handoff_url": web_url,
            "handoff_prompt": handoff_prompt,
        }

    api_key = model_row.get("api_key") or ""
    model_id = model_row.get("model_id") or ""

    if not base_url or not model_id:
        raise ValueError("该模型缺少 Base URL 或 Model ID，请在「模型与额度」中补全。")

    endpoint = base_url if base_url.endswith("/chat/completions") else f"{base_url}/chat/completions"

    system_content = SYSTEM_PROMPT_BASE
    if level_context:
        system_content += (
            f"\n\n【当前关卡上下文】\n"
            f"所属课程：{level_context.get('course_title', '')}\n"
            f"所属章节：{level_context.get('chapter_title', '')}\n"
            f"题目标题：{level_context.get('title', '')}\n"
            f"题目内容：{level_context.get('prompt', '')}\n"
        )
        if level_context.get("user_answer"):
            system_content += f"学生当前作答：{level_context.get('user_answer', '')}\n"

    messages = [{"role": "system", "content": system_content}]
    for item in history[-10:]:
        messages.append({"role": item["role"], "content": item["content"]})
    messages.append({"role": "user", "content": user_message})

    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["Authorization"] = f"Bearer {api_key}"

    payload = {
        "model": model_id,
        "messages": messages,
        "temperature": 0.35,
    }

    async with httpx.AsyncClient(timeout=45.0) as client:
        resp = await client.post(endpoint, headers=headers, json=payload)
        if resp.status_code >= 400:
            detail = resp.text[:400]
            raise RuntimeError(f"模型接口返回错误 ({resp.status_code}): {detail}")
        data = resp.json()

    choices = data.get("choices") or []
    if not choices:
        raise RuntimeError("模型未返回有效回复，请检查 Base URL 和 Model ID。")

    reply = choices[0].get("message", {}).get("content", "").strip()
    usage = data.get("usage") or {}
    tokens_used = int(usage.get("total_tokens") or max(30, (len(user_message) + len(reply)) // 2))

    return {
        "reply": reply or "（模型返回了空内容）",
        "tokens_used": tokens_used,
        "model_used": model_row["name"],
    }

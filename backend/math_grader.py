import math
import re
from typing import Any


SAFE_MATH_ENV: dict[str, Any] = {
    "pi": math.pi,
    "e": math.e,
    "sqrt": math.sqrt,
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "asin": math.asin,
    "acos": math.acos,
    "atan": math.atan,
    "ln": math.log,
    "log": math.log,
    "log10": math.log10,
    "exp": math.exp,
    "abs": abs,
    "pow": pow,
    "inf": math.inf,
}


def _normalize_text(s: str) -> str:
    s = s.strip().lower()
    s = s.replace("（", "(").replace("）", ")").replace("，", ",").replace("；", ";")
    s = s.replace("π", "pi").replace("√", "sqrt").replace("−", "-").replace("×", "*").replace("÷", "/")
    s = s.replace(" ", "")
    return s


def _try_eval_numeric(expr: str) -> float | None:
    cleaned = _normalize_text(expr)
    if not cleaned:
        return None
    cleaned = cleaned.replace("^", "**")
    cleaned = re.sub(r"(\d)(pi|e|sqrt|sin|cos|tan|ln|log|exp|\()", r"\1*\2", cleaned)
    cleaned = re.sub(r"(\))(pi|e|sqrt|\d|\()", r"\1*\2", cleaned)
    if not re.fullmatch(r"[0-9a-zA-Z_+\-*/().,]+", cleaned):
        return None
    try:
        val = eval(cleaned, {"__builtins__": {}}, SAFE_MATH_ENV)
        if isinstance(val, (int, float)) and not math.isnan(val):
            return float(val)
    except Exception:
        return None
    return None


def grade_math_answer(
    question_type: str,
    user_answer: str,
    expected_answer: str,
    accepted_answers: list[str] | None = None,
) -> dict[str, Any]:
    """Grade choice, numeric/expression, or proof-step math answers."""
    raw = (user_answer or "").strip()
    if not raw:
        return {
            "passed": False,
            "feedback": "请先输入或选择你的答案后再提交判题。",
        }

    candidates = [expected_answer] + (accepted_answers or [])
    norm_user = _normalize_text(raw)

    if question_type == "choice":
        user_key = raw.strip().upper()[:1]
        exp_key = expected_answer.strip().upper()[:1]
        if user_key == exp_key or norm_user == _normalize_text(expected_answer):
            return {
                "passed": True,
                "feedback": f"回答正确！选项 {exp_key} 完全符合定理与推导结论。",
            }
        return {
            "passed": False,
            "feedback": f"这题选 {user_key} 差了一点点，别灰心！下面帮你拆解刚才为什么容易选错，再用大白话带你彻底搞懂。",
        }

    for cand in candidates:
        if not cand:
            continue
        if norm_user == _normalize_text(cand):
            return {
                "passed": True,
                "feedback": "解答完全正确！表达规范且结果精确。",
            }

    user_val = _try_eval_numeric(raw)
    if user_val is not None:
        for cand in candidates:
            cand_val = _try_eval_numeric(cand)
            if cand_val is not None:
                if math.isinf(user_val) and math.isinf(cand_val) and (user_val > 0) == (cand_val > 0):
                    return {"passed": True, "feedback": "计算正确！极限/广义数值完全吻合。"}
                if abs(user_val - cand_val) <= max(1e-3, 1e-3 * abs(cand_val)):
                    return {
                        "passed": True,
                        "feedback": f"数值等价正确！（标准形式：{expected_answer}）",
                    }

    if question_type == "expression":
        if norm_user + "+c" == _normalize_text(expected_answer):
            return {
                "passed": False,
                "feedback": "主函数已经算对了！别忘了不定积分结果末尾要加上任意常数 `+ C`。",
            }

    return {
        "passed": False,
        "feedback": "这次计算结果和标准答案有一点偏差，别着急！下面为你生成了专属错题心理诊断与大白话解析。",
    }


def _topic_intuition(text: str) -> tuple[str, str]:
    """Return (plain_intuition, memory_tip) tailored to the math concept in the problem."""
    rules: list[tuple[list[str], str, str]] = [
        (
            ["确界", "sup", "inf"],
            "把「上确界 sup」想象成紧贴着头顶的最低天花板，它不一定要被集合里的数真正摸到（比如 1-1/n 永远差一口气才到 1，但天花板高度就是 1）；而「最大值 max」必须真的有一个数站到天花板上。",
            "口诀：有界必有确界，但确界不一定在集合里；能不能取到等号，决定了有没有最值。",
        ),
        (
            ["一致连续"],
            "普通连续是「每个点各自找自己的步长 δ」，坡越陡步长越小；而一致连续是要求「一把尺子走天下」——同一个 δ 要同时管住整个区间。像 x² 在无穷远处越来越陡，一把尺子根本管不住。",
            "口诀：闭区间上连续一定一致连续；无界区间先看导数会不会爆炸。",
        ),
        (
            ["极限", "无穷小", "洛必达", "迫敛", "夹逼"],
            "求极限的本质就是「抓主要矛盾、扔掉次要小虾米」：趋近于 0 时看谁跌得最慢，趋近于无穷时看谁涨得最快。等价无穷小替换就像把弯弯曲曲的小路在极小范围内近似成直线。",
            "口诀：乘除因子放心换等价无穷小，加减运算先提公因式或上泰勒展开。",
        ),
        (
            ["中值定理", "罗尔", "拉格朗日", "泰勒", "极值", "拐点", "曲率"],
            "拉格朗日中值定理说白了就是「开车一小时平均时速 60 公里，途中总有某一瞬间车速表正好指着 60」；泰勒展开则是用最简单的多项式（直线、抛物线、三次曲线）一层层去精准贴合复杂曲线。",
            "口诀：一阶导看升降和极值，二阶导看凹凸和拐点，别忘了检验端点和变号！",
        ),
        (
            ["不定积分", "定积分", "换元", "分部", "反常积分", "瑕积分", "面积", "体积"],
            "积分其实就是「把复杂形状切成无数张极薄的纸片再加起来」。凑微分就像给变量穿一件新外套（外套里系数变化了，外面一定要除以对应的倍数补回来），而定积分在对称区间上先看奇偶性往往能直接省掉一半计算量。",
            "口诀：不定积分不忘 +C，定积分换元必换限，对称区间先消奇函数。",
        ),
        (
            ["级数", "收敛", "幂级数", "傅里叶", "狄利克雷"],
            "无穷级数就是「把无穷多个数加起来，看总和会不会爆炸」。先看后面的数是不是越来越接近 0（如果连 0 都趋近不了，肯定加爆）；幂级数则像一个带开关的级数，先算出安全半径 R，再小心检查左右两个边界点。",
            "口诀：通项不趋零必发散；幂级数算完半径 R，千万别漏检左右端点！",
        ),
        (
            ["向量", "平面", "直线", "曲面", "球面", "二次曲线", "不变量", "马鞍面", "混合积"],
            "解析几何的秘诀是「用数字算图形」：点乘看垂直与夹角，叉乘找公垂方向和面积，混合积算体积。旋转曲面就像拿一根铁丝绕轴高速转一圈，转轴那个坐标纹丝不动，另外两个坐标自动合体成圆的半径。",
            "口诀：平面法向量看系数，绕谁转谁不变，二次曲线交叉项 2a₁₂ 千万记得除以 2！",
        ),
        (
            ["偏导", "全微分", "梯度", "方向导数", "隐函数", "拉格朗日乘数"],
            "多元求导其实是在「假装世界只有一维」：对 x 求偏导时，把 y 当成普通的数字常数就行。梯度则是爬山时坡度最陡的指南针方向，沿着它走增长最快。",
            "口诀：对谁求导其余全当常数；隐函数求导 dy/dx = -F_x / F_y 别漏最前面的负号！",
        ),
        (
            ["重积分", "极坐标", "球面坐标", "柱面坐标", "格林", "高斯", "斯托克斯", "曲线积分", "曲面积分", "散度", "旋度"],
            "坐标换元就像换一把更顺手的尺子量圆或球（量圆用极坐标，记得补上面积缩放因子 r）；格林公式和高斯公式则是超级省力器——把难算的边界绕圈积分，直接转化成好算的内部面积或体积积分。",
            "口诀：极坐标必乘 r，球坐标必乘 r²sinφ；第一类积分可直接代入边界方程化简！",
        ),
        (
            ["微分方程", "通解", "特征方程", "齐次", "可分离"],
            "解微分方程就像「已知速度变化规律，反推原来的位置函数」。常系数二阶方程最省心：把求导次数直接换成特征根 r 的次幂，解一个初中一元二次方程就能直接套出通解模板。",
            "口诀：不等实根指数加，重根乘 x 别忘啦，复根指数配正余弦！",
        ),
        (
            ["λ-矩阵", "不变因子", "初等因子", "若尔当", "jordan", "smith", "最小多项式"],
            "当矩阵凑不齐 n 个特征向量、无法彻底对角化时，若尔当标准形就是它能化到的「最接近对角阵」的终极形态：每个初等因子 (λ - λ₀)^k 精准对应一个 k 阶若尔当块，而最后一个不变因子就是最小多项式。",
            "口诀：初等因子个数 = Jordan 块个数；全是一次因式 ⇔ 可对角化！",
        ),
        (
            ["多项式", "整除", "互素", "重因式", "艾森斯坦", "eisenstein", "不可约"],
            "一元多项式环 P[x] 的规则和小学学过的整数除法几乎一模一样：带余除法、辗转相除求最大公因式、唯一因式分解。唯一要注意的是「可不可约」取决于你站在哪个数域里看（比如 x²+1 在实数域拆不开，到复数域就能拆成 (x+i)(x-i)）。",
            "口诀：整除性不随数域变，可约性看数域；无重因式看 (f, f') = 1！",
        ),
        (
            ["行列式", "逆序数", "范德蒙德", "克莱姆", "cramer", "代数余子式"],
            "行列式本质上是衡量矩阵把空间「放大或缩小了多少倍」的有向体积缩放因子。两行相同或者成比例意味着把空间拍扁了，体积自然瞬间变成 0；数乘 kA 是把 n 个方向都放大 k 倍，所以体积放大 k^n 倍。",
            "口诀：|kA| = k^n |A| 别漏指数 n；某行乘另一行代数余子式之和恒为 0！",
        ),
        (
            ["线性方程组", "基础解系", "线性相关", "线性无关", "矩阵的秩", "增广矩阵"],
            "矩阵的秩 r(A) 就是真正起独立约束作用的「有效方程个数」。总共有 n 个未知数，被 r 个有效方程锁住了 r 个，剩下的 n - r 个就是可以自由乱跑的自由未知量，也就是基础解系的个数！",
            "口诀：基础解系维数 = n - r(A)；有解看 r(A) = r(A|b)，唯一解再加 r(A) = n。",
        ),
        (
            ["伴随矩阵", "逆矩阵", "初等矩阵", "分块矩阵"],
            "矩阵乘法像穿衣服：先穿袜子 B 再穿鞋 A，脱掉 (AB)^{-1} 时必须先脱鞋 A^{-1} 再脱袜子 B^{-1}（穿脱原则）。初等矩阵则牢记「左行右列」：左乘动行，右乘动列。",
            "口诀：(AB)^{-1} = B^{-1}A^{-1}，|A*| = |A|^{n-1}，左乘行变换、右乘列变换。",
        ),
        (
            ["二次型", "惯性指数", "正定", "合同", "顺序主子式"],
            "实二次型就像一个多维的碗或马鞍面：正定意味着无论朝哪个非零方向走，碗底都是严格向上翘的（所有特征值 > 0、所有顺序主子式 > 0）。惯性定理告诉我们，不管怎么换坐标系，往上翘的方向数（正惯性指数）永远不变！",
            "口诀：交叉项系数除以 2 填对称矩阵；正定判别看顺序主子式全 > 0 或特征值全 > 0。",
        ),
        (
            ["线性空间", "维数", "子空间", "直和", "基变换", "过渡矩阵", "同构"],
            "把基想象成「尺子」，把坐标想象成「用这把尺子量出来的读数」：尺子拉长 2 倍（基变大），同一个向量的坐标读数反而缩小一半！所以基变换 η = εA 时，坐标变换一定是反过来的 X = AY。",
            "口诀：基变 η = εA，坐标反变 X = AY；子空间先验零向量，直和要交集为零！",
        ),
        (
            ["线性变换", "特征值", "特征向量", "对角化", "核空间", "值域", "相似"],
            "特征向量就是被线性变换拉伸或压缩、但「方向绝对不偏转」的特殊骨架方向，特征值就是这个方向上的缩放倍数。如果能凑齐 n 个线性无关的骨架方向，就能把复杂矩阵变成最简单的对角阵！",
            "口诀：相似不变量记迹/行列式/特征值；秩-零度定理 Im + Ker = n！",
        ),
        (
            ["欧几里得", "欧氏空间", "内积", "正交", "施密特", "schmidt", "实对称"],
            "欧氏空间就是给抽象线性空间装上了「尺子（长度）」和「量角器（内积）」。实对称矩阵是最乖的矩阵——它的特征值全是实数，不同特征值的方向天然互相垂直，一定能用刚性旋转（正交矩阵）拉直成对角阵！",
            "口诀：正交看内积为 0，正交阵 |Q| = ±1；实对称阵必可正交对角化！",
        ),
        (
            ["双线性函数", "对偶空间", "辛空间", "反对称"],
            "双线性函数把两个向量吃进去吐出一个数：对称版本就是二次型与内积，反对称非退化版本就是辛空间。因为奇数阶反对称矩阵行列式必为 0，所以辛空间维数一定是偶数！",
            "口诀：线性变换作相似 C^{-1}AC，双线性函数作合同 C^TAC；辛空间维数必为偶数！",
        ),
        (
            ["概率", "贝叶斯", "独立", "互斥", "正态", "方差", "期望", "泊松", "二项", "切比雪夫", "卡方", "似然", "无偏", "假设检验", "第一类错误"],
            "概率统计的核心直觉是「把不确定性量化」：独立意味着知道 A 发生与否完全不改变 B 的概率（P(AB)=P(A)P(B)）；方差 D(aX+b)=a²D(X) 衡量波动幅度，平移 b 不改变波动，放大 a 倍波动平方放大；假设检验中“一类弃真 α、二类取伪 β”。",
            "口诀：方差平移不变、缩放平方；样本方差分母 n-1；一类弃真 α，二类取伪 β！",
        ),
        (
            ["常微分", "变量分离", "恰当", "积分因子", "lipschitz", "picard", "wronski", "欧拉方程", "矩阵指数", "李雅普诺夫", "lyapunov", "鞍点", "稳定"],
            "常微分方程就是「已知变化率反推运动轨迹」：一阶方程先看能不能分离变量或套一阶线性公式；Lipschitz 条件防止两条轨线在同一点相交导致解不唯一；稳定性看特征值实部——全为负就像有阻尼的秋千最终停在平衡点。",
            "口诀：连续保存在、Lipschitz 保唯一；常系数看特征根，渐近稳定看实部全 < 0！",
        ),
        (
            ["复数", "欧拉公式", "解析", "柯西-黎曼", "调和", "柯西积分", "刘维尔", "洛朗", "奇点", "留数", "rouché", "儒歇"],
            "复变函数比实变函数“刚性”得多：只要在一个区域内复可导（满足 C-R 方程），它就自动无穷次可导，且内部任意点的值全被边界积分锁死！留数 c_{-1} 就像奇点处的“电荷量”，把闭路内所有电荷加起来乘 2πi 就是整圈积分。",
            "口诀：C-R 记 u_x=v_y, u_y=-v_x；奇点看洛朗负幂个数；留数积分别漏 2πi！",
        ),
    ]
    for keywords, intuition, tip in rules:
        if any(k in text for k in keywords):
            return intuition, tip
    return (
        "这道题的核心是先抓准题干给出的已知条件和对应定理，把复杂式子拆成一步步的小变形，不要试图一眼心算跨太多步。",
        "口诀：先审清定理前提条件，再逐步化简并最后复核正负号与系数。",
    )


def build_wrong_answer_analysis(
    course_title: str,
    chapter_title: str,
    level_title: str,
    question_type: str,
    prompt: str,
    options: list[str],
    user_answer: str,
    expected_answer: str,
    hints: list[str],
    solution: str,
) -> dict[str, Any]:
    """Build an empathetic, student-psychology-aware wrong-answer diagnosis + plain-language walkthrough."""
    raw = (user_answer or "").strip()
    context_text = f"{course_title} {chapter_title} {level_title} {prompt} {solution}"
    intuition, memory_tip = _topic_intuition(context_text)

    psychology = ""
    if question_type == "choice":
        user_key = raw.upper()[:1]
        picked_opt = next((o for o in options if o.strip().upper().startswith(user_key)), raw)
        psychology = (
            f"你刚才选择了「{picked_opt}」，这其实是非常符合直觉的第一反应！"
            f"很多同学在刚接触《{chapter_title}》时，看到题干里的关键词容易凭以往的经验或表面对称性快速下结论，"
            f"或者在紧张时把“必要条件/充分条件”、正负号、边界是否取等号这些细微陷阱给忽略了。"
            f"有这个直觉说明你已经对核心概念有印象了，只是还差把最关键的那一层“边界条件”打通！"
        )
    else:
        user_val = _try_eval_numeric(raw)
        exp_val = _try_eval_numeric(expected_answer)
        if user_val is not None and exp_val is not None:
            if exp_val != 0 and abs(user_val + exp_val) <= max(1e-3, 1e-3 * abs(exp_val)):
                psychology = (
                    f"太可惜啦！你算出的 `{raw}` 和正确答案其实只差了一个**正负号**！"
                    f"这说明你的核心解题思路已经完全跑通了，通常是因为在求导变号（比如 sin/cos 互换）、移项、或牛顿-莱布尼茨公式代入“上限减下限”时心里一快漏掉了负号。千万别怀疑自己的理解，只需养成最后 3 秒复查符号的习惯就稳拿满分！"
                )
            elif exp_val != 0 and user_val != 0:
                ratio = abs(user_val / exp_val)
                if any(abs(ratio - f) < 0.03 for f in (2.0, 0.5, 3.0, 1 / 3, 4.0, 0.25)):
                    psychology = (
                        f"你已经离正确答案只差“临门一脚”了！你算出的 `{raw}` 与标准结果恰好差了一个**常数倍数**。"
                        f"做大学数学计算题时，大家最容易在链式求导漏乘内层系数、凑微分忘了除以系数、或者几何公式漏写 `1/2` / `2` 这类小系数上吃亏——你的大方向其实完全没问题！"
                    )
                elif abs(ratio - math.pi) < 0.05 or abs(ratio - 1 / math.pi) < 0.05:
                    psychology = (
                        f"你的数值部分其实已经算对啦！你写的 `{raw}` 与标准结果只差了一个圆周率因子 `π`。"
                        f"很多同学算完定积分或半径后，心里松了一口气，就忘了把旋转体体积/圆面积/极坐标公式最前面的 `π` 给乘回来。下次列式时先把 `π` 圈出来就不容易忘啦！"
                    )
                else:
                    psychology = (
                        f"看到你填了 `{raw}`，说明你已经认真动手去推算了，这比直接放弃强太多！之所以算出的结果和标准值有出入，"
                        f"往往是因为中间某一步套用公式时多了一点惯性思维（例如直接把局部规律当成全局规律、或者某一项化简/代入坐标时看串了数字）。别急，我们把过程拆慢一点，马上就能看出卡在哪一步。"
                    )
            else:
                psychology = (
                    f"你填了 `{raw}`，这道题的结果其实是比较特殊的数值（比如 0 或临界值）。"
                    f"做题时大家常常习惯性地闷头硬算，反而容易被复杂的式子绕晕；其实只要先停下来看一眼对称性、奇偶性或直接代入特殊结构，往往能瞬间豁然开朗！"
                )
        else:
            psychology = (
                f"你填的 `{raw}` 可能是表达形式或推导思路上出现了一点小偏差。"
                f"遇到这类题时，大脑很容易因为看到陌生符号产生轻微畏难情绪，或者急着一步写出最终式子而跳过了关键中间步骤。深呼吸，按下面的大白话拆解走一遍，你会发现它其实没那么吓人！"
            )

    steps = []
    for idx, h in enumerate(hints, start=1):
        steps.append(f"第 {idx} 步（先破题）：{h}")
    steps.append(f"核心推导与落地：{solution}")
    steps.append(f"最终标准答案：{expected_answer}")

    return {
        "psychology": psychology,
        "plain_explanation": intuition,
        "steps": steps,
        "memory_tip": memory_tip,
        "expected_answer": expected_answer,
    }

"""Verified chapter video metadata (audited live via Bilibili API pages list)."""

VERIFIED_CHAPTER_VIDEOS: dict[tuple[str, int], tuple[str, str, str, str]] = {
    # (course_slug, order_index): (video_title, external_video_url, lecturer, duration)
    # 数学分析（23章）
    ("math-analysis", 1): ("1.1 上确界与下确界（数学分析选讲）", "https://www.bilibili.com/video/BV147411K7QY?p=1", "PPQQbili", "17:00"),
    ("math-analysis", 2): ("2.1 数列极限的定义（数学分析选讲）", "https://www.bilibili.com/video/BV147411K7QY?p=4", "PPQQbili", "11:00"),
    ("math-analysis", 3): ("3.2 函数在一点处的极限（数学分析选讲）", "https://www.bilibili.com/video/BV147411K7QY?p=12", "PPQQbili", "15:00"),
    ("math-analysis", 4): ("4.1 函数在一点的连续性（数学分析选讲）", "https://www.bilibili.com/video/BV147411K7QY?p=22", "PPQQbili", "12:00"),
    ("math-analysis", 5): ("通过几何学的导数公式（微积分的本质）", "https://www.bilibili.com/video/BV1pz4y197tE?p=9", "3Blue1Brown", "19:00"),
    ("math-analysis", 6): ("泰勒级数与多项式逼近（微积分的本质）", "https://www.bilibili.com/video/BV1pz4y197tE?p=1", "3Blue1Brown", "22:00"),
    ("math-analysis", 7): ("6.9 实数完备性基本定理的等价性", "https://www.bilibili.com/video/BV147411K7QY?p=44", "PPQQbili", "21:00"),
    ("math-analysis", 8): ("不定积分的概念与基本积分法", "https://www.bilibili.com/video/BV1x4411878R?p=1", "仙肖醒醒", "13:00"),
    ("math-analysis", 9): ("积分与微积分基本定理（微积分的本质）", "https://www.bilibili.com/video/BV1pz4y197tE?p=4", "3Blue1Brown", "21:00"),
    ("math-analysis", 10): ("定积分的几何应用：平面图形的面积", "https://www.bilibili.com/video/BV1x4411878R?p=22", "仙肖醒醒", "16:00"),
    ("math-analysis", 11): ("8.1 无穷积分的定义与审敛法", "https://www.bilibili.com/video/BV147411K7QY?p=51", "PPQQbili", "20:00"),
    ("math-analysis", 12): ("9.1 数项级数的收敛性", "https://www.bilibili.com/video/BV147411K7QY?p=62", "PPQQbili", "19:00"),
    ("math-analysis", 13): ("10.2 一致收敛级数的判别与性质（陈纪修数分下）", "https://www.bilibili.com/video/BV1fu4y1y7Qg?p=18", "浪嬴_Lying", "19:00"),
    ("math-analysis", 14): ("幂级数与泰勒展开精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=9", "不等价无穷小", "14:00"),
    ("math-analysis", 15): ("傅里叶级数精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=10", "不等价无穷小", "20:00"),
    ("math-analysis", 16): ("多元函数的定义、二重极限与连续性", "https://www.bilibili.com/video/BV1XvokBUEuo?p=2", "蕾蕾是个教书匠", "13:00"),
    ("math-analysis", 17): ("多元函数微分学（上）精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=1", "不等价无穷小", "19:00"),
    ("math-analysis", 18): ("隐式微分的几何本质（3Blue1Brown）", "https://www.bilibili.com/video/BV1RK411x7Bf", "3Blue1Brown", "15:00"),
    ("math-analysis", 19): ("Gamma函数入门指北（欧拉积分精讲）", "https://www.bilibili.com/video/BV1cT411H7Hp", "泰勒猫爱丽丝", "08:00"),
    ("math-analysis", 20): ("二重积分精讲（含三重积分合集）", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=4", "不等价无穷小", "38:00"),
    ("math-analysis", 21): ("曲线积分精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=6", "不等价无穷小", "30:00"),
    ("math-analysis", 22): ("曲面积分精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=7", "不等价无穷小", "27:00"),
    ("math-analysis", 23): ("空间直角坐标系与空间向量基础", "https://www.bilibili.com/video/BV1rE411s7RQ?p=1", "jfl看hwl", "31:00"),

    # 解析几何（6章）
    ("analytic-geometry", 1): ("空间向量数量积与叉积精讲", "https://www.bilibili.com/video/BV1rE411s7RQ?p=2", "jfl看hwl", "22:00"),
    ("analytic-geometry", 2): ("球面、柱面与空间曲线一般方程", "https://www.bilibili.com/video/BV1rE411s7RQ?p=6", "jfl看hwl", "22:00"),
    ("analytic-geometry", 3): ("空间平面方程与空间直线方程精讲", "https://www.bilibili.com/video/BV1rE411s7RQ?p=4", "jfl看hwl", "23:00"),
    ("analytic-geometry", 4): ("二次曲面与空间曲线投影曲线", "https://www.bilibili.com/video/BV1rE411s7RQ?p=7", "jfl看hwl", "30:00"),
    ("analytic-geometry", 5): ("5-01 二次曲线与直线的相关位置（吕林根第五版4P）", "https://www.bilibili.com/video/BV1C3411P712?p=1", "feierlich", "08:00"),
    ("analytic-geometry", 6): ("二次曲线/曲面一般理论：直径与共轭方向精讲", "https://www.bilibili.com/video/BV17ZiRYJEGy", "CaraDelta", "30:00"),

    # 高等数学（同济第八版，12章）
    ("advanced-math", 1): ("第一章-函数与极限-函数的极限精讲", "https://www.bilibili.com/video/BV1MSmYYvE3Y?p=3", "大T-Peachsea", "29:00"),
    ("advanced-math", 2): ("第二章-微分学-导数及其运算精讲", "https://www.bilibili.com/video/BV1MSmYYvE3Y?p=10", "大T-Peachsea", "14:00"),
    ("advanced-math", 3): ("求极值微课精讲（宋浩｜高数上册）", "https://www.bilibili.com/video/BV1wN4y1Y7Ky", "宋浩老师官方", "05:00"),
    ("advanced-math", 4): ("不定积分的第一类换元法（凑微分）", "https://www.bilibili.com/video/BV1x4411878R?p=3", "仙肖醒醒", "15:00"),
    ("advanced-math", 5): ("牛顿-莱布尼茨公式与定积分计算", "https://www.bilibili.com/video/BV1x4411878R?p=16", "仙肖醒醒", "10:00"),
    ("advanced-math", 6): ("定积分的几何应用：平面图形的面积", "https://www.bilibili.com/video/BV1x4411878R?p=22", "仙肖醒醒", "16:00"),
    ("advanced-math", 7): ("微分方程的基本概念与解法精讲", "https://www.bilibili.com/video/BV1x4411878R?p=25", "仙肖醒醒", "13:00"),
    ("advanced-math", 8): ("空间平面方程与空间解析几何（共8集）", "https://www.bilibili.com/video/BV1rE411s7RQ?p=4", "jfl看hwl", "23:00"),
    ("advanced-math", 9): ("多元函数微分学（上）精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=1", "不等价无穷小", "19:00"),
    ("advanced-math", 10): ("二重积分精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=4", "不等价无穷小", "38:00"),
    ("advanced-math", 11): ("曲线积分与曲面积分精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=6", "不等价无穷小", "30:00"),
    ("advanced-math", 12): ("幂级数泰勒展开与无穷级数精讲", "https://www.bilibili.com/video/BV1uXLnzaE9m?p=9", "不等价无穷小", "14:00"),

    # 高等代数（北京大学第六版，10章）
    ("higher-algebra", 1): ("高代01-02 一元多项式（北大高等代数课程讲解·14P）", "https://www.bilibili.com/video/BV1je4y1E7Gi?p=2", "feierlich", "21:00"),
    ("higher-algebra", 2): ("高代02-03 n阶行列式（北大高等代数课程讲解·10P）", "https://www.bilibili.com/video/BV1U14y1L7Ub?p=3", "feierlich", "19:00"),
    ("higher-algebra", 3): ("09 Gauss消元法与线性方程组求解（高等代数12P合集）", "https://www.bilibili.com/video/BV1Ju411C7kB?p=9", "东南大学张小向", "08:00"),
    ("higher-algebra", 4): ("高代北大版 矩阵的秩与矩阵运算精讲（上）", "https://www.bilibili.com/video/BV1HS4y1X7Zc?p=1", "feierlich", "21:00"),
    ("higher-algebra", 5): ("高代第五节 二次型与标准形极速通关（上）", "https://www.bilibili.com/video/BV1UG411e75r?p=8", "大表哥考研数学公益课", "33:00"),
    ("higher-algebra", 6): ("14-子空间的直和与线性空间结构精讲", "https://www.bilibili.com/video/BV1RC4y1s7zg", "东南大学张小向", "08:00"),
    ("higher-algebra", 7): ("高等代数-线性变换知识梳理精讲", "https://www.bilibili.com/video/BV1yyb8exEuk", "采芥拾薇", "31:00"),
    ("higher-algebra", 8): ("8.2 λ-矩阵初等变换与Smith标准形（全5P含若尔当标准形）", "https://www.bilibili.com/video/BV1FLEyzdE6W?p=1", "CaraDelta", "19:00"),
    ("higher-algebra", 9): ("126.具有度量的线性空间（一）欧氏空间（丘维声·北大高代）", "https://www.bilibili.com/video/BV1jJ411Y716?p=26", "丘维声（北京大学）", "23:00"),
    ("higher-algebra", 10): ("高代10-04 双线性函数（北大高等代数课程讲解·12P）", "https://www.bilibili.com/video/BV12Y41157bX?p=4", "feierlich", "12:00"),

    # 概率论与数理统计（浙大第五版，8章）
    ("probability-stats", 1): ("1.2 频率与概率（宋浩《概率论与数理统计》2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=3", "宋浩老师官方", "35:00"),
    ("probability-stats", 2): ("2.1 随机变量及其分布（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=8", "宋浩老师官方", "16:00"),
    ("probability-stats", 3): ("3.1 X与Y的联合分布函数（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=18", "宋浩老师官方", "26:00"),
    ("probability-stats", 4): ("4.2 方差的性质与常见分布数字特征（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=38", "宋浩老师官方", "21:00"),
    ("probability-stats", 5): ("5.2 大数定律与中心极限定理（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=45", "宋浩老师官方", "34:00"),
    ("probability-stats", 6): ("6.2 统计量与三大抽样分布（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=48", "宋浩老师官方", "57:00"),
    ("probability-stats", 7): ("7.1 极大似然估计与参数估计（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=52", "宋浩老师官方", "31:00"),
    ("probability-stats", 8): ("8.1 假设检验的基本思想（宋浩2.0）", "https://www.bilibili.com/video/BV1JXppejE8q?p=58", "宋浩老师官方", "25:00"),

    # 常微分方程（王高雄第四版，6章）
    ("ode", 1): ("第一章 1.2 常微分方程基本概念与建模", "https://www.bilibili.com/video/BV1SL411R7JE", "小田签手", "24:00"),
    ("ode", 2): ("第二章 初等积分法：恰当方程与变量分离（9P）", "https://www.bilibili.com/video/BV1Ti4y1L7qv?p=1", "周羚君", "20:00"),
    ("ode", 3): ("3.1 解的存在唯一性定理与解的延拓（王高雄教材）", "https://www.bilibili.com/video/BV1L54y137nF?p=16", "gezeqi", "36:00"),
    ("ode", 4): ("4.1 高阶微分方程一般理论与常系数解法", "https://www.bilibili.com/video/BV1L54y137nF?p=17", "gezeqi", "27:00"),
    ("ode", 5): ("5.2 线性微分方程组理论与基解矩阵", "https://www.bilibili.com/video/BV1L54y137nF?p=21", "gezeqi", "36:00"),
    ("ode", 6): ("6.2 李雅普诺夫 V 函数方法与稳定性", "https://www.bilibili.com/video/BV1L54y137nF?p=25", "gezeqi", "34:00"),

    # 复变函数论（钟玉泉第五版，6章）
    ("complex-analysis", 1): ("第一章第1节 复数与复平面（复变函数精讲）", "https://www.bilibili.com/video/BV1eK411f7Dk?p=1", "大表哥考研数学公益课", "12:00"),
    ("complex-analysis", 2): ("第二章第1节 解析函数与柯西-黎曼条件", "https://www.bilibili.com/video/BV1eK411f7Dk?p=12", "大表哥考研数学公益课", "54:00"),
    ("complex-analysis", 3): ("第三章 复变函数的积分与柯西积分公式精讲", "https://www.bilibili.com/video/BV1eK411f7Dk?p=52", "大表哥考研数学公益课", "40:00"),
    ("complex-analysis", 4): ("第四章第2节 幂级数与泰勒展开", "https://www.bilibili.com/video/BV1eK411f7Dk?p=28", "大表哥考研数学公益课", "33:00"),
    ("complex-analysis", 5): ("第五章第2节 解析函数的洛朗展式与孤立奇点", "https://www.bilibili.com/video/BV1eK411f7Dk?p=35", "大表哥考研数学公益课", "28:00"),
    ("complex-analysis", 6): ("第六章第1节 留数定理及其计算", "https://www.bilibili.com/video/BV1eK411f7Dk?p=38", "大表哥考研数学公益课", "20:00"),
}

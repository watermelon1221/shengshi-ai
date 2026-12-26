'use strict';
((r,f)=>{const c=f();if(typeof module==='object'&&module.exports)module.exports=c;else r.NNAttentionContent=c;})(typeof window==='undefined'?globalThis:window,()=> ({
 "number": 16,
 "title": "注意力与Transformer怎样联系上下文？",
 "series": "神经网络与生成",
 "chapters": [
  {
   "short": "为什么看上下文",
   "title": "同一个词，为什么还要看周围？",
   "duration": "6分钟",
   "html": "<p class=\"ml-lead\">第15课用嵌入表把文字变成向量。同一个“图书”，无论出现在“学生 阅读 图书”还是“学生 整理 图书”，先查到的向量都可以相同；它所处的上下文却不同。</p><div id=\"nna16ContextVisual\"></div><p>本课把三个完整词当作词元，使用人为二维向量和小矩阵演示计算。这里不自动分词、不训练语言模型，也不声称这些数已经表示真实词义。</p><p><b>注意力把其他位置的信息按权重汇总，形成结合上下文的表示。</b>它输出的仍是一组数，不是直接给出一段人类语言的理解或一个分类答案。</p>"
  },
  {
   "short": "Q K V怎样来",
   "title": "Q、K、V分别在做什么？",
   "duration": "9分钟",
   "html": "<p class=\"ml-lead\">先给同一份输入做三种变换，各有分工。Q查询与K键负责匹配，V值负责最后的信息汇总。</p><table class=\"ml-table\"><thead><tr><th>名字</th><th>用途</th><th>本课维度</th></tr></thead><tbody><tr><th>Q · Query查询</th><td>当前位置拿什么去比较</td><td>每位置2个数</td></tr><tr><th>K · Key键</th><td>各位置拿什么参与匹配</td><td>每位置2个数</td></tr><tr><th>V · Value值</th><td>匹配后实际汇总什么信息</td><td>每位置2个数</td></tr></tbody></table><div class=\"ml-math\" data-tex=\"Q=XW_Q,\\qquad K=XW_K,\\qquad V=XW_V\"></div><p>X的每行是一个词的输入向量。这里X为3×2，三组权重各为2×2，因此Q、K、V各为3×2。<b>它们来自同一份输入，不是三份不同文字。</b></p><div class=\"ml-math\" data-tex=\"W_Q=\\begin{bmatrix}1&amp;0\\\\1&amp;1\\end{bmatrix},\\quad W_K=\\begin{bmatrix}1&amp;1\\\\0&amp;1\\end{bmatrix},\\quad W_V=\\begin{bmatrix}1&amp;0\\\\0.5&amp;1\\end{bmatrix}\"></div><div id=\"nna16ProjectionVisual\"></div><p>例如图书x=(0,1)：q=(0×1+1×1,0×0+1×1)=(1,1)；k=(0,1)；v=(0.5,1)。Q和K用于算匹配分数，V通过相同的匹配权重进入汇总，职责不同。</p><p>这三组矩阵共有3×2×2=12个权重，本例不加投影偏置。它们是人为指定的演算参数；真实模型中通常由任务损失通过反向传播学习。本课也没有把第15课那张四词示例表当成已训练模型继续用，而是明确给出本课的新表。</p>"
  },
  {
   "short": "算一次注意力",
   "title": "一次注意力，到底怎么算？",
   "duration": "15分钟",
   "html": "<p class=\"ml-lead\">选一个查询位置，用它的q与三个k分别匹配，再把分数变成权重，最后汇总三个v。默认查看“图书”位置。</p><div class=\"ml-math\" data-tex=\"s_{ij}=\\frac{q_i\\cdot k_j}{\\sqrt{d_k}},\\qquad \\alpha_{ij}=\\frac{e^{s_{ij}}}{\\sum_{\\ell}e^{s_{i\\ell}}},\\qquad z_i=\\sum_j\\alpha_{ij}v_j\"></div><p>i是当前查询位置，j是参与匹配的位置；dₖ是每个查询和键的分量数，本例为2，所以除以√2，不是除以词语数量3。每个i各自对三个位置做Softmax，权重非负且该行总和为1。</p><div id=\"nna16AttentionVisual\"></div><p><b>点“计算下一步”</b>，按顺序看到三组匹配分数、Softmax权重、两分量加权贡献及汇总结果。选择不同查询词，就计算注意力矩阵的另一行；不是只换标题。点连线或表格行可追踪一个来源位置。</p><p>默认“学生 阅读 图书”中，图书的q=(1,1)，三个k为(1,1)、(1,2)、(0,1)，点积依次2、3、1，缩放后约1.414214、2.121320、0.707107。每个值向量仍有2个数，汇总z图书也有2个数。</p><p>和上一课不同，这里计算的是<b>缩放点积，不是余弦相似度</b>：没有除以q和k的长度。注意力权重是这次汇总的占比，不是“某词正确的概率”，高权重也不等于已经证明模型理解正确。自注意力允许当前位置关注自己，除非明确被规则屏蔽。</p><section class=\"nna16-visual\" aria-labelledby=\"nna16ScalarTitle\"><h3 id=\"nna16ScalarTitle\">先算，再看模型回答</h3><p>把每个值向量简化成一个数。三个权重固定为 0.2、0.3、0.5，原题的三个值为 2、4、10。先用每个权重乘对应的值，再把三项相加。把第三个值改成 8，输出会怎样变化？</p><div id=\"nna16ScalarVisual\"></div></section><details class=\"nna16-derivation\"><summary>展开推导：为什么常除以√dₖ？</summary><p>用一个常见初始化近似说明：假设q、k各分量均值0、方差1，不同分量的乘积近似独立，且q与k对应分量近似独立。那么单项qᵣkᵣ的均值为0、方差为1，dₖ项相加的方差约为dₖ。</p><div class=\"ml-math\" data-tex=\"\\operatorname{Var}\\left(\\sum_{r=1}^{d_k}q_rk_r\\right)\\approx d_k,\\qquad\\operatorname{Var}\\left(\\frac{q\\cdot k}{\\sqrt{d_k}}\\right)\\approx\\frac{d_k}{d_k}=1\"></div><p>除以标准差量级√dₖ，有助于控制分数尺度，避免Softmax过度集中使一些梯度很小。这是建立在上述假设上的尺度解释，不是对所有真实Q、K的严格保证，也不是把点积变成余弦。实际值仍由矩阵和输入决定。</p></details><details class=\"nna16-derivation\"><summary>把所有位置一起算，矩阵尺寸怎样对应？</summary><div class=\"ml-math\" data-tex=\"\\underbrace{Q}_{3\\times2}\\underbrace{K^{\\mathsf T}}_{2\\times3}\\rightarrow\\underbrace{S}_{3\\times3},\\qquad \\underbrace{A}_{3\\times3}\\underbrace{V}_{3\\times2}\\rightarrow\\underbrace{Z}_{3\\times2}\"></div><p>Kᵀ是把K的行列互换。S每行对应一个查询，每列对应一个键；按行Softmax得到A。Z每行就是那个位置的新表示。这里只计算单头注意力的加权结果，还没有执行完整Transformer中的输出投影、残差和前馈层。</p></details>"
  },
  {
   "short": "接入Transformer",
   "title": "注意力怎样组成Transformer？",
   "duration": "9分钟",
   "html": "<p class=\"ml-lead\">将“阅读”改成“整理”，保持图书的原始向量不变，再计算一次，就能看到上下文怎样进入新的表示。</p><div id=\"nna16ComparisonVisual\"></div><h3>为什么还要位置信息？</h3><p>仅有本课这种双向自注意力、没有任何位置信息时，把前两个词交换，键和值一起换序，图书汇总的总和仍相同。它能汇总内容，却不能仅凭这一步区分前两个词谁先谁后。</p><details class=\"nna16-derivation\"><summary>展开对照：交换顺序，不加／加上人为位置信息</summary><div id=\"nna16PositionVisual\"></div><p>位置演示使用P₀=(0,0)、P₁=(0.2,0)、P₂=(0.4,0)，将每个词向量与所在位置的P相加。它只是便于观察的人为编码；真实Transformer可用学习得到的位置表示、正弦位置编码或其他相对位置信息机制。本演示不把位置坐标解释为真实语义。</p></details><h3>从一个注意力计算，走到完整模块</h3><div id=\"nna16BlockVisual\"></div><p>上图采用一种常见的<b>后归一化结构</b>说明顺序，实际模型还有前归一化等变体。残差把输入与分支输出相加；LayerNorm通常在每个位置的特征分量上归一化，再学习缩放和平移；前馈网络对各位置用同一组参数继续加工，常含非线性。这里的结构图解释作用，<b>不冒充已经算出了完整Transformer的数值</b>。</p><details class=\"nna16-derivation\"><summary>多头注意力：是不是把相同结果复制几份？</summary><div class=\"nna16-heads\"><span>同一份输入X</span><div><b>头1：自己的WQ、WK、WV → Z¹</b><b>头2：另一组WQ、WK、WV → Z²</b></div><span>拼接结果 → 输出投影Wₒ → 后续层</span></div><p>各头有各自的变换参数，可以形成不同的信息组合；不是把同一个结果重复复制，也不能保证每头一定对应一种人能命名的关系。主线只手算一个头，未执行上图多头模块。</p></details><h3>生成下一词时，为什么不能偷看后面？</h3><div id=\"nna16MaskVisual\"></div><p>因果遮挡允许第i个位置看自己和更早位置，禁止看后面位置。禁止位置在Softmax前按−∞处理，exp(−∞)=0，其权重才能严格为0。不能先算完整权重、再只把未来权重改0而不重新归一化。</p><p>当前图书位于第3个位置，没有未来词，所以切因果遮挡时这一行可能不变；选第1或第2位置更容易看出区别。这一机制限制可用信息，并不等于完整的下一词训练流程，下一课再接着解释。</p>"
  },
  {
   "short": "短代码与解释",
   "title": "用短代码核对，再自己解释",
   "duration": "6分钟",
   "html": "<p class=\"ml-lead\">主线三格共28行：准备X和三组矩阵→同时计算各查询的注意力→更换一个上下文词比较图书表示。完整数据与操作都在代码里，无额外函数或前课变量依赖。</p><div id=\"nna16PythonControls\"></div><div data-nna16-code-slot=\"data\"></div><div data-nna16-code-slot=\"attention\"></div><div data-nna16-code-slot=\"compare\"></div><p>@表示矩阵乘法，K.T转置键矩阵；Softmax沿每行计算。减去该行最大值不会改变Softmax结果，却能避免指数过大。causal=True时先将未来位置设成−∞，再计算权重；每行都允许自己，因此不会整行都被遮住。</p><p>代码默认不加位置信息、不训练任何权重。query是Python从0开始的位置索引，只决定打印哪一行；第三格始终比较图书这个位置。改配图不改代码，改代码也不改配图。资源本地随网站和便携版提供，客户端无需安装Python。</p><div id=\"nna16Reflection\"></div><section class=\"ml-finish\"><h3>带走讲义和你的回答</h3><p>三题独立作答，先保存，再下载TXT交给老师。TXT只有身份、题目和已保存回答；Notebook保存完整讲义推导、实际代码输出及配图条件快照。刷新后只能恢复勾选保留的三题文字。请及时下载。</p><div class=\"course-actions\"><button type=\"button\" class=\"course-button primary\" data-nna16-action=\"download\">下载本课Notebook .ipynb</button><button type=\"button\" class=\"course-button secondary\" data-nna16-action=\"notes-download\">下载学习记录 .txt</button></div></section>"
  }
 ],
 "scalarExample": {
  "weights": [
   0.2,
   0.3,
   0.5
  ],
  "values": [
   2,
   4,
   10
  ],
  "history": {
   "source": "docs/evidence/http.json · attention",
   "model": "Qwen2.5-1.5B · Q4_K_M · CPU",
   "answer": "V总 = 2 * 0.2 + 4 * 0.3 + 10 * 0.5 = 7。这表示该词对这三个词的权重总和为7。",
   "reported": 7
  }
 },
 "cells": [
  {
   "id": "data",
   "chapter": 4,
   "title": "① 准备三词向量和Q、K、V变换",
   "requires": [],
   "task": "先保持默认query=2（图书）、causal=False（双向）。",
   "explain": "X每行对应学生、阅读、图书；三权重矩阵人为给定，不加投影偏置和位置信息，也没有训练。",
   "code": "import numpy as np\nwords = [\"学生\", \"阅读\", \"图书\"]\nX = np.array([[1., 0.], [1., 1.], [0., 1.]])\nWQ = np.array([[1., 0.], [1., 1.]])\nWK = np.array([[1., 1.], [0., 1.]])\nWV = np.array([[1., 0.], [0.5, 1.]])\nquery, causal = 2, False\nQ, K, V = X @ WQ, X @ WK, X @ WV\nprint(\"Q / K / V：\", Q, K, V, sep=\"\\n\")"
  },
  {
   "id": "attention",
   "chapter": 4,
   "title": "② 匹配、Softmax，再加权汇总",
   "requires": [
    "data"
   ],
   "task": "核对图书这一行的分数、权重、汇总，再可将①改query=0、causal=True后重跑。",
   "explain": "np.triu(...,k=1)只选严格上三角未来位置；遮挡在Softmax前。除数√2来自键的维数。",
   "code": "scores = Q @ K.T / np.sqrt(K.shape[1])\nif causal:\n    scores = np.where(np.triu(np.ones(scores.shape), k=1), -np.inf, scores)\nshifted = scores - scores.max(axis=1, keepdims=True)\nweights = np.exp(shifted)\nweights /= weights.sum(axis=1, keepdims=True)\nZ = weights @ V\nprint(words[query], \"分数 / 权重 / 汇总：\", scores[query], weights[query], Z[query])\nprint(\"每行权重和：\", weights.sum(axis=1))"
  },
  {
   "id": "compare",
   "chapter": 4,
   "title": "③ 只换上下文词，比较图书的新表示",
   "requires": [
    "data",
    "attention"
   ],
   "task": "把阅读向量(1,1)换成整理(−1,1)，图书输入保持不变。",
   "explain": "第二套X2是独立副本，沿用同一组W；两套同用causal模式，不凭本例数值声称语义理解正确。",
   "code": "X2 = X.copy()\nX2[1] = [-1., 1.]\nQ2, K2, V2 = X2 @ WQ, X2 @ WK, X2 @ WV\ns2 = Q2 @ K2.T / np.sqrt(K2.shape[1])\nif causal:\n    s2 = np.where(np.triu(np.ones(s2.shape), k=1), -np.inf, s2)\ne2 = np.exp(s2 - s2.max(axis=1, keepdims=True))\nZ2 = (e2 / e2.sum(axis=1, keepdims=True)) @ V2\nprint(\"旧 / 新图书查表向量：\", X[2], X2[2])\nprint(\"旧 / 新图书汇总表示：\", Z[2], Z2[2])"
  }
 ],
 "reflection": {
  "question": "第1题 · Q、K、V：同一个输入向量为什么要变成Q、K、V？三者分别参与哪一步？以图书x=(0,1)为例，结合本课WQ、WK、WV写出q、k、v。匹配时用K、汇总时用V，二者有什么分工？",
  "application": "第2题 · 算一次汇总：假设三个值向量分别为(1,0)、(1.5,1)、(0.5,1)，权重为0.2、0.3、0.5，请按两个分量分别计算汇总向量。权重0.5能否说“答案有50%概率正确”？缩放点积与上一课余弦的分母有什么不同？",
  "reason": "第3题 · 上下文、位置和遮挡：阅读改为整理时，图书查表向量不变，为什么注意力后的表示仍可能改变？只有无位置信息的双向自注意力，交换前两词为何可能无法区分顺序？生成文字时应怎样遮住未来位置，为什么要在Softmax前处理？最后说明本课手算结果还缺哪些部分才构成完整Transformer模块。"
 },
 "reference": {
  "embeddings": {
   "学生": [
    1,
    0
   ],
   "阅读": [
    1,
    1
   ],
   "整理": [
    -1,
    1
   ],
   "图书": [
    0,
    1
   ]
  },
  "WQ": [
   [
    1,
    0
   ],
   [
    1,
    1
   ]
  ],
  "WK": [
   [
    1,
    1
   ],
   [
    0,
    1
   ]
  ],
  "WV": [
   [
    1,
    0
   ],
   [
    0.5,
    1
   ]
  ],
  "d_k": 2,
  "projection_parameters": 12,
  "main_lines": 28,
  "query": 2,
  "causal": false,
  "training": false,
  "positions_demo": [
   [
    0,
    0
   ],
   [
    0.2,
    0
   ],
   [
    0.4,
    0
   ]
  ],
  "block_variant": "post LayerNorm with two residual additions; conceptual only",
  "main_scope": "single head weighted V output; no position/output projection/residual/FFN"
 }
}));

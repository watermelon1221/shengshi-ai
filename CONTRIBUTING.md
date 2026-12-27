# 参与项目

1. 从[任务入口](docs/任务看板.md)找到感兴趣的 Issue，查看评论和依赖。留言认领，例如「我接这一项，先做……，需要和 #编号 对齐……」。如果暂时做不了，说明阻塞或让出任务。
2. 目标和验证方式写在 Issue 里。页面、题材、模型、框架、运行方式由贡献者决定。想改目标、拆任务或改公共接口时，在原单与相关同学商量。没有合适任务可以[直接提议](https://github.com/xnftrone/shengshi-ai/issues/new/choose)。
3. 先读 [README](README.md) 选择静态预览或完整环境。从上游最新的 `main` 开分支，完成后提交 PR。PR 说明实际做了什么、怎样复现，还有什么没验证。

## 用 Fork 提交

先 [Fork 仓库](https://github.com/xnftrone/shengshi-ai/fork)，把下方用户名、分支名和文件名换成自己的。已有克隆就跳过前两行；`upstream` 只添加一次。

```powershell
git clone https://github.com/你的用户名/shengshi-ai.git
cd shengshi-ai
git remote add upstream https://github.com/xnftrone/shengshi-ai.git
git fetch upstream
git switch -c fix/course-links upstream/main

# 修改并验证后，按实际文件提交
git add -- static/courses.js
git diff --cached
git commit -m "修复课程链接"
git push -u origin HEAD
```

在 GitHub 向 `xnftrone/shengshi-ai:main` 创建 PR。直接有写入权限的同学可从 `origin/main` 开分支，无需 Fork。只有确实解决某项时才用 `Closes #编号`，部分进展用 `Refs #编号`。

## 如何复核

- 页面和课程：写明进入路径、做了什么、看到什么；给出对照图或可复现的操作。涉及计算时提供核对依据。
- 模型选型：写明课程需求、候选、复现方式、实际输入输出、运行条件和取舍。实验代码、可复现的命令或说明均可；结论可以是不同任务选用不同方案。
- 代码：按改动选用下方检查，未验证的部分请明说。健康检查成功不等于所有功能都已实测。

```powershell
# 仅需系统 Python 和 Node.js，分别执行
python tests/check_source.py
python -B tests/onboarding.py
node tests/check_js.cjs
node tests/learning_path.cjs
node tests/attention_check.cjs
node tests/knn.cjs
node tests/voice_assistant.cjs

# 完整环境：使用临时目录，不写学生作品
.\runtime\python.exe -X utf8 -B tests\smoke.py

# 可选：开发服务空闲时重跑原版接口样例（包含并发测试）
.\runtime\python.exe -X utf8 -B scripts\benchmark.py --port 8001 --output .local\results.json
```

### 无模型回归测试

[GitHub Actions](.github/workflows/ci.yml) 在提交 PR、更新 PR 或推送到 main 时执行上述源码和课程逻辑检查，并在 Windows 和 Linux 上测试接口与打包流程。可从 Actions 手动运行。CI 使用 Python 3.11 和 Node.js 24，无需便携包、模型权重或外部推理服务。

在 Windows 上从仓库根目录运行以下命令。请为测试单独建环境，避免与便携版的 OpenCV 混装。

```powershell
py -3.11 -m venv .local\ci
.\.local\ci\Scripts\python.exe -m pip install --only-binary=":all:" -r tests/requirements.txt
.\.local\ci\Scripts\python.exe -X utf8 -B -m unittest discover -s tests -p "test_*.py" -v
```

浏览器回归使用已安装的 Chrome。脚本会在本机空闲端口启动静态预览，结束后自动关闭。它检查宽窄窗口下的 24 个实验入口、近邻投票、计时器、记录导出，以及模拟服务繁忙后原样重试等交互。

```powershell
npm install --prefix .local --ignore-scripts --no-audit --no-fund playwright@1.66.1
python -X utf8 -B tests/browser_preview.py
```

缺少资源时，Python 会跳过真实数字模型、RapidOCR、GGUF 和文生图测试。浏览器中的模型回复来自测试脚本。实际推理请按[课堂试用与复测](docs/课堂试用与复测.md)另行验证。

## 资源与隐私

- 不把凭据、整套便携包、模型权重、个人信息、学生作业、照片或录音提交到仓库、PR 或 Issue。可分享脱敏结果、合法样例的来源及取得方式。下载和外部调用费用需事先确认。
- `runtime/`、`checkpoints/`、`assets/`、`static/vendor/`、`static/courses/`、`static/samples/` 是原版导入目录，不跟踪。新代码和需共享的自制素材请放在受 Git 跟踪的目录，使用 `git status` 确认没有漏掉。

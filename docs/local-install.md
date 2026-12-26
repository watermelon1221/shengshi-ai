# 在 Mac 上试跑本地模型

准备 Apple Silicon Mac、原生 CPython 3.13 和一份源码补丁。这个入口可直接启动网站、用 RapidOCR 识别文字、在工作坊训练字符分类器。另备一份指定的 GGUF 就能验证本机聊天。全程无需 Windows 原包或 Git。

首次安装 Python 依赖需要联网，或用下文的离线依赖目录。安装完成后，上述实验可在本机断网运行。只看网页时用 `python3 scripts/preview.py`，不需要安装依赖。

## 1. 从空目录开始

先把路径改成收到的**源码补丁**。用 `shasum` 输出核对制作者给的 SHA-256，确认一致再解压。直接在源码仓库试跑时，从下一节开始即可。

```sh
patch="$HOME/Downloads/省实 AI 试运行.zip"
shasum -a 256 "$patch"
```

```sh
trial="$(mktemp -d "$HOME/shengshi-trial.XXXXXX")"
python3 -m zipfile -e "$patch" "$trial"
cd "$trial"
pwd
```

使用 Python 标准库解压，可以避免旧版 unzip 误读中文文件名。记下 `pwd` 输出的位置。根目录中应有 `launch.py`、`requirements-local.txt` 和 `trial-manifest.json`。补丁只带网站源码和安装说明，外部资源、个人数据、模型权重均需分开保管。

## 2. 安装本机运行环境

`llama-cpp-python` 在某些环境需要本地编译。先用 `xcode-select -p` 检查开发工具，未安装时运行 `xcode-select --install`，完成后继续。以下命令都从 `launch.py` 所在目录执行。

```sh
python3.13 -c 'import platform, sys; print(sys.version, platform.machine())'
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements-local.txt
.venv/bin/python -m pip check
```

检查机器架构应显示 `arm64`。本清单独立于面向原便携版的 `requirements.txt`。RapidOCR 使用 `opencv-python`，请在干净的虚拟环境安装，避免与其他 OpenCV 发行包混用。

**要带到断网教室时**，在系统、处理器、Python 版本相同的备课机上，单独准备 wheel 目录。安装时将这个目录与补丁分开交接。首次准备会下载并可能编译依赖。

```sh
.venv/bin/python -m pip wheel -r requirements-local.txt -w "$HOME/shengshi-wheels"
```

试用机解压补丁并创建虚拟环境后，用下面两行替代联网安装。按实际位置修改 wheel 目录。

```sh
.venv/bin/python -m pip install --no-index --find-links "$HOME/shengshi-wheels" -r requirements-local.txt
.venv/bin/python -m pip check
```

## 3. 选装本地聊天模型

准备有权使用的 **Qwen2.5-1.5B-Instruct、Q4_K_M 量化的 GGUF**。核对提供方的文件校验值后，把下方 `model` 改为本机文件的绝对路径。软链接保留外部原件，移动原件后要更新链接。缺少模型时可直接做下一节的 OCR 和训练。

```sh
model="$HOME/Models/qwen2.5-1.5b-instruct-q4_k_m.gguf"
mkdir -p checkpoints
test -f "$model" && ln -s "$model" checkpoints/qwen2.5-1.5b-instruct-q4_k_m.gguf
.venv/bin/python -B tests/local_trial.py --require-gguf
```

本入口沿用 `app/llm.py` 的文件名和 CPU 设置。不要把其他型号改名冒充此模型。启动后首次聊天才加载权重，若曾加载失败，更正路径后重启网站。

## 4. 验证并启动

```sh
.venv/bin/python -B tests/local_trial.py
ZHIJUE_DATA_DIR="$PWD/.local/data" .venv/bin/python -B launch.py --port 8001 --no-browser
```

- 检查脚本用临时目录验证主页与 API、识别程序绘制的 `SCHOOL 2026`、用 12 条文本真实训练 TF-IDF 分类器，再预测两句新文本。没有 GGUF 时只跳过聊天一项。有模型时必须实际加载并返回非空生成文本，备用回复判失败。加 `--require-gguf` 后缺文件也判失败。
- 打开 [本机首页](http://127.0.0.1:8001/) 和 [健康检查](http://127.0.0.1:8001/api/health)。试一下文字识别，或进入工作坊的「情感分析小工具」选择字符 TF-IDF。模型状态中的 `available` 只表示文件存在。聊天成功后检查 `language_model.loaded` 为 `true`，`error` 为空。未安装其他模型时 `ready_count` 可能小于任务总数。
- 端口被占用就换 `--port 8011`，同时修改浏览器地址。Ctrl+C 停止服务。重启时仍使用同一条 `ZHIJUE_DATA_DIR` 命令，项目保存在本目录的 `.local/data/`。换目录前先备份学生作品。

## 功能范围

这个清单未包含原版的视觉、语音、BGE 语义模型、样图、课内 Python 和公式排版资源，也未安装检测训练、表格训练或生图环境。相应入口可能提示缺资源。若补丁附带 `docs/image-lab.md` 和 `requirements-images.txt`，按该说明另行准备图像实验。完整 Windows 试装仍走原先的 `setup.cmd`、`dev.cmd` 与 `tests/smoke.py`。本地试跑无需创建 `.local/resources.ok`。

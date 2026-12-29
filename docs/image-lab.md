# 从一段描述到两次可对照的生成

## 试一次

启动配置好模型的网站，在「AI 体验」旁点「文字生成图片」，或打开 [本机的自由体验入口](http://127.0.0.1:8001/static/paint.html)。选一个示例会把英文填入描述框。可以直接改写，按下生成才进行推理。模型主要适用于英文提示词，网站不把学生输入交给在线翻译。

1. 用「红苹果」和种子 42 生成 A。生成前猜一猜，木桌、光线和苹果数量，哪些条件最容易被忽略？
2. 换成「蓝色茶壶」，种子仍为 42。生成 B，指出两张图中与文字相符的证据和没实现的要求。B 永远和最先生成的 A 比较，再试会替换 B。
3. 另做一次对照，把描述固定为「红苹果」，种子从 42 改成 43。种子控制初始噪声，换设备、算子或依赖仍可能影响结果。不能只看两张图就断言某个词总会带来固定的变化。
4. 分别下载 PNG 和实验记录。记录保留原始输入、参数、实际模型、耗时、图片 SHA-256 与学生观察。页面不自动保存图片，关闭或重开前请先下载。网站不会把请求或结果发给外部推理服务。

在「课程路线」中，[第 22 课「用文字创作一张图」](http://127.0.0.1:8001/static/studio.html#30)要求保持种子不变，只改描述再生成 B。[第 23 课「一次只改一个条件」](http://127.0.0.1:8001/static/studio.html#31)生成 A 后可在「第二次只改」中选择随机种子或描述，另一项会锁定。新请求失败时先前的结果仍保留，失败信息单独显示。没有模型时页面只显示缺少的资源，不展示预填样图。

## 本机准备

在已能启动网站的 Python 3.13 环境里另装图像依赖。以下命令用 macOS 的终端，安装与下载阶段需要网络。已备好完整同版本目录时跳过下载步骤。模型放在仓库外，每次运行只载入指定的一款。

```sh
.venv/bin/python -m pip install -r requirements-images.txt
models="$HOME/Models/classroom"
.venv/bin/hf download nota-ai/bk-sdm-tiny --revision 0364108e53b7f7f4d2585e817a0b7a83dc261cfa \
  --include "*.json" "*.txt" "*.fp16.safetensors" --local-dir "$models/bk-sdm-tiny"

# 可选的第二个候选，用于同题对照
.venv/bin/hf download nota-ai/bk-sdm-small --revision 572238db7ed3a10858900803f3fc8cca53e893e0 \
  --include "*.json" "*.txt" "*.fp16.safetensors" --local-dir "$models/bk-sdm-small"

ZHIJUE_IMAGE_MODEL="$models/bk-sdm-tiny" .venv/bin/python -B launch.py --port 8001
```

两个模型的 FP16 权重含安全检查组件，各约 1.67 GB 和 1.99 GB。另需 Python 环境、内存和运行缓存。推理优先使用可用的 CUDA，其次为 Apple MPS，否则用 CPU 和单精度。首次请求校验四个权重文件，加载过程限定本地 safetensors。CPU 可能很慢，页面等待上限为 5 分钟，超时后后端可能仍忙。切换模型需要修改目录并重新启动服务。

权重来源为 [BK-SDM-Tiny 模型卡](https://huggingface.co/nota-ai/bk-sdm-tiny) 和 [BK-SDM-Small 模型卡](https://huggingface.co/nota-ai/bk-sdm-small)。两者标注 CreativeML Open RAIL-M。项目只分发代码，权重由使用方在确认条款后单独取得。若另行分发模型，须核对许可第 4、5 节及附录的条件，包含提供许可文本、保留声明、标示修改和传递用途限制。[许可原文](https://huggingface.co/spaces/CompVis/stable-diffusion-license/blob/main/license.txt)

## 同题实测

在一台 Apple M6、16 GiB 统一内存的 Mac 上，用 CPython 3.13.18、PyTorch 2.9.1、Diffusers 0.36.0、Transformers 4.57.3 和 MPS 分别跑两个本机模型。每个模型单独启动一个进程，依次执行下表三次生成。推理使用 FP16、PNDMScheduler、512 × 512、18 步、引导系数 7.5，初始噪声由 CPU 随机数生成器产生。启用模型自带的图片检查。准备好依赖和权重后，推理无需网络或按次付费。

- 苹果用 `a photo of a single red apple on a wooden table, soft daylight, close up`。
- 茶壶用 `a photo of a single blue teapot on a wooden table, soft daylight, close up`。

计时从进入生成函数到拿到 PNG，包含每个进程首张图的权重校验与加载。系统缓存可能不同。以下是一次试跑的观察，不能据此推算全班排队时间或稳定的成功率。

| 描述与种子 | BK-SDM-Tiny | BK-SDM-Small |
| --- | --- | --- |
| 红苹果，42 | 27.050 秒。一个红苹果偏右，木纹铺满背景，果柄上方有浅色杂纹。 | 11.577 秒。一个红苹果偏右，果柄尖端的边界不清，木纹很明显。 |
| 蓝茶壶，42 | 6.578 秒。右下有蓝壶，盖子放在左边，左上多出一件深蓝器皿。 | 6.770 秒。右下蓝壶有盖、壶嘴和把手，左上另有一个俯视的杯状物。 |
| 红苹果，43 | 6.393 秒。仍为一颗，位置移到下方，背景变成灰褐色，果皮有浅黄色。 | 6.821 秒。仍为一颗，位置也靠下，背景与桌面有明显分界。 |

**课堂首选 Tiny。** 它的权重少约 318 MB，两次加载后的耗时接近 Small。两者都画出了主体和颜色，茶壶题都自行补了器皿。若重点是壶盖、壶嘴和把手的结构，可用 Small 的结果对照。仅凭首张耗时无法判断哪一款通常启动更快。

让学生逐条列出可见证据。左上方多出一只杯子，是否违背了“一个茶壶”？如果希望图上完全没有其他物品，下一次会怎样改写？固定种子 42 改描述，再固定苹果的描述把种子改到 43，分别观察主体和构图。后一次没有改主题，取景仍发生了变化。

复跑下方脚本会在输出目录生成三张 PNG 和 `records.json`。这次的 SHA-256 前 12 位按表中顺序为 Tiny 的 `eb4b9a57c73c`、`8bdbc23af5b1`、`670b547e53b7` 和 Small 的 `a7c2240cccc7`、`35b76e6bf063`、`1602779f6dbd`。指纹可以核对文件是否相同。不同设备上重跑，画面和指纹都可能变。

## 开发与复查

`GET /api/image-lab/status` 只检查本机配置与文件是否具备。一次真实请求如下。

```sh
curl -sS -H 'Content-Type: application/json' -d '{"prompt":"a red apple on a wooden table","seed":42}' \
  http://127.0.0.1:8001/api/image-lab/generate -o apple-response.json
```

成功响应含 PNG 的 `image` 数据 URL、`prompt`、`seed`、`model`、`device`、`scheduler`、`steps`、`guidance`、`width`、`height`、`seconds` 和 `sha256`。仅提交描述和整数种子。输入错误返回 400，过长请求 413，非 JSON 请求 415，提示词超出模型上限或图片未通过输出检查返回 422，推理占用 429，环境或推理故障 503。

以下复测脚本从源码仓库运行。它们不读取学生材料。对照脚本在新目录保存三张生成图和记录，已有同名目录时请改用 `--output` 指定另一个目录。

```sh
.venv/bin/python -B scripts/compare_prompt_images.py "$models/bk-sdm-tiny"
.venv/bin/python -B scripts/compare_prompt_images.py "$models/bk-sdm-small"
ZHIJUE_IMAGE_MODEL="$models/bk-sdm-tiny" .venv/bin/python -B tests/test_prompt_image.py
# 网站另行启动后，使用 Playwright 和 Chrome
NODE_PATH=.local/node_modules node tests/prompt_lab.cjs 8001 --live
```

未设置模型目录时，Python 测试只跳过实际出图用例。去掉 `--live` 可用受控响应检查页面交互。若同时安装了动手实验目录，追加 `--courses` 验证两节课。

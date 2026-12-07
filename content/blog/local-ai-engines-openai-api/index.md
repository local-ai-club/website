---
title: "本地大模型推理引擎与 API 指南：从 llama.cpp、MLX 到 OpenAI 兼容接口"
description: "继续以 Qwen3-30B-A3B 为例，理清 llama.cpp、Ollama、LM Studio、mlx-lm、vLLM 与 SGLang 的底层分工，并对照官方文档讲透 OpenAI 兼容接口的切换方式与常见差异。"
summary: "模型文件下回本地之后，面对 llama.cpp、Ollama、LM Studio、mlx-lm、vLLM 和 SGLang 怎么选？这篇文章把三类推理引擎的分工理顺，并讲清 OpenAI 兼容接口怎么接进自己的程序和 Agent。"
author: "guoxudong"
tags: ["Local AI", "LLM", "llama.cpp", "Ollama", "MLX", "vLLM", "OpenAI API"]
slug: "local-ai-engines-openai-api"
date: 2026-12-07T13:45:00+08:00
updatedAt: 2026-12-07T13:45:00+08:00
---

前两篇我们拿 `Qwen3-30B-A3B` 算清了显存和带宽，也看懂了 `Safetensors`、`GGUF` 和 `MLX` 该怎么挑文件。

可模型真正下回电脑之后，下一步面对的工具名字往往比模型名还多：`llama.cpp`、`Ollama`、`LM Studio`、`mlx-lm`、`vLLM`、`SGLang`…… 很多人分不清它们是竞争对手还是上下游关系，也不明白为什么换了本地模型，现有的聊天软件和编程助手只要改两行配置就能直接连上。

其实这一串工具拆开来看只有两件事：底层按硬件和使用人数分成三类推理引擎，对外则靠一套通用的 HTTP 接口（主要是 OpenAI 兼容格式）把模型和应用隔开。下面我们顺着几页官方文档，把引擎分工和接口接入一次讲清。

## 01 别被工具名吓到，底层其实就三类引擎

先看一张全景表，把最常见的六个工具放回各自的位置：

| 引擎派系 | 代表工具 | 读取格式 | 常用接口端口 | 适用场景 |
| :--- | :--- | :--- | :--- | :--- |
| 跨平台个人引擎 | [llama.cpp](/tools/llama-cpp) / [Ollama](/tools/ollama) / [LM Studio](/tools/lm-studio) | `GGUF`（后两者在 Mac 也支持 MLX） | `llama-server` 常用 `8080`、Ollama `11434`、LM Studio `1234` | Windows、Linux、Mac 单机运行，显存不够时支持显卡与内存混跑 |
| Apple Silicon 专用 | [MLX](/tools/mlx)（配合 `mlx-lm`） | `MLX` 分片 | `8080` | 苹果芯片 Mac 单机开发与本地测试，贴合统一内存 |
| Linux 服务器引擎 | [vLLM](/tools/vllm) / [SGLang](/tools/sglang) | `Safetensors`（原版 / `FP8` 等） | vLLM `8000`、SGLang `30000` | Linux 独立显卡服务器，面向多人同时请求和高并发 API |

先把最容易搞混的一层关系说明白：[Ollama](/tools/ollama) 和 [LM Studio](/tools/lm-studio) 并不是另起炉灶写的全新推理核心，它们在各个平台上运行 `GGUF` 模型时，底层干活的都是 [llama.cpp](/tools/llama-cpp) [1]。

它们的差别在于上手门槛和可控程度。`Ollama` 把模型下载、版本管理和后台运行封装成几条简单命令（比如 `ollama pull` 和 `ollama run`），省去了手动找文件和拼参数的麻烦；`LM Studio` 把这一套做进了图形界面，适合习惯点鼠标管理模型的桌面用户；而直接运行 `llama.cpp` 自带的 `llama-server`，则能把上下文长度、显卡分层数量和缓存压缩参数全部抓在自己手里。

打开 `llama.cpp` 仓库里的 `tools/server` 文档 [1]，能直接看到一个本地推理服务端现在已经具备哪些能力：

![llama.cpp HTTP Server 官方 README 核心能力圈选](gh-llamacpp-server-annotated.png)

按标号看这四块：① 说明它不仅兼容 OpenAI 的聊天、Responses 和向量接口，还补上了 Anthropic Messages 接口（`/v1/messages`），意味着面向 Claude 的客户端也能直接指向本地服务；② 说明它支持多用户并行解码和连续批处理（把多个请求动态拼在一起算，避免一条长请求把后面的人全堵住）；③ 是接 Agent 最关键的两项能力，按 JSON Schema 约束输出格式和工具调用（Function calling）；④ 说明服务拉起来还自带一个网页聊天端，浏览器打开就能随手测效果。

再看苹果芯片专用的 `mlx-lm` [2]。`MLX` 本身是苹果开源的底层计算框架，真要加载大语言模型并提供本地接口，用的是配套包 `mlx-lm` 里的 `mlx_lm.server`。打开它的官方文档 `SERVER.md` [2]：

![mlx-lm 官方 SERVER.md 启动命令与安全边界圈选](gh-mlxlm-server-annotated.png)

② 和 ③ 把用法写得很清楚：一行 `mlx_lm.server --model` 就能在 `localhost:8080` 启动服务，参数里直接填 Hugging Face 仓库名即可，本地没有缓存时会自动下载。值得留意的是 ① 圈出来的官方提示：`mlx_lm.server` 只做了基础安全检查，定位是个人本机开发和调试，不要直接开公网端口当线上服务使用。

至于第三类 [vLLM](/tools/vllm) [4] 和 [SGLang](/tools/sglang) [5]，它们面向的是 Linux 独立显卡服务器。一个人本机聊天时，`llama.cpp` 和 `mlx-lm` 已经很快；可一旦团队十几个人同时发请求，单机引擎就会开始排队。`vLLM` 用 `PagedAttention`（像操作系统管理内存页那样把 KV Cache 切块分配，减少显存浪费）配合连续批处理，把多人并发的整体吞吐拉上去；`SGLang` 的 `RadixAttention` 则会把不同请求里相同的系统提示词前缀存成树状缓存跨请求复用，在多轮 Agent 负载下能省掉大量重复计算。

## 02 启动本地服务，其实只要一条命令

拿前两篇一直在用的 `Qwen3-30B-A3B` 做例子，三种格式对应的本地 API 启动命令都很短：

```bash
# 1. llama.cpp（跨平台 GGUF，直接从 Hugging Face 拉取 Q4_K_M 并监听 8080 端口）
llama-server -hf Qwen/Qwen3-30B-A3B-GGUF:Q4_K_M --port 8080

# 2. mlx-lm（Apple Silicon Mac，加载 4-bit MLX 版本，监听 8080 端口）
mlx_lm.server --model Qwen/Qwen3-30B-A3B-MLX-4bit --port 8080

# 3. vLLM（Linux NVIDIA 显卡服务器，加载官方 FP8，监听 8000 端口）
vllm serve Qwen/Qwen3-30B-A3B-FP8 --port 8000
```

这里顺手提一句端口细节：`llama-server` 新版本在不指定 `--port` 时默认监听 `9931`，习惯按 `8080` 访问的话手动加上 `--port 8080` 更不容易记混。

如果你用的是 `Ollama`，先跑一次 `ollama pull qwen3:30b-a3b`，后台服务默认已经在 `11434` 端口等着接请求；如果用的是 `LM Studio`，在界面里加载模型并打开本地服务开关，默认端口是 `1234` [6]。

还有一个很常见的本机需求：显存只够同时装一个大模型，但你想在不同工具里随时切换不同模型。这时候不需要手动停掉再重启进程，可以在前面挂一层 [llama-swap](/tools/llama-swap) 这样的轻量代理，它会读取请求里的模型名，自动帮你拉起或切换对应的本地引擎。

## 03 OpenAI 兼容 API：为什么改三行就能切本地？

服务跑起来之后，上层的聊天工具、编程助手或者你自己写的 Python / Node 脚本，根本不需要关心底层到底是 `llama.cpp`、`mlx-lm` 还是 `vLLM`。原因在于整个生态把 OpenAI 的 HTTP 接口当成了事实标准，应用和引擎之间走的是下面这条解耦链路：

```mermaid
flowchart LR
    App["你的应用或 Agent\n(OpenAI SDK / 编程助手 / curl)"] --> Request["1. 发送标准 HTTP 请求\n路径：POST /v1/chat/completions\n关键配置：base_url + api_key + model\n返回模式：stream: true 逐段输出"]
    Request --> Engine["2. 本地推理引擎接管\n解析消息并套用对话模板\n运行引擎：llama-server / Ollama / mlx-lm / vLLM\n计算硬件：本地显卡或统一内存"]
    Engine --> Stream["流式返回文本或工具调用结果"]
```

点开 Ollama 的 OpenAI 兼容文档 [3]，对着官方 Python 示例看一眼，从云端切到本地真正要改的就四处：

![Ollama 官方 OpenAI 兼容文档代码示例圈选](docs-ollama-openai-annotated.png)

① 是核心路由 `/v1/chat/completions`。除了这条发对话的接口，几乎所有引擎还会配齐两个常用路径：用 `GET /v1/models` 查看当前加载了哪些模型，以及用 `POST /v1/embeddings` 生成文本向量给检索增强（RAG）使用。

② 是 `base_url`。把官方 SDK 默认的 `https://api.openai.com/v1` 换成本地引擎的地址即可，比如 Ollama 是 `http://localhost:11434/v1/`，`llama-server` 和 `mlx-lm` 是 `http://localhost:8080/v1`，`vLLM` 是 `http://localhost:8000/v1`。

③ 是新手第一次接本地最容易卡住的小细节：`api_key`。本地引擎默认不收费也不校验密钥，但 OpenAI 官方 SDK 在发请求前会检查这个字段不能为空。所以必须随便填一个非空占位字符串（比如 `'ollama'` 或 `'local'`），否则请求还没发出去客户端就会自己报错。

④ 是 `model`。不同引擎对模型名的写法并不统一：Ollama 用自带的短标签名（如 `qwen3:30b-a3b`），`vLLM` 和 `mlx-lm` 直接用 Hugging Face 仓库名，`llama-server` 则用加载的文件名或别名。拿不准的时候不用猜，直接用两条 `curl` 验证最快：

```bash
# 先查询当前本地服务暴露的模型 ID
curl http://localhost:8080/v1/models

# 再用查到的 ID 发一条标准聊天请求
curl http://localhost:8080/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{"model":"Qwen/Qwen3-30B-A3B-GGUF:Q4_K_M","messages":[{"role":"user","content":"用一句话解释什么是 KV Cache"}]}'
```

不过，千万别把“OpenAI 兼容”当成百分之百完全一致。真正把本地服务接进应用和 Agent 时，有三个常见差异必须提前有心理准备：

第一，不同引擎实现的往往是 OpenAI 接口的子集。比如 `Ollama` 文档明确标出，它的 `/v1/chat/completions` 不支持 `n`（单次请求返回多份候选）和 `logprobs` 等参数 [3]；如果你的程序依赖结构化 JSON Schema 约束或更完整的接口参数，直接上 `llama-server`、`vLLM` 或 `SGLang` 会更省事。

第二，带思考过程的模型返回字段并不统一。像 `Qwen3` 这种会先思考再回答的模型，有的引擎会把思考内容拆进单独的 `reasoning_content` 字段，有的则会把 `<think>...</think>` 标签直接拼在正文 `content` 里。接进自己的代码前，先拿上面那条 `curl` 看一眼原始 JSON 结构，能省掉很多排查时间。

第三，日常应用几乎都会打开 `stream: true`（通过 SSE 流式协议把生成的字逐段推给前端），避免用户干等整段回答生成完。此外，现在 `llama.cpp`、`vLLM`、`Ollama` 和 `LM Studio` 都已陆续补上 Anthropic Messages 接口（`/v1/messages`）[1][3][4]，如果你手头的编程 Agent 只认 Claude 协议，同样可以直接切到本地服务。

## 04 结论：按机器和用途选引擎

把引擎和接口放回一张选型表里，按手头的设备直接对号入座即可：

| 你的使用场景 | 推荐引擎 | 常用本地接口地址 | 选择原因 |
| :--- | :--- | :--- | :--- |
| 第一次上手，想最快跑起来 | `Ollama` 或 `LM Studio` | `http://localhost:11434/v1` / `1234/v1` | 免去手动找模型文件和拼接启动参数 |
| 个人电脑精细调参、接 Agent | `llama.cpp`（`llama-server`） | `http://localhost:8080/v1` | 参数完全透明，OpenAI 与 Anthropic 接口支持完整 |
| Apple Silicon Mac 单机使用 | `mlx-lm`（或 LM Studio 切 MLX 后端） | `http://localhost:8080/v1` | 原生利用统一内存，启动快且内存占用更紧凑 |
| Linux 独立显卡、多人并发 API | `vLLM` 或 `SGLang` | `http://localhost:8000/v1` / `30000/v1` | 支持分页缓存管理、前缀复用和高并发连续批处理 |

总结下来，选本地推理引擎不用在几十个项目里反复摇摆：个人跨平台从 `Ollama` 或 `LM Studio` 起步，需要自己控制参数时切到 `llama-server`；纯 Mac 环境优先试试 `mlx-lm`；Linux 独立显卡要给团队提供并发服务，就选 `vLLM` 或 `SGLang`。不管底层换成哪一个，上层程序都只需要查一次 `/v1/models`，改好 `base_url`、`api_key` 和 `model` 就能连上。

模型跑起来并且能通过 API 对话之后，离真正稳定地驱动 Agent 干活还差最后一块拼图：上下文长度怎么设、KV Cache 量化和 Flash Attention 什么时候开，以及为什么本地模型调用工具时经常解析出错。下一篇，我们就来拆解接 Agent 必懂的运行时参数。

---

参考链接

[1] llama.cpp HTTP Server 文档: https://github.com/ggml-org/llama.cpp/tree/master/tools/server
[2] mlx-lm HTTP Model Server 文档: https://github.com/ml-explore/mlx-lm/blob/main/mlx_lm/SERVER.md
[3] Ollama OpenAI Compatibility 文档: https://docs.ollama.com/api/openai-compatibility
[4] vLLM OpenAI-Compatible Server 文档: https://docs.vllm.ai/en/stable/serving/openai_compatible_server/
[5] SGLang OpenAI Compatible API 文档: https://docs.sglang.io/docs/basic_usage/openai_api
[6] LM Studio OpenAI Compatibility 文档: https://lmstudio.ai/docs/developer/openai-compat

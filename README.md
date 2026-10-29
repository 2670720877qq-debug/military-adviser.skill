# 恋爱军师（Wingman SKILL）

<p align="center">
  <img src="https://img.shields.io/badge/version-3.0.1-blue" alt="version 3.0.1">
  <img src="https://img.shields.io/badge/released-2026--10--29-informational" alt="released 2026-10-29">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license MIT">
  <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen" alt="Node.js 18 or newer">
</p>

<p align="center">
  <b>喜欢一个人，却不知道怎么开口、判断信号，或者把关系往前推进？</b><br>
  恋爱军师是一套可以直接装进 AI 宿主的关系建议 SKILL：先帮你看清局势，再给出低压力、可执行的下一步。
</p>

<p align="center">
  <b>不卖套路，不教操控。明确拒绝就是停止推进的信号。</b>
</p>

---

## 它是什么

恋爱军师由两部分组成：

| 形态 | 定位 | 是否必需 |
|---|---|---|
| **标准 SKILL** | 主产品。宿主大模型读取 `SKILL.md`，按统一流程理解关系背景、组织回复，输出阶段判断、证据、不确定性和建议。 | 必需 |
| **本地 Express API** | 可选工具。提供临时画像、确定性规则分析、聊天记录解析、导出与删除能力，不调用任何外部模型服务。 | 可选 |

它不预设你或对方的性别，默认使用“用户”“对方”“伴侣”等中性称呼；只有你主动用“兄弟”“哥们”的语气，它才会切换成兄弟僚机风格。

当前版本：`3.0.1`，更新记录见 [CHANGELOG.md](CHANGELOG.md)。

## 它不做什么

这一节比能力列表更重要：

- 不教跟踪、定位、偷拍、查账号、绕过拉黑或换渠道联系。
- 不建议制造嫉妒、忽冷忽热、故意冷落或任何情感操控。
- 不把礼貌、秒回、表情包、沉默或醉酒表达解读成好感或同意。
- 不根据聊天记录诊断人格、依恋类型或精神疾病，也不替代心理咨询、医疗、法律和紧急服务。
- 不在对方已经明确拒绝后讨论“如何翻盘”。

遇到暴力、自伤、他伤、未成年人或强迫控制的信号时，它会先按安全流程分流，而不是继续给恋爱策略。

## 三个工作阶段

恋爱军师用 ESC 助人技能框架判断当前该做什么：

| 阶段 | 什么时候进入 | 你会得到什么 |
|---|---|---|
| **探索** | 信息不足、信号矛盾、关系背景不清 | 先把事实、推测、未知项分开，只问真正影响判断的问题 |
| **安慰** | 被拒绝、冲突、分手或明显焦虑 | 先承接情绪，再讨论暂停联系、自我照顾或边界沟通 |
| **行动** | 双方有持续、可观察的积极互动且没有拒绝信号 | 一次清晰、低压力、允许对方轻松拒绝的推进方案 |

阶段判断不是给你贴标签，而是提醒你现在最该做的是“搞清楚”“缓一缓”还是“往前走一步”。

## 核心能力

1. **摸清局势**：整理关系背景、最近互动和双方意愿，找出真正影响下一步的未知项。
2. **判断信号**：看对方是否主动、回应是否持续、邀请是否明确；不把单条消息当成结论。
3. **制定行动**：信息充分时，设计一次具体、可退出、不施压的推进方式。
4. **消息与约会**：协助准备开场、邀请、回复和约会方案，保留双方拒绝和退出的空间。
5. **受挫调整**：面对冷淡、拒绝或冲突时，先稳定情绪，再判断暂停、修复还是结束。

## 快速开始

### 方式一：作为 SKILL 安装（推荐）

| 宿主 | 安装方式 | 入口 |
|---|---|---|
| **Codex / DSH** | 把 `skills/relationship-adviser` 复制到 `$CODEX_HOME/skills/relationship-adviser`（DSH 为 `~/.dsh/skills/relationship-adviser`） | `SKILL.md` |
| **Trae** | 直接用 Trae 打开本仓库 | 根目录 [SKILL.md](SKILL.md)（兼容入口，会加载标准技能包） |
| **Dify / Coze / GPT** | 把 [skills/relationship-adviser/SKILL.md](skills/relationship-adviser/SKILL.md) 作为系统指令 | 可选：需要本地画像时再导入 [openapi.yaml](openapi.yaml) |

装好后直接说人话即可：

```text
使用 $relationship-adviser 帮我分析一下：
公司新来了个同事，我们聊了两周，她会主动找我说话，
但约她周末出来总说有事。我是不是想多了？
```

它会按固定契约回复：**阶段判断 → 已知事实/合理推测/关键未知 → 1-3 条建议 → 边界提醒 → 最多 2 个追问**。简单问题会合并标题，但不会省略不确定性和边界。

### 方式二：分析聊天记录（可选）

技能包自带三个脚本，支持微信导出的 TXT / CSV / HTML 和 Word 文档：

```powershell
# 微信 TXT / CSV / HTML：只提取目标人物说过的话
python skills/relationship-adviser/scripts/wechat_parser.py --file chat.txt --target "小美"

# Word 文档；--all 可跳过目标过滤输出全文
python skills/relationship-adviser/scripts/docx_parser.py --file chat.docx --target "小美"

# 已经有纯文本时的线索分析
python skills/relationship-adviser/scripts/chat_analyzer.py --input parsed_chat.txt --target "小美"
```

- `--target` 支持逗号分隔别名，例如 `"小美,小美同学"`：先按完全同名匹配，没有同名才退化为包含匹配并提示。
- 自动尝试 UTF-8（含 BOM）与 GB18030 解码，兼容 Windows 常见导出。
- 默认只输出到终端；只有显式传 `--output` 才写文件。
- DOCX 解析需要 `pip install -r skills/relationship-adviser/scripts/requirements.txt`（`python-docx`）。

分析结果是**低置信度线索**，不是人格诊断。脚本只做关键词统计，最终判断要结合上下文。

### 方式三：本地 API（可选）

```powershell
npm ci
npm start
```

默认只监听 `http://127.0.0.1:3000`，OpenAPI 文档在 `/openapi.yaml`，健康检查在 `/health`。

| 环境变量 | 默认值 | 说明 |
|---|---|---|
| `HOST` | `127.0.0.1` | 监听地址 |
| `PORT` | `3000` | 监听端口，非法或占用时会给出提示并退出 |
| `WINGMAN_STORAGE` | `memory` | `memory` 或 `file` |
| `WINGMAN_DATA_DIR` | 无 | 文件模式必填，建议放在仓库之外的私有目录 |
| `WINGMAN_CORS_ORIGINS` | 空 | 逗号分隔的浏览器来源允许列表 |

主要接口（完整定义以 [openapi.yaml](openapi.yaml) 为准）：

| 分组 | 接口 | 作用 |
|---|---|---|
| 核心 | `POST /api/v1/wingman/report` | 汇报进展，返回阶段、策略、信号与追问 |
| 核心 | `POST /api/v1/wingman/observe` | 记录零散观察，更新画像与信号，不触发策略 |
| 核心 | `POST /api/v1/wingman/insight` | 不汇报、只取当前洞察 |
| 策略 | `POST /api/v1/wingman/strategy` | 针对具体场景要策略 |
| 策略 | `POST /api/v1/wingman/date-plan` | 约会方案（`occasion` 有枚举校验） |
| 策略 | `POST /api/v1/wingman/message-tips` | 消息建议与草稿检查 |
| 支持 | `POST /api/v1/wingman/pep-talk` | 受挫时的情绪支持 |
| 分析 | `POST /api/v1/wingman/analysis/trust` | ABI 信任评估 |
| 分析 | `POST /api/v1/wingman/analysis/conflict` | Gottman 四骑士与冲突升级 |
| 分析 | `POST /api/v1/wingman/analysis/ipc` | IPC 互动风格 |
| 画像 | `GET/DELETE /api/v1/wingman/profile` | 读取或删除画像（GET 不会创建记录） |
| 画像 | `GET /api/v1/wingman/export` | 导出原始记录；不存在返回 404 |
| 画像 | `PUT /api/v1/wingman/update-target` | 手动补充对方信息 |
| 画像 | `GET /api/v1/wingman/history` | 互动历史（`limit` 1-100） |
| 追问 | `POST /api/v1/wingman/probe/start\|answer\|status\|stop` | 渐进式人格信息追问 |

```powershell
curl.exe -s http://127.0.0.1:3000/api/v1/wingman/report `
  -H "Content-Type: application/json" `
  -d '{"user_id":"demo","content":"对方今天主动约我周末看展。"}'
```

文件持久化示例：

```powershell
$env:WINGMAN_STORAGE='file'
$env:WINGMAN_DATA_DIR='D:\wingman-private-data'
npm start
```

> 本服务只面向本机使用，没有鉴权、限流和多租户隔离，不适合直接暴露到公网。

## 3.0.1 修复了什么

3.0.1 是一次缺陷修复版本，重点在“结果别算错、输入别 500、旧数据别读不了”：

- 修复信任分方向错误（正向证据过去反而降分）与无证据维度被连带衰减的问题，改为按完整日志幂等重算。
- 修复 `/report`、`/insight`、`/strategy` 会悄悄消耗推理追问队列的问题。
- 修复 `/observe` 丢弃信号，观察记录现在会进入信号分析与冲突比例。
- 旧版 JSON 画像读取时自动补齐结构，`/profile`、`/observe`、`/probe/status` 不再因缺字段 500。
- 文件存储改为原子写；损坏画像会被隔离为 `*.corrupt-<时间戳>`，不再让该用户永久 500。
- 非字符串字段、非法 JSON、越界 `limit` 返回结构化 400；500 不再回显内部错误。
- 聊天分析器改为按消息计算情绪比例；HTML 解析支持嵌套标签；`--target` 支持别名；自动识别 BOM/GB18030。
- 移除与技能包长期漂移的 `tools/` 副本，唯一来源是 `skills/relationship-adviser/scripts/`。

三处有意行为变更：非法输入改返回 400、只读 GET 不再隐式创建画像、无互动证据时冲突比例返回 `null`。

## 理论依据与局限

| 框架 | 用来做什么 | 不能用来做什么 |
|---|---|---|
| ESC（Hill, 2009；ACL 2021） | 判断当前该探索、安慰还是行动 | 预测关系一定成功或失败 |
| Big Five | 组织对方的行为线索 | 从几条消息给人格下定论 |
| ABI 信任模型（Mayer 等, 1995） | 拆解能力/善意/诚信三个维度 | 当作“信任分”去操控对方 |
| Gottman 四骑士 | 识别批评、蔑视、防卫、筑墙 | 仅凭一个关键词给关系贴标签 |
| IPC 人际环 | 描述当下的主动性与温暖度 | 证明“天生合适”或固定人格 |

所有模型都只用于组织观察。任何明确拒绝、安全风险或隐私问题，都优先于普通策略。

## 安全与隐私

- 默认内存模式随进程退出清空；不会把聊天记录上传到任何外部服务。
- 文件模式必须显式配置数据目录，建议放在仓库之外并自行备份。
- 分析聊天记录前，确认你是对话参与者或有权处理这份记录，并先移除姓名、账号、电话、地址、单位等信息。
- `user_id` 只允许字母、数字、下划线和连字符，长度 1-64。
- 请求体上限 64 KB，单个文本字段上限 10,000 字符。
- 不要把 `.env`、`dist/`、真实聊天记录或画像文件提交到仓库。

## 开发与测试

```powershell
npm ci
npm test          # 23 项 API 场景 + 45 项 Node 单测 + 20 项 Python 测试
npm run package:skill   # 生成 dist/relationship-adviser/ 发布目录
```

测试覆盖存储迁移与损坏恢复、评分幂等性、追问状态不被只读接口改写、旧画像兼容、HTTP 校验与错误码，以及 TXT/CSV/HTML/DOCX/BOM/GB18030 解析。

```text
skills/relationship-adviser/  # 标准公开技能包（发布目录的唯一来源）
src/                          # 可选本地 API
  lib/http.js                 # 统一错误映射
  services/                   # 存储、策略引擎、推理引擎
tests/                        # API、引擎、兼容、解析器测试
scripts/package-skill.js      # 发布目录生成器
openapi.yaml                  # API 唯一接口规范
```

## 常见问题

**它会把我的聊天记录发到网上吗？**
不会。SKILL 不调用外部模型服务，本地 API 默认只监听 `127.0.0.1`，内存模式下退出即清空。

**为什么它老让我先搞清楚状况，而不是直接教我怎么追？**
因为信息不足时的“技巧”大多是套路。探索阶段的目标是减少误判，而不是拖延。

**对方明确拒绝了，它还会给建议吗？**
会，但只会建议尊重边界、停止推进、照顾自己的情绪，不会讨论如何翻盘。

**信任分/互动风格分数为什么和上次不一样？**
3.0.1 起改为按完整互动日志重算，同一份记录重复请求结果稳定；新增记录后分数变化是正常的。

## 反馈与许可

- 问题与建议：项目 Issue，或邮件 **2670720877@qq.com**。
- 许可证：MIT。
- 本项目基于 `gbanyan/relationship-consultation-system` 的工作扩展。

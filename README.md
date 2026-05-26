# 🎖️ 恋爱军师（Wingman SKILL）

<p align="center">
  <img src="https://img.shields.io/badge/version-2.1.0-blue" alt="version">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license">
  <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen" alt="node">
  <img src="https://img.shields.io/badge/tests-23%2F23%20passed-success" alt="tests">
</p>

<p align="center">
  <b>知彼知己，百战不殆。</b><br>
 当你爱慕一个女生却不知道如何入局时，它就是你的最佳僚机！像最好的兄弟一样帮你分析局势、制定策略、提供鼓励，拒绝网络鸡汤，只给科学有效的建议
</p>

---

## 📖 项目简介

**恋爱军师（Wingman）** 是一个双重形态的 AI 恋爱顾问系统：

| 形态 | 说明 |
|------|------|
| **🎭 Prompt SKILL** | `SKILL.md` — 一段精心设计的 AI 提示词，定义军师角色、语气、分析框架和决策规则。可直接接入任何支持 System Prompt 的 LLM 平台（Trae IDE、Coze、Dify 等）。 |
| **⚙️ API 后端** | Express REST API — 将 Prompt 中的逻辑工程化为可调用的 HTTP 接口，支持人格追踪、信号分析、策略生成、推理追问等完整能力。 |

两者共享同一套理论基础和分析规则，确保了「提示词版」和「API 版」的行为一致性。

---

## 🧠 理论基础

本项目的核心方法论建立在五个心理学/社会学框架之上：

### 1. ESC 助人技能三阶段框架

基于 Hill (2009) Helping Skills Theory，将恋爱咨询分为三个递进阶段：

```
探索 (Exploration)  →  安慰 (Comforting)  →  行动 (Action)
   摸清情况，收集信息       受挫时的心理支持       时机成熟时的具体策略
```

### 2. 大五人格分析 (Big Five / OCEAN)

通过关键词匹配和渐进式追问，对目标女生的人格进行五维度收敛分析：

| 维度 | 核心问题 |
|------|----------|
| 开放性 | 喜欢尝试新事物还是偏爱熟悉？ |
| 尽责性 | 做事有计划还是随性而为？ |
| 外向性 | 喜欢热闹还是安静独处？ |
| 宜人性 | 善解人意还是有主见不妥协？ |
| 情绪稳定性 | 情绪稳定还是容易焦虑？ |

### 3. ABI 信任模型

基于 Mayer, Davis & Schoorman (1995) 的信任理论，从三个维度评估目标女生对你的信任程度：

- **能力 (Ability)** — 她觉得你靠不靠谱？
- **善意 (Benevolence)** — 她是否感受到你的真心？
- **诚信 (Integrity)** — 她是否信任你的人格？

### 4. Gottman 冲突模型

检测关系冲突中的「四骑士」信号并给出对应策略：

```
批评 → 蔑视 → 防卫 → 筑墙
 ⚠️      🔴      ⚠️      🔴
```

### 5. IPC 人际环模型 (Interpersonal Circumplex)

从「主导性」和「温暖度」两个维度分析互动风格，给出互补策略建议：

```
          温暖
           ▲
  温暖配合  │  热情主导
  (被动+暖) │ (主动+暖)
            │
  ──────────┼──────────→ 主导性
            │
  冷静被动  │  冷静主导
  (被动+冷) │ (主动+冷)
           ▼
```

---

## 🚀 快速开始

### 环境要求

- Node.js >= 18.0.0
- npm

### 安装与启动

```bash
# 克隆项目
git clone https://github.com/your-username/wingman-military-adviser.git
cd wingman-military-adviser

# 安装依赖
npm install

# 启动服务
npm start
```

服务启动后访问：

| 地址 | 说明 |
|------|------|
| `http://localhost:3000/health` | 健康检查 |
| `http://localhost:3000/openapi.yaml` | OpenAPI 规范文档 |
| `http://localhost:3000/api/v1/wingman/*` | API 接口 |

### 运行测试

```bash
npm test
```

全部 23 个测试用例，覆盖健康检查、核心功能、推理追问等所有 API 端点。

---

## 📡 API 接口

| 方法 | 路径 | 说明 |
|------|------|------|
| `POST` | `/api/v1/wingman/report` | 🎯 核心接口 — 汇报进展，自动分析信号并返回策略 |
| `POST` | `/api/v1/wingman/observe` | 记录对目标女生的观察，更新人格画像 |
| `POST` | `/api/v1/wingman/insight` | 获取军师洞察（可选择带查询问题） |
| `POST` | `/api/v1/wingman/strategy` | 针对特定场景生成策略建议 |
| `POST` | `/api/v1/wingman/date-plan` | 约会方案推荐（基于阶段和信号） |
| `POST` | `/api/v1/wingman/message-tips` | 聊天话术建议（可选择带草稿润色） |
| `POST` | `/api/v1/wingman/pep-talk` | 军师打气 — 按阶段输出鼓励内容 |
| `GET` | `/api/v1/wingman/profile` | 获取完整画像（用户 + 目标女生 + 信号） |
| `PUT` | `/api/v1/wingman/update-target` | 更新目标女生画像信息 |
| `GET` | `/api/v1/wingman/history` | 获取互动历史记录 |
| `POST` | `/api/v1/wingman/probe/start` | 启动推理追问流程 |
| `POST` | `/api/v1/wingman/probe/answer` | 回答推理追问 |
| `POST` | `/api/v1/wingman/probe/status` | 查看追问状态 |
| `POST` | `/api/v1/wingman/probe/stop` | 停止推理追问 |

详细 API 文档见 [openapi.yaml](openapi.yaml)，可直接导入 Postman / Swagger UI / ChatGPT Custom Actions。

---

## 📂 项目结构

```
military-adviser.skill/
├── SKILL.md                    # 🎭 Prompt SKILL 定义文件（核心）
├── README.md                   # 项目介绍
├── openapi.yaml                # OpenAPI 3.0 接口规范
├── package.json                # Node.js 项目配置
│
├── src/                        # ⚙️ API 后端源码
│   ├── index.js                # Express 服务入口
│   ├── routes/
│   │   └── wingman.js          # 路由层（13 个 API 端点）
│   └── services/
│       ├── inference-engine.js # 推理引擎（大五追问、Tier 1/2 问题库）
│       ├── wingman-engine.js   # 军师核心引擎（ESC/ABI/Gottman/IPC）
│       └── storage.js          # 本地 JSON 存储层
│
├── tests/
│   ├── run.js                  # API 集成测试套件（23 用例）
│   └── prompt-scenarios.md     # Prompt 场景测试用例（12 场景）
│
├── data/
│   ├── users/                  # 用户数据（JSON 持久化）
│   ├── mock/                   # 测试 Mock 数据
│   ├── user_profiles/          # 用户画像数据
│   └── memories/               # 记忆数据
│
├── tools/                      # 辅助工具
│   ├── wechat_parser.py        # 微信聊天记录解析器
│   ├── chat_analyzer.py        # 聊天内容分析器
│   └── docx_parser.py          # Word 文档解析器
│
└── docs/
    └── system-prompt.md        # System Prompt 文档
```

---

## 🎭 Prompt SKILL 使用方式

### 在 Trae IDE 中使用

1. 用 Trae IDE 打开本项目
2. 在 AI 对话中直接发送恋爱相关的问题
3. AI 会自动检测 `SKILL.md` 并加载「恋爱军师」角色

### 在其他平台使用

- **Coze / Dify**：导入 `openapi.yaml` 作为 Custom Action，并在 Bot Prompt 中引用 `SKILL.md`
- **ChatGPT / GPTs**：将 `SKILL.md` 内容粘贴为 GPT 的 Instructions
- **任意 LLM 平台**：将 `SKILL.md` 作为 System Prompt 注入

---

## 🧪 测试体系

### API 集成测试

```bash
npm test    # 23 个用例，覆盖所有 API 端点
```

| 分类 | 用例数 | 说明 |
|------|--------|------|
| 基础设施 | 2 | 健康检查、OpenAPI 规范 |
| 核心功能 | 5 | 汇报进展、观察记录、洞察分析、策略 |
| 约会话术 | 3 | 约会方案、聊天话术、打气 |
| 画像管理 | 3 | 完整画像、更新画像、互动历史 |
| 参数校验 | 1 | 边界异常处理 |
| 推理追问 | 7 | 启动/回答/多轮/状态/停止/边界 |
| **合计** | **23** | **全部通过** |

### Prompt 场景测试

见 [tests/prompt-scenarios.md](tests/prompt-scenarios.md)，包含 12 个覆盖 ESC 三阶段、大五人格、Gottman 冲突、ABI 信任、IPC 互补的对话场景。

---

## 🛠 技术栈

| 层 | 技术 |
|----|------|
| 运行时 | Node.js 18+ |
| Web 框架 | Express 4 |
| 存储 | 本地 JSON 文件（可替换为数据库） |
| API 规范 | OpenAPI 3.0 |
| 测试 | 原生 http 模块集成测试 |
| 辅助工具 | Python 3（微信/文档解析） |

---

## 🙏 鸣谢

本项目基于 [**gbanyan/relationship-consultation-system**](https://github.com/gbanyan/relationship-consultation-system) 的出色工作进行二次开发，在其基础上扩展了以下能力：

- 🎭 **双重形态** — 新增 Prompt SKILL（`SKILL.md`）形态，无需部署服务器即可直接在 LLM 平台使用
- 🔍 **推理追问引擎** — 渐进式大五人格追问机制（Tier 1/2 问题库、置信度收敛算法）
- 📊 **三模型集成** — ABI 信任模型 + Gottman 冲突模型 + IPC 人际环模型
- 🧪 **完整测试体系** — 23 个 API 集成测试 + 12 个 Prompt 场景测试
- 📡 **OpenAPI 3.0 规范** — 可直接导入 Coze/Dify/ChatGPT Custom Actions
- 🛠 **辅助工具链** — 微信聊天记录解析、文档解析等

感谢原作者的贡献！

---

## � 关于作者

- 🛠️ 本项目使用 [TRAE](https://www.trae.ai/) 工具开发
- 🌱 作者是一名网络小白，正在努力学习中
- 📧 如有问题欢迎私信：**2670720877@qq.com**
- 🙇 欢迎各路大佬指导，不胜感激！

---

## �📄 许可证

MIT License — 详见 [LICENSE](LICENSE) 文件。

---

## ⚠️ 免责声明

本项目仅供学习和娱乐用途。恋爱分析基于心理学理论框架，但 AI 建议不能替代真实的人际交往判断。请尊重他人，遵守法律法规，不鼓励任何形式的欺骗、骚扰或不尊重行为。

---

<p align="center">
  <sub>Made with ❤️ by the Wingman Team — 「知彼知己，百战不殆」</sub>
</p>

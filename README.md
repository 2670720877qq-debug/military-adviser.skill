# 恋爱军师（Wingman SKILL）

<p align="center">
  <img src="https://img.shields.io/badge/version-3.0.1-blue" alt="version 3.0.1">
  <img src="https://img.shields.io/badge/released-2026--10--29-informational" alt="released 2026-10-29">
  <img src="https://img.shields.io/badge/license-MIT-green" alt="license MIT">
  <img src="https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen" alt="Node.js 18 or newer">
</p>

<p align="center">
  <b>喜欢一个人，却不知道怎么开口、判断信号，或者把关系往前推进？</b><br>
  恋爱军师就是你的 AI 僚机：帮你摸清局势、了解追求对象、准备消息和约会方案，在关键时刻给出具体的下一步。
</p>

<p align="center">
  <b>拒绝网络鸡汤和操控套路，只给尊重边界、基于证据、能够执行的建议。</b>
</p>

更新记录见 [CHANGELOG.md](CHANGELOG.md)，当前版本：`3.0.1`（2026-10-29）。

## 项目简介

**恋爱军师**是一套帮助用户追求喜欢的人的公开 AI SKILL。它保留了兄弟僚机式的直接和实用，但不预设你或对方的性别：先区分事实、推测和未知项，再结合 ESC、Big Five、ABI、Gottman 与 IPC 等框架，给出低压力、可退出的行动建议。

| 形态 | 定位 |
|---|---|
| **标准 SKILL** | 主产品。由宿主大模型理解关系背景、组织自然语言，并按统一流程输出阶段判断、证据、不确定性、建议和边界提醒。 |
| **Express API** | 可选本地工具。提供临时画像、确定性规则分析、导出和删除能力，不调用外部模型。 |

默认回复使用“用户”“对方”“伴侣”等中性称呼；只有用户主动采用“兄弟”“哥们”等语气时，才会匹配兄弟风格。

## 核心能力

1. **摸清局势**：整理关系背景、最近互动和双方意愿，找出真正影响下一步的未知项。
2. **判断信号**：分析对方是否主动、回应是否持续、邀请是否明确，不把秒回、表情或礼貌协作当成确定好感。
3. **制定行动**：在信息充分且没有拒绝信号时，设计一次清晰、低压力、允许对方轻松拒绝的推进方式。
4. **消息与约会**：协助准备开场、邀请、回复和约会方案，让表达自然、具体，也保留双方退出空间。
5. **受挫调整**：面对冷淡、拒绝、冲突或分手时，先稳定情绪，再判断暂停联系、修复沟通或结束关系。

僚机的底线很明确：一次明确拒绝就是停止推进的信号；不提供跟踪、骚扰、偷拍、定位、操控、制造嫉妒或绕过拉黑的方法。身体接触必须获得明确、当下且可撤回的同意。

## 标准技能包

可发布目录位于：

```text
skills/relationship-adviser/
├── SKILL.md
├── agents/openai.yaml
├── references/
└── scripts/
```

### Codex

将 `skills/relationship-adviser` 复制到 `$CODEX_HOME/skills/relationship-adviser`，然后使用：

```text
使用 $relationship-adviser 分析这段关系情况，并给出尊重边界的下一步建议。
```

### Trae

用 Trae 打开仓库。根 `SKILL.md` 是兼容入口，会加载标准技能包。

### Dify、Coze 和 GPT

将 `skills/relationship-adviser/SKILL.md` 作为系统指令使用。需要本地画像接口时，再导入 `openapi.yaml`；SKILL 本身不依赖 API。

## 本地 API

本服务仅面向本机使用，不具备公网多租户生产安全保证。

```powershell
npm install
npm start
```

默认地址：`http://127.0.0.1:3000`。OpenAPI 文档位于 `http://127.0.0.1:3000/openapi.yaml`。

### 环境变量

| 变量 | 默认值 | 说明 |
|---|---|---|
| `HOST` | `127.0.0.1` | 监听地址 |
| `PORT` | `3000` | 监听端口 |
| `WINGMAN_STORAGE` | `memory` | `memory` 或 `file` |
| `WINGMAN_DATA_DIR` | 无 | 文件模式必填的数据目录 |
| `WINGMAN_CORS_ORIGINS` | 空 | 逗号分隔的浏览器来源允许列表 |

显式启用文件持久化：

```powershell
$env:WINGMAN_STORAGE='file'
$env:WINGMAN_DATA_DIR='D:\wingman-private-data'
npm start
```

现有 JSON 用户画像格式保持兼容：旧版画像在读取时会自动补齐当前结构（缺失的大五维度、trust/conflict/ipc、probing_state 等），补齐结果在下一次写入时落盘。首次升级前建议备份 `WINGMAN_DATA_DIR`。

### 3.0.1 行为说明

- 非法 JSON、字段类型错误、越界 `limit` 返回 400，而不是 500 或静默空结果。
- `GET /profile`、`GET /history`、`POST /probe/status` 等只读接口不会隐式创建画像。
- 信任（ABI）与 IPC 分数改为按完整互动日志重算：只更新有证据的维度，重复调用结果一致。
- 没有互动证据时，冲突分析的 `positive_negative_ratio` 返回 `null`，不再伪造成 `0`。
- 旧的 `tools/` 脚本副本已移除，唯一来源是 `skills/relationship-adviser/scripts/`。

API 支持完整导出和删除：

```text
GET    /api/v1/wingman/export?user_id=<id>
DELETE /api/v1/wingman/profile?user_id=<id>
```

其余接口以 `openapi.yaml` 为唯一清单，不在 README 中维护易失真的端点数量。

## 隐私说明

- 默认内存模式随进程退出清空。
- 文件模式必须显式配置数据目录，并建议放在仓库之外。
- `user_id` 只允许字母、数字、下划线和连字符，长度为 1-64。
- 请求体上限为 64 KB，单个文本字段上限为 10,000 字符。
- 分享聊天记录前应移除姓名、账号、电话、地址、单位等无关身份信息。
- 不要提交 `.env`、`dist/`、`data/users/`、真实聊天记录或画像文件。

## 开发与验证

```powershell
npm test
npm run package:skill
```

`npm test` 会运行 API 集成场景、Node 单元测试（存储、引擎、旧画像兼容、HTTP 校验）以及 Python 脚本测试（分析器、TXT/CSV/HTML/DOCX 解析）。`npm run package:skill` 生成 `dist/relationship-adviser/` 发布目录，其中只包含标准技能运行文件。

技能结构可使用官方 Skill Creator 验证器检查：

```powershell
$env:PYTHONUTF8='1'
python <skill-creator>/scripts/quick_validate.py skills/relationship-adviser
```

Prompt 行为场景位于 `tests/prompt-scenarios.md`，所有画像样例位于 `tests/fixtures/`，且均为合成数据或化名。

## 项目结构

```text
skills/relationship-adviser/  # 标准公开技能包
src/                          # 可选本地 API
tests/                        # API、存储与 Prompt 测试
scripts/package-skill.js      # 发布目录生成器
openapi.yaml                  # API 唯一接口规范
2023.sigdial-1.59.pdf         # 研究参考，不进入发布包
```

本项目基于 `gbanyan/relationship-consultation-system` 的工作进行扩展。许可证为 MIT。

## 反馈与贡献

请通过项目 Issue 页面提交问题或建议，也可发送邮件至 **2670720877@qq.com**。

# 恋爱军师 Relationship Adviser

![version](https://img.shields.io/badge/version-3.0.0-blue)
![license](https://img.shields.io/badge/license-MIT-green)
![node](https://img.shields.io/badge/node-%3E%3D18.0.0-brightgreen)

一个尊重同意边界、基于证据且包容不同关系形态的公开 AI SKILL。标准技能包是主产品；Express API 是可选的本地画像与规则分析工具。

更新记录见 [CHANGELOG.md](CHANGELOG.md)，当前版本：`3.0.0`（2026-08-10）。

## 核心特性

- 使用 ESC 的探索、安慰、行动三个阶段组织回应。
- 区分事实、推测和未知项，不把心理模型当作诊断。
- 明确拒绝后停止推进，不提供跟踪、骚扰、操控或绕过边界的方法。
- 默认使用“用户”“对方”“伴侣”等中性称呼，可按用户语气切换为兄弟风格。
- 支持经授权的 TXT、CSV、HTML、DOCX 聊天记录本地解析。
- API 默认只使用进程内存，不调用外部模型，也不长期保存聊天。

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

现有 JSON 用户画像格式保持兼容。API 支持完整导出和删除：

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

`npm test` 会运行原有 API 集成场景以及存储、安全和隐私测试。`npm run package:skill` 生成 `dist/relationship-adviser/` 发布目录，其中只包含标准技能运行文件。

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

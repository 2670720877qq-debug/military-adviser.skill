# 更新日志

## v3.0.0 - 2026-08-10

恋爱军师升级为以标准公开 SKILL 为主、Express API 为可选本地工具的版本。

### 产品定位

- GitHub 介绍重新聚焦“帮助用户追求喜欢的人”，按摸清局势、判断信号、制定行动、消息与约会、受挫调整组织核心能力。
- 恢复直接、实用的兄弟僚机产品气质，同时不限定用户或追求对象的性别。
- 兄弟僚机是项目介绍风格；实际 SKILL 仍默认使用中性称呼，只有用户主动采用兄弟语气时才匹配该风格。

### 新增与改进

- 新增可独立发布的 `skills/relationship-adviser/` 标准技能包，支持 Codex、Trae、Dify、Coze 和 GPT 等宿主。
- 将 ESC 流程、安全规则和固定输出契约放入主 SKILL；Big Five、ABI、Gottman、IPC 与聊天解析细节拆分到 references 和 scripts。
- 新增 TXT、CSV、HTML、DOCX 聊天记录解析工具，默认只输出到终端，明确指定 `--output` 才写文件。
- API 默认使用临时内存存储；只有显式设置 `WINGMAN_STORAGE=file` 和 `WINGMAN_DATA_DIR` 才保存到文件。
- 新增完整导出和彻底删除接口：`GET /api/v1/wingman/export`、`DELETE /api/v1/wingman/profile`。
- 新增 `HOST`、`PORT`、`WINGMAN_CORS_ORIGINS` 等本地运行配置，并默认只监听 `127.0.0.1`。

### 安全与隐私

- 默认使用“用户、对方、伴侣”等中性称呼；只有用户主动使用兄弟语气时才匹配风格。
- 明确拒绝后停止推进，不提供跟踪、骚扰、偷拍、定位、绕过拉黑、操控或制造嫉妒的方法。
- 身体接触要求明确、当下且可撤回的同意；心理模型只作为低置信度线索，不作人格诊断。
- 增加未成年人、暴力、自伤危机和严重情绪困扰的安全分流。
- 限制 JSON 请求体为 64 KB，文本字段为 10,000 字符，`user_id` 仅允许 1-64 位安全字符。
- 测试画像已移动到 `tests/fixtures/`，均为合成数据或化名；保留反馈邮箱 `2670720877@qq.com`。

### 兼容性与验证

- 版本统一为 `3.0.0`，保留 `uuid@14`。
- 继续读取原有 JSON 用户画像结构。
- 通过 23 个原有 API 测试、13 个新增 Node 测试和 3 个 Python 脚本测试。
- 通过官方 SKILL 结构校验、OpenAPI 语义检查、Node 语法检查、发布包白名单检查和隐私扫描。

### 升级提示

- 标准技能包位于 `skills/relationship-adviser/`，发布目录可通过 `npm run package:skill` 生成。
- API 是本地辅助工具，不具备公网多租户生产保证。
- 默认不保存聊天和画像；需要持久化时，请将 `WINGMAN_DATA_DIR` 配置到仓库之外的私有目录。

# 更新日志

## v3.0.1 - 2026-10-29

缺陷修复版本，不改变 API 路径；三处有意的行为变更已在下文单独列出。

### 分析正确性

- 修复 ABI 信任分方向错误：正向证据过去会让分数下降，未提供证据的维度也会被一起衰减。现改为按完整互动日志幂等重算，只更新有证据的维度。
- 修复 IPC 风格分漂移：缺少支配性/温暖度信号时不再把对应维度拉回 0.5，重复调用结果保持一致；`/analysis/ipc` 与文档注明该分数来自用户叙述。
- 修复只读接口会消耗推理追问队列的问题：`/report`、`/insight`、`/strategy` 过去会 `shift()` 追问维度并改写状态，现改为无副作用的预演。
- `/observe` 过去把检测到的信号写死成空数组，导致观察记录永远不进信号分析与冲突比例；现按实际检测结果落库。
- Gottman/信号关键词去掉“嗯”“哦”“忙”等单字填充词，并要求长短语或两个线索同时命中，降低正常对话误报。
- 无互动证据时 `positive_negative_ratio` 返回 `null`，不再返回 0 并触发“积极互动严重不足”。

### 兼容与健壮性

- 旧版 JSON 画像在读取时自动补齐当前结构（大五维度、trust/conflict/ipc、probing_state 等），`/profile`、`/observe`、`/probe/status` 不再因缺字段返回 500。
- 文件存储改为临时文件 + rename 原子写；损坏的画像文件会被重命名为 `*.corrupt-<时间戳>` 并回退为默认画像，而不是让该用户永久 500。
- `interaction_log`、`strategy_sessions`、性格证据数组增加上限，避免文件无限膨胀。
- `GET /profile`、`GET /history`、`POST /probe/status` 不再隐式创建画像；`GET /export` 保持不变。

### 输入校验与错误码

- 新增字段类型校验：`content`、`draft_message`、`scenario`、`answer` 等传入非字符串时返回 400 `INVALID_FIELD_TYPE`，不再 500。
- 非法 JSON 返回 400 `INVALID_JSON`；不支持的字符集返回 415。
- `/history` 的 `limit` 非整数或小于 1 返回 400 `INVALID_LIMIT`，超过 100 截断为 100。
- `/report` 校验 `category` 枚举，`observation`、`conflict`、`milestone`、`update` 与文档一致地落库。
- `/date-plan` 校验 `occasion` 枚举；`/update-target` 接受未知偏好键并自动建数组。
- 500 响应不再回显内部错误信息；错误处理收敛到 `src/lib/http.js`。
- `PORT` 非法或端口被占用时给出可操作提示，而不是抛栈退出。

### Python 脚本

- 新增 `scripts/_textio.py`：统一 UTF-8/BOM/GB18030 读取与终端编码兜底。
- `chat_analyzer.py` 的情感比例改为按消息粒度计算（过去整段文本被当成一条消息，比例恒为 0/1）。
- 表情统计不再把 `[周一]` 这类任意方括号文本当作 emoji，只识别微信占位符。
- 微信 HTML 解析改为按标签栈跟踪状态，嵌套标签不再提前闭合；`<script>`/`<style>` 内容不再被采集。
- 发言人改为完全同名优先、包含匹配兜底，`--target "小明,小明同学"` 支持别名。
- `docx_parser.py` 按正文顺序遍历段落与表格；`--all` 尊重 `--format json` 且不再强制 `--target`。
- 文件不存在、编码失败、缺少依赖时给出中文提示并以退出码 1 结束，不再打印 traceback。

### 新增 / 移除

- 新增 `tests/engine.test.js`、`tests/legacy.test.js`、`tests/http.test.js`、`tests/parsers.test.py`，并扩展存储与分析器测试。
- 移除与技能包脚本长期漂移的 `tools/` 重复副本，唯一来源为 `skills/relationship-adviser/scripts/`。
- `openapi.yaml` 升级到 3.0.1：补齐错误响应、画像/历史/追问响应 schema，修正 `trust.overall` 类型与 `category` 枚举。

### 行为变更

1. 非法 JSON、字段类型、越界 `limit` 现在返回 400，不再 500 或静默空结果。
2. 只读 GET 接口不再创建画像记录。
3. 无互动证据时 `positive_negative_ratio` 为 `null`。

### 升级提示

- 升级前备份 `WINGMAN_DATA_DIR`；旧画像会在首次写入时迁移为新结构。
- 若使用 DSH/Codex 等宿主安装过技能副本，需要重新复制 `skills/relationship-adviser` 才能得到脚本修复。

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

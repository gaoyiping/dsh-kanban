# 项目看板（dsh-kanban）

按工作区保存在本地 SQLite 的看板：每个会话多出「项目看板」标签页，agent 通过 `kanban` 工具读写，新会话自动带上进度摘要。条目可标记为「全局共享」：共享后在所有工作区可见（同一条数据，不是副本），在任意工作区编辑/删除都处处生效，子任务跟随父任务继承共享。

需要 DeepSeek Harness 0.3.x 或 0.4.x（`engines.dsh: ^0.3.0-rc.2 || ^0.4.0-rc.1`）。工作区标题：0.3 读 `Workspace.path`，0.4 起读工作区默认环境的主目录（`Workspace.path` 已移除），都取不到时用目录名兜底。

## 看板标签页

- 界面仅中文，不随 GUI 语言切换。
- 五个状态列：`decide` 待拍板（橙）、`todo` 待立项（灰）、`doing` 进行中（蓝）、`review` 待验收（紫）、`done` 已完成（绿）。
- 筛选条：左侧「筛选」下拉（多选状态，默认全选显示「筛选 全部」，勾多个显示「筛选 多项」，单个显示「筛选 单项」；每行带色点、状态名和数量）；右侧搜索框（匹配标题、内容）；「显示已挂起」开关（暂缓/搁置默认从主视图滤掉）；再右边「新建条目」「批量操作」。
- 处置标记：暂缓（`pause`）/ 搁置（`shelve`）/ 不做（`reject`），一条最多一个；暂缓、搁置默认隐藏；「不做」即收口（状态归 `done`）。
- 卡片：状态徽标（色点 + 名称）、`#编号`、标题（单行省略）、处置标记（有才显示）、子任务进度按钮（有子任务时显示，点击展开/收起子树）、右侧更新时间、内容摘录。卡片不支持拖拽，改状态走编辑弹窗下拉或批量「变更为」。
- 任务树：顶层只显示根任务；父任务展开后子任务以完整卡片显示（同一套状态/标记/内容/决策），可继续嵌套；父任务进度按直接子任务完成度汇总。
- 批量：点「批量操作」后卡片前出现勾选框，点卡片即勾选；筛选条右侧变成 `变更为 ▾ · 删除所选 · 退出批量`，「删除所选」有确认。
- 编辑：点卡片直接打开弹层（标题 / 状态 / 处置标记 / 内容 / 父任务显示 / 子任务列表与快速添加），输入框失焦自动保存，下拉即时保存；点遮罩或 Esc 关闭。
- 状态可自定义：插件管理 → 本插件详情页里改五个状态的名称、顺序（拖拽）和颜色（色点与徽标同色），保存后立即生效。

## 数据

- 一个 SQLite 文件：默认 `DSH_HOME/kanban/kanban.db`，可在 `cordis.patch.yml` 用 `config.dbPath` 改。
- 表：`domains`（工作区）、`items`（条目；`parent_id` 自引用成任务树，`flag` 处置标记，`shared` 全局共享标记）、`decisions`（决策历史）、`settings`（状态名称/顺序/颜色）。旧 `subtasks` 表已废弃，子任务即 `parent_id` 指向父条目的 item。
- 全局共享：`items.shared = 1` 的条目在任意工作区可见。可见性按「本域条目 + 所有共享条目 + 共享条目的全部后代」计算，共享向下继承，子任务不单独控制可见性；编辑/删除共享条目按全局 id 操作，处处生效（同一条数据）。若共享条目的父条目在当前工作区不可见，它会被提升为顶层显示。
- 不记录变更历史：旧库可能留有 `item_events` 表，已不再读写，保留不动（新建库不再创建该表）。
- 状态键固定为 `decide` / `todo` / `doing` / `review` / `done`，默认显示名 待拍板 / 待立项 / 进行中 / 待验收 / 已完成。
- 条目按会话所属工作区路径分域，但 `shared` 条目跨域可见；停用插件后数据保留。
- 旧库自动迁移（`PRAGMA user_version` = 3，幂等）：迁移前用 `VACUUM INTO` 在同目录留一份 `kanban.db.pre-v3.bak`（已存在则跳过）；缺 `shared` 列时重建 `items` 表并补 `shared`（旧行填 0）；旧 `backlog` 条目全部迁为 `todo`；删除 `priority` 列；旧 `subtasks` 迁成子 item（`done=1` → `done`，否则 `todo`，挂在原 `item_id` 下）；`settings.statuses` 中 `decide`/`doing`/`done` 的自定义名称、颜色和相对顺序保留，`todo`/`review` 用默认值。

## Agent 工具 `kanban`

| action | 作用 | 必填参数 |
|---|---|---|
| `list` | 列出根任务（可按 `filter` 过滤状态；默认不显示暂缓/搁置，`include_suspended: true` 显示） | — |
| `get` | 看单条详情、嵌套子任务树、决策历史 | `id` |
| `add` | 新增条目（`status` 默认 `decide`；`parent_id` 建子任务；`flag` 可选；`shared: true` 全局共享） | `title` |
| `update` | 改标题 / 整段替换备注 / 开关 `shared` 全局共享 | `id` |
| `move` | 改状态（5 状态）；父任务移到 `done` 时未完成子任务自动完成 | `id`、`status` |
| `flag` | 设/清处置标记（`pause`/`shelve`/`reject`，空串清除）；`reject` 同时收口为 `done` | `id`、`flag` |
| `note` | 追加一行进度 | `id`、`text` |
| `decide` | 追加一条决策（问题/回答/决策），构成决策历史，供派助手/验收/回顾 | `id`、`decision`（`question`/`answer` 可选） |
| `decision_delete` | 删除一条决策 | `decision_id` |
| `delete` | 删除条目（连同子树） | `id` |
| `move_many` | 批量改状态（最多 2000 条） | `ids`、`status` |
| `delete_many` | 批量删除（最多 2000 条） | `ids` |
| `subtask_add` / `subtask_toggle` / `subtask_rename` / `subtask_delete` | 兼容别名：在父条目下建子 item（默认 `todo`）/ 子 item 在 `done` 与 `todo` 间切换 / 改子 item 标题 / 删除子 item | 见工具描述 |

`add` / `update` 可传 `shared: true|false` 控制全局共享（默认 false）；共享继承给子任务。`list` 与 `get` 中共享条目前会标 `[共享]`。

## 限制

- 只服务本机 DSH，不跨机器同步。
- 域键是工作区路径（Windows 下忽略大小写），目录改名后会变成另一个域。
- 卡片不支持拖拽，列内不支持拖动排序；改状态走编辑弹窗下拉或批量「变更为」。

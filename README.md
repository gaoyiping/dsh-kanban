# 项目看板（dsh-kanban）

按工作区保存在本地 SQLite 的看板：每个会话多出「项目看板」标签页，agent 通过 `kanban` 工具读写，新会话自动带上进度摘要。

## 看板标签页

- 筛选条：左侧「筛选」下拉（多选状态，默认全选显示「筛选 全部」，勾多个显示「筛选 多项」，单个显示「筛选 单项」；每行带色点、状态名和数量）；右侧搜索框（匹配标题、内容）；再右边「新建条目」「批量操作」。
- 卡片：状态徽标（色点 + 名称）、`#编号`、标题（单行省略）、优先级（有才显示）、右侧更新时间、内容摘录。卡片可拖到顶部筛选按钮上改状态。
- 批量：点「批量操作」后卡片前出现勾选框，点卡片即勾选；筛选条右侧变成 `变更为 ▾ · 删除所选 · 退出批量`，「删除所选」有确认。
- 编辑：点卡片直接打开弹层（标题 / 状态 / 优先级 / 内容），输入框失焦自动保存，下拉即时保存；点遮罩或 Esc 关闭。
- 状态可自定义：插件管理 → 本插件详情页里改四个状态的名称、顺序（拖拽）和颜色（色点与徽标同色），保存后立即生效。

## 数据

- 一个 SQLite 文件：默认 `DSH_HOME/kanban/kanban.db`，可在 `cordis.patch.yml` 用 `config.dbPath` 改。
- 表：`domains`（工作区）、`items`（条目）、`subtasks`（子任务）、`decisions`（决策历史）、`item_events`（变更历史）、`settings`（状态名称/顺序/颜色）。
- 状态键固定为 `decide` / `doing` / `backlog` / `done`，默认显示名 待处理 / 进行中 / 待验收 / 已完成。
- 按会话所属工作区路径分域，互不交叉；停用插件后数据保留。

## Agent 工具 `kanban`

| action | 作用 | 必填参数 |
|---|---|---|
| `list` | 列出条目（可按 `filter` 过滤状态） | — |
| `get` | 看单条详情与最近变更 | `id` |
| `add` | 新增条目（`status` 默认 `decide`；`priority` 可选 `high`/`medium`/`low`） | `title` |
| `update` | 改标题 / 整段替换备注 / 改优先级（空串清空） | `id` |
| `move` | 改状态 | `id`、`status` |
| `note` | 追加一行进度 | `id`、`text` |
| `decide` | 追加一条决策（问题/回答/决策），构成决策历史，供派助手/验收/回顾 | `id`、`decision`（`question`/`answer` 可选） |
| `decision_delete` | 删除一条决策 | `decision_id` |
| `delete` | 删除条目 | `id` |
| `move_many` | 批量改状态（最多 2000 条） | `ids`、`status` |
| `delete_many` | 批量删除（最多 2000 条） | `ids` |
| `subtask_add` / `subtask_toggle` / `subtask_rename` / `subtask_delete` | 子任务维护（`subtask`、`title`、`done` 按需） | 见工具描述 |

## 限制

- 只服务本机 DSH，不跨机器同步。
- 域键是工作区路径（Windows 下忽略大小写），目录改名后会变成另一个域。
- 列内暂不支持拖动排序。

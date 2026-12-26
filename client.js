window.__ModuleLoader__.load({
  id: '@local/dsh-kanban',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const CHANNEL = '/kanban'
    const STATUSES = ['decide', 'todo', 'doing', 'review', 'done']
    const FLAGS = ['pause', 'shelve', 'reject']
    const SUSPENDED_FLAGS = ['pause', 'shelve']
    const isSuspendedFlag = (flag) => SUSPENDED_FLAGS.includes(flag)
    const PAGE = 50

    const zh = {
      'view.label': '项目看板',
      'header.title': '项目看板',
      'header.updated': '数据时间',
      'header.refresh': '刷新',
      'header.add': '新建条目',
      'header.empty': '这个工作区还没有条目，点「新建条目」添加第一条。',
      'status.decide': '待拍板',
      'status.todo': '待立项',
      'status.doing': '进行中',
      'status.review': '待验收',
      'status.done': '已完成',
      'settings.title': '看板',
      'settings.statuses': '状态',
      'settings.name': '名称',
      'settings.color': '颜色',
      'settings.order': '顺序',
      'settings.moveUp': '上移',
      'settings.moveDown': '下移',
      'settings.save': '保存',
      'settings.saved': '已保存',
      'settings.hint': '名称、顺序和颜色只影响显示；拖拽、批量变更和 agent 工具仍按这五个状态工作。',
      'column.empty': '暂无',
      'card.open': '点击编辑',
      'editor.new': '新建条目',
      'editor.edit': '编辑条目',
      'field.title': '标题',
      'field.status': '状态',
      'field.flag': '处置标记',
      'flag.none': '无',
      'flag.pause': '暂缓',
      'flag.shelve': '搁置',
      'flag.reject': '不做',
      'field.parent': '父任务',
      'parent.root': '无（顶层任务）',
      'show.suspended': '显示已挂起',
      'tree.toggle': '展开/收起子任务',
      'field.note': '内容',
      'field.subtasks': '子任务',
      'field.decisions': '决策历史',
      'filter.label': '按状态筛选（可多选）',
      'filter.title': '状态',
      'filter.trigger': '筛选',
      'filter.many': '多项',
      'filter.single': '单项',
      'filter.all': '全部',
      'filter.none': '未选',
      'filter.selectAll': '全选',
      'filter.clear': '清除',
      'filter.search': '搜索标题、内容',
      'filter.empty': '没有匹配的条目',
      'summary': '共 {total} 条 · 当前显示 {shown} 条',
      'list.more': '已显示 {shown} / {total} 条，继续下滑加载更多',
      'batch.selected': '已选 {n} 条',
      'batch.moveTo': '变更为',
      'batch.delete': '删除所选',
      'batch.clear': '取消选择',
      'batch.confirmDelete': '确定删除所选的 {n} 条吗？删除后不可恢复。',
      'batch.selectAll': '全选',
      'batch.unselectAll': '取消全选',
      'batch.toggle': '批量操作',
      'batch.cancel': '退出批量',
      'placeholder.title': '一句话说明这条要做什么',
      'placeholder.note': '当前进度、卡点、下一步',
      'placeholder.subtask': '子任务标题，回车添加',
      'action.save': '保存',
      'action.close': '关闭',
      'action.delete': '删除',
      'action.edit': '编辑',
      'action.cancel': '取消',
      'action.addSubtask': '添加',
      'history.title': '变更历史',
      'history.empty': '暂无变更',
      'history.expand': '查看全部（{n} 条）',
      'history.collapse': '收起',
      'history.created': '创建',
      'history.status': '状态',
      'history.titleChange': '标题',
      'history.note': '修改内容',
      'history.flag': '处置标记',
      'history.append': '追加进度',
      'history.subtask': '子任务',
      'subtask.label': '子任务',
      'subtask.delete': '删除子任务',
      'error.generic': '操作失败',
      'error.titleRequired': '标题不能为空',
      'loading': '加载中…',
      'delete.confirm': '删除后不可恢复，确定删除这条吗？',
      'view.emptyNote': '暂无内容',
      'view.emptySubtasks': '暂无子任务',
    }
    const en = {
      'view.label': 'Project board',
      'header.title': 'Project board',
      'header.updated': 'Data from',
      'header.refresh': 'Refresh',
      'header.add': 'New item',
      'header.empty': 'No items in this workspace yet. Click "New item" to add the first one.',
      'status.decide': 'Needs decision',
      'status.todo': 'To plan',
      'status.doing': 'In progress',
      'status.review': 'To review',
      'status.done': 'Done',
      'settings.title': 'Board',
      'settings.statuses': 'Statuses',
      'settings.name': 'Name',
      'settings.color': 'Color',
      'settings.order': 'Order',
      'settings.moveUp': 'Move up',
      'settings.moveDown': 'Move down',
      'settings.save': 'Save',
      'settings.saved': 'Saved',
      'settings.hint': 'Name, order and color only change what is displayed; drag and drop, batch changes and the agent tool still work on these five statuses.',
      'column.empty': 'Empty',
      'card.open': 'Click to edit',
      'editor.new': 'New item',
      'editor.edit': 'Edit item',
      'field.title': 'Title',
      'field.status': 'Status',
      'field.flag': 'Flag',
      'flag.none': 'None',
      'flag.pause': 'On hold',
      'flag.shelve': 'Shelved',
      'flag.reject': "Won't do",
      'field.parent': 'Parent',
      'parent.root': 'None (top-level item)',
      'show.suspended': 'Show suspended',
      'tree.toggle': 'Expand/collapse subtasks',
      'field.note': 'Content',
      'field.subtasks': 'Subtasks',
      'field.decisions': 'Decision history',
      'filter.label': 'Filter by status (multi-select)',
      'filter.title': 'Status',
      'filter.trigger': 'Filter',
      'filter.many': 'Multiple',
      'filter.single': 'Single',
      'filter.all': 'All',
      'filter.none': 'None',
      'filter.selectAll': 'Select all',
      'filter.clear': 'Clear',
      'filter.search': 'Search title, content',
      'filter.empty': 'No matching items',
      'summary': '{total} items · {shown} shown',
      'list.more': '{shown} of {total} shown, scroll for more',
      'batch.selected': '{n} selected',
      'batch.moveTo': 'Change to',
      'batch.delete': 'Delete selected',
      'batch.clear': 'Clear selection',
      'batch.confirmDelete': 'Delete {n} selected items? This cannot be undone.',
      'batch.selectAll': 'Select all',
      'batch.unselectAll': 'Unselect all',
      'batch.toggle': 'Batch actions',
      'batch.cancel': 'Exit batch',
      'placeholder.title': 'One line on what this item is',
      'placeholder.note': 'Current progress, blockers, next step',
      'placeholder.subtask': 'Subtask title, press Enter',
      'action.save': 'Save',
      'action.close': 'Close',
      'action.delete': 'Delete',
      'action.edit': 'Edit',
      'action.cancel': 'Cancel',
      'action.addSubtask': 'Add',
      'history.title': 'History',
      'history.empty': 'No changes yet',
      'history.expand': 'View all ({n})',
      'history.collapse': 'Collapse',
      'history.created': 'Created',
      'history.status': 'Status',
      'history.titleChange': 'Title',
      'history.note': 'Content updated',
      'history.flag': 'Flag',
      'history.append': 'Progress',
      'history.subtask': 'Subtask',
      'subtask.label': 'Subtasks',
      'subtask.delete': 'Delete subtask',
      'error.generic': 'Operation failed',
      'error.titleRequired': 'Title is required',
      'loading': 'Loading…',
      'delete.confirm': 'This cannot be undone. Delete this item?',
      'view.emptyNote': 'No content',
      'view.emptySubtasks': 'No subtasks',
    }

    const CSS = `
.dsh-kanban-root { isolation: isolate; box-sizing: border-box; height: calc(var(--dsh-conversation-viewport-height, 100dvh) - var(--dsh-composer-height, 152px) - 8px); min-height: 0; padding-bottom: 8px; color: var(--dsw-alias-label-primary); font: var(--dsw-font-xxs-12, 12px/1.5 system-ui, sans-serif); display: flex; flex-direction: column; overflow: hidden; }
.dsh-kanban-inner { flex: 1; min-height: 0; overflow: auto; padding: 16px 16px 20px; display: flex; flex-direction: column; }
.dsh-kanban-page { width: 100%; max-width: var(--dsh-chat-content-width, 880px); margin: 0 auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 20px; }
.dsh-kanban-header { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.dsh-kanban-title { font-size: 16px; font-weight: 600; letter-spacing: 0.2px; }
.dsh-kanban-ws { font-size: 11px; color: var(--dsw-alias-label-secondary); background: var(--dsw-alias-bg-layer-2); border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 1px 8px; }
.dsh-kanban-sub, .dsh-kanban-label, .dsh-kanban-card-meta, .dsh-kanban-summary { color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-sub { font-size: 11px; }
.dsh-kanban-summary { font-size: 11px; }
.dsh-kanban-summary-row { display: flex; align-items: center; gap: 8px; }
.dsh-kanban-summary-row .dsh-kanban-summary { margin-left: 12px; }
.dsh-kanban-summary-row > .dsh-kanban-btn:last-child { margin-right: 12px; }
.dsh-kanban-batch { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dsh-kanban-batch-count { font-weight: 600; margin-left: 12px; }
.dsh-kanban-batch > .dsh-kanban-btn:last-child { margin-right: 12px; }
.dsh-kanban-batch-label { color: var(--dsw-alias-label-secondary); font-size: 11px; }
.dsh-kanban-move-wrap { position: relative; display: inline-flex; }
.dsh-kanban-move-menu { position: absolute; top: calc(100% + 4px); left: 0; z-index: 10; min-width: 132px; padding: 4px; display: flex; flex-direction: column; gap: 0; background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-2)); backdrop-filter: var(--dsw-menu-backdrop-filter, none); border: 0; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-prominent, 0 6px 20px rgba(0, 0, 0, 0.25)); }
.dsh-kanban-move-item { font: inherit; font-size: 13px; line-height: 20px; min-height: 30px; display: flex; align-items: center; gap: 6px; text-align: left; color: var(--dsw-alias-label-primary); background: transparent; border: 0; border-radius: var(--dsw-radius-sm, 8px); padding: 4px 8px; cursor: pointer; white-space: nowrap; }
.dsh-kanban-move-item:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-3)); }
.dsh-kanban-spacer { flex: 1; }
.dsh-kanban-error { color: var(--dsw-alias-state-error-primary); overflow-wrap: anywhere; background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); border-radius: 8px; padding: 8px 10px; }
.dsh-kanban-btn { font: inherit; color: var(--dsw-alias-label-primary); background: transparent; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 5px 12px; cursor: pointer; transition: background 0.15s, border-color 0.15s, color 0.15s; }
.dsh-kanban-btn:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); border-color: var(--dsw-alias-border-l3); }
.dsh-kanban-btn:disabled { opacity: 0.5; cursor: default; }
.dsh-kanban-btn-primary { color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-label-on-color, #fff)); background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-brand-primary)); border-color: transparent; font-weight: 600; }
.dsh-kanban-btn-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-brand-primary)); border-color: transparent; }
.dsh-kanban-btn-danger { color: var(--dsw-alias-state-error-primary); border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 35%, transparent); }
.dsh-kanban-btn-danger:hover:not(:disabled) { background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); border-color: var(--dsw-alias-state-error-primary); }
.dsh-kanban-btn-active { border-color: var(--dsw-alias-brand-primary); color: var(--dsw-alias-brand-text, var(--dsw-alias-brand-primary)); }
.dsh-kanban-btn-info { color: var(--dsw-alias-label-on-color, #fff); background: var(--dsw-alias-button-info-fill, var(--dsw-alias-brand-primary)); border-color: transparent; font-weight: 600; }
.dsh-kanban-btn-info:hover:not(:disabled) { background: var(--dsw-alias-button-info-hover, var(--dsw-alias-brand-primary)); border-color: transparent; }
.dsh-kanban-btn:focus-visible, .dsh-kanban-card:focus-visible, .dsh-kanban-input:focus-visible, .dsh-kanban-textarea:focus-visible, .dsh-kanban-select:focus-visible, .dsh-kanban-search:focus-visible, .dsh-kanban-chip:focus-visible { outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, transparent); outline-offset: 1px; }
.dsh-kanban-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--dsh-kanban-status-color, var(--dsw-alias-label-tertiary)); }
.dsh-kanban-dot-decide { background: var(--dsw-alias-state-warn-primary, var(--dsw-alias-state-warn-label)); }
.dsh-kanban-dot-todo { background: var(--dsw-alias-label-tertiary); }
.dsh-kanban-dot-doing { background: var(--dsw-alias-state-business-primary); }
.dsh-kanban-dot-review { background: #a855f7; }
.dsh-kanban-dot-done { background: var(--dsw-alias-state-success-primary); }
.dsh-kanban-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; line-height: 18px; padding: 0 8px; border-radius: 999px; border: 0.5px solid color-mix(in srgb, var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)) 30%, transparent); background: color-mix(in srgb, var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)) 12%, transparent); color: var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)); white-space: nowrap; flex: none; }
.dsh-kanban-badge-decide { color: var(--dsw-alias-state-warn-primary, var(--dsw-alias-state-warn-label)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d97706) 12%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d97706) 30%, transparent); }
.dsh-kanban-badge-todo { color: var(--dsw-alias-label-secondary); }
.dsh-kanban-badge-doing { color: var(--dsw-alias-state-business-primary); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 30%, transparent); }
.dsh-kanban-badge-review { color: #a855f7; background: color-mix(in srgb, #a855f7 12%, transparent); border-color: color-mix(in srgb, #a855f7 30%, transparent); }
.dsh-kanban-badge-done { color: var(--dsw-alias-state-success-primary); background: color-mix(in srgb, var(--dsw-alias-state-success-primary) 12%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-success-primary) 30%, transparent); }
.dsh-kanban-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px; background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; }
.dsh-kanban-filter-wrap { position: relative; display: inline-flex; }
.dsh-kanban-filter-btn { display: inline-flex; align-items: center; gap: 6px; }
.dsh-kanban-filter-btn .dsh-kanban-filter-title { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 400; }
.dsh-kanban-filter-value { color: var(--dsw-alias-label-primary); max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-kanban-filter-caret { color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.dsh-kanban-filter-panel { position: absolute; top: calc(100% + 4px); left: 0; z-index: 20; min-width: 200px; padding: 4px; display: flex; flex-direction: column; gap: 0; background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-2)); backdrop-filter: var(--dsw-menu-backdrop-filter, none); border: 0; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-prominent, 0 6px 20px rgba(0, 0, 0, 0.25)); }
.dsh-kanban-filter-head { display: flex; align-items: center; gap: 8px; padding: 4px 8px 6px; }
.dsh-kanban-filter-head .dsh-kanban-filter-title { color: var(--dsw-alias-label-primary); font-size: 12px; font-weight: 600; }
.dsh-kanban-filter-item { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 8px; border-radius: var(--dsw-radius-sm, 8px); cursor: pointer; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dsh-kanban-filter-item:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-3)); }
.dsh-kanban-filter-item input { margin: 0; flex: none; }
.dsh-kanban-filter-name { flex: 1; white-space: nowrap; }
.dsh-kanban-filter-count { color: var(--dsw-alias-label-tertiary); font-size: 12px; font-variant-numeric: tabular-nums; }
.dsh-kanban-filters .dsh-kanban-batch-count { margin-left: 0; }
.dsh-kanban-flag { display: inline-flex; align-items: center; font-size: 11px; font-weight: 600; line-height: 18px; padding: 0 6px; border-radius: 5px; flex: none; color: var(--dsw-alias-label-secondary); background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent); white-space: nowrap; }
.dsh-kanban-flag-pause { color: var(--dsw-alias-state-warn-primary, var(--dsw-alias-state-warn-label)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d97706) 14%, transparent); }
.dsh-kanban-flag-shelve { color: var(--dsw-alias-label-secondary); }
.dsh-kanban-flag-reject { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent); }
.dsh-kanban-dialog-head .dsh-kanban-flag { line-height: 18px; }
.dsh-kanban-chip { font: inherit; color: var(--dsw-alias-label-secondary); background: transparent; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 3px 10px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; transition: background 0.15s, border-color 0.15s, color 0.15s; }
.dsh-kanban-chip:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.dsh-kanban-chip-on { color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-layer-2); border-color: var(--dsw-alias-brand-primary); font-weight: 600; }
.dsh-kanban-chip-over { border-color: var(--dsw-alias-brand-primary); background: var(--dsw-alias-bg-layer-2); }
.dsh-kanban-chip-count { color: var(--dsw-alias-label-secondary); font-size: 11px; font-weight: 400; font-variant-numeric: tabular-nums; }
.dsh-kanban-search-wrap { position: relative; flex: 0 1 240px; min-width: 140px; display: flex; align-items: center; }
.dsh-kanban-search-icon { position: absolute; left: 9px; color: var(--dsw-alias-label-tertiary); pointer-events: none; }
.dsh-kanban-search { width: 100%; box-sizing: border-box; font: inherit; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 8px; padding: 5px 10px 5px 28px; outline: none; transition: border-color 0.15s; }
.dsh-kanban-search:focus { border-color: var(--dsw-alias-brand-primary); }
.dsh-kanban-search::placeholder { color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-list { display: flex; flex-direction: column; gap: 8px; border-radius: 12px; padding: 0; }
.dsh-kanban-node { display: flex; flex-direction: column; gap: 8px; }
.dsh-kanban-children { display: flex; flex-direction: column; gap: 8px; margin-left: 18px; padding-left: 10px; border-left: 2px solid var(--dsw-alias-border-l1); }
.dsh-kanban-expand { font: inherit; font-size: 11px; line-height: 18px; color: var(--dsw-alias-label-secondary); background: transparent; border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 999px; padding: 0 8px; cursor: pointer; flex: none; white-space: nowrap; font-variant-numeric: tabular-nums; }
.dsh-kanban-expand:hover { color: var(--dsw-alias-label-primary); border-color: var(--dsw-alias-border-l2); background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.dsh-kanban-more { padding: 6px 0 2px; text-align: center; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-card { background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; padding: 10px 14px; cursor: pointer; display: flex; flex-direction: column; gap: 6px; transition: background 0.15s, border-color 0.15s, box-shadow 0.15s; }
.dsh-kanban-card:hover { background: var(--dsw-alias-card-fill-hover, var(--dsw-alias-bg-layer-2)); border-color: var(--dsw-alias-border-l2); box-shadow: 0 2px 10px rgba(0, 0, 0, 0.08); }
.dsh-kanban-card-checked { background: var(--dsw-alias-bg-layer-2); }
.dsh-kanban-card-check { flex: none; margin: 0; accent-color: var(--dsw-alias-brand-primary); cursor: pointer; }
.dsh-kanban-card-head { display: flex; align-items: center; gap: 8px; min-width: 0; }
.dsh-kanban-card-id { display: inline-flex; align-items: center; font-size: 11px; font-weight: 600; line-height: 18px; padding: 0 8px; border-radius: 999px; border: 0.5px solid var(--dsw-alias-border-l1); background: var(--dsw-alias-bg-layer-2); color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; white-space: nowrap; flex: none; }
.dsh-kanban-card-title { font-weight: 600; font-size: 13px; flex: 0 1 auto; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-kanban-card-date { color: var(--dsw-alias-label-tertiary); font-size: 11px; flex: none; font-variant-numeric: tabular-nums; margin-left: auto; }
.dsh-kanban-card-note { color: var(--dsw-alias-label-secondary); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
.dsh-kanban-card-foot { display: flex; align-items: center; gap: 8px; }
.dsh-kanban-card-meta { font-size: 11px; }
.dsh-kanban-card-progress { display: flex; align-items: center; gap: 6px; }
.dsh-kanban-progress-track { flex: 1; height: 4px; border-radius: 2px; background: var(--dsw-alias-border-l1); overflow: hidden; }
.dsh-kanban-progress-fill { height: 100%; border-radius: 2px; background: var(--dsw-alias-state-success-primary); }
.dsh-kanban-empty { padding: 16px 8px; text-align: center; color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-overlay { position: fixed; inset: 0; z-index: 2147483000; background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.45)); backdrop-filter: var(--dsw-mask-blur, none); display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
.dsh-kanban-dialog-sm { width: min(560px, 100%); max-height: min(80vh, 720px); }
.dsh-kanban-dialog { width: min(950px, 100%); max-height: min(92vh, 1025px); overflow: hidden; background: var(--dsw-alias-bg-layer-2); border: 0; border-radius: var(--dsw-radius-xl, 20px); padding: 0; box-sizing: border-box; box-shadow: var(--dsw-elevation-prominent, 0 16px 48px rgba(0, 0, 0, 0.4)); display: flex; flex-direction: column; color: var(--dsw-alias-label-primary); font: var(--dsw-font-xxs-12, 12px/1.5 system-ui, sans-serif); }
.dsh-kanban-editor { background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 12px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
.dsh-kanban-dialog .dsh-kanban-editor { border: 0; background: transparent; padding: 0; gap: 0; flex: 1; min-height: 0; }
.dsh-kanban-dialog-head { display: flex; align-items: center; gap: 12px; min-width: 0; padding: 12px 16px; border-bottom: 0.5px solid var(--dsw-alias-border-l1); flex: none; }
.dsh-kanban-dialog-title { font-size: 15px; line-height: 24px; font-weight: 600; overflow-wrap: anywhere; flex: 0 1 auto; min-width: 0; max-width: 50%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.dsh-kanban-dialog-head .dsh-kanban-badge { line-height: 24px; }
.dsh-kanban-dialog-head .dsh-kanban-card-id, .dsh-kanban-dialog-head .dsh-kanban-card-date { line-height: 24px; }
.dsh-kanban-dialog-title-id { color: var(--dsw-alias-label-secondary); font-size: 14px; font-weight: 500; font-variant-numeric: tabular-nums; margin-right: 6px; }
.dsh-kanban-dialog-scroll { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; }
.dsh-kanban-dialog-foot { display: flex; align-items: center; gap: 8px; padding: 10px 16px; border-top: 0.5px solid var(--dsw-alias-border-l1); flex: none; }
.dsh-kanban-close { flex: none; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 18px; line-height: 1; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.dsh-kanban-close:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-3)); color: var(--dsw-alias-label-primary); }
.dsh-kanban-close:disabled { opacity: 0.5; cursor: default; }
.dsh-kanban-section { display: flex; flex-direction: column; gap: 8px; }
.dsh-kanban-section-head { display: flex; align-items: center; gap: 8px; padding-bottom: 8px; border-bottom: 0.5px solid var(--dsw-alias-border-l1); }
.dsh-kanban-section-title { font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-secondary); }
.dsh-kanban-section-count { font-size: 11px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
.dsh-kanban-form-grid { display: grid; grid-template-columns: minmax(0, 1fr) 180px; gap: 10px; }
.dsh-kanban-form-grid-3 { grid-template-columns: minmax(0, 1fr) 150px 150px; }
.dsh-kanban-field-wide { grid-column: 1 / -1; }
@media (max-width: 560px) { .dsh-kanban-form-grid, .dsh-kanban-form-grid-3 { grid-template-columns: minmax(0, 1fr); } }
.dsh-kanban-field { display: flex; flex-direction: column; gap: 5px; }
.dsh-kanban-field > .dsh-kanban-section-title { margin-left: 6px; }
.dsh-kanban-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dsh-kanban-input, .dsh-kanban-textarea, .dsh-kanban-select { box-sizing: border-box; width: 100%; font: inherit; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 6px 8px; transition: border-color 0.15s; }
.dsh-kanban-input:focus, .dsh-kanban-textarea:focus, .dsh-kanban-select:focus { border-color: var(--dsw-alias-brand-primary); outline: none; }
.dsh-kanban-select { width: 100%; min-width: 0; }
.dsh-kanban-textarea { min-height: 72px; resize: vertical; }
.dsh-kanban-textarea-sm { min-height: 44px; }
.dsh-kanban-text { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.7; max-height: min(38vh, 300px); overflow: auto; overscroll-behavior: contain; padding-right: 4px; }
.dsh-kanban-history-wrap { display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-history { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
.dsh-kanban-history li { overflow-wrap: anywhere; position: relative; padding-left: 12px; font-size: 11px; color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-history li::before { content: ''; position: absolute; left: 2px; top: 6px; width: 4px; height: 4px; border-radius: 50%; background: var(--dsw-alias-border-l3); }
.dsh-kanban-link-btn { font: inherit; font-size: 11px; color: var(--dsw-alias-link, var(--dsw-alias-brand-text)); background: transparent; border: 0; padding: 0; cursor: pointer; }
.dsh-kanban-link-btn:hover { text-decoration: underline; }
.dsh-kanban-subtasks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-subtask { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); }
.dsh-kanban-subtask-title { flex: 1; overflow-wrap: anywhere; }
.dsh-kanban-subtask-mark { width: 16px; text-align: center; color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-subtask-mark-done { color: var(--dsw-alias-state-success-primary); }
.dsh-kanban-subtask-done { color: var(--dsw-alias-label-tertiary); text-decoration: line-through; }
.dsh-kanban-parent { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
.dsh-kanban-decisions { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
.dsh-kanban-decision-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-decision { padding: 6px 10px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); border-left: 3px solid var(--dsw-alias-state-success-primary, #22c55e); }
.dsh-kanban-decision-text { overflow-wrap: anywhere; white-space: pre-wrap; }
.dsh-kanban-decision-qa { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; white-space: pre-wrap; margin-top: 2px; }
.dsh-kanban-icon-btn { font: inherit; line-height: 1; color: var(--dsw-alias-label-tertiary); background: transparent; border: 0; border-radius: 6px; padding: 3px 7px; cursor: pointer; }
.dsh-kanban-icon-btn:hover:not(:disabled) { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 12%, transparent); }
.dsh-kanban-icon-btn:disabled { opacity: 0.5; cursor: default; }
.dsh-kanban-input-inline { flex: 1; width: auto; min-width: 120px; }
.dsh-kanban-settings { display: flex; flex-direction: column; gap: 10px; font: var(--dsw-font-xxs-12, 12px/1.5 system-ui, sans-serif); color: var(--dsw-alias-label-primary); }
.dsh-kanban-settings-title { font-size: 13px; font-weight: 600; }
.dsh-kanban-settings-hint { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
.dsh-kanban-settings-list { display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-settings-row { display: flex; align-items: center; gap: 8px; padding: 3px 4px; border-radius: 8px; border-top: 2px solid transparent; }
.dsh-kanban-settings-row-dragging { opacity: 0.45; }
.dsh-kanban-settings-row-over { border-top-color: var(--dsw-alias-state-business-primary); }
.dsh-kanban-settings-grip { color: var(--dsw-alias-label-tertiary); cursor: grab; font-size: 11px; letter-spacing: -1px; flex: none; user-select: none; }
.dsh-kanban-settings-name { flex: 1; min-width: 0; }
.dsh-kanban-settings-color { width: 32px; height: 26px; padding: 0; border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 6px; background: transparent; cursor: pointer; }
.dsh-kanban-settings-foot { display: flex; align-items: center; gap: 8px; }
.dsh-kanban-settings-saved { color: var(--dsw-alias-state-success-primary); font-size: 11px; }
body:has(.dsh-kanban-root) .timeline-dock { display: none; }
[data-conversation-content]:has(.dsh-kanban-root) [data-composer-seat] { display: none; }
`

    function formatTime(ts) {
      if (!Number.isFinite(ts) || ts <= 0) return ''
      const d = new Date(ts)
      const pad = (n) => String(n).padStart(2, '0')
      return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    }

    function describeEvent(event, t) {
      const statusName = (value) => t('status.' + (value === 'backlog' ? 'todo' : value))
      const flagName = (value) => (value ? t('flag.' + value) : t('flag.none'))
      switch (event.kind) {
        case 'created': return t('history.created') + (event.toValue ? `（${statusName(event.toValue)}）` : '')
        case 'status': return `${t('history.status')}：${statusName(event.fromValue)} → ${statusName(event.toValue)}`
        case 'title': return `${t('history.titleChange')}：${event.fromValue || ''} → ${event.toValue || ''}`
        case 'note': return t('history.note')
        case 'priority': return `优先级：${event.fromValue || '无'} → ${event.toValue || '无'}`
        case 'flag': return `${t('history.flag')}：${flagName(event.fromValue)} → ${flagName(event.toValue)}`
        case 'append': return `${t('history.append')}：${event.toValue || ''}`
        case 'subtask': return `${t('history.subtask')}：${event.toValue || ''}`
        default: return String(event.kind)
      }
    }

    function Editor(props) {
      const { t, mode, item, parent, children, statuses, busy, onSave, onChildAdd } = props
      const statusOptions = statuses && statuses.length > 0
        ? statuses
        : STATUSES.map((key) => ({ key, label: t('status.' + key), color: '' }))
      const statusColor = (key) => {
        const found = statusOptions.find((entry) => entry.key === key)
        return found && found.color ? found.color : ''
      }
      const [title, setTitle] = React.useState(item ? item.title : '')
      const [status, setStatus] = React.useState(item ? item.status : 'decide')
      const [flag, setFlag] = React.useState(item ? (item.flag || '') : '')
      const [note, setNote] = React.useState(item ? item.note : '')
      const [newChild, setNewChild] = React.useState('')
      const [localError, setLocalError] = React.useState(null)
      const creatingRef = React.useRef(false)

      React.useEffect(() => {
        if (!item) return
        setStatus(item.status)
        setFlag(item.flag || '')
      }, [item ? item.status : null, item ? item.flag : null])

      const commit = async (patch) => {
        const draft = { mode, item, title, status, note, flag, ...patch }
        if (!draft.title.trim()) {
          if (mode !== 'new') setLocalError(t('error.titleRequired'))
          return false
        }
        setLocalError(null)
        if (mode === 'new') {
          if (creatingRef.current) return false
          creatingRef.current = true
          try {
            return await onSave(draft)
          } finally {
            creatingRef.current = false
          }
        }
        return onSave(draft)
      }
      const addChild = async () => {
        const text = newChild.trim()
        if (!text || !item) return
        const saved = await onChildAdd(item.id, text)
        if (saved) setNewChild('')
      }

      return h('div', { className: 'dsh-kanban-editor' },
        h('div', { className: 'dsh-kanban-dialog-scroll' },
          localError ? h('div', { className: 'dsh-kanban-error', role: 'alert' }, localError) : null,
          item ? h('div', { className: 'dsh-kanban-parent' },
            t('field.parent') + '：' + (parent ? `#${parent.id} ${parent.title}` : t('parent.root')),
          ) : null,
          h('div', { className: 'dsh-kanban-form-grid dsh-kanban-form-grid-3' },
            h('label', { className: 'dsh-kanban-field' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.title')),
              h('input', {
                className: 'dsh-kanban-input',
                type: 'text',
                value: title,
                placeholder: t('placeholder.title'),
                disabled: busy,
                onChange: (event) => setTitle(event.target.value),
                onBlur: () => commit(),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    event.currentTarget.blur()
                  }
                },
              }),
            ),
            h('label', { className: 'dsh-kanban-field' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.status')),
              h('select', {
                className: 'dsh-kanban-select',
                value: status,
                disabled: busy,
                onChange: (event) => {
                  const next = event.target.value
                  setStatus(next)
                  commit({ status: next })
                },
              }, statusOptions.map((entry) => h('option', { key: entry.key, value: entry.key }, entry.label))),
            ),
            h('label', { className: 'dsh-kanban-field' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.flag')),
              h('select', {
                className: 'dsh-kanban-select',
                value: flag,
                disabled: busy,
                onChange: (event) => {
                  const next = event.target.value
                  setFlag(next)
                  commit({ flag: next })
                },
              },
                h('option', { value: '' }, t('flag.none')),
                FLAGS.map((key) => h('option', { key, value: key }, t('flag.' + key))),
              ),
            ),
            h('label', { className: 'dsh-kanban-field dsh-kanban-field-wide' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.note')),
              h('textarea', {
                className: 'dsh-kanban-textarea',
                value: note,
                placeholder: t('placeholder.note'),
                disabled: busy,
                onChange: (event) => setNote(event.target.value),
                onBlur: () => commit(),
              }),
            ),
          ),
          item ? h('div', { className: 'dsh-kanban-section' },
            h('div', { className: 'dsh-kanban-section-head' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.subtasks')),
              h('span', { className: 'dsh-kanban-section-count' }, `${item.subtaskDone}/${item.subtaskTotal}`),
            ),
            (children && children.length > 0)
              ? h('ul', { className: 'dsh-kanban-subtasks' },
                children.map((child) => h('li', { key: child.id, className: 'dsh-kanban-subtask' },
                  h('span', { className: 'dsh-kanban-dot', style: { '--dsh-kanban-status-color': statusColor(child.status) } }),
                  h('span', { className: 'dsh-kanban-card-id' }, `#${child.id}`),
                  h('span', { className: 'dsh-kanban-subtask-title' + (child.status === 'done' ? ' dsh-kanban-subtask-done' : '') }, child.title),
                  child.flag ? h('span', { className: 'dsh-kanban-flag dsh-kanban-flag-' + child.flag }, t('flag.' + child.flag)) : null,
                )),
              )
              : h('div', { className: 'dsh-kanban-sub' }, t('view.emptySubtasks')),
            h('div', { className: 'dsh-kanban-row' },
              h('input', {
                className: 'dsh-kanban-input dsh-kanban-input-inline',
                type: 'text',
                value: newChild,
                placeholder: t('placeholder.subtask'),
                disabled: busy,
                onChange: (event) => setNewChild(event.target.value),
                onKeyDown: (event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault()
                    addChild()
                  }
                },
              }),
              h('button', { type: 'button', className: 'dsh-kanban-btn', disabled: busy || !newChild.trim(), onClick: addChild }, t('action.addSubtask')),
            ),
          ) : null,
          (item && item.decisions && item.decisions.length > 0) ? h('div', { className: 'dsh-kanban-decisions' },
            h('span', { className: 'dsh-kanban-section-title' }, t('field.decisions')),
            h('ul', { className: 'dsh-kanban-decision-list' },
              item.decisions.map((decision) => h('li', { key: decision.id, className: 'dsh-kanban-decision' },
                h('div', { className: 'dsh-kanban-decision-text' }, decision.decision),
                decision.question ? h('div', { className: 'dsh-kanban-decision-qa' }, '问：' + decision.question) : null,
                decision.answer ? h('div', { className: 'dsh-kanban-decision-qa' }, '答：' + decision.answer) : null,
              )),
            ),
          ) : null,
        ),
      )
    }

    function KanbanView(props) {
      const { call, t, sessionId } = props
      const [board, setBoard] = React.useState(null)
      const [loading, setLoading] = React.useState(true)
      const [error, setError] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [selected, setSelected] = React.useState(null)
      const [history, setHistory] = React.useState([])
      const [dragOver, setDragOver] = React.useState(null)
      const [filter, setFilter] = React.useState(STATUSES.slice())
      const [showSuspended, setShowSuspended] = React.useState(false)
      const [expanded, setExpanded] = React.useState(() => new Set())
      const [query, setQuery] = React.useState('')
      const [limit, setLimit] = React.useState(PAGE)
      const [checked, setChecked] = React.useState([])
      const [batchMode, setBatchMode] = React.useState(false)
      const [moveMenuOpen, setMoveMenuOpen] = React.useState(false)
      const moveMenuRef = React.useRef(null)
      const [filterOpen, setFilterOpen] = React.useState(false)
      const filterRef = React.useRef(null)
      const mountedRef = React.useRef(true)
      const busyRef = React.useRef(false)

      React.useEffect(() => {
        mountedRef.current = true
        return () => { mountedRef.current = false }
      }, [])

      const showError = React.useCallback((value) => {
        const text = value && typeof value === 'object'
          ? (value.message || value.code || JSON.stringify(value))
          : String(value)
        setError(text || t('error.generic'))
      }, [t])

      const load = React.useCallback(async (signal) => {
        try {
          const result = await call('snapshot', {}, signal)
          if (!mountedRef.current) return
          if (result && result.ok) {
            setBoard(result.value)
            setError(null)
          } else {
            showError(result && result.error)
          }
        } catch (caught) {
          if (mountedRef.current && !(caught && caught.name === 'AbortError')) showError(caught)
        } finally {
          if (mountedRef.current) setLoading(false)
        }
      }, [call, showError])

      React.useEffect(() => {
        const controller = new AbortController()
        setLoading(true)
        setSelected(null)
        setHistory([])
        setError(null)
        setFilter(STATUSES.slice())
        setShowSuspended(false)
        setExpanded(new Set())
        setQuery('')
        setLimit(PAGE)
        setChecked([])
        setBatchMode(false)
        setMoveMenuOpen(false)
        setFilterOpen(false)
        load(controller.signal)
        return () => controller.abort()
      }, [load, sessionId])

      React.useEffect(() => {
        const onFocus = () => { if (!busyRef.current) load() }
        window.addEventListener('focus', onFocus)
        return () => window.removeEventListener('focus', onFocus)
      }, [load])

      React.useEffect(() => {
        if (selected && selected.kind !== 'new' && board && !board.items.some((item) => item.id === selected.id)) {
          setSelected(null)
        }
      }, [board, selected])

      React.useEffect(() => {
        if (!board) return
        setChecked((prev) => prev.filter((id) => board.items.some((item) => item.id === id)))
      }, [board])

      React.useEffect(() => {
        if (!moveMenuOpen) return undefined
        const onDown = (event) => {
          if (moveMenuRef.current && !moveMenuRef.current.contains(event.target)) setMoveMenuOpen(false)
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
      }, [moveMenuOpen])

      React.useEffect(() => {
        if (!filterOpen) return undefined
        const onDown = (event) => {
          if (filterRef.current && !filterRef.current.contains(event.target)) setFilterOpen(false)
        }
        document.addEventListener('mousedown', onDown)
        return () => document.removeEventListener('mousedown', onDown)
      }, [filterOpen])

      React.useEffect(() => {
        if (!selected) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') setSelected(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [selected])

      React.useEffect(() => {
        setLimit(PAGE)
      }, [filter, query])

      React.useEffect(() => {
        if (!selected || selected.kind === 'new') {
          setHistory([])
          return undefined
        }
        let active = true
        call('history', { id: selected.id })
          .then((result) => {
            if (active && result && result.ok) setHistory(result.value.events || [])
          })
          .catch(() => {})
        return () => { active = false }
      }, [call, selected, board])

      const run = React.useCallback(async (method, payload) => {
        busyRef.current = true
        setBusy(true)
        try {
          const result = await call(method, payload)
          if (!result || !result.ok) {
            showError(result && result.error)
            return null
          }
          if (result.value && result.value.snapshot) setBoard(result.value.snapshot)
          else load()
          setError(null)
          return result.value
        } catch (caught) {
          showError(caught)
          return null
        } finally {
          busyRef.current = false
          if (mountedRef.current) setBusy(false)
        }
      }, [call, load, showError])

      const saveEditor = async (draft) => {
        const title = draft.title.trim()
        if (!title) return false
        if (draft.mode === 'new') {
          const value = await run('add', { title, status: draft.status, note: draft.note, flag: draft.flag || '' })
          if (value && value.item) {
            setSelected({ kind: 'edit', id: value.item.id })
            return true
          }
          return false
        }
        const item = draft.item
        let saved = true
        if (title !== item.title || draft.note !== item.note) {
          saved = Boolean(await run('update', { id: item.id, title, note: draft.note }))
        }
        if (saved && draft.status !== item.status) {
          saved = Boolean(await run('move', { id: item.id, status: draft.status }))
        }
        if (saved && (draft.flag || '') !== (item.flag || '')) {
          saved = Boolean(await run('flag', { id: item.id, flag: draft.flag || '' }))
        }
        return saved
      }

      const addChild = async (parentId, title) => {
        const value = await run('add', { title, parent_id: parentId, status: 'todo' })
        if (!value) return false
        setExpanded((prev) => {
          const next = new Set(prev)
          next.add(parentId)
          return next
        })
        return true
      }

      const deleteItem = async (id) => {
        if (typeof window !== 'undefined' && !window.confirm(t('delete.confirm'))) return
        const value = await run('delete', { id })
        if (value) setSelected(null)
      }

      const batchMove = async (status) => {
        const ids = checked.slice()
        if (ids.length === 0) return
        const value = await run('move_many', { ids, status })
        if (value) setChecked([])
      }

      const batchDelete = async () => {
        const ids = checked.slice()
        if (ids.length === 0) return
        if (typeof window !== 'undefined' && !window.confirm(t('batch.confirmDelete').replace('{n}', String(ids.length)))) return
        const value = await run('delete_many', { ids })
        if (value) setChecked([])
      }

      const onDrop = (event, status) => {
        event.preventDefault()
        setDragOver(null)
        const id = Number(event.dataTransfer.getData('text/plain'))
        if (!Number.isFinite(id)) return
        const item = (board ? board.items : []).find((entry) => entry.id === id)
        if (!item || item.status === status) return
        run('move', { id, status })
      }

      const items = board ? board.items : []
      const statusList = board && Array.isArray(board.statuses) && board.statuses.length > 0
        ? board.statuses
        : STATUSES.map((key) => ({ key, label: t('status.' + key), color: '' }))
      const statusLabel = (key) => {
        const found = statusList.find((entry) => entry.key === key)
        return found ? found.label : t('status.' + key)
      }
      const statusColor = (key) => {
        const found = statusList.find((entry) => entry.key === key)
        return found && found.color ? found.color : ''
      }
      const roots = items.filter((item) => item.parentId === null)
      const childrenByParent = new Map()
      for (const item of items) {
        if (item.parentId === null) continue
        const list = childrenByParent.get(item.parentId)
        if (list) list.push(item)
        else childrenByParent.set(item.parentId, [item])
      }
      const visibleKids = (item) => (childrenByParent.get(item.id) || []).filter((kid) => showSuspended || !isSuspendedFlag(kid.flag))
      const scopedRoots = roots.filter((item) => showSuspended || !isSuspendedFlag(item.flag))
      const suspendedCount = roots.filter((item) => isSuspendedFlag(item.flag)).length
      const counts = {}
      for (const entry of statusList) counts[entry.key] = 0
      for (const item of scopedRoots) counts[item.status] = (counts[item.status] || 0) + 1
      const editingItem = selected && selected.kind !== 'new'
        ? items.find((item) => item.id === selected.id) || null
        : null
      const editorKey = selected ? `${selected.kind}-${selected.kind === 'new' ? 'new' : selected.id}` : 'none'

      const dropProps = (status) => ({
        onDragOver: (event) => {
          event.preventDefault()
          event.dataTransfer.dropEffect = 'move'
          if (dragOver !== status) setDragOver(status)
        },
        onDragLeave: (event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setDragOver((current) => (current === status ? null : current))
          }
        },
        onDrop: (event) => onDrop(event, status),
      })

      const toggleChecked = (id, value) => {
        setChecked((prev) => (value ? (prev.includes(id) ? prev : [...prev, id]) : prev.filter((entry) => entry !== id)))
      }

      const toggleExpand = (id) => {
        setExpanded((prev) => {
          const next = new Set(prev)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }

      const renderCard = (item) => {
        const kids = visibleKids(item)
        const searchOpen = Boolean(needle) && !selfMatch(item)
        const isOpen = expanded.has(item.id) || searchOpen
        return h('div', {
          key: item.id,
          className: 'dsh-kanban-card' + (checked.includes(item.id) ? ' dsh-kanban-card-checked' : ''),
          draggable: true,
          role: 'button',
          tabIndex: 0,
          title: t('card.open'),
          onClick: () => {
            if (batchMode) toggleChecked(item.id, !checked.includes(item.id))
            else setSelected({ kind: 'edit', id: item.id })
          },
          onKeyDown: (event) => {
            if (event.key === 'Enter' || event.key === ' ') {
              event.preventDefault()
              if (batchMode) toggleChecked(item.id, !checked.includes(item.id))
              else setSelected({ kind: 'edit', id: item.id })
            }
          },
          onDragStart: (event) => {
            event.dataTransfer.setData('text/plain', String(item.id))
            event.dataTransfer.effectAllowed = 'move'
          },
          onDragEnd: () => setDragOver(null),
        },
          h('div', { className: 'dsh-kanban-card-head' },
            batchMode ? h('input', {
              type: 'checkbox',
              className: 'dsh-kanban-card-check',
              checked: checked.includes(item.id),
              'aria-label': `#${item.id}`,
              onClick: (event) => event.stopPropagation(),
              onChange: (event) => toggleChecked(item.id, event.target.checked),
              onKeyDown: (event) => event.stopPropagation(),
            }) : null,
            h('span', { className: 'dsh-kanban-badge', style: { '--dsh-kanban-status-color': statusColor(item.status) } },
              h('span', { className: 'dsh-kanban-dot' }),
              statusLabel(item.status),
            ),
            h('span', { className: 'dsh-kanban-card-id' }, `#${item.id}`),
            h('span', { className: 'dsh-kanban-card-title' }, item.title),
            item.flag ? h('span', { className: 'dsh-kanban-flag dsh-kanban-flag-' + item.flag }, t('flag.' + item.flag)) : null,
            kids.length > 0 && !searchOpen ? h('button', {
              type: 'button',
              className: 'dsh-kanban-expand',
              'aria-expanded': isOpen,
              title: t('tree.toggle'),
              onClick: (event) => {
                event.stopPropagation()
                toggleExpand(item.id)
              },
              onKeyDown: (event) => event.stopPropagation(),
              onDragStart: (event) => event.stopPropagation(),
            }, `${isOpen ? '▾' : '▸'} ${t('subtask.label')} ${item.subtaskDone}/${item.subtaskTotal}`) : null,
            h('span', { className: 'dsh-kanban-card-date' }, formatTime(item.updatedAt)),
          ),
          item.note ? h('div', { className: 'dsh-kanban-card-note' }, item.note) : null,
        )
      }

      const renderNode = (item) => {
        const kids = visibleKids(item)
        const searchOpen = Boolean(needle) && !selfMatch(item)
        const childList = needle && !selfMatch(item) ? kids.filter(subtreeMatch) : kids
        return h('div', { key: item.id, className: 'dsh-kanban-node' },
          renderCard(item),
          (expanded.has(item.id) || searchOpen) && childList.length > 0
            ? h('div', { className: 'dsh-kanban-children' }, childList.map(renderNode))
            : null,
        )
      }

      const toggleFilter = (status) => {
        setFilter((prev) => (prev.includes(status) ? prev.filter((entry) => entry !== status) : [...prev, status]))
      }

      const filterSummary = filter.length === STATUSES.length
        ? t('filter.all')
        : filter.length === 0
          ? t('filter.none')
          : filter.length === 1
            ? t('filter.single')
            : t('filter.many')

      const renderBatchControls = () => [
        h('span', { key: 'move', className: 'dsh-kanban-move-wrap', ref: moveMenuRef },
          h('button', {
            type: 'button',
            className: 'dsh-kanban-btn',
            disabled: busy || checked.length === 0,
            'aria-haspopup': 'menu',
            'aria-expanded': moveMenuOpen,
            onClick: () => setMoveMenuOpen((value) => !value),
          }, t('batch.moveTo') + ' ▾'),
          moveMenuOpen ? h('div', { className: 'dsh-kanban-move-menu', role: 'menu' },
            statusList.map((entry) => h('button', {
              key: entry.key,
              type: 'button',
              role: 'menuitem',
              className: 'dsh-kanban-move-item',
              onClick: () => {
                setMoveMenuOpen(false)
                batchMove(entry.key)
              },
            },
              h('span', { className: 'dsh-kanban-dot', style: { '--dsh-kanban-status-color': entry.color || '' } }),
              entry.label,
            )),
          ) : null,
        ),
        h('button', { key: 'delete', type: 'button', className: 'dsh-kanban-btn dsh-kanban-btn-danger', disabled: busy || checked.length === 0, onClick: batchDelete }, t('batch.delete')),
        h('button', { key: 'exit', type: 'button', className: 'dsh-kanban-btn dsh-kanban-btn-active', onClick: () => { setBatchMode(false); setChecked([]); setMoveMenuOpen(false) } }, t('batch.cancel')),
      ]

      const renderFilters = () => h('div', { className: 'dsh-kanban-filters', role: 'group', 'aria-label': t('filter.label') },
        h('span', { className: 'dsh-kanban-filter-wrap', ref: filterRef },
          h('button', {
            type: 'button',
            className: 'dsh-kanban-btn dsh-kanban-filter-btn',
            'aria-haspopup': 'menu',
            'aria-expanded': filterOpen,
            onClick: () => setFilterOpen((value) => !value),
          },
            h('span', { className: 'dsh-kanban-filter-title' }, t('filter.trigger')),
            h('span', { className: 'dsh-kanban-filter-value' }, filterSummary),
            h('span', { className: 'dsh-kanban-filter-caret' }, '▾'),
          ),
          filterOpen ? h('div', { className: 'dsh-kanban-filter-panel', role: 'menu' },
            statusList.map((entry) => h('label', { key: entry.key, className: 'dsh-kanban-filter-item' },
              h('input', {
                type: 'checkbox',
                checked: filter.includes(entry.key),
                onChange: () => toggleFilter(entry.key),
              }),
              h('span', { className: 'dsh-kanban-dot', style: { '--dsh-kanban-status-color': entry.color || '' } }),
              h('span', { className: 'dsh-kanban-filter-name' }, entry.label),
              h('span', { className: 'dsh-kanban-filter-count' }, String(counts[entry.key] || 0)),
            )),
          ) : null,
        ),
        h('span', { className: 'dsh-kanban-search-wrap' },
          h('svg', { className: 'dsh-kanban-search-icon', viewBox: '0 0 16 16', width: 14, height: 14, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, 'aria-hidden': true },
            h('circle', { cx: 7, cy: 7, r: 4.5 }),
            h('path', { d: 'M10.5 10.5 L14 14' }),
          ),
          h('input', {
            className: 'dsh-kanban-search',
            type: 'search',
            value: query,
            placeholder: t('filter.search'),
            'aria-label': t('filter.search'),
            onChange: (event) => setQuery(event.target.value),
          }),
        ),
        h('button', {
          key: 'suspended',
          type: 'button',
          className: 'dsh-kanban-btn' + (showSuspended ? ' dsh-kanban-btn-active' : ''),
          'aria-pressed': showSuspended,
          onClick: () => setShowSuspended((value) => !value),
        }, t('show.suspended') + (suspendedCount > 0 ? ` (${suspendedCount})` : '')),
        h('span', { className: 'dsh-kanban-spacer' }),
        batchMode ? renderBatchControls() : [
          h('button', { key: 'add', type: 'button', className: 'dsh-kanban-btn dsh-kanban-btn-info', onClick: () => setSelected({ kind: 'new' }), disabled: busy }, t('header.add')),
          h('button', { key: 'batch', type: 'button', className: 'dsh-kanban-btn', onClick: () => { setBatchMode(true); setChecked([]); setMoveMenuOpen(false) }, disabled: busy || roots.length === 0 }, t('batch.toggle')),
        ],
      )

      const needle = query.trim().toLowerCase()
      const selfMatch = (item) => {
        if (!needle) return true
        return [item.title, item.note || ''].join('\n').toLowerCase().includes(needle)
      }
      const subtreeMatch = (item) => selfMatch(item) || visibleKids(item).some(subtreeMatch)
      const visible = scopedRoots.filter((item) => filter.includes(item.status) && subtreeMatch(item))
      const dropTarget = filter.length === 1 ? filter[0] : null
      const shown = visible.slice(0, limit)
      const hasMore = visible.length > shown.length
      const loadMore = () => {
        if (hasMore) setLimit((current) => Math.min(current + PAGE, visible.length))
      }
      const allVisibleChecked = visible.length > 0 && visible.every((item) => checked.includes(item.id))
      const toggleAllVisible = () => {
        const ids = visible.map((item) => item.id)
        setChecked((prev) => (ids.every((id) => prev.includes(id)) ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]))
      }

      const dialog = selected ? h('div', {
        className: 'dsh-kanban-overlay',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setSelected(null)
        },
      },
        h('div', { className: 'dsh-kanban-dialog', role: 'dialog', 'aria-modal': true },
          h(Editor, {
            key: editorKey,
            t,
            mode: selected.kind,
            item: editingItem,
            parent: editingItem && editingItem.parentId !== null
              ? items.find((entry) => entry.id === editingItem.parentId) || null
              : null,
            children: editingItem ? (childrenByParent.get(editingItem.id) || []) : [],
            statuses: statusList,
            busy,
            onSave: saveEditor,
            onChildAdd: addChild,
          }),
        ),
      ) : null

      return h('div', { className: 'dsh-kanban-root' },
        h('style', null, CSS),
        h('div', {
          className: 'dsh-kanban-inner',
          onScroll: (event) => {
            const el = event.currentTarget
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 240) loadMore()
          },
        },
          h('div', { className: 'dsh-kanban-page' },
            error ? h('div', { className: 'dsh-kanban-error', role: 'alert' }, error) : null,
            loading && !board ? h('div', { className: 'dsh-kanban-empty' }, t('loading')) : null,
            board && roots.length === 0 ? h('div', { className: 'dsh-kanban-empty' }, t('header.empty')) : null,
            board ? renderFilters() : null,
            board ? h('div', {
              className: 'dsh-kanban-list',
              ...(dropTarget ? dropProps(dropTarget) : {}),
            },
              visible.length === 0
                ? h('div', { className: 'dsh-kanban-empty' }, needle || filter.length < STATUSES.length || (!showSuspended && suspendedCount > 0) ? t('filter.empty') : t('column.empty'))
                : shown.map(renderNode),
              hasMore
                ? h('div', { className: 'dsh-kanban-more' }, t('list.more').replace('{shown}', String(shown.length)).replace('{total}', String(visible.length)))
                : null,
            ) : null,
          ),
        ),
        dialog && ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined'
          ? ReactDOM.createPortal(dialog, document.body)
          : dialog,
      )
    }

    function KanbanSettings(props) {
      const { t, call } = props
      const [statuses, setStatuses] = React.useState(null)
      const [error, setError] = React.useState(null)
      const [busy, setBusy] = React.useState(false)
      const [saved, setSaved] = React.useState(false)
      const [dragIndex, setDragIndex] = React.useState(null)
      const [overIndex, setOverIndex] = React.useState(null)

      React.useEffect(() => {
        let alive = true
        call('statuses').then((result) => {
          if (!alive) return
          if (result && result.ok) setStatuses(result.value.statuses)
          else setError(t('error.generic'))
        }).catch(() => {
          if (alive) setError(t('error.generic'))
        })
        return () => { alive = false }
      }, [])

      const update = (index, patch) => {
        setSaved(false)
        setStatuses((prev) => prev.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))
      }

      const reorder = (from, to) => {
        if (from === to) return
        setSaved(false)
        setStatuses((prev) => {
          const next = prev.slice()
          const [entry] = next.splice(from, 1)
          next.splice(to, 0, entry)
          return next
        })
      }

      const save = async () => {
        if (!statuses) return
        setBusy(true)
        setError(null)
        try {
          const result = await call('statuses_save', { statuses })
          if (result && result.ok) {
            setStatuses(result.value.statuses)
            setSaved(true)
          } else {
            setError(t('error.generic'))
          }
        } catch {
          setError(t('error.generic'))
        } finally {
          setBusy(false)
        }
      }

      if (!statuses) {
        return h('div', { className: 'dsh-kanban-settings' },
          h('style', null, CSS),
          error
            ? h('div', { className: 'dsh-kanban-error', role: 'alert' }, error)
            : h('div', { className: 'dsh-kanban-empty' }, t('loading')),
        )
      }

      return h('div', { className: 'dsh-kanban-settings' },
        h('style', null, CSS),
        h('div', { className: 'dsh-kanban-settings-title' }, t('settings.statuses')),
        h('div', { className: 'dsh-kanban-settings-hint' }, t('settings.hint')),
        h('div', { className: 'dsh-kanban-settings-list' },
          statuses.map((entry, index) => h('div', {
            key: entry.key,
            className: 'dsh-kanban-settings-row'
              + (dragIndex === index ? ' dsh-kanban-settings-row-dragging' : '')
              + (overIndex === index && dragIndex !== index ? ' dsh-kanban-settings-row-over' : ''),
            onDragOver: (event) => {
              event.preventDefault()
              event.dataTransfer.dropEffect = 'move'
              setOverIndex(index)
            },
            onDrop: (event) => {
              event.preventDefault()
              if (dragIndex !== null) reorder(dragIndex, index)
              setDragIndex(null)
              setOverIndex(null)
            },
          },
            h('span', {
              className: 'dsh-kanban-settings-grip',
              'aria-hidden': true,
              draggable: !busy,
              onDragStart: (event) => {
                setDragIndex(index)
                event.dataTransfer.effectAllowed = 'move'
                if (typeof event.dataTransfer.setData === 'function') event.dataTransfer.setData('text/plain', entry.key)
              },
              onDragEnd: () => {
                setDragIndex(null)
                setOverIndex(null)
              },
            }, '⋮⋮'),
            h('span', { className: 'dsh-kanban-dot', style: { '--dsh-kanban-status-color': entry.color } }),
            h('input', {
              className: 'dsh-kanban-input dsh-kanban-settings-name',
              type: 'text',
              value: entry.label,
              maxLength: 40,
              'aria-label': t('settings.name'),
              disabled: busy,
              onChange: (event) => update(index, { label: event.target.value }),
            }),
            h('input', {
              className: 'dsh-kanban-settings-color',
              type: 'color',
              value: /^#[0-9a-fA-F]{6}$/.test(entry.color) ? entry.color : '#9ca3af',
              'aria-label': t('settings.color'),
              disabled: busy,
              onChange: (event) => update(index, { color: event.target.value }),
            }),
          )),
        ),
        error ? h('div', { className: 'dsh-kanban-error', role: 'alert' }, error) : null,
        h('div', { className: 'dsh-kanban-settings-foot' },
          saved ? h('span', { className: 'dsh-kanban-settings-saved' }, t('settings.saved')) : null,
          h('span', { className: 'dsh-kanban-spacer' }),
          h('button', { type: 'button', className: 'dsh-kanban-btn dsh-kanban-btn-primary', disabled: busy, onClick: save }, t('settings.save')),
        ),
      )
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register('kanban', { zh, en }), 'kanban: dictionaries')
      const t = ctx.locale.bind('kanban')
      const connection = ctx.get('connection')
      const rpcCall = (method, payload, signal) => {
        if (!connection || typeof connection.rpc?.call !== 'function') {
          return Promise.resolve({ ok: false, error: { code: 'kanban/unavailable', message: t('error.generic'), details: {} } })
        }
        return connection.rpc.call(CHANNEL, method, payload || {}, signal)
      }
      const call = (sessionId, method, payload, signal) => {
        if (!connection || typeof connection.rpc?.call !== 'function') {
          return Promise.resolve({ ok: false, error: { code: 'kanban/unavailable', message: t('error.generic'), details: {} } })
        }
        return connection.rpc.call(CHANNEL, method, { ...(payload || {}), sessionId }, signal)
      }
      ctx.slots.inject('conversation.view', () => ctx.slots.register({
        name: 'conversation.view',
        id: 'kanban',
        order: 50,
        locale: 'kanban',
        label: () => t('view.label'),
        inject: (sessionId) => ({
          call: (method, payload, signal) => call(sessionId, method, payload, signal),
        }),
      }, KanbanView))
      ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: 'dsh-kanban',
        locale: 'kanban',
        inject: () => ({
          call: (method, payload, signal) => rpcCall(method, payload, signal),
        }),
      }, KanbanSettings))
    }

    return { inject: ['slots', 'locale', 'connection'], apply }
  },
})

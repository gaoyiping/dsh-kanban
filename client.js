window.__ModuleLoader__.load({
  id: 'dsh-kanban',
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

    // 界面仅中文：两个基线 locale 指向同一份中文词典，英文等其它语言环境下也显示中文。
    const zh = {
      'view.label': '项目看板',
      'header.add': '新建条目',
      'header.empty': '这个工作区还没有条目，点「新建条目」添加第一条。',
      'status.decide': '待拍板',
      'status.todo': '待立项',
      'status.doing': '进行中',
      'status.review': '待验收',
      'status.done': '已完成',
      'settings.statuses': '状态',
      'settings.name': '名称',
      'settings.color': '颜色',
      'settings.save': '保存',
      'settings.saved': '已保存',
      'settings.hint': '名称、顺序和颜色只影响显示；批量变更和 agent 工具仍按这五个状态工作。',
      'column.empty': '暂无',
      'card.open': '点击编辑',
      'field.title': '标题',
      'field.status': '状态',
      'field.flag': '处置标记',
      'field.shared': '全局共享',
      'flag.none': '无',
      'flag.pause': '暂缓',
      'flag.shelve': '搁置',
      'flag.reject': '不做',
      'shared.badge': '共享',
      'shared.hint': '打开后这条在所有工作区可见，子任务跟着一起可见',
      'shared.inherit': '子任务跟随父任务的共享设置，不单独开关',
      'field.parent': '父任务',
      'parent.root': '无（顶层任务）',
      'show.suspended': '显示已挂起',
      'tree.toggle': '展开/收起子任务',
      'field.note': '内容',
      'field.subtasks': '子任务',
      'field.decisions': '决策历史',
      'filter.label': '按状态筛选（可多选）',
      'filter.trigger': '筛选',
      'filter.many': '多项',
      'filter.single': '单项',
      'filter.all': '全部',
      'filter.none': '未选',
      'filter.search': '搜索标题、内容',
      'filter.empty': '没有匹配的条目',
      'list.more': '已显示 {shown} / {total} 条，继续下滑加载更多',
      'batch.moveTo': '变更为',
      'batch.delete': '删除所选',
      'batch.confirmDelete': '确定删除所选的 {n} 条吗？删除后不可恢复。',
      'batch.toggle': '批量操作',
      'batch.cancel': '退出批量',
      'io.import': '导入',
      'io.export': '导出',
      'io.conflictTitle': '导入冲突',
      'io.localItem': '本地条目',
      'io.importItem': '导入条目',
      'io.localTime': '本地修改',
      'io.importTime': '导入修改',
      'io.overwrite': '覆盖',
      'io.ignore': '忽略',
      'io.conflictHint': '按内部唯一标识（不是卡片 #编号）识别到同一分支，本地条目可能在其它工作区或已共享。覆盖会删除原条目及其子任务/决策并移到当前工作区，不可恢复；忽略则保持本地不变。',
      'io.overwriteFailed': '覆盖失败',
      'io.exportFailed': '导出失败',
      'io.invalidFile': '文件格式无效',
      'placeholder.title': '一句话说明这条要做什么',
      'placeholder.note': '当前进度、卡点、下一步',
      'placeholder.subtask': '子任务标题，回车添加',
      'action.addSubtask': '添加',
      'subtask.label': '子任务',
      'error.generic': '操作失败',
      'error.titleRequired': '标题不能为空',
      'loading': '加载中…',
      'view.emptySubtasks': '暂无子任务',
    }

    const CSS = `
.dsh-kanban-root { isolation: isolate; box-sizing: border-box; height: calc(var(--dsh-conversation-viewport-height, 100dvh) - var(--dsh-composer-height, 152px) - 8px); min-height: 0; padding-bottom: 8px; color: var(--dsw-alias-label-primary); font: var(--dsw-font-xxs-12, 12px/1.5 system-ui, sans-serif); display: flex; flex-direction: column; overflow: hidden; }
.dsh-kanban-inner { flex: 1; min-height: 0; overflow: auto; padding: 16px 16px 20px; display: flex; flex-direction: column; }
.dsh-kanban-page { width: 100%; max-width: var(--dsh-chat-content-width, 880px); margin: 0 auto; box-sizing: border-box; display: flex; flex-direction: column; gap: 20px; }
.dsh-kanban-sub { color: var(--dsw-alias-label-tertiary); font-size: 11px; }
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
.dsh-kanban-btn:focus-visible, .dsh-kanban-card:focus-visible, .dsh-kanban-input:focus-visible, .dsh-kanban-textarea:focus-visible, .dsh-kanban-select:focus-visible, .dsh-kanban-search:focus-visible, .dsh-kanban-switch:focus-visible { outline: 2px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 60%, transparent); outline-offset: 1px; }
.dsh-kanban-dot { width: 7px; height: 7px; border-radius: 50%; flex: none; background: var(--dsh-kanban-status-color, var(--dsw-alias-label-tertiary)); }
.dsh-kanban-badge { display: inline-flex; align-items: center; gap: 5px; font-size: 11px; line-height: 18px; padding: 0 8px; border-radius: 999px; border: 0.5px solid color-mix(in srgb, var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)) 30%, transparent); background: color-mix(in srgb, var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)) 12%, transparent); color: var(--dsh-kanban-status-color, var(--dsw-alias-label-secondary)); white-space: nowrap; flex: none; }
.dsh-kanban-shared { display: inline-flex; align-items: center; font-size: 11px; font-weight: 600; line-height: 18px; padding: 0 8px; border-radius: 999px; border: 0.5px solid color-mix(in srgb, var(--dsw-alias-state-business-primary) 30%, transparent); background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 12%, transparent); color: var(--dsw-alias-state-business-primary); white-space: nowrap; flex: none; }
.dsh-kanban-filters { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 10px 12px; background: var(--dsw-alias-bg-layer-1); border: 0.5px solid var(--dsw-alias-border-l1); border-radius: 12px; }
.dsh-kanban-filter-wrap { position: relative; display: inline-flex; }
.dsh-kanban-filter-btn { display: inline-flex; align-items: center; gap: 6px; }
.dsh-kanban-filter-btn .dsh-kanban-filter-title { color: var(--dsw-alias-label-secondary); font-size: 12px; font-weight: 400; }
.dsh-kanban-filter-value { color: var(--dsw-alias-label-primary); max-width: 220px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dsh-kanban-filter-caret { color: var(--dsw-alias-label-tertiary); font-size: 10px; }
.dsh-kanban-filter-panel { position: absolute; top: calc(100% + 4px); left: 0; z-index: 20; min-width: 200px; padding: 4px; display: flex; flex-direction: column; gap: 0; background: var(--dsw-menu-surface-fill, var(--dsw-alias-bg-layer-2)); backdrop-filter: var(--dsw-menu-backdrop-filter, none); border: 0; border-radius: var(--dsw-radius-md, 12px); box-shadow: var(--dsw-elevation-prominent, 0 6px 20px rgba(0, 0, 0, 0.25)); }
.dsh-kanban-filter-item { display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 8px; border-radius: var(--dsw-radius-sm, 8px); cursor: pointer; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }
.dsh-kanban-filter-item:hover { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-3)); }
.dsh-kanban-filter-item input { margin: 0; flex: none; }
.dsh-kanban-filter-name { flex: 1; white-space: nowrap; }
.dsh-kanban-filter-count { color: var(--dsw-alias-label-tertiary); font-size: 12px; font-variant-numeric: tabular-nums; }
.dsh-kanban-flag { display: inline-flex; align-items: center; font-size: 11px; font-weight: 600; line-height: 18px; padding: 0 6px; border-radius: 5px; flex: none; color: var(--dsw-alias-label-secondary); background: color-mix(in srgb, var(--dsw-alias-label-secondary) 12%, transparent); white-space: nowrap; }
.dsh-kanban-flag-pause { color: var(--dsw-alias-state-warn-primary, var(--dsw-alias-state-warn-label)); background: color-mix(in srgb, var(--dsw-alias-state-warn-primary, #d97706) 14%, transparent); }
.dsh-kanban-flag-shelve { color: var(--dsw-alias-label-secondary); }
.dsh-kanban-flag-reject { color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 14%, transparent); }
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
.dsh-kanban-empty { padding: 16px 8px; text-align: center; color: var(--dsw-alias-label-tertiary); }
.dsh-kanban-overlay { position: fixed; inset: 0; z-index: 2147483000; background: var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.45)); backdrop-filter: var(--dsw-mask-blur, none); display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box; }
.dsh-kanban-dialog { width: min(950px, 100%); max-height: min(92vh, 1025px); overflow: hidden; background: var(--dsw-alias-bg-layer-2); border: 0; border-radius: var(--dsw-radius-xl, 20px); padding: 0; box-sizing: border-box; box-shadow: var(--dsw-elevation-prominent, 0 16px 48px rgba(0, 0, 0, 0.4)); display: flex; flex-direction: column; color: var(--dsw-alias-label-primary); font: var(--dsw-font-xxs-12, 12px/1.5 system-ui, sans-serif); }
.dsh-kanban-conflict { width: min(420px, 100%); }
.dsh-kanban-conflict-body { flex: 1; min-height: 0; overflow: auto; display: flex; flex-direction: column; gap: 8px; padding: 16px; }
.dsh-kanban-conflict-title { font-size: 14px; font-weight: 600; }
.dsh-kanban-conflict-item { font-weight: 600; overflow-wrap: anywhere; }
.dsh-kanban-conflict-actions { justify-content: flex-end; margin-top: 4px; }
.dsh-kanban-editor { display: flex; flex-direction: column; flex: 1; min-height: 0; }
.dsh-kanban-dialog-scroll { flex: 1; min-height: 0; overflow: auto; padding: 12px 16px; display: flex; flex-direction: column; gap: 10px; }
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
.dsh-kanban-switch-row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.dsh-kanban-switch { position: relative; display: inline-flex; align-items: center; box-sizing: border-box; width: 34px; height: 24px; padding: 0; flex: none; border-radius: 999px; border: 0.5px solid var(--dsw-alias-border-l2); background: var(--dsw-alias-bg-layer-2); cursor: pointer; transition: background 0.15s, border-color 0.15s; }
.dsh-kanban-switch:disabled { opacity: 0.5; cursor: default; }
.dsh-kanban-switch::after { content: ''; position: absolute; top: 50%; left: 3px; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-tertiary); transform: translateY(-50%); transition: transform 0.15s, background 0.15s; }
.dsh-kanban-switch[aria-checked="true"] { background: color-mix(in srgb, var(--dsw-alias-state-business-primary) 18%, transparent); border-color: color-mix(in srgb, var(--dsw-alias-state-business-primary) 50%, transparent); }
.dsh-kanban-switch[aria-checked="true"]::after { transform: translate(12px, -50%); background: var(--dsw-alias-state-business-primary); }
.dsh-kanban-input, .dsh-kanban-textarea, .dsh-kanban-select { box-sizing: border-box; width: 100%; font: inherit; color: var(--dsw-alias-label-primary); background: var(--dsw-alias-bg-base); border: 0.5px solid var(--dsw-alias-border-l2); border-radius: 8px; padding: 6px 8px; transition: border-color 0.15s; }
.dsh-kanban-input:focus, .dsh-kanban-textarea:focus, .dsh-kanban-select:focus { border-color: var(--dsw-alias-brand-primary); outline: none; }
.dsh-kanban-select { width: 100%; min-width: 0; }
.dsh-kanban-textarea { min-height: 72px; resize: vertical; }
.dsh-kanban-subtasks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-subtask { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); }
.dsh-kanban-subtask-title { flex: 1; overflow-wrap: anywhere; }
.dsh-kanban-subtask-done { color: var(--dsw-alias-label-tertiary); text-decoration: line-through; }
.dsh-kanban-parent { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; }
.dsh-kanban-decisions { display: flex; flex-direction: column; gap: 6px; margin-top: 4px; }
.dsh-kanban-decision-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.dsh-kanban-decision { padding: 6px 10px; border-radius: 8px; background: var(--dsw-alias-bg-layer-2); border-left: 3px solid var(--dsw-alias-state-success-primary, #22c55e); }
.dsh-kanban-decision-text { overflow-wrap: anywhere; white-space: pre-wrap; }
.dsh-kanban-decision-qa { color: var(--dsw-alias-label-secondary); font-size: 11px; overflow-wrap: anywhere; white-space: pre-wrap; margin-top: 2px; }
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

    function formatDateTime(ts) {
      if (!Number.isFinite(ts) || ts <= 0) return ''
      const d = new Date(ts)
      const pad = (n) => String(n).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    }

    function Editor(props) {
      const { t, mode, item, parent, children, statuses, busy, onSave, onChildAdd, onExport } = props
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
      const [shared, setShared] = React.useState(item ? Boolean(item.shared) : false)
      const [note, setNote] = React.useState(item ? item.note : '')
      const [newChild, setNewChild] = React.useState('')
      const [localError, setLocalError] = React.useState(null)
      const creatingRef = React.useRef(false)

      React.useEffect(() => {
        if (!item) return
        setStatus(item.status)
        setFlag(item.flag || '')
        setShared(Boolean(item.shared))
      }, [item ? item.status : null, item ? item.flag : null, item ? item.shared : null])

      const commit = async (patch) => {
        const draft = { mode, item, title, status, note, flag, shared, ...patch }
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
            h('div', { className: 'dsh-kanban-field dsh-kanban-field-wide' },
              h('span', { className: 'dsh-kanban-section-title' }, t('field.shared')),
              (!item || item.parentId === null)
                ? h('div', { className: 'dsh-kanban-switch-row' },
                    h('button', {
                      type: 'button',
                      role: 'switch',
                      className: 'dsh-kanban-switch',
                      'aria-checked': shared,
                      'aria-label': t('field.shared'),
                      'aria-describedby': 'dsh-kanban-shared-hint',
                      disabled: busy,
                      // 阻止 mousedown 默认行为，避免点开关时标题先失焦触发保存（新建会提前以 shared=false 创建）。
                      onMouseDown: (event) => event.preventDefault(),
                      onClick: async () => {
                        const next = !shared
                        setShared(next)
                        // 新建：只记状态，待标题失焦/回车创建时带上 shared；编辑：立即保存，失败回滚。
                        if (mode === 'new') return
                        const saved = await commit({ shared: next })
                        if (saved === false) setShared(!next)
                      },
                    }),
                    h('span', { className: 'dsh-kanban-sub', id: 'dsh-kanban-shared-hint' }, t('shared.hint')),
                  )
                : h('div', { className: 'dsh-kanban-sub' }, t('shared.inherit')),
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
          item ? h('div', { className: 'dsh-kanban-row' },
            h('span', { className: 'dsh-kanban-spacer' }),
            h('button', {
              type: 'button',
              className: 'dsh-kanban-btn',
              disabled: busy,
              onMouseDown: (event) => event.preventDefault(),
              onClick: async () => {
                await commit()
                const err = onExport ? await onExport(item) : null
                if (err) setLocalError(err)
              },
            }, t('io.export')),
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
      const [conflict, setConflict] = React.useState(null)
      const [conflictError, setConflictError] = React.useState(null)
      const importInputRef = React.useRef(null)
      const ignoreBtnRef = React.useRef(null)
      const sessionIdRef = React.useRef(sessionId)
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
        sessionIdRef.current = sessionId
        setLoading(true)
        setSelected(null)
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
        setConflict(null)
        setConflictError(null)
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
        if (!conflict) return undefined
        const onKey = (event) => {
          if (event.key === 'Escape') setConflict(null)
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
      }, [conflict])

      React.useEffect(() => {
        if (conflict && ignoreBtnRef.current) ignoreBtnRef.current.focus()
      }, [conflict])

      React.useEffect(() => {
        setLimit(PAGE)
      }, [filter, query])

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
          const value = await run('add', { title, status: draft.status, note: draft.note, flag: draft.flag || '', shared: Boolean(draft.shared) })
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
        if (saved && Boolean(draft.shared) !== Boolean(item.shared)) {
          saved = Boolean(await run('update', { id: item.id, shared: Boolean(draft.shared) }))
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

      const importFile = async (event) => {
        const input = event.target
        const file = input.files && input.files[0]
        if (!file) return
        const sid = sessionIdRef.current
        try {
          const text = await file.text()
          if (sid !== sessionIdRef.current) return
          let board
          try {
            board = JSON.parse(text.replace(/^\uFEFF/, ''))
          } catch {
            showError(t('io.invalidFile'))
            return
          }
          const value = await run('import', { board })
          if (sid !== sessionIdRef.current) return
          if (value && value.conflict) {
            setConflictError(null)
            setConflict({ board, local: value.local || {}, imported: value.imported || {} })
          }
        } catch (caught) {
          if (sid === sessionIdRef.current) showError(caught)
        } finally {
          input.value = ''
        }
      }

      const resolveConflict = async (overwrite) => {
        const current = conflict
        if (!current) return
        if (!overwrite) {
          setConflict(null)
          setConflictError(null)
          return
        }
        const value = await run('import', { board: current.board, overwrite: true })
        if (value) {
          setConflict(null)
          setConflictError(null)
        } else {
          setConflictError(t('io.overwriteFailed'))
        }
      }

      const exportItem = async (target) => {
        if (!target) return t('io.exportFailed')
        const value = await run('export', { id: target.id })
        if (!value || !value.board) return t('io.exportFailed')
        const safe = String(target.title || '')
          .replace(/[\\/:*?"<>|]+/g, '-')
          .replace(/\s+/g, ' ')
          .replace(/^[.\s]+|[.\s]+$/g, '')
          .slice(0, 60)
        const blob = new Blob([JSON.stringify(value.board, null, 2)], { type: 'application/json' })
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = 'kanban-' + (safe || String(target.id)) + '.json'
        link.style.display = 'none'
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        return null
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
      const ids = new Set(items.map((item) => item.id))
      const roots = items.filter((item) => item.parentId === null || !ids.has(item.parentId))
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

      const renderCard = (item, shared) => {
        const kids = visibleKids(item)
        const searchOpen = Boolean(needle) && !selfMatch(item)
        const isOpen = expanded.has(item.id) || searchOpen
        return h('div', {
          key: item.id,
          className: 'dsh-kanban-card' + (checked.includes(item.id) ? ' dsh-kanban-card-checked' : ''),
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
            shared ? h('span', { className: 'dsh-kanban-shared' }, t('shared.badge')) : null,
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
            }, `${isOpen ? '▾' : '▸'} ${t('subtask.label')} ${item.subtaskDone}/${item.subtaskTotal}`) : null,
            h('span', { className: 'dsh-kanban-card-date' }, formatTime(item.updatedAt)),
          ),
          item.note ? h('div', { className: 'dsh-kanban-card-note' }, item.note) : null,
        )
      }

      const renderNode = (item, inheritedShared) => {
        const effShared = Boolean(item.shared) || Boolean(inheritedShared)
        const kids = visibleKids(item)
        const searchOpen = Boolean(needle) && !selfMatch(item)
        const childList = needle && !selfMatch(item) ? kids.filter(subtreeMatch) : kids
        return h('div', { key: item.id, className: 'dsh-kanban-node' },
          renderCard(item, effShared),
          (expanded.has(item.id) || searchOpen) && childList.length > 0
            ? h('div', { className: 'dsh-kanban-children' }, childList.map((child) => renderNode(child, effShared)))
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
          h('button', {
            key: 'import',
            type: 'button',
            className: 'dsh-kanban-btn',
            disabled: busy,
            onClick: () => { if (importInputRef.current) importInputRef.current.click() },
          }, t('io.import')),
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
      const shown = visible.slice(0, limit)
      const hasMore = visible.length > shown.length
      const loadMore = () => {
        if (hasMore) setLimit((current) => Math.min(current + PAGE, visible.length))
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
            onExport: exportItem,
          }),
        ),
      ) : null

      const conflictDialog = conflict ? h('div', {
        className: 'dsh-kanban-overlay',
        onMouseDown: (event) => {
          if (event.target === event.currentTarget) setConflict(null)
        },
      },
        h('div', {
          className: 'dsh-kanban-dialog dsh-kanban-conflict',
          role: 'dialog',
          'aria-modal': true,
          'aria-label': t('io.conflictTitle'),
        },
          h('div', { className: 'dsh-kanban-conflict-body' },
            h('div', { className: 'dsh-kanban-conflict-title' }, t('io.conflictTitle')),
            h('div', { className: 'dsh-kanban-sub' }, t('io.conflictHint')),
            h('div', { className: 'dsh-kanban-conflict-item' }, t('io.localItem') + '：' + (conflict.local && conflict.local.title ? conflict.local.title : '')),
            h('div', { className: 'dsh-kanban-sub' }, t('io.localTime') + '：' + formatDateTime(conflict.local && conflict.local.updatedAt)),
            h('div', { className: 'dsh-kanban-conflict-item' }, t('io.importItem') + '：' + (conflict.imported && conflict.imported.title ? conflict.imported.title : '')),
            h('div', { className: 'dsh-kanban-sub' }, t('io.importTime') + '：' + formatDateTime(conflict.imported && conflict.imported.updatedAt)),
            conflictError ? h('div', { className: 'dsh-kanban-error', role: 'alert' }, conflictError) : null,
            h('div', { className: 'dsh-kanban-row dsh-kanban-conflict-actions' },
              h('button', {
                type: 'button',
                className: 'dsh-kanban-btn dsh-kanban-btn-danger',
                disabled: busy,
                onClick: () => resolveConflict(true),
              }, t('io.overwrite')),
              h('button', {
                type: 'button',
                ref: ignoreBtnRef,
                className: 'dsh-kanban-btn',
                disabled: busy,
                onClick: () => resolveConflict(false),
              }, t('io.ignore')),
            ),
          ),
        ),
      ) : null

      return h('div', { className: 'dsh-kanban-root' },
        h('style', null, CSS),
        h('input', {
          ref: importInputRef,
          type: 'file',
          accept: 'application/json,.json',
          style: { display: 'none' },
          'aria-hidden': true,
          tabIndex: -1,
          onChange: importFile,
        }),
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
            board ? h('div', { className: 'dsh-kanban-list' },
              visible.length === 0
                ? h('div', { className: 'dsh-kanban-empty' }, needle || filter.length < STATUSES.length || (!showSuspended && suspendedCount > 0) ? t('filter.empty') : t('column.empty'))
                : shown.map((item) => renderNode(item, false)),
              hasMore
                ? h('div', { className: 'dsh-kanban-more' }, t('list.more').replace('{shown}', String(shown.length)).replace('{total}', String(visible.length)))
                : null,
            ) : null,
          ),
        ),
        dialog && ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined'
          ? ReactDOM.createPortal(dialog, document.body)
          : dialog,
        conflictDialog && ReactDOM && typeof ReactDOM.createPortal === 'function' && typeof document !== 'undefined'
          ? ReactDOM.createPortal(conflictDialog, document.body)
          : conflictDialog,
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
      ctx.effect(() => ctx.locale.register('kanban', { zh, en: zh }), 'kanban: dictionaries')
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

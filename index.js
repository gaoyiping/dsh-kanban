/** Host half of the Kanban bundle: one local SQLite board per workspace, an agent tool, a runtime-context summary, and the Client RPC channel. */
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import path from 'node:path'

export const name = 'kanban'
export const inject = ['tools', 'systemPrompt', 'sessions']

const CHANNEL = '/kanban'
const STATUSES = ['decide', 'todo', 'doing', 'review', 'done']
const STATUS_DEFAULTS = [
  { key: 'decide', label: '待拍板', color: '#d97706' },
  { key: 'todo', label: '待立项', color: '#9ca3af' },
  { key: 'doing', label: '进行中', color: '#3b82f6' },
  { key: 'review', label: '待验收', color: '#a855f7' },
  { key: 'done', label: '已完成', color: '#22c55e' },
]
const FLAGS = ['pause', 'shelve', 'reject']
const FLAG_LABELS = { pause: '暂缓', shelve: '搁置', reject: '不做' }
const SUSPENDED_FLAGS = ['pause', 'shelve']
const SCHEMA_VERSION = 4
const MAX_NOTE_SUMMARY = 240
const MAX_DECIDE_LINES = 12

function itemsTableSql(tableName) {
  return `CREATE TABLE IF NOT EXISTS ${tableName} (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  domain_key TEXT NOT NULL REFERENCES domains(domain_key) ON DELETE CASCADE,
  uid TEXT,
  parent_id INTEGER REFERENCES items(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('decide','todo','doing','review','done')),
  flag TEXT CHECK (flag IS NULL OR flag IN ('pause','shelve','reject')),
  shared INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  position REAL NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  closed_at INTEGER
)`
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS domains (
  domain_key TEXT PRIMARY KEY,
  workspace_path TEXT NOT NULL,
  title TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
${itemsTableSql('items')};
CREATE INDEX IF NOT EXISTS items_domain_status ON items(domain_key, status);
CREATE INDEX IF NOT EXISTS items_parent ON items(parent_id, position);
CREATE UNIQUE INDEX IF NOT EXISTS items_uid ON items(uid);
CREATE TABLE IF NOT EXISTS decisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  domain_key TEXT NOT NULL,
  question TEXT NOT NULL DEFAULT '',
  answer TEXT NOT NULL DEFAULT '',
  decision TEXT NOT NULL,
  session_id TEXT,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS decisions_item ON decisions(item_id, created_at);
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`

class KanbanError extends Error {
  constructor(code, message) {
    super(message)
    this.code = code
  }
}

function defaultDbPath() {
  const home = process.env.DSH_HOME || path.join(homedir(), '.dsh')
  return path.join(home, 'kanban', 'kanban.db')
}

function normalizeDir(dir) {
  let resolved = path.resolve(String(dir)).replace(/[\\/]+$/, '')
  if (resolved === '') resolved = path.parse(path.resolve(String(dir))).root
  return process.platform === 'win32' ? resolved.toLowerCase() : resolved
}

function displayDir(dir) {
  return path.resolve(String(dir))
}

function oneLine(text, limit) {
  const value = String(text ?? '').replace(/\s+/g, ' ').trim()
  return value.length > limit ? `${value.slice(0, limit)}…` : value
}

function formatTime(ts) {
  if (!Number.isFinite(ts) || ts <= 0) return ''
  const d = new Date(ts)
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function tableExists(db, name) {
  return Boolean(db.prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))
}

function tableColumns(db, name) {
  return db.prepare(`PRAGMA table_info(${name})`).all().map((row) => row.name)
}

function backupBeforeMigration(db, dbPath) {
  if (typeof dbPath !== 'string' || dbPath === '' || dbPath === ':memory:') return null
  const backupPath = `${path.resolve(dbPath)}.pre-v${SCHEMA_VERSION}.bak`
  if (existsSync(backupPath)) return backupPath
  db.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`)
  return backupPath
}

function rebuildItemsTable(db) {
  db.exec('DROP TABLE IF EXISTS items_new')
  db.exec(itemsTableSql('items_new'))
  db.exec(`INSERT INTO items_new (id, domain_key, parent_id, title, status, flag, note, position, created_at, updated_at, closed_at, shared)
    SELECT id, domain_key, NULL, title,
      CASE WHEN status = 'backlog' THEN 'todo' WHEN status IN ('decide','todo','doing','review','done') THEN status ELSE 'todo' END,
      NULL, note, position, created_at, updated_at, closed_at, 0
    FROM items`)
  db.exec('DROP TABLE items')
  db.exec('ALTER TABLE items_new RENAME TO items')
  db.exec('CREATE INDEX IF NOT EXISTS items_domain_status ON items(domain_key, status)')
  db.exec('CREATE INDEX IF NOT EXISTS items_parent ON items(parent_id, position)')
}

function migrateSubtasks(db) {
  db.exec(`INSERT INTO items (domain_key, parent_id, title, status, flag, note, position, created_at, updated_at, closed_at)
    SELECT s.domain_key,
      CASE WHEN p.id IS NULL THEN NULL ELSE s.item_id END,
      s.title,
      CASE WHEN s.done != 0 THEN 'done' ELSE 'todo' END,
      NULL, '', s.position, s.created_at, s.updated_at,
      CASE WHEN s.done != 0 THEN COALESCE(s.done_at, s.updated_at) ELSE NULL END
    FROM subtasks s
    LEFT JOIN items p ON p.id = s.item_id AND p.domain_key = s.domain_key
    ORDER BY s.item_id, s.position, s.id`)
}

function backfillItemUids(db) {
  const rows = db.prepare('SELECT id FROM items WHERE uid IS NULL').all()
  const update = db.prepare('UPDATE items SET uid = ? WHERE id = ?')
  for (const row of rows) update.run(randomUUID(), Number(row.id))
}

function migrateStatusesSetting(db) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('statuses')
  if (!row) return
  let parsed
  try { parsed = JSON.parse(row.value) } catch { return }
  if (!Array.isArray(parsed)) return
  const defaults = new Map(STATUS_DEFAULTS.map((entry) => [entry.key, entry]))
  const custom = new Map()
  const order = []
  for (const entry of parsed) {
    if (!entry || typeof entry !== 'object') continue
    if (!defaults.has(entry.key) || order.includes(entry.key)) continue
    const fallback = defaults.get(entry.key)
    order.push(entry.key)
    custom.set(entry.key, {
      key: entry.key,
      label: cleanStatusLabel(entry.label, fallback.label),
      color: cleanStatusColor(entry.color, fallback.color),
    })
  }
  if (!order.includes('todo')) {
    const at = order.indexOf('decide')
    if (at >= 0) order.splice(at + 1, 0, 'todo')
    else order.unshift('todo')
  }
  if (!order.includes('review')) {
    const at = order.indexOf('done')
    if (at >= 0) order.splice(at, 0, 'review')
    else order.push('review')
  }
  for (const entry of STATUS_DEFAULTS) {
    if (!order.includes(entry.key)) order.push(entry.key)
  }
  const statuses = order.map((key) => custom.get(key) ?? { ...defaults.get(key) })
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run('statuses', JSON.stringify(statuses))
}

function migrate(db, dbPath) {
  const version = Number(db.prepare('PRAGMA user_version').get()?.user_version ?? 0)
  if (!tableExists(db, 'items')) {
    db.exec(SCHEMA)
    db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
    return
  }
  const columns = tableColumns(db, 'items')
  const itemsSql = String(db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'items'").get()?.sql ?? '')
  const needsRebuild = !columns.includes('parent_id') || !columns.includes('flag') || columns.includes('priority')
    || itemsSql.includes("'backlog'") || !itemsSql.includes("'review'")
  const needsShared = !columns.includes('shared')
  const needsUid = !columns.includes('uid')
  const hasSubtasks = tableExists(db, 'subtasks')
  if (!needsRebuild && !needsShared && !needsUid && !hasSubtasks && version >= SCHEMA_VERSION) {
    db.exec(SCHEMA)
    return
  }
  backupBeforeMigration(db, dbPath)
  db.exec('PRAGMA foreign_keys = OFF')
  try {
    withTransaction(db, () => {
      if (needsRebuild) rebuildItemsTable(db)
      if (hasSubtasks) {
        migrateSubtasks(db)
        db.exec('DROP TABLE subtasks')
      }
      // v2 库已有 parent_id/flag、仅缺 shared：用 ALTER 补列，保留任务树与处置标记，
      // 不走 rebuildItemsTable（那是为缺这两列的 v1 写的，会把它们置 NULL）。
      if (!tableColumns(db, 'items').includes('shared')) {
        db.exec('ALTER TABLE items ADD COLUMN shared INTEGER NOT NULL DEFAULT 0')
      }
      // v3 库已有 parent_id/flag/shared，仅缺 uid：同样用 ALTER 补列并逐行补随机 UUID，
      // 绝不重建（重建会把 parent_id/flag 置空）。唯一索引由下方 SCHEMA 创建。
      if (!tableColumns(db, 'items').includes('uid')) {
        db.exec('ALTER TABLE items ADD COLUMN uid TEXT')
      }
      backfillItemUids(db)
      migrateStatusesSetting(db)
      db.exec(SCHEMA)
      db.exec(`PRAGMA user_version = ${SCHEMA_VERSION}`)
    })
  } finally {
    db.exec('PRAGMA foreign_keys = ON')
  }
}

function openDb(dbPath) {
  mkdirSync(path.dirname(dbPath), { recursive: true })
  const db = new DatabaseSync(dbPath)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec('PRAGMA busy_timeout = 5000')
  migrate(db, dbPath)
  return db
}

function withTransaction(db, fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = fn()
    db.exec('COMMIT')
    return result
  } catch (error) {
    try { db.exec('ROLLBACK') } catch {}
    throw error
  }
}

function normalizeStatus(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  if (!STATUSES.includes(value)) throw new KanbanError('kanban/bad-request', `未知状态：${String(value)}`)
  return value
}

function normalizeFlag(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  if (!FLAGS.includes(value)) throw new KanbanError('kanban/bad-request', `未知处置标记：${String(value)}`)
  return value
}

function isSuspendedFlag(flag) {
  return SUSPENDED_FLAGS.includes(flag)
}

function flagLabel(flag) {
  return flag ? (FLAG_LABELS[flag] ?? String(flag)) : '无'
}

function cleanStatusLabel(value, fallback) {
  const label = String(value ?? '').trim().slice(0, 40)
  return label === '' ? fallback : label
}

function cleanStatusColor(value, fallback) {
  const color = String(value ?? '').trim()
  return /^#[0-9a-fA-F]{3,8}$/.test(color) ? color : fallback
}

function normalizeStatuses(value) {
  const list = Array.isArray(value) ? value : []
  const defaults = new Map(STATUS_DEFAULTS.map((entry) => [entry.key, entry]))
  const seen = new Set()
  const out = []
  for (const entry of list) {
    if (!entry || typeof entry !== 'object') continue
    const key = STATUSES.includes(entry.key) ? entry.key : null
    if (key === null || seen.has(key)) continue
    seen.add(key)
    const fallback = defaults.get(key)
    out.push({
      key,
      label: cleanStatusLabel(entry.label, fallback.label),
      color: cleanStatusColor(entry.color, fallback.color),
    })
  }
  for (const entry of STATUS_DEFAULTS) {
    if (!seen.has(entry.key)) out.push({ ...entry })
  }
  return out
}

function readStatuses(db) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get('statuses')
  if (!row) return STATUS_DEFAULTS.map((entry) => ({ ...entry }))
  try {
    return normalizeStatuses(JSON.parse(row.value))
  } catch {
    return STATUS_DEFAULTS.map((entry) => ({ ...entry }))
  }
}

function writeStatuses(db, value) {
  const statuses = normalizeStatuses(value)
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run('statuses', JSON.stringify(statuses))
  return statuses
}

function statusLabel(statuses, key) {
  const found = statuses.find((entry) => entry.key === key)
  return found ? found.label : String(key ?? '')
}

function cleanTitle(value) {
  const title = String(value ?? '').trim()
  if (title === '') throw new KanbanError('kanban/bad-request', '标题不能为空')
  return title.slice(0, 300)
}

function cleanNote(value) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, 20000)
}

function requireId(value) {
  const id = Number(value)
  if (!Number.isInteger(id) || id <= 0) throw new KanbanError('kanban/bad-request', '需要有效的条目 id')
  return id
}

function toItem(row) {
  return {
    id: Number(row.id),
    uid: row.uid ?? null,
    parentId: row.parent_id === null || row.parent_id === undefined ? null : Number(row.parent_id),
    title: row.title,
    status: row.status,
    flag: row.flag ?? null,
    shared: Boolean(row.shared),
    note: row.note,
    position: Number(row.position),
    createdAt: Number(row.created_at),
    updatedAt: Number(row.updated_at),
    closedAt: row.closed_at === null || row.closed_at === undefined ? null : Number(row.closed_at),
  }
}

function readDomain(db, domainKey) {
  return db.prepare('SELECT domain_key, workspace_path, title, created_at, updated_at FROM domains WHERE domain_key = ?').get(domainKey)
}

function touchDomain(db, domainKey, workspacePath, title) {
  const at = Date.now()
  const existing = readDomain(db, domainKey)
  if (!existing) {
    db.prepare('INSERT INTO domains (domain_key, workspace_path, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(domainKey, workspacePath, title, at, at)
  } else if (existing.title !== title || existing.workspace_path !== workspacePath) {
    db.prepare('UPDATE domains SET title = ?, workspace_path = ?, updated_at = ? WHERE domain_key = ?')
      .run(title, workspacePath, at, domainKey)
  }
}

const ITEM_COLUMNS = 'id, uid, parent_id, title, status, flag, shared, note, position, created_at, updated_at, closed_at'

function itemRows(db, domainKey) {
  return db.prepare(`WITH RECURSIVE shared_tree(id) AS (
      SELECT id FROM items WHERE shared = 1
      UNION
      SELECT i.id FROM items i JOIN shared_tree s ON i.parent_id = s.id
    )
    SELECT ${ITEM_COLUMNS} FROM items WHERE domain_key = ? OR id IN (SELECT id FROM shared_tree)`)
    .all(domainKey)
    .map(toItem)
}

function groupChildren(rows) {
  const map = new Map()
  for (const row of rows) {
    if (row.parentId === null) continue
    const list = map.get(row.parentId)
    if (list) list.push(row)
    else map.set(row.parentId, [row])
  }
  return map
}

function childStats(rows) {
  const map = new Map()
  for (const row of rows) {
    if (row.parentId === null) continue
    const stat = map.get(row.parentId) ?? { total: 0, done: 0 }
    stat.total += 1
    if (row.status === 'done') stat.done += 1
    map.set(row.parentId, stat)
  }
  return map
}

function sortByStatus(rows, statuses) {
  const order = new Map(statuses.map((entry, index) => [entry.key, index]))
  return rows.slice().sort((a, b) =>
    (order.get(a.status) ?? 9) - (order.get(b.status) ?? 9)
    || a.position - b.position
    || a.id - b.id)
}

function withProgress(item, stats) {
  const stat = stats.get(item.id)
  return { ...item, subtaskTotal: stat ? stat.total : 0, subtaskDone: stat ? stat.done : 0 }
}

function listItems(db, domainKey) {
  const statuses = readStatuses(db)
  const rows = itemRows(db, domainKey)
  const stats = childStats(rows)
  const decisions = listDecisionsByItems(db, rows.map((row) => row.id))
  return sortByStatus(rows, statuses).map((item) => {
    const ds = decisions.get(item.id) ?? []
    return { ...withProgress(item, stats), decisions: ds, decisionCount: ds.length }
  })
}

function getItem(db, domainKey, id) {
  const statuses = readStatuses(db)
  const rows = itemRows(db, domainKey)
  const root = rows.find((row) => row.id === id)
  if (!root) return null
  const childrenMap = groupChildren(rows)
  const decisions = listDecisionsByItems(db, rows.map((row) => row.id))
  const build = (row, ancestors) => {
    const kids = sortByStatus(childrenMap.get(row.id) ?? [], statuses).filter((kid) => !ancestors.has(kid.id))
    const children = kids.map((kid) => build(kid, new Set([...ancestors, row.id])))
    const ds = decisions.get(row.id) ?? []
    return {
      ...row,
      subtaskTotal: children.length,
      subtaskDone: children.filter((child) => child.status === 'done').length,
      children,
      decisions: ds,
      decisionCount: ds.length,
    }
  }
  return build(root, new Set())
}

function toDecision(row) {
  return {
    id: Number(row.id),
    itemId: Number(row.item_id),
    question: row.question,
    answer: row.answer,
    decision: row.decision,
    sessionId: row.session_id,
    createdAt: Number(row.created_at),
  }
}

function listDecisionsByItems(db, itemIds) {
  if (itemIds.length === 0) return new Map()
  const placeholders = itemIds.map(() => '?').join(',')
  const rows = db.prepare(`SELECT id, item_id, question, answer, decision, session_id, created_at FROM decisions WHERE item_id IN (${placeholders}) ORDER BY created_at, id`).all(...itemIds)
  const map = new Map()
  for (const row of rows) {
    const decision = toDecision(row)
    const list = map.get(decision.itemId)
    if (list) list.push(decision)
    else map.set(decision.itemId, [decision])
  }
  return map
}

function addDecision(db, domainKey, id, input, sessionId) {
  const decision = cleanNote(input.decision)
  if (decision === '') throw new KanbanError('kanban/bad-request', '决策内容不能为空')
  const question = cleanNote(input.question)
  const answer = cleanNote(input.answer)
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  const at = Date.now()
  return withTransaction(db, () => {
    db.prepare('INSERT INTO decisions (item_id, domain_key, question, answer, decision, session_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, domainKey, question, answer, decision, sessionId ?? null, at)
    touchItem(db, id, at)
    touchAncestors(db, existing.parentId, at)
    return getItem(db, domainKey, id)
  })
}

function deleteDecision(db, domainKey, decisionId) {
  const row = db.prepare('SELECT item_id FROM decisions WHERE id = ?').get(decisionId)
  if (!row) throw new KanbanError('kanban/not-found', `决策 #${decisionId} 不存在`)
  const itemId = Number(row.item_id)
  const owner = getItem(db, domainKey, itemId)
  if (!owner) throw new KanbanError('kanban/not-found', `决策 #${decisionId} 不存在`)
  const at = Date.now()
  return withTransaction(db, () => {
    db.prepare('DELETE FROM decisions WHERE id = ?').run(decisionId)
    touchItem(db, itemId, at)
    touchAncestors(db, owner.parentId, at)
    return getItem(db, domainKey, itemId)
  })
}

function countByStatus(items) {
  const counts = {}
  for (const key of STATUSES) counts[key] = 0
  for (const item of items) counts[item.status] = (counts[item.status] ?? 0) + 1
  return counts
}

function nextPosition(db, status, parentId) {
  const row = parentId === null || parentId === undefined
    ? db.prepare('SELECT COALESCE(MAX(position), 0) AS max FROM items WHERE status = ? AND parent_id IS NULL').get(status)
    : db.prepare('SELECT COALESCE(MAX(position), 0) AS max FROM items WHERE status = ? AND parent_id = ?').get(status, parentId)
  return Number(row?.max ?? 0) + 1
}

function rootItems(items) {
  const ids = new Set(items.map((item) => item.id))
  return items.filter((item) => item.parentId === null || !ids.has(item.parentId))
}

function buildSnapshot(db, domainKey, workspacePath, fallbackTitle) {
  const domain = readDomain(db, domainKey)
  const items = listItems(db, domainKey)
  const roots = rootItems(items)
  const active = roots.filter((item) => !isSuspendedFlag(item.flag))
  let updatedAt = domain ? Number(domain.updated_at) : 0
  for (const item of items) updatedAt = Math.max(updatedAt, item.updatedAt)
  return {
    domain: { key: domainKey, path: workspacePath, title: domain?.title || fallbackTitle },
    items,
    counts: countByStatus(active),
    suspendedCount: roots.length - active.length,
    statuses: readStatuses(db),
    updatedAt,
  }
}

function addItem(db, domainKey, input) {
  const title = cleanTitle(input.title)
  let status = normalizeStatus(input.status, 'decide')
  const note = cleanNote(input.note)
  const flag = normalizeFlag(input.flag, null)
  const shared = input.shared ? 1 : 0
  if (flag === 'reject') status = 'done'
  const parentId = input.parent_id === undefined || input.parent_id === null || input.parent_id === ''
    ? null
    : requireId(input.parent_id)
  // 子任务不允许单独标记共享：共享只能设在顶层条目上，子任务随父任务继承可见性。
  if (parentId !== null && input.shared) throw new KanbanError('kanban/bad-request', '子任务不允许单独共享，共享随父任务继承')
  const at = Date.now()
  return withTransaction(db, () => {
    if (parentId !== null) {
      const parent = getItem(db, domainKey, parentId)
      if (!parent) throw new KanbanError('kanban/not-found', `父条目 #${parentId} 不存在`)
    }
    const position = nextPosition(db, status, parentId)
    const result = db.prepare('INSERT INTO items (domain_key, uid, parent_id, title, status, flag, note, position, shared, created_at, updated_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(domainKey, randomUUID(), parentId, title, status, flag, note, position, shared, at, at, status === 'done' ? at : null)
    const id = Number(result.lastInsertRowid)
    touchAncestors(db, parentId, at)
    return getItem(db, domainKey, id)
  })
}

function updateItem(db, domainKey, id, input) {
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  // 子任务不允许单独标记共享；传 false 放行，便于清理历史遗留的 shared=1。
  if (existing.parentId !== null && input.shared) throw new KanbanError('kanban/bad-request', '子任务不允许单独共享，共享随父任务继承')
  const nextTitle = input.title === undefined ? existing.title : cleanTitle(input.title)
  const nextNote = input.note === undefined ? existing.note : cleanNote(input.note)
  const nextShared = input.shared === undefined ? existing.shared : Boolean(input.shared)
  const changedTitle = nextTitle !== existing.title
  const changedNote = nextNote !== existing.note
  const changedShared = nextShared !== existing.shared
  if (!changedTitle && !changedNote && !changedShared) return existing
  const at = Date.now()
  return withTransaction(db, () => {
    db.prepare('UPDATE items SET title = ?, note = ?, shared = ?, updated_at = ? WHERE id = ?')
      .run(nextTitle, nextNote, nextShared ? 1 : 0, at, id)
    touchAncestors(db, existing.parentId, at)
    // 取消共享后，仅因共享可见的跨域条目在本域不再可见，getItem 会返回 null；
    // 回退为更新后的 existing，保证调用方拿到非空条目（数据已处处生效）。
    return getItem(db, domainKey, id) || { ...existing, title: nextTitle, note: nextNote, shared: nextShared, updatedAt: at }
  })
}

function moveItem(db, domainKey, id, statusValue) {
  const status = normalizeStatus(statusValue, null)
  if (status === null) throw new KanbanError('kanban/bad-request', 'move 需要 status')
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  const clearReject = status !== 'done' && existing.flag === 'reject'
  if (existing.status === status && !clearReject) return existing
  const at = Date.now()
  return withTransaction(db, () => {
    if (existing.status !== status) {
      const position = nextPosition(db, status, existing.parentId)
      db.prepare('UPDATE items SET status = ?, position = ?, updated_at = ?, closed_at = ? WHERE id = ?')
        .run(status, position, at, status === 'done' ? at : null, id)
      if (status === 'done') completeDescendants(db, id, at)
    }
    if (clearReject) {
      db.prepare('UPDATE items SET flag = NULL, updated_at = ? WHERE id = ?').run(at, id)
    }
    touchAncestors(db, existing.parentId, at)
    return getItem(db, domainKey, id)
  })
}

function appendNote(db, domainKey, id, textValue) {
  const text = cleanNote(textValue)
  if (text === '') throw new KanbanError('kanban/bad-request', '追加的进度不能为空')
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  const at = Date.now()
  const nextNote = existing.note ? `${existing.note}\n${text}` : text
  return withTransaction(db, () => {
    db.prepare('UPDATE items SET note = ?, updated_at = ? WHERE id = ?')
      .run(nextNote, at, id)
    touchAncestors(db, existing.parentId, at)
    return getItem(db, domainKey, id)
  })
}

function deleteItem(db, domainKey, id) {
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  const at = Date.now()
  withTransaction(db, () => {
    touchAncestors(db, existing.parentId, at)
    db.prepare('DELETE FROM items WHERE id = ?').run(id)
  })
  return existing
}

function setFlag(db, domainKey, id, flagValue) {
  const flag = normalizeFlag(flagValue, null)
  const existing = getItem(db, domainKey, id)
  if (!existing) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  const nextStatus = flag === 'reject' ? 'done' : existing.status
  const changedFlag = flag !== existing.flag
  const changedStatus = nextStatus !== existing.status
  if (!changedFlag && !changedStatus) return existing
  const at = Date.now()
  return withTransaction(db, () => {
    if (changedFlag) {
      db.prepare('UPDATE items SET flag = ?, updated_at = ? WHERE id = ?').run(flag, at, id)
    }
    if (changedStatus) {
      const position = nextPosition(db, nextStatus, existing.parentId)
      db.prepare('UPDATE items SET status = ?, position = ?, updated_at = ?, closed_at = ? WHERE id = ?')
        .run(nextStatus, position, at, nextStatus === 'done' ? at : null, id)
      if (nextStatus === 'done') completeDescendants(db, id, at)
    }
    touchAncestors(db, existing.parentId, at)
    return getItem(db, domainKey, id)
  })
}

function requireIds(value) {
  const list = Array.isArray(value) ? value : []
  const ids = []
  for (const entry of list) {
    const id = Number(entry)
    if (!Number.isInteger(id) || id <= 0) continue
    if (!ids.includes(id)) ids.push(id)
  }
  if (ids.length === 0) throw new KanbanError('kanban/bad-request', '需要至少一个有效的条目 id')
  if (ids.length > 2000) throw new KanbanError('kanban/bad-request', '一次最多操作 2000 条')
  return ids
}

function moveItems(db, domainKey, idsValue, statusValue) {
  const ids = requireIds(idsValue)
  const status = normalizeStatus(statusValue, null)
  if (status === null) throw new KanbanError('kanban/bad-request', 'move_many 需要 status')
  let moved = 0
  for (const id of ids) {
    const existing = getItem(db, domainKey, id)
    if (!existing) continue
    const changesStatus = existing.status !== status
    const clearsReject = status !== 'done' && existing.flag === 'reject'
    if (!changesStatus && !clearsReject) continue
    moveItem(db, domainKey, id, status)
    moved++
  }
  return { count: ids.length, moved, status }
}

function deleteItems(db, domainKey, idsValue) {
  const ids = requireIds(idsValue)
  let deleted = 0
  for (const id of ids) {
    const existing = getItem(db, domainKey, id)
    if (!existing) continue
    deleteItem(db, domainKey, id)
    deleted++
  }
  return { count: ids.length, deleted }
}

function touchItem(db, itemId, at) {
  db.prepare('UPDATE items SET updated_at = ? WHERE id = ?').run(at, itemId)
}

function touchAncestors(db, parentId, at) {
  let current = parentId === undefined ? null : parentId
  const seen = new Set()
  while (current !== null && !seen.has(current)) {
    seen.add(current)
    const row = db.prepare('SELECT parent_id FROM items WHERE id = ?').get(current)
    if (!row) break
    touchItem(db, current, at)
    current = row.parent_id === null || row.parent_id === undefined ? null : Number(row.parent_id)
  }
}

function completeDescendants(db, parentId, at) {
  const rows = db.prepare(`WITH RECURSIVE tree(id, parent_id, status) AS (
      SELECT id, parent_id, status FROM items WHERE parent_id = ?
      UNION
      SELECT i.id, i.parent_id, i.status FROM items i JOIN tree t ON i.parent_id = t.id
    ) SELECT id, parent_id, status FROM tree ORDER BY id`).all(parentId)
  for (const row of rows) {
    if (row.status === 'done') continue
    const position = nextPosition(db, 'done', row.parent_id === null ? null : Number(row.parent_id))
    db.prepare('UPDATE items SET status = ?, position = ?, updated_at = ?, closed_at = ? WHERE id = ?')
      .run('done', position, at, at, Number(row.id))
  }
}

const EXPORT_FORMAT = 'dsh-kanban-item'
const EXPORT_VERSION = 1

function exportNode(item, parentUid) {
  return {
    uid: item.uid ?? null,
    parentUid,
    title: item.title,
    status: item.status,
    flag: item.flag ?? null,
    shared: Boolean(item.shared),
    note: item.note,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
    closedAt: item.closedAt ?? null,
    decisions: (item.decisions ?? []).map((decision) => ({
      question: decision.question,
      answer: decision.answer,
      decision: decision.decision,
      sessionId: decision.sessionId ?? null,
      createdAt: decision.createdAt,
    })),
    children: (item.children ?? []).map((child) => exportNode(child, item.uid ?? null)),
  }
}

function exportItem(db, domainKey, id) {
  const item = getItem(db, domainKey, id)
  if (!item) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
  let parentUid = null
  if (item.parentId !== null) {
    const parent = db.prepare('SELECT uid FROM items WHERE id = ?').get(item.parentId)
    parentUid = parent?.uid ?? null
  }
  return {
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: Date.now(),
    root: exportNode(item, parentUid),
  }
}

function parseBoardPayload(value) {
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      throw new KanbanError('kanban/bad-request', 'board 不是有效的 JSON')
    }
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) return value
  throw new KanbanError('kanban/bad-request', '缺少要导入的 board 数据')
}

function cleanImportUid(value) {
  const uid = typeof value === 'string' ? value.trim() : ''
  return uid === '' ? randomUUID() : uid.slice(0, 200)
}

function cleanImportTimestamp(value, fallback) {
  const num = Number(value)
  return Number.isFinite(num) && num > 0 ? Math.trunc(num) : fallback
}

function normalizeImportNode(node) {
  if (!node || typeof node !== 'object' || Array.isArray(node)) {
    throw new KanbanError('kanban/bad-request', '导入数据缺少条目节点')
  }
  const title = cleanTitle(node.title)
  let status = normalizeStatus(node.status, 'decide')
  const flag = normalizeFlag(node.flag, null)
  if (flag === 'reject') status = 'done'
  const now = Date.now()
  const createdAt = cleanImportTimestamp(node.createdAt, now)
  const updatedAt = cleanImportTimestamp(node.updatedAt, createdAt)
  const closedRaw = node.closedAt === null || node.closedAt === undefined || node.closedAt === ''
    ? null
    : Number(node.closedAt)
  const closedAt = closedRaw !== null && Number.isFinite(closedRaw) && closedRaw > 0 ? Math.trunc(closedRaw) : null
  return {
    uid: cleanImportUid(node.uid),
    parentUid: typeof node.parentUid === 'string' && node.parentUid.trim() !== '' ? node.parentUid.trim() : null,
    title,
    status,
    flag,
    shared: Boolean(node.shared),
    note: cleanNote(node.note),
    createdAt,
    updatedAt,
    closedAt,
    decisions: (Array.isArray(node.decisions) ? node.decisions : [])
      .filter((decision) => decision && typeof decision === 'object' && !Array.isArray(decision))
      .map((decision) => ({
        question: cleanNote(decision.question),
        answer: cleanNote(decision.answer),
        decision: cleanNote(decision.decision),
        sessionId: typeof decision.sessionId === 'string' && decision.sessionId !== '' ? decision.sessionId : null,
        createdAt: cleanImportTimestamp(decision.createdAt, createdAt),
      }))
      .filter((decision) => decision.decision !== ''),
    children: (Array.isArray(node.children) ? node.children : []).map((child) => normalizeImportNode(child)),
  }
}

// 导入只按分支根条目的 uid 判身份：根保留 uid，所有后代一律重新生成 uid，
// 因此子级不会与本地撞号，也不沿用导出文件里的子 uid。
function importItem(db, domainKey, payload, overwrite) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)
    || payload.format !== EXPORT_FORMAT || payload.version !== EXPORT_VERSION) {
    throw new KanbanError('kanban/bad-request', '导入数据格式不正确（需要 dsh-kanban-item v1）')
  }
  const rootRaw = payload.root
  if (!rootRaw || typeof rootRaw !== 'object' || Array.isArray(rootRaw)) {
    throw new KanbanError('kanban/bad-request', '导入数据缺少根条目')
  }
  const root = normalizeImportNode(rootRaw)
  const local = db.prepare('SELECT id, updated_at, title FROM items WHERE uid = ?').get(root.uid)
  if (local && !overwrite) {
    return {
      conflict: true,
      local: { updatedAt: Number(local.updated_at), title: local.title },
      imported: { updatedAt: root.updatedAt, title: root.title },
    }
  }
  return withTransaction(db, () => {
    if (local) db.prepare('DELETE FROM items WHERE id = ?').run(Number(local.id))
    const findByUid = db.prepare('SELECT id FROM items WHERE uid = ?')
    const insertItem = db.prepare('INSERT INTO items (domain_key, uid, parent_id, title, status, flag, note, shared, position, created_at, updated_at, closed_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
    const insertDecision = db.prepare('INSERT INTO decisions (item_id, domain_key, question, answer, decision, session_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    let imported = 0
    const insertNode = (node, parentId, isRoot) => {
      const uid = isRoot ? root.uid : randomUUID()
      const position = nextPosition(db, node.status, parentId)
      const result = insertItem.run(
        domainKey, uid, parentId, node.title, node.status, node.flag, node.note,
        // 子任务不允许单独共享：挂到父级下的节点（含被挂接的导入根）一律清掉 shared。
        parentId === null && node.shared ? 1 : 0, position, node.createdAt, node.updatedAt, node.closedAt,
      )
      const id = Number(result.lastInsertRowid)
      imported++
      for (const decision of node.decisions) {
        insertDecision.run(id, domainKey, decision.question, decision.answer, decision.decision, decision.sessionId, decision.createdAt)
      }
      for (const child of node.children) insertNode(child, id, false)
      return id
    }
    const parentRow = root.parentUid === null ? null : findByUid.get(root.parentUid)
    // 仅当父条目在当前工作区可见时才挂接，避免隐藏的跨域父子关系与删父级联误删。
    const visibleParent = parentRow ? getItem(db, domainKey, Number(parentRow.id)) : null
    const rootParentId = visibleParent ? Number(parentRow.id) : null
    const rootId = insertNode(root, rootParentId, true)
    if (rootParentId !== null) touchAncestors(db, rootParentId, Date.now())
    return { conflict: false, imported, rootId, rootUid: root.uid }
  })
}

function requireChildRow(db, domainKey, childId) {
  const item = getItem(db, domainKey, childId)
  if (!item) throw new KanbanError('kanban/not-found', `子任务 #${childId} 不存在`)
  if (item.parentId === null) throw new KanbanError('kanban/bad-request', `条目 #${childId} 不是子任务`)
  // 父在本工作区不可见（如共享孤儿被提升为顶层）时，按顶层对待，拒绝 subtask 操作。
  if (!getItem(db, domainKey, item.parentId)) throw new KanbanError('kanban/bad-request', `条目 #${childId} 不是子任务`)
  return item
}

function addSubtask(db, domainKey, itemId, titleValue) {
  const item = getItem(db, domainKey, itemId)
  if (!item) throw new KanbanError('kanban/not-found', `条目 #${itemId} 不存在`)
  addItem(db, domainKey, { title: titleValue, parent_id: itemId, status: 'todo' })
  return getItem(db, domainKey, itemId)
}

function setSubtaskDone(db, domainKey, subtaskId, doneValue) {
  const row = requireChildRow(db, domainKey, subtaskId)
  const parentId = row.parentId
  const done = doneValue === undefined || doneValue === null ? row.status !== 'done' : Boolean(doneValue)
  if ((row.status === 'done') !== done) moveItem(db, domainKey, subtaskId, done ? 'done' : 'todo')
  return getItem(db, domainKey, parentId)
}

function renameSubtask(db, domainKey, subtaskId, titleValue) {
  const row = requireChildRow(db, domainKey, subtaskId)
  const parentId = row.parentId
  const title = cleanTitle(titleValue)
  if (row.title !== title) updateItem(db, domainKey, subtaskId, { title })
  return getItem(db, domainKey, parentId)
}

function deleteSubtask(db, domainKey, subtaskId) {
  const row = requireChildRow(db, domainKey, subtaskId)
  const parentId = row.parentId
  deleteItem(db, domainKey, subtaskId)
  return getItem(db, domainKey, parentId)
}

function sessionDir(ctx, session) {
  const wd = ctx.get('workingDirectory')
  if (wd && typeof wd.get === 'function') {
    try {
      const dir = wd.get(session)
      if (typeof dir === 'string' && dir !== '') return dir
    } catch {}
  }
  if (session?.header?.cwd) return session.header.cwd
  return ctx.get('workingDirectory')?.defaultDirectory || process.cwd()
}

async function resolveSessionDir(ctx, sessionId) {
  if (typeof sessionId !== 'string' || sessionId === '') {
    throw new KanbanError('kanban/bad-request', '缺少 sessionId')
  }
  const live = ctx.sessions.get(sessionId)
  if (live) return sessionDir(ctx, live)
  const query = ctx.get('sessionQuery')
  if (query && typeof query.readSession === 'function') {
    try {
      const snapshot = await query.readSession(sessionId)
      const cwd = snapshot?.session?.cwd
      if (typeof cwd === 'string' && cwd !== '') return cwd
    } catch {}
  }
  throw new KanbanError('kanban/session-unavailable', '无法确定该会话所属的工作目录')
}

function workspaceTitle(ctx, dir) {
  const norm = normalizeDir(dir)
  try {
    const registry = ctx.get('workspaceRegistry')
    const list = typeof registry?.list === 'function' ? registry.list() : []
    const environments = registry?.environments
    for (const workspace of list) {
      if (!workspace || typeof workspace.title !== 'string' || workspace.title.trim() === '') continue
      // DSH 0.3 stores the workspace directory on Workspace.path.
      if (typeof workspace.path === 'string' && workspace.path.trim() !== '' && normalizeDir(workspace.path) === norm) {
        return workspace.title.trim()
      }
      // DSH 0.4 removed Workspace.path; the main directory now lives in the
      // workspace's default environment.
      let main
      try {
        main = environments?.mainDirectory?.(workspace.defaultEnvironmentId)
      } catch { continue }
      if (typeof main === 'string' && normalizeDir(main) === norm) return workspace.title.trim()
    }
  } catch {}
  return path.basename(displayDir(dir)) || displayDir(dir)
}

function formatBoardText(snapshot, filter, includeSuspended) {
  const roots = rootItems(snapshot.items)
  const suspendedCount = roots.filter((item) => isSuspendedFlag(item.flag)).length
  const scoped = includeSuspended ? roots : roots.filter((item) => !isSuspendedFlag(item.flag))
  const items = filter ? scoped.filter((item) => item.status === filter) : scoped
  const statuses = snapshot.statuses
  const counts = countByStatus(scoped)
  const countsLine = statuses.map((entry) => `${entry.label} ${counts[entry.key] ?? 0}`).join(' · ')
  const suspendedNote = !includeSuspended && suspendedCount > 0 ? ` · 已挂起 ${suspendedCount}（默认不显示，传 include_suspended: true 查看）` : ''
  const lines = [`[看板 · ${snapshot.domain.title}] ${countsLine}${suspendedNote}`]
  for (const entry of statuses) {
    const group = items.filter((item) => item.status === entry.key)
    if (group.length === 0) continue
    lines.push(`${entry.label}（${group.length}）：`)
    for (const item of group) {
      const note = oneLine(item.note, 160)
      const subtasks = item.subtaskTotal > 0 ? `（子任务 ${item.subtaskDone}/${item.subtaskTotal}）` : ''
      const flag = item.flag ? `[${flagLabel(item.flag)}] ` : ''
      const shared = item.shared ? '[共享] ' : ''
      lines.push(`- #${item.id} ${shared}${flag}${item.title}${subtasks}${note ? ` — ${note}` : ''}`)
    }
  }
  if (items.length === 0) lines.push('（空）')
  return lines.join('\n')
}

function appendChildLines(lines, children, depth, statuses) {
  for (const child of children ?? []) {
    const indent = '  '.repeat(depth)
    const mark = child.status === 'done' ? 'x' : ' '
    const flag = child.flag ? ` [${flagLabel(child.flag)}]` : ''
    const decisions = child.decisionCount > 0 ? `（决策 ${child.decisionCount}）` : ''
    lines.push(`${indent}- [${mark}] #${child.id} [${statusLabel(statuses, child.status)}]${flag} ${child.title}${decisions}`)
    if (child.note) lines.push(`${indent}  内容：${oneLine(child.note, 200)}`)
    if (child.children && child.children.length > 0) appendChildLines(lines, child.children, depth + 1, statuses)
  }
}

function formatItemDetail(item, statuses) {
  const lines = [`#${item.id} [${statusLabel(statuses, item.status)}]${item.flag ? ` [${flagLabel(item.flag)}]` : ''}${item.shared ? ' [共享]' : ''} ${item.title}`]
  if (item.note) lines.push(`内容：${item.note}`)
  if (item.subtaskTotal > 0) {
    lines.push(`子任务（${item.subtaskDone}/${item.subtaskTotal}）：`)
    appendChildLines(lines, item.children, 0, statuses)
  }
  lines.push(`创建 ${formatTime(item.createdAt)} · 更新 ${formatTime(item.updatedAt)}${item.closedAt ? ` · 收口 ${formatTime(item.closedAt)}` : ''}`)
  if (item.decisions && item.decisions.length > 0) {
    lines.push(`决策历史（${item.decisions.length}，最新在末）：`)
    for (const decision of item.decisions) {
      lines.push(`- [${formatTime(decision.createdAt)}] #${decision.id} ${decision.decision}`)
      if (decision.question) lines.push(`    问：${oneLine(decision.question, 200)}`)
      if (decision.answer) lines.push(`    答：${oneLine(decision.answer, 200)}`)
    }
  }
  return lines.join('\n')
}

function boardContextText(db, domainKey, title) {
  const items = listItems(db, domainKey)
  const roots = rootItems(items)
  if (roots.length === 0) return ''
  const active = roots.filter((item) => !isSuspendedFlag(item.flag))
  const counts = countByStatus(active)
  const statuses = readStatuses(db)
  let latest = 0
  for (const item of items) latest = Math.max(latest, item.updatedAt)
  const countsLine = statuses.map((entry) => `${entry.label} ${counts[entry.key] ?? 0}`).join(' · ')
  const suspended = roots.length - active.length
  const lines = [
    `[看板 · ${title} · 数据更新于 ${formatTime(latest)}]`,
    `${countsLine}${suspended > 0 ? ` · 已挂起 ${suspended}` : ''}`,
  ]
  const doing = active.filter((item) => item.status === 'doing')
  if (doing.length > 0) {
    lines.push(`${statusLabel(statuses, 'doing')}：`)
    for (const item of doing) {
      const note = oneLine(item.note, MAX_NOTE_SUMMARY)
      const pending = items.filter((child) => child.parentId === item.id && child.status !== 'done').slice(0, 3).map((child) => child.title)
      const subtasks = item.subtaskTotal > 0
        ? `（子任务 ${item.subtaskDone}/${item.subtaskTotal}${pending.length > 0 ? `，未完成：${pending.join('、')}` : ''}）`
        : ''
      lines.push(`- #${item.id} ${item.title}${subtasks}${note ? `：${note}` : ''}`)
    }
  }
  const decide = active.filter((item) => item.status === 'decide')
  if (decide.length > 0) {
    lines.push(`${statusLabel(statuses, 'decide')}（${decide.length}）：`)
    for (const item of decide.slice(0, MAX_DECIDE_LINES)) lines.push(`- #${item.id} ${item.title}`)
    if (decide.length > MAX_DECIDE_LINES) lines.push(`- …另有 ${decide.length - MAX_DECIDE_LINES} 条`)
  }
  lines.push('完整看板在会话的「项目看板」标签页；用 kanban 工具查看或更新条目。')
  return lines.join('\n')
}

function ok(value) {
  return { ok: true, value }
}

function rpcError(code, message) {
  return { ok: false, error: { code, message, details: {} } }
}

function buildTool(ctx, db) {
  return {
    name: 'kanban',
    description: 'Read and update the current workspace\'s kanban board (local SQLite; columns keyed decide, todo, doing, review, done; their display names, order and colors are configurable in the kanban settings, so read the board once to see the current labels). Use it to record project progress so the next session knows where things stand. Items form a task tree: top-level items have parent_id NULL, and subtasks are full items (same status, flag, note and decision fields) that hang under a parent via parent_id. "list" shows root items only and hides paused/shelved ones unless include_suspended is true; "get" returns one item with its nested subtask tree and decision history. "note" appends one progress line; "update" replaces the whole note. "decide" appends one decision record (question/answer/decision) to an item\'s decision history — the durable basis for dispatching to subagents, acceptance and review. "flag" sets one disposition flag: pause (on hold), shelve (shelved) or reject (won\'t do; setting it closes the item as done); pass an empty string to clear it. pause/shelve items are hidden from the default view. Moving an item to done completes its open subtasks; deleting an item deletes its whole subtree. Items marked shared (shared: true on add/update; top-level items only — subtasks cannot be marked shared on their own) are visible in every workspace: sharing inherits to their subtasks, and edits or deletes apply to the same item everywhere. "export" serializes one item together with its full subtask tree and decision history as a portable JSON document (format dsh-kanban-item, version 1). "import" inserts such a document — passed as board (object or JSON string) — into the current workspace as one branch. Import identifies the branch only by its root item\'s uid: if that uid already exists locally, import returns the local and imported modification times without writing anything; retry with overwrite: true to delete the local item (with its subtasks and decisions) and insert the imported branch instead. Without a conflict the whole branch is inserted. Imported descendants always receive fresh uids; only the root keeps its uid. The board is scoped to the session\'s workspace directory.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: { type: 'string', enum: ['list', 'get', 'add', 'update', 'move', 'flag', 'note', 'decide', 'decision_delete', 'delete', 'move_many', 'delete_many', 'subtask_add', 'subtask_toggle', 'subtask_rename', 'subtask_delete', 'export', 'import'], description: 'Operation to perform.' },
        id: { type: 'integer', description: 'Item id. Required for get, update, move, flag, note, decide, delete, export, and subtask_add (the parent item).' },
        ids: { type: 'array', items: { type: 'integer' }, description: 'Item ids. Required for move_many and delete_many.' },
        title: { type: 'string', description: 'Item title. Required for add; optional for update.' },
        parent_id: { type: 'integer', description: 'Parent item id. Optional for add: creates a subtask under that item. Omit for a top-level item.' },
        status: { type: 'string', enum: ['decide', 'todo', 'doing', 'review', 'done'], description: 'Column key (decide/todo/doing/review/done). Optional for add (default decide); required for move.' },
        flag: { type: 'string', enum: ['pause', 'shelve', 'reject', ''], description: 'Disposition flag: pause (on hold), shelve (shelved), reject (won\'t do; closes the item as done). Required for flag (pass an empty string to clear it); optional for add.' },
        note: { type: 'string', description: 'Note text. For add: initial note. For update: replaces the whole note.' },
        text: { type: 'string', description: 'One progress line. Required for note; appended to the item note.' },
        question: { type: 'string', description: 'For decide: the question/context that was asked (optional but recommended).' },
        answer: { type: 'string', description: 'For decide: the user\'s answer (optional but recommended).' },
        decision: { type: 'string', description: 'For decide: the generated decision statement. Required for decide; appended to the item decision history.' },
        decision_id: { type: 'integer', description: 'Decision id. Required for decision_delete.' },
        filter: { type: 'string', enum: ['decide', 'todo', 'doing', 'review', 'done'], description: 'Optional status filter for list.' },
        include_suspended: { type: 'boolean', description: 'For list: also show root items flagged pause or shelve (hidden by default).' },
        subtask: { type: 'integer', description: 'Subtask item id. Required for subtask_toggle, subtask_rename, subtask_delete (legacy aliases that operate on a child item).' },
        done: { type: 'boolean', description: 'Target done flag for subtask_toggle; omit to toggle.' },
        shared: { type: 'boolean', description: 'For add/update: mark the item globally shared so it is visible in every workspace (sharing inherits to its subtasks). Top-level items only; shared: true is rejected for subtasks (add with parent_id, or update of a child). Optional; default false.' },
        board: { anyOf: [{ type: 'object' }, { type: 'string' }], description: 'For import: the exported dsh-kanban-item document, as a JSON object or a JSON string (e.g. the text produced by export).' },
        overwrite: { type: 'boolean', description: 'For import: when the branch root uid already exists locally, pass true to replace the local item (and its subtasks and decisions) with the imported branch. Without it, a conflict is reported and nothing is written.' },
      },
      required: ['action'],
    },
    output: {
      schema: { type: 'string' },
      render: (_args, value) => [{ type: 'text', text: String(value) }],
    },
    async execute(args, exec) {
      const session = exec?.agent?.session
      if (!session) throw new KanbanError('kanban/session-unavailable', 'kanban 工具需要 agent 会话')
      const action = args && typeof args.action === 'string' ? args.action : ''
      const dir = sessionDir(ctx, session)
      const domainKey = normalizeDir(dir)
      const workspacePath = displayDir(dir)
      const title = workspaceTitle(ctx, dir)
      const sessionId = session.id
      const snapshot = () => buildSnapshot(db, domainKey, workspacePath, title)
      const statuses = () => readStatuses(db)
      switch (action) {
        case 'list': {
          const filter = args.filter === undefined ? undefined : normalizeStatus(args.filter, undefined)
          return formatBoardText(snapshot(), filter, args.include_suspended === true)
        }
        case 'get': {
          const id = requireId(args.id)
          const item = getItem(db, domainKey, id)
          if (!item) throw new KanbanError('kanban/not-found', `条目 #${id} 不存在`)
          return formatItemDetail(item, statuses())
        }
        case 'add': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addItem(db, domainKey, args)
          return `已新增 #${item.id} [${statusLabel(statuses(), item.status)}] ${item.title}`
        }
        case 'update': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = updateItem(db, domainKey, requireId(args.id), args)
          return `已更新 #${item.id} [${statusLabel(statuses(), item.status)}] ${item.title}`
        }
        case 'move': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = moveItem(db, domainKey, requireId(args.id), args.status)
          return `#${item.id} 已移到「${statusLabel(statuses(), item.status)}」`
        }
        case 'flag': {
          touchDomain(db, domainKey, workspacePath, title)
          if (args.flag === undefined || args.flag === null) throw new KanbanError('kanban/bad-request', 'flag 需要 flag 值（传空串清除）')
          const item = setFlag(db, domainKey, requireId(args.id), args.flag)
          if (item.flag === 'reject') return `#${item.id} 已标记「${flagLabel(item.flag)}」并收口`
          return item.flag ? `#${item.id} 已标记「${flagLabel(item.flag)}」` : `#${item.id} 已清除处置标记`
        }
        case 'note': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = appendNote(db, domainKey, requireId(args.id), args.text)
          return `已给 #${item.id} 追加进度：${oneLine(args.text, 120)}`
        }
        case 'decide': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addDecision(db, domainKey, requireId(args.id), args, sessionId)
          return `已给 #${item.id} 记录决策（共 ${item.decisionCount} 条）：${oneLine(args.decision, 120)}`
        }
        case 'decision_delete': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = deleteDecision(db, domainKey, requireId(args.decision_id))
          return `已删除决策，#${item.id} 现有决策 ${item.decisionCount} 条`
        }
        case 'delete': {
          const item = deleteItem(db, domainKey, requireId(args.id))
          return `已删除 #${item.id} ${item.title}`
        }
        case 'move_many': {
          touchDomain(db, domainKey, workspacePath, title)
          const result = moveItems(db, domainKey, args.ids, args.status)
          return `已移动 ${result.moved} 条到「${statusLabel(statuses(), result.status)}」（共 ${result.count} 条）`
        }
        case 'delete_many': {
          const result = deleteItems(db, domainKey, args.ids)
          return `已删除 ${result.deleted} 条（共 ${result.count} 条）`
        }
        case 'subtask_add': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addSubtask(db, domainKey, requireId(args.id), args.title)
          return `已给 #${item.id} 新增子任务，当前子任务 ${item.subtaskDone}/${item.subtaskTotal}`
        }
        case 'subtask_toggle': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = setSubtaskDone(db, domainKey, requireId(args.subtask), args.done)
          return `#${item.id} 子任务 ${item.subtaskDone}/${item.subtaskTotal}`
        }
        case 'subtask_rename': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = renameSubtask(db, domainKey, requireId(args.subtask), args.title)
          return `已重命名子任务，当前子任务 ${item.subtaskDone}/${item.subtaskTotal}`
        }
        case 'subtask_delete': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = deleteSubtask(db, domainKey, requireId(args.subtask))
          return `已删除子任务，当前子任务 ${item.subtaskDone}/${item.subtaskTotal}`
        }
        case 'export': {
          const id = requireId(args.id)
          return JSON.stringify(exportItem(db, domainKey, id), null, 2)
        }
        case 'import': {
          touchDomain(db, domainKey, workspacePath, title)
          const payload = parseBoardPayload(args.board)
          const result = importItem(db, domainKey, payload, args.overwrite === true)
          if (result.conflict) {
            return `导入冲突：本地已有同一分支（按内部唯一标识识别，非卡片 #编号）「${result.local.title}」（本地更新 ${formatTime(result.local.updatedAt)}，导入更新 ${formatTime(result.imported.updatedAt)}）。该条目可能在其它工作区或已共享。传 overwrite: true 会删除原条目及其子任务/决策并移到当前工作区（不可恢复）；否则保持本地不变。`
          }
          return `已导入 ${result.imported} 条（根条目 #${result.rootId}）`
        }
        default:
          throw new KanbanError('kanban/bad-request', `未知 action：${String(action)}`)
      }
    },
  }
}

function buildRpcHandler(ctx, db) {
  return async (method, payload, _signal, peer) => {
    if (!peer || peer.principal?.kind !== 'owner') {
      return rpcError('kanban/forbidden', '看板操作需要所有者权限')
    }
    const request = payload && typeof payload === 'object' ? payload : {}
    try {
      if (method === 'statuses') return ok({ statuses: readStatuses(db) })
      if (method === 'statuses_save') return ok({ statuses: writeStatuses(db, request.statuses) })
      const dir = await resolveSessionDir(ctx, request.sessionId)
      const domainKey = normalizeDir(dir)
      const workspacePath = displayDir(dir)
      const title = workspaceTitle(ctx, dir)
      const sessionId = typeof request.sessionId === 'string' ? request.sessionId : null
      const snapshot = () => buildSnapshot(db, domainKey, workspacePath, title)
      switch (method) {
        case 'snapshot':
          return ok(snapshot())
        case 'add': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addItem(db, domainKey, request)
          return ok({ item, snapshot: snapshot() })
        }
        case 'update': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = updateItem(db, domainKey, requireId(request.id), request)
          return ok({ item, snapshot: snapshot() })
        }
        case 'move': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = moveItem(db, domainKey, requireId(request.id), request.status)
          return ok({ item, snapshot: snapshot() })
        }
        case 'flag': {
          touchDomain(db, domainKey, workspacePath, title)
          if (request.flag === undefined || request.flag === null) throw new KanbanError('kanban/bad-request', 'flag 需要 flag 值（传空串清除）')
          const item = setFlag(db, domainKey, requireId(request.id), request.flag)
          return ok({ item, snapshot: snapshot() })
        }
        case 'note': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = appendNote(db, domainKey, requireId(request.id), request.text)
          return ok({ item, snapshot: snapshot() })
        }
        case 'decide': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addDecision(db, domainKey, requireId(request.id), request, sessionId)
          return ok({ item, snapshot: snapshot() })
        }
        case 'decision_delete': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = deleteDecision(db, domainKey, requireId(request.decision_id))
          return ok({ item, snapshot: snapshot() })
        }
        case 'delete': {
          const item = deleteItem(db, domainKey, requireId(request.id))
          return ok({ item, snapshot: snapshot() })
        }
        case 'move_many': {
          touchDomain(db, domainKey, workspacePath, title)
          const result = moveItems(db, domainKey, request.ids, request.status)
          return ok({ ...result, snapshot: snapshot() })
        }
        case 'delete_many': {
          const result = deleteItems(db, domainKey, request.ids)
          return ok({ ...result, snapshot: snapshot() })
        }
        case 'subtask_add': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = addSubtask(db, domainKey, requireId(request.id), request.title)
          return ok({ item, snapshot: snapshot() })
        }
        case 'subtask_toggle': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = setSubtaskDone(db, domainKey, requireId(request.subtask), request.done)
          return ok({ item, snapshot: snapshot() })
        }
        case 'subtask_rename': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = renameSubtask(db, domainKey, requireId(request.subtask), request.title)
          return ok({ item, snapshot: snapshot() })
        }
        case 'subtask_delete': {
          touchDomain(db, domainKey, workspacePath, title)
          const item = deleteSubtask(db, domainKey, requireId(request.subtask))
          return ok({ item, snapshot: snapshot() })
        }
        case 'export': {
          const board = exportItem(db, domainKey, requireId(request.id))
          return ok({ board })
        }
        case 'import': {
          touchDomain(db, domainKey, workspacePath, title)
          const payload = parseBoardPayload(request.board)
          const result = importItem(db, domainKey, payload, request.overwrite === true)
          if (result.conflict) return ok(result)
          return ok({ ...result, snapshot: snapshot() })
        }
        default:
          return rpcError('kanban/bad-request', `未知方法：${String(method)}`)
      }
    } catch (error) {
      const code = error instanceof KanbanError ? error.code : 'kanban/internal'
      return rpcError(code, error?.message ? String(error.message) : String(error))
    }
  }
}

export function apply(ctx, config) {
  const dbPath = typeof config?.dbPath === 'string' && config.dbPath.trim() !== ''
    ? config.dbPath.trim()
    : defaultDbPath()
  const db = openDb(dbPath)
  ctx.effect(() => () => {
    try { db.close() } catch {}
  }, 'kanban: sqlite')

  ctx.effect(() => ctx.systemPrompt.context({
    name: 'kanban:board',
    order: 130,
    required: true,
    interpolate: false,
    text: (context) => {
      const session = context?.session ?? context?.agent?.session
      if (!session) return ''
      const dir = sessionDir(ctx, session)
      return boardContextText(db, normalizeDir(dir), workspaceTitle(ctx, dir))
    },
  }), 'kanban: prompt context')

  ctx.effect(() => ctx.tools.register(buildTool(ctx, db)), 'kanban: agent tool')

  ctx.inject(['connection', 'webServer'], (scope) => {
    scope.connection.rpc.handle(CHANNEL, buildRpcHandler(ctx, db))
  })
}

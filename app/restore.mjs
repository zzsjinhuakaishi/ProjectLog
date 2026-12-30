import {fields, kinds, labels, options, validate} from './model.mjs'

const isRecord = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const validId = id => typeof id === 'string' && /^[-a-zA-Z0-9_]{1,90}$/.test(id)
  && !Object.hasOwn(Object.prototype, id) && id !== 'prototype'
const reminder = '备份不含附件原件，请重新上传。'

function fail(message) { throw new Error(message) }

function readItem(raw) {
  const {id, kind} = raw
  const item = {id, kind}
  const name = typeof raw.title === 'string' && raw.title.trim() ? raw.title.slice(0, 48) : id
  const invalid = field => fail('「' + name + '」的' + (labels[field] || field) + '格式不正确，请检查备份。')

  // 只接收编辑器使用的字段。版本号、同步状态、上传凭据和存储编号不能跨空间复用。
  for (const key of ['title', 'project', ...fields[kind]]) {
    if (!Object.hasOwn(raw, key)) continue
    const value = raw[key]
    if (key === 'deps' || key === 'links') {
      if (!Array.isArray(value) || !value.every(validId)) invalid(key)
      item[key] = [...new Set(value)]
      continue
    }
    if (typeof value !== 'string') invalid(key)
    if (value && (key === 'project' || key === 'version') && !validId(value)) invalid(key)
    if (value && options[key] && !options[key].includes(value)) invalid(key)
    if (value && key === 'url' && (!/^https?:\/\/\S+$/i.test(value) || !URL.canParse(value))) invalid(key)
    item[key] = value
  }
  if (Object.hasOwn(raw, 'archived')) {
    if (typeof raw.archived !== 'boolean') invalid('归档状态')
    item.archived = raw.archived
  }
  if (kind === 'project') {
    if (item.project) invalid('project')
    if (Object.hasOwn(raw, 'color')) {
      if (!Number.isInteger(raw.color) || raw.color < 0 || raw.color > 5) invalid('color')
      item.color = raw.color
    }
  }
  if (kind === 'file') {
    if (raw.blob && (typeof raw.blob !== 'string' || !item.filename?.trim())) invalid('filename')
    if (item.filename && !item.note?.includes(reminder)) {
      item.note = [item.note, reminder].filter(Boolean).join('\n\n')
    }
  }
  return item
}

export function planRestore(json, rows) {
  if (json?.schema !== 1 || !Array.isArray(json.history) || !json.history.length)
    fail('请选择项目追踪导出的、含有记录的 JSON 备份。')
  const latest = new Map()
  const revisions = new Set()
  for (const raw of json.history) {
    if (!isRecord(raw) || !validId(raw.id) || !kinds.includes(raw.kind) ||
        !Number.isSafeInteger(raw.rev) || raw.rev < 1)
      fail('备份中的记录编号、类型或修订号无效，请重新导出。')
    const old = latest.get(raw.id)
    if (old && old.kind !== raw.kind) fail('备份中同一条记录出现了不同类型，请核对备份。')
    if (revisions.has(raw.rev)) fail('备份中有重复的修订号，无法确认记录，请重新导出。')
    revisions.add(raw.rev)
    if (!old || old.rev < raw.rev) latest.set(raw.id, raw)
  }

  const current = new Map(rows.map(row => [row.id, row]))
  const missing = []
  for (const raw of latest.values()) {
    const local = current.get(raw.id)
    if (!local) missing.push(raw)
    else if (local.kind !== raw.kind)
      fail('「' + local.title + '」与备份中的记录编号相同、类型不同，为避免关联错位，已停止恢复。')
  }
  if (missing.length > 80)
    fail('本次需新增 ' + missing.length + ' 条，超过一次可恢复的 80 条。没有写入任何记录。')

  const items = missing.sort((a, b) => a.rev - b.rev).map(readItem)
  const merged = new Map(current)
  for (const item of items) merged.set(item.id, item)
  for (const item of items) {
    for (const id of item.deps || []) {
      if (merged.get(id)?.kind !== 'task') fail('「' + item.title + '」缺少依赖任务，请使用完整备份。')
    }
    for (const id of item.links || []) {
      if (!merged.has(id)) fail('「' + item.title + '」缺少关联记录，请使用完整备份。')
    }
    // 跨项目的依赖和普通关联按原编号保留。版本必须归属于同一项目。
    for (const id of [...(item.deps || []), ...(item.links || []), item.version].filter(Boolean)) {
      const local = current.get(id), original = latest.get(id)
      if (local && original && (local.project || '') !== (original.project || ''))
        fail('「' + local.title + '」的所属项目已改变，请先核对「' + item.title + '」的关联。')
    }
  }

  const error = validate([...merged.values()])
  if (error) fail('未恢复任何记录。' + error)
  return {
    items,
    skipped: latest.size - items.length,
    attachments: items.filter(row => row.kind === 'file' && row.filename).length
  }
}

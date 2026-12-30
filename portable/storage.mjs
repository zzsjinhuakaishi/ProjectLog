import { DatabaseSync } from 'node:sqlite'
import { closeSync, mkdirSync, openSync } from 'node:fs'
import { join } from 'node:path'

export const fileLimit = 90 * 1024 * 1024

// Keep the same query and transaction API as the hosted implementation.
function database(sqlite) {
  function prepare(sql) {
    const statement = sqlite.prepare(sql)
    // Node 22 expects an object for numbered parameters such as ?1.
    const named = /\?\d+/.test(sql)
    function bind(...values) {
      const params = named
        ? [Object.fromEntries(values.map((value, i) => ['?' + (i + 1), value]))]
        : values
      function all() {
        return { success: true, results: statement.all(...params) }
      }
      function run() {
        const { changes, lastInsertRowid } = statement.run(...params)
        return { success: true, results: [], meta: { changes, last_row_id: lastInsertRowid } }
      }
      function first(column) {
        const row = statement.get(...params)
        return column == null ? row ?? null : row?.[column] ?? null
      }
      return { bind, all, run, first, execute: /^\s*(SELECT|WITH|PRAGMA)\b|\bRETURNING\b/i.test(sql) ? all : run }
    }
    return bind()
  }

  function batch(statements) {
    // No await between BEGIN and COMMIT. A second request cannot join this batch.
    sqlite.exec('BEGIN IMMEDIATE')
    try {
      const result = statements.map(s => s.execute())
      sqlite.exec('COMMIT')
      return result
    } catch (error) {
      try { sqlite.exec('ROLLBACK') } catch {}
      throw error
    }
  }
  return { prepare, batch, exec: sql => sqlite.exec(sql) }
}

function bucket(sqlite) {
  function info(key, row) {
    return { key, size: row.size, customMetadata: JSON.parse(row.metadata) }
  }
  return {
    async put(key, body, { customMetadata = {} } = {}) {
      const bytes = new Uint8Array(await new Response(body).arrayBuffer())
      if (!bytes.byteLength || bytes.byteLength > fileLimit) throw Error('附件大小超出限制')
      sqlite.prepare('INSERT OR REPLACE INTO attachments (key, metadata, data) VALUES (?, ?, ?)')
        .run(key, JSON.stringify(customMetadata), bytes)
      return { key, size: bytes.byteLength, customMetadata }
    },
    head(key) {
      const row = sqlite.prepare('SELECT length(data) AS size, metadata FROM attachments WHERE key = ?').get(key)
      return row ? info(key, row) : null
    },
    get(key) {
      const row = sqlite.prepare('SELECT data, length(data) AS size, metadata FROM attachments WHERE key = ?').get(key)
      return row ? { ...info(key, row), body: row.data } : null
    },
    delete(key) {
      sqlite.prepare('DELETE FROM attachments WHERE key = ?').run(key)
    }
  }
}

export function openStore(directory) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const file = join(directory, 'projectlog.sqlite')
  closeSync(openSync(file, 'a', 0o600))
  const sqlite = new DatabaseSync(file)
  sqlite.exec(`
    PRAGMA busy_timeout = 5000;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS changes (
      seq INTEGER PRIMARY KEY AUTOINCREMENT NOT NULL,
      owner TEXT NOT NULL, rev INTEGER NOT NULL, rid TEXT NOT NULL,
      stamp INTEGER NOT NULL, data TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS one_write ON changes (owner, rev);
    CREATE INDEX IF NOT EXISTS item_log ON changes (owner, rid, rev);
    CREATE TABLE IF NOT EXISTS attachments (
      key TEXT PRIMARY KEY, metadata TEXT NOT NULL, data BLOB NOT NULL
    );
  `)
  return { DB: database(sqlite), BUCKET: bucket(sqlite), close: () => sqlite.close() }
}

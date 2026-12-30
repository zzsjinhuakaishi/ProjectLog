import { integer, sqliteTable, text, uniqueIndex, index } from 'drizzle-orm/sqlite-core'
// 每次保存只追加一条记录。同一空间的序号唯一，冲突时整批回滚。
export const changes=sqliteTable('changes',{
  seq:integer('seq').primaryKey({autoIncrement:true}),
  owner:text('owner').notNull(), rev:integer('rev').notNull(), 
  rid:text('rid').notNull(), stamp:integer('stamp').notNull(), data:text('data').notNull()
},t=>[uniqueIndex('one_write').on(t.owner,t.rev),index('item_log').on(t.owner,t.rid,t.rev)])

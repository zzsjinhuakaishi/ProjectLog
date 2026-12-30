// Local hints only. Never mutate, remove or merge an existing record.
const cache = new WeakMap()
const fold = value => String(value ?? '').normalize('NFKC').trim().toLowerCase()
const key = value => fold(value).replace(/[^\p{L}\p{N}]+/gu,'')
const basename = value => fold(value).split(/[\\/]/).pop()
const generic = /^(?:readme|index|main|package|报告|附件|新建文档|未命名|截图|测试|记录|更新|发布|版本|需求|更多|项目|任务|文件|文档|图片|untitled|image|screenshot)$/i
const verbs = /修复|新增|删除|优化|开发|整理|发布|决定采用|制作|实现|创建|搭建|编写|完成|检查|恢复|取消|关闭|禁止|开启|启用|停用|更新/g
function link(value) {
  if(!/^https?:\/\//i.test(value)) return ''
  try {
    const u = new URL(value)
    for (const name of [...u.searchParams.keys()]) if (/^(utm_|gclid$|fbclid$)/i.test(name)) u.searchParams.delete(name)
    return u.origin+u.pathname.replace(/\/$/,'')+u.search+u.hash
  } catch { return '' }
}

function parse(title) {
  const text = fold(title).replace(/(?:版本号?|v)\s*(?=\d)/g,'').replace(/(\d)\s*(?:正式)?版本?/g,'$1')
  const numbers = text.replace(/(\d)\s*测试版/g,'$1beta').match(/\d+(?:\.\d+)*(?:[\s-]*(?:rc|alpha|beta)\d*)?/g) || []
  const normalized = key(text).replace(/修正|解决|修补/g,'修复').replace(/增加|加入|添加/g,'新增')
    .replace(/登陆/g,'登录').replace(/部署至/g,'部署到')
    .replace(/移除|去掉/g,'删除').replace(/(?:没有|没|无)(?:反应|响应)/g,'无响应').replace(/页面|界面/g,'页').replace(/(?:一直)?显示不出来/g,'不显示').replace(/一个|一下|的/g,'')
    .replace(/(?:问题|错误|功能|记录|工作)$/,'')
    .replace(/^(?:将|把)(?=.*导出)/,'').replace(/(?:为|成)?(csv|pdf|xlsx|json|txt|excel)(?:文件)?$/,'$1')
  const action = normalized.match(verbs)?.[0] || ''
  const stripped = normalized.replace(verbs,'')
  const core = stripped.replace(/(?:插件|软件|工具|项目|应用|网站|系统)$/,'') || stripped || normalized
  const negative = /不|无法|失败|禁止|取消|关闭|停用|删除/.test(normalized)
  const suffix = numbers.length ? key(numbers[numbers.length-1]) : ''
  const base = suffix && core.endsWith(suffix) ? core.slice(0,-suffix.length) : core
  return {core, normalized, action, negative, base, numbers:numbers.join('|').replace(/[\s-]/g,''), numeric:/^\d+(?:(?:rc|alpha|beta)\d*)?$/.test(core)}
}

function prepare(row) {
  const {title, project, filename, url, source} = row
  const memo = cache.get(row)
  if(memo && memo.title===title && memo.project===project && memo.filename===filename && memo.url===url && memo.source===source) return memo
  const file = basename(filename), stem = file.replace(/\.[a-z][a-z0-9]{0,8}$/,'')
  const data = {title,project,filename,url,source,scope:key(project),
    links:[link(url),link(source),link(title)].filter(Boolean),
    file:generic.test(stem)?'':file, titleFile:basename(title),
    names:[title, generic.test(stem)?'':stem].map((v,i)=>v?{...parse(v),fromFile:i===1}:null).filter(Boolean)}
  cache.set(row,data)
  return data
}

// Count adjacent pairs after normalizing common Chinese task phrasing.
function similarity(a,b,same,scopeA,scopeB) {
  if (!a.core || !b.core || a.numbers && b.numbers && a.numbers!==b.numbers) return 0
  if (a.negative!==b.negative) return 0
  if (a.action && b.action && a.action!==b.action && /删除|修复|新增|优化|检查|恢复|关闭|取消|禁止|停用/.test(a.action+b.action)) return 0
  if ((scopeB && a.core===scopeB+b.core || scopeA && b.core===scopeA+a.core) && a.numbers===b.numbers) return 92
  if (!same && (a.numeric || b.numeric || generic.test(a.core) || generic.test(b.core))) return 0
  if (a.normalized===b.normalized) return 100
  if (a.core===b.core) return 94
  const [s,l] = a.core.length<=b.core.length ? [a.core,b.core] : [b.core,a.core]
  if (s.length<4 || s.length/l.length<0.72 || a.numeric || b.numeric) return 0
  if (l.includes(s)) return 83
  // Substitutions often describe separate objects (头像/图片, 导出/导入).
  if (s.length===l.length) {
    if ([...s].sort().join('')!==[...l].sort().join('')) return 0
    if (s.includes('导出') && l.includes('导出') && !s.includes('转为')) return 82
    if (/转为|替换|换成|迁移/.test(s)) return 0
  }
  let count=0
  for(let i=0;i<s.length-1;i++) if(l.includes(s.slice(i,i+2))) count++
  return count*2/(s.length+l.length-2)>=0.73 ? 75 : 0
}

export function matches(draft,rows) {
  const a=prepare(draft), best=[]
  const seen=new Set()
  for(const row of rows) {
    if(!row || row===draft || row.id!=null && row.id!=='' && row.id===draft.id) continue
    const b=prepare(row)
    const same=!!a.scope && a.scope===b.scope
    let score=a.links.some(x=>b.links.includes(x)) ? 120 : 0
    if(!score && a.file&&a.file===b.file)score=110
    if (!score && a.scope && b.scope && !same && row.kind!=='project' && draft.kind!=='project') {
      if(a.names[0]?.normalized?.length>=8 && a.names[0].normalized===b.names[0]?.normalized)score=88
      else continue
    }
    if(a.file && (a.file===b.file || a.file===b.titleFile) || b.file && b.file===a.titleFile) score=Math.max(score,110)
    for(const x of a.names) for(const y of b.names) {
      if(x.fromFile && (y.fromFile || /\.[a-z][a-z0-9]{0,8}$/.test(b.titleFile)) || y.fromFile && /\.[a-z][a-z0-9]{0,8}$/.test(a.titleFile)) continue
      const named=row.kind==='project' && x.numbers && !y.numbers && x.base===y.core && !x.negative
      const rank=named ? 86 : similarity(x,y,same,a.scope,b.scope)
      if(rank>score) score=rank
    }
    if(!score) continue
    const id=row.id==null||row.id===''?row:row.id
    if(seen.has(id)) continue
    seen.add(id)
    score+=(same?3:0)+(/^(done|completed|已完成|完成)$/i.test(row.status)?2:0)
    if(best.length===4 && score<=best[3].score) continue
    best.push({row,score})
    best.sort((a,b)=>b.score-a.score)
    if(best.length>4) best.pop()
  }
  return best.map(x=>x.row)
}

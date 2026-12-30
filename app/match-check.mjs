import {matches} from './matches.mjs'
import assert from 'node:assert/strict'

let counter=0
const row = (title, props={})=>({kind:'task',title,...props})
const project = title=>row(title, {kind:'project'})
const scoped = (title,project='青禾')=>row(title, {project})
const pairs = [
  [1,'登录按钮','登陆按钮'],
  [1,'部署到服务器','部署至服务器'],
  [1,'中控站 v1.2.0 正式版','中控站 v1.2.0'],
  [0,'中控站 v1.2.0 正式版','中控站 v1.2.0 测试版'],
  [0,'中控站 v1.2.0 正式版','中控站 v1.2.1'],

  [1,'点击无响应','点击没反应'],
  [1,'用户头像点击无响应','用户头像点击无反应'],
  [1,'中控站交互原型.pdf',row('一份原型稿',{kind:'file',filename:'中控站交互原型.pdf'})],
  [0,'中控站交互原型.docx',row('一份原型稿',{kind:'file',filename:'中控站交互原型.pdf'})],
  [0,'README.md',row('文件',{kind:'file',filename:'README.md'})],
  [0, '实现项目数据备份自动上传到云盘','取消项目数据备份自动上传到云盘'],
  [0, '实现项目数据备份自动上传到云盘','禁止项目数据备份自动上传到云盘'],
  [0, '恢复后台任务邮件通知功能','删除后台任务邮件通知功能'],
  [1,scoped('发布 v1.2.0 版本'),scoped('v1.2.0')],
  [1,scoped('更新1.2.0版'),scoped('v1.2.0')],
  [1,'导出账单为 CSV 文件','将账单导出成CSV'],
  [1,'导出账单为 CSV 文件','导出 CSV 账单'],
  [1,'修复登录页面验证码不显示','登录页的验证码一直显示不出来'],
  [0,'修复登录页面验证码不显示','修复登录页面验证码显示'],
  [0,'修复登录页面验证码不显示','登录页面验证码一直显示'],
  [0,'将用户姓名转为英文','将英文转为用户姓名'],
  [0,'将用户姓名转为英文','将用户姓名转为法文'],

  [1, scoped('修复登录闪退'),row('青禾登录闪退')],
  [1, scoped('修复登录闪退'),scoped('青禾登录闪退')],
  [1, '优化用户登录界面','优化用户登录页面'],
  [1, '修复用户登录问题','修复用户登录错误'],
  [1, '青禾v1.2', project('青禾')],
  [0, '整理产品需求文档','检查产品需求文档'],
  [0, '删除用户登录问题','修复用户登录错误'],
  [0, '删除青禾登录闪退',scoped('修复登录闪退')],
  [0, '青禾 v1.2.3 测试','青禾 v1.2.4 测试'],
  [0, scoped('新增用户头像'),scoped('删除青禾用户头像')],
  [0, scoped('新增用户头像'),scoped('新增白帆用户头像','白帆')],
  [0, '修复消息报错','修复消息不报错'],
  [0, '开启记账系统的月末提醒','关闭记账系统的月末提醒'],

  [1, '修复 青禾 2.1 登录闪退', '青禾 v2.1 修复登录时闪退'],
  [1, '修复青禾登录闪退', '青禾登录闪退修复'],
  [1, '解决照片上传失败的问题', row('修复照片上传失败',{status:'completed'})],
  [1, '知识库，增加批量导入', '知识库新增批量导入功能'],
  [1, '书签管理插件',project('书签管理')],
  [1, '开发一个个人项目中控站',project('个人项目中控站')],
  [1, '青禾',project('青禾')],
  [1, '整理青禾导入文档',row('青禾导入文档',{kind:'file'})],
  [1, '青禾导入文档',row('材料',{kind:'file',filename:'青禾导入文档.pdf'})],
  [1, '支付页面回归测试',row('支付页回归测试记录',{kind:'test'})],
  [1, '离线存储方案',row('决定采用离线存储方案',{kind:'decision'})],
  [1, '青禾 １．２．３ 版',row('青禾 v1.2.3',{kind:'version'})],
  [1, scoped('发布 v1.2.3'),row('1.2.3',{kind:'version',project:'青禾'})],
  [1, '青禾 1.0', row('v1.0',{kind:'version',project:'青禾'})],
  [1, 'Fix  App    Login', 'fix app-login'],
  [1, '更新用户信息页面的头像显示','更新用户信息页头像显示'],
  [1, row('另一个名字',{url:'https://example.org/a/?utm_content=b'}), row('已完成',{source:'https://EXAMPLE.org/a'})],
  [1, row('新名字',{filename:'架构图-v2.png'}), row('旧名字',{filename:'架构图-v2.png'})],
  [0, '', ''],
  [0, '测试', '测试指标预警'],
  [0, '任务管理', '用户管理'],
  [0, '我的个人项目管理工具导入数据','我的个人项目管理工具导出数据'],
  [0, '修复青禾登录闪退','修复青禾退出闪退'],
  [0, '修复青禾登录失败','修复青禾注册失败'],
  [0, '青禾优化数据库查询速度','青禾优化数据库写入速度'],
  [0, '修复移动端用户头像显示异常','修复桌面端用户头像显示异常'],
  [0, '青禾 v1.2.4 修复闪退','青禾 v1.2.5 修复闪退'],
  [0, '青禾 v1.20 修复闪退','青禾 v1.2 修复闪退'],
  [0, '青禾 v1.20 修复闪退','青禾 v12.0 修复闪退'],
  [0, '青禾 v1.20 beta1','青禾 v1.20 beta2'],
  [0, '青禾 v1.20 beta','青禾 v1.20 alpha'],
  [0, 'v1.0', row('v1.0',{kind:'version',project:'青禾'})],
  [0, scoped('移动端登录'),scoped('移动端登录','白帆')],
  [0, '青禾导出到本地', project('青禾')],
  [0, '给青禾添加搜索', project('青禾')],
  [0, '删除收藏夹批量导入功能','增加收藏夹批量导入功能'],
  [0, '整理一月份财务报表', '整理二月份财务报表'],
  [0, '改进手机照片管理器的界面配色','改进手机照片管理器的界面布局'],
  [0, '增加音频播放速度切换功能', '增加视频播放速度切换功能'],
  [0, row('新名字',{url:'https://example.org/a?id=1'}),row('旧名字',{url:'https://example.org/a?id=2'})],
  [0, row('新名字',{source:'手动'}),row('旧名字',{source:'手动'})],
  [0, row('新名字',{filename:'README.md'}),row('旧名字',{filename:'README.md'})],
  [0, row('新名字',{filename:'项目方案.pdf'}),row('旧名字',{filename:'项目方案.doc'})],
  [0, row('已有的工作',{id:'1'}), row('已有的工作',{id:'1'})]
]
let errors=0
for(const [expected,a,b] of pairs) {
  const draft = typeof a==='string'?row(a):a, other = typeof b==='string'?row(b):b
  const result=matches(draft,[other])
  counter++
  if(result.length!==expected || (expected && result[0]!==other)) {
    console.error('expected',expected,'got',result.length, draft,other)
    errors++
  }
}
console.log('pairs:',counter,'failures:',errors)
const history = Array.from({length:9},(_,i)=>({id:i+1,kind:'task',title:'个人账本自动分类',status:i===8?'completed':'open'}))
assert.equal(matches(row('个人账本自动分类'),history).length,4)
assert.ok(matches(row('个人账本自动分类'),history).includes(history[8]))
assert.equal(matches(row('个人账本自动分类'),[history[0],history[0],{...history[0]}]).length,1)
const one = row('个人账本自动分类')
assert.equal(matches(row('个人账本自动分类'),[one]).length,1)
one.title='账户设置'
assert.equal(matches(row('个人账本自动分类'),[one]).length,0)
assert.deepEqual(matches({},[{}, {}, null]),[])
console.log('ordering, identity, cap, mutations, missing fields passed')
if(errors) process.exitCode=1

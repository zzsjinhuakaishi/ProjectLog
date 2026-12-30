import { build } from 'esbuild'
import { readFile, writeFile, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { basename } from 'node:path'

import { base } from './app/model.mjs'

if (base.length !== 0) throw Error('公开发行版须从空项目库启动。请清除预置项目后构建。')
const root = fileURLToPath(new URL('.', import.meta.url))
const common = {
  absWorkingDir: root,
  bundle: true,
  charset: 'utf8',
  write: false,
  legalComments: 'inline',
  logLevel: 'silent'
}
const client = await build({
  ...common,
  entryPoints: ['portable/browser.jsx'],
  outfile: 'browser.js',
  minify: true,
  platform: 'browser',
  jsx: 'automatic',
  target: 'es2022',
  define: { 'process.env.NODE_ENV': '"production"' }
})
const scripts = Object.fromEntries(client.outputFiles.map(f => [basename(f.path), f.text]))
if (!scripts['browser.js'] || !scripts['browser.css']) throw Error('缺少界面脚本或样式')
const read = path => readFile(new URL(path, import.meta.url), 'utf8')
const notices = await Promise.all(['react', 'react-dom', 'scheduler', 'lucide-react'].map(
  async name => name + '\n' + await read('./node_modules/' + name + '/LICENSE')
))
const server = await build({
  ...common,
  entryPoints: ['portable/main.mjs'],
  outfile: 'ProjectLog.mjs',
  platform: 'node',
  target: 'node22.13',
  format: 'esm',
  define: {
    __CLIENT__: JSON.stringify(scripts['browser.js']),
    __STYLES__: JSON.stringify(scripts['browser.css']),
    __ICON__: JSON.stringify(await read('./public/favicon.svg'))
  },
  banner: { js: '/* ProjectLog · Run with node ProjectLog.mjs or node ProjectLog.mjs --mcp\n' +
    notices.join('\n').replaceAll('*/', '* /') + '\n*/' }
})
if (server.outputFiles.length !== 1) throw Error('构建未生成单文件程序')
const temp = new URL('./.ProjectLog.' + process.pid + '.tmp', import.meta.url)
await writeFile(temp, server.outputFiles[0].contents)
await rename(temp, new URL('./ProjectLog.mjs', import.meta.url))
console.log('ProjectLog.mjs 生成成功，可独立运行。')

import './globals.css'
export const metadata = { title: '项目追踪', description: '统一管理项目、任务、版本、验收和复查',icons:{icon:'/favicon.svg'} }
export default function Layout({children}:{children: React.ReactNode}) {return <html lang="zh-CN"><body>{children}</body></html>}

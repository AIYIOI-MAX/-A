import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

const NAV_ITEMS = [
  { to: '/dashboard', title: '数据分析页', shortLabel: '数', label: '数据分析页' },
  { to: '/overview', title: '素材决策页', shortLabel: '材', label: '素材决策页' },
  { to: '/material-library', title: '素材分类录入', shortLabel: '分', label: '素材分类录入' },
  {
    to: '/material-recommendations',
    title: '素材投放建议',
    shortLabel: '荐',
    label: '素材投放建议',
  },
  { to: '/kpi-progress', title: 'KPI完成度', shortLabel: 'K', label: 'KPI完成度' },
  { to: '/account-operations', title: '账户操作监控', shortLabel: '账', label: '账户操作监控' },
] as const

function MainLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false)

  return (
    <div className="min-h-screen bg-[#f6f6f3] text-[#211922]">
      <div className="flex min-h-screen items-start">
        <aside
          className={`sticky top-0 h-screen shrink-0 self-start border-r border-[#e5e5e0] bg-[linear-gradient(180deg,rgba(255,255,255,0.98)_0%,rgba(246,246,243,0.96)_100%)] backdrop-blur-sm transition-all duration-300 ${
            isCollapsed ? 'w-[72px]' : 'w-[228px]'
          }`}
        >
          <div className="flex h-screen flex-col overflow-y-auto">
            <div
              className={`border-b border-[#e5e5e0] ${
                isCollapsed ? 'px-3 py-6' : 'px-6 py-6'
              }`}
            >
              <div className={isCollapsed ? 'flex justify-center' : ''}>
                <h1
                  className={`font-bold tracking-normal text-[#211922] transition-all duration-300 ${
                    isCollapsed ? 'text-base' : 'text-lg'
                  }`}
                >
                  {isCollapsed ? '\u6570' : '\u6570\u636e\u540e\u53f0'}
                </h1>
              </div>

              {!isCollapsed ? (
                <p className="mt-1.5 text-xs font-medium tracking-normal text-[#62625b]">
                  {'\u7cfb\u7edf\u9aa8\u67b6\u9636\u6bb5'}
                </p>
              ) : null}
            </div>

            <nav className={`flex-1 ${isCollapsed ? 'p-2.5' : 'p-4'}`}>
              {NAV_ITEMS.map((item, index) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.title}
                  className={({ isActive }) =>
                    [
                      'group relative flex items-center overflow-hidden whitespace-nowrap rounded-[16px] text-sm transition-all duration-200',
                      index === 0 ? '' : 'mt-2',
                      isCollapsed ? 'justify-center px-0 py-3 text-center' : 'px-4 py-3',
                      isActive
                        ? 'bg-[#e60023] text-white'
                        : 'bg-transparent text-[#62625b] hover:bg-[#e5e5e0] hover:text-[#211922]',
                    ].join(' ')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        aria-hidden="true"
                        className={`absolute left-0 top-[9px] bottom-[9px] w-[3px] rounded-r-full transition-all duration-200 ${
                          isActive
                            ? 'bg-white opacity-100'
                            : 'bg-[#e60023] opacity-0 group-hover:opacity-70'
                        }`}
                      />
                      <span
                        className={`relative tracking-normal ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {isCollapsed ? item.shortLabel : item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              ))}
            </nav>

            <div className={`${isCollapsed ? 'p-2.5' : 'p-4 pt-0'}`}>
              <button
                type="button"
                onClick={() => setIsCollapsed((prev) => !prev)}
                aria-label={
                  isCollapsed
                    ? '\u5c55\u5f00\u4fa7\u8fb9\u680f'
                    : '\u6298\u53e0\u4fa7\u8fb9\u680f'
                }
                title={
                  isCollapsed
                    ? '\u5c55\u5f00\u4fa7\u8fb9\u680f'
                    : '\u6298\u53e0\u4fa7\u8fb9\u680f'
                }
                className={`flex h-10 w-full items-center rounded-[16px] border border-[#e5e5e0] bg-[#e5e5e0] text-sm font-medium text-[#211922] transition-all duration-300 hover:bg-[#e0e0d9] hover:text-[#211922] ${
                  isCollapsed ? 'justify-center' : 'justify-center gap-2'
                }`}
              >
                <span className="text-base leading-none">{isCollapsed ? '>' : '<'}</span>
                {!isCollapsed ? <span>{'\u6536\u8d77'}</span> : null}
              </button>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default MainLayout

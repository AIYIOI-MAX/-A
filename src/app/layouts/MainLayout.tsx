import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'

const NAV_ITEMS = [
  {
    to: '/dashboard',
    title: '\u6570\u636e\u5206\u6790\u9875',
    shortLabel: '\u6570',
    label: '\u6570\u636e\u5206\u6790\u9875',
  },
  {
    to: '/overview',
    title: '\u7d20\u6750\u51b3\u7b56\u9875',
    shortLabel: '\u6750',
    label: '\u7d20\u6750\u51b3\u7b56\u9875',
  },
  {
    to: '/material-library',
    title: '\u7d20\u6750\u5206\u7c7b\u5f55\u5165',
    shortLabel: '\u5206',
    label: '\u7d20\u6750\u5206\u7c7b\u5f55\u5165',
  },
  {
    to: '/material-recommendations',
    title: '\u7d20\u6750\u6295\u653e\u5efa\u8bae',
    shortLabel: '\u8350',
    label: '\u7d20\u6750\u6295\u653e\u5efa\u8bae',
  },
  {
    to: '/kpi-progress',
    title: 'KPI\u5b8c\u6210\u5ea6',
    shortLabel: 'K',
    label: 'KPI\u5b8c\u6210\u5ea6',
  },
  {
    to: '/account-operations',
    title: '\u8d26\u6237\u64cd\u4f5c\u76d1\u63a7',
    shortLabel: '\u8d26',
    label: '\u8d26\u6237\u64cd\u4f5c\u76d1\u63a7',
  },
] as const

function MainLayout() {
  const [isCollapsed, setIsCollapsed] = useState(false)

  return (
    <div className="admin-shell min-h-screen bg-[#f3f7fc] text-[#172033]">
      <div className="admin-shell__frame flex min-h-screen items-start">
        <aside
          className={`admin-shell__sidebar sticky top-0 h-screen shrink-0 self-start border-r border-[#d8e0ec] bg-white transition-all duration-300 ${
            isCollapsed ? 'admin-shell__sidebar--collapsed w-[72px]' : 'w-[228px]'
          }`}
        >
          <div className="admin-shell__sidebar-scroll flex h-screen flex-col overflow-y-auto">
            <div
              className={`admin-shell__brand border-b border-[#d8e0ec] ${
                isCollapsed ? 'px-3 py-6' : 'px-6 py-6'
              }`}
            >
              <div className={isCollapsed ? 'flex justify-center' : ''}>
                <h1
                  className={`admin-shell__title font-bold tracking-normal text-[#172033] transition-all duration-300 ${
                    isCollapsed ? 'text-base' : 'text-lg'
                  }`}
                >
                  <span className="admin-shell__title-full">{'\u6570\u636e\u540e\u53f0'}</span>
                  <span className="admin-shell__title-short">{'\u6570'}</span>
                </h1>
              </div>

              {!isCollapsed ? (
                <p className="admin-shell__subtitle mt-1.5 text-xs font-medium tracking-normal text-[#4e5f7a]">
                  {'\u7cfb\u7edf\u9aa8\u67b6\u9636\u6bb5'}
                </p>
              ) : null}
            </div>

            <nav className={`admin-shell__nav flex-1 ${isCollapsed ? 'p-2.5' : 'p-4'}`}>
              {NAV_ITEMS.map((item, index) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  title={item.title}
                  className={({ isActive }) =>
                    [
                      'admin-shell__nav-link',
                      isActive ? 'admin-shell__nav-link--active' : '',
                      'group relative flex items-center overflow-hidden whitespace-nowrap rounded-lg text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b7fff]/30',
                      index === 0 ? '' : 'mt-2',
                      isCollapsed ? 'justify-center px-0 py-3 text-center' : 'px-4 py-3',
                      isActive
                        ? 'bg-[#176bff] text-white'
                        : 'bg-transparent text-[#4e5f7a] hover:bg-[#eaf3ff] hover:text-[#0f56d9]',
                    ].join(' ')
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span
                        aria-hidden="true"
                        className={`admin-shell__active-marker absolute left-0 top-[9px] bottom-[9px] w-[3px] rounded-r-full transition-all duration-200 ${
                          isActive
                            ? 'bg-white opacity-100'
                            : 'bg-[#176bff] opacity-0 group-hover:opacity-70'
                        }`}
                      />
                      <span
                        className={`admin-shell__nav-label admin-shell__nav-label--full relative tracking-normal ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {item.label}
                      </span>
                      <span
                        className={`admin-shell__nav-label admin-shell__nav-label--short relative tracking-normal ${
                          isActive ? 'font-semibold' : 'font-medium'
                        }`}
                      >
                        {item.shortLabel}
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
                className={`admin-shell__collapse flex h-10 w-full items-center rounded-lg border border-[#d8e0ec] bg-[#f8fbff] text-sm font-medium text-[#172033] transition-all duration-300 hover:border-[#2b7fff] hover:bg-[#eaf3ff] hover:text-[#0f56d9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2b7fff]/30 ${
                  isCollapsed ? 'justify-center' : 'justify-center gap-2'
                }`}
              >
                <span className="text-base leading-none">{isCollapsed ? '>' : '<'}</span>
                {!isCollapsed ? (
                  <span className="admin-shell__collapse-label">{'\u6536\u8d77'}</span>
                ) : null}
              </button>
            </div>
          </div>
        </aside>

        <main className="admin-shell__main min-w-0 flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default MainLayout

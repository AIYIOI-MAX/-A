import { NavLink, Outlet } from 'react-router-dom'

function MainLayout() {
  return (
    <div className="min-h-screen bg-[#f5f7fb]">
      <div className="flex min-h-screen">
        <aside className="w-[220px] border-r border-gray-200 bg-white">
          <div className="border-b border-gray-100 px-6 py-5">
            <h1 className="text-lg font-bold text-gray-900">数据后台</h1>
            <p className="mt-1 text-xs text-gray-500">系统骨架阶段</p>
          </div>

          <nav className="p-4">
            <NavLink
              to="/dashboard"
              className={({ isActive }) =>
                `block rounded-xl px-4 py-3 text-sm font-medium ${
                  isActive
                    ? 'bg-blue-500 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`
              }
            >
              数据分析页
            </NavLink>
          </nav>
        </aside>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

export default MainLayout
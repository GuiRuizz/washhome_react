import { createFileRoute, Link, Outlet } from '@tanstack/react-router'

// Store management inside the admin panel, with its own sub-navigation.
export const Route = createFileRoute('/_app/admin_/store')({
  component: AdminStoreLayout,
})

const TABS = [
  { to: '/admin/store', label: 'Visão geral', exact: true },
  { to: '/admin/store/products', label: 'Produtos' },
  { to: '/admin/store/orders', label: 'Pedidos' },
  { to: '/admin/store/categories', label: 'Categorias' },
  { to: '/admin/store/sellers', label: 'Parceiros' },
] as const

function AdminStoreLayout() {
  return (
    <div>
      <nav aria-label="Gestão da loja" className="-mx-5 mb-6 overflow-x-auto overflow-y-hidden border-b border-border px-5 [scrollbar-width:none] sm:mx-0 sm:px-0">
        <div className="flex w-max gap-1">
          {TABS.map((t) => (
            <Link
              key={t.to}
              to={t.to}
              activeOptions={{ exact: 'exact' in t, includeSearch: false }}
              className="-mb-px flex h-11 items-center border-b-2 border-transparent px-3 text-sm font-medium whitespace-nowrap text-muted transition-colors hover:text-fg"
              activeProps={{ className: '!border-primary !text-fg font-semibold' }}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </nav>
      <Outlet />
    </div>
  )
}

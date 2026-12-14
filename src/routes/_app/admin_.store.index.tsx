import { createFileRoute, Link } from '@tanstack/react-router'
import { ClipboardCheck } from 'lucide-react'
import { StoreDashboard } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/admin_/store/')({
  head: () => ({ meta: [{ title: 'Loja · Painel Wash Home' }] }),
  component: () => (
    <div>
      <PageHeader title="Loja" subtitle="Vendas, comissões e catálogo de todos os vendedores" />
      <StoreDashboard
        base="admin/store"
        extra={
          <Link
            to="/admin/store/products"
            search={{ status: 'pending_review' }}
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-sm font-medium transition-colors hover:border-primary/50"
          >
            <ClipboardCheck className="size-5 text-primary" />
            Ver a fila de produtos aguardando aprovação
          </Link>
        }
      />
    </div>
  ),
})

import { createFileRoute, Link } from '@tanstack/react-router'
import { ClipboardCheck } from 'lucide-react'
import { StoreDashboard } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/')({
  head: () => ({ meta: [{ title: m.store_wash_home_dashboard() }] }),
  component: () => (
    <div>
      <PageHeader title={m.store()} subtitle={m.sales_commissions_and_catalog_of_all_sellers()} />
      <StoreDashboard
        base="admin/store"
        extra={
          <Link
            to="/admin/store/products"
            search={{ status: 'pending_review' }}
            className="flex items-center gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 text-sm font-medium transition-colors hover:border-primary/50"
          >
            <ClipboardCheck className="size-5 text-primary" />
            {m.see_the_products_waiting_for_approval()}
          </Link>
        }
      />
    </div>
  ),
})

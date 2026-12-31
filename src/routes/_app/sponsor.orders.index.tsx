import { createFileRoute } from '@tanstack/react-router'
import { DeliveriesList } from '~/components/store/deliveries'
import { PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/orders/')({
  head: () => ({ meta: [{ title: m.orders_partner_panel() }] }),
  component: () => (
    <div>
      <PageHeader title={m.orders()} subtitle={m.paid_orders_with_your_products_pack_ship()} />
      <DeliveriesList base="sponsor" />
    </div>
  ),
})

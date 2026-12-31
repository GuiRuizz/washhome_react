import { createFileRoute } from '@tanstack/react-router'
import { DeliveryDetail } from '~/components/store/deliveries'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/orders/$deliveryId')({
  head: () => ({ meta: [{ title: m.order_partner_panel() }] }),
  component: () => <DeliveryDetail base="sponsor" id={Route.useParams().deliveryId} />,
})

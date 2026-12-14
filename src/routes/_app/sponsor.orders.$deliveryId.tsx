import { createFileRoute } from '@tanstack/react-router'
import { DeliveryDetail } from '~/components/store/deliveries'

export const Route = createFileRoute('/_app/sponsor/orders/$deliveryId')({
  head: () => ({ meta: [{ title: 'Pedido · Painel do parceiro' }] }),
  component: () => <DeliveryDetail base="sponsor" id={Route.useParams().deliveryId} />,
})

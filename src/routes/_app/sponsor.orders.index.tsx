import { createFileRoute } from '@tanstack/react-router'
import { DeliveriesList } from '~/components/store/deliveries'
import { PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/sponsor/orders/')({
  head: () => ({ meta: [{ title: 'Pedidos · Painel do parceiro' }] }),
  component: () => (
    <div>
      <PageHeader title="Pedidos" subtitle="Pedidos pagos com produtos seus. Separe, envie e informe o rastreio." />
      <DeliveriesList base="sponsor" />
    </div>
  ),
})

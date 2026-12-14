import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { StoreDashboard } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'
import { sponsorMeQuery } from '~/lib/store'

export const Route = createFileRoute('/_app/sponsor/')({
  head: () => ({ meta: [{ title: 'Painel do parceiro · Wash Home' }] }),
  component: SponsorHome,
})

function SponsorHome() {
  const me = useQuery(sponsorMeQuery)
  return (
    <div>
      <PageHeader
        title={me.data?.name ?? 'Painel do parceiro'}
        subtitle={me.data ? `Comissão da Wash Home: ${me.data.commissionPercent.toLocaleString('pt-BR')}% por venda${me.data.plan ? ` · plano ${me.data.plan}` : ''}` : 'Suas vendas na loja Wash Home'}
      />
      <StoreDashboard base="sponsor" />
    </div>
  )
}

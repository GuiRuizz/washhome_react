import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { StoreDashboard } from '~/components/store/panel'
import { PageHeader } from '~/components/ui'
import { sponsorMeQuery } from '~/lib/store'
import { decimal } from '~/lib/i18n'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/sponsor/')({
  head: () => ({ meta: [{ title: m.partner_panel_wash_home() }] }),
  component: SponsorHome,
})

function SponsorHome() {
  const me = useQuery(sponsorMeQuery)
  return (
    <div>
      <PageHeader
        title={me.data?.name ?? m.partner_panel()}
        subtitle={me.data ? m.wash_home_commission_per_sale({ percent: decimal.format(me.data.commissionPercent), plan: me.data.plan ? m.plan({ plan: me.data.plan }) : '' }) : m.your_sales_in_the_wash_home_store()}
      />
      <StoreDashboard base="sponsor" />
    </div>
  )
}

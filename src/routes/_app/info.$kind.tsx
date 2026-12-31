import { createFileRoute, notFound } from '@tanstack/react-router'
import { Card, PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

// Static pages from app_router.dart (_infoTitle/_infoSections), updated for the
// API-backed version: data now lives on the Wash Home servers.
const pages: Record<string, { title: string; sections: Array<[string, string]> }> = {
  payments: {
    get title() { return m.payment_methods() },
    get sections(): Array<[string, string]> {
      return [
        ['Pix', m.instant_payment_you_get_the_confirmation_right()],
        [m.credit_card(), m.payment_processed_securely_by_stripe_card_data()],
        [m.cash_pix_on_site(), m.arrange_the_payment_directly_with_the_washer()],
      ]
    },
  },
  terms: {
    get title() { return m.terms_of_use() },
    get sections(): Array<[string, string]> {
      return [
        [m.using_the_service(), m.wash_home_connects_you_to_washers_who()],
        [m.cancellation(), m.you_can_cancel_the_order_while_it()],
        [m.responsibility(), m.enter_the_correct_address_and_vehicle_and()],
      ]
    },
  },
  privacy: {
    get title() { return m.privacy_policy() },
    get sections(): Array<[string, string]> {
      return [
        [m.account_data(), m.name_e_mail_phone_vehicles_addresses_and()],
        [m.session(), m.your_session_uses_secure_cookies_httponly_the()],
        [m.local_preferences(), m.theme_and_notifications_are_saved_only_in()],
      ]
    },
  },
  help: {
    get title() { return m.help_and_support() },
    get sections(): Array<[string, string]> {
      return [
        [m.how_it_works(), m.register_your_vehicle_and_address_choose_the()],
        [m.need_help(), m.during_the_service_use_the_call_and()],
      ]
    },
  },
}

export const Route = createFileRoute('/_app/info/$kind')({
  loader: ({ params }) => {
    const page = pages[params.kind]
    if (!page) throw notFound()
    return { ...page }
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? m.information()} · Wash Home` }] }),
  component: InfoPage,
})

function InfoPage() {
  const page = Route.useLoaderData()
  return (
    <div className="max-w-2xl">
      <PageHeader title={page.title} back="/profile" />
      <div className="space-y-3">
        {page.sections.map(([title, text]) => (
          <Card key={title}>
            <p className="font-semibold">{title}</p>
            <p className="mt-1 text-sm text-muted">{text}</p>
          </Card>
        ))}
      </div>
    </div>
  )
}

import { createFileRoute, notFound } from '@tanstack/react-router'
import { Card, PageHeader } from '~/components/ui'

// Static pages from app_router.dart (_infoTitle/_infoSections), updated for the
// API-backed version: data now lives on the Wash Home servers.
const pages: Record<string, { title: string; sections: Array<[string, string]> }> = {
  payments: {
    title: 'Formas de pagamento',
    sections: [
      ['Pix', 'Pagamento instantâneo. Você recebe a confirmação na hora e pode pagar antecipadamente ou no atendimento.'],
      ['Cartão de crédito', 'Pagamento processado com segurança pela Stripe. Os dados do cartão nunca passam pelos nossos servidores.'],
      ['Dinheiro / Pix na hora', 'Combine o pagamento diretamente com o Washer ao final do atendimento.'],
    ],
  },
  terms: {
    title: 'Termos de uso',
    sections: [
      ['Uso do serviço', 'O Wash Home conecta você a Washers que vão até o endereço informado no horário agendado.'],
      ['Cancelamento', 'Você pode cancelar o pedido enquanto ele estiver solicitado ou aceito. Pagamentos já realizados são estornados.'],
      ['Responsabilidade', 'Informe corretamente o endereço, o veículo e se há água e energia no local para garantir o atendimento.'],
    ],
  },
  privacy: {
    title: 'Política de privacidade',
    sections: [
      ['Dados da conta', 'Nome, e-mail, telefone, veículos, endereços e pedidos ficam armazenados nos servidores do Wash Home para operar o serviço.'],
      ['Sessão', 'Sua sessão usa cookies seguros (httpOnly); o navegador não tem acesso direto aos tokens.'],
      ['Preferências locais', 'Tema e notificações ficam salvos apenas neste navegador.'],
    ],
  },
  help: {
    title: 'Ajuda e suporte',
    sections: [
      ['Como funciona', 'Cadastre seu veículo e endereço, escolha o serviço, o horário e acompanhe o Washer pelo mapa.'],
      ['Precisa de ajuda?', 'Durante o atendimento, use os botões de ligação e chat na tela de acompanhamento.'],
    ],
  },
}

export const Route = createFileRoute('/_app/info/$kind')({
  loader: ({ params }) => {
    const page = pages[params.kind]
    if (!page) throw notFound()
    return page
  },
  head: ({ loaderData }) => ({ meta: [{ title: `${loaderData?.title ?? 'Informações'} · Wash Home` }] }),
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

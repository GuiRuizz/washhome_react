import { useQuery } from '@tanstack/react-query'
import { createFileRoute, Link, Outlet, redirect, useLocation } from '@tanstack/react-router'
import { CalendarClock, MapPinned, Sparkles } from 'lucide-react'
import { z } from 'zod'
import { Logo, Waterline } from '~/components/ui'
import { FeatureUnavailable, featureOfPath, featuresQuery, isOn } from '~/lib/features'
import { homeFor } from '~/lib/models'

// Public auth area. The left panel replaces the Flutter onboarding carousel.
const highlights = [
  {
    icon: Sparkles,
    title: 'Lavagem onde você estiver',
    text: 'Escolha o serviço e o Washer vai até sua casa ou trabalho.',
  },
  {
    icon: CalendarClock,
    title: 'Agende em poucos passos',
    text: 'Veículo, serviço, endereço, horário e pronto.',
  },
  {
    icon: MapPinned,
    title: 'Acompanhe em tempo real',
    text: 'Veja o status do pedido e a posição do Washer no mapa.',
  },
]

export const Route = createFileRoute('/_auth')({
  validateSearch: z.object({ redirect: z.string().optional() }),
  beforeLoad: ({ context, search }) => {
    if (context.user) throw redirect({ to: search.redirect ?? homeFor(context.user.role) })
  },
  component: AuthLayout,
})

function AuthLayout() {
  const features = useQuery(featuresQuery).data
  const pageFeature = featureOfPath(useLocation({ select: (l) => l.pathname }))
  const pageOff = pageFeature !== undefined && !isOn(features, pageFeature)
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-12 text-white lg:flex">
        <Link to="/" className="self-start">
          <Logo onDark />
        </Link>
        <div className="relative z-10 max-w-md">
          <h2 className="font-display text-5xl leading-[1.05] font-extrabold">
            Seu carro limpo, sem sair do lugar.
          </h2>
          <ul className="mt-12 space-y-7">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-[var(--radius-control)] bg-white/8 text-signal ring-1 ring-white/10">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="mt-0.5 text-sm text-white/65">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/45">© {new Date().getFullYear()} Wash Home</p>
        <Waterline className="!-right-64 !-bottom-80" />
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <Link to="/" className="mb-10 inline-block lg:hidden">
            <Logo />
          </Link>
          {pageOff ? <FeatureUnavailable /> : <Outlet />}
        </div>
      </main>
    </div>
  )
}

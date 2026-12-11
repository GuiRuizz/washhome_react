import { createFileRoute, Outlet, redirect } from '@tanstack/react-router'
import { CalendarClock, MapPinned, Sparkles } from 'lucide-react'
import { z } from 'zod'
import { Logo } from '~/components/ui'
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
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1.1fr_1fr]">
      <aside className="bg-metal relative hidden flex-col justify-between overflow-hidden p-12 text-white lg:flex">
        <Logo onDark />
        <div className="relative z-10 max-w-md">
          <h2 className="text-4xl leading-tight font-bold tracking-tight">
            Seu carro limpo, sem sair do lugar.
          </h2>
          <ul className="mt-10 space-y-6">
            {highlights.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-[var(--radius-control)] bg-white/15">
                  <Icon className="size-5" />
                </span>
                <div>
                  <p className="font-semibold">{title}</p>
                  <p className="text-sm text-white/80">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <p className="text-sm text-white/70">© Wash Home</p>
        <div className="pointer-events-none absolute -right-32 -bottom-32 size-[28rem] rounded-full bg-white/10 blur-2xl" />
      </aside>
      <main className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <Logo />
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  )
}

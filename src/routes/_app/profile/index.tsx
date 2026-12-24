import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import {
  Bell,
  Car,
  ChevronRight,
  CreditCard,
  FileText,
  GraduationCap,
  LifeBuoy,
  LogOut,
  MapPin,
  Monitor,
  Moon,
  Pencil,
  Shield,
  Sun,
} from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { TutorialDialog } from '~/components/tutorial'
import { useNotificationsPreference, useThemePreference } from '~/components/providers'
import { Avatar, Button, PageHeader, Switch, cx } from '~/components/ui'
import { THEME_PREFERENCES, themePreferenceLabel, type ThemePreference } from '~/lib/models'
import { useLogout } from '~/lib/queries'

export const Route = createFileRoute('/_app/profile/')({
  head: () => ({ meta: [{ title: 'Perfil · Wash Home' }] }),
  component: ProfilePage,
})

const themeIcons: Record<ThemePreference, ReactNode> = {
  system: <Monitor className="size-4" />,
  light: <Sun className="size-4" />,
  dark: <Moon className="size-4" />,
}

function ProfilePage() {
  const { user } = Route.useRouteContext()
  const navigate = useNavigate()
  const logout = useLogout()
  const [theme, setTheme] = useThemePreference()
  const [notifications, setNotifications] = useNotificationsPreference()
  const [tips, setTips] = useState(false)

  return (
    <div className="max-w-2xl">
      <PageHeader title="Perfil" />

      <div className="flex items-center gap-4 shadow-card rounded-[var(--radius-card)] border border-border bg-surface p-5">
        <Avatar name={user.name} photoUrl={user.photoUrl} size={64} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-semibold">{user.name}</p>
          <p className="truncate text-sm text-muted">{user.email}</p>
        </div>
        <Link to="/profile/edit">
          <Button variant="secondary" size="sm" icon={<Pencil className="size-4" />}>
            Editar
          </Button>
        </Link>
      </div>

      {user.role === 'customer' && (
        <Group title="Minha conta">
          <NavRow to="/vehicles" icon={<Car />} label="Meus veículos" />
          <NavRow to="/addresses" icon={<MapPin />} label="Endereços" />
          <NavRow to="/info/$kind" params={{ kind: 'payments' }} icon={<CreditCard />} label="Formas de pagamento" />
        </Group>
      )}

      <Group title="Preferências">
        <div className="p-4">
          <p className="mb-3 text-sm font-medium">Tema</p>
          <div role="radiogroup" className="grid grid-cols-3 gap-1 rounded-[var(--radius-control)] bg-bg p-1">
            {THEME_PREFERENCES.map((pref) => (
              <button
                key={pref}
                type="button"
                role="radio"
                aria-checked={theme === pref}
                onClick={() => setTheme(pref)}
                className={cx(
                  'flex h-10 cursor-pointer items-center justify-center gap-2 rounded-[7px] text-sm font-medium transition',
                  theme === pref ? 'bg-primary text-white' : 'text-muted hover:text-fg',
                )}
              >
                {themeIcons[pref]}
                {themePreferenceLabel[pref]}
              </button>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-3 p-4">
          <Bell className="size-5 text-primary" />
          <span className="flex-1 text-sm font-medium">Notificações</span>
          <Switch checked={notifications} onChange={setNotifications} label="Notificações" />
        </label>
      </Group>

      <Group title="Suporte">
        {user.role === 'customer' && (
          <button
            type="button"
            onClick={() => setTips(true)}
            className="flex w-full cursor-pointer items-center gap-3 p-4 text-left text-sm font-medium transition hover:bg-border/40"
          >
            <GraduationCap className="size-5 text-primary" />
            <span className="flex-1">Ver tutorial</span>
            <ChevronRight className="size-4 text-muted" />
          </button>
        )}
        <NavRow to="/info/$kind" params={{ kind: 'help' }} icon={<LifeBuoy />} label="Ajuda e suporte" />
        <NavRow to="/info/$kind" params={{ kind: 'terms' }} icon={<FileText />} label="Termos de uso" />
        <NavRow to="/info/$kind" params={{ kind: 'privacy' }} icon={<Shield />} label="Política de privacidade" />
      </Group>

      <Button
        block
        variant="destructive"
        className="mt-8"
        icon={<LogOut className="size-5" />}
        loading={logout.isPending}
        onClick={() => logout.mutate(undefined, { onSettled: () => navigate({ to: '/login' }) })}
      >
        Sair da conta
      </Button>
      <TutorialDialog role={user.role} open={tips} onClose={() => setTips(false)} />
    </div>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <div className="divide-y divide-border overflow-hidden shadow-card rounded-[var(--radius-card)] border border-border bg-surface">
        {children}
      </div>
    </section>
  )
}

function NavRow({
  to,
  params,
  icon,
  label,
}: {
  to: '/vehicles' | '/addresses' | '/info/$kind'
  params?: { kind: string }
  icon: ReactNode
  label: string
}) {
  return (
    <Link
      to={to}
      params={params as never}
      className="flex items-center gap-3 p-4 text-sm font-medium transition hover:bg-border/40"
    >
      <span className="text-primary [&>svg]:size-5">{icon}</span>
      <span className="flex-1">{label}</span>
      <ChevronRight className="size-4 text-muted" />
    </Link>
  )
}

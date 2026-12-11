import { createFileRoute, redirect } from '@tanstack/react-router'
import { homeFor } from '~/lib/models'

export const Route = createFileRoute('/')({
  beforeLoad: ({ context }) => {
    throw redirect({ to: context.user ? homeFor(context.user.role) : '/login' })
  },
})

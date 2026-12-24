import { createFileRoute } from '@tanstack/react-router'
import { PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { TutorialDialog, TutorialList } from '~/components/tutorial'
import { Button, PageHeader } from '~/components/ui'

export const Route = createFileRoute('/_app/washer/tutorials')({
  head: () => ({ meta: [{ title: 'Tutoriais · Wash Home' }] }),
  component: TutorialsPage,
})

function TutorialsPage() {
  const [tips, setTips] = useState(false)
  return (
    <div className="space-y-4">
      <PageHeader
        title="Tutoriais"
        subtitle="Como usar o Wash Home do primeiro serviço ao saque."
        action={
          <Button variant="secondary" size="sm" icon={<PlayCircle className="size-4" />} onClick={() => setTips(true)}>
            Ver as dicas
          </Button>
        }
      />
      <TutorialList role="provider" />
      <TutorialDialog role="provider" open={tips} onClose={() => setTips(false)} />
    </div>
  )
}

import { createFileRoute } from '@tanstack/react-router'
import { PlayCircle } from 'lucide-react'
import { useState } from 'react'
import { TutorialDialog, TutorialList } from '~/components/tutorial'
import { Button, PageHeader } from '~/components/ui'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/washer/tutorials')({
  head: () => ({ meta: [{ title: m.tutorials_wash_home() }] }),
  component: TutorialsPage,
})

function TutorialsPage() {
  const [tips, setTips] = useState(false)
  return (
    <div className="space-y-4">
      <PageHeader
        title={m.tutorials()}
        subtitle={m.how_to_use_wash_home_from_the()}
        action={
          <Button variant="secondary" size="sm" icon={<PlayCircle className="size-4" />} onClick={() => setTips(true)}>
            {m.see_the_tips()}
          </Button>
        }
      />
      <TutorialList role="provider" />
      <TutorialDialog role="provider" open={tips} onClose={() => setTips(false)} />
    </div>
  )
}

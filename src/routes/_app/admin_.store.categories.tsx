import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, Field, PageHeader, Skeleton, Switch, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { adminCategoriesQuery, useDeleteCategory, useSaveCategory, type Category } from '~/lib/store'
import { m } from '~/paraglide/messages'

export const Route = createFileRoute('/_app/admin_/store/categories')({
  head: () => ({ meta: [{ title: m.categories_store() }] }),
  component: CategoriesPage,
})

type Editing = { category?: Category; parentId?: string }

function CategoriesPage() {
  const categories = useQuery(adminCategoriesQuery)
  const remove = useDeleteCategory()
  const toast = useToast()
  const [editing, setEditing] = useState<Editing>()
  const [deleting, setDeleting] = useState<Category>()

  return (
    <div>
      <PageHeader
        title={m.categories()}
        subtitle={m.two_levels_category_and_subcategory_inactive_categories()}
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing({})}>
            <span className="hidden sm:inline">{m.new_category()}</span>
          </Button>
        }
      />
      {categories.isPending ? (
        <Skeleton className="h-96" />
      ) : categories.isError ? (
        <ErrorState message={errorMessage(categories.error)} onRetry={() => categories.refetch()} />
      ) : categories.data.length === 0 ? (
        <EmptyState icon={<FolderTree />} title={m.no_categories()} />
      ) : (
        <ul className="space-y-3">
          {categories.data.map((root) => (
            <li key={root.id} className="shadow-card rounded-[var(--radius-card)] border border-border bg-surface">
              <Row category={root} onEdit={() => setEditing({ category: root })} onDelete={() => setDeleting(root)} />
              <ul className="border-t border-border pl-6">
                {root.children?.map((c) => (
                  <li key={c.id} className="border-b border-border last:border-b-0">
                    <Row category={c} onEdit={() => setEditing({ category: c })} onDelete={() => setDeleting(c)} />
                  </li>
                ))}
                <li>
                  <button
                    type="button"
                    onClick={() => setEditing({ parentId: root.id })}
                    className="flex h-11 cursor-pointer items-center gap-2 px-4 text-sm font-medium text-primary hover:underline dark:text-primary-light"
                  >
                    <Plus className="size-4" /> {m.subcategory_in({ name: root.name })}
                  </button>
                </li>
              </ul>
            </li>
          ))}
        </ul>
      )}

      {editing && <CategoryDialog editing={editing} roots={categories.data ?? []} onClose={() => setEditing(undefined)} />}
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(undefined)}
        onConfirm={() =>
          deleting &&
          remove.mutate(deleting.id, {
            onSuccess: () => {
              setDeleting(undefined)
              toast(m.category_deleted(), 'success')
            },
            onError: (e) => {
              setDeleting(undefined)
              toast(errorMessage(e), 'error')
            },
          })
        }
        title={m.delete_text_2({ value: deleting?.name ?? '' })}
        description={m.its_subcategories_are_deleted_too_it_can()}
        confirmLabel={m.delete_text()}
        destructive
        loading={remove.isPending}
      />
    </div>
  )
}

function Row({ category: c, onEdit, onDelete }: { category: Category; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className={c.parentId ? 'text-sm font-medium' : 'font-semibold'}>{c.name}</p>
        <p className="text-xs text-muted">/{c.slug} {m.position()} {c.position}</p>
      </div>
      {!c.active && <Badge tone="neutral">{m.inactive_3()}</Badge>}
      <Button variant="ghost" size="sm" aria-label={m.edit_2({ name: c.name })} icon={<Pencil className="size-4" />} onClick={onEdit} />
      <Button variant="ghost" size="sm" aria-label={m.delete_text_3({ name: c.name })} className="!text-error" icon={<Trash2 className="size-4" />} onClick={onDelete} />
    </div>
  )
}

function CategoryDialog({ editing, roots, onClose }: { editing: Editing; roots: Category[]; onClose: () => void }) {
  const c = editing.category
  const save = useSaveCategory()
  const toast = useToast()
  const [name, setName] = useState(c?.name ?? '')
  const [parentId, setParentId] = useState(c ? (c.parentId ?? '') : (editing.parentId ?? ''))
  const [position, setPosition] = useState(String(c?.position ?? 0))
  const [active, setActive] = useState(c?.active ?? true)
  const hasChildren = Boolean(c?.children?.length)

  const submit = () =>
    save.mutate(
      { id: c?.id, name: name.trim(), parentId, position: Number(position) || 0, active },
      {
        onSuccess: () => {
          toast(c ? m.category_saved() : m.category_created(), 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open
      onClose={onClose}
      title={c ? m.edit_2({ name: c.name }) : parentId ? m.new_subcategory() : m.new_category()}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            {m.cancel()}
          </Button>
          <Button size="md" loading={save.isPending} disabled={name.trim().length < 2} onClick={submit}>
            {m.save()}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label={m.name()} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
        {!hasChildren && (
          <Field label={m.inside()} htmlFor="category-parent">
            <select
              id="category-parent"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="h-12 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-base text-fg outline-none focus:border-primary"
            >
              <option value="">{m.none_main_category()}</option>
              {roots
                .filter((r) => r.id !== c?.id)
                .map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
            </select>
          </Field>
        )}
        <TextField label={m.position_2()} hint={m.the_lowest_appears_first()} inputMode="numeric" value={position} onChange={(e) => setPosition(e.target.value.replace(/\D/g, ''))} />
        <label className="flex items-center justify-between gap-4">
          <span className="font-medium">{m.active_in_the_store()}</span>
          <Switch label={m.active_in_the_store()} checked={active} onChange={setActive} />
        </label>
        {save.isError && (
          <p role="alert" className="text-sm text-error">
            {errorMessage(save.error)}
          </p>
        )}
      </div>
    </Dialog>
  )
}

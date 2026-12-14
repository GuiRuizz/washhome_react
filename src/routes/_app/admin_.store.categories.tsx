import { useQuery } from '@tanstack/react-query'
import { createFileRoute } from '@tanstack/react-router'
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useToast } from '~/components/providers'
import { Badge, Button, ConfirmDialog, Dialog, EmptyState, ErrorState, Field, PageHeader, Skeleton, Switch, TextField } from '~/components/ui'
import { errorMessage } from '~/lib/api'
import { adminCategoriesQuery, useDeleteCategory, useSaveCategory, type Category } from '~/lib/store'

export const Route = createFileRoute('/_app/admin_/store/categories')({
  head: () => ({ meta: [{ title: 'Categorias · Loja' }] }),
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
        title="Categorias"
        subtitle="Dois níveis: categoria e subcategoria. Categorias inativas somem da loja."
        action={
          <Button size="md" icon={<Plus className="size-4" />} onClick={() => setEditing({})}>
            <span className="hidden sm:inline">Nova categoria</span>
          </Button>
        }
      />
      {categories.isPending ? (
        <Skeleton className="h-96" />
      ) : categories.isError ? (
        <ErrorState message={errorMessage(categories.error)} onRetry={() => categories.refetch()} />
      ) : categories.data.length === 0 ? (
        <EmptyState icon={<FolderTree />} title="Nenhuma categoria" />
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
                    <Plus className="size-4" /> Subcategoria em {root.name}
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
              toast('Categoria excluída', 'success')
            },
            onError: (e) => {
              setDeleting(undefined)
              toast(errorMessage(e), 'error')
            },
          })
        }
        title={`Excluir ${deleting?.name ?? ''}?`}
        description="As subcategorias também são excluídas. Só é possível excluir sem produtos vinculados; para tirar da loja, desative."
        confirmLabel="Excluir"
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
        <p className="text-xs text-muted">/{c.slug} · posição {c.position}</p>
      </div>
      {!c.active && <Badge tone="neutral">Inativa</Badge>}
      <Button variant="ghost" size="sm" aria-label={`Editar ${c.name}`} icon={<Pencil className="size-4" />} onClick={onEdit} />
      <Button variant="ghost" size="sm" aria-label={`Excluir ${c.name}`} className="!text-error" icon={<Trash2 className="size-4" />} onClick={onDelete} />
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
          toast(c ? 'Categoria salva' : 'Categoria criada', 'success')
          onClose()
        },
      },
    )

  return (
    <Dialog
      open
      onClose={onClose}
      title={c ? `Editar ${c.name}` : parentId ? 'Nova subcategoria' : 'Nova categoria'}
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Cancelar
          </Button>
          <Button size="md" loading={save.isPending} disabled={name.trim().length < 2} onClick={submit}>
            Salvar
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <TextField label="Nome" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} autoFocus />
        {!hasChildren && (
          <Field label="Dentro de" htmlFor="category-parent">
            <select
              id="category-parent"
              value={parentId}
              onChange={(e) => setParentId(e.target.value)}
              className="h-12 w-full rounded-[var(--radius-control)] border border-border bg-surface px-3 text-base text-fg outline-none focus:border-primary"
            >
              <option value="">Nenhuma (categoria principal)</option>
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
        <TextField label="Posição" hint="Menor aparece primeiro." inputMode="numeric" value={position} onChange={(e) => setPosition(e.target.value.replace(/\D/g, ''))} />
        <label className="flex items-center justify-between gap-4">
          <span className="font-medium">Ativa na loja</span>
          <Switch label="Ativa na loja" checked={active} onChange={setActive} />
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

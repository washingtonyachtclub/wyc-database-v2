import { AddChiefModal } from '@/components/chiefs/AddChiefModal'
import { adminColumns, publicColumns } from '@/components/chiefs/columns'
import type { ChiefTableMeta } from '@/components/chiefs/columns'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { DataTable } from '@/components/ui/DataTable'
import { Label } from '@/components/ui/label'
import { SearchableSelect } from '@/components/ui/SearchableSelect'
import {
  getChiefsQueryOptions,
  getChiefTypesQueryOptions,
  useDeleteChiefMutation,
} from '@/domains/chiefs/query-options'
import { hasPrivilege } from '@/lib/permissions'
import { requirePrivilegeForRoute } from '@/lib/route-guards'
import { cn } from '@/lib/utils'
import { useQuery, useSuspenseQuery } from '@tanstack/react-query'
import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { getCoreRowModel, useReactTable } from '@tanstack/react-table'
import { useMemo, useState } from 'react'
import { z } from 'zod'

const ALL = '__all__'

const chiefSearchSchema = z.object({
  chiefType: z.number().optional(),
  showInactiveMembers: z.boolean().catch(false),
})

export const Route = createFileRoute('/chiefs')({
  validateSearch: chiefSearchSchema,
  beforeLoad: ({ context }) => {
    requirePrivilegeForRoute(context, '/chiefs')
    return { isAdmin: hasPrivilege(context.privileges, ['db']) }
  },
  loader: ({ context }) => {
    context.queryClient.ensureQueryData(getChiefTypesQueryOptions())
    return context.queryClient.ensureQueryData(getChiefsQueryOptions())
  },
  component: ChiefsPage,
})

type DeleteTarget = {
  officerIndex: number
  roleName: string
  memberName: string
}

function ChiefsPage() {
  const navigate = useNavigate({ from: '/chiefs' })
  const { chiefType, showInactiveMembers } = Route.useSearch()
  const { isAdmin } = Route.useRouteContext()

  const { data: chiefTypes = [] } = useQuery(getChiefTypesQueryOptions())
  const { data: allChiefs } = useSuspenseQuery(getChiefsQueryOptions())

  const filtered = useMemo(() => {
    let result = allChiefs
    if (!showInactiveMembers) {
      result = result.filter((c) => c.membershipActive)
    }
    if (chiefType !== undefined) {
      result = result.filter((c) => c.chiefRoles.some((r) => r.positionId === chiefType))
    }
    return result
  }, [allChiefs, showInactiveMembers, chiefType])

  const [isAddModalOpen, setIsAddModalOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const deleteMutation = useDeleteChiefMutation()

  const tableMeta: ChiefTableMeta | undefined = isAdmin
    ? {
        onDeleteClick: (officerIndex, roleName, memberName) => {
          setDeleteTarget({ officerIndex, roleName, memberName })
        },
      }
    : undefined

  const table = useReactTable({
    data: filtered,
    columns: isAdmin ? adminColumns : publicColumns,
    getCoreRowModel: getCoreRowModel(),
    meta: tableMeta,
  })

  const hasFilters = chiefType !== undefined || showInactiveMembers

  const activeClass = 'bg-primary/10 border-primary'
  const inactiveClass = 'bg-background border-border'

  return (
    <div className="p-4">
      <h2 className="text-2xl font-bold mb-4">Chiefs</h2>

      {isAdmin && (
        <Button onClick={() => setIsAddModalOpen(true)} className="mb-4">
          <Plus className="h-4 w-4" />
          New Chief
        </Button>
      )}

      <div className="mb-4 p-4 border-2 rounded-lg bg-muted/50">
        <div className="flex flex-wrap items-end gap-4">
          <div>
            <Label className="mb-1">Chief Type</Label>
            <SearchableSelect
              value={chiefType !== undefined ? String(chiefType) : ALL}
              onValueChange={(value) =>
                navigate({
                  search: (prev) => ({
                    ...prev,
                    chiefType: value === ALL ? undefined : Number(value),
                  }),
                  replace: true,
                  resetScroll: false,
                })
              }
              className={cn(
                'min-w-48 border-2',
                chiefType !== undefined ? activeClass : inactiveClass,
              )}
              searchPlaceholder="Search chief types..."
              options={[
                { value: ALL, label: 'All Chief Types' },
                ...chiefTypes.map((chiefTypeOption) => ({
                  value: String(chiefTypeOption.index),
                  label: chiefTypeOption.name || `Position ${chiefTypeOption.index}`,
                })),
              ]}
            />
          </div>

          <div className="flex items-center gap-2 pb-1">
            <Checkbox
              id="show-inactive-members"
              checked={showInactiveMembers}
              onCheckedChange={(checked) =>
                navigate({
                  search: (prev) => ({
                    ...prev,
                    showInactiveMembers: checked === true,
                  }),
                  replace: true,
                  resetScroll: false,
                })
              }
            />
            <Label htmlFor="show-inactive-members">Show inactive members</Label>
          </div>

          {hasFilters && (
            <Button
              variant="destructive"
              onClick={() =>
                navigate({
                  search: (prev) => ({
                    ...prev,
                    chiefType: undefined,
                    showInactiveMembers: false,
                  }),
                  replace: true,
                  resetScroll: false,
                })
              }
            >
              Clear Filters
            </Button>
          )}
        </div>
      </div>

      <p className="text-sm text-muted-foreground mb-2">{filtered.length} chiefs</p>
      <DataTable table={table} />

      {isAdmin && isAddModalOpen && (
        <AddChiefModal onClose={() => setIsAddModalOpen(false)} onSuccess={() => {}} />
      )}

      {isAdmin && (
        <AlertDialog
          open={deleteTarget !== null}
          onOpenChange={(open) => {
            if (!open) setDeleteTarget(null)
          }}
        >
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove Chief Role</AlertDialogTitle>
              <AlertDialogDescription>
                Are you sure you want to remove <strong>{deleteTarget?.roleName}</strong> from{' '}
                <strong>{deleteTarget?.memberName}</strong>? This action cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  if (!deleteTarget) return
                  deleteMutation.mutate(
                    { data: { officerIndex: deleteTarget.officerIndex } },
                    { onSettled: () => setDeleteTarget(null) },
                  )
                }}
              >
                Remove
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  )
}

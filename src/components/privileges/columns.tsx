import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { Link } from '@tanstack/react-router'
import { createColumnHelper } from '@tanstack/react-table'
import { AlertTriangle, CircleHelp } from 'lucide-react'
import type { PrivilegeTableRow } from '@/domains/privileges/schema'

export type PrivilegeTableMeta = {
  onDeleteClick: (officerIndex: number, roleName: string, memberName: string) => void
}

const columnHelper = createColumnHelper<PrivilegeTableRow>()

export const columns = [
  columnHelper.accessor('wycNumber', {
    header: 'WYC ID',
    cell: (info) => (
      <Link
        to="/members/$wycNumber"
        params={{ wycNumber: String(info.getValue()) }}
        className="underline"
      >
        {info.getValue()}
      </Link>
    ),
    enableSorting: false,
  }),
  columnHelper.accessor('memberName', {
    header: 'Name',
    cell: (info) => info.getValue() || '—',
    enableSorting: false,
  }),
  columnHelper.display({
    id: 'roles',
    header: () => (
      <span className="flex items-center gap-1">
        Roles
        <Tooltip>
          <TooltipTrigger aria-label="How to remove a privilege">
            <CircleHelp className="h-3.5 w-3.5 text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent>Click on a privilege to remove it</TooltipContent>
        </Tooltip>
      </span>
    ),
    cell: ({ row, table }) => {
      const roles = row.original.roles
      const memberName = row.original.memberName
      const meta = table.options.meta as PrivilegeTableMeta | undefined

      if (!roles.length) return '—'

      return (
        <span>
          {roles.map((role, i) => (
            <span key={role.officerIndex}>
              <Button
                variant="link"
                className="h-auto p-0 font-normal text-inherit hover:text-destructive"
                onClick={() => meta?.onDeleteClick(role.officerIndex, role.name, memberName)}
              >
                {role.name}
              </Button>
              {i < roles.length - 1 && ', '}
            </span>
          ))}
        </span>
      )
    },
    enableSorting: false,
  }),
  columnHelper.accessor('membershipActive', {
    header: '',
    cell: (info) =>
      !info.getValue() ? (
        <Tooltip>
          <TooltipTrigger aria-label="Inactive membership">
            <AlertTriangle className="h-4 w-4 text-muted-foreground" />
          </TooltipTrigger>
          <TooltipContent>Inactive membership</TooltipContent>
        </Tooltip>
      ) : null,
    enableSorting: false,
  }),
]

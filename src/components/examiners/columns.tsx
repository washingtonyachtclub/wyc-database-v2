import { MemberNameWithPhoto } from '@/components/members/MemberNameWithPhoto'
import { Link } from '@tanstack/react-router'
import { createColumnHelper } from '@tanstack/react-table'
import { X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ActiveStatus } from '@/components/ui/ActiveStatus'
import type { ExaminerTableRow } from '@/domains/examiners/schema'

export type ExaminerTableMeta = {
  onDeactivateClick: (officerIndex: number, memberName: string) => void
}

const columnHelper = createColumnHelper<ExaminerTableRow>()

const idColumn = columnHelper.accessor('wycNumber', {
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
})

const nameColumn = columnHelper.accessor('memberName', {
  header: 'Name',
  cell: ({ row }) => <MemberNameWithPhoto {...row.original} />,
  enableSorting: false,
})

const ratingsColumn = columnHelper.accessor('skipperRatings', {
  header: 'Skipper Ratings Held',
  cell: (info) => info.getValue() || '—',
  enableSorting: false,
})

const statusColumn = columnHelper.accessor('active', {
  header: 'Status',
  cell: (info) => <ActiveStatus active={info.getValue()} />,
  enableSorting: false,
})

const actionsColumn = columnHelper.display({
  id: 'actions',
  header: '',
  cell: ({ row, table }) => {
    const meta = table.options.meta as ExaminerTableMeta | undefined
    if (!row.original.active) return null
    return (
      <Button
        variant="ghost"
        size="icon"
        aria-label={`Deactivate ${row.original.memberName} as ratings examiner`}
        title="Deactivate ratings examiner"
        className="text-muted-foreground hover:text-destructive"
        onClick={() => meta?.onDeactivateClick(row.original.officerIndex, row.original.memberName)}
      >
        <X className="h-4 w-4" />
      </Button>
    )
  },
  enableSorting: false,
})

export const publicColumns = [nameColumn, ratingsColumn]
export const adminColumns = [idColumn, ...publicColumns, statusColumn, actionsColumn]

import { queryOptions, useMutation, useQueryClient } from '@tanstack/react-query'
import type { ExaminerFilters } from '@/domains/examiners/queries'
import { createOfficer } from '@/domains/officers/server-fns'
import { deactivateExaminer, getExaminerTable } from './server-fns'
import { EXAMINER_POSITION } from '@/db/constants'

export const getExaminerQueryOptions = (requested: ExaminerFilters, isAdmin: boolean) => {
  const filters = { showInactive: isAdmin && requested.showInactive === true }
  return queryOptions({
    queryKey: ['examiners', filters],
    queryFn: () => getExaminerTable({ data: { filters } }),
  })
}

export function useCreateExaminerMutation(opts: { onSuccess: () => void; onClose: () => void }) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (member: number) =>
      createOfficer({ data: { member, position: EXAMINER_POSITION } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['examiners'] })
      opts.onSuccess()
      opts.onClose()
    },
  })
}

export function useDeactivateExaminerMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: deactivateExaminer,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['examiners'] })
    },
  })
}

import { and, eq, gte } from 'drizzle-orm'
import type { SQLiteSelect } from 'drizzle-orm/sqlite-core'
import db from '@/db/index'
import { lessonQuarter, officers, positions, quarters, wycDatabase } from '@/db/schema'

export const honorarySelectFields = {
  officerIndex: officers.index,
  wycNumber: wycDatabase.wycNumber,
  memberFirst: wycDatabase.first,
  memberLast: wycDatabase.last,
  expireQtrIndex: wycDatabase.expireQtrIndex,
  expireQtrSchoolText: quarters.school,
}

export type HonoraryQueryRow = Awaited<ReturnType<typeof baseHonoraryQuery>>[number]

export function baseHonoraryQuery() {
  return db
    .select(honorarySelectFields)
    .from(officers)
    .innerJoin(lessonQuarter, eq(lessonQuarter.index, 1))
    .leftJoin(wycDatabase, eq(officers.member, wycDatabase.wycNumber))
    .leftJoin(positions, eq(officers.position, positions.index))
    .leftJoin(quarters, eq(quarters.index, wycDatabase.expireQtrIndex))
}

export type HonoraryFilters = {
  showInactiveMembers?: boolean
}

export function withHonoraryFilters<T extends SQLiteSelect>(
  qb: T,
  filters: HonoraryFilters | undefined,
) {
  const conditions = [eq(positions.index, 1030), eq(officers.active, 1)]

  if (!filters?.showInactiveMembers) {
    conditions.push(gte(wycDatabase.expireQtrIndex, lessonQuarter.quarter))
  }

  qb.where(and(...conditions))
  return qb
}

import { itemHandlers } from '@/lib/finance-routes'

export const dynamic = 'force-dynamic'
export const { PUT, DELETE } = itemHandlers('withdrawals')

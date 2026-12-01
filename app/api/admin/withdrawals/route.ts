import { collectionHandlers } from '@/lib/finance-routes'

export const dynamic = 'force-dynamic'
export const { GET, POST } = collectionHandlers('withdrawals')

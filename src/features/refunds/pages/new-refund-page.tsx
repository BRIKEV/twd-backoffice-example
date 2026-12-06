import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'

import { refundsApi } from '../api'
import { RefundForm } from '../components/refund-form'
import { refundNumber } from '../refund-rules'
import type { RefundInput } from '../types'

export function NewRefundPage() {
  const navigate = useNavigate()

  const create = async (input: RefundInput) => {
    try {
      const refund = await refundsApi.create(input)
      toast.success(`${refundNumber(refund)} requested`)
      await navigate(`/refunds/${refund.id}`)
    } catch {
      toast.error('Could not request the refund')
    }
  }

  return (
    <>
      <PageHeader
        title="New refund"
        description="The refund starts as requested and waits for approval."
      />
      <RefundForm onSubmit={create} />
    </>
  )
}

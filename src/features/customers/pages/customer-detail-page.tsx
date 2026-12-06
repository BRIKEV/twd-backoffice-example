import { PencilIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDate } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { customersApi } from '../api'
import { CustomerFormDialog } from '../components/customer-form-dialog'
import { CustomerOrders } from '../components/customer-orders'
import { CustomerStatusBadge } from '../components/customer-status-badge'
import { toggleStatus } from '../customer-rules'
import type { CustomerInput } from '../types'
import { useCustomerId } from '../use-customer-id'

export function CustomerDetailPage() {
  const id = useCustomerId()
  const customer = useRequest((signal) => customersApi.get(id, signal), [id])
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  if (customer.error) {
    if (isNotFound(customer.error)) {
      return <NotFound thing="Customer" backTo="/customers" backLabel="Back to customers" />
    }
    return <QueryError title="Could not load the customer" onRetry={customer.reload} />
  }

  if (!customer.data) return <Skeleton aria-label="Loading customer" className="h-96" />

  const current = customer.data
  const toggle = toggleStatus(current)

  const save = async (input: CustomerInput) => {
    try {
      customer.setData(await customersApi.update(id, input))
      toast.success(`${input.name} saved`)
      setIsEditing(false)
    } catch {
      toast.error(`Could not save ${current.name}`)
    }
  }

  const changeStatus = async () => {
    setIsSaving(true)
    try {
      customer.setData(await customersApi.changeStatus(id, toggle.status))
      toast.success(`${current.name} ${toggle.done}`)
    } catch {
      toast.error(`Could not update ${current.name}`)
    } finally {
      setIsSaving(false)
    }
  }

  const { name, email, company, phone, city, country, createdAt } = current

  return (
    <>
      <PageHeader
        title={
          <>
            {name}
            <CustomerStatusBadge status={current.status} />
          </>
        }
        description={`${company} · Customer since ${formatDate(createdAt)}`}
        actions={
          <Button variant="outline" onClick={() => setIsEditing(true)}>
            <PencilIcon />
            Edit
          </Button>
        }
      />
      <CustomerFormDialog
        open={isEditing}
        onOpenChange={setIsEditing}
        title={`Edit ${name}`}
        description="Update the contact details of the customer."
        defaultValues={{ name, email, company, phone, city, country }}
        submitLabel="Save changes"
        onSubmit={save}
      />
      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="orders">Orders</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <Card>
            <CardContent className="space-y-4">
              <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[8rem_1fr]">
                <dt className="text-muted-foreground">Email</dt>
                <dd>{email}</dd>
                <dt className="text-muted-foreground">Phone</dt>
                <dd>{phone}</dd>
                <dt className="text-muted-foreground">Company</dt>
                <dd>{company}</dd>
                <dt className="text-muted-foreground">Location</dt>
                <dd>
                  {city}, {country}
                </dd>
              </dl>
              <Button
                variant={toggle.status === 'inactive' ? 'destructive' : 'default'}
                disabled={isSaving}
                onClick={changeStatus}
              >
                {toggle.action}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="orders">
          <Card>
            <CardContent>
              <CustomerOrders customerId={id} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </>
  )
}

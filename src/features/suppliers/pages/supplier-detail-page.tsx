import { PencilIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { ConfirmAction } from '@/components/confirm-action'
import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { suppliersApi } from '../api'
import { SupplierFormDialog } from '../components/supplier-form-dialog'
import { SupplierProducts } from '../components/supplier-products'
import { SupplierStatusBadge } from '../components/supplier-status-badge'
import type { SupplierInput } from '../types'
import { useSupplierId } from '../use-supplier-id'

export function SupplierDetailPage() {
  const id = useSupplierId()
  const supplier = useRequest((signal) => suppliersApi.get(id, signal), [id])
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)

  if (supplier.error) {
    if (isNotFound(supplier.error)) {
      return <NotFound thing="Supplier" backTo="/suppliers" backLabel="Back to suppliers" />
    }
    return <QueryError title="Could not load the supplier" onRetry={supplier.reload} />
  }

  if (!supplier.data) {
    return <Skeleton aria-label="Loading supplier" className="h-96" />
  }

  const current = supplier.data

  const save = async (input: SupplierInput) => {
    try {
      supplier.setData(await suppliersApi.update(id, input))
      toast.success(`${input.name} saved`)
      setIsEditing(false)
    } catch {
      toast.error(`Could not save ${current.name}`)
    }
  }

  const setActive = async (active: boolean) => {
    setIsSaving(true)
    try {
      supplier.setData(await suppliersApi.setActive(id, active))
      toast.success(`${current.name} ${active ? 'reactivated' : 'deactivated'}`)
    } catch {
      toast.error(`Could not update ${current.name}`)
    } finally {
      setIsSaving(false)
    }
  }

  const { name, contactName, email, phone, country } = current

  return (
    <>
      <PageHeader
        title={
          <>
            {name}
            <SupplierStatusBadge active={current.active} />
          </>
        }
        description={country}
        actions={
          <>
            <Button variant="outline" onClick={() => setIsEditing(true)}>
              <PencilIcon />
              Edit
            </Button>
            {current.active ? (
              <ConfirmAction
                trigger={
                  <Button variant="destructive" disabled={isSaving}>
                    Deactivate
                  </Button>
                }
                title={`Deactivate ${name}?`}
                description="You will not be able to pick this supplier for products until it is reactivated."
                confirmLabel="Deactivate"
                onConfirm={() => setActive(false)}
              />
            ) : (
              <Button disabled={isSaving} onClick={() => setActive(true)}>
                Reactivate
              </Button>
            )}
          </>
        }
      />
      <SupplierFormDialog
        open={isEditing}
        onOpenChange={setIsEditing}
        title={`Edit ${name}`}
        description="Update the contact details of the supplier."
        defaultValues={{ name, contactName, email, phone, country }}
        submitLabel="Save changes"
        onSubmit={save}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Contact</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[6rem_1fr]">
              <dt className="text-muted-foreground">Name</dt>
              <dd>{contactName}</dd>
              <dt className="text-muted-foreground">Email</dt>
              <dd>{email}</dd>
              <dt className="text-muted-foreground">Phone</dt>
              <dd>{phone}</dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Products</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <SupplierProducts supplierId={id} />
          </CardContent>
        </Card>
      </div>
    </>
  )
}

import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import type { Supplier } from '../types'
import { SupplierStatusBadge } from './supplier-status-badge'

export function SuppliersTable({ suppliers }: { suppliers: Supplier[] }) {
  return (
    <Table aria-label="Suppliers">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Contact</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>Country</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {suppliers.map((supplier) => (
          <TableRow key={supplier.id}>
            <TableCell className="font-medium">
              <Link to={`/suppliers/${supplier.id}`} className="hover:underline">
                {supplier.name}
              </Link>
            </TableCell>
            <TableCell>{supplier.contactName}</TableCell>
            <TableCell>{supplier.email}</TableCell>
            <TableCell>{supplier.country}</TableCell>
            <TableCell>
              <SupplierStatusBadge active={supplier.active} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

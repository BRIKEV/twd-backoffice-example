import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import type { Customer } from '../types'
import { CustomerStatusBadge } from './customer-status-badge'

export function CustomersTable({ customers }: { customers: Customer[] }) {
  return (
    <Table aria-label="Customers">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Company</TableHead>
          <TableHead>Email</TableHead>
          <TableHead>City</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {customers.map((customer) => (
          <TableRow key={customer.id}>
            <TableCell className="font-medium">
              <Link to={`/customers/${customer.id}`} className="hover:underline">
                {customer.name}
              </Link>
            </TableCell>
            <TableCell>{customer.company}</TableCell>
            <TableCell>{customer.email}</TableCell>
            <TableCell>{customer.city}</TableCell>
            <TableCell>
              <CustomerStatusBadge status={customer.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

import { Link } from 'react-router'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '@/lib/format'

import { formatBytes, kindLabel } from '../document-rules'
import type { StoredDocument } from '../types'

export function DocumentsTable({ documents }: { documents: StoredDocument[] }) {
  return (
    <Table aria-label="Documents">
      <TableHeader>
        <TableRow>
          <TableHead>Name</TableHead>
          <TableHead>Type</TableHead>
          <TableHead className="text-right">Size</TableHead>
          <TableHead>Uploaded by</TableHead>
          <TableHead>Uploaded</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {documents.map((document) => (
          <TableRow key={document.id}>
            <TableCell className="font-medium">
              <Link to={`/documents/${document.id}`} className="hover:underline">
                {document.name}
              </Link>
            </TableCell>
            <TableCell>
              <Badge variant="outline">{kindLabel[document.kind]}</Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatBytes(document.size)}</TableCell>
            <TableCell>{document.uploadedBy}</TableCell>
            <TableCell>{formatDate(document.uploadedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

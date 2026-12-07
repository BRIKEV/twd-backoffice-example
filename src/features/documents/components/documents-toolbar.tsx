import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { kindLabel } from '../document-rules'
import { DOCUMENT_KINDS, type DocumentsFilter } from '../types'

type DocumentsToolbarProps = {
  filter: DocumentsFilter
  onChange: (changes: Partial<DocumentsFilter>) => void
}

export function DocumentsToolbar({ filter, onChange }: DocumentsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search documents"
        placeholder="Search by name or uploader"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.kind}
        onValueChange={(kind) => onChange({ kind: kind as DocumentsFilter['kind'] })}
      >
        <SelectTrigger aria-label="Filter by type" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All types</SelectItem>
          {DOCUMENT_KINDS.map((kind) => (
            <SelectItem key={kind} value={kind}>
              {kindLabel[kind]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

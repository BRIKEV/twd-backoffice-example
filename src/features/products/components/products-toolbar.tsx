import { SearchForm } from '@/components/search-form'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { categoryLabel } from '../product-rules'
import { PRODUCT_CATEGORIES, type ProductsFilter } from '../types'

type ProductsToolbarProps = {
  filter: ProductsFilter
  onChange: (changes: Partial<ProductsFilter>) => void
}

export function ProductsToolbar({ filter, onChange }: ProductsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search products"
        placeholder="Search by name or SKU"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.category}
        onValueChange={(category) => onChange({ category: category as ProductsFilter['category'] })}
      >
        <SelectTrigger aria-label="Filter by category" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All categories</SelectItem>
          {PRODUCT_CATEGORIES.map((category) => (
            <SelectItem key={category} value={category}>
              {categoryLabel[category]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <div className="flex items-center gap-2">
        <Checkbox
          id="low-stock"
          checked={filter.lowStock}
          onCheckedChange={(checked) => onChange({ lowStock: checked === true })}
        />
        <Label htmlFor="low-stock">Low stock only</Label>
      </div>
    </div>
  )
}

import { SearchIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

type SearchFormProps = {
  /** Accessible name of the input, e.g. "Search orders". */
  label: string
  placeholder?: string
  defaultValue: string
  onSearch: (term: string) => void
}

/** Searches on submit, not on every key: one request per search. */
export function SearchForm({ label, placeholder, defaultValue, onSearch }: SearchFormProps) {
  const [term, setTerm] = useState(defaultValue)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSearch(term.trim())
  }

  return (
    <form role="search" onSubmit={submit} className="flex gap-2">
      <Input
        aria-label={label}
        placeholder={placeholder}
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        className="w-72"
      />
      <Button type="submit" variant="secondary">
        <SearchIcon />
        Search
      </Button>
    </form>
  )
}

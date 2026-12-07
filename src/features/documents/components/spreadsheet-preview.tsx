import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useRequest } from '@/lib/use-request'

import spreadsheet from '../spreadsheet'
import { PreviewUnavailable } from './preview-unavailable'

/** At most this many rows of each sheet: a preview, not the whole file. */
const PREVIEW_ROWS = 50

export function SpreadsheetPreview({ url, name }: { url: string; name: string }) {
  const sheets = useRequest(() => spreadsheet.read(url), [url])

  if (sheets.error) {
    return <PreviewUnavailable message="This spreadsheet cannot be read." url={url} name={name} />
  }
  if (!sheets.data) return <Skeleton aria-label="Reading the spreadsheet" className="h-64" />

  return (
    <Tabs defaultValue={sheets.data[0]?.name}>
      <TabsList aria-label="Sheets">
        {sheets.data.map((sheet) => (
          <TabsTrigger key={sheet.name} value={sheet.name}>
            {sheet.name}
          </TabsTrigger>
        ))}
      </TabsList>
      {sheets.data.map((sheet) => {
        const [header = [], ...rows] = sheet.rows
        const shown = rows.slice(0, PREVIEW_ROWS)
        return (
          <TabsContent key={sheet.name} value={sheet.name} className="space-y-2">
            <Table aria-label={sheet.name}>
              <TableHeader>
                <TableRow>
                  {header.map((cell, index) => (
                    <TableHead key={index}>{cell}</TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((row, rowIndex) => (
                  <TableRow key={rowIndex}>
                    {row.map((cell, index) => (
                      <TableCell key={index}>{cell}</TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {rows.length > shown.length && (
              <p className="text-sm text-muted-foreground">
                Showing the first {shown.length} of {rows.length} rows.
              </p>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}

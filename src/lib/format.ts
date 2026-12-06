const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'EUR' })

// UTC so a date reads the same on every machine, CI included.
const date = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})

const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZone: 'UTC',
})

const number = new Intl.NumberFormat('en-US')

export const formatMoney = (amount: number) => money.format(amount)

export const formatDate = (iso: string) => date.format(new Date(iso))

export const formatDateTime = (iso: string) => dateTime.format(new Date(iso))

export const formatNumber = (value: number) => number.format(value)

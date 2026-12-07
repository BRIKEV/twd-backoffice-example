import type { RouteObject } from 'react-router'

import { TicketBoardPage } from './pages/ticket-board-page'
import { TicketDetailPage } from './pages/ticket-detail-page'
import { TicketsPage } from './pages/tickets-page'

export const ticketsRoutes: RouteObject[] = [
  { path: 'tickets', element: <TicketsPage /> },
  { path: 'tickets/board', element: <TicketBoardPage /> },
  { path: 'tickets/:ticketId', element: <TicketDetailPage /> },
]

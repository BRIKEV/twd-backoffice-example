import {
  BanknoteIcon,
  BoxesIcon,
  FactoryIcon,
  FileTextIcon,
  LifeBuoyIcon,
  PackageIcon,
  ReceiptIcon,
  ShoppingCartIcon,
  TruckIcon,
  Undo2Icon,
  UsersIcon,
  WarehouseIcon,
  type LucideIcon,
} from 'lucide-react'
import { NavLink } from 'react-router'

import { areaLabel, canAccess, type Area } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'

import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/ui/sidebar'

type NavItem = { label: string; to: string; icon: LucideIcon }

// One group per area, one entry per feature. A new feature adds its line here.
const navigation: { area: Area; items: NavItem[] }[] = [
  {
    area: 'sales',
    items: [
      { label: 'Orders', to: '/orders', icon: ShoppingCartIcon },
      { label: 'Customers', to: '/customers', icon: UsersIcon },
    ],
  },
  {
    area: 'finance',
    items: [
      { label: 'Invoices', to: '/invoices', icon: ReceiptIcon },
      { label: 'Payments', to: '/payments', icon: BanknoteIcon },
      { label: 'Refunds', to: '/refunds', icon: Undo2Icon },
      { label: 'Documents', to: '/documents', icon: FileTextIcon },
    ],
  },
  {
    area: 'catalog',
    items: [
      { label: 'Products', to: '/products', icon: PackageIcon },
      { label: 'Suppliers', to: '/suppliers', icon: FactoryIcon },
    ],
  },
  {
    area: 'logistics',
    items: [
      { label: 'Shipments', to: '/shipments', icon: TruckIcon },
      { label: 'Warehouses', to: '/warehouses', icon: WarehouseIcon },
    ],
  },
  {
    area: 'support',
    items: [{ label: 'Tickets', to: '/tickets', icon: LifeBuoyIcon }],
  },
]

export function AppSidebar() {
  const user = useUser()
  // Only the areas the user's role can open.
  const groups = navigation.filter(({ area }) => canAccess(user, area))

  return (
    <Sidebar>
      <SidebarHeader>
        <span className="flex items-center gap-2 px-2 text-base font-semibold">
          <BoxesIcon className="size-5" />
          Backoffice
        </span>
      </SidebarHeader>
      <SidebarContent>
        <nav aria-label="Main">
          {groups.map(({ area, items }) => (
            <SidebarGroup key={area}>
              <SidebarGroupLabel>{areaLabel[area]}</SidebarGroupLabel>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map(({ label, to, icon: Icon }) => (
                    <SidebarMenuItem key={to}>
                      <NavLink to={to}>
                        {({ isActive }) => (
                          <SidebarMenuButton isActive={isActive} asChild>
                            <span>
                              <Icon />
                              {label}
                            </span>
                          </SidebarMenuButton>
                        )}
                      </NavLink>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
    </Sidebar>
  )
}

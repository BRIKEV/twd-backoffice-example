import {
  BanknoteIcon,
  BoxesIcon,
  FactoryIcon,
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

// One entry per feature. A new feature adds its line here.
const navigation: { group: string; items: NavItem[] }[] = [
  {
    group: 'Sales',
    items: [
      { label: 'Orders', to: '/orders', icon: ShoppingCartIcon },
      { label: 'Customers', to: '/customers', icon: UsersIcon },
    ],
  },
  {
    group: 'Finance',
    items: [
      { label: 'Invoices', to: '/invoices', icon: ReceiptIcon },
      { label: 'Payments', to: '/payments', icon: BanknoteIcon },
      { label: 'Refunds', to: '/refunds', icon: Undo2Icon },
    ],
  },
  {
    group: 'Catalog',
    items: [
      { label: 'Products', to: '/products', icon: PackageIcon },
      { label: 'Suppliers', to: '/suppliers', icon: FactoryIcon },
    ],
  },
  {
    group: 'Logistics',
    items: [
      { label: 'Shipments', to: '/shipments', icon: TruckIcon },
      { label: 'Warehouses', to: '/warehouses', icon: WarehouseIcon },
    ],
  },
  {
    group: 'Support',
    items: [{ label: 'Tickets', to: '/tickets', icon: LifeBuoyIcon }],
  },
]

export function AppSidebar() {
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
          {navigation.map(({ group, items }) => (
            <SidebarGroup key={group}>
              <SidebarGroupLabel>{group}</SidebarGroupLabel>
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

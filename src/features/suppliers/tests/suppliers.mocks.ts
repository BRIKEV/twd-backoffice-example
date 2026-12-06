import { twd } from 'twd-js'

import type { Product } from '@/features/products/types'

import type { Supplier } from '../types'

export const nordic: Supplier = {
  id: 1,
  name: 'Nordic Furniture AB',
  contactName: 'Astrid Lindqvist',
  email: 'astrid@nordic.example.com',
  phone: '+00 555 1000',
  country: 'Sweden',
  active: true,
}

export const lisbon: Supplier = {
  id: 5,
  name: 'Lisbon Paper Works',
  contactName: 'João Silva',
  email: 'joao@lisbon.example.com',
  phone: '+00 555 5000',
  country: 'Portugal',
  active: false,
}

export const nordicProducts: Product[] = [
  {
    id: 2,
    sku: 'SKU-101',
    name: 'Ergonomic chair',
    category: 'furniture',
    price: 329,
    stock: 8,
    supplierId: 1,
    active: true,
  },
  {
    id: 1,
    sku: 'SKU-100',
    name: 'Standing desk',
    category: 'furniture',
    price: 489,
    stock: 42,
    supplierId: 1,
    active: true,
  },
]

/** The query the list sends for page 1 with no filter; tests append `&q=…` or `&active=…`. */
export const LIST_URL = '/api/suppliers?_page=1&_limit=10&_sort=name&_order=asc'

export const mockSuppliers = (
  suppliers: Supplier[],
  { url = '/api/suppliers', total = suppliers.length, status = 200 } = {},
) =>
  twd.mockRequest('getSuppliers', {
    method: 'GET',
    url,
    response: status === 200 ? suppliers : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockSupplier = (supplier: Supplier, status = 200) =>
  twd.mockRequest('getSupplier', {
    method: 'GET',
    url: `/api/suppliers/${supplier.id}`,
    response: status === 200 ? supplier : { message: 'Not found' },
    status,
  })

export const mockSupplierProducts = (supplierId: number, products: Product[]) =>
  twd.mockRequest('getSupplierProducts', {
    method: 'GET',
    url: `/api/products?supplierId=${supplierId}`,
    response: products,
  })

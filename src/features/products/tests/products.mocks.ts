import { twd } from 'twd-js'

import type { Supplier } from '@/features/suppliers/types'

import type { Product } from '../types'

export const desk: Product = {
  id: 1,
  sku: 'SKU-100',
  name: 'Standing desk',
  category: 'furniture',
  price: 489,
  stock: 42,
  supplierId: 1,
  active: true,
}

export const chair: Product = {
  id: 2,
  sku: 'SKU-101',
  name: 'Ergonomic chair',
  category: 'furniture',
  price: 329,
  stock: 8,
  supplierId: 1,
  active: true,
}

export const webcam: Product = {
  id: 7,
  sku: 'SKU-106',
  name: 'Webcam 4K',
  category: 'electronics',
  price: 139,
  stock: 0,
  supplierId: 2,
  active: false,
}

export const suppliers: Supplier[] = [
  {
    id: 1,
    name: 'Nordic Furniture AB',
    contactName: 'Astrid Lindqvist',
    email: 'astrid@nordic.example.com',
    phone: '+00 555 1000',
    country: 'Sweden',
    active: true,
  },
  {
    id: 2,
    name: 'Shenzhen Electronics Co',
    contactName: 'Wei Zhang',
    email: 'wei@shenzhen.example.com',
    phone: '+00 555 1111',
    country: 'China',
    active: true,
  },
]

/** The query the list sends for page 1 with no filter; tests append `&q=…`, `&category=…`… */
export const LIST_URL = '/api/products?_page=1&_limit=10&_sort=name&_order=asc'

export const mockProducts = (
  products: Product[],
  { url = '/api/products', total = products.length, status = 200 } = {},
) =>
  twd.mockRequest('getProducts', {
    method: 'GET',
    url,
    response: status === 200 ? products : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockProduct = (product: Product, status = 200) =>
  twd.mockRequest('getProduct', {
    method: 'GET',
    url: `/api/products/${product.id}`,
    response: status === 200 ? product : { message: 'Not found' },
    status,
  })

export const mockSuppliers = () =>
  twd.mockRequest('getSuppliers', { method: 'GET', url: '/api/suppliers', response: suppliers })

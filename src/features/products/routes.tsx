import type { RouteObject } from 'react-router'

import { EditProductPage } from './pages/edit-product-page'
import { NewProductPage } from './pages/new-product-page'
import { ProductsPage } from './pages/products-page'

export const productsRoutes: RouteObject[] = [
  { path: 'products', element: <ProductsPage /> },
  { path: 'products/new', element: <NewProductPage /> },
  { path: 'products/:productId', element: <EditProductPage /> },
]

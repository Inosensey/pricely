import { Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'
import History from './pages/History'
import ItemHistory from './pages/ItemHistory'
import SnapshotCompare from './pages/SnapshotCompare'
import NewProduct from './pages/NewProduct'
import ProductEditor from './pages/ProductEditor'
import Products from './pages/Products'
import Settings from './pages/Settings'
import Shared from './pages/Shared'
import Simulator from './pages/Simulator'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="products" element={<Products />} />
        <Route path="products/new" element={<NewProduct />} />
        <Route path="products/:productId" element={<ProductEditor />} />
        <Route path="products/:productId/history" element={<ItemHistory />} />
        <Route path="history" element={<History />} />
        <Route path="history/:snapshotId" element={<SnapshotCompare />} />
        <Route path="shared" element={<Shared />} />
        <Route path="simulator" element={<Simulator />} />
        <Route path="settings" element={<Settings />} />
      </Route>
    </Routes>
  )
}

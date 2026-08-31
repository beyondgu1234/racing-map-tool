import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ConfigProvider } from 'antd';
import zhCN from 'antd/locale/zh_CN';
import PlayerPage from './pages/PlayerPage';
import LoginPage from './pages/LoginPage';
import AdminLayout from './components/AdminLayout';
import DashboardPage from './pages/DashboardPage';
import SeasonManagementPage from './pages/SeasonManagementPage';
import VehicleManagementPage from './pages/VehicleManagementPage';
import RegionManagementPage from './pages/RegionManagementPage';
import MapManagementPage from './pages/MapManagementPage';
import BindingManagementPage from './pages/BindingManagementPage';
import ImportExportPage from './pages/ImportExportPage';

export default function App() {
  return (
    <ConfigProvider locale={zhCN}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<PlayerPage />} />
          <Route path="/admin/login" element={<LoginPage />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<DashboardPage />} />
            <Route path="seasons" element={<SeasonManagementPage />} />
            <Route path="vehicles" element={<VehicleManagementPage />} />
            <Route path="regions" element={<RegionManagementPage />} />
            <Route path="maps" element={<MapManagementPage />} />
            <Route path="bindings" element={<BindingManagementPage />} />
            <Route path="import-export" element={<ImportExportPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ConfigProvider>
  );
}

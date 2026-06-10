import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import Dashboard from './pages/Dashboard';
import DeclarationManagement from './pages/DeclarationManagement';
import RiskAssessment from './pages/RiskAssessment';
import TaskManagement from './pages/TaskManagement';
import InspectionExecution from './pages/InspectionExecution';
import MachineInspection from './pages/MachineInspection';
import DetentionManagement from './pages/DetentionManagement';
import PaymentRelease from './pages/PaymentRelease';
import DeviceManagement from './pages/DeviceManagement';
import MaintenanceManagement from './pages/MaintenanceManagement';
import ScheduleManagement from './pages/ScheduleManagement';
import StatisticsReport from './pages/StatisticsReport';
import RealTimeMonitor from './pages/RealTimeMonitor';
import SparePartsManagement from './pages/SparePartsManagement';

function App() {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard" element={<Dashboard />} />
        <Route path="declarations" element={<DeclarationManagement />} />
        <Route path="risk-assessment" element={<RiskAssessment />} />
        <Route path="tasks" element={<TaskManagement />} />
        <Route path="inspection/:taskId" element={<InspectionExecution />} />
        <Route path="machine-inspection/:taskId" element={<MachineInspection />} />
        <Route path="detentions" element={<DetentionManagement />} />
        <Route path="payment-release" element={<PaymentRelease />} />
        <Route path="devices" element={<DeviceManagement />} />
        <Route path="maintenance" element={<MaintenanceManagement />} />
        <Route path="spare-parts" element={<SparePartsManagement />} />
        <Route path="schedule" element={<ScheduleManagement />} />
        <Route path="statistics" element={<StatisticsReport />} />
        <Route path="monitor" element={<RealTimeMonitor />} />
      </Route>
    </Routes>
  );
}

export default App;

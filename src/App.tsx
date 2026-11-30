import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { DataProvider } from './contexts/DataContext';
import { SettingsProvider } from './contexts/SettingsContext';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import CategoryList from './pages/CategoryList';
import ShareAccess from './pages/ShareAccess';
import Reports from './pages/Reports';
import DataManagement from './pages/DataManagement';
import QA from './pages/QA';
import Advisor from './pages/Advisor';
import Settings from './pages/Settings';
import AdminDashboard from './pages/AdminDashboard';
import InactivityMonitor from './components/InactivityMonitor';

export default function App() {
  return (
    <AuthProvider>
      <SettingsProvider>
        <DataProvider>
          <Router>
            <InactivityMonitor />
            <Routes>
              <Route path="/login" element={<Login />} />
              
              <Route path="/" element={
                <ProtectedRoute>
                  <Layout />
                </ProtectedRoute>
              }>
                <Route index element={<Dashboard />} />
                <Route path="assets" element={
                  <CategoryList 
                    type="asset" 
                    title="Assets" 
                    description="Manage your bank accounts, real estate, and investments." 
                  />
                } />
                <Route path="stocks" element={
                  <CategoryList 
                    type="stock" 
                    title="Stocks" 
                    description="Track individual stock holdings, ticker symbols, amounts invested, current values, and gains or losses." 
                  />
                } />
                <Route path="debts" element={
                  <CategoryList 
                    type="debt" 
                    title="Debts" 
                    description="Track mortgages, loans, and credit cards." 
                  />
                } />
                <Route path="insurance" element={
                  <CategoryList 
                    type="insurance" 
                    title="Life Insurance" 
                    description="Keep track of policies and beneficiary information." 
                  />
                } />
                <Route path="trusts" element={
                  <CategoryList 
                    type="trust" 
                    title="Family Trusts & Wills" 
                    description="Manage revocable and irrevocable trusts, wills, and trustee/executor details." 
                  />
                } />
                <Route path="business" element={
                  <CategoryList 
                    type="business" 
                    title="Business Entities" 
                    description="Capture details for your LLCs, Corporations, and other business entities." 
                  />
                } />
                <Route path="reports" element={<Reports />} />
                <Route path="data" element={<DataManagement />} />
                <Route path="share" element={<ShareAccess />} />
                <Route path="qa" element={<QA />} />
                <Route path="advisor" element={<Advisor />} />
                <Route path="settings" element={<Settings />} />
                <Route path="admin" element={<AdminDashboard />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Router>
        </DataProvider>
      </SettingsProvider>
    </AuthProvider>
  );
}

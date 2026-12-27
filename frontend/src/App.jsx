import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { getUser } from './api.js'
import Layout from './components/Layout.jsx'
import Login from './pages/Login.jsx'
import Dashboard from './pages/Dashboard.jsx'
import Patients from './pages/Patients.jsx'
import PatientDetail from './pages/PatientDetail.jsx'
import Alerts from './pages/Alerts.jsx'
import Labs from './pages/Labs.jsx'
import Pharmacy from './pages/Pharmacy.jsx'
import Beds from './pages/Beds.jsx'
import Equipment from './pages/Equipment.jsx'
import Billing from './pages/Billing.jsx'
import Reports from './pages/Reports.jsx'
import Users from './pages/Users.jsx'

// Pages that need a login are wrapped in <Layout> (sidebar + top bar)
function Protected({ children }) {
  return getUser() ? <Layout>{children}</Layout> : <Navigate to="/login" />
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Protected><Dashboard /></Protected>} />
      <Route path="/patients" element={<Protected><Patients /></Protected>} />
      <Route path="/patients/:id" element={<Protected><PatientDetail /></Protected>} />
      <Route path="/alerts" element={<Protected><Alerts /></Protected>} />
      <Route path="/labs" element={<Protected><Labs /></Protected>} />
      <Route path="/pharmacy" element={<Protected><Pharmacy /></Protected>} />
      <Route path="/beds" element={<Protected><Beds /></Protected>} />
      <Route path="/equipment" element={<Protected><Equipment /></Protected>} />
      <Route path="/billing" element={<Protected><Billing /></Protected>} />
      <Route path="/reports" element={<Protected><Reports /></Protected>} />
      <Route path="/users" element={<Protected><Users /></Protected>} />
      <Route path="*" element={<Navigate to="/" />} />
    </Routes>
  )
}

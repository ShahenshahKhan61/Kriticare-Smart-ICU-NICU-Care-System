import React, { useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { api, getUser, logout } from '../api.js'

// Which menu items each role can see (the server checks permissions again)
const MENU = [
  { to: '/', label: 'Dashboard', roles: ['all'] },
  { to: '/patients', label: 'Patients', roles: ['doctor', 'nurse', 'billing'] },
  { to: '/alerts', label: 'Alerts', roles: ['doctor', 'nurse'] },
  { to: '/labs', label: 'Laboratory', roles: ['doctor', 'nurse', 'lab'] },
  { to: '/pharmacy', label: 'Pharmacy', roles: ['doctor', 'nurse', 'pharmacist'] },
  { to: '/beds', label: 'Beds', roles: ['doctor', 'nurse'] },
  { to: '/equipment', label: 'Equipment', roles: ['doctor', 'nurse'] },
  { to: '/billing', label: 'Billing', roles: ['billing'] },
  { to: '/reports', label: 'Reports', roles: ['doctor', 'billing'] },
  { to: '/users', label: 'Users', roles: [] },
]

export const ROLE_NAMES = { admin: 'Admin', doctor: 'Doctor', nurse: 'Nurse', lab: 'Lab Technician', pharmacist: 'Pharmacist', billing: 'Billing Officer' }

export default function Layout({ children }) {
  const user = getUser()
  const [unread, setUnread] = useState([])
  const [newAlert, setNewAlert] = useState(null)
  const [noticePermission, setNoticePermission] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  )
  const knownIds = useRef(null)

  // Check for newly-created clinical alerts while the staff dashboard is open.
  useEffect(() => {
    let active = true
    const loadAlerts = async () => {
      try {
        const rows = await api.get('/reports/alerts?unread=1')
        if (!active) return
        const current = Array.isArray(rows) ? rows : []
        setUnread(current)
        const ids = new Set(current.map((a) => a.alert_id))
        if (knownIds.current === null) {
          knownIds.current = ids // Do not announce old alerts on initial page load.
          return
        }
        const fresh = current.find((a) => !knownIds.current.has(a.alert_id))
        knownIds.current = ids
        if (fresh) {
          setNewAlert(fresh)
          if (fresh.severity === 'critical' && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('KritiCare: Critical patient alert', {
              body: `${fresh.patient_name}: ${fresh.message}`,
              tag: `kriticare-alert-${fresh.alert_id}`,
            })
          }
        }
      } catch (e) {
        // Keep the dashboard usable if the alert endpoint is temporarily unavailable.
      }
    }
    loadAlerts()
    const timer = window.setInterval(loadAlerts, 5000)
    return () => { active = false; window.clearInterval(timer) }
  }, [])

  async function enableDesktopNotifications() {
    if (!('Notification' in window)) {
      setNoticePermission('unsupported')
      return
    }
    const permission = await Notification.requestPermission()
    setNoticePermission(permission)
  }

  const items = MENU.filter((m) => user.role === 'admin' || m.roles.includes('all') || m.roles.includes(user.role))
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">KritiCare<small>ICU &amp; NICU Care</small></div>
        <nav>
          {items.map((m) => (
            <NavLink key={m.to} to={m.to} end={m.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
              {m.label}{m.to === '/alerts' && unread.length > 0 ? ` (${unread.length})` : ''}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="main">
        <header className="topbar">
          <span>Signed in as <b>{user.name}</b> ({ROLE_NAMES[user.role]})</span>
          <div className="topbar-actions">
            <Link className="alert-count" to="/alerts" aria-label={`${unread.length} unread alerts`}>
              Alerts <b>{unread.length}</b>
            </Link>
            {noticePermission === 'default' && (
              <button className="btn small" onClick={enableDesktopNotifications}>Enable desktop notifications</button>
            )}
            {noticePermission === 'denied' && <span className="muted small-note">Browser notifications blocked</span>}
            {noticePermission === 'unsupported' && <span className="muted small-note">Desktop notifications unavailable</span>}
            <button className="btn danger" onClick={logout}>Sign out</button>
          </div>
        </header>
        {newAlert && (
          <div className={`live-alert ${newAlert.severity === 'critical' ? 'critical' : 'warning'}`} role="alert">
            <div>
              <strong>{newAlert.severity === 'critical' ? 'CRITICAL PATIENT ALERT' : 'Patient alert'}</strong>
              <div>{newAlert.patient_name}: {newAlert.message}</div>
            </div>
            <div className="live-alert-actions">
              <Link to="/alerts">View alerts</Link>
              <button className="btn small" onClick={() => setNewAlert(null)}>Dismiss</button>
            </div>
          </div>
        )}
        <main className="content">{children}</main>
      </div>
    </div>
  )
}

// Tiny shared pieces used by many pages.
import React, { useEffect, useState } from 'react'

// Load data from the API when the page opens. reload() fetches again.
export function useLoad(loader, deps = []) {
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const reload = () => loader().then(setData).catch((e) => setError(e.message))
  useEffect(() => { reload() }, deps) // eslint-disable-line
  return { data, error, reload }
}

export function Card({ title, children, right }) {
  return (
    <section className="card">
      {(title || right) && <div className="card-head"><h3>{title}</h3>{right}</div>}
      {children}
    </section>
  )
}

export const Badge = ({ color = 'gray', children }) => <span className={`badge ${color}`}>{children}</span>

export function Message({ error, ok }) {
  if (error) return <div className="msg error">{error}</div>
  if (ok) return <div className="msg ok">{ok}</div>
  return null
}

// A small hook for forms: const { form, set, reset } = useForm({ name: '' })
export function useForm(initial) {
  const [form, setForm] = useState(initial)
  return { form, set: (k) => (e) => setForm({ ...form, [k]: e.target.value }), reset: () => setForm(initial), setForm }
}

export const money = (n) => '৳ ' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })
export const when = (t) => (t ? String(t).slice(0, 16) : '-')

export const bedColor = { available: 'green', occupied: 'red', cleaning: 'yellow' }
export const eqColor = { available: 'green', in_use: 'red', maintenance: 'yellow' }

import React, { useState } from 'react'
import { api } from '../api.js'
import { ROLE_NAMES } from '../components/Layout.jsx'
import { Card, Message, useForm, useLoad, when } from '../components/ui.jsx'

export default function Users() {
  const users = useLoad(() => api.get('/users'))
  const { form, set, reset } = useForm({ name: '', email: '', password: '', role: 'nurse', phone: '', specialization: '', shift: 'morning' })
  const [msg, setMsg] = useState({})

  async function add(e) {
    e.preventDefault()
    try { await api.post('/users', form); reset(); setMsg({ ok: 'User created' }); users.reload() } catch (err) { setMsg({ error: err.message }) }
  }
  async function remove(u) {
    if (!window.confirm(`Delete ${u.name}?`)) return
    try { await api.del(`/users/${u.user_id}`); users.reload() } catch (err) { setMsg({ error: err.message }) }
  }
  return (
    <>
      <h2>User accounts</h2>
      <Card title="Add a user">
        <form className="grid-form" onSubmit={add}>
          <label>Name<input value={form.name} onChange={set('name')} required /></label>
          <label>Email<input type="email" value={form.email} onChange={set('email')} required /></label>
          <label>Password<input type="password" value={form.password} onChange={set('password')} required minLength={6} /></label>
          <label>Role<select value={form.role} onChange={set('role')}>{Object.entries(ROLE_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <label>Phone<input value={form.phone} onChange={set('phone')} /></label>
          {form.role === 'doctor' && <label>Specialization<input value={form.specialization} onChange={set('specialization')} /></label>}
          {form.role === 'nurse' && <label>Shift<select value={form.shift} onChange={set('shift')}><option>morning</option><option>evening</option><option>night</option></select></label>}
          <div className="full"><Message {...msg} /><button className="btn primary">Create user</button></div>
        </form>
      </Card>
      <Card title="All users">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Created</th><th></th></tr></thead>
          <tbody>{(users.data || []).map((u) => <tr key={u.user_id}><td>{u.name}</td><td>{u.email}</td><td>{ROLE_NAMES[u.role]}</td><td>{when(u.created_at)}</td><td><button className="btn danger small" onClick={() => remove(u)}>Delete</button></td></tr>)}</tbody>
        </table>
      </Card>
    </>
  )
}

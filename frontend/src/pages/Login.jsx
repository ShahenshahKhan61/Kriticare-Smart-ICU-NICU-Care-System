import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, saveLogin } from '../api.js'
import { Message } from '../components/ui.jsx'

const DEMO = [
  ['Admin', 'admin@kriticare.com'], ['Doctor', 'doctor@kriticare.com'], ['Nurse', 'nurse@kriticare.com'],
  ['Lab Technician', 'lab@kriticare.com'], ['Pharmacist', 'pharmacist@kriticare.com'], ['Billing Officer', 'billing@kriticare.com'],
]

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const navigate = useNavigate()

  async function submit(e) {
    e.preventDefault()
    try {
      const { token, user } = await api.post('/auth/login', { email, password })
      saveLogin(token, user)
      navigate('/')
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="login-page">
      <form className="login-box" onSubmit={submit}>
        <h1>KritiCare</h1>
        <p className="muted">Smart ICU and NICU Care System</p>
        <label>Email<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        <Message error={error} />
        <button className="btn primary" type="submit">Sign in</button>
        <div className="demo">
          <b>Demo accounts</b> (password: <code>password123</code>)
          {DEMO.map(([role, mail]) => (
            <button type="button" key={mail} className="link" onClick={() => { setEmail(mail); setPassword('password123') }}>{role}</button>
          ))}
        </div>
      </form>
    </div>
  )
}

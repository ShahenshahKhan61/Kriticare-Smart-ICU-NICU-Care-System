// "2026-12-24 10:30:00" in local time - the format MySQL DATETIME columns use.
const pad = (n) => String(n).padStart(2, '0')
function now() {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
// accepts "2026-12-24T10:30" from <input type="datetime-local"> too
function clean(t) { return t ? String(t).replace('T', ' ').slice(0, 19).padEnd(19, ':00').slice(0, 19) : now() }
module.exports = { now, clean }

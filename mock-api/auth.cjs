// Sessions for the local API: json-server serves db.json, this middleware adds the login.
// POST /login, GET /me and POST /logout, with the session in a cookie. Every other request
// needs a session, as it would against a real backend. Demo only: every user's password is
// the one below and sessions live in memory.
const fs = require('node:fs')
const path = require('node:path')

const PASSWORD = 'demo1234'
const COOKIE = 'session'
const sessions = new Map()

const readUsers = () =>
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'db.json'), 'utf8')).users

// json-server may have parsed the body already; then the stream is spent.
const readBody = (req) =>
  req.body !== undefined
    ? Promise.resolve(req.body)
    : new Promise((resolve) => {
        let raw = ''
        req.on('data', (chunk) => (raw += chunk))
        req.on('end', () => {
          try {
            resolve(JSON.parse(raw || '{}'))
          } catch {
            resolve({})
          }
        })
      })

const sessionUser = (req) => {
  const match = (req.headers.cookie ?? '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))
  return match ? sessions.get(match[1]) : undefined
}

const send = (res, status, body, headers = {}) => {
  res.writeHead(status, { 'Content-Type': 'application/json', ...headers })
  res.end(JSON.stringify(body))
}

module.exports = async (req, res, next) => {
  if (req.method === 'POST' && req.path === '/login') {
    const { email, password } = await readBody(req)
    const user = readUsers().find((candidate) => candidate.email === email)
    if (!user || password !== PASSWORD) return send(res, 401, { message: 'Wrong credentials' })
    const id = crypto.randomUUID()
    sessions.set(id, user)
    return send(res, 200, user, {
      'Set-Cookie': `${COOKIE}=${id}; Path=/; HttpOnly; SameSite=Lax`,
    })
  }

  if (req.method === 'POST' && req.path === '/logout') {
    const match = (req.headers.cookie ?? '').match(new RegExp(`(?:^|; )${COOKIE}=([^;]+)`))
    if (match) sessions.delete(match[1])
    return send(res, 204, {}, { 'Set-Cookie': `${COOKIE}=; Path=/; Max-Age=0` })
  }

  const user = sessionUser(req)
  if (!user) return send(res, 401, { message: 'Not signed in' })
  if (req.method === 'GET' && req.path === '/me') return send(res, 200, user)
  next()
}

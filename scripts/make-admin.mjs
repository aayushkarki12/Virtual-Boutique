// Gives an existing account access to /admin: npm run make-admin -- you@example.com
import { connect } from './db.mjs'

const email = (process.argv[2] || '').trim().toLowerCase()
if (!email) {
  console.error('Usage: npm run make-admin -- you@example.com')
  process.exit(1)
}
const client = await connect()
const { rowCount } = await client.query("UPDATE users SET role = 'admin' WHERE email = $1", [email])
await client.end()
console.log(rowCount ? `${email} is now an admin.` : `No account uses ${email}. Register on the site first, then run this again.`)
process.exitCode = rowCount ? 0 : 1

/* eslint-disable no-console */

const API_BASE =
  process.env.API_BASE ?? process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4900/api"

const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local"
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!"
const SENDGRID_PARSE_WEBHOOK_TOKEN = process.env.SENDGRID_PARSE_WEBHOOK_TOKEN ?? "verify-step12-token"

module.exports = {
  API_BASE,
  OPERATOR_EMAIL,
  OPERATOR_PASSWORD,
  SENDGRID_PARSE_WEBHOOK_TOKEN
}


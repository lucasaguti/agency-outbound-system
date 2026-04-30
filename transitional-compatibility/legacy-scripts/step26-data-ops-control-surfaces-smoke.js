/* eslint-disable no-console */

const API_BASE = process.env.API_BASE ?? "http://localhost:4000/api";
const OPERATOR_EMAIL = process.env.OPERATOR_EMAIL ?? "admin@agencyos.local";
const OPERATOR_PASSWORD = process.env.OPERATOR_PASSWORD ?? "OperatorPass123!";

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? "GET",
    headers: {
      "Content-Type": "application/json",
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  let json = null;
  try {
    json = await response.json();
  } catch {
    json = null;
  }

  return {
    ok: response.ok,
    status: response.status,
    requestId: response.headers.get("x-request-id") ?? null,
    json
  };
}

function unwrap(res, label) {
  if (!res.ok) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.json)}`);
  }
  return res.json?.data;
}

async function loginOperator() {
  const response = await req("/auth/login", {
    method: "POST",
    body: {
      principalType: "operator",
      email: OPERATOR_EMAIL,
      password: OPERATOR_PASSWORD
    }
  });
  const data = unwrap(response, "operator login");
  assert(typeof data?.accessToken === "string", "operator login missing accessToken");
  return data.accessToken;
}

function firstId(rows) {
  return Array.isArray(rows) && rows[0] && typeof rows[0].id === "string" ? rows[0].id : "";
}

async function main() {
  const token = await loginOperator();

  const contacts = unwrap(await req("/contacts?limit=25", { token }), "list contacts");
  assert(Array.isArray(contacts), "contacts list is not an array");
  const contactId = firstId(contacts);
  assert(contactId, "contacts list empty; cannot validate contact detail");
  const contact = unwrap(await req(`/contacts/${encodeURIComponent(contactId)}`, { token }), "contact detail");
  assert(contact?.id === contactId, "contact detail id mismatch");

  const accounts = unwrap(await req("/accounts?limit=25", { token }), "list accounts");
  assert(Array.isArray(accounts), "accounts list is not an array");
  const accountId = firstId(accounts);
  assert(accountId, "accounts list empty; cannot validate account detail");
  const account = unwrap(await req(`/accounts/${encodeURIComponent(accountId)}`, { token }), "account detail");
  assert(account?.id === accountId, "account detail id mismatch");

  const qualificationRecords = unwrap(
    await req("/lead-qualification?limit=50", { token }),
    "list qualification records"
  );
  assert(Array.isArray(qualificationRecords), "qualification list is not an array");
  const qualificationId = firstId(qualificationRecords);
  assert(qualificationId, "qualification list empty; cannot validate qualification detail");
  const qualificationDetail = unwrap(
    await req(`/lead-qualification/${encodeURIComponent(qualificationId)}`, { token }),
    "qualification detail"
  );
  assert(qualificationDetail?.id === qualificationId, "qualification detail id mismatch");

  const reviewQueue = unwrap(
    await req("/lead-qualification/review-queue/list", { token }),
    "qualification review queue"
  );
  assert(Array.isArray(reviewQueue), "review queue is not an array");

  let reviewedRecordId = "";
  if (reviewQueue.length > 0) {
    const reviewCandidate = reviewQueue[0];
    reviewedRecordId = reviewCandidate?.id;
    assert(typeof reviewedRecordId === "string" && reviewedRecordId.length > 0, "review queue item missing id");

    const originalResult = reviewCandidate?.qualificationResult;
    const targetResult = originalResult === "APPROVED" ? "REJECTED" : "APPROVED";

    const reviewUpdate = unwrap(
      await req(`/lead-qualification/${encodeURIComponent(reviewedRecordId)}/review`, {
        method: "PATCH",
        token,
        body: {
          qualificationResult: targetResult,
          reviewReason: "step26 smoke review check"
        }
      }),
      "qualification review action"
    );
    assert(reviewUpdate?.id === reviewedRecordId, "review update id mismatch");
    assert(reviewUpdate?.qualificationResult === targetResult, "review update result mismatch");

    const reviewRevert = unwrap(
      await req(`/lead-qualification/${encodeURIComponent(reviewedRecordId)}/review`, {
        method: "PATCH",
        token,
        body: {
          qualificationResult: typeof originalResult === "string" ? originalResult : "REVIEW_REQUIRED",
          reviewReason: "step26 smoke revert"
        }
      }),
      "qualification review revert"
    );
    assert(reviewRevert?.id === reviewedRecordId, "review revert id mismatch");
  }

  const leadPoolSnapshots = unwrap(await req("/lead-pool?limit=25", { token }), "list lead-pool snapshots");
  assert(Array.isArray(leadPoolSnapshots), "lead-pool list is not an array");
  const snapshotId = firstId(leadPoolSnapshots);
  assert(snapshotId, "lead-pool list empty; cannot validate snapshot detail");
  const snapshot = unwrap(await req(`/lead-pool/${encodeURIComponent(snapshotId)}`, { token }), "lead-pool detail");
  assert(snapshot?.id === snapshotId, "lead-pool detail id mismatch");

  console.log("step26-data-ops-control-surfaces:ok", {
    contactId,
    accountId,
    qualificationId,
    reviewedRecordId: reviewedRecordId || null,
    snapshotId
  });
}

main().catch((error) => {
  console.error("step26-data-ops-control-surfaces:failed", error);
  process.exitCode = 1;
});


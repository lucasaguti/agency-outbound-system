const { anchorIso, seededAgencyClientId } = require("../fixtures/ids");
const { req, unwrap, loginOperator, assert } = require("../_shared/http");

async function main() {
  const token = await loginOperator();

  const generated = unwrap(
    await req("/reports/generate", {
      method: "POST",
      token,
      body: {
        clientId: seededAgencyClientId,
        scope: "CLIENT",
        anchorDate: anchorIso,
        timezone: "America/New_York"
      }
    }),
    "generate weekly report"
  );

  const report = unwrap(await req(`/reports/${generated.id}`, { token }), "fetch weekly report");
  assert(report.clientId === seededAgencyClientId, "weekly report clientId mismatch");

  const csv = unwrap(await req(`/reports/${generated.id}/export.csv`, { token }), "export weekly report csv");
  assert(typeof csv.content === "string" && csv.content.includes("reportId"), "weekly report CSV export missing header");

  console.log(`weeklyReportId=${generated.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


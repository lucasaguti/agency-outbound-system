const { req, unwrap, loginOperator } = require("../_shared/http");

async function main() {
  const token = await loginOperator();
  const identities = unwrap(await req("/sending-identities", { token }), "list sending identities");
  const ready = identities.find(
    (i) =>
      ["AUTHENTICATED", "WARMING", "ACTIVE"].includes(i.status) &&
      i.spfStatus === true &&
      i.dkimStatus === true &&
      i.dmarcStatus === true
  );

  if (!ready) {
    throw new Error("No sending identity is ready/authenticated for pilot");
  }

  console.log(`sendingIdentityId=${ready.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});


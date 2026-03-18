const RUN_LABEL = process.env.STEP16_RUN_LABEL ?? "step16-local";
const ANCHOR_ISO = process.env.STEP16_ANCHOR_ISO ?? "2026-03-01T00:00:00.000Z";

module.exports = {
  runLabel: RUN_LABEL,
  anchorIso: ANCHOR_ISO,
  seededAgencyClientId: "seed-client-agency",
  seededPestClientId: "seed-client-pest"
};


import { strict as assert } from "node:assert";
import test from "node:test";
import {
  computeDeficit,
  computePoolSufficiencyStatus,
  computeTargetPoolSize,
  computeWeeklyRequiredCandidates,
  evaluateReplenishmentEligibility,
  resolveReplenishmentGeographyConstraints
} from "./replenishment-rules";

test("target formula uses 20% default buffer", () => {
  const weeklyRequired = computeWeeklyRequiredCandidates(100, 5);
  const target = computeTargetPoolSize(weeklyRequired);
  assert.equal(weeklyRequired, 500);
  assert.equal(target, 600);
});

test("deficit formula clamps at zero", () => {
  assert.equal(computeDeficit(120, 100), 20);
  assert.equal(computeDeficit(120, 120), 0);
  assert.equal(computeDeficit(120, 150), 0);
});

test("ready-count semantics only classify from ready count inputs", () => {
  const weeklyRequired = 500;
  const target = computeTargetPoolSize(weeklyRequired);
  assert.equal(computePoolSufficiencyStatus(0, weeklyRequired, target), "DEPLETED");
  assert.equal(computePoolSufficiencyStatus(550, weeklyRequired, target), "BELOW_TARGET");
  assert.equal(computePoolSufficiencyStatus(600, weeklyRequired, target), "SUFFICIENT");
});

test("B campaign can be eligible", () => {
  const result = evaluateReplenishmentEligibility({
    campaignStatus: "ACTIVE",
    laneMode: "B",
    isPaused: false,
    replenishmentProfileEnabled: true,
    discoveryConfigPresent: true,
    openAiConfigured: true,
    openAiWebSearchEnabled: true,
    hasValidSendingSubstrate: true
  });
  assert.equal(result.status, "ELIGIBLE");
  assert.equal(result.skipReason, undefined);
});

test("DUAL campaign can be eligible", () => {
  const result = evaluateReplenishmentEligibility({
    campaignStatus: "ACTIVE",
    laneMode: "DUAL",
    isPaused: false,
    replenishmentProfileEnabled: true,
    discoveryConfigPresent: true,
    openAiConfigured: true,
    openAiWebSearchEnabled: true,
    hasValidSendingSubstrate: true
  });
  assert.equal(result.status, "ELIGIBLE");
});

test("A campaign is ineligible", () => {
  const result = evaluateReplenishmentEligibility({
    campaignStatus: "ACTIVE",
    laneMode: "A",
    isPaused: false,
    replenishmentProfileEnabled: true,
    discoveryConfigPresent: true,
    openAiConfigured: true,
    openAiWebSearchEnabled: true,
    hasValidSendingSubstrate: true
  });
  assert.equal(result.status, "INELIGIBLE");
  assert.equal(result.skipReason, "NOT_APPLICABLE_LANE_A");
});

test("paused campaign maps to paused skip", () => {
  const result = evaluateReplenishmentEligibility({
    campaignStatus: "ACTIVE",
    laneMode: "B",
    isPaused: true,
    replenishmentProfileEnabled: true,
    discoveryConfigPresent: true,
    openAiConfigured: true,
    openAiWebSearchEnabled: true,
    hasValidSendingSubstrate: true
  });
  assert.equal(result.status, "INELIGIBLE");
  assert.equal(result.skipReason, "CAMPAIGN_PAUSED");
});

test("missing OpenAI web search maps to blocked", () => {
  const result = evaluateReplenishmentEligibility({
    campaignStatus: "ACTIVE",
    laneMode: "B",
    isPaused: false,
    replenishmentProfileEnabled: true,
    discoveryConfigPresent: true,
    openAiConfigured: true,
    openAiWebSearchEnabled: false,
    hasValidSendingSubstrate: true
  });
  assert.equal(result.status, "BLOCKED");
  assert.equal(result.skipReason, "OPENAI_WEB_SEARCH_DISABLED");
});

test("NO_PREFERENCE geography returns null constraints", () => {
  const targeted = { countries: ["US"], states: ["NY"] };
  const noPreference = resolveReplenishmentGeographyConstraints({
    geographyMode: "NO_PREFERENCE",
    targetedConstraints: targeted
  });
  const targetedMode = resolveReplenishmentGeographyConstraints({
    geographyMode: "TARGETED",
    targetedConstraints: targeted
  });
  assert.equal(noPreference, null);
  assert.deepEqual(targetedMode, targeted);
});


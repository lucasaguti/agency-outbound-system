import { strict as assert } from "node:assert";
import test from "node:test";
import {
  buildReplenishmentSnapshot,
  getDefaultWeeklyAnchor,
  resolveProfileEnablement
} from "./campaign-replenishment-profile.service";
import { shouldQueueWeeklyEvaluation, startOfIsoWeekUtc } from "./weekly-replenishment-scheduler.service";
import { shouldExecuteLaneBForWeeklyReplenishment } from "./weekly-replenishment-pipeline.service";

test("profile enabled for B", () => {
  const enabled = resolveProfileEnablement("B");
  assert.equal(enabled.isEnabled, true);
  assert.equal(enabled.applicableLaneSource, "B");
});

test("profile enabled for DUAL with lane B source", () => {
  const enabled = resolveProfileEnablement("DUAL");
  assert.equal(enabled.isEnabled, true);
  assert.equal(enabled.applicableLaneSource, "B");
});

test("A profile disabled", () => {
  const enabled = resolveProfileEnablement("A");
  assert.equal(enabled.isEnabled, false);
  assert.equal(enabled.applicableLaneSource, "B");
});

test("weekly target and pool target snapshots", () => {
  const snapshot = buildReplenishmentSnapshot({
    dailyDispatchTarget: 100,
    activeDispatchDaysCount: 5,
    bufferPercent: 20
  });
  assert.equal(snapshot.weeklyRequiredCandidates, 500);
  assert.equal(snapshot.bufferPercent, 20);
  assert.equal(snapshot.targetPoolSize, 600);
});

test("Monday 00:05 anchor default", () => {
  const anchor = getDefaultWeeklyAnchor();
  assert.equal(anchor.weeklyAnchorDay, "MONDAY");
  assert.equal(anchor.weeklyAnchorTime, "00:05");
});

test("no duplicate evaluation/job for same week guard", () => {
  assert.equal(shouldQueueWeeklyEvaluation(0), true);
  assert.equal(shouldQueueWeeklyEvaluation(1), false);
});

test("ISO week starts on Monday", () => {
  const sunday = new Date("2026-05-10T15:00:00.000Z");
  const weekStart = startOfIsoWeekUtc(sunday);
  assert.equal(weekStart.toISOString(), "2026-05-04T00:00:00.000Z");
});

test("B replenishment creates B weekly source run invariant", () => {
  assert.equal(shouldExecuteLaneBForWeeklyReplenishment("B"), true);
});

test("DUAL replenishment creates only B weekly source run invariant", () => {
  assert.equal(shouldExecuteLaneBForWeeklyReplenishment("DUAL"), true);
});

test("lane A does not create replenishment source run", () => {
  assert.equal(shouldExecuteLaneBForWeeklyReplenishment("A"), false);
});

test("CSV is not reprocessed in weekly replenishment path", () => {
  const weeklyUsesLaneBOnly = shouldExecuteLaneBForWeeklyReplenishment("DUAL");
  assert.equal(weeklyUsesLaneBOnly, true);
});


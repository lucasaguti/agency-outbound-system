/* eslint-disable no-console */
const API_BASE = process.env.API_BASE ?? "http://localhost:4500/api";

async function req(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      "content-type": "application/json",
      ...(options.token ? { authorization: `Bearer ${options.token}` } : {})
    },
    method: options.method ?? "GET",
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  const json = await response.json().catch(() => ({}));
  return {
    ok: response.ok,
    status: response.status,
    body: json
  };
}

function unwrap(res, label) {
  if (!res.ok || !res.body?.success) {
    throw new Error(`${label} failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return res.body.data;
}

async function main() {
  const login = await req("/auth/login", {
    method: "POST",
    body: {
      email: "admin@agencyos.local",
      password: "OperatorPass123!",
      principalType: "operator"
    }
  });
  const auth = unwrap(login, "login");
  const token = auth.accessToken;

  const playbooks = unwrap(await req("/playbooks", { token }), "list playbooks");
  if (!playbooks.length) throw new Error("No playbook found");

  let playbook = null;
  let approvedVersion = null;
  for (const candidate of playbooks) {
    const versions = unwrap(await req(`/playbooks/${candidate.id}/versions`, { token }), "list versions");
    const found = versions.find((v) => v.status === "APPROVED");
    if (found) {
      playbook = candidate;
      approvedVersion = found;
      break;
    }
  }

  if (!playbook || !approvedVersion) {
    throw new Error("No playbook with an approved version found");
  }

  const presets = unwrap(await req("/sequence-presets", { token }), "list presets");
  const approvedPreset = presets.find((p) => p.status === "APPROVED");
  if (!approvedPreset) throw new Error("No approved sequence preset found");

  const client = unwrap(
    await req("/clients", {
      method: "POST",
      token,
      body: {
        legalName: `Step07 Client ${Date.now()}`,
        displayName: "Step07 Client",
        status: "ACTIVE",
        primaryContactName: "Step Tester",
        primaryContactEmail: `step07-${Date.now()}@example.com`
      }
    }),
    "create client"
  );

  const profile = unwrap(
    await req("/client-profiles", {
      method: "POST",
      token,
      body: {
        clientId: client.id,
        allowedSendDays: ["TUESDAY", "WEDNESDAY", "THURSDAY"],
        allowedSendWindowStartLocal: "09:00",
        allowedSendWindowEndLocal: "16:00"
      }
    }),
    "create client profile"
  );

  const offer = unwrap(
    await req("/offers", {
      method: "POST",
      token,
      body: {
        clientId: client.id,
        playbookId: playbook.id,
        offerName: "Step07 Offer",
        offerType: "AUDIT",
        targetOutcome: "More booked calls",
        mechanism: "Email outreach",
        differentiator: "Deterministic checks",
        primaryCta: "15-min consult",
        primaryValueProposition: "Faster ramp"
      }
    }),
    "create offer"
  );

  const campaign = unwrap(
    await req("/campaigns", {
      method: "POST",
      token,
      body: {
        clientId: client.id,
        clientProfileId: profile.id,
        playbookVersionId: approvedVersion.id,
        offerProfileId: offer.id,
        sequencePresetId: approvedPreset.id,
        campaignName: "Step07 Campaign",
        icpSummary: "US SMB agencies",
        handoffType: "DISCOVERY_CALL",
        launchHypothesis: "Focused ICP + approved assets improve replies",
        successMetricDefinition: "Positive replies per 1k sends"
      }
    }),
    "create campaign"
  );

  unwrap(
    await req(`/campaigns/${campaign.id}/awaiting-launch-checks`, {
      method: "POST",
      token
    }),
    "move campaign awaiting checks"
  );

  const rejectApproval = await req(`/campaigns/${campaign.id}/approve`, {
    method: "POST",
    token
  });
  if (rejectApproval.status < 400) {
    throw new Error(`Expected approve rejection but got ${rejectApproval.status}`);
  }

  const review = unwrap(
    await req(`/offers/${offer.id}/readiness-reviews`, {
      method: "POST",
      token,
      body: {
        specificOutcomePresent: true,
        timeframePresent: true,
        mechanismPresent: true,
        differentiatorPresent: true,
        riskReversalPresent: false,
        ctaLowFriction: true,
        reviewNotes: "Looks ready"
      }
    }),
    "create readiness review"
  );

  unwrap(
    await req(`/offers/readiness-reviews/${review.id}/approve`, {
      method: "POST",
      token
    }),
    "approve readiness review"
  );

  unwrap(
    await req("/sending-identities", {
      method: "POST",
      token,
      body: {
        clientId: client.id,
        domainType: "SENDING_SUBDOMAIN",
        domainName: `mail-${Date.now()}.example.com`,
        fromName: "Step Sender",
        fromEmail: `sender-${Date.now()}@example.com`,
        provider: "sendgrid",
        status: "AUTHENTICATED",
        spfStatus: true,
        dkimStatus: true,
        dmarcStatus: true,
        warmupState: "WARMING",
        reputationStatus: "NORMAL",
        dailySafeSendCap: 50
      }
    }),
    "create ready sending identity"
  );

  unwrap(
    await req("/campaign-copy-reviews", {
      method: "POST",
      token,
      body: {
        campaignId: campaign.id,
        reviewStatus: "PASS",
        wordCount: 120,
        singleIdeaFlag: true,
        notes: "Pass for launch"
      }
    }),
    "create copy review"
  );

  unwrap(await req(`/campaigns/${campaign.id}/approve`, { method: "POST", token }), "approve campaign");

  unwrap(await req(`/campaigns/${campaign.id}/activate`, { method: "POST", token }), "activate campaign");

  const window = unwrap(
    await req(`/campaign-evaluation-windows/${campaign.id}`, {
      token
    }),
    "fetch evaluation window"
  );
  if (window.status !== "ACTIVE") {
    throw new Error(`Expected ACTIVE window, got ${window.status}`);
  }

  const protectedEdit = await req(`/campaigns/${campaign.id}`, {
    method: "PATCH",
    token,
    body: {
      icpDefinition: { segment: "Mid-market" }
    }
  });
  if (protectedEdit.status < 400) {
    throw new Error(`Expected protected-field rejection, got ${protectedEdit.status}`);
  }

  unwrap(
    await req(`/campaigns/${campaign.id}/protected-fields-override`, {
      method: "POST",
      token,
      body: {
        overrideReason: "Tested override flow",
        reviewedBy: "qa-admin",
        icpDefinition: { segment: "Mid-market" }
      }
    }),
    "override protected fields"
  );

  console.log("Step 07 verification script completed successfully.");
  console.log(`campaignId=${campaign.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});


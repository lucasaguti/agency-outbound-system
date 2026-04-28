import { BadRequestException } from "@nestjs/common";
import {
  CampaignType,
  PlaybookVersionStatus,
  SequencePresetStatus,
  OfferStatus,
  TemplateStatus,
  TemplateType,
  prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";

export type AssemblySource = "AUTO_DEFAULT" | "EXPLICIT_OVERRIDE" | "MIXED";
type ComponentResolutionSource = "AUTO_DEFAULT" | "EXPLICIT_OVERRIDE" | "PERSISTED";

export interface CampaignAssemblyResolverInput {
  campaignType: CampaignType;
  campaignClientId?: string | null;
  context: TenantRequestContext;
  resolvedByPolicyContract: string;
  explicit: {
    clientProfileId?: string;
    playbookVersionId?: string;
    offerProfileId?: string;
    sequencePresetId?: string;
    templateSet?: Record<string, unknown>;
    primaryTemplateIds?: string[];
  };
  current?: {
    clientProfileId?: string;
    playbookVersionId?: string;
    offerProfileId?: string;
    sequencePresetId?: string;
    templateSet?: unknown;
  };
}

export interface CampaignAssemblyResolverOutput {
  clientProfileId: string;
  playbookVersionId: string;
  offerProfileId: string;
  sequencePresetId: string;
  templateSet: Record<string, unknown>;
  assemblyProvenance: {
    assemblySource: AssemblySource;
    resolvedByPolicyContract: string;
    resolvedAt: string;
    defaultAnchorClientId: string | null;
    defaultBusinessNamespace: string | null;
    defaultBusinessNamespaceClientId: string | null;
    components: {
      clientProfileId: { value: string; source: ComponentResolutionSource; defaultSource?: string };
      playbookVersionId: { value: string; source: ComponentResolutionSource; defaultSource?: string };
      offerProfileId: { value: string; source: ComponentResolutionSource; defaultSource?: string };
      sequencePresetId: { value: string; source: ComponentResolutionSource; defaultSource?: string };
      primaryTemplateIds: { value: string[]; source: ComponentResolutionSource; defaultSource?: string };
    };
    resolvedDefaultsSnapshot: {
      clientProfileId: string | null;
      playbookVersionId: string | null;
      offerProfileId: string | null;
      sequencePresetId: string | null;
      primaryTemplateIds: string[];
    };
  };
}

type ResolvedComponent = {
  value: string;
  source: ComponentResolutionSource;
  defaultSource?: string;
};

function isNonEmpty(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? ({ ...value } as Record<string, unknown>)
    : {};
}

function readPrimaryTemplateIds(templateSet: unknown): string[] {
  const payload = asRecord(templateSet);
  if (!payload.primaryTemplateIds || !Array.isArray(payload.primaryTemplateIds)) {
    return [];
  }
  return (payload.primaryTemplateIds as unknown[])
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());
}

function chooseAssemblySource(parts: ResolvedComponent[]): AssemblySource {
  const hasAuto = parts.some((part) => part.source === "AUTO_DEFAULT");
  const hasExplicit = parts.some((part) => part.source === "EXPLICIT_OVERRIDE");
  if (hasAuto && hasExplicit) {
    return "MIXED";
  }
  if (hasAuto) {
    return "AUTO_DEFAULT";
  }
  return "EXPLICIT_OVERRIDE";
}

function resolveAnchorClientId(input: CampaignAssemblyResolverInput): string | null {
  const contextClientId = input.context.scopedClientId ?? input.context.clientId ?? input.context.tenantId;
  if (isNonEmpty(input.campaignClientId)) {
    return input.campaignClientId;
  }
  if (isNonEmpty(contextClientId)) {
    return contextClientId;
  }
  return null;
}

async function resolveBusinessNamespaceClientId(input: CampaignAssemblyResolverInput): Promise<string | null> {
  const preferred = input.context.scopedClientId ?? input.context.clientId;
  if (isNonEmpty(preferred)) {
    return preferred;
  }

  return null;
}

async function resolveDefaultPlaybookVersionId(anchorClientId: string | null): Promise<ResolvedComponent> {
  const anchorClient = await prisma.client.findUnique({
    where: { id: anchorClientId ?? "" },
    select: { id: true, industryPlaybookId: true }
  });

  const fromClientIndustry = anchorClient?.industryPlaybookId
    ? await prisma.playbookVersion.findFirst({
        where: {
          playbookId: anchorClient.industryPlaybookId,
          status: PlaybookVersionStatus.APPROVED
        },
        orderBy: [{ updatedAt: "desc" }],
        select: { id: true }
      })
    : null;

  const fallback =
    fromClientIndustry ??
    (await prisma.playbookVersion.findFirst({
      where: { status: PlaybookVersionStatus.APPROVED },
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true }
    }));

  if (!fallback?.id) {
    throw new BadRequestException("No default APPROVED playbook version available for business campaign assembly");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: fromClientIndustry ? "client_industry_playbook_version" : "global_latest_approved_playbook_version"
  };
}

async function resolveDefaultSequencePresetId(playbookVersionId: string): Promise<ResolvedComponent> {
  const playbookVersion = await prisma.playbookVersion.findUnique({
    where: { id: playbookVersionId },
    select: { id: true, playbookId: true, defaultSequencePresetId: true }
  });

  if (!playbookVersion) {
    throw new BadRequestException("Cannot resolve default sequence preset without valid playbook version");
  }

  if (isNonEmpty(playbookVersion.defaultSequencePresetId)) {
    const seededDefault = await prisma.sequencePreset.findUnique({
      where: { id: playbookVersion.defaultSequencePresetId },
      select: { id: true, status: true }
    });
    if (seededDefault?.status === SequencePresetStatus.APPROVED) {
      return {
        value: seededDefault.id,
        source: "AUTO_DEFAULT",
        defaultSource: "playbook_version.defaultSequencePresetId"
      };
    }
  }

  const fallback = await prisma.sequencePreset.findFirst({
    where: {
      playbookId: playbookVersion.playbookId,
      status: SequencePresetStatus.APPROVED
    },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true }
  });

  if (!fallback?.id) {
    throw new BadRequestException("No APPROVED default sequence preset available for resolved playbook version");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: "playbook_latest_approved_sequence_preset"
  };
}

async function resolveDefaultOfferProfileId(anchorClientId: string): Promise<ResolvedComponent> {
  const approved = await prisma.offerProfile.findFirst({
    where: {
      clientId: anchorClientId,
      status: OfferStatus.APPROVED
    },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true }
  });

  const fallback =
    approved ??
    (await prisma.offerProfile.findFirst({
      where: { clientId: anchorClientId },
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true }
    }));

  if (!fallback?.id) {
    throw new BadRequestException("No default offer profile available for business campaign assembly");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: approved ? "client_latest_approved_offer" : "client_latest_offer"
  };
}

async function resolveDefaultOfferProfileIdForBusinessNamespace(
  namespaceClientId: string | null
): Promise<ResolvedComponent> {
  if (namespaceClientId) {
    return resolveDefaultOfferProfileId(namespaceClientId);
  }

  const approved = await prisma.offerProfile.findFirst({
    where: { status: OfferStatus.APPROVED },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true }
  });

  const fallback =
    approved ??
    (await prisma.offerProfile.findFirst({
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true }
    }));

  if (!fallback?.id) {
    throw new BadRequestException("No default offer profile available for business campaign assembly");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: approved ? "business_namespace_global_latest_approved_offer" : "business_namespace_global_latest_offer"
  };
}

async function resolveDefaultClientProfileId(anchorClientId: string): Promise<ResolvedComponent> {
  const active = await prisma.clientProfile.findFirst({
    where: {
      clientId: anchorClientId,
      activeFlag: true
    },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true }
  });

  const fallback =
    active ??
    (await prisma.clientProfile.findFirst({
      where: { clientId: anchorClientId },
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true }
    }));

  if (!fallback?.id) {
    throw new BadRequestException("No default client profile available for business campaign assembly");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: active ? "client_active_profile" : "client_latest_profile"
  };
}

async function resolveDefaultClientProfileIdForBusinessNamespace(
  namespaceClientId: string | null
): Promise<ResolvedComponent> {
  if (namespaceClientId) {
    return resolveDefaultClientProfileId(namespaceClientId);
  }

  const active = await prisma.clientProfile.findFirst({
    where: { activeFlag: true },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true }
  });

  const fallback =
    active ??
    (await prisma.clientProfile.findFirst({
      orderBy: [{ updatedAt: "desc" }],
      select: { id: true }
    }));

  if (!fallback?.id) {
    throw new BadRequestException("No default client profile available for business campaign assembly");
  }

  return {
    value: fallback.id,
    source: "AUTO_DEFAULT",
    defaultSource: active ? "business_namespace_global_active_profile" : "business_namespace_global_latest_profile"
  };
}

async function resolveDefaultPrimaryTemplateIds(playbookVersionId: string): Promise<{ value: string[]; defaultSource?: string }> {
  const playbookVersion = await prisma.playbookVersion.findUnique({
    where: { id: playbookVersionId },
    select: { id: true, playbookId: true }
  });
  if (!playbookVersion) {
    return { value: [] };
  }

  const approvedTemplates = await prisma.template.findMany({
    where: {
      playbookId: playbookVersion.playbookId,
      status: TemplateStatus.APPROVED
    },
    orderBy: [{ updatedAt: "desc" }],
    select: { id: true, templateType: true }
  });

  const preferredOrder: TemplateType[] = [
    TemplateType.FIRST_TOUCH,
    TemplateType.FOLLOW_UP_1,
    TemplateType.FOLLOW_UP_2,
    TemplateType.FOLLOW_UP_3,
    TemplateType.BREAKUP,
    TemplateType.MANUAL_REPLY_SUGGESTION
  ];

  const picked: string[] = [];
  const byType = new Map(approvedTemplates.map((row) => [row.templateType, row] as const));
  preferredOrder.forEach((type) => {
    const row = byType.get(type);
    if (row) {
      picked.push(row.id);
    }
  });

  return {
    value: picked,
    defaultSource: "playbook_approved_template_bundle"
  };
}

export async function resolveCampaignAssembly(
  input: CampaignAssemblyResolverInput
): Promise<CampaignAssemblyResolverOutput> {
  const resolvedAt = new Date().toISOString();
  const defaultAnchorClientId = resolveAnchorClientId(input);
  const defaultBusinessNamespaceClientId =
    input.campaignType === CampaignType.BUSINESS ? await resolveBusinessNamespaceClientId(input) : null;
  const defaultBusinessNamespace =
    input.campaignType === CampaignType.BUSINESS ? `tenant:${input.context.tenantId}` : null;

  const currentPrimaryTemplateIds = readPrimaryTemplateIds(input.current?.templateSet);
  const explicitPrimaryTemplateIds = Array.isArray(input.explicit.primaryTemplateIds)
    ? input.explicit.primaryTemplateIds.filter((value): value is string => isNonEmpty(value))
    : undefined;

  const explicitClientProfileId = isNonEmpty(input.explicit.clientProfileId) ? input.explicit.clientProfileId : undefined;
  const explicitPlaybookVersionId = isNonEmpty(input.explicit.playbookVersionId) ? input.explicit.playbookVersionId : undefined;
  const explicitOfferProfileId = isNonEmpty(input.explicit.offerProfileId) ? input.explicit.offerProfileId : undefined;
  const explicitSequencePresetId = isNonEmpty(input.explicit.sequencePresetId) ? input.explicit.sequencePresetId : undefined;

  const currentClientProfileId = isNonEmpty(input.current?.clientProfileId) ? input.current?.clientProfileId : undefined;
  const currentPlaybookVersionId = isNonEmpty(input.current?.playbookVersionId) ? input.current?.playbookVersionId : undefined;
  const currentOfferProfileId = isNonEmpty(input.current?.offerProfileId) ? input.current?.offerProfileId : undefined;
  const currentSequencePresetId = isNonEmpty(input.current?.sequencePresetId) ? input.current?.sequencePresetId : undefined;

  let clientProfile: ResolvedComponent | null = null;
  let playbookVersion: ResolvedComponent | null = null;
  let offerProfile: ResolvedComponent | null = null;
  let sequencePreset: ResolvedComponent | null = null;

  if (explicitClientProfileId) {
    clientProfile = { value: explicitClientProfileId, source: "EXPLICIT_OVERRIDE" };
  } else if (currentClientProfileId) {
    clientProfile = { value: currentClientProfileId, source: "PERSISTED" };
  } else if (input.campaignType === CampaignType.BUSINESS) {
    clientProfile = await resolveDefaultClientProfileIdForBusinessNamespace(defaultBusinessNamespaceClientId);
  }

  if (explicitPlaybookVersionId) {
    playbookVersion = { value: explicitPlaybookVersionId, source: "EXPLICIT_OVERRIDE" };
  } else if (currentPlaybookVersionId) {
    playbookVersion = { value: currentPlaybookVersionId, source: "PERSISTED" };
  } else if (input.campaignType === CampaignType.BUSINESS) {
    playbookVersion = await resolveDefaultPlaybookVersionId(defaultBusinessNamespaceClientId);
  }

  if (explicitOfferProfileId) {
    offerProfile = { value: explicitOfferProfileId, source: "EXPLICIT_OVERRIDE" };
  } else if (currentOfferProfileId) {
    offerProfile = { value: currentOfferProfileId, source: "PERSISTED" };
  } else if (input.campaignType === CampaignType.BUSINESS) {
    offerProfile = await resolveDefaultOfferProfileIdForBusinessNamespace(defaultBusinessNamespaceClientId);
  }

  if (explicitSequencePresetId) {
    sequencePreset = { value: explicitSequencePresetId, source: "EXPLICIT_OVERRIDE" };
  } else if (currentSequencePresetId) {
    sequencePreset = { value: currentSequencePresetId, source: "PERSISTED" };
  } else if (input.campaignType === CampaignType.BUSINESS && playbookVersion?.value) {
    sequencePreset = await resolveDefaultSequencePresetId(playbookVersion.value);
  }

  if (input.campaignType === CampaignType.AGENCY) {
    if (!clientProfile?.value || !playbookVersion?.value || !offerProfile?.value || !sequencePreset?.value) {
      throw new BadRequestException("Agency campaign requires explicit assembly dependencies");
    }
  }

  if (!clientProfile?.value || !playbookVersion?.value || !offerProfile?.value || !sequencePreset?.value) {
    throw new BadRequestException("Campaign assembly resolver failed to resolve dependency set");
  }

  let primaryTemplateIds: { value: string[]; source: ComponentResolutionSource; defaultSource?: string };
  if (Array.isArray(explicitPrimaryTemplateIds)) {
    primaryTemplateIds = { value: explicitPrimaryTemplateIds, source: "EXPLICIT_OVERRIDE" };
  } else if (currentPrimaryTemplateIds.length > 0) {
    primaryTemplateIds = { value: currentPrimaryTemplateIds, source: "PERSISTED" };
  } else if (input.campaignType === CampaignType.BUSINESS) {
    const defaults = await resolveDefaultPrimaryTemplateIds(playbookVersion.value);
    primaryTemplateIds = {
      value: defaults.value,
      source: "AUTO_DEFAULT",
      defaultSource: defaults.defaultSource
    };
  } else {
    primaryTemplateIds = { value: [], source: "PERSISTED" };
  }

  const assemblySource = chooseAssemblySource([
    clientProfile as ResolvedComponent,
    playbookVersion as ResolvedComponent,
    offerProfile as ResolvedComponent,
    sequencePreset as ResolvedComponent
  ]);
  const templateSetBase =
    input.explicit.templateSet !== undefined ? asRecord(input.explicit.templateSet) : asRecord(input.current?.templateSet);

  const assemblyProvenance = {
    assemblySource,
    resolvedByPolicyContract: input.resolvedByPolicyContract,
    resolvedAt,
    defaultAnchorClientId,
    defaultBusinessNamespace,
    defaultBusinessNamespaceClientId,
    components: {
      clientProfileId: {
        value: clientProfile.value,
        source: clientProfile.source,
        ...(clientProfile.defaultSource ? { defaultSource: clientProfile.defaultSource } : {})
      },
      playbookVersionId: {
        value: playbookVersion.value,
        source: playbookVersion.source,
        ...(playbookVersion.defaultSource ? { defaultSource: playbookVersion.defaultSource } : {})
      },
      offerProfileId: {
        value: offerProfile.value,
        source: offerProfile.source,
        ...(offerProfile.defaultSource ? { defaultSource: offerProfile.defaultSource } : {})
      },
      sequencePresetId: {
        value: sequencePreset.value,
        source: sequencePreset.source,
        ...(sequencePreset.defaultSource ? { defaultSource: sequencePreset.defaultSource } : {})
      },
      primaryTemplateIds: {
        value: primaryTemplateIds.value,
        source: primaryTemplateIds.source,
        ...(primaryTemplateIds.defaultSource ? { defaultSource: primaryTemplateIds.defaultSource } : {})
      }
    },
    resolvedDefaultsSnapshot: {
      clientProfileId: clientProfile.source === "AUTO_DEFAULT" ? clientProfile.value : null,
      playbookVersionId: playbookVersion.source === "AUTO_DEFAULT" ? playbookVersion.value : null,
      offerProfileId: offerProfile.source === "AUTO_DEFAULT" ? offerProfile.value : null,
      sequencePresetId: sequencePreset.source === "AUTO_DEFAULT" ? sequencePreset.value : null,
      primaryTemplateIds: primaryTemplateIds.source === "AUTO_DEFAULT" ? primaryTemplateIds.value : []
    }
  };

  return {
    clientProfileId: clientProfile.value,
    playbookVersionId: playbookVersion.value,
    offerProfileId: offerProfile.value,
    sequencePresetId: sequencePreset.value,
    templateSet: {
      ...templateSetBase,
      primaryTemplateIds: primaryTemplateIds.value,
      assemblyProvenance
    },
    assemblyProvenance
  };
}


import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import {
  ContactCandidateStatus,
  ContactDiscoveryRunStatus,
  ContactSendableStatus,
  ContactVerificationStatus,
  prisma,
  type Prisma
} from "@repo/db";
import type { TenantRequestContext } from "../../common/types/request-context.type";
import { moduleScope } from "../../common/utils/module-scope.util";
import { DedupeService } from "../dedupe/dedupe.service";
import { EventLedgerService } from "../event-ledger/event-ledger.service";
import { SuppressionsService } from "../suppressions/suppressions.service";
import { MockContactEnrichmentAdapter } from "./adapters/mock-contact-enrichment.adapter";
import { MockEmailVerificationAdapter } from "./adapters/mock-email-verification.adapter";
import { CreateContactDiscoveryRunDto } from "./dto/create-contact-discovery-run.dto";
import { ListContactCandidatesDto } from "./dto/list-contact-candidates.dto";
import { ListContactDiscoveryRunsDto } from "./dto/list-contact-discovery-runs.dto";
import { ReviewContactCandidateDto } from "./dto/review-contact-candidate.dto";
import { ContactAccountLinkagePolicy } from "./policies/contact-account-linkage.policy";
import { ContactReviewThresholdPolicy } from "./policies/contact-review-threshold.policy";
import { ContactSendabilityPolicy } from "./policies/contact-sendability.policy";

@Injectable()
export class ContactDiscoveryService {
  constructor(
    private readonly eventLedgerService: EventLedgerService,
    private readonly dedupeService: DedupeService,
    private readonly suppressionsService: SuppressionsService,
    private readonly linkagePolicy: ContactAccountLinkagePolicy,
    private readonly reviewThresholdPolicy: ContactReviewThresholdPolicy,
    private readonly sendabilityPolicy: ContactSendabilityPolicy,
    private readonly mockContactEnrichmentAdapter: MockContactEnrichmentAdapter,
    private readonly mockEmailVerificationAdapter: MockEmailVerificationAdapter
  ) {}

  async createRun(dto: CreateContactDiscoveryRunDto, context: TenantRequestContext) {
    const campaign = await prisma.campaign.findUnique({ where: { id: dto.campaignId } });
    if (!campaign) {
      throw new NotFoundException("Campaign not found");
    }
    if (campaign.clientId !== dto.clientId) {
      throw new BadRequestException("campaign/client mismatch");
    }

    const client = await prisma.client.findUnique({ where: { id: dto.clientId } });
    if (!client) {
      throw new NotFoundException("Client not found");
    }

    const limitPerAccount = typeof dto.limitPerAccount === "number" ? Math.min(Math.max(dto.limitPerAccount, 1), 10) : 3;
    const minimumAccountLinkConfidence =
      typeof dto.minimumAccountLinkConfidence === "number"
        ? Math.max(0, Math.min(1, dto.minimumAccountLinkConfidence))
        : 0.7;

    const run = await prisma.contactDiscoveryRun.create({
      data: {
        clientId: dto.clientId,
        campaignId: dto.campaignId,
        status: ContactDiscoveryRunStatus.CREATED,
        requestedBy: context.principalId ?? context.operatorUserId ?? "system",
        querySpec: this.toJsonInput({
          accountIds: dto.accountIds ?? [],
          limitPerAccount,
          enrichmentSource: dto.enrichmentSource ?? this.mockContactEnrichmentAdapter.sourceName,
          emailVerificationSource: dto.emailVerificationSource ?? this.mockEmailVerificationAdapter.sourceName,
          minimumAccountLinkConfidence,
          overrides: dto.overrides ?? {}
        }),
        dryRun: dto.dryRun ?? false
      }
    });

    await this.writeRunEvent(run.id, "contact_discovery_run_created", context, {
      clientId: dto.clientId,
      campaignId: dto.campaignId
    });

    await prisma.contactDiscoveryRun.update({
      where: { id: run.id },
      data: {
        status: ContactDiscoveryRunStatus.RUNNING,
        startedAt: new Date()
      }
    });

    await this.writeRunEvent(run.id, "contact_discovery_run_started", context, {
      runId: run.id
    });

    const counters = {
      discovered: 0,
      verified: 0,
      reviewRequired: 0,
      rejected: 0,
      imported: 0,
      duplicate: 0,
      invalid: 0,
      error: 0
    };

    try {
      const accounts = await prisma.account.findMany({
        where: {
          clientId: dto.clientId,
          ...(dto.accountIds?.length ? { id: { in: dto.accountIds } } : {}),
          fitStatus: { not: "EXCLUDED" }
        },
        orderBy: [{ createdAt: "asc" }]
      });

      if (accounts.length === 0) {
        await prisma.contactDiscoveryRun.update({
          where: { id: run.id },
          data: {
            status: ContactDiscoveryRunStatus.COMPLETED,
            completedAt: new Date(),
            countersSummary: this.toJsonInput(counters),
            errorSummary: null
          }
        });

        await this.writeRunEvent(run.id, "contact_discovery_run_completed", context, {
          ...counters,
          info: "no_eligible_accounts"
        });

        return this.getRun(run.id);
      }

      for (const account of accounts) {
        const discovered = await this.mockContactEnrichmentAdapter.discoverContacts({
          clientId: dto.clientId,
          campaignId: dto.campaignId,
          account,
          limitPerAccount
        });

        for (const candidate of discovered.candidates) {
          counters.discovered += 1;
          await this.writeCandidateEvent(run.id, "contact_candidate_discovered", context, {
            accountId: account.id,
            rawSourceId: candidate.rawSourceId,
            email: candidate.email
          });

          const emailVerification = candidate.email
            ? await this.mockEmailVerificationAdapter.verifyEmail({
                email: candidate.email,
                accountDomain: account.websiteOrDomain
              })
            : {
                sourceName: this.mockEmailVerificationAdapter.sourceName,
                status: ContactVerificationStatus.FAIL,
                reason: "missing_email"
              };

          const linkage = this.linkagePolicy.evaluate({
            email: candidate.email,
            accountDomain: account.websiteOrDomain,
            sourceConfidence: candidate.sourceConfidence
          });

          const duplicate = candidate.email
            ? await this.dedupeService.detectContactDuplicate({
                clientId: dto.clientId,
                email: candidate.email
              })
            : null;

          const suppressions = candidate.email
            ? await prisma.suppressionRecord.findMany({
                where: {
                  activeFlag: true,
                  email: candidate.email.trim().toLowerCase(),
                  OR: [
                    { scope: "GLOBAL" },
                    { scope: "CLIENT", clientId: dto.clientId },
                    { scope: "CAMPAIGN", campaignId: dto.campaignId }
                  ]
                }
              })
            : [];

          const reviewThreshold = this.reviewThresholdPolicy.evaluate({
            emailVerificationStatus: emailVerification.status,
            accountLinkConfidence: linkage.confidence,
            sourceConfidence: candidate.sourceConfidence ?? 0.5,
            minimumLinkConfidence: minimumAccountLinkConfidence
          });

          const sendability = this.sendabilityPolicy.evaluate({
            hasCanonicalAccount: Boolean(account.id),
            hasBuyerRole: Boolean(candidate.buyerRoleClassification),
            hasGeography: Boolean(candidate.location),
            hasEmail: Boolean(candidate.email),
            emailVerificationStatus: emailVerification.status,
            accountLinkConfidence: linkage.confidence,
            minimumAccountLinkConfidence,
            hasSourceProvenance: Boolean(candidate.sourcePayload),
            hasSuppressionConflict: suppressions.length > 0,
            duplicateExists: Boolean(duplicate),
            campaignFitAccepted: true,
            reviewThresholdTriggered: reviewThreshold.reviewRequired,
            reviewThresholdReason: reviewThreshold.reason
          });

          let linkedContactId = duplicate?.id;
          let finalStatus: ContactCandidateStatus = sendability.status;

          if (sendability.status === ContactCandidateStatus.VERIFIED) {
            counters.verified += 1;
            await this.writeCandidateEvent(run.id, "contact_candidate_verified", context, {
              email: candidate.email,
              accountId: account.id
            });

            if (!dto.dryRun && candidate.email && candidate.buyerRoleClassification && candidate.location) {
              const canonical = await prisma.contact.upsert({
                where: {
                  clientId_email: {
                    clientId: dto.clientId,
                    email: candidate.email.trim().toLowerCase()
                  }
                },
                update: {
                  accountId: account.id,
                  firstName: candidate.firstName,
                  lastName: candidate.lastName,
                  title: candidate.title,
                  phone: candidate.phone,
                  location: candidate.location,
                  buyerRoleClassification: candidate.buyerRoleClassification,
                  sourceProvenance: this.toJsonInput({
                    sourceName: discovered.sourceName,
                    sourcePayload: candidate.sourcePayload ?? {},
                    runId: run.id,
                    verification: emailVerification
                  }),
                  confidenceScore: candidate.sourceConfidence,
                  sendableStatus: ContactSendableStatus.SENDABLE
                },
                create: {
                  clientId: dto.clientId,
                  accountId: account.id,
                  firstName: candidate.firstName,
                  lastName: candidate.lastName,
                  email: candidate.email.trim().toLowerCase(),
                  buyerRoleClassification: candidate.buyerRoleClassification,
                  location: candidate.location,
                  sourceProvenance: this.toJsonInput({
                    sourceName: discovered.sourceName,
                    sourcePayload: candidate.sourcePayload ?? {},
                    runId: run.id,
                    verification: emailVerification
                  }),
                  confidenceScore: candidate.sourceConfidence,
                  sendableStatus: ContactSendableStatus.SENDABLE,
                  title: candidate.title,
                  phone: candidate.phone,
                  linkedinUrl: candidate.linkedinUrl,
                  timezone: candidate.timezone
                }
              });

              linkedContactId = canonical.id;
              finalStatus = ContactCandidateStatus.IMPORTED;
              counters.imported += 1;
              await this.writeCandidateEvent(run.id, "contact_candidate_imported", context, {
                email: candidate.email,
                linkedContactId: canonical.id
              });
            }
          } else if (sendability.status === ContactCandidateStatus.REVIEW_REQUIRED) {
            counters.reviewRequired += 1;
            await this.writeCandidateEvent(run.id, "contact_candidate_review_required", context, {
              email: candidate.email,
              reason: sendability.reason
            });
          } else if (sendability.status === ContactCandidateStatus.DUPLICATE) {
            counters.duplicate += 1;
            await this.writeCandidateEvent(run.id, "contact_candidate_duplicate", context, {
              email: candidate.email,
              linkedContactId: linkedContactId ?? null
            });
          } else if (sendability.status === ContactCandidateStatus.INVALID) {
            counters.invalid += 1;
            await this.writeCandidateEvent(run.id, "contact_candidate_rejected", context, {
              email: candidate.email,
              reason: sendability.reason,
              kind: "invalid"
            });
          } else {
            counters.rejected += 1;
            await this.writeCandidateEvent(run.id, "contact_candidate_rejected", context, {
              email: candidate.email,
              reason: sendability.reason
            });
          }

          await prisma.contactCandidate.create({
            data: {
              contactDiscoveryRunId: run.id,
              clientId: dto.clientId,
              campaignId: dto.campaignId,
              accountId: account.id,
              rawSourceId: candidate.rawSourceId,
              firstName: candidate.firstName,
              lastName: candidate.lastName,
              title: candidate.title,
              buyerRoleClassification: candidate.buyerRoleClassification,
              email: candidate.email?.trim().toLowerCase(),
              phone: candidate.phone,
              location: candidate.location,
              sourceProvenance: this.toJsonInput({
                sourceName: discovered.sourceName,
                sourcePayload: candidate.sourcePayload ?? {},
                verification: emailVerification,
                suppressions: suppressions.map((item) => ({
                  id: item.id,
                  scope: item.scope,
                  reason: item.reason
                }))
              }),
              sourceConfidence: candidate.sourceConfidence,
              accountLinkConfidence: linkage.confidence,
              emailVerificationStatus: emailVerification.status,
              roleFitSummary: this.toJsonInput({
                hasBuyerRole: Boolean(candidate.buyerRoleClassification)
              }),
              sendabilityRecommendation: this.toJsonInput({
                status: sendability.status,
                reason: sendability.reason,
                canImport: sendability.canImport
              }),
              status: finalStatus,
              linkedContactId,
              rejectionReason:
                finalStatus === ContactCandidateStatus.REJECTED || finalStatus === ContactCandidateStatus.INVALID
                  ? sendability.reason
                  : undefined,
              reviewReason: finalStatus === ContactCandidateStatus.REVIEW_REQUIRED ? sendability.reason : undefined
            }
          });
        }
      }

      const hasErrors = counters.error > 0;
      const status = hasErrors
        ? counters.discovered > counters.error
          ? ContactDiscoveryRunStatus.PARTIALLY_COMPLETED
          : ContactDiscoveryRunStatus.FAILED
        : ContactDiscoveryRunStatus.COMPLETED;

      await prisma.contactDiscoveryRun.update({
        where: { id: run.id },
        data: {
          status,
          completedAt: new Date(),
          countersSummary: this.toJsonInput(counters),
          errorSummary: hasErrors ? "One or more candidates failed during discovery" : null
        }
      });

      await this.writeRunEvent(
        run.id,
        status === ContactDiscoveryRunStatus.FAILED ? "contact_discovery_run_failed" : "contact_discovery_run_completed",
        context,
        counters
      );
    } catch (error) {
      await prisma.contactDiscoveryRun.update({
        where: { id: run.id },
        data: {
          status: ContactDiscoveryRunStatus.FAILED,
          completedAt: new Date(),
          countersSummary: this.toJsonInput(counters),
          errorSummary: error instanceof Error ? error.message : "contact discovery run failed"
        }
      });
      await this.writeRunEvent(run.id, "contact_discovery_run_failed", context, {
        counters,
        error: error instanceof Error ? error.message : "unknown"
      });
      throw error;
    }

    return this.getRun(run.id);
  }

  async listRuns(input: ListContactDiscoveryRunsDto) {
    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 200) : 100;
    return prisma.contactDiscoveryRun.findMany({
      where: {
        ...(input.clientId ? { clientId: input.clientId } : {}),
        ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        ...(input.status ? { status: input.status } : {}),
        ...(input.startedAfter || input.startedBefore
          ? {
              createdAt: {
                ...(input.startedAfter ? { gte: new Date(input.startedAfter) } : {}),
                ...(input.startedBefore ? { lte: new Date(input.startedBefore) } : {})
              }
            }
          : {})
      },
      include: {
        _count: {
          select: {
            candidates: true
          }
        }
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getRun(runId: string) {
    const run = await prisma.contactDiscoveryRun.findUnique({
      where: { id: runId },
      include: {
        _count: {
          select: {
            candidates: true
          }
        }
      }
    });
    if (!run) {
      throw new NotFoundException("Contact discovery run not found");
    }
    return run;
  }

  async listCandidates(runId: string, input: ListContactCandidatesDto) {
    const run = await prisma.contactDiscoveryRun.findUnique({ where: { id: runId } });
    if (!run) {
      throw new NotFoundException("Contact discovery run not found");
    }

    const limit = typeof input.limit === "number" ? Math.min(Math.max(input.limit, 1), 500) : 200;
    return prisma.contactCandidate.findMany({
      where: {
        contactDiscoveryRunId: runId,
        ...(input.status ? { status: input.status } : {}),
        ...(input.emailVerificationStatus ? { emailVerificationStatus: input.emailVerificationStatus } : {})
      },
      include: {
        linkedContact: true,
        account: true
      },
      orderBy: [{ createdAt: "desc" }],
      take: limit
    });
  }

  async getCandidate(candidateId: string) {
    const candidate = await prisma.contactCandidate.findUnique({
      where: { id: candidateId },
      include: {
        contactDiscoveryRun: true,
        account: true,
        campaign: true,
        linkedContact: true
      }
    });
    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }
    return candidate;
  }

  async reviewCandidate(candidateId: string, dto: ReviewContactCandidateDto, context: TenantRequestContext) {
    const candidate = await prisma.contactCandidate.findUnique({
      where: { id: candidateId },
      include: {
        contactDiscoveryRun: true,
        account: true
      }
    });

    if (!candidate) {
      throw new NotFoundException("Contact candidate not found");
    }

    if (candidate.status !== ContactCandidateStatus.REVIEW_REQUIRED) {
      throw new BadRequestException("Only review-required candidates can be reviewed");
    }

    if (dto.action === "approve") {
      const hasRequiredFields = Boolean(candidate.email && candidate.buyerRoleClassification && candidate.location && candidate.accountId);
      if (!hasRequiredFields) {
        const updated = await prisma.contactCandidate.update({
          where: { id: candidate.id },
          data: {
            status: ContactCandidateStatus.REVIEW_REQUIRED,
            reviewReason: dto.reason ?? "approve_failed_missing_required_facts"
          }
        });
        await this.writeCandidateEvent(candidate.contactDiscoveryRunId, "contact_candidate_review_required", context, {
          candidateId: candidate.id,
          reason: updated.reviewReason
        });
        return updated;
      }

      const duplicate = await this.dedupeService.detectContactDuplicate({
        clientId: candidate.clientId,
        email: candidate.email!,
        excludeContactId: candidate.linkedContactId ?? undefined
      });
      if (duplicate) {
        const updated = await prisma.contactCandidate.update({
          where: { id: candidate.id },
          data: {
            status: ContactCandidateStatus.DUPLICATE,
            linkedContactId: duplicate.id,
            reviewReason: dto.reason ?? "review_marked_duplicate"
          }
        });
        await this.writeCandidateEvent(candidate.contactDiscoveryRunId, "contact_candidate_duplicate", context, {
          candidateId: candidate.id,
          linkedContactId: duplicate.id
        });
        return updated;
      }

      const suppressions = await this.suppressionsService.findApplicableSuppressions({
        contactId: candidate.linkedContactId ?? candidate.id,
        campaignId: candidate.campaignId ?? candidate.contactDiscoveryRun.campaignId ?? "",
        clientId: candidate.clientId,
        email: candidate.email ?? undefined
      });

      if (suppressions.length > 0) {
        const updated = await prisma.contactCandidate.update({
          where: { id: candidate.id },
          data: {
            status: ContactCandidateStatus.REVIEW_REQUIRED,
            reviewReason: dto.reason ?? "approve_failed_suppression_conflict"
          }
        });
        await this.writeCandidateEvent(candidate.contactDiscoveryRunId, "contact_candidate_review_required", context, {
          candidateId: candidate.id,
          reason: updated.reviewReason
        });
        return updated;
      }

      if (candidate.contactDiscoveryRun.dryRun) {
        const updated = await prisma.contactCandidate.update({
          where: { id: candidate.id },
          data: {
            status: ContactCandidateStatus.VERIFIED,
            reviewReason: dto.reason ?? "approved_in_dry_run"
          }
        });
        await this.writeCandidateEvent(candidate.contactDiscoveryRunId, "contact_candidate_verified", context, {
          candidateId: candidate.id,
          dryRun: true
        });
        return updated;
      }

      const upserted = await prisma.contact.upsert({
        where: {
          clientId_email: {
            clientId: candidate.clientId,
            email: candidate.email!
          }
        },
        update: {
          accountId: candidate.accountId!,
          firstName: candidate.firstName,
          lastName: candidate.lastName,
          buyerRoleClassification: candidate.buyerRoleClassification!,
          location: candidate.location!,
          title: candidate.title,
          phone: candidate.phone,
          sendableStatus: ContactSendableStatus.SENDABLE
        },
        create: {
          clientId: candidate.clientId,
          accountId: candidate.accountId!,
          firstName: candidate.firstName,
          lastName: candidate.lastName,
          email: candidate.email!,
          buyerRoleClassification: candidate.buyerRoleClassification!,
          location: candidate.location!,
          title: candidate.title,
          phone: candidate.phone,
          sendableStatus: ContactSendableStatus.SENDABLE
        }
      });

      const updated = await prisma.contactCandidate.update({
        where: { id: candidate.id },
        data: {
          status: ContactCandidateStatus.IMPORTED,
          linkedContactId: upserted.id,
          reviewReason: dto.reason
        }
      });
      await this.writeCandidateEvent(candidate.contactDiscoveryRunId, "contact_candidate_imported", context, {
        candidateId: candidate.id,
        linkedContactId: upserted.id
      });
      return updated;
    }

    const nextStatus =
      dto.action === "reject"
        ? ContactCandidateStatus.REJECTED
        : dto.action === "mark_invalid"
          ? ContactCandidateStatus.INVALID
          : ContactCandidateStatus.DUPLICATE;

    const updated = await prisma.contactCandidate.update({
      where: { id: candidate.id },
      data: {
        status: nextStatus,
        linkedContactId: dto.action === "mark_duplicate" ? dto.linkedContactId ?? candidate.linkedContactId : candidate.linkedContactId,
        rejectionReason:
          nextStatus === ContactCandidateStatus.REJECTED || nextStatus === ContactCandidateStatus.INVALID
            ? dto.reason ?? `manual_${dto.action}`
            : candidate.rejectionReason,
        reviewReason: dto.reason
      }
    });

    await this.writeCandidateEvent(
      candidate.contactDiscoveryRunId,
      nextStatus === ContactCandidateStatus.DUPLICATE ? "contact_candidate_duplicate" : "contact_candidate_rejected",
      context,
      {
        candidateId: candidate.id,
        action: dto.action,
        status: nextStatus,
        reason: dto.reason
      }
    );

    return updated;
  }

  private async writeRunEvent(
    runId: string,
    eventName: "contact_discovery_run_created" | "contact_discovery_run_started" | "contact_discovery_run_completed" | "contact_discovery_run_failed",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "contact_discovery_run",
      entityId: runId,
      eventType: moduleScope("contact_discovery", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private async writeCandidateEvent(
    runId: string,
    eventName:
      | "contact_candidate_discovered"
      | "contact_candidate_verified"
      | "contact_candidate_review_required"
      | "contact_candidate_rejected"
      | "contact_candidate_imported"
      | "contact_candidate_duplicate",
    context: TenantRequestContext,
    payload: Record<string, unknown>
  ) {
    await this.eventLedgerService.writeNormalizedEvent({
      entityType: "contact_discovery_run",
      entityId: runId,
      eventType: moduleScope("contact_discovery", eventName),
      eventSource: "SYSTEM_RULE",
      normalizedPayload: {
        context,
        payload
      }
    });
  }

  private toJsonInput(value: Record<string, unknown> | undefined): Prisma.InputJsonValue | undefined {
    if (!value) {
      return undefined;
    }
    return value as Prisma.InputJsonValue;
  }
}


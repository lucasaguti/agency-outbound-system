import { Injectable } from "@nestjs/common";
import { prisma } from "@repo/db";

export type ContactIdentityResolution = {
  canonicalContactId?: string;
  canonicalMatchCandidateId?: string;
  contactMergeStatus: "NOT_EVALUATED" | "MATCHED" | "AMBIGUOUS" | "CONFLICT" | "MANUAL_REVIEW_REQUIRED";
  contactConflictFlags: string[];
  matchConfidence?: number;
};

@Injectable()
export class CanonicalContactIdentityService {
  async resolve(input: {
    clientId: string;
    canonicalAccountId?: string;
    email?: string;
    profileUrl?: string;
    firstName: string;
    lastName?: string;
    title?: string;
  }): Promise<ContactIdentityResolution> {
    const scopedWhere = {
      clientId: input.clientId,
      ...(input.canonicalAccountId ? { accountId: input.canonicalAccountId } : {})
    };

    const normalizedEmail = this.normalizeEmail(input.email);
    if (normalizedEmail) {
      const byEmail = await prisma.contact.findMany({
        where: {
          ...scopedWhere,
          email: normalizedEmail
        },
        select: { id: true }
      });
      if (byEmail.length === 1) {
        return {
          canonicalContactId: byEmail[0]!.id,
          canonicalMatchCandidateId: byEmail[0]!.id,
          contactMergeStatus: "MATCHED",
          contactConflictFlags: [],
          matchConfidence: 1
        };
      }
      if (byEmail.length > 1) {
        return {
          contactMergeStatus: "AMBIGUOUS",
          contactConflictFlags: ["ambiguous_contact_email_match"],
          matchConfidence: 0.6
        };
      }
    }

    const normalizedName = `${this.normalizeText(input.firstName)} ${this.normalizeText(input.lastName)}`.trim();
    const normalizedRole = this.normalizeText(input.title);
    const candidates = await prisma.contact.findMany({
      where: scopedWhere,
      select: {
        id: true,
        firstName: true,
        lastName: true,
        title: true
      }
    });

    const nameRoleMatches = candidates.filter((row) => {
      const rowName = `${this.normalizeText(row.firstName)} ${this.normalizeText(row.lastName)}`.trim();
      const rowRole = this.normalizeText(row.title);
      return rowName.length > 0 && rowName === normalizedName && rowRole === normalizedRole;
    });

    if (nameRoleMatches.length === 1) {
      return {
        canonicalContactId: nameRoleMatches[0]!.id,
        canonicalMatchCandidateId: nameRoleMatches[0]!.id,
        contactMergeStatus: "MATCHED",
        contactConflictFlags: [],
        matchConfidence: 0.8
      };
    }

    if (nameRoleMatches.length > 1) {
      return {
        contactMergeStatus: "AMBIGUOUS",
        contactConflictFlags: ["ambiguous_contact_name_role_match"],
        matchConfidence: 0.5
      };
    }

    return {
      contactMergeStatus: "NOT_EVALUATED",
      contactConflictFlags: []
    };
  }

  private normalizeEmail(value: string | null | undefined): string {
    if (!value) {
      return "";
    }
    return value.trim().toLowerCase();
  }

  private normalizeText(value: string | null | undefined): string {
    if (!value) {
      return "";
    }
    return value.trim().toLowerCase().replace(/\s+/g, " ");
  }
}


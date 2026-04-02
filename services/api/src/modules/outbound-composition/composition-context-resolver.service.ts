import { Injectable, NotFoundException } from "@nestjs/common";
import { prisma } from "@repo/db";

@Injectable()
export class CompositionContextResolverService {
  async resolveEnrollmentStepContext(enrollmentId: string, stepNumber: number) {
    const enrollment = await prisma.sequenceEnrollment.findUnique({
      where: { id: enrollmentId },
      include: {
        campaign: {
          include: {
            sequencePreset: true
          }
        },
        contact: true
      }
    });

    if (!enrollment) {
      throw new NotFoundException("Sequence enrollment not found");
    }

    return {
      enrollment,
      campaign: enrollment.campaign,
      contact: enrollment.contact,
      stepNumber
    };
  }
}


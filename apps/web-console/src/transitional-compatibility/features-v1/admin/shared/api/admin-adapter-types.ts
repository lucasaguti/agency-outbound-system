export type AdminAdapterRecord = Record<string, unknown>;

export type SequencePresetAdapter = AdminAdapterRecord & {
  id?: string;
  playbookId?: string;
  status?: string;
  name: string;
  stepDefinitions?: unknown[];
};

export type ClientProfileAdapter = AdminAdapterRecord & {
  id?: string;
  displayLabel: string;
  displayName?: string;
  offerSummary?: string;
  industryFocus?: string;
  timezone?: string;
  readiness?: string;
};

export type ClientOnboardingAdapter = AdminAdapterRecord & {
  activeProfile?: ClientProfileAdapter | null;
  dependencySummaries?:
    | (AdminAdapterRecord & {
        profile?:
          | (AdminAdapterRecord & {
              activeProfile?: ClientProfileAdapter | null;
            })
          | null;
      })
    | null;
};

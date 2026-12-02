import type { Locale } from "../i18n/types";

type PublicDeveloperInformation = Readonly<{
  name?: string;
  role?: Partial<Record<Locale, string>>;
  introduction?: Partial<Record<Locale, string>>;
  githubUrl?: string;
}>;

export type StudioInformation = Readonly<{
  studioName: string;
  legalBusinessName?: string;
  representative?: string;
  representativeRomanization?: string;
  registrationNumber?: string;
  businessType?: string;
  establishedDate?: string;
  businessAddress?: string;
  mailOrderRegistrationNumber?: string;
  email: string;
  website: string;
  githubUrl: string;
  logoPath: string;
  copyrightYear: number;
  developer?: PublicDeveloperInformation;
}>;

// This module is bundled into the public site. Add only information approved
// for publication. These business values are already published on samestudio.kr.
export const STUDIO_INFORMATION: StudioInformation = {
  studioName: "SAME STUDIO",
  legalBusinessName: "세임스튜디오 (SAME STUDIO)",
  representative: "김동찬",
  representativeRomanization: "KIM DONGCHAN",
  registrationNumber: "272-08-03608",
  email: "contact@samestudio.kr",
  website: "https://samestudio.kr/",
  githubUrl: "https://github.com/StuidoSame",
  logoPath: "/assets/favicon/orbit-v1/favicon-512x512.png",
  copyrightYear: 2026,
};

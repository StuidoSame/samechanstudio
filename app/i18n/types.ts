export const SUPPORTED_LOCALES = ["ko", "en", "ja", "zh-CN", "zh-TW"] as const;

export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const LOCALE_STORAGE_KEY = "same-studio-locale-v1";

export type SupportFaqItem = {
  question: string;
  answer: TranslationLines;
};

export type TranslationLines = readonly [string, ...string[]];

export type TranslationMessages = {
  navigation: {
    skipIntroduction: string;
    introduction: string;
    home: string;
  };
  header: {
    controlsLabel: string;
    languageButtonLabel: string;
    languageOptionsLabel: string;
    languageNames: Record<Locale, string>;
    controlsButtonLabel: string;
    switchToDarkMode: string;
    switchToLightMode: string;
    textSizeLabel: string;
    textSizeSmall: string;
    textSizeDefault: string;
    textSizeLarge: string;
    openTextSizeMenu: string;
    closeTextSizeMenu: string;
  };
  drum: {
    kickLabel: string;
    snareLabel: string;
    hiHatLabel: string;
    padShortcutLabel: string;
  };
  support: {
    etc: {
      inquiryType: string;
      description: string;
      other: string;
    };
    hero: {
      label: string;
      title: string;
      description: string;
    };
    sections: {
      contact: string;
      details: string;
      responseTime: string;
      faq: string;
    };
    fields: {
      appName: string;
      device: string;
      osVersion: string;
      message: string;
    };
    examples: {
      appName: string;
      device: string;
      osVersion: string;
      message: string;
    };
    actions: {
      emailSupport: string;
    };
    responseLines: readonly [string, string];
    email: {
      subject: string;
      body: string;
    };
    accessibility: {
      previousApps: string;
      nextApps: string;
      appGallery: string;
      selectApp: string;
      appIconAlt: string;
      form: string;
      emailSupport: string;
      emailAddress: string;
    };
    faq: readonly SupportFaqItem[];
  };
  footer: {
    businessNameLabel: string;
    businessRegistrationLabel: string;
    representativeLabel: string;
    emailLabel: string;
  };
};

export type DeepPartial<T> = T extends readonly (infer Item)[]
  ? readonly DeepPartial<Item>[]
  : T extends object
    ? { [Key in keyof T]?: DeepPartial<T[Key]> }
    : T;

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && SUPPORTED_LOCALES.includes(value as Locale);
}

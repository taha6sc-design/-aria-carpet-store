export type Locale = 'fa' | 'en' | 'ar';
export type Direction = 'rtl' | 'ltr';

export type CollectionFilterKey = 'all' | 'classical' | 'contemporary' | 'silk';

export type ArchMotifVariant =
  | 'vault'
  | 'medallion'
  | 'grid'
  | 'horizon'
  | 'border'
  | 'lattice';

export interface CollectionBlueprint {
  id: string;
  category: Exclude<CollectionFilterKey, 'all'>;
  motif: ArchMotifVariant;
  title: string;
  subtitle: string;
  phaseNote: string;
  plannedFields: string[];
  description: string;
}

export interface CraftsmanshipChapter {
  index: string;
  id: string;
  motif: ArchMotifVariant;
  title: string;
  summary: string;
  details: string[];
}

export interface TranslationDictionary {
  meta: {
    title: string;
    description: string;
    logoAlt: string;
  };
  nav: {
    collections: string;
    craftsmanship: string;
    designSystem: string;
    architecture: string;
    contact: string;
    quote: string;
    admin: string;
    primaryNavLabel: string;
    menuOpenLabel: string;
    menuCloseLabel: string;
    languageLabel: string;
  };
  hero: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    monogramCaption: string;
    standards: {
      title: string;
      description: string;
    }[];
  };
  collections: {
    kicker: string;
    title: string;
    description: string;
    filters: {
      key: CollectionFilterKey;
      label: string;
    }[];
    slotActionLabel: string;
    emptyState: string;
    drawer: {
      closeLabel: string;
      statusLabel: string;
      schemaHeading: string;
      schemaNote: string;
    };
    items: CollectionBlueprint[];
  };
  craftsmanship: {
    kicker: string;
    title: string;
    description: string;
    chapters: CraftsmanshipChapter[];
  };
  designSystem: {
    kicker: string;
    title: string;
    description: string;
    paletteHeading: string;
    copyHint: string;
    copiedLabel: string;
    typographyHeading: string;
    displaySampleLabel: string;
    displaySampleText: string;
    bodySampleLabel: string;
    bodySampleText: string;
    numeralsSampleLabel: string;
    motifsHeading: string;
    motifsDescription: string;
    directionLabel: string;
    layoutPrinciples: {
      title: string;
      detail: string;
    }[];
  };
  contact: {
    kicker: string;
    title: string;
    description: string;
    phoneLabel: string;
    phoneActionLabel: string;
    telegramIdLabel: string;
    telegramIdActionLabel: string;
    channelLabel: string;
    channelDescription: string;
    channelActionLabel: string;
    addressLabel: string;
    addressValue: string;
  };
  quote: {
    kicker: string;
    title: string;
    description: string;
    customerHeading: string;
    carpetHeading: string;
    requiredHint: string;
    optionalLabel: string;
    fields: {
      firstName: string;
      firstNamePlaceholder: string;
      lastName: string;
      lastNamePlaceholder: string;
      phoneNumber: string;
      phoneNumberPlaceholder: string;
      country: string;
      countryPlaceholder: string;
      preferredContactMethod: string;
      preferredContactPlaceholder: string;
      contactMethods: {
        phone: string;
        telegram: string;
        whatsapp: string;
        email: string;
      };
      images: string;
      imagesHint: string;
      imagesDropLabel: string;
      imagesBrowseLabel: string;
      imagesCountLabel: string;
      removeImageLabel: string;
      carpetNameOrDesign: string;
      carpetNameOrDesignPlaceholder: string;
      carpetType: string;
      carpetTypePlaceholder: string;
      dimensions: string;
      dimensionsPlaceholder: string;
      material: string;
      materialPlaceholder: string;
      preferredQuantity: string;
      preferredQuantityPlaceholder: string;
      additionalDetails: string;
      additionalDetailsPlaceholder: string;
    };
    submitLabel: string;
    uploadingLabel: string;
    submittingLabel: string;
    resetLabel: string;
    successTitle: string;
    successMessage: string;
    referenceCodeLabel: string;
    errors: {
      firstNameRequired: string;
      lastNameRequired: string;
      phoneRequired: string;
      phoneInvalid: string;
      imageRequired: string;
      imageTypeInvalid: string;
      imageTooLarge: string;
      maxImagesExceeded: string;
      uploadFailed: string;
      submitFailed: string;
    };
  };
  admin: {
    kicker: string;
    title: string;
    description: string;
    backToStoreLabel: string;
    signInHeading: string;
    signInDescription: string;
    signInButtonLabel: string;
    signOutLabel: string;
    signedInAsLabel: string;
    verifyingAccessLabel: string;
    accessDeniedTitle: string;
    accessDeniedDescription: string;
    searchPlaceholder: string;
    statusFilterLabel: string;
    allStatusesLabel: string;
    refreshLabel: string;
    loadingLabel: string;
    emptyStateTitle: string;
    emptyStateDescription: string;
    noMatchesLabel: string;
    totalCountLabel: string;
    viewDetailsLabel: string;
    closeDetailsLabel: string;
    statuses: {
      new: string;
      under_review: string;
      quoted: string;
      completed: string;
      rejected: string;
    };
    table: {
      reference: string;
      customer: string;
      phone: string;
      carpet: string;
      images: string;
      submitted: string;
      status: string;
      actions: string;
    };
    detail: {
      customerSection: string;
      carpetSection: string;
      imagesSection: string;
      adminSection: string;
      statusLabel: string;
      notesLabel: string;
      notesPlaceholder: string;
      saveLabel: string;
      savingLabel: string;
      savedMessage: string;
      saveError: string;
      deleteLabel: string;
      deleteConfirmPrompt: string;
      deleteConfirmYes: string;
      deleteConfirmNo: string;
      imageLoadError: string;
      imageLoadingLabel: string;
      openFullImageLabel: string;
      notProvidedLabel: string;
    };
    loadError: string;
  };
  footer: {
    tagline: string;
    navigationHeading: string;
    languagesHeading: string;
    governanceHeading: string;
    governanceNote: string;
    copyright: string;
    scrollTopLabel: string;
  };
}

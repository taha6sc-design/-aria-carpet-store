import type { Locale } from './types';
import type { AvailabilityStatus, OrderStatus } from '../types/commerce';

export interface ShopTranslation {
  nav: {
    shop: string;
    about: string;
    trackOrder: string;
    cartLabel: string;
    wishlistLabel: string;
    accountLabel: string;
    ordersLabel: string;
    adminLabel: string;
    quoteLabel: string;
  };
  demoBanner: {
    title: string;
    note: string;
  };
  homeFeatured: {
    kicker: string;
    title: string;
    description: string;
    viewAllLabel: string;
  };
  shop: {
    kicker: string;
    title: string;
    description: string;
    searchPlaceholder: string;
    filtersHeading: string;
    clearFiltersLabel: string;
    allCategories: string;
    dimensionsLabel: string;
    materialLabel: string;
    priceRangeLabel: string;
    sortLabel: string;
    featuredOnlyLabel: string;
    resultsCountLabel: string;
    noResultsTitle: string;
    noResultsDescription: string;
    dimensionsOptions: {
      all: string;
      small: string;
      medium: string;
      large: string;
      oversize: string;
    };
    materialOptions: {
      all: string;
      wool: string;
      silk: string;
      wool_silk: string;
    };
    priceOptions: {
      all: string;
      under_3000: string;
      '3000_7000': string;
      over_7000: string;
    };
    sortOptions: {
      featured: string;
      newest: string;
      price_asc: string;
      price_desc: string;
      name_asc: string;
    };
    demoPriceLabel: string;
    addToCartLabel: string;
    addedLabel: string;
    viewProductLabel: string;
    availability: Record<AvailabilityStatus, string>;
  };
  product: {
    backToShopLabel: string;
    zoomHint: string;
    closeZoomLabel: string;
    skuLabel: string;
    originLabel: string;
    dimensionsLabel: string;
    materialLabel: string;
    colorLabel: string;
    weavingLabel: string;
    availabilityLabel: string;
    stockCountLabel: string;
    quantityLabel: string;
    addToCartLabel: string;
    addedToCartMessage: string;
    maxStockMessage: string;
    outOfStockLabel: string;
    requestQuoteLabel: string;
    addToWishlistLabel: string;
    inWishlistLabel: string;
    demoNotice: string;
    specsHeading: string;
    relatedHeading: string;
    notFoundTitle: string;
    notFoundDescription: string;
  };
  cart: {
    kicker: string;
    title: string;
    emptyTitle: string;
    emptyDescription: string;
    continueShoppingLabel: string;
    viewCartPageLabel: string;
    proceedToCheckoutLabel: string;
    removeLabel: string;
    unitPriceLabel: string;
    subtotalLabel: string;
    totalQuantityLabel: string;
    shippingNoteLabel: string;
    shippingValue: string;
    finalTotalLabel: string;
    stockWarning: string;
    closeCartLabel: string;
    demoPriceNote: string;
  };
  checkout: {
    kicker: string;
    title: string;
    description: string;
    noPaymentNoticeTitle: string;
    noPaymentNoticeBody: string;
    submitError: string;
    customerHeading: string;
    summaryHeading: string;
    fields: {
      firstName: string;
      lastName: string;
      phoneNumber: string;
      email: string;
      country: string;
      city: string;
      deliveryAddress: string;
      additionalNotes: string;
      optional: string;
    };
    submitOrderLabel: string;
    submittingLabel: string;
    validationRequired: string;
    validationPhone: string;
    validationEmail: string;
    stockError: string;
    emptyCartNote: string;
    confirmedTitle: string;
    confirmedDescription: string;
    referenceLabel: string;
    statusLabel: string;
    viewOrdersLabel: string;
    trackOrderLabel: string;
    demoModeNote: string;
  };
  orders: {
    kicker: string;
    title: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
    referenceLabel: string;
    dateLabel: string;
    totalLabel: string;
    statusLabel: string;
    itemsLabel: string;
    trackActionLabel: string;
    demoBadge: string;
    statuses: Record<OrderStatus, string>;
  };
  track: {
    kicker: string;
    title: string;
    description: string;
    inputPlaceholder: string;
    searchButtonLabel: string;
    notFoundMessage: string;
    timelineHeading: string;
    orderDetailsHeading: string;
    demoStorageNote: string;
  };
  wishlist: {
    kicker: string;
    title: string;
    description: string;
    emptyTitle: string;
    emptyDescription: string;
    moveToCartLabel: string;
    removeLabel: string;
    guestSyncNote: string;
  };
  account: {
    kicker: string;
    title: string;
    description: string;
    authSectionTitle: string;
    signedOutNote: string;
    signInWithGoogleLabel: string;
    signOutLabel: string;
    signedInLabel: string;
    profileHeading: string;
    saveProfileLabel: string;
    profileSavedLabel: string;
    profileNote: string;
    profileSignInRequired: string;
    profileSaveError: string;
    quickLinksHeading: string;
    recentOrdersHeading: string;
  };
  about: {
    kicker: string;
    title: string;
    lead: string;
    paragraphs: string[];
    pillars: {
      title: string;
      detail: string;
    }[];
    ctaShop: string;
    ctaQuote: string;
  };
  adminTabs: {
    quotes: string;
    products: string;
    categories: string;
    orders: string;
    customers: string;
    content: string;
    demoOnlyBadge: string;
    liveDbBadge: string;
    demoNoticeProducts: string;
    demoNoticeOrders: string;
    demoNoticeCustomers: string;
    demoNoticeContent: string;
    skuLabel: string;
    priceLabel: string;
    stockLabel: string;
    updateStatusLabel: string;
  };
}

export const SHOP_TRANSLATIONS: Record<Locale, ShopTranslation> = {
  fa: {
    nav: {
      shop: 'فروشگاه',
      about: 'درباره ما',
      trackOrder: 'پیگیری سفارش',
      cartLabel: 'سبد خرید',
      wishlistLabel: 'علاقه‌مندی‌ها',
      accountLabel: 'حساب کاربری',
      ordersLabel: 'سفارش‌های من',
      adminLabel: 'پنل مدیریت',
      quoteLabel: 'استعلام قیمت فرش',
    },
    demoBanner: {
      title: 'کاتالوگ نمایشی',
      note: 'محصولات، موجودی و قیمت‌های نمایش‌داده‌شده در فروشگاه صرفاً نمونه‌های آزمایشی برای بررسی تجربه خرید هستند.',
    },
    homeFeatured: {
      kicker: 'منتخب فروشگاه',
      title: 'آثار برگزیده (نمونه نمایشی)',
      description:
        'گزیده‌ای از ۱۲ فرش نمایشی در سبک‌های تبریز، کاشان، اصفهان، نائین، قم، مشهد، کرمان، قشقایی و معاصر.',
      viewAllLabel: 'مشاهده همه محصولات',
    },
    shop: {
      kicker: 'کاتالوگ آریا کارپت',
      title: 'فروشگاه فرش اصیل ایرانی',
      description:
        'در میان ۱۲ فرش نمونه نمایشی جستجو کنید، بر اساس سبک، ابعاد، جنس و محدوده قیمت فیلتر نمایید و تجربه کامل خرید را بررسی کنید.',
      searchPlaceholder: 'جستجو بر اساس نام، سبک (مثلاً تبریز یا قم)، کد محصول...',
      filtersHeading: 'فیلترها',
      clearFiltersLabel: 'پاک کردن فیلترها',
      allCategories: 'همه دسته‌ها',
      dimensionsLabel: 'ابعاد',
      materialLabel: 'جنس الیاف',
      priceRangeLabel: 'محدوده قیمت (نمایشی)',
      sortLabel: 'مرتب‌سازی',
      featuredOnlyLabel: 'فقط محصولات منتخب',
      resultsCountLabel: 'اثر یافت شد',
      noResultsTitle: 'محصولی با این مشخصات یافت نشد',
      noResultsDescription: 'عبارت جستجو یا فیلترهای انتخابی را تغییر دهید.',
      dimensionsOptions: {
        all: 'همه ابعاد',
        small: 'کوچک (تا ۲۲۰ سانتی‌متر)',
        medium: 'متوسط (مثلاً ۲۰۰×۳۰۰)',
        large: 'بزرگ (مثلاً ۲۵۰×۳۵۰)',
        oversize: 'بزرگ‌سالنی (۳۰۰×۴۰۰+)',
      },
      materialOptions: {
        all: 'همه جنس‌ها',
        wool: 'پشم طبیعی',
        silk: 'تمام ابریشم',
        wool_silk: 'پشم و ابریشم',
      },
      priceOptions: {
        all: 'همه قیمت‌ها',
        under_3000: 'زیر ۳,۰۰۰ دلار',
        '3000_7000': '۳,۰۰۰ تا ۷,۰۰۰ دلار',
        over_7000: 'بالای ۷,۰۰۰ دلار',
      },
      sortOptions: {
        featured: 'منتخب',
        newest: 'جدیدترین',
        price_asc: 'قیمت: کم به زیاد',
        price_desc: 'قیمت: زیاد به کم',
        name_asc: 'نام (الفبایی)',
      },
      demoPriceLabel: 'قیمت نمایشی',
      addToCartLabel: 'افزودن به سبد خرید',
      addedLabel: 'به سبد اضافه شد',
      viewProductLabel: 'مشاهده جزئیات',
      availability: {
        in_stock: 'موجود (نمایشی)',
        low_stock: 'تعداد محدود (نمایشی)',
        made_to_order: 'سفارش بافت (نمایشی)',
        out_of_stock: 'ناموجود',
      },
    },
    product: {
      backToShopLabel: 'بازگشت به فروشگاه',
      zoomHint: 'برای بزرگ‌نمایی روی تصویر کلیک کنید',
      closeZoomLabel: 'بستن بزرگ‌نمایی',
      skuLabel: 'کد محصول (SKU)',
      originLabel: 'خاستگاه / مکتب',
      dimensionsLabel: 'ابعاد',
      materialLabel: 'جنس',
      colorLabel: 'رنگ‌بندی',
      weavingLabel: 'تکنیک بافت',
      availabilityLabel: 'وضعیت موجودی',
      stockCountLabel: 'تعداد نمایشی در انبار',
      quantityLabel: 'تعداد',
      addToCartLabel: 'افزودن به سبد خرید',
      addedToCartMessage: 'محصول با موفقیت به سبد خرید اضافه شد.',
      maxStockMessage: 'حداکثر موجودی نمایشی این محصول در سبد خرید شما قرار دارد.',
      outOfStockLabel: 'در حال حاضر ناموجود است',
      requestQuoteLabel: 'استعلام قیمت اختصاصی',
      addToWishlistLabel: 'افزودن به علاقه‌مندی‌ها',
      inWishlistLabel: 'در فهرست علاقه‌مندی‌ها',
      demoNotice:
        'این محصول، قیمت و موجودی آن صرفاً برای نمایش تجربه خرید تعریف شده‌اند و موجودی نهایی پیش از ثبت قطعی توسط تیم آریا کارپت تأیید می‌شود.',
      specsHeading: 'مشخصات فنی',
      relatedHeading: 'محصولات مرتبط',
      notFoundTitle: 'محصول مورد نظر یافت نشد',
      notFoundDescription: 'ممکن است آدرس محصول تغییر کرده باشد. به فروشگاه بازگردید.',
    },
    cart: {
      kicker: 'بررسی انتخاب‌ها',
      title: 'سبد خرید',
      emptyTitle: 'سبد خرید شما خالی است',
      emptyDescription: 'برای انتخاب فرش مورد نظر به فروشگاه سر بزنید.',
      continueShoppingLabel: 'ادامه خرید',
      viewCartPageLabel: 'مشاهده صفحه سبد خرید',
      proceedToCheckoutLabel: 'ادامه و ثبت سفارش',
      removeLabel: 'حذف',
      unitPriceLabel: 'قیمت واحد (نمایشی)',
      subtotalLabel: 'جمع جزء',
      totalQuantityLabel: 'تعداد کل',
      shippingNoteLabel: 'هزینه ارسال',
      shippingValue: 'تعیین پس از تأیید تیم',
      finalTotalLabel: 'جمع نهایی (نمایشی)',
      stockWarning: 'مقدار برخی اقلام از موجودی نمایشی بیشتر است.',
      closeCartLabel: 'بستن سبد خرید',
      demoPriceNote: 'قیمت‌های نهایی و هزینه ارسال پیش از هرگونه پرداخت توسط کارشناسان آریا کارپت تأیید می‌شوند.',
    },
    checkout: {
      kicker: 'نهایی‌سازی درخواست',
      title: 'ثبت سفارش',
      description: 'مشخصات تحویل خود را وارد کنید تا درخواست سفارش شما برای بررسی و تأیید نهایی ثبت شود.',
      noPaymentNoticeTitle: 'بدون پرداخت آنلاین',
      noPaymentNoticeBody:
        'در آریا کارپت به‌دلیل نوسان قیمت فرش و نیاز به تأیید اصالت و موجودی، پرداخت آنلاین فعال نیست. هیچ اطلاعات بانکی دریافت نمی‌شود و سفارش شما با وضعیت «در انتظار تأیید» ثبت خواهد شد.',
      submitError: 'ذخیره سفارش در پایگاه داده انجام نشد. اتصال اینترنت و دسترسی Firestore را بررسی کنید.',
      customerHeading: 'اطلاعات مشتری و ارسال',
      summaryHeading: 'خلاصه سفارش',
      fields: {
        firstName: 'نام',
        lastName: 'نام خانوادگی',
        phoneNumber: 'شماره تماس',
        email: 'ایمیل',
        country: 'کشور',
        city: 'شهر',
        deliveryAddress: 'نشانی کامل تحویل',
        additionalNotes: 'توضیحات تکمیلی',
        optional: 'اختیاری',
      },
      submitOrderLabel: 'ثبت سفارش',
      submittingLabel: 'در حال ثبت سفارش...',
      validationRequired: 'لطفاً تمام فیلدهای الزامی را تکمیل کنید.',
      validationPhone: 'شماره تماس وارد شده معتبر نیست.',
      validationEmail: 'نشانی ایمیل وارد شده معتبر نیست.',
      stockError: 'موجودی یکی از اقلام سبد خرید کافی نیست. لطفاً سبد خرید را بررسی کنید.',
      emptyCartNote: 'سبد خرید شما خالی است. ابتدا یک محصول انتخاب کنید.',
      confirmedTitle: 'سفارش شما با موفقیت ثبت شد',
      confirmedDescription:
        'درخواست سفارش شما در حالت نمایشی ثبت گردید. کارشناسان آریا کارپت برای تأیید قیمت و موجودی با شما تماس خواهند گرفت.',
      referenceLabel: 'شماره پیگیری سفارش',
      statusLabel: 'وضعیت سفارش',
      viewOrdersLabel: 'مشاهده سفارش‌های من',
      trackOrderLabel: 'پیگیری سفارش',
      demoModeNote: 'درخواست سفارش و اطلاعات تماس شما در حساب Firebase ذخیره شده‌اند؛ اما قیمت و موجودی محصولات آزمایشی است و پرداخت آنلاین فعال نیست.',
    },
    orders: {
      kicker: 'سوابق سفارش',
      title: 'سفارش‌های من',
      description: 'مشاهده سفارش‌های ثبت‌شده در این مرورگر (حالت نمایشی) و بررسی وضعیت هر سفارش.',
      emptyTitle: 'هنوز سفارشی ثبت نشده است',
      emptyDescription: 'پس از ثبت سفارش از صفحه پرداخت، جزئیات و کد پیگیری آن اینجا نمایش داده می‌شود.',
      referenceLabel: 'کد پیگیری',
      dateLabel: 'تاریخ ثبت',
      totalLabel: 'جمع سفارش (نمایشی)',
      statusLabel: 'وضعیت',
      itemsLabel: 'اقلام سفارش',
      trackActionLabel: 'پیگیری وضعیت',
      demoBadge: 'سفارش نمایشی',
      statuses: {
        pending_confirmation: 'در انتظار تأیید',
        under_review: 'در حال بررسی',
        confirmed: 'تأیید شده',
        preparing: 'در حال آماده‌سازی',
        shipped: 'ارسال شده',
        delivered: 'تحویل شده',
        cancelled: 'لغو شده',
      },
    },
    track: {
      kicker: 'وضعیت لحظه‌ای',
      title: 'پیگیری سفارش',
      description: 'شماره پیگیری سفارش خود (مانند ARIA-20261226-XXXXXX) را وارد کنید.',
      inputPlaceholder: 'شماره پیگیری سفارش...',
      searchButtonLabel: 'بررسی وضعیت',
      notFoundMessage: 'سفارشی با این شماره پیگیری در حساب شما یافت نشد.',
      timelineHeading: 'مراحل پردازش سفارش',
      orderDetailsHeading: 'جزئیات سفارش',
      demoStorageNote: 'درخواست‌های سفارش در حساب Firebase شما ذخیره می‌شوند؛ قیمت و موجودی محصولات هنوز آزمایشی است.',
    },
    wishlist: {
      kicker: 'انتخاب‌های ذخیره‌شده',
      title: 'فهرست علاقه‌مندی‌ها',
      description: 'فرش‌های برگزیده خود را ذخیره کنید و هر زمان مایل بودید به سبد خرید منتقل نمایید.',
      emptyTitle: 'فهرست علاقه‌مندی‌های شما خالی است',
      emptyDescription: 'با انتخاب نشان قلب روی هر محصول، آن را به این فهرست اضافه کنید.',
      moveToCartLabel: 'انتقال به سبد خرید',
      removeLabel: 'حذف از علاقه‌مندی‌ها',
      guestSyncNote: 'برای مهمانان، علاقه‌مندی‌ها در مرورگر ذخیره می‌شوند و ساختار آن برای همگام‌سازی پس از ورود آماده است.',
    },
    account: {
      kicker: 'پروفایل مشتری',
      title: 'حساب کاربری',
      description: 'مدیریت اطلاعات تماس، نشانی تحویل و مشاهده سفارش‌ها.',
      authSectionTitle: 'احراز هویت امن',
      signedOutNote: 'می‌توانید با حساب Google خود وارد شوید تا هویت شما به سرویس واقعی احراز هویت متصل شود.',
      signInWithGoogleLabel: 'ورود با حساب گوگل',
      signOutLabel: 'خروج از حساب',
      signedInLabel: 'وارد شده با',
      profileHeading: 'اطلاعات شخصی و نشانی پیش‌فرض',
      saveProfileLabel: 'ذخیره اطلاعات پروفایل',
      profileSavedLabel: 'اطلاعات پروفایل با موفقیت ذخیره شد.',
      profileNote: 'اطلاعات این بخش پس از ورود به حساب، به‌صورت دائمی در Firebase ذخیره می‌شوند.',
      profileSignInRequired: 'برای ذخیره دائمی اطلاعات، ابتدا با حساب Google وارد شوید.',
      profileSaveError: 'ذخیره اطلاعات انجام نشد. اتصال اینترنت و دسترسی Firebase را بررسی کنید.',
      quickLinksHeading: 'دسترسی سریع',
      recentOrdersHeading: 'آخرین سفارش‌های نمایشی',
    },
    about: {
      kicker: 'درباره خانه آریا',
      title: 'پیوند هنر دستباف ایران و آرامش معماری معاصر',
      lead: 'آریا کارپت به‌عنوان خانه بین‌المللی فرش اصیل ایرانی، با تمرکز بر شفافیت اطلاعات، اصالت بافت و تجربه خرید بی‌دغدغه شکل گرفته است.',
      paragraphs: [
        'انتخاب یک فرش اصیل فراتر از خرید یک کالای دکوراتیو است؛ تصمیمی برای همراهی با نور، سنگ و چوب یک فضا در طول سال‌ها. رویکرد ما ارائه تصویری صادقانه و بدون اغراق از هر اثر است.',
        'برای احترام به نوسانات واقعی بازار و اطمینان از موجودی دقیق آثار تک‌نسخه، ثبت سفارش و استعلام قیمت در آریا کارپت بدون دریافت پرداخت آنلاین و با تأیید مستقیم تیم تخصصی انجام می‌شود.',
      ],
      pillars: [
        {
          title: 'شفافیت در معرفی',
          detail: 'پرهیز از ادعاهای اغراق‌آمیز، قیمت‌های ساختگی و نظرات جعلی.',
        },
        {
          title: 'همراهی اختصاصی',
          detail: 'بررسی دقیق هر سفارش و استعلام قیمت توسط تیم آریا کارپت پیش از نهایی‌سازی.',
        },
        {
          title: 'دسترسی بین‌المللی',
          detail: 'تجربه کامل سه‌زبانه فارسی، انگلیسی و عربی با پشتیبانی دقیق RTL و LTR.',
        },
      ],
      ctaShop: 'مشاهده فروشگاه',
      ctaQuote: 'استعلام قیمت فرش',
    },
    adminTabs: {
      quotes: 'استعلام‌های قیمت',
      products: 'محصولات و موجودی',
      categories: 'دسته‌بندی‌ها',
      orders: 'سفارش‌ها',
      customers: 'مشتریان',
      content: 'محتوای سایت',
      demoOnlyBadge: 'داده نمایشی',
      liveDbBadge: 'متصل به پایگاه داده واقعی',
      demoNoticeProducts: 'فهرست ۱۲ محصول نمایشی از کاتالوگ محلی خوانده می‌شود. ویرایش قیمت و موجودی پس از اتصال جدول محصولات در پایگاه داده فعال خواهد شد.',
      demoNoticeOrders: 'سفارش‌های نمایش‌داده‌شده در این بخش از حافظه نمایشی مرورگر خوانده می‌شوند تا جدول سفارش‌ها در پایگاه داده متصل گردد.',
      demoNoticeCustomers: 'احراز هویت واقعی Google فعال است. مدیریت کامل فهرست مشتریان پس از اتصال جدول profiles فعال خواهد شد.',
      demoNoticeContent: 'تغییر مستقیم متون و بنرها از این پنل پس از اتصال بخش مدیریت محتوا فعال خواهد شد.',
      skuLabel: 'کد کالا',
      priceLabel: 'قیمت نمایشی',
      stockLabel: 'موجودی',
      updateStatusLabel: 'تغییر وضعیت',
    },
  },
  en: {
    nav: {
      shop: 'Shop',
      about: 'About Us',
      trackOrder: 'Track Order',
      cartLabel: 'Shopping cart',
      wishlistLabel: 'Wishlist',
      accountLabel: 'Account',
      ordersLabel: 'My Orders',
      adminLabel: 'Admin Dashboard',
      quoteLabel: 'Request a Quote',
    },
    demoBanner: {
      title: 'Demo Catalog',
      note: 'Products, stock levels, and prices shown in the shop are temporary demonstration data for previewing the shopping flow.',
    },
    homeFeatured: {
      kicker: 'Featured gallery',
      title: 'Curated showcase (demo catalog)',
      description:
        'A selection from our 12 demonstration Persian carpets spanning Tabriz, Kashan, Isfahan, Nain, Qom, Mashhad, Kerman, Qashqai, and contemporary styles.',
      viewAllLabel: 'View full catalog',
    },
    shop: {
      kicker: 'ARIA CARPET Catalog',
      title: 'Shop Persian Carpets',
      description:
        'Search and filter across 12 demonstration Persian carpets by category, style, dimensions, material, and price range.',
      searchPlaceholder: 'Search by name, carpet style (e.g. Tabriz, Qom), or SKU...',
      filtersHeading: 'Filters',
      clearFiltersLabel: 'Clear filters',
      allCategories: 'All categories',
      dimensionsLabel: 'Dimensions',
      materialLabel: 'Material',
      priceRangeLabel: 'Price range (demo)',
      sortLabel: 'Sort by',
      featuredOnlyLabel: 'Featured only',
      resultsCountLabel: 'carpets found',
      noResultsTitle: 'No carpets match your filters',
      noResultsDescription: 'Try adjusting your search query or clearing a filter.',
      dimensionsOptions: {
        all: 'All dimensions',
        small: 'Small (up to 220 cm)',
        medium: 'Medium (e.g. 200×300)',
        large: 'Large (e.g. 250×350)',
        oversize: 'Oversize (300×400+)',
      },
      materialOptions: {
        all: 'All materials',
        wool: 'Pure wool',
        silk: 'Pure silk',
        wool_silk: 'Wool & silk',
      },
      priceOptions: {
        all: 'All prices',
        under_3000: 'Under $3,000',
        '3000_7000': '$3,000 – $7,000',
        over_7000: 'Over $7,000',
      },
      sortOptions: {
        featured: 'Featured',
        newest: 'Newest',
        price_asc: 'Price: low to high',
        price_desc: 'Price: high to low',
        name_asc: 'Alphabetical',
      },
      demoPriceLabel: 'Demo price',
      addToCartLabel: 'Add to cart',
      addedLabel: 'Added',
      viewProductLabel: 'View details',
      availability: {
        in_stock: 'In stock (demo)',
        low_stock: 'Limited (demo)',
        made_to_order: 'Made to order (demo)',
        out_of_stock: 'Out of stock',
      },
    },
    product: {
      backToShopLabel: 'Back to shop',
      zoomHint: 'Click image to zoom',
      closeZoomLabel: 'Close zoom view',
      skuLabel: 'SKU',
      originLabel: 'Origin / Tradition',
      dimensionsLabel: 'Dimensions',
      materialLabel: 'Material',
      colorLabel: 'Palette',
      weavingLabel: 'Weaving technique',
      availabilityLabel: 'Availability',
      stockCountLabel: 'Demo stock quantity',
      quantityLabel: 'Quantity',
      addToCartLabel: 'Add to Cart',
      addedToCartMessage: 'Added to your shopping cart.',
      maxStockMessage: 'Maximum available demo quantity is already in your cart.',
      outOfStockLabel: 'Currently unavailable',
      requestQuoteLabel: 'Request a Quote',
      addToWishlistLabel: 'Add to Wishlist',
      inWishlistLabel: 'Saved in Wishlist',
      demoNotice:
        'This item, its demo price, and stock level are illustrative placeholders. Final availability and pricing are confirmed directly by ARIA CARPET before payment.',
      specsHeading: 'Technical specifications',
      relatedHeading: 'Related carpets',
      notFoundTitle: 'Carpet not found',
      notFoundDescription: 'This product link may be outdated. Return to the shop to browse all carpets.',
    },
    cart: {
      kicker: 'Your selection',
      title: 'Shopping Cart',
      emptyTitle: 'Your cart is empty',
      emptyDescription: 'Explore our curated carpet catalog to begin your selection.',
      continueShoppingLabel: 'Continue shopping',
      viewCartPageLabel: 'Open cart page',
      proceedToCheckoutLabel: 'Proceed to checkout',
      removeLabel: 'Remove',
      unitPriceLabel: 'Unit price (demo)',
      subtotalLabel: 'Subtotal',
      totalQuantityLabel: 'Total items',
      shippingNoteLabel: 'Shipping',
      shippingValue: 'Confirmed by our team',
      finalTotalLabel: 'Order total (demo)',
      stockWarning: 'One or more items exceed available demo stock.',
      closeCartLabel: 'Close shopping cart',
      demoPriceNote: 'Final prices and shipping costs are confirmed by ARIA CARPET staff before any payment.',
    },
    checkout: {
      kicker: 'Order request',
      title: 'Checkout',
      description: 'Provide your delivery details to submit your order request for review and confirmation.',
      noPaymentNoticeTitle: 'No online payment required',
      noPaymentNoticeBody:
        'Because Persian carpet prices fluctuate and availability requires verification, ARIA CARPET does not process online card payments. Your order is recorded as "Pending Confirmation" for team review.',
      submitError: 'The order could not be saved. Check your connection and Firestore access, then try again.',
      customerHeading: 'Customer & delivery details',
      summaryHeading: 'Order summary',
      fields: {
        firstName: 'First Name',
        lastName: 'Last Name',
        phoneNumber: 'Phone Number',
        email: 'Email',
        country: 'Country',
        city: 'City',
        deliveryAddress: 'Full Delivery Address',
        additionalNotes: 'Additional Notes',
        optional: 'Optional',
      },
      submitOrderLabel: 'Submit Order',
      submittingLabel: 'Submitting order...',
      validationRequired: 'Please complete all required fields.',
      validationPhone: 'Please enter a valid phone number.',
      validationEmail: 'Please enter a valid email address.',
      stockError: 'One or more items exceed available demo stock. Please review your cart.',
      emptyCartNote: 'Your cart is empty. Please add a carpet before checking out.',
      confirmedTitle: 'Order submitted for confirmation',
      confirmedDescription:
        'Your demonstration order has been recorded. Our team will review pricing and availability before contacting you.',
      referenceLabel: 'Order reference number',
      statusLabel: 'Order status',
      viewOrdersLabel: 'View my orders',
      trackOrderLabel: 'Track this order',
      demoModeNote: 'Your order request and contact details are saved to your Firebase account. Product prices and stock are still demo data, and online payment is not enabled.',
    },
    orders: {
      kicker: 'Order history',
      title: 'My Orders',
      description: 'Review order requests saved to your account and check their status.',
      emptyTitle: 'No orders submitted yet',
      emptyDescription: 'Orders submitted through checkout will appear here with their reference number.',
      referenceLabel: 'Reference',
      dateLabel: 'Submitted',
      totalLabel: 'Total (demo)',
      statusLabel: 'Status',
      itemsLabel: 'Items',
      trackActionLabel: 'Track order',
      demoBadge: 'Demo order',
      statuses: {
        pending_confirmation: 'Pending Confirmation',
        under_review: 'Under Review',
        confirmed: 'Confirmed',
        preparing: 'Preparing',
        shipped: 'Shipped',
        delivered: 'Delivered',
        cancelled: 'Cancelled',
      },
    },
    track: {
      kicker: 'Order status',
      title: 'Track Order',
      description: 'Enter your order reference number (e.g. ARIA-20261226-XXXXXX).',
      inputPlaceholder: 'Enter order reference number...',
      searchButtonLabel: 'Check status',
      notFoundMessage: 'No order matching that reference number was found in your account.',
      timelineHeading: 'Order progress',
      orderDetailsHeading: 'Order details',
      demoStorageNote: 'Order requests are saved to your Firebase account; product prices and inventory are still demonstration data.',
    },
    wishlist: {
      kicker: 'Saved favorites',
      title: 'Wishlist',
      description: 'Keep your favorite carpets together and move any piece to your cart whenever ready.',
      emptyTitle: 'Your wishlist is empty',
      emptyDescription: 'Save carpets from the catalog or product pages to review them here.',
      moveToCartLabel: 'Move to cart',
      removeLabel: 'Remove',
      guestSyncNote: 'Favorites are saved locally for guests and ready for account synchronization once database sync is connected.',
    },
    account: {
      kicker: 'Customer portal',
      title: 'Customer Account',
      description: 'Manage your contact profile, saved address, and recent order requests.',
      authSectionTitle: 'Authentication',
      signedOutNote: 'Sign in with Google to connect your verified account identity through Firebase Authentication.',
      signInWithGoogleLabel: 'Sign in with Google',
      signOutLabel: 'Sign out',
      signedInLabel: 'Signed in as',
      profileHeading: 'Personal information & default address',
      saveProfileLabel: 'Save profile details',
      profileSavedLabel: 'Profile details saved.',
      profileNote: 'Profile details are stored securely in your Firebase account after sign-in.',
      profileSignInRequired: 'Sign in with Google to save your profile permanently.',
      profileSaveError: 'Your profile could not be saved. Check your connection and Firebase access.',
      quickLinksHeading: 'Quick links',
      recentOrdersHeading: 'Recent demo orders',
    },
    about: {
      kicker: 'About the house',
      title: 'Persian weaving heritage framed for contemporary architecture',
      lead: 'ARIA CARPET is an international Persian carpet house built around quiet restraint, transparent documentation, and unhurried client service.',
      paragraphs: [
        'Selecting an authentic Persian carpet is an architectural commitment meant to live alongside stone, timber, and changing daylight for decades. Our experience prioritizes clarity over urgency.',
        'To respect real market movements and verify singular piece availability, orders are submitted without online card payment and confirmed directly by our team.',
      ],
      pillars: [
        {
          title: 'Honest documentation',
          detail: 'Clear separation between demonstration previews and verified live inventory.',
        },
        {
          title: 'Direct confirmation',
          detail: 'Every order and quote request is reviewed personally by ARIA CARPET specialists.',
        },
        {
          title: 'Multilingual design',
          detail: 'Native Persian RTL, Arabic RTL, and English LTR experience across every device.',
        },
      ],
      ctaShop: 'Browse catalog',
      ctaQuote: 'Request a Quote',
    },
    adminTabs: {
      quotes: 'Quote Requests',
      products: 'Products & Stock',
      categories: 'Categories',
      orders: 'Orders',
      customers: 'Customers',
      content: 'Site Content',
      demoOnlyBadge: 'Demo data',
      liveDbBadge: 'Live database',
      demoNoticeProducts: 'This view previews the 12 temporary demonstration products. Live editing of prices, images, and inventory will connect in the next database phase.',
      demoNoticeOrders: 'Orders shown here come from local browser demo storage until the production orders table is connected.',
      demoNoticeCustomers: 'Real Google Authentication is active. Full customer directory listings require the production profiles table.',
      demoNoticeContent: 'Live CMS editing will connect during the next database integration phase.',
      skuLabel: 'SKU',
      priceLabel: 'Demo price',
      stockLabel: 'Stock',
      updateStatusLabel: 'Update status',
    },
  },
  ar: {
    nav: {
      shop: 'المتجر',
      about: 'من نحن',
      trackOrder: 'تتبع الطلب',
      cartLabel: 'سلة التسوق',
      wishlistLabel: 'المفضلة',
      accountLabel: 'الحساب',
      ordersLabel: 'طلباتي',
      adminLabel: 'لوحة الإدارة',
      quoteLabel: 'طلب عرض سعر',
    },
    demoBanner: {
      title: 'كتالوج تجريبي',
      note: 'المنتجات والمخزون والأسعار المعروضة في المتجر هي بيانات تجريبية مؤقتة لاستعراض تجربة التسوق فقط.',
    },
    homeFeatured: {
      kicker: 'مختارات المتجر',
      title: 'قطع مختارة (كتالوج تجريبي)',
      description:
        'مختارات من ١٢ سجادة فارسية تجريبية تشمل تبريز وكاشان وأصفهان ونايين وقم ومشهد وكرمان وقشقاي والتصاميم المعاصرة.',
      viewAllLabel: 'عرض جميع المنتجات',
    },
    shop: {
      kicker: 'كتالوج آريا كاربت',
      title: 'متجر السجاد الفارسي الأصيل',
      description:
        'ابحث وصفِّ بين ١٢ سجادة فارسية تجريبية حسب الفئة والأسلوب والأبعاد والخامة ونطاق السعر.',
      searchPlaceholder: 'ابحث بالاسم أو النمط (مثل تبريز أو قم) أو رمز المنتج...',
      filtersHeading: 'التصفية',
      clearFiltersLabel: 'مسح التصفية',
      allCategories: 'جميع الفئات',
      dimensionsLabel: 'الأبعاد',
      materialLabel: 'الخامة',
      priceRangeLabel: 'نطاق السعر (تجريبي)',
      sortLabel: 'الترتيب',
      featuredOnlyLabel: 'القطع المختارة فقط',
      resultsCountLabel: 'منتج مطابق',
      noResultsTitle: 'لم يتم العثور على سجاد مطابق',
      noResultsDescription: 'جرّب تعديل عبارة البحث أو إزالة أحد خيارات التصفية.',
      dimensionsOptions: {
        all: 'جميع الأبعاد',
        small: 'صغير (حتى ٢٢٠ سم)',
        medium: 'متوسط (مثل ٢٠٠×٣٠٠)',
        large: 'كبير (مثل ٢٥٠×٣٥٠)',
        oversize: 'كبير جداً (٣٠٠×٤٠٠+)',
      },
      materialOptions: {
        all: 'جميع الخامات',
        wool: 'صوف طبيعي',
        silk: 'حرير خالص',
        wool_silk: 'صوف وحرير',
      },
      priceOptions: {
        all: 'جميع الأسعار',
        under_3000: 'أقل من ٣,٠٠٠ دولار',
        '3000_7000': '٣,٠٠٠ إلى ٧,٠٠٠ دولار',
        over_7000: 'أكثر من ٧,٠٠٠ دولار',
      },
      sortOptions: {
        featured: 'المختارة',
        newest: 'الأحدث',
        price_asc: 'السعر: من الأقل للأعلى',
        price_desc: 'السعر: من الأعلى للأقل',
        name_asc: 'الاسم (أبجدياً)',
      },
      demoPriceLabel: 'سعر تجريبي',
      addToCartLabel: 'أضف إلى السلة',
      addedLabel: 'تمت الإضافة',
      viewProductLabel: 'عرض التفاصيل',
      availability: {
        in_stock: 'متوفر (تجريبي)',
        low_stock: 'كمية محدودة (تجريبي)',
        made_to_order: 'حسب الطلب (تجريبي)',
        out_of_stock: 'غير متوفر',
      },
    },
    product: {
      backToShopLabel: 'العودة إلى المتجر',
      zoomHint: 'اضغط على الصورة للتكبير',
      closeZoomLabel: 'إغلاق التكبير',
      skuLabel: 'رمز المنتج (SKU)',
      originLabel: 'المنشأ / المدرسة',
      dimensionsLabel: 'الأبعاد',
      materialLabel: 'الخامة',
      colorLabel: 'الألوان',
      weavingLabel: 'تقنية الحياكة',
      availabilityLabel: 'حالة التوفر',
      stockCountLabel: 'الكمية التجريبية المتاحة',
      quantityLabel: 'الكمية',
      addToCartLabel: 'أضف إلى السلة',
      addedToCartMessage: 'تمت إضافة السجادة إلى سلة التسوق.',
      maxStockMessage: 'الحد الأقصى للكمية التجريبية موجود بالفعل في سلتك.',
      outOfStockLabel: 'غير متوفر حالياً',
      requestQuoteLabel: 'طلب عرض سعر',
      addToWishlistLabel: 'أضف إلى المفضلة',
      inWishlistLabel: 'محفوظة في المفضلة',
      demoNotice:
        'هذا المنتج وسعره ومخزونه التجريبي مخصصة للعرض فقط، ويتم تأكيد السعر والتوفر النهائي مباشرة من فريق آريا كاربت.',
      specsHeading: 'المواصفات الفنية',
      relatedHeading: 'منتجات ذات صلة',
      notFoundTitle: 'المنتج غير موجود',
      notFoundDescription: 'قد يكون الرابط غير صالح. عد إلى المتجر لاستعراض جميع السجاد.',
    },
    cart: {
      kicker: 'مراجعة الاختيارات',
      title: 'سلة التسوق',
      emptyTitle: 'سلة التسوق فارغة',
      emptyDescription: 'استكشف كتالوج السجاد لإضافة قطع إلى سلتك.',
      continueShoppingLabel: 'مواصلة التسوق',
      viewCartPageLabel: 'فتح صفحة السلة',
      proceedToCheckoutLabel: 'المتابعة لإرسال الطلب',
      removeLabel: 'إزالة',
      unitPriceLabel: 'سعر الوحدة (تجريبي)',
      subtotalLabel: 'المجموع الفرعي',
      totalQuantityLabel: 'إجمالي القطع',
      shippingNoteLabel: 'الشحن',
      shippingValue: 'يُؤكّد من قِبل الفريق',
      finalTotalLabel: 'الإجمالي النهائي (تجريبي)',
      stockWarning: 'تتجاوز كمية بعض القطع المخزون التجريبي المتاح.',
      closeCartLabel: 'إغلاق السلة',
      demoPriceNote: 'يتم تأكيد الأسعار النهائية وتكلفة الشحن من فريق آريا كاربت قبل أي دفع.',
    },
    checkout: {
      kicker: 'إرسال الطلب',
      title: 'إتمام الطلب',
      description: 'أدخل بيانات التوصيل لإرسال طلبك للمراجعة والتأكيد من فريق آريا كاربت.',
      noPaymentNoticeTitle: 'دون دفع إلكتروني',
      noPaymentNoticeBody:
        'نظراً لتغير أسعار السجاد والحاجة للتحقق من التوفر، لا يوفر آريا كاربت الدفع الإلكتروني حالياً. لا نطلب أي بيانات بطاقات بنكية ويُسجّل طلبك بحالة «بانتظار التأكيد».',
      submitError: 'تعذر حفظ الطلب. تحقق من الاتصال وإمكانية الوصول إلى Firestore ثم حاول مجدداً.',
      customerHeading: 'بيانات العميل والتوصيل',
      summaryHeading: 'ملخص الطلب',
      fields: {
        firstName: 'الاسم الأول',
        lastName: 'اسم العائلة',
        phoneNumber: 'رقم الهاتف',
        email: 'البريد الإلكتروني',
        country: 'الدولة',
        city: 'المدينة',
        deliveryAddress: 'عنوان التوصيل الكامل',
        additionalNotes: 'ملاحظات إضافية',
        optional: 'اختياري',
      },
      submitOrderLabel: 'إرسال الطلب',
      submittingLabel: 'جارٍ إرسال الطلب...',
      validationRequired: 'يرجى تعبئة جميع الحقول المطلوبة.',
      validationPhone: 'يرجى إدخال رقم هاتف صحيح.',
      validationEmail: 'يرجى إدخال بريد إلكتروني صحيح.',
      stockError: 'كمية أحد المنتجات تتجاوز المخزون التجريبي. يرجى مراجعة السلة.',
      emptyCartNote: 'سلة التسوق فارغة. يرجى اختيار منتج أولاً.',
      confirmedTitle: 'تم إرسال طلبك بنجاح',
      confirmedDescription:
        'تم تسجيل طلبك التجريبي بحالة بانتظار التأكيد. سيتواصل معك فريق آريا كاربت لتأكيد السعر والتوفر.',
      referenceLabel: 'الرقم المرجعي للطلب',
      statusLabel: 'حالة الطلب',
      viewOrdersLabel: 'عرض طلباتي',
      trackOrderLabel: 'تتبع الطلب',
      demoModeNote: 'تم حفظ طلبك وبيانات التواصل في حساب Firebase. لا تزال الأسعار والمخزون تجريبيين والدفع الإلكتروني غير مفعّل.',
    },
    orders: {
      kicker: 'سجل الطلبات',
      title: 'طلباتي',
      description: 'استعرض الطلبات التجريبية المرسلة في هذا المتصفح وتحقق من حالتها.',
      emptyTitle: 'لا توجد طلبات مسجلة بعد',
      emptyDescription: 'ستظهر الطلبات المرسلة عبر صفحة إتمام الطلب هنا مع رقمها المرجعي.',
      referenceLabel: 'المرجع',
      dateLabel: 'تاريخ الإرسال',
      totalLabel: 'الإجمالي (تجريبي)',
      statusLabel: 'الحالة',
      itemsLabel: 'المنتجات',
      trackActionLabel: 'تتبع الحالة',
      demoBadge: 'طلب تجريبي',
      statuses: {
        pending_confirmation: 'بانتظار التأكيد',
        under_review: 'قيد المراجعة',
        confirmed: 'مؤكد',
        preparing: 'قيد التحضير',
        shipped: 'تم الشحن',
        delivered: 'تم التسليم',
        cancelled: 'ملغى',
      },
    },
    track: {
      kicker: 'حالة الطلب',
      title: 'تتبع الطلب',
      description: 'أدخل الرقم المرجعي لطلبك (مثال: ARIA-20261226-XXXXXX).',
      inputPlaceholder: 'أدخل الرقم المرجعي للطلب...',
      searchButtonLabel: 'التحقق من الحالة',
      notFoundMessage: 'لم يتم العثور على طلب مطابق لهذا الرقم في حسابك.',
      timelineHeading: 'مراحل الطلب',
      orderDetailsHeading: 'تفاصيل الطلب',
      demoStorageNote: 'تُحفظ طلباتك في حساب Firebase؛ لكن أسعار المنتجات والمخزون ما زالت تجريبية.',
    },
    wishlist: {
      kicker: 'الاختيارات المحفوظة',
      title: 'المفضلة',
      description: 'احفظ السجاد المفضل لديك وانقله إلى سلة التسوق في أي وقت.',
      emptyTitle: 'قائمة المفضلة فارغة',
      emptyDescription: 'اضغط على أيقونة القلب لحفظ المنتجات التي تعجبك هنا.',
      moveToCartLabel: 'نقل إلى السلة',
      removeLabel: 'إزالة',
      guestSyncNote: 'تُحفظ المفضلة محلياً للزوار وهي جاهزة للمزامنة بعد تسجيل الدخول وربط قاعدة البيانات.',
    },
    account: {
      kicker: 'بوابة العميل',
      title: 'حساب العميل',
      description: 'إدارة بيانات التواصل والعنوان الافتراضي ومراجعة الطلبات.',
      authSectionTitle: 'تسجيل الدخول الآمن',
      signedOutNote: 'يمكنك تسجيل الدخول بحساب Google عبر خدمة المصادقة الحقيقية Firebase Authentication.',
      signInWithGoogleLabel: 'تسجيل الدخول عبر Google',
      signOutLabel: 'تسجيل الخروج',
      signedInLabel: 'مسجل الدخول باسم',
      profileHeading: 'البيانات الشخصية والعنوان الافتراضي',
      saveProfileLabel: 'حفظ البيانات',
      profileSavedLabel: 'تم حفظ بيانات الملف الشخصي.',
      profileNote: 'تُحفظ بيانات الملف الشخصي بشكل دائم في حساب Firebase بعد تسجيل الدخول.',
      profileSignInRequired: 'سجّل الدخول باستخدام Google لحفظ ملفك الشخصي بشكل دائم.',
      profileSaveError: 'تعذر حفظ البيانات. تحقق من الاتصال وإمكانية الوصول إلى Firebase.',
      quickLinksHeading: 'روابط سريعة',
      recentOrdersHeading: 'أحدث الطلبات التجريبية',
    },
    about: {
      kicker: 'عن دار أريا',
      title: 'إرث النسيج الفارسي بروح معمارية معاصرة',
      lead: 'تأسست آريا كاربت لتكون داراً دولية للسجاد الفارسي الأصيل تقوم على الوضوح والموثوقية وتجربة اختيار هادئة.',
      paragraphs: [
        'اقتناء السجادة الأصيلة قرار معماري يدوم لعقود إلى جانب الحجر والخشب والضوء الطبيعي. لذا تركز منصتنا على الوضوح والشفافية.',
        'احتراماً لتقلبات الأسعار الحقيقية وللتحقق من التوفر، تُسجّل الطلبات دون دفع إلكتروني ويتم تأكيدها مباشرة عبر فريق آريا كاربت.',
      ],
      pillars: [
        {
          title: 'توثيق شفاف',
          detail: 'فصل واضح بين الكتالوج التجريبي والمخزون الحقيقي الموثق.',
        },
        {
          title: 'تأكيد مباشر',
          detail: 'يُراجع كل طلب واستفسار سعر شخصياً من فريقنا قبل الاعتماد.',
        },
        {
          title: 'تجربة متعددة اللغات',
          detail: 'دعم كامل للفارسية والعربية (RTL) والإنجليزية (LTR) على جميع الأجهزة.',
        },
      ],
      ctaShop: 'تصفح المتجر',
      ctaQuote: 'طلب عرض سعر',
    },
    adminTabs: {
      quotes: 'طلبات عروض الأسعار',
      products: 'المنتجات والمخزون',
      categories: 'الفئات',
      orders: 'الطلبات',
      customers: 'العملاء',
      content: 'محتوى الموقع',
      demoOnlyBadge: 'بيانات تجريبية',
      liveDbBadge: 'قاعدة بيانات فعلية',
      demoNoticeProducts: 'تعرض هذه اللوحة المنتجات التجريبية الـ ١٢. سيُفعَّل التعديل المباشر للأسعار والمخزون عند ربط قاعدة البيانات.',
      demoNoticeOrders: 'الطلبات المعروضة مأخوذة من التخزين التجريبي للمتصفح لحين ربط جدول الطلبات الفعلي.',
      demoNoticeCustomers: 'المصادقة عبر Google فعّالة. ستتوفر قائمة العملاء الكاملة عند ربط جدول profiles.',
      demoNoticeContent: 'سيُفعَّل تحرير محتوى الموقع مباشرة في المرحلة التالية من ربط قاعدة البيانات.',
      skuLabel: 'رمز المنتج',
      priceLabel: 'سعر تجريبي',
      stockLabel: 'المخزون',
      updateStatusLabel: 'تحديث الحالة',
    },
  },
};

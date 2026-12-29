import type { HomepageContent, LocalizedText } from '../types/commerce';

const emptyText = (): LocalizedText => ({ fa: '', en: '', ar: '' });

export const EMPTY_HOMEPAGE_CONTENT: Omit<HomepageContent, 'updatedAt'> = {
  hero: {
    kicker: emptyText(),
    heading: emptyText(),
    body: emptyText(),
    imageUrl: '',
    imageStoragePath: '',
    imageAlt: emptyText(),
    videoUrl: '',
    caption: emptyText(),
    ctaLabel: emptyText(),
    ctaUrl: '#collections',
    secondaryCtaLabel: emptyText(),
    secondaryCtaUrl: '#craftsmanship',
    status: 'active',
    publishAt: '',
    expireAt: '',
    standards: [],
  },
  featured: {
    enabled: true,
    kicker: emptyText(),
    title: emptyText(),
    subtitle: emptyText(),
    ctaLabel: emptyText(),
    emptyMessage: emptyText(),
    productIds: [],
  },
  branches: {
    enabled: true,
    kicker: emptyText(),
    title: emptyText(),
    subtitle: emptyText(),
    allFilterLabel: { fa: 'همه مجموعه‌ها', en: 'All collections', ar: 'جميع المجموعات' },
    emptyMessage: emptyText(),
    drawerStatusLabel: emptyText(),
    drawerSpecsHeading: emptyText(),
    drawerNote: emptyText(),
    items: [],
  },
  criteria: {
    enabled: true,
    kicker: emptyText(),
    heading: emptyText(),
    intro: emptyText(),
    items: [],
  },
};

/**
 * Explicit initial seed/migration template copied from the original editorial showcase.
 * NEVER used as a silent runtime fallback on the storefront — only loaded into the
 * Admin Panel draft editor when an administrator explicitly clicks "Seed initial content".
 */
export const DEFAULT_HOMEPAGE_SEED: Omit<HomepageContent, 'updatedAt'> = {
  hero: {
    kicker: {
      fa: 'خانه فرش اصیل ایرانی',
      en: 'House of Authentic Persian Carpets',
      ar: 'دار السجاد الفارسي الأصيل',
    },
    heading: {
      fa: 'وقارِ فرش دستباف ایرانی در معماری معاصر',
      en: 'Timeless Persian weaving for contemporary spaces',
      ar: 'وقارُ السجاد الفارسي اليدوي في العمارة المعاصرة',
    },
    body: {
      fa: 'آریا کارپت، پیوندی آرام میان اصالت هنر بافت ایران و زیبایی‌شناسی معماری امروز است. هر شاخه از مجموعه‌های ما برای همراهی ماندگار با نور، سنگ و چوب فضای شما گردآوری می‌شود.',
      en: 'ARIA CARPET brings together enduring Persian weaving heritage and quiet architectural restraint. Each collection is structured to complement light, stone, and natural timber.',
      ar: 'تجمع أريا كاربت بين أصالة النسيج الفارسي العريق وهدوء الجماليات المعمارية الحديثة. صُممت كل مجموعة لتتناغم مع الضوء والحجر والخشب الطبيعي في مساحاتكم.',
    },
    imageUrl: '',
    imageStoragePath: '',
    imageAlt: {
      fa: 'نمایش معماری فرش دستباف اصیل ایرانی آریا کارپت',
      en: 'Architectural showcase of an authentic Persian carpet by ARIA CARPET',
      ar: 'عرض معماري لسجادة فارسية أصيلة من أريا كاربت',
    },
    videoUrl: '/assets/videos/aria-hero-carpet.mp4',
    caption: {
      fa: 'نمایش ۷ ثانیه‌ای شکوه فرش ایرانی',
      en: '7-second Persian carpet showcase',
      ar: 'عرض سينمائي للسجادة الفارسية · ٧ ثوانٍ',
    },
    ctaLabel: {
      fa: 'مشاهده مجموعه‌ها',
      en: 'Explore collections',
      ar: 'استعراض المجموعات',
    },
    ctaUrl: '#collections',
    secondaryCtaLabel: {
      fa: 'داستان اصالت و هنر',
      en: 'Our philosophy',
      ar: 'فلسفة الأصالة والحرفة',
    },
    secondaryCtaUrl: '#craftsmanship',
    status: 'active',
    publishAt: '',
    expireAt: '',
    standards: [
      {
        id: 'std-provenance',
        title: {
          fa: 'شناسنامه و اصالت',
          en: 'Documented provenance',
          ar: 'موثوقية المصدر والأصالة',
        },
        description: {
          fa: 'ارائه مشخصات دقیق بافت، خاستگاه و الیاف برای هر اثر پیش از انتخاب نهایی.',
          en: 'Clear weave, origin, and fiber specifications accompanying each piece prior to selection.',
          ar: 'عرض واضح لتفاصيل المنشأ والألياف والحياكة لكل قطعة قبل الاختيار النهائي.',
        },
      },
      {
        id: 'std-space',
        title: {
          fa: 'هماهنگی با فضا',
          en: 'Architectural harmony',
          ar: 'انسجام مع العمارة',
        },
        description: {
          fa: 'دسته‌بندی‌شده بر اساس سبک، تناسب و آرامش بصری متناسب با معماری داخلی.',
          en: 'Curated across classical, contemporary, and silk categories to suit distinct interiors.',
          ar: 'مجموعات مصنفة بين الكلاسيكي والمعاصر والحرير بما يلائم الفراغات الداخلية.',
        },
      },
      {
        id: 'std-guidance',
        title: {
          fa: 'مشاوره پیش از خرید',
          en: 'Personal guidance',
          ar: 'توجيه واختيار مدروس',
        },
        description: {
          fa: 'همراهی تخصصی برای انتخاب دقیق ابعاد و رنگ در نور طبیعی محیط شما.',
          en: 'Thoughtful assistance in balancing dimensions, tone, and natural room lighting.',
          ar: 'مرافقة دقيقة لاختيار المقاس والدرجة اللونية المناسبة لإضاءة المساحة.',
        },
      },
      {
        id: 'std-delivery',
        title: {
          fa: 'ارسال مطمئن و محافظت‌شده',
          en: 'Protected delivery',
          ar: 'تغليف وشحن محمي',
        },
        description: {
          fa: 'بسته‌بندی اصولی و آماده برای تحویل امن در ایران و بازارهای بین‌المللی.',
          en: 'Careful archival wrapping prepared for safe domestic and international transit.',
          ar: 'عناية فائقة بالتغليف لضمان وصول كل قطعة بأمان داخل البلاد ودولياً.',
        },
      },
    ],
  },
  featured: {
    enabled: true,
    kicker: {
      fa: 'منتخب فروشگاه',
      en: 'Featured gallery',
      ar: 'مختارات المتجر',
    },
    title: {
      fa: 'آثار برگزیده آریا کارپت',
      en: 'Curated ARIA CARPET Collection',
      ar: 'مجموعة آريا كاربت المختارة',
    },
    subtitle: {
      fa: 'مجموعه زنده فرش‌های دستباف، ماشینی، وینتیج و فانتزی ثبت‌شده توسط تیم آریا کارپت.',
      en: 'Live selection of handwoven, machine-made, vintage, and contemporary carpets managed directly by ARIA CARPET.',
      ar: 'مجموعة حية من السجاد اليدوي والآلي والفينتاج والفانتازي تُدار مباشرة من لوحة الإدارة.',
    },
    ctaLabel: {
      fa: 'مشاهده همه محصولات',
      en: 'View full catalog',
      ar: 'عرض جميع المنتجات',
    },
    emptyMessage: {
      fa: 'در حال حاضر محصولی برای نمایش در بخش آثار برگزیده انتخاب نشده است.',
      en: 'No products are currently curated for the featured showcase.',
      ar: 'لم يتم اختيار أي منتجات للعرض في القسم المختار حالياً.',
    },
    productIds: [],
  },
  branches: {
    enabled: true,
    kicker: {
      fa: 'مجموعه‌های خانه آریا',
      en: 'The collections',
      ar: 'مجموعات دار أريا',
    },
    title: {
      fa: 'کاوش در شاخه‌های فرش اصیل',
      en: 'Explore curated carpet divisions',
      ar: 'استكشاف فئات السجاد الأصيل',
    },
    subtitle: {
      fa: 'مجموعه‌های خانه آریا بر اساس مکتب بافت، نسبت معماری و جنس الیاف دسته‌بندی شده‌اند. ساختار هر شاخه و جزئیات فنی آن را مرور کنید.',
      en: 'Original collections organized by weaving lineage, architectural proportion, and fiber craft. Preview each division and its documentation standards.',
      ar: 'تُنظّم مجموعات دار أريا حسب مدرسة الحياكة والنسب المعمارية وخامة الألياف. استعرضوا هيكل كل فئة وتفاصيلها.',
    },
    allFilterLabel: {
      fa: 'همه مجموعه‌ها',
      en: 'All collections',
      ar: 'جميع المجموعات',
    },
    emptyMessage: {
      fa: 'در این دسته هنوز مجموعه‌ای نمایش داده نمی‌شود.',
      en: 'No collections are currently listed in this category.',
      ar: 'لا توجد مجموعات معروضة ضمن هذه الفئة حالياً.',
    },
    drawerStatusLabel: {
      fa: 'شناسنامه شاخه',
      en: 'Collection specification',
      ar: 'مواصفات الفئة',
    },
    drawerSpecsHeading: {
      fa: 'مشخصاتی که همراه هر اثر ارائه می‌شود',
      en: 'Details provided with every piece',
      ar: 'التفاصيل المرافقة لكل قطعة',
    },
    drawerNote: {
      fa: 'اطلاعات و تصاویر اختصاصی هر فرش پس از مستندسازی و عکاسی نهایی در این مجموعه قرار خواهد گرفت.',
      en: 'Verified photographs and complete technical specifications are published as pieces join this collection.',
      ar: 'تُضاف الصور الأصلية والبيانات الفنية الكاملة لكل سجادة عند استكمال التوثيق.',
    },
    items: [
      {
        id: 'branch-classical-medallion',
        categoryKey: 'classical',
        tag: { fa: 'کلاسیک و اصیل', en: 'Classical heritage', ar: 'كلاسيكي وأصيل' },
        title: {
          fa: 'نقشه‌های اصیل و ترنج',
          en: 'Classical medallion weaves',
          ar: 'النقوش الكلاسيكية المتناظرة',
        },
        description: {
          fa: 'آثاری با ترکیب‌بندی متقارن، لچک و ترنج و ریشه در سنت دیرپای مکتب‌های فرش‌بافی ایران.',
          en: 'Symmetrical medallion compositions anchored in traditional Persian weaving lineages.',
          ar: 'تكوينات تقليدية متوازنة تستند إلى إرث مدارس الحياكة الفارسية العريقة.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'نقشه‌های اصیل و ترنج فرش ایرانی',
          en: 'Classical Persian medallion carpet weave',
          ar: 'نقوش فارسية كلاسيكية متناظرة',
        },
        tone: 'travertine',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'خاستگاه جغرافیایی و مکتب بافت',
            en: 'Geographic origin and weaving tradition',
            ar: 'المنشأ الجغرافي ومدرسة الحياكة',
          },
          {
            fa: 'ابعاد دقیق به سانتی‌متر و فوت',
            en: 'Exact dimensions in centimeters and feet',
            ar: 'الأبعاد الدقيقة بالسنتيمتر والقدم',
          },
          {
            fa: 'ترکیب تار، پود و پرز',
            en: 'Warp, weft, and pile fiber composition',
            ar: 'تركيب السدى واللحمة والوبر',
          },
          {
            fa: 'جزئیات رنگرزی و گواهی اصالت',
            en: 'Dye documentation and certificate of authenticity',
            ar: 'توثيق الصباغة وشهادة الأصالة',
          },
        ],
        sortOrder: 0,
        enabled: true,
      },
      {
        id: 'branch-classical-border',
        categoryKey: 'classical',
        tag: { fa: 'کلاسیک و اصیل', en: 'Classical heritage', ar: 'كلاسيكي وأصيل' },
        title: {
          fa: 'حاشیه‌محور و معماری',
          en: 'Architectural border editions',
          ar: 'الإطارات المعمارية والحواف',
        },
        description: {
          fa: 'قاب‌بندی‌های چندلایه، کناره و نسبت‌های کشیده با وقار بصری ویژه برای فضاهای رسمی.',
          en: 'Layered borders, elongated runners, and poised proportions tailored for formal interiors.',
          ar: 'إطارات متعددة الطبقات ونسب متوازنة مصممة للمجالس والمساحات الرسمية.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'فرش حاشیه‌محور و معماری ایرانی',
          en: 'Architectural border Persian carpet',
          ar: 'سجادة فارسية بإطارات معمارية',
        },
        tone: 'sand',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'منطقه بافت و تکنیک گره‌زنی',
            en: 'Origin region and knotting technique',
            ar: 'منطقة الحياكة وتقنية العقد',
          },
          {
            fa: 'نسبت ابعاد و پیشنهاد چیدمان در فضا',
            en: 'Proportion ratio and spatial placement notes',
            ar: 'نسبة الأبعاد وتوصيات التوزيع المكاني',
          },
          {
            fa: 'مشخصات تراکم و ظرافت بافت',
            en: 'Verified weave density details',
            ar: 'تفاصيل كثافة ودقة النسيج',
          },
        ],
        sortOrder: 1,
        enabled: true,
      },
      {
        id: 'branch-contemporary-grid',
        categoryKey: 'contemporary',
        tag: { fa: 'معاصر و مینیمال', en: 'Contemporary minimal', ar: 'معاصر وبسيط' },
        title: {
          fa: 'خطوط معاصر و هندسی',
          en: 'Contemporary geometric lines',
          ar: 'الخطوط الهندسية المعاصرة',
        },
        description: {
          fa: 'ترکیب‌بندی‌های آرام و بازآفرینی‌های هندسی با رنگ‌های خنثی، ساخته‌شده برای خانه‌های مدرن.',
          en: 'Calm geometric reinterpretations in restrained neutral tones designed for modern homes.',
          ar: 'إعادة صياغة هندسية هادئة بدرجات حيادية تلائم التصاميم الداخلية الحديثة.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'فرش خطوط معاصر و هندسی',
          en: 'Contemporary geometric Persian carpet',
          ar: 'سجادة هندسية معاصرة',
        },
        tone: 'linen',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'خانواده رنگی و هماهنگی با متریال فضا',
            en: 'Color palette and interior material pairing',
            ar: 'لوحة الألوان وتنسيقها مع مواد الفراغ',
          },
          {
            fa: 'ابعاد متداول و امکان بررسی ابعاد سفارشی',
            en: 'Standard sizes and bespoke size inquiry options',
            ar: 'المقاسات المتاحة وإمكانية المقاسات الخاصة',
          },
          {
            fa: 'نوع الیاف طبیعی و پرداخت سطح',
            en: 'Natural fiber grade and surface finish',
            ar: 'نوع الألياف الطبيعية وتشطيب السطح',
          },
        ],
        sortOrder: 2,
        enabled: true,
      },
      {
        id: 'branch-contemporary-texture',
        categoryKey: 'contemporary',
        tag: { fa: 'معاصر و مینیمال', en: 'Contemporary minimal', ar: 'معاصر وبسيط' },
        title: {
          fa: 'تک‌رنگ و بافت‌محور',
          en: 'Monochrome and texture',
          ar: 'الأحادية اللونية والملمس',
        },
        description: {
          fa: 'سادگی فرم با تمرکز بر عمق پرز، سایه‌روشن طبیعی و حس لمسی گرم در معماری معاصر.',
          en: 'Quiet surfaces focused on pile relief, natural light play, and understated tactile warmth.',
          ar: 'بساطة في التكوين تبرز عمق الملمس وتدرجات الضوء الطبيعي في العمارة الهادئة.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'فرش تک‌رنگ و بافت‌محور معاصر',
          en: 'Monochrome textured Persian carpet',
          ar: 'سجادة أحادية اللون بملمس بارز',
        },
        tone: 'travertine',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'توصیف بافت و ارتفاع پرز',
            en: 'Surface texture and pile profile',
            ar: 'وصف الملمس وارتفاع الوبر',
          },
          {
            fa: 'جنس الیاف و اصول نگهداری روزمره',
            en: 'Fiber composition and daily care principles',
            ar: 'تركيب الألياف وأصول العناية اليومية',
          },
        ],
        sortOrder: 3,
        enabled: true,
      },
      {
        id: 'branch-silk-vault',
        categoryKey: 'silk',
        tag: { fa: 'نفیس و ابریشم', en: 'Fine & silk', ar: 'فاخر وحرير' },
        title: {
          fa: 'آثار نفیس و کلکسیونی',
          en: 'Fine collector editions',
          ar: 'المقتنيات والقطع النادرة',
        },
        description: {
          fa: 'فرش‌های تک‌نسخه با لطافت ابریشم و شناسنامه کامل، مناسب علاقه‌مندان و مجموعه‌داران.',
          en: 'One-of-a-kind silk and wool masterpieces presented with full documentation for collectors.',
          ar: 'قطع فريدة من الحرير والصوف مع توثيق شامل مخصصة للمقتنين وهواة الفن.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'فرش نفیس و کلکسیونی ابریشم',
          en: 'Fine silk collector Persian carpet',
          ar: 'سجادة حريرية فاخرة للمقتنين',
        },
        tone: 'umber',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'گواهی اصالت و شماره پرونده اختصاصی',
            en: 'Certificate of authenticity and archive reference',
            ar: 'شهادة الأصالة والرقم المرجعي',
          },
          {
            fa: 'مشخصات دقیق ابریشم یا ترکیب ابریشم و پشم',
            en: 'Verified silk or silk-and-wool specification',
            ar: 'مواصفات الحرير أو مزيج الحرير والصوف',
          },
        ],
        sortOrder: 4,
        enabled: true,
      },
      {
        id: 'branch-silk-lattice',
        categoryKey: 'silk',
        tag: { fa: 'نفیس و ابریشم', en: 'Fine & silk', ar: 'فاخر وحرير' },
        title: {
          fa: 'ریزبافت و جزئیات گره',
          en: 'Fine knotwork studies',
          ar: 'دقة العقد والتفاصيل الدقيقة',
        },
        description: {
          fa: 'آثاری با ظرافت چشم‌نواز که زیبایی تقارن و دقت بافت آن‌ها از نزدیک آشکار می‌شود.',
          en: 'Intricately woven works whose precision, symmetry, and delicate rhythm reward close inspection.',
          ar: 'أعمال فنية بدقة عالية تتجلى جماليات تناظرها وإتقان عقدها عند التأمل عن قرب.',
        },
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: {
          fa: 'فرش ریزبافت و جزئیات گره ابریشم',
          en: 'Fine Persian knotwork silk detail',
          ar: 'تفاصيل العقد الدقيقة لسجادة حرير',
        },
        tone: 'charcoal',
        ctaLabel: {
          fa: 'مشاهده جزئیات مجموعه',
          en: 'View collection details',
          ar: 'عرض تفاصيل المجموعة',
        },
        targetUrl: '',
        plannedFields: [
          {
            fa: 'مستندات تراکم و ساختار گره',
            en: 'Documented knot structure and density',
            ar: 'توثيق كثافة وبنية العقد',
          },
          {
            fa: 'تصاویر با وضوح بالا از روی و پشت فرش',
            en: 'High-resolution front and reverse weave captures',
            ar: 'صور عالية الدقة للوجه والظهر',
          },
        ],
        sortOrder: 5,
        enabled: true,
      },
    ],
  },
  criteria: {
    enabled: true,
    kicker: {
      fa: 'اصالت و فلسفه انتخاب',
      en: 'Craftsmanship & selection',
      ar: 'الأصالة وفلسفة الاختيار',
    },
    heading: {
      fa: 'آنچه یک فرش اصیل را ماندگار می‌کند',
      en: 'What gives an authentic carpet permanence',
      ar: 'ما الذي يمنح السجادة الأصيلة خلودها',
    },
    intro: {
      fa: 'انتخاب فرش، تصمیمی برای سال‌ها زندگی در یک فضا است. رویکرد ما در آریا کارپت بر آرامش، دقت و شفافیت استوار است.',
      en: 'Choosing a carpet is a decision meant to live quietly within a space for decades. Our approach centers on honesty, proportion, and care.',
      ar: 'اقتناء السجادة قرار يدوم سنوات داخل المساحة. ترتكز رؤيتنا في أريا كاربت على الصدق والتوازن والعناية.',
    },
    items: [
      {
        id: 'criteria-provenance',
        title: {
          fa: 'اصالت مستند و شفافیت کامل',
          en: 'Documented origin and clarity',
          ar: 'أصالة موثقة ووضوح تام',
        },
        summary: {
          fa: 'اعتماد با اغراق ساخته نمی‌شود؛ هر فرش با تصاویر واقعی از روی و پشت بافت، معرفی صادقانه الیاف و گواهی اصالت عرضه می‌شود.',
          en: 'Confidence grows from transparency rather than embellishment—true daylight photography, reverse weave views, and verified material records.',
          ar: 'تُبنى الثقة بالشفافية لا بالمبالغة؛ صور حقيقية للوجه والظهر وتوثيق واضح للألياف وشهادة أصالة لكل قطعة.',
        },
        body: {
          fa: 'هر اثر پیش از نمایش در خانه آریا از نظر سلامت بافت، طبیعی بودن رنگرزی و تطابق ابعاد بررسی و مستندسازی می‌شود.',
          en: 'Every carpet is inspected for weave integrity, dye authenticity, and exact dimensional records prior to listing.',
          ar: 'تُفحص كل قطعة قبل عرضها للتحقق من سلامة النسيج وطبيعية الصباغة ودقة الأبعاد.',
        },
        details: [
          {
            fa: 'ارائه جزئیات روشن از خاستگاه و شیوه بافت',
            en: 'Clear presentation of weaving origin and construction method',
            ar: 'تقديم واضح لمنشأ السجادة وأسلوب حياكتها',
          },
          {
            fa: 'نمایش واقعی بافت در نور طبیعی برای ارزیابی دقیق رنگ',
            en: 'Natural-light imagery prepared for accurate tone evaluation',
            ar: 'عرض الألوان في الضوء الطبيعي لتقييم دقيق',
          },
          {
            fa: 'مشخصات دقیق ابعاد و ترکیب الیاف پیش از نهایی‌کردن انتخاب',
            en: 'Exact dimensions and fiber composition listed prior to acquisition',
            ar: 'بيان المقاسات الدقيقة وتركيب الألياف قبل القرار النهائي',
          },
        ],
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: emptyText(),
        icon: 'shield',
        tone: 'obsidian',
        variant: 'default',
        sortOrder: 0,
        enabled: true,
      },
      {
        id: 'criteria-spatial',
        title: {
          fa: 'هم‌نشینی با معماری و نور فضا',
          en: 'Harmony with space and light',
          ar: 'توازن مع العمارة والضوء',
        },
        summary: {
          fa: 'یک فرش اصیل نه تنها روی زمین قرار می‌گیرد، بلکه نسبت‌ها، گرمای متریال‌ها و آرامش بصری کل فضا را متعادل می‌کند.',
          en: 'An enduring carpet anchors a room, balancing architectural proportions, timber warmth, and shifting daylight across seasons.',
          ar: 'السجادة الأصيلة تمنح الفراغ اتزانه وتجمع بين دفء المواد الطبيعية وهدوء النسب المعمارية.',
        },
        body: {
          fa: 'تیم ما در انتخاب نسبت ابعاد مناسب، تناسب رنگ با سنگ و چوب و چیدمان در فضاهای روشن یا رسمی همراه شما است.',
          en: 'We help calibrate carpet scale, tonal warmth, and placement alongside stone, oak, and natural daylight.',
          ar: 'نرافقكم في اختيار المقاس المناسب وتنسيق الألوان مع الحجر والخشب وضوء النهار.',
        },
        details: [
          {
            fa: 'دسته‌بندی‌شده بر پایه سبک کلاسیک، معاصر و کلکسیونی',
            en: 'Organized across classical, contemporary, and collector lineages',
            ar: 'تصنيف واضح بين الكلاسيكي والمعاصر والمقتنيات',
          },
          {
            fa: 'ارائه ابعاد به دو واحد سانتی‌متر و فوت برای سهولت مقایسه',
            en: 'Dual centimeter and foot measurements for global clarity',
            ar: 'توفير الأبعاد بالسنتيمتر والقدم لسهولة المقارنة',
          },
          {
            fa: 'توصیه‌های دقیق برای هماهنگی با سنگ، چوب و مبلمان',
            en: 'Practical considerations for stone, oak, and calm upholstery',
            ar: 'إرشادات للتنسيق مع الحجر والخشب والأثاث الهادئ',
          },
        ],
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: emptyText(),
        icon: 'layers',
        tone: 'sand',
        variant: 'default',
        sortOrder: 1,
        enabled: true,
      },
      {
        id: 'criteria-export',
        title: {
          fa: 'ارسال امن و بسته‌بندی حرفه‌ای',
          en: 'Careful wrapping and transit',
          ar: 'تغليف متقن وشحن آمن',
        },
        summary: {
          fa: 'حفظ سلامت بافت در مسیر ارسال اهمیت ویژه دارد. هر اثر پس از بازرسی نهایی با بسته‌بندی مقاوم و استاندارد آماده تحویل می‌شود.',
          en: 'Protecting fine wool and silk in transit matters as much as selection. Every piece is prepared with archival-grade packing after inspection.',
          ar: 'سلامة النسيج أثناء النقل لا تقل أهمية عن جودة الاختيار؛ لذلك تُجهّز كل قطعة بتغليف محافظ بعد الفحص النهائي.',
        },
        body: {
          fa: 'بسته‌بندی چندلایه مقاوم در برابر رطوبت و فشار برای ارسال داخلی و بین‌المللی در نظر گرفته می‌شود.',
          en: 'Multi-layer moisture-resistant archival wrapping safeguards rugs across domestic and international shipping.',
          ar: 'تغليف متعدد الطبقات مقاوم للرطوبة لحماية السجاد أثناء الشحن المحلي والدولي.',
        },
        details: [
          {
            fa: 'بسته‌بندی محافظتی متناسب با الیاف پشم و ابریشم',
            en: 'Protective wrapping suited to natural wool and silk fibers',
            ar: 'تغليف مناسب لحماية ألياف الصوف والحرير الطبيعي',
          },
          {
            fa: 'آمادگی برای هماهنگی ارسال داخلی و برون‌مرزی',
            en: 'Structured readiness for domestic and international shipping',
            ar: 'جاهزية كاملة لتنسيق الشحن المحلي والدولي',
          },
          {
            fa: 'ارائه راهنمای نگهداری و مراقبت بلندمدت همراه اثر',
            en: 'Conservation and care guidance included with every piece',
            ar: 'إرشادات العناية والحفظ المرفقة بكل قطعة',
          },
        ],
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: emptyText(),
        icon: 'package',
        tone: 'charcoal',
        variant: 'default',
        sortOrder: 2,
        enabled: true,
      },
      {
        id: 'criteria-concierge',
        title: {
          fa: 'انتخاب آرام و مشاوره اختصاصی',
          en: 'Unrushed, considered selection',
          ar: 'اختيار هادئ واستشارة مخصصة',
        },
        summary: {
          fa: 'آثار ماندگار نیازمند تصمیم‌گیری بدون عجله هستند. در آریا کارپت به‌جای شلوغی‌های تبلیغاتی، تجربه‌ای ساده و متمرکز در اختیار شما است.',
          en: 'Enduring works deserve calm consideration rather than promotional urgency. Every screen stays quiet, focused, and easy to navigate.',
          ar: 'تستحق الأعمال الخالدة وقتاً وهدوءاً في الاختيار بعيداً عن صخب العروض؛ لذا صُممت تجربتنا بوضوح وبساطة.',
        },
        body: {
          fa: 'ارتباط مستقیم با مشاوران متخصص برای بررسی آثار تک‌نسخه و پروژه‌های معماری فراهم است.',
          en: 'Direct consultation with ARIA CARPET specialists is available for singular works and architectural briefs.',
          ar: 'استشارة مباشرة مع خبراء أريا كاربت للقطع الفريدة والمشاريع المعمارية.',
        },
        details: [
          {
            fa: 'محیطی آرام و بدون تبلیغات مزاحم یا شمارشگرهای مصنوعی',
            en: 'Free from distracting popups or artificial urgency timers',
            ar: 'واجهة هادئة خالية من النوافذ المزعجة أو العدادات المصطنعة',
          },
          {
            fa: 'توجه ویژه به آثار تک‌نسخه و نیازهای خاص پروژه‌های معماری',
            en: 'Attentive structure for unique pieces and interior projects',
            ar: 'عناية خاصة بالقطع الفريدة ومشاريع التصميم الداخلي',
          },
          {
            fa: 'دسترسی یکپارچه به اطلاعات در موبایل، تبلت و دسکتاپ',
            en: 'Composed reading experience on desktop, tablet, and mobile',
            ar: 'تجربة متناسقة عبر الهاتف والجهاز اللوحي والحاسوب',
          },
        ],
        imageUrl: '',
        imageStoragePath: '',
        imageAlt: emptyText(),
        icon: 'compass',
        tone: 'umber',
        variant: 'default',
        sortOrder: 3,
        enabled: true,
      },
    ],
  },
};

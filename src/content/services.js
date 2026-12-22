// What each service is for, in the visitor's terms: the problem it solves, the
// result, and what the client receives. The services themselves (title, short
// description, technologies) stay in the admin panel; this adds the parts the
// backend has no fields for, keyed by the same title matcher that picks each
// service's drawing (components/illustrations/serviceKinds.js).
//
// Every deliverable and answer below restates what the service's own stored
// description already says — no durations, prices, guarantees or figures. The
// owner should review the wording; anything the business does not actually do
// is to be removed here, not softened.
//
// Plain data with no imports, so the build (scripts/seo-build.mjs) reads it to
// write each service's page for crawlers.

// The three tracks the nine services fall into, in display order.
export const TRACKS = [
  {
    key: 'software',
    ar: 'برمجيات',
    en: 'Software',
    pitchAr: 'أنظمة ومواقع وتطبيقات تُدار بها أعمالك اليومية.',
    pitchEn: 'Systems, websites and apps your daily work runs on.',
  },
  {
    key: 'networks',
    ar: 'شبكات وأمن',
    en: 'Networks & security',
    pitchAr: 'البنية التي تعمل عليها أنظمتك: الشبكة، والاتصال الداخلي، والمراقبة، والحماية.',
    pitchEn: 'What your systems run on: the network, internal calls, surveillance and protection.',
  },
  {
    key: 'creative',
    ar: 'تصميم ومحتوى',
    en: 'Design & content',
    pitchAr: 'واجهات يسهل استخدامها، ومحتوى يعرّف الناس بخدماتك.',
    pitchEn: 'Interfaces that are easy to use, and content that tells people what you offer.',
  },
];

// One entry per service kind. `slug` is the page's address (/services/<slug>)
// and must not change once published — links to it would break.
export const SERVICE_CONTENT = {
  web: {
    slug: 'web-systems',
    track: 'software',
    problemAr: 'عمل يُدار بالأوراق وجداول متفرقة، فتضيع البيانات ويصعب معرفة ما يحدث.',
    problemEn: 'Work run on paper and scattered spreadsheets, so data gets lost and nobody has the full picture.',
    outcomeAr: 'نظام ويب مخصّص لطريقة عملك، تديره من لوحة تحكم واحدة.',
    outcomeEn: 'A web system built around how you work, run from one dashboard.',
    deliverables: [
      { ar: 'نظام أو موقع ويب مبني لاحتياجك', en: 'A web system or website built for your needs' },
      { ar: 'لوحة تحكم لإدارة البيانات والمحتوى', en: 'A dashboard to manage your data and content' },
      { ar: 'تشغيل على الإنترنت (سحابي)', en: 'Runs online, in the cloud' },
    ],
    faq: [
      {
        qAr: 'هل يأتي النظام مع لوحة تحكم؟', qEn: 'Does the system come with a dashboard?',
        aAr: 'نعم، كل نظام ويب نبنيه يأتي مع لوحة تحكم تدير منها البيانات والمحتوى.',
        aEn: 'Yes. Every web system we build comes with a dashboard to manage its data and content.',
      },
    ],
  },
  mobile: {
    slug: 'mobile-apps',
    track: 'software',
    problemAr: 'عملاؤك على هواتفهم، وخدمتك لا تصل إليهم هناك.',
    problemEn: 'Your customers live on their phones, and your service is not there.',
    outcomeAr: 'تطبيق سريع وسهل الاستخدام على أندرويد وiOS.',
    outcomeEn: 'A fast, easy-to-use app on Android and iOS.',
    deliverables: [
      { ar: 'تطبيق لأندرويد وiOS', en: 'An app for Android and iOS' },
      { ar: 'تصميم الواجهات وتجربة الاستخدام', en: 'Interface and user-experience design' },
      { ar: 'ربط التطبيق بنظامك وبياناتك', en: 'The app connected to your system and data' },
    ],
    faq: [
      {
        qAr: 'هل تبنون للمنصتين معًا؟', qEn: 'Do you build for both platforms?',
        aAr: 'نعم، نبني التطبيق لأندرويد وiOS.',
        aEn: 'Yes, we build the app for both Android and iOS.',
      },
    ],
  },
  design: {
    slug: 'ui-ux-design',
    track: 'creative',
    problemAr: 'نظام أو تطبيق يعمل، لكن المستخدمين يتوهون فيه أو يتركونه.',
    problemEn: 'A system or app that works, but users get lost in it or give up.',
    outcomeAr: 'واجهات واضحة يفهمها المستخدم من أول مرة.',
    outcomeEn: 'Clear interfaces users understand the first time.',
    deliverables: [
      { ar: 'تصميم شاشات الموقع أو التطبيق', en: 'Screen designs for the website or app' },
      { ar: 'تسهيل استخدام الأنظمة والمنصات القائمة', en: 'Existing systems and platforms made easier to use' },
    ],
    faq: [],
  },
  security: {
    slug: 'network-security',
    track: 'networks',
    problemAr: 'شبكة وخوادم تعمل دون حماية كافية، وبيانات تنتقل دون تأمين.',
    problemEn: 'A network and servers running without enough protection, and data moving unsecured.',
    outcomeAr: 'شبكة وخوادم مُعدّة ومحمية، ونقل بيانات آمن.',
    outcomeEn: 'A configured, protected network and servers, and secure data transfer.',
    deliverables: [
      { ar: 'تصميم الشبكة وإدارتها', en: 'Network design and management' },
      { ar: 'إعداد الخوادم', en: 'Server setup' },
      { ar: 'حماية من الثغرات وتأمين نقل البيانات', en: 'Protection against vulnerabilities and secure data transfer' },
    ],
    faq: [],
  },
  infra: {
    slug: 'network-infrastructure',
    track: 'networks',
    problemAr: 'مكتب أو مبنى جديد بلا شبكة، أو شبكة قديمة لا يعرف أحد أين تمر كابلاتها.',
    problemEn: 'A new office or building with no network, or an old one nobody can trace.',
    outcomeAr: 'شبكة مؤسَّسة من الصفر، كل نقطة فيها مرقّمة وموثّقة لتسهيل الصيانة.',
    outcomeEn: 'A network built from the ground up, every point numbered and documented for easy maintenance.',
    deliverables: [
      { ar: 'تمديد كابلات UTP والألياف الضوئية', en: 'UTP and fibre-optic cabling' },
      { ar: 'تركيب خزائن الشبكة والسويتشات', en: 'Network cabinets and switches installed' },
      { ar: 'إعداد راوترات MikroTik', en: 'MikroTik routers configured' },
      { ar: 'ترقيم كل نقطة وتوثيقها', en: 'Every point numbered and documented' },
    ],
    faq: [
      {
        qAr: 'هل تشمل الخدمة الألياف الضوئية؟', qEn: 'Does it include fibre optics?',
        aAr: 'نعم، نمدّ كابلات UTP والألياف الضوئية، ونركّب الخزائن والسويتشات.',
        aEn: 'Yes. We lay UTP and fibre-optic cabling, and install the cabinets and switches.',
      },
    ],
  },
  voip: {
    slug: 'ip-pbx',
    track: 'networks',
    problemAr: 'مكاتب وفروع تتواصل بالجوال الشخصي، ومكالمات تضيع بين الموظفين.',
    problemEn: 'Offices and branches calling on personal mobiles, and calls lost between staff.',
    outcomeAr: 'بدالة شبكية تربط مكاتبك وفروعك، وتوجّه كل مكالمة إلى الشخص المناسب.',
    outcomeEn: 'An IP phone system linking your offices and branches, routing each call to the right person.',
    deliverables: [
      { ar: 'نظام اتصال داخلي (VoIP) يربط المكاتب والفروع', en: 'An internal VoIP system linking offices and branches' },
      { ar: 'برمجة التحويلات الداخلية', en: 'Internal extensions configured' },
      { ar: 'توجيه المكالمات وخاصية التتبع (Follow-me)', en: 'Call routing and follow-me' },
    ],
    faq: [
      {
        qAr: 'هل يمكن ربط أكثر من فرع؟', qEn: 'Can more than one branch be connected?',
        aAr: 'نعم، البدالة الشبكية تربط المكاتب والفروع في نظام اتصال داخلي واحد.',
        aEn: 'Yes. The IP phone system links offices and branches into one internal network.',
      },
    ],
  },
  cctv: {
    slug: 'cctv',
    track: 'networks',
    problemAr: 'لا ترى ما يحدث في منشأتك حين لا تكون فيها.',
    problemEn: 'You cannot see what happens at your premises when you are not there.',
    outcomeAr: 'كاميرات شبكية بتسجيل مركزي، تتابعها عن بُعد.',
    outcomeEn: 'IP cameras with central recording, watched remotely.',
    deliverables: [
      { ar: 'تركيب كاميرات المراقبة الشبكية وبرمجتها', en: 'IP cameras installed and configured' },
      { ar: 'نظام تسجيل مركزي', en: 'A central recording system' },
      { ar: 'تأمين كلمات المرور', en: 'Passwords secured' },
      { ar: 'المتابعة عن بُعد', en: 'Remote viewing' },
    ],
    faq: [
      {
        qAr: 'هل أستطيع متابعة الكاميرات من خارج المنشأة؟', qEn: 'Can I watch the cameras from elsewhere?',
        aAr: 'نعم، نُعدّ النظام للمتابعة عن بُعد، مع تأمين كلمات المرور.',
        aEn: 'Yes. We set the system up for remote viewing, with secured passwords.',
      },
    ],
  },
  social: {
    slug: 'social-media',
    track: 'creative',
    problemAr: 'حسابات لنشاطك لا يُنشر فيها بانتظام، ولا تعرف ماذا تحقق.',
    problemEn: 'Accounts for your business that are not posted to regularly, with no idea what they achieve.',
    outcomeAr: 'حسابات تُدار بخطة، من التخطيط إلى النشر، مع تقارير دورية.',
    outcomeEn: 'Accounts run to a plan, from planning to posting, with periodic reports.',
    deliverables: [
      { ar: 'خطة محتوى شهرية', en: 'A monthly content plan' },
      { ar: 'تصاميم ومنشورات منتظمة', en: 'Regular designs and posts' },
      { ar: 'متابعة التفاعل', en: 'Engagement handled' },
      { ar: 'تقارير أداء دورية', en: 'Periodic performance reports' },
    ],
    faq: [
      {
        qAr: 'ماذا تشمل إدارة الحسابات؟', qEn: 'What does account management include?',
        aAr: 'خطة محتوى شهرية، وتصاميم ومنشورات منتظمة، ومتابعة التفاعل، وتقارير أداء دورية.',
        aEn: 'A monthly content plan, regular designs and posts, engagement, and periodic performance reports.',
      },
    ],
  },
  motion: {
    slug: 'posters-motion',
    track: 'creative',
    problemAr: 'خدمات يصعب شرحها بالكلام، وإعلانات لا تلفت الانتباه.',
    problemEn: 'Services that are hard to explain in words, and ads that go unnoticed.',
    outcomeAr: 'بوسترات وفيديوهات موشن تشرح خدماتك بهوية متّسقة مع علامتك.',
    outcomeEn: 'Posters and motion videos that explain your services, consistent with your brand.',
    deliverables: [
      { ar: 'بوسترات وإعلانات ثابتة', en: 'Static posters and ads' },
      { ar: 'إعلانات متحركة', en: 'Animated ads' },
      { ar: 'فيديوهات موشن جرافيك', en: 'Motion-graphics videos' },
    ],
    faq: [],
  },
};

// Asked of every service; the answers hold for all of them.
export const SHARED_FAQ = [
  {
    qAr: 'كيف أبدأ؟', qEn: 'How do I start?',
    aAr: 'أرسل لنا وصفًا مختصرًا لما تحتاجه عبر نموذج التواصل أو واتساب، ونتواصل معك لنفهم التفاصيل.',
    aEn: 'Send us a short description of what you need through the contact form or WhatsApp, and we will get back to you to go through the details.',
  },
  {
    qAr: 'هل تعملون خارج المكلا؟', qEn: 'Do you work outside Mukalla?',
    aAr: 'نعم، فريقنا في المكلا ونخدم عملاء في اليمن والخليج.',
    aEn: 'Yes. Our team is in Mukalla, and we serve clients across Yemen and the Gulf.',
  },
];

export const trackOf = (kind) => SERVICE_CONTENT[kind]?.track ?? null;
export const kindForSlug = (slug) => Object.keys(SERVICE_CONTENT).find(k => SERVICE_CONTENT[k].slug === slug) ?? null;

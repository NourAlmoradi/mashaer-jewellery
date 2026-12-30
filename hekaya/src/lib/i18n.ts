// Re-exported from the single source of truth in @/types rather than declared
// twice (L3). Kept as a named export so the many `from "@/lib/i18n"` imports
// keep working.
import type { Locale } from "@/types";
export type { Locale };

export const birthstoneMonths = [
  {
    month: { ar: "يناير", en: "January" },
    name: { ar: "الغارنت", en: "Garnet" },
    description: { ar: "أحمر داكن، كحبّة رمان تحت ضوء الشتاء.", en: "A deep winter red, like a pomegranate seed held to the light." },
    story: { ar: "دفء الأحمر في هدية لأول شتاء معًا.", en: "A deep red keepsake for your first winter together." },
  },
  {
    month: { ar: "فبراير", en: "February" },
    name: { ar: "الجمشت", en: "Amethyst" },
    description: { ar: "قطرة بنفسجية تلتقط آخر ضوء من المساء.", en: "A violet drop that catches the last light of evening." },
    story: { ar: "قطرة بنفسجية تذكّرك بأوّل ابتسامة.", en: "A violet drop to remember that very first smile." },
  },
  {
    month: { ar: "مارس", en: "March" },
    name: { ar: "الأكوامارين", en: "Aquamarine" },
    description: { ar: "أزرق صافٍ يشبه الماء حين تلامسه شمس الصباح.", en: "Clear blue, like water touched by the morning sun." },
    story: { ar: "بلون البحر، ذكرى لأول مرة لامست قدماه الماء.", en: "Sea blue for the first time those little toes touched the water." },
  },
  {
    month: { ar: "أبريل", en: "April" },
    name: { ar: "الألماس", en: "Diamond" },
    description: { ar: "ومضة ضوء تتغيّر مع كلّ حركة صغيرة.", en: "A flash of light that shifts with every little movement." },
    story: { ar: "بريق صغير يشبه لمعة عينيها حين تضحك.", en: "A little sparkle, like the light in her eyes when she laughs." },
  },
  {
    month: { ar: "مايو", en: "May" },
    name: { ar: "الزمرّد", en: "Emerald" },
    description: { ar: "أخضر عميق، بلون أوّل ورقة تتفتّح في الربيع.", en: "A deep green that recalls the first unfurling leaf of spring." },
    story: { ar: "هدية لمولود مايو بلون أوّل أوراق الربيع.", en: "A gift for a May baby, as green as the first leaves of spring." },
  },
  {
    month: { ar: "يونيو", en: "June" },
    name: { ar: "اللؤلؤ", en: "Pearl" },
    description: { ar: "بريق ناعم يشبه ضوء القمر على صفحة الماء.", en: "A soft glow, like moonlight on still water." },
    story: { ar: "لؤلؤة ناعمة لذكرى أوّل ليلة في البيت.", en: "A softly glowing pearl for that first night at home." },
  },
  {
    month: { ar: "يوليو", en: "July" },
    name: { ar: "الياقوت الأحمر", en: "Ruby" },
    description: { ar: "أحمر دافئ، كخدّين تورّدا بعد أول ضحكة.", en: "A warm red, like cheeks flushed after a first laugh." },
    story: { ar: "أحمر دافئ كخدّين تورّدا بعد أوّل ضحكة.", en: "Warm red, like cheeks flushed after a first laugh." },
  },
  {
    month: { ar: "أغسطس", en: "August" },
    name: { ar: "الزبرجد", en: "Peridot" },
    description: { ar: "أخضر ذهبي، كضوء الصيف بين أوراق الشجر.", en: "Golden green, like summer light filtering through leaves." },
    story: { ar: "لون الصيف في قطعة تروي حكاية خطواتها الأولى.", en: "A touch of summer to remember her very first steps." },
  },
  {
    month: { ar: "سبتمبر", en: "September" },
    name: { ar: "الياقوت الأزرق", en: "Sapphire" },
    description: { ar: "أزرق ملكي، بلون السماء قبل ظهور أول نجمة.", en: "Royal blue, the colour of the sky just before the first star." },
    story: { ar: "زرقة المساء لذكرى أوّل أغنية قبل النوم.", en: "Evening blue for the first lullaby you sang together." },
  },
  {
    month: { ar: "أكتوبر", en: "October" },
    name: { ar: "التورمالين الوردي", en: "Pink Tourmaline" },
    description: { ar: "ورديّ رقيق يحمل دفء أوّل عناق.", en: "A gentle pink with the warmth of a first embrace." },
    story: { ar: "ورديّ رقيق يحمل دفء أوّل عناق.", en: "A gentle pink with the warmth of a first embrace." },
  },
  {
    month: { ar: "نوفمبر", en: "November" },
    name: { ar: "السترين", en: "Citrine" },
    description: { ar: "ذهبيّ يختزن دفء شمس الخريف.", en: "Honey gold that holds the warmth of the autumn sun." },
    story: { ar: "لون العسل في هدية لذكرى أول شمعة.", en: "Honey gold to remember that first birthday candle." },
  },
  {
    month: { ar: "ديسمبر", en: "December" },
    name: { ar: "الفيروز", en: "Turquoise" },
    description: { ar: "أزرق مخضرّ ترسم فيه العروق خريطة صغيرة.", en: "A blue-green stone traced with its own tiny map." },
    story: { ar: "قطعة بلون البحر، تُنقش عليها حروف اسمه.", en: "A sea-blue keepsake with room for his initials." },
  },
] as const;

export const translations = {
  birthstone_collections: { ar: "مجموعات الميلاد", en: "Birthstone collections" },
  birthstone_maison: { ar: "دار الأحجار", en: "The Gemstone Maison" },
  birthstone_month: { ar: "حجر شهر", en: "Birthstone of" },
  birthstone_hint: { ar: "اسحب لاختيار شهرك", en: "Drag to your month" },
  birthstone_prev: { ar: "الشهر السابق", en: "Previous month" },
  birthstone_next: { ar: "الشهر التالي", en: "Next month" },
  birthstone_assignment: { ar: "شهر الميلاد", en: "Birth month" },
  birthstone_regular: { ar: "مجموعة عادية", en: "Standard collection" },
  birthstone_close: { ar: "إغلاق المعاينة", en: "Close preview" },
  // Admin → Collections → birth months
  birthstone_admin_tab: { ar: "أشهر الميلاد", en: "Birth months" },
  birthstone_admin_help: {
    ar: "العين تُظهر الشهر للزبائن أو تُخفيه، والقلم يعدّل اسمه وجمله وصورته. لإضافة منتجات إلى شهر، احفظه من القلم أولًا، ثم اختره في خانة «المجموعة» داخل المنتج.",
    en: "The eye shows or hides a month, and the pencil edits its name, sentences and photo. To add products to a month, save it from the pencil first, then choose it under “Collection” in the product.",
  },
  birthstone_admin_hint: {
    ar: "الصورة لبطاقة الشهر في الرئيسية وصفحة المجموعات. أما مشهد الأحجار المتحرّك في الرئيسية فيعرض دائمًا صورة الحجر نفسه.",
    en: "The photo is for the month's card on the homepage and the Collections page. The moving gemstone scene on the homepage always shows the gemstone itself.",
  },
  birthstone_shown: { ar: "شهرًا ظاهرة للزبائن", en: "months visible to customers" },
  birthstone_hidden: { ar: "مخفي", en: "Hidden" },
  birthstone_show: { ar: "إظهار", en: "Show" },
  birthstone_hide: { ar: "إخفاء", en: "Hide" },
  birthstone_edit: { ar: "تعديل شهر", en: "Edit" },
  birthstone_card_line: { ar: "جملة البطاقة", en: "Card sentence" },
  birthstone_home_line: { ar: "جملة الرئيسية", en: "Homepage sentence" },
  birthstone_no_products: {
    ar: "بلا منتجات نشطة، فيجد الزبائن صفحته فارغة",
    en: "No active products, so customers find its page empty",
  },
  birthstone_visible: { ar: "ظاهر للزبائن", en: "Visible to customers" },
  birthstone_visible_help: {
    ar: "في الرئيسية وصفحة المجموعات. إخفاؤه لا يُخفي منتجاته من المتجر.",
    en: "On the homepage and the Collections page. Hiding it keeps its products in the shop.",
  },
  birthstone_delete_note: {
    ar: "يبقى الشهر نفسه ظاهرًا للزبائن بصورته الأصلية. لإخفائه استخدم العين.",
    en: "The month itself stays visible to customers with its original photo. Use the eye to hide it.",
  },
  // Common
  brand: { ar: "مشاعر", en: "Mashaer" },
  brandFull: { ar: "مجوهرات مشاعر", en: "Mashaer Jewellery" },
  tagline: {
    ar: "بعض المشاعر تستحق الخلود",
    en: "Some Feelings Deserve Eternity",
  },

  // Nav
  nav_home: { ar: "الرئيسية", en: "Home" },
  nav_shop: { ar: "المتجر", en: "Shop" },
  nav_bespoke: { ar: "صمّم قطعتك", en: "Create Your Own" },
  nav_collections: { ar: "المجموعات", en: "Collections" },
  nav_qr: { ar: "ذكرى QR", en: "QR Memory" },
  nav_about: { ar: "عن مشاعر", en: "About" },
  nav_contact: { ar: "تواصل معنا", en: "Contact" },
  nav_account: { ar: "حسابي", en: "Account" },
  nav_admin: { ar: "لوحة التحكم", en: "Admin" },
  nav_cart: { ar: "السلة", en: "Cart" },
  nav_search: { ar: "بحث", en: "Search" },
  nav_menu: { ar: "القائمة", en: "Menu" },

  // Homepage
  home_hero_eyebrow: {
    ar: "مجوهرات للصغار، بمعنى أكبر",
    en: "Little treasures. Lasting meaning.",
  },
  home_hero1_title_a: { ar: "قطعة صغيرة.", en: "A small treasure." },
  home_hero1_title_b: { ar: "كبيرة المعنى.", en: "A world of meaning." },
  home_hero1_desc: {
    ar: "مجوهرات رقيقة للصغار، ترافق لحظاتهم الأولى وتحمل مشاعر من أهداها.",
    en: "Delicate jewellery for little ones, part of their first milestones and your most thoughtful gifts.",
  },
  home_hero2_title_a: { ar: "هدية تحمل", en: "A gift with" },
  home_hero2_title_b: { ar: "قطعةً من قلبك.", en: "a little of your heart." },
  home_hero2_desc: {
    ar: "أضيفي إلى القطعة المؤهلة صورًا ورسالة شخصية عبر بطاقة الذكرى الرقمية، لتصبح الهدية أقرب إلى القلب.",
    en: "Add photos and a personal message to an eligible piece through its digital memory card, for an even more meaningful gift.",
  },
  home_hero3_title_a: { ar: "لأوّل فرحة.", en: "For every first." },
  home_hero3_title_b: { ar: "ولكل ما بعدها.", en: "And all that follows." },
  home_hero3_desc: {
    ar: "تفاصيل رقيقة تليق بالصغار، وباللحظات التي نحب أن نتذكرها.",
    en: "Delicate details for little ones and the moments you love to remember.",
  },
  home_shop: { ar: "اكتشفي المجوهرات", en: "Explore Jewellery" },
  home_about: { ar: "تعرّفي على مشاعر", en: "Meet Mashaer" },
  home_discover_memory: { ar: "اكتشفي الذكرى الرقمية", en: "Discover the Memory" },
  home_slide1_label: { ar: "المجوهرات", en: "Jewellery" },
  home_slide2_label: { ar: "فن الإهداء", en: "The Art of Giving" },
  home_slide3_label: { ar: "لحظاتهم الأولى", en: "First Milestones" },
  home_slider_navigation: { ar: "مشاهد مشاعر", en: "Mashaer highlights" },
  home_hero_image1_alt: {
    ar: "شعار مجوهرات مشاعر الذهبي على خلفية وردية هادئة",
    en: "Gold Mashaer Jewellery logo on a soft blush background",
  },
  home_hero_image2_alt: {
    ar: "مجموعة قلادات ذهبية رقيقة على قماش الكتان",
    en: "A delicate gold necklace collection on linen",
  },
  home_hero_image3_alt: {
    ar: "طفلة ترتدي قلادة بتصميم فراشة",
    en: "A child wearing a butterfly necklace",
  },
  home_qr_image_alt: {
    ar: "تغليف هدايا مشاعر مع بطاقة الذكرى الرقمية",
    en: "Mashaer gift packaging with a digital memory card",
  },
  home_quality_title: { ar: "عناية في التفاصيل", en: "Thoughtful Details" },
  home_quality_desc: {
    ar: "قطع رقيقة تجمع جمال التصميم وقيمة الهدية.",
    en: "Delicate pieces that bring beauty and meaning to your gift.",
  },
  home_memory_title: { ar: "ذكرى ترافق الهدية", en: "A Memory with Your Gift" },
  home_memory_desc: {
    ar: "صورك ورسالتك، مع كل قطعة مؤهلة للذكرى الرقمية.",
    en: "Your photos and message, with every piece eligible for a digital memory.",
  },
  home_collections_eyebrow: { ar: "عالم مشاعر", en: "The World of Mashaer" },
  home_collections_title: { ar: "مجموعاتنا", en: "The Collections" },
  home_collections_desc: {
    ar: "اختاري ما يشبهها، وما يليق باللحظة.",
    en: "Find the piece that feels like them, for a moment that matters.",
  },
  home_featured_eyebrow: { ar: "اختيارات مشاعر", en: "The Mashaer Edit" },
  home_featured_title: { ar: "قطع تستحق أن تُهدى", en: "Made for Meaningful Gifts" },
  home_featured_desc: {
    ar: "تفاصيل رقيقة، لهدية تعبّر عن الكثير.",
    en: "Delicate details. Thoughtful gifts.",
  },
  home_qr_eyebrow: { ar: "الذكرى الرقمية", en: "The Digital Memory" },
  home_qr_title: { ar: "قطعة تُهدى. وذكرى تُحفظ.", en: "A piece to give. A memory to keep." },
  home_qr_desc: {
    ar: "مع القطع المؤهلة، تتيح لك بطاقة الذكرى إضافة صور ورسالة شخصية، لتروي الهدية حكايتك بطريقتك.",
    en: "With eligible pieces, a memory card lets you add photos and a personal message, so your gift tells your story.",
  },
  home_qr_step1_title: { ar: "امسحي البطاقة", en: "Scan the Card" },
  home_qr_step1_desc: {
    ar: "ابدئي من رمز QR المرفق بالقطعة المؤهلة.",
    en: "Start with the QR card included with your eligible piece.",
  },
  home_qr_step2_title: { ar: "أضيفي لحظتك", en: "Add Your Moment" },
  home_qr_step2_desc: { ar: "اختاري صورك واكتبي رسالة من القلب.", en: "Choose your photos and write a message from the heart." },
  home_qr_step3_title: { ar: "احفظي الذكرى", en: "Keep the Memory" },
  home_qr_step3_desc: { ar: "ارجعي إليها عبر البطاقة ورمزك الخاص.", en: "Return to it through the card and your private PIN." },
  home_qr_cta: { ar: "تعرّفي على التجربة", en: "Discover the Experience" },
  home_qr_card_title: { ar: "مساحة لرسالتك", en: "A Place for Your Words" },
  home_qr_card_desc: {
    ar: "صورك وكلماتك، في ذكرى ترافق الهدية.",
    en: "Your photos and words, in a memory that stays with the gift.",
  },
  home_qr_card_label: { ar: "بطاقة الذكرى", en: "The memory card" },
  home_story_eyebrow: { ar: "حكاية مشاعر", en: "The Mashaer Story" },
  home_story_title: { ar: "تبدأ بقطعة. وتبقى حكاية.", en: "A little piece. A lasting story." },
  home_story_text: {
    ar: "في مشاعر، نرى في مجوهرات الصغار أكثر من زينة. نراها هدية تحمل محبة، وترافق لحظة نحب أن نتذكرها.",
    en: "At Mashaer, children's jewellery carries more than beauty. It holds the love behind a gift and the memory of a moment worth keeping.",
  },
  home_value1: { ar: "هدايا بمعنى", en: "Meaningful Gifts" },
  home_value2: { ar: "تفاصيل رقيقة", en: "Delicate Details" },
  home_value3: { ar: "ذكريات قريبة", en: "Cherished Memories" },
  home_cta_eyebrow: { ar: "من القلب", en: "From the Heart" },
  home_cta_title: { ar: "اختاري ما يعبّر عن مشاعرك.", en: "Find a little piece of your heart." },
  home_cta_desc: { ar: "هدية صغيرة، تحمل الكثير من الحب.", en: "A little gift with so much love." },

  // Hero
  hero_eyebrow: {
    ar: "مجوهرات الأطفال الفاخرة",
    en: "Premium Children's Jewellery",
  },
  hero_title: { ar: "كل قطعة… تحمل مشاعر", en: "Every Piece Holds a Feeling" },
  hero_subtitle: {
    ar: "مجوهرات مصممة بدقة، تحمل ذكرى رقمية محفوظة برمز QR — لتبقى لحظاتكم خالدة، تُلبس وتُورث.",
    en: "Crafted jewellery with a private QR memory keepsake — for moments worth keeping forever, worn today and inherited tomorrow.",
  },
  hero_cta_shop: { ar: "تسوق المجموعة", en: "Shop the Collection" },
  hero_cta_learn: { ar: "اكتشف ذكرى QR", en: "Discover QR Memory" },

  // Hero slides (3 auto-rotating)
  hero_slide1_eyebrow: { ar: "رؤيتنا", en: "Our Vision" },
  hero_slide1_title_a: { ar: "فخامةٌ", en: "Luxury" },
  hero_slide1_title_b: { ar: "تنبض بالمشاعر", en: "That Feels" },
  hero_slide1_sub: {
    ar: "أن نُصبح الدار الأرقى والأعمق إحساسًا في عالم مجوهرات الأطفال بالخليج والعالم العربي.",
    en: "To become the most emotional and luxurious children's jewellery house across the Gulf and the Arab world.",
  },

  hero_slide2_eyebrow: { ar: "إرثٌ يبقى", en: "A Lasting Legacy" },
  hero_slide2_title_a: { ar: "لحظاتٌ عابرة", en: "Fleeting Moments," },
  hero_slide2_title_b: { ar: "تصبح إرثًا", en: "Made Eternal" },
  hero_slide2_sub: {
    ar: "نُحوّل أثمن اللحظات الإنسانية إلى إرثٍ فاخرٍ يُتوارث جيلًا بعد جيل.",
    en: "We transform life's most precious moments into luxurious heirlooms, treasured for generations.",
  },

  hero_slide3_eyebrow: { ar: "لكل طفل", en: "For Every Child" },
  hero_slide3_title_a: { ar: "تُلبَس اليوم", en: "Worn Today," },
  hero_slide3_title_b: { ar: "وتُورَّث غدًا", en: "Inherited Tomorrow" },
  hero_slide3_sub: {
    ar: "كنوزٌ تُصاغ لأحبّ الصغار؛ تُلبَس بحبٍّ وتُورَّث بفخر.",
    en: "Treasures crafted for the little ones — worn with love today, passed down with pride tomorrow.",
  },

  // Trust
  trust_quality: { ar: "خامات أصلية", en: "Authentic Materials" },
  trust_quality_d: { ar: "ذهب معتمد", en: "Certified gold " },
  trust_qr: { ar: "ذكرى QR مجانية", en: "Free QR Memory" },
  trust_qr_d: { ar: "مع كل قطعة مؤهلة", en: "With every eligible piece" },

  // Sections
  collections_title: { ar: "تصفح المجموعات", en: "Browse Collections" },
  collections_sub: {
    ar: "اختاري قطعتك المفضلة من بين تشكيلتنا الفاخرة",
    en: "Find your favourite from our curated edit",
  },
  collections_page_eyebrow: { ar: "عالم مشاعر", en: "The Mashaer Edit" },
  collections_page_title: { ar: "مجموعاتنا", en: "Our Collections" },
  collections_page_sub: {
    ar: "كل مجموعة تروي حكاية — اختاري عالمكِ وابدئي رحلة من القطع التي تستحقّ أن تُورث.",
    en: "Each collection tells a story — pick your world and begin a journey through pieces worth keeping.",
  },
  collection_pieces: { ar: "قطعة", en: "pieces" },
  view_collection: { ar: "استعرضي المجموعة", en: "View Collection" },
  no_collections: { ar: "لا توجد مجموعات بعد", en: "No collections yet" },
  featured_title: { ar: "القطع المميزة", en: "Featured Pieces" },
  featured_sub: {
    ar: "أحدث ما يستحق أن يُهدى ويُورث",
    en: "Newest treasures worth gifting and keeping",
  },
  view_all: { ar: "عرض الكل", en: "View All" },
  previous: { ar: "السابق", en: "Previous" },
  next: { ar: "التالي", en: "Next" },

  qr_section_eyebrow: { ar: "تجربة حصرية", en: "An Exclusive Experience" },
  qr_section_title: {
    ar: "قصة لا تُنسى مع كل قطعة",
    en: "An Unforgettable Story With Every Piece",
  },
  qr_section_desc: {
    ar: "كل قطعة تأتي مع بطاقة QR خاصة. امسحها، وارفعي ٣ صور ورسالة من القلب، لتصنعي ذكرى رقمية محمية بـ PIN تبقى للأبد.",
    en: "Every piece arrives with a private QR card. Scan it, upload up to 3 photos and a message, and craft a PIN-protected digital memory that lasts a lifetime.",
  },
  qr_step1_t: { ar: "امسح الرمز", en: "Scan the Code" },
  qr_step1_d: {
    ar: "بطاقة فاخرة داخل العلبة",
    en: "Premium card inside the box",
  },
  qr_step2_t: { ar: "أنشئ الذكرى", en: "Create the Memory" },
  qr_step2_d: { ar: "صور، عنوان، ورسالة", en: "Photos, title, and message" },
  qr_step3_t: { ar: "احتفظ بها للأبد", en: "Keep It Forever" },
  qr_step3_d: { ar: "محمية بـ PIN خاص", en: "Protected by a private PIN" },
  qr_section_cta: { ar: "اكتشف كيف تعمل", en: "See How It Works" },

  story_title: {
    ar: "قطع تُلبس… وتُورث",
    en: "Worn Today. Inherited Tomorrow.",
  },
  story_text: {
    ar: "لا نصمم للزينة وحدها، بل نحفظ نبضات اللحظات التي تستحقّ الخلود. مشاعر ليست مجوهرات… مشاعر وعدٌ يُلبَس.",
    en: "We don't craft for adornment alone — we craft to preserve the heartbeat of moments worth keeping. Mashaer isn't jewellery. It's a promise you can wear.",
  },
  value_meaning: { ar: "المعنى قبل الشكل", en: "Meaning Over Ornament" },
  value_timeless: { ar: "ذكرى خالدة", en: "Timeless Memory" },
  value_quiet: { ar: "فخامة هادئة", en: "Quiet Luxury" },

  // Product
  add_to_cart: { ar: "أضف إلى السلة", en: "Add to Cart" },
  added_to_cart: { ar: "تمت الإضافة إلى السلة", en: "Added to cart" },
  buy_now: { ar: "اشترِ الآن", en: "Buy Now" },
  qr_eligible: { ar: "مع ذكرى QR", en: "QR Memory Included" },
  size: { ar: "المقاس", en: "Size" },
  material: { ar: "الخامة", en: "Material" },
  quantity: { ar: "الكمية", en: "Quantity" },
  description: { ar: "الوصف", en: "Description" },
  details: { ar: "التفاصيل", en: "Details" },
  shipping_info: { ar: "الشحن", en: "Shipping" },
  related: { ar: "قد يعجبك أيضًا", en: "You May Also Love" },

  // Filters
  filters: { ar: "الفلاتر", en: "Filters" },
  category: { ar: "الفئة", en: "Category" },
  price_range: { ar: "السعر", en: "Price" },
  sort_by: { ar: "ترتيب حسب", en: "Sort by" },
  sort_new: { ar: "الأحدث", en: "Newest" },
  sort_low: { ar: "السعر: من الأقل", en: "Price: Low to High" },
  sort_high: { ar: "السعر: من الأعلى", en: "Price: High to Low" },
  sort_pop: { ar: "الأكثر مبيعًا", en: "Best Sellers" },
  all: { ar: "الكل", en: "All" },
  results: { ar: "نتيجة", en: "results" },
  products_count_label: { ar: "قطعة", en: "pieces" },
  no_results: { ar: "لا توجد نتائج", en: "No results found" },
  clear_filters: { ar: "مسح الفلاتر", en: "Clear filters" },

  // Cart
  cart_title: { ar: "سلة التسوق", en: "Your Cart" },
  cart_empty: { ar: "سلتك فارغة", en: "Your cart is empty" },
  cart_empty_d: {
    ar: "ابدأ التسوق واكتشف القطع التي ستحبها",
    en: "Start exploring pieces you'll love",
  },
  cart_continue: { ar: "تابع التسوق", en: "Continue Shopping" },
  cart_subtotal: { ar: "المجموع الفرعي", en: "Subtotal" },
  cart_shipping: { ar: "الشحن", en: "Shipping" },
  cart_shipping_calc: { ar: "يُحسب عند الدفع", en: "Calculated at checkout" },
  cart_total: { ar: "الإجمالي", en: "Total" },
  cart_checkout: { ar: "إتمام الشراء", en: "Proceed to Checkout" },
  remove: { ar: "حذف", en: "Remove" },

  // Checkout
  checkout_title: { ar: "إتمام الشراء", en: "Checkout" },
  step_shipping: { ar: "الشحن", en: "Shipping" },
  step_review: { ar: "المراجعة", en: "Review" },
  step_payment: { ar: "الدفع", en: "Payment" },
  full_name: { ar: "الاسم الكامل", en: "Full Name" },
  email: { ar: "البريد الإلكتروني", en: "Email" },
  phone: { ar: "رقم الهاتف", en: "Phone Number" },
  address_line: { ar: "العنوان", en: "Address" },
  city: { ar: "المدينة", en: "City" },
  emirate: { ar: "الإمارة", en: "Emirate" },
  postal_code: { ar: "الرمز البريدي (اختياري)", en: "Postal Code (optional)" },
  notes: { ar: "ملاحظات (اختياري)", en: "Notes (optional)" },
  qr_choice: { ar: "خيار ذكرى QR", en: "QR Memory Option" },
  qr_per_order: {
    ar: "بطاقة QR واحدة للطلب كاملاً",
    en: "One QR card for the entire order",
  },
  qr_per_piece: {
    ar: "بطاقة QR لكل قطعة على حدة",
    en: "Separate QR card per piece",
  },
  qr_yes: { ar: "أريد QR", en: "With QR" },
  qr_yes_hint: {
    ar: "مجانًا، ويظهر الرمز فور تأكيد الطلب",
    en: "Free, and shown as soon as the order is confirmed",
  },
  qr_no: { ar: "من غير QR", en: "Without QR" },
  qr_no_hint: {
    ar: "يمكن إضافته مجانًا لاحقًا من صفحة الطلب",
    en: "It can be added later, free, from the order page",
  },
  qr_add_title: { ar: "هذا الطلب من غير QR", en: "This order has no QR" },
  qr_add_desc: {
    ar: "يمكنك إضافة ذاكرة QR مجانًا، لتحفظ صورك ورسالتك مع القطعة.",
    en: "You can add a QR memory for free, to keep your photos and message with the piece.",
  },
  qr_add_free: { ar: "أضف QR مجانًا", en: "Add a free QR" },
  qr_added: { ar: "تمت إضافة QR", en: "QR added" },
  qr_add_failed: {
    ar: "تعذّرت إضافة QR. حاول مرة أخرى.",
    en: "Could not add the QR. Please try again.",
  },
  continue: { ar: "متابعة", en: "Continue" },
  back: { ar: "رجوع", en: "Back" },
  pay_now: { ar: "ادفع الآن", en: "Pay Now" },
  order_summary: { ar: "ملخص الطلب", en: "Order Summary" },
  pay_card: { ar: "بطاقة (Visa / Mastercard)", en: "Card (Visa / Mastercard)" },
  pay_apple: { ar: "Apple Pay", en: "Apple Pay" },
  pay_paypal: { ar: "PayPal", en: "PayPal" },
  pay_mock_note: {
    ar: "هذه نسخة تجريبية — لا يتم خصم أي مبلغ.",
    en: "This is a demo — no real charge will be made.",
  },

  // Confirmation
  order_confirmed: { ar: "تم تأكيد طلبك!", en: "Order Confirmed!" },
  order_confirmed_d: {
    ar: "شكرًا لك. سنرسل تفاصيل الشحن إلى بريدك الإلكتروني قريبًا.",
    en: "Thank you. We'll send shipping details to your email shortly.",
  },
  order_number: { ar: "رقم الطلب", en: "Order Number" },
  order_not_found: { ar: "لم يتم العثور على الطلب", en: "Order not found" },
  view_qr: { ar: "عرض بطاقة QR الخاصة بك", en: "View Your QR Card" },
  back_home: { ar: "العودة للرئيسية", en: "Back to Home" },

  // Memory page
  memory_title: { ar: "ذكرى محفوظة", en: "A Saved Memory" },
  memory_pin_prompt: {
    ar: "أدخل رمز PIN لعرض الذكرى",
    en: "Enter the PIN to view this memory",
  },
  memory_pin: { ar: "رمز PIN المكون من ٤ أرقام", en: "4-digit PIN" },
  unlock: { ar: "فتح", en: "Unlock" },
  wrong_pin: { ar: "رمز PIN غير صحيح", en: "Incorrect PIN" },
  setup_memory_title: { ar: "أنشئ ذكراك", en: "Create Your Memory" },
  setup_memory_d: {
    ar: "ارفع حتى ٣ صور وأضف عنوانًا ورسالة من القلب.",
    en: "Upload up to 3 photos and add a heartfelt title and message.",
  },
  upload_photos: { ar: "ارفع الصور", en: "Upload Photos" },
  memory_title_field: { ar: "عنوان الذكرى", en: "Memory Title" },
  memory_message: { ar: "الرسالة", en: "Message" },
  set_pin: { ar: "اختر رمز PIN (٤ أرقام)", en: "Choose PIN (4 digits)" },
  save_memory: { ar: "حفظ الذكرى", en: "Save Memory" },
  edit_memory: { ar: "تعديل الذكرى", en: "Edit Memory" },
  memory_saved: { ar: "تم حفظ الذكرى بنجاح", en: "Memory saved successfully" },

  // Auth (mocked)
  login: { ar: "تسجيل الدخول", en: "Login" },
  login_demo_note: {
    ar: "نسخة تجريبية — اضغط لتسجيل الدخول بحساب وهمي.",
    en: "Demo mode — click to sign in with a mock account.",
  },
  login_demo_btn: { ar: "ادخل كمستخدم تجريبي", en: "Sign in as demo user" },
  logout: { ar: "تسجيل الخروج", en: "Logout" },
  welcome_back: { ar: "أهلاً بعودتك", en: "Welcome back" },

  // Account
  my_orders: { ar: "طلباتي", en: "My Orders" },
  my_memories: { ar: "ذكرياتي", en: "My Memories" },
  my_addresses: { ar: "عناويني", en: "My Addresses" },
  my_wishlist: { ar: "قائمة المفضلة", en: "Wishlist" },
  wishlist_added: { ar: "أضيف للمفضلة", en: "Saved to wishlist" },
  wishlist_removed: { ar: "أزيل من المفضلة", en: "Removed from wishlist" },
  wishlist_failed: {
    ar: "تعذّر تحديث المفضلة",
    en: "Could not update wishlist",
  },

  // Admin — sidebar / shell
  admin_title: { ar: "لوحة التحكم", en: "Admin Panel" },
  admin_dashboard: { ar: "الرئيسية", en: "Dashboard" },
  admin_subtitle: {
    ar: "أهلاً بعودتك، أيها المسؤول",
    en: "Welcome back, Admin",
  },
  admin_view_store: { ar: "عرض المتجر", en: "View Store" },
  admin_sign_out: { ar: "تسجيل الخروج", en: "Sign Out" },

  // Admin — dashboard
  admin_orders_today: { ar: "طلبات اليوم", en: "Orders Today" },
  admin_revenue_today: { ar: "إيرادات اليوم", en: "Revenue Today" },
  admin_total_orders: { ar: "إجمالي الطلبات", en: "Total Orders" },
  admin_total_revenue: { ar: "إجمالي الإيرادات", en: "Total Revenue" },
  admin_total_products: { ar: "إجمالي المنتجات", en: "Total Products" },
  admin_active_qr: { ar: "ذكريات QR مفعّلة", en: "Active QR Memories" },
  // Counts distinct order emails across all time, so "total", not "new".
  admin_total_customers: { ar: "إجمالي العملاء", en: "Total Customers" },
  admin_recent_orders: { ar: "أحدث الطلبات", en: "Recent Orders" },
  admin_orders_by_status: { ar: "الطلبات حسب الحالة", en: "Orders by Status" },
  admin_orders_by_status_sub: {
    ar: "تصنيف الطلبات الحالية",
    en: "Current order breakdown",
  },
  admin_revenue_trend: { ar: "اتجاه الإيرادات", en: "Revenue Trend" },
  admin_revenue_trend_sub: {
    ar: "إيرادات شهرية بالدرهم",
    en: "Monthly revenue in AED",
  },

  // Admin — products
  admin_products_count: { ar: "منتج في الكتالوج", en: "products in catalogue" },
  admin_search_products: {
    ar: "ابحث في المنتجات...",
    en: "Search products...",
  },

  // Admin — QR codes
  admin_qr_codes: { ar: "ذكريات QR", en: "QR Memories" },
  admin_qr_pages_generated: {
    ar: "صفحة ذكرى تم إنشاؤها",
    en: "memory pages generated",
  },
  admin_qr_total_generated: {
    ar: "إجمالي ما تم إنشاؤه",
    en: "Total Generated",
  },
  admin_qr_set_up: { ar: "تم إعدادها", en: "Set Up" },
  admin_qr_pending_setup: { ar: "بانتظار الإعداد", en: "Pending Setup" },
  admin_qr_search: {
    ar: "ابحث بالعنوان أو الرمز أو المنتج...",
    en: "Search by title, slug or product...",
  },
  admin_qr_memory: { ar: "الذكرى", en: "Memory" },
  admin_qr_slug: { ar: "الرمز", en: "Slug" },
  admin_qr_photos: { ar: "الصور", en: "Photos" },
  admin_qr_created: { ar: "أُنشئت", en: "Created" },
  admin_qr_active: { ar: "مفعّلة", en: "Active" },
  admin_qr_pending: { ar: "بانتظار", en: "Pending" },
  admin_qr_no_title: { ar: "بدون عنوان", en: "Untitled memory" },
  admin_qr_no_product: { ar: "—", en: "—" },

  // Admin — orders filters
  admin_search_orders: {
    ar: "ابحث برقم الطلب...",
    en: "Search order number...",
  },
  admin_filter_all: { ar: "الكل", en: "All" },
  admin_total_orders_count: { ar: "إجمالي الطلبات", en: "total orders" },
  items: { ar: "القطع", en: "Items" },
  order: { ar: "طلب", en: "Order" },

  // Admin — settings
  admin_settings: { ar: "الإعدادات", en: "Settings" },
  admin_settings_sub: {
    ar: "إدارة إعدادات متجرك",
    en: "Manage your store configuration",
  },
  admin_tab_store: { ar: "المتجر", en: "Store" },
  admin_tab_shipping: { ar: "الشحن", en: "Shipping" },

  admin_store_info: { ar: "معلومات المتجر", en: "Store Information" },
  admin_contact_email: { ar: "بريد التواصل", en: "Contact Email" },
  admin_phone: { ar: "رقم الهاتف", en: "Phone Number" },
  admin_whatsapp: { ar: "رقم واتساب", en: "WhatsApp Number" },
  admin_instagram: { ar: "حساب إنستغرام", en: "Instagram Handle" },
  admin_facebook: { ar: "حساب فيسبوك", en: "Facebook Handle" },
  admin_address: { ar: "عنوان المعرض", en: "Showroom Address" },
  admin_status_updated: { ar: "تم تحديث الحالة", en: "Status updated" },
  admin_status_update_failed: {
    ar: "تعذّر تحديث الحالة",
    en: "Could not update the status",
  },
  admin_status_final: {
    ar: "هذه حالة نهائية",
    en: "This is a final status",
  },
  admin_save_store: { ar: "حفظ إعدادات المتجر", en: "Save Store Settings" },

  admin_shipping_rates: {
    ar: "أسعار الشحن (درهم)",
    en: "Shipping Rates (AED)",
  },
  admin_shipping_dubai: { ar: "دبي", en: "Dubai" },
  admin_shipping_abudhabi: { ar: "أبوظبي", en: "Abu Dhabi" },
  admin_shipping_sharjah: { ar: "الشارقة", en: "Sharjah" },
  admin_shipping_ajman: { ar: "عجمان", en: "Ajman" },
  admin_shipping_uaq: { ar: "أم القيوين", en: "Umm Al Quwain" },
  admin_shipping_rak: { ar: "رأس الخيمة", en: "Ras Al Khaimah" },
  admin_shipping_fujairah: { ar: "الفجيرة", en: "Fujairah" },
  admin_aed: { ar: "درهم", en: "AED" },
  admin_save_shipping: {
    ar: "حفظ إعدادات الشحن",
    en: "Save Shipping Settings",
  },

  admin_settings_saved: { ar: "تم حفظ الإعدادات", en: "Settings saved" },
  add_product: { ar: "إضافة منتج", en: "Add Product" },
  product_name: { ar: "اسم المنتج", en: "Product Name" },
  product_price: { ar: "السعر", en: "Price" },
  product_status: { ar: "الحالة", en: "Status" },
  edit: { ar: "تعديل", en: "Edit" },
  delete: { ar: "حذف", en: "Delete" },
  cancel: { ar: "إلغاء", en: "Cancel" },
  save: { ar: "حفظ", en: "Save" },
  confirm_delete_title: { ar: "تأكيد الحذف", en: "Confirm delete" },
  // Error / 404 pages (M1)
  not_found_title: {
    ar: "لم نتمكن من العثور على هذه الصفحة",
    en: "This page couldn't be found",
  },
  not_found_body: {
    ar: "ربما تم نقل الصفحة أو لم تعد موجودة.",
    en: "The page you're looking for may have moved or no longer exists.",
  },
  error_eyebrow: { ar: "حدث خطأ ما", en: "Something went wrong" },
  error_title: { ar: "واجهنا خطأً غير متوقع", en: "We hit an unexpected error" },
  error_body: {
    ar: "نعتذر عن الانقطاع. يمكنك المحاولة مرة أخرى أو العودة إلى الصفحة الرئيسية.",
    en: "Sorry for the interruption. You can try again, or head back to the homepage.",
  },
  try_again: { ar: "حاول مرة أخرى", en: "Try again" },
  load_failed_title: { ar: "تعذّر تحميل البيانات", en: "Couldn't load this" },
  load_failed_body: {
    ar: "تأكد من اتصالك بالإنترنت وحاول مرة أخرى.",
    en: "Check your connection and try again.",
  },
  order_load_failed_body: {
    ar: "تعذّر عرض تفاصيل الطلب الآن. تحقق من اتصالك وحاول مرة أخرى، أو افتح طلباتك من حسابك.",
    en: "We can't show this order right now. Check your connection and try again, or open your orders from your account.",
  },
  settings_load_failed: {
    ar: "تعذّر تحميل الإعدادات، فلم نعرضها حتى لا تُحفظ قيم خاطئة.",
    en: "Couldn't load the settings, so they aren't shown and no wrong values can be saved.",
  },
  admin_catalog_load_failed: {
    ar: "تعذّر تحميل المنتجات والمجموعات.",
    en: "Couldn't load products and collections.",
  },
  admin_orders_load_failed: {
    ar: "تعذّر تحميل الطلبات.",
    en: "Couldn't load orders.",
  },
  admin_memories_load_failed: {
    ar: "تعذّر تحميل حالة الذكريات.",
    en: "Couldn't load memory status.",
  },
  admin_profiles_load_failed: {
    ar: "تعذّر تحميل الحسابات المسجّلة، فيظهر هنا من طلب فقط.",
    en: "Couldn't load registered accounts, so only customers with orders are shown.",
  },
  // Cart stepper aria-labels — these were untranslated English, which matters
  // for Arabic screen-reader users (M6/M17).
  decrease_qty: { ar: "تقليل الكمية", en: "Decrease quantity" },
  increase_qty: { ar: "زيادة الكمية", en: "Increase quantity" },
  copy: { ar: "نسخ", en: "Copy" },
  copied: { ar: "تم النسخ", en: "Copied" },
  copy_failed: { ar: "تعذّر النسخ", en: "Could not copy" },
  back_to_home: { ar: "العودة للرئيسية", en: "Back to home" },
  shop_jewellery: { ar: "تسوّقي المجوهرات", en: "Shop jewellery" },
  admin_pin_must_be_4: {
    ar: "يجب أن يتكون الرمز من ٤ أرقام",
    en: "The PIN must be exactly 4 digits",
  },
  active: { ar: "نشط", en: "Active" },
  inactive: { ar: "غير نشط", en: "Inactive" },
  status: { ar: "الحالة", en: "Status" },
  customer: { ar: "العميل", en: "Customer" },
  date: { ar: "التاريخ", en: "Date" },
  total: { ar: "الإجمالي", en: "Total" },
  actions: { ar: "إجراءات", en: "Actions" },
  view: { ar: "عرض", en: "View" },
  update_status: { ar: "تحديث الحالة", en: "Update Status" },
  status_pending: { ar: "قيد الانتظار", en: "Pending" },
  status_paid: { ar: "مدفوع", en: "Paid" },
  status_processing: { ar: "قيد التجهيز", en: "Processing" },
  status_shipped: { ar: "تم الشحن", en: "Shipped" },
  status_delivered: { ar: "تم التسليم", en: "Delivered" },
  status_cancelled: { ar: "ملغى", en: "Cancelled" },

  // Footer
  footer_about: { ar: "عن مشاعر", en: "About Mashaer" },
  footer_about_d: {
    ar: "مجوهرات تنبض بالمشاعر. مصاغة بأناقة هادئة، لتحمل أغلى لحظاتكِ إلى الأبد.",
    en: "Jewellery that carries feeling. Crafted with quiet elegance to hold your most precious moments — forever.",
  },
  footer_shop: { ar: "تسوق", en: "Shop" },
  footer_help: { ar: "مساعدة", en: "Help" },
  footer_contact: { ar: "تواصل", en: "Get in Touch" },
  footer_rights: { ar: "جميع الحقوق محفوظة", en: "All rights reserved" },
  footer_newsletter: { ar: "اشترك في النشرة", en: "Join the Story" },
  footer_newsletter_d: {
    ar: "كوني أول من تعرف عن المجموعات الجديدة.",
    en: "Be first to know about new collections.",
  },
  subscribe: { ar: "اشترك", en: "Subscribe" },

  // About
  about_title: { ar: "قصتنا", en: "Our Story" },
  about_mission_eyebrow: { ar: "مهمتنا", en: "Our Mission" },
  about_intro: {
    ar: "في مشاعر، نبتكر مجوهراتٍ فاخرةً للأطفال تحمل معنىً عاطفياً عميقاً — قطعٌ ترتبط بأحجار الميلاد، والقصص، والذكريات الرقمية المحمية — لتبقى أجمل اللحظات حيّةً إلى الأبد.",
    en: "At Mashaer, we craft luxurious children's jewellery enriched with profound emotional meaning — pieces woven with birthstones, personal stories, and securely protected digital memories — so life's most precious moments live on, forever.",
  },

  // Contact
  contact_title: { ar: "تواصلي معنا", en: "Get in Touch" },
  contact_sub: {
    ar: "نحن هنا للإجابة على كل أسئلتك",
    en: "We're here for every question",
  },
  message: { ar: "الرسالة", en: "Message" },
  send: { ar: "إرسال", en: "Send Message" },
  message_sent: {
    ar: "تم إرسال رسالتك. شكرًا لك!",
    en: "Message sent. Thank you!",
  },

  // Misc
  language: { ar: "Language", en: "اللغة" },
  search_placeholder: { ar: "ابحث عن قطعة…", en: "Search for a piece…" },
  back_to_top: { ar: "للأعلى", en: "Back to top" },
  whatsapp_us: { ar: "تواصل عبر واتساب", en: "Chat on WhatsApp" },
  loading: { ar: "جارٍ التحميل…", en: "Loading…" },
  currency: { ar: "د.إ", en: "AED" },

  // Categories
  cat_rings: { ar: "خواتم", en: "Rings" },
  cat_necklaces: { ar: "قلائد", en: "Necklaces" },
  cat_bracelets: { ar: "أساور", en: "Bracelets" },
  cat_earrings: { ar: "أقراط", en: "Earrings" },
  cat_baby: { ar: "مجوهرات الأطفال", en: "Baby Pieces" },

  // Policies
  policies_title: { ar: "السياسات", en: "Policies" },
  policy_shipping: { ar: "الشحن والتوصيل", en: "Shipping & Delivery" },
  policy_returns: { ar: "الإرجاع والاستبدال", en: "Returns & Exchanges" },
  policy_privacy: { ar: "سياسة الخصوصية", en: "Privacy Policy" },
  policy_terms: { ar: "الشروط والأحكام", en: "Terms of Service" },

  // Final CTA band (Home + About)
  cta_ready_eyebrow: { ar: "ابدئي قصتك", en: "Start your story" },
  cta_ready_title: {
    ar: "جاهزة لصنع ذكرى؟",
    en: "Ready to Create a Memory?",
  },
  cta_ready_sub: {
    ar: "اختاري قطعة، وأرفقي بها لحظة. هكذا تُولد المشاعر الخالدة.",
    en: "Pick a piece, attach a moment. That's how stories begin.",
  },
  cta_ready_btn: { ar: "تسوّقي الآن", en: "Shop Now" },
  cta_about_eyebrow: { ar: "كوني جزءًا من مشاعرنا", en: "Join the feeling" },
  cta_about_title: {
    ar: "كوني جزءًا من مشاعرنا",
    en: "Be Part of the Feeling",
  },
  cta_about_sub: {
    ar: "اكتشفي مجموعتنا واختاري القطعة التي تحمل ذكراكِ الأغلى.",
    en: "Explore our collection and find the perfect piece to carry your family's most precious memory.",
  },

  // PDP — age, material, tabs
  pdp_age: { ar: "العمر المناسب", en: "Suitable Age" },
  pdp_material: { ar: "الخامة", en: "Material" },
  pdp_material_default: { ar: "ذهب 18 قيراط", en: "18k Gold" },
  pdp_tab_description: { ar: "الوصف", en: "Description" },
  pdp_tab_shipping: { ar: "الشحن", en: "Shipping" },
  pdp_tab_care: { ar: "العناية", en: "Jewellery Care" },
  pdp_shipping_copy: {
    ar: "التوصيل داخل الإمارات خلال 2-4 أيام عمل، وتحتسب رسوم الشحن حسب الإمارة عند إتمام الطلب.",
    en: "Delivered within the UAE in 2-4 business days · shipping is calculated by emirate at checkout.",
  },
  pdp_care_copy: {
    ar: "خزّني القطعة في الكيس المخمل المرفق، وامسحيها بقطعة قماش ناعمة. تجنّبي العطور والكلور والاحتكاك المباشر.",
    en: "Store in the included velvet pouch and wipe with a soft, lint-free cloth. Avoid perfumes, chlorine and direct friction to preserve the gold finish.",
  },

  // Contact additions
  contact_topic_label: { ar: "موضوع الرسالة", en: "Topic" },
  contact_topic_order: { ar: "استفسار عن طلب", en: "Order Inquiry" },
  contact_topic_qr: { ar: "ذاكرة QR", en: "QR Memory" },
  contact_topic_custom: { ar: "طلب خاص", en: "Custom Order" },
  contact_topic_general: { ar: "استفسار عام", en: "General" },
  contact_topic_other: { ar: "أخرى", en: "Other" },
  contact_send_failed: {
    ar: "تعذّر إرسال رسالتك. جرّبي مرة أخرى أو تواصلي معنا عبر واتساب.",
    en: "We couldn't send your message. Please try again, or reach us on WhatsApp.",
  },
  contact_rate_limited: {
    ar: "أرسلتِ رسائل كثيرة. انتظري قليلًا ثم حاولي مرة أخرى.",
    en: "Too many messages sent. Please wait a few minutes and try again.",
  },
  newsletter_subscribed: {
    ar: "تم اشتراكك. شكرًا لكِ!",
    en: "You're subscribed. Thank you!",
  },
  newsletter_already: {
    ar: "هذا البريد مشترك بالفعل.",
    en: "You're already subscribed.",
  },
  newsletter_failed: {
    ar: "تعذّر إتمام الاشتراك. حاولي مرة أخرى.",
    en: "Could not complete the signup. Please try again.",
  },
  checkout_unknown_emirate: {
    ar: "يرجى اختيار الإمارة من القائمة حتى نحسب الشحن بشكل صحيح.",
    en: "Please pick your emirate from the list so we can calculate shipping.",
  },
  checkout_bad_quantity: {
    ar: "الحد الأقصى ٥٠ قطعة لكل منتج. يرجى تقليل الكمية.",
    en: "The maximum is 50 units per item. Please reduce the quantity.",
  },
  checkout_bad_name: {
    ar: "يرجى إدخال اسم صحيح (١٢٠ حرفًا كحد أقصى).",
    en: "Please enter a valid name (120 characters max).",
  },
  checkout_failed: {
    ar: "تعذّر إتمام الطلب، حاول مرة أخرى",
    en: "Could not place the order, please try again",
  },
  checkout_price_changed: {
    ar: "تغيّرت أسعار بعض المنتجات وحدّثنا سلتك — يرجى المراجعة والمحاولة مجددًا.",
    en: "Some prices changed and we updated your cart — please review and try again.",
  },
  checkout_offer_changed: {
    ar: "تغيّر عرضك الخاص. راجع تفاصيله وسعره قبل المتابعة.",
    en: "Your private offer has changed. Please review its details and price before continuing.",
  },
  checkout_offer_removed: {
    ar: "عرض «{name}» لم يعد متاحًا، فأزلناه من السلة. افتح رابط العرض لمعرفة حالته.",
    en: "The offer for “{name}” is no longer available, so we removed it from your cart. Open its link to see why.",
  },
  checkout_item_removed: {
    ar: 'أزلنا "{name}" من سلتك لأنه لم يعد متوفراً.',
    en: 'We removed "{name}" from your cart because it is no longer available.',
  },
  checkout_rates_loading: { ar: "جاري تحميل أسعار الشحن…", en: "Loading delivery rates…" },
  splash_skip: { ar: "تخطّي", en: "Skip" },
  zoom_hint_hover: { ar: "مرّر للتكبير، واضغط للعرض الكامل", en: "Hover to zoom, click for full screen" },
  zoom_hint_tap: { ar: "اضغط للعرض الكامل", en: "Tap for full screen" },
  viewer_label: { ar: "صور المنتج على كامل الشاشة", en: "Product photos, full screen" },
  viewer_close: { ar: "إغلاق", en: "Close" },
  viewer_prev: { ar: "الصورة السابقة", en: "Previous photo" },
  viewer_next: { ar: "الصورة التالية", en: "Next photo" },
  viewer_photo: { ar: "الصورة", en: "Photo" },
  viewer_tip: { ar: "ضغطتين أو إصبعين للتكبير · اسحب لتحت للإغلاق", en: "Double-tap or pinch to zoom · swipe down to close" },
  contact_whatsapp_title: {
    ar: "تحدّثي معنا على واتساب",
    en: "Chat on WhatsApp",
  },
  contact_whatsapp_sub: {
    ar: "نرد عادةً خلال دقائق",
    en: "Typically replies within minutes",
  },
  contact_whatsapp_btn: { ar: "ابدئي المحادثة", en: "Start Chat" },
  contact_showroom_title: { ar: "صالة العرض", en: "Visit Our Showroom" },
  contact_showroom_addr: {
    ar: "حي دبي للتصميم (d3)، دبي، الإمارات",
    en: "Dubai Design District (d3), Dubai, UAE",
  },
  contact_faq_title: { ar: "أسئلة شائعة", en: "Frequently Asked" },
  contact_faq_q1: {
    ar: "كيف تعمل ذاكرة QR؟",
    en: "How does the QR Memory work?",
  },
  contact_faq_a1: {
    ar: "كل قطعة مؤهلة تأتي ببطاقة QR خاصة. امسحي الرمز لفتح صفحة محمية بـ PIN فيها صور وكلمات وقصص يحفظها صاحب القطعة.",
    en: "Every eligible piece ships with a private QR card. Scan it to open a PIN-protected page where the owner saves photos, notes and the story behind the piece.",
  },
  contact_faq_q2: {
    ar: "هل قطع الأطفال آمنة؟",
    en: "Are the children's pieces safe?",
  },
  contact_faq_a2: {
    ar: "نعم — جميع القطع المخصصة للأطفال مصنوعة من ذهب 18 قيراط بدون لحامات حادة، وتمر بفحوصات سلامة قبل الشحن.",
    en: "Yes — all baby pieces are crafted from 18k gold with no sharp solder points, and pass safety checks before shipping.",
  },
  contact_faq_q3: {
    ar: "هل تشحنون خارج الإمارات؟",
    en: "Do you ship outside the UAE?",
  },
  contact_faq_a3: {
    ar: "نعم — نشحن إلى دول مجلس التعاون الخليجي (السعودية، الكويت، قطر، البحرين، عُمان) خلال 4-7 أيام عمل.",
    en: "Yes — we ship to all GCC countries (KSA, Kuwait, Qatar, Bahrain, Oman) within 4-7 business days.",
  },
  contact_faq_q4: {
    ar: "هل يمكنني طلب تصميم خاص؟",
    en: "Can I request a custom design?",
  },
  contact_faq_a4: {
    ar: "بالتأكيد. اختاري «طلب خاص» في الموضوع أعلاه أو راسلينا على واتساب وسنبدأ معكِ التصميم خطوة بخطوة.",
    en: 'Absolutely. Select "Custom Order" as the topic above or reach us on WhatsApp — we\'ll guide you piece-by-piece.',
  },
  message_counter: { ar: "حرف", en: "characters" },

  // About restyle
  about_eyebrow: { ar: "قصتنا", en: "Our Story" },
  about_hero_l1: { ar: "أكثر من مجوهرات.", en: "More Than Jewellery." },
  about_hero_l2: { ar: "إرث يُورث.", en: "A Legacy." },
  about_hero_sub: {
    ar: "نصمم قطعًا تحمل المعنى، تحفظ اللحظة، وتنتقل بين الأجيال — ليست مجرد زينة بل ذاكرة تُلبس.",
    en: "We craft pieces that hold meaning, preserve a moment, and move from one generation to the next — not ornament, but memory you can wear.",
  },
  about_film_caption: {
    ar: "من أول لحظة، إلى حكاية العمر.",
    en: "From the first moment to a lifetime story.",
  },
  about_film_play: { ar: "تشغيل القصة", en: "Play the story" },
  about_film_pause: { ar: "إيقاف القصة مؤقتًا", en: "Pause the story" },
  about_film_mute: { ar: "كتم الصوت", en: "Mute sound" },
  about_film_unmute: { ar: "تشغيل الصوت", en: "Turn sound on" },
  about_mission_title: {
    ar: "نصوغ ما لا تكفي الكلمات لقوله.",
    en: "We craft what words cannot hold.",
  },
  about_values_eyebrow: { ar: "ما يقودنا", en: "What Guides Us" },
  about_values_title: { ar: "قيمنا", en: "Our Values" },
  value_crafted: { ar: "مصنوع بحب", en: "Crafted With Love" },
  value_crafted_d: {
    ar: "كل قطعة تُصاغ يدويًا بإتقان واهتمام بأدق التفاصيل.",
    en: "Every piece is hand-finished with obsessive attention to the smallest details.",
  },
  value_quality: { ar: "جودة استثنائية", en: "Exceptional Quality" },
  value_quality_d: {
    ar: "ذهب 18 قيراط وأحجار طبيعية مختارة، نضمن أن تدوم.",
    en: "18k gold and ethically-sourced natural stones — built to last.",
  },
  value_safe: { ar: "آمن للأطفال", en: "Child Safe" },
  value_safe_d: {
    ar: "كل قطع الأطفال خالية من اللحامات الحادة وتجتاز فحوصات السلامة.",
    en: "All children's pieces are smooth-finished and pass strict safety checks.",
  },
  value_heirloom: { ar: "إرث حيّ", en: "Living Heirlooms" },
  value_heirloom_d: {
    ar: "كل قطعة تأتي بذاكرة QR لتنتقل قصتها مع كل جيل.",
    en: "Every piece carries a QR memory so its story travels with every generation.",
  },

  // Account / Overview
  account_overview: { ar: "نظرة عامة", en: "Overview" },
  account_stat_orders: { ar: "إجمالي الطلبات", en: "Total Orders" },
  account_stat_items: { ar: "القطع المُشتراة", en: "Items Purchased" },
  account_stat_memories: { ar: "ذكريات QR", en: "QR Memories" },
  account_stat_wishlist: { ar: "المفضلة", en: "Wishlist" },
  account_recent_orders: { ar: "آخر الطلبات", en: "Recent Orders" },
  account_quick_shop: { ar: "تسوّقي الآن", en: "Shop Now" },
  account_quick_memories: { ar: "ذكرياتي", en: "My Memories" },
  account_quick_addresses: { ar: "إدارة العناوين", en: "Manage Addresses" },

  // My Memories route
  my_memories_eyebrow: { ar: "ذكرياتك", en: "Your Keepsakes" },
  my_memories_title: { ar: "ذكريات QR الخاصة بي", en: "My QR Memories" },
  my_memories_new: { ar: "إنشاء QR جديد", en: "Generate New QR" },
  my_memories_empty: {
    ar: "لم تُنشئي أي ذكرى بعد — اشتري قطعة مؤهلة ثم امسحي بطاقة QR لتبدئي.",
    en: "You haven't created any memories yet — buy a QR-eligible piece, then scan its card to start.",
  },
  my_memories_status_active: { ar: "نشطة", en: "Active" },
  memory_pin_label: { ar: "PIN", en: "PIN" },
  memory_view: { ar: "عرض", en: "View" },
  memory_edit: { ar: "تعديل", en: "Edit" },
  memory_linked_product: { ar: "مرتبطة بـ", en: "Linked to" },
  memory_created_on: { ar: "أُنشئت الذكرى", en: "Memory created" },
  memory_jewellery_piece: { ar: "القطعة", en: "Jewellery piece" },
  memory_prev_photo: { ar: "السابقة", en: "Previous photo" },
  memory_next_photo: { ar: "التالية", en: "Next photo" },

  // Admin QR PIN reset
  admin_qr_reset_pin: { ar: "إعادة تعيين PIN", en: "Reset PIN" },
  admin_qr_reset_pin_prompt: {
    ar: "أدخل PIN جديد مكوّن من 4 أرقام",
    en: "Enter a new 4-digit PIN",
  },
  admin_qr_reset_pin_done: {
    ar: "تمت إعادة تعيين PIN",
    en: "PIN reset successfully",
  },
  admin_qr_delete_memory: { ar: "حذف الذكرى", en: "Delete memory" },
  admin_qr_delete_confirm: {
    ar: "حذف هذه الذكرى نهائيًا؟",
    en: "Delete this memory permanently?",
  },
  admin_qr_no_memory: { ar: "لم تُنشأ بعد", en: "Not set up yet" },
  admin_qr_clean_orphans: {
    ar: "تنظيف الصور اليتيمة",
    en: "Clean orphan photos",
  },
  admin_qr_clean_orphans_confirm: {
    ar: "حذف كل صورة غير مرتبطة بأي ذكرى محفوظة؟ لا يمكن التراجع.",
    en: "Delete every photo not linked to a saved memory? This can't be undone.",
  },
  admin_qr_clean_orphans_none: {
    ar: "لا توجد صور يتيمة",
    en: "No orphan photos found",
  },

  // Footer WhatsApp
  footer_whatsapp_label: { ar: "واتساب", en: "WhatsApp" },
} as const;

export type TKey = keyof typeof translations;

export function t(key: TKey, locale: Locale): string {
  return translations[key][locale];
}

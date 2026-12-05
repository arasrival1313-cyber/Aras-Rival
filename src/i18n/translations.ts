import type { Language, WorkspaceId } from '../types';

export interface Translations {
  brandName: string;
  brandSub: string;
  newChat: string;
  unlimited: string;
  welcomeTitle: string;
  welcomeSubtitle: string;
  askPlaceholder: string;
  think: string;
  deepThink: string;
  selectModel: string;
  effortLabel: string;
  effortLevels: { low: string; medium: string; high: string; xhigh: string };
  allModelsTab: string;
  workspaceModelsTab: string;
  searchModelsPlaceholder: string;
  thinkingTrace: string;
  promptSettings: string;
  attachFiles: string;
  recordVoice: string;
  stopRecording: string;
  send: string;
  stop: string;
  today: string;
  previous7Days: string;
  recentProjects: string;
  noHistory: string;
  settings: string;
  languageTitle: string;
  modelSyncTitle: string;
  syncNow: string;
  syncing: string;
  lastSynced: string;
  neverSynced: string;
  syncDuration: string;
  providerStatusTitle: string;
  configured: string;
  missingKey: string;
  close: string;
  premierePipeline: string;
  exportPremiere: string;
  addToPremiere: string;
  softwareMode: string;
  motionMode: string;
  copyCode: string;
  copied: string;
  downloadZip: string;
  exportJsx: string;
  exportMogrt: string;
  exportWebmAlpha: string;
  livePreview: string;
  essentialGraphics: string;
  alphaBackground: string;
  solidBackground: string;
  sources: string;
  newBadge: string;
  workspaces: Record<WorkspaceId, { label: string; desc: string; placeholder: string }>;
  quickActions: Array<{ label: string; workspace: WorkspaceId; prompt: string }>;
  cards: Array<{ title: string; subtitle: string; badge: string }>;
}

export const TRANSLATIONS: Record<Language, Translations> = {
  en: {
    brandName: 'Aras AI',
    brandSub: 'Aras AI Workspace',
    newChat: 'New Chat',
    unlimited: 'Unlimited',
    welcomeTitle: 'Welcome, Aras',
    welcomeSubtitle: 'Multimodal AI workspace for deep thinking, creative generation & software engineering',
    askPlaceholder: 'Ask anything, explore ideas, or create...',
    think: 'Think',
    deepThink: 'Deep Think',
    selectModel: 'Select Model',
    effortLabel: 'Reasoning Effort (Unlimited)',
    effortLevels: { low: 'Low', medium: 'Medium', high: 'High', xhigh: 'Max (XHigh)' },
    allModelsTab: 'All Models',
    workspaceModelsTab: 'Workspace Models',
    searchModelsPlaceholder: 'Filter models (GPT-6.2, Gemini 4, Claude 5.5, Grok, DeepSeek)...',
    thinkingTrace: 'Reasoning Trace',
    promptSettings: 'Prompt Settings',
    attachFiles: 'Attach media, code, PDF, or Premiere files',
    recordVoice: 'Record voice input',
    stopRecording: 'Stop recording',
    send: 'Send',
    stop: 'Stop',
    today: 'Today',
    previous7Days: 'Previous 7 Days',
    recentProjects: 'Recent Projects',
    noHistory: 'No saved conversations yet',
    settings: 'Settings',
    languageTitle: 'Interface Language & Direction',
    modelSyncTitle: '24-Hour Dynamic Model Registry',
    syncNow: 'Sync Now',
    syncing: 'Syncing...',
    lastSynced: 'Last synced',
    neverSynced: 'Pending initial sync',
    syncDuration: 'Sync duration',
    providerStatusTitle: 'Connected AI Providers',
    configured: 'Connected',
    missingKey: 'Key not set in .env',
    close: 'Close',
    premierePipeline: 'Premiere Pro Pipeline',
    exportPremiere: 'Export Premiere Pro (.prproj)',
    addToPremiere: 'Add to Premiere Timeline',
    softwareMode: 'Software Engineering',
    motionMode: 'Motion Graphics + Premiere',
    copyCode: 'Copy Code',
    copied: 'Copied',
    downloadZip: 'Download ZIP',
    exportJsx: 'JSX Script (.jsx)',
    exportMogrt: 'Motion Template (.mogrt)',
    exportWebmAlpha: 'Export WebM Alpha',
    livePreview: 'Live Composition Preview',
    essentialGraphics: 'Essential Graphics Parameters',
    alphaBackground: 'Alpha Transparent',
    solidBackground: 'Dark Studio',
    sources: 'Verified Web Sources',
    newBadge: 'New',
    workspaces: {
      chat: {
        label: 'Chat & Deep Thinking',
        desc: 'Frontier reasoning models with collapsible live thought traces',
        placeholder: 'Ask anything, analyze files, or toggle Think for deep reasoning...',
      },
      image: {
        label: 'Image Studio',
        desc: '4K image generation and editing with Nano Banana, GPT-Image & Flux',
        placeholder: 'Describe an image to generate, or attach an image to edit...',
      },
      video: {
        label: 'Video Studio',
        desc: 'Cinematic video generation with Veo 3.1, Seedance 2.5, Kling 3.0 & Sora 2',
        placeholder: 'Describe a video scene, camera motion, or attach reference frames...',
      },
      voice: {
        label: 'Voice & Audio',
        desc: 'Multilingual speech synthesis, voice design, and audio transcription',
        placeholder: 'Enter text to speak, or attach audio/video to transcribe...',
      },
      music: {
        label: 'Music Studio',
        desc: 'Full stereo tracks & lyrics with Google Lyria 3.5, Suno & Stable Audio',
        placeholder: 'Describe genre, mood, instruments, or attach an inspiring image...',
      },
      search: {
        label: 'Smart Search',
        desc: 'Live cited web intelligence across Google, Perplexity, Grok & DeepSeek',
        placeholder: 'Search the live web with real-time citations...',
      },
      code: {
        label: 'Aras Code',
        desc: 'Multi-file software IDE, live motion graphics & Adobe Premiere Pro export',
        placeholder: 'Describe an app, 3D motion graphic, or Premiere Pro ExtendScript JSX...',
      },
    },
    quickActions: [
      {
        label: 'Visual Arts & Concept Studio',
        workspace: 'image',
        prompt: 'Architectural studio render of a serene modern pavilion overlooking a misty mountain river at dawn, 4K photorealistic.',
      },
      {
        label: 'Code in Aras Code',
        workspace: 'code',
        prompt: 'Create a minimalist interactive audio spectrum visualizer dashboard in HTML5 Canvas and TypeScript.',
      },
      {
        label: 'Premiere Motion (.mogrt / .prproj)',
        workspace: 'code',
        prompt: 'Create a cinematic broadcast lower-third and dynamic title reveal with jade green glow, smooth bezier overshoot, and ExtendScript JSX for Premiere Pro.',
      },
      {
        label: 'Smart Web Search',
        workspace: 'search',
        prompt: 'What are the latest breakthroughs in multimodal reasoning and video generation models this month?',
      },
      {
        label: 'Soundtrack & Music',
        workspace: 'music',
        prompt: 'Atmospheric cinematic ambient soundtrack with warm analog synth pads, cello, and subtle percussive pulse, 110 BPM.',
      },
    ],
    cards: [
      {
        title: 'Unlimited Frontier Access',
        subtitle: 'All chat, reasoning, image, video, voice, and music engines unlocked with zero caps.',
        badge: 'All Models',
      },
      {
        title: 'Visual & Video Studio 4K',
        subtitle: 'Photorealistic renders, multi-shot video synthesis, and seamless reference editing.',
        badge: '4K Studio',
      },
      {
        title: 'Aras Code & Premiere Pro',
        subtitle: 'Live multi-file IDE, transparent motion graphics, JSX scripts, and .prproj ZIP export.',
        badge: 'Pro Pipeline',
      },
    ],
  },
  fa: {
    brandName: 'آراس ایآی',
    brandSub: 'فضای کاری هوشمند آراس',
    newChat: 'گفتگوی جدید',
    unlimited: 'نامحدود',
    welcomeTitle: 'خوش آمدید، آراس',
    welcomeSubtitle: 'دستیار هوشمند چندرسانه‌ای برای تفکر عمیق، تولید محتوای خلاقانه و مهندسی نرم‌افزار',
    askPlaceholder: 'هر چه می‌خواهید بپرسید، ایده بسازید یا کد بزنید...',
    think: 'تفکر عمیق',
    deepThink: 'تفکر عمیق',
    selectModel: 'Select Model',
    effortLabel: 'سطح تلاش و پردازش مدل (نامحدود)',
    effortLevels: { low: 'کم (سریع)', medium: 'متوسط', high: 'زیاد', xhigh: 'حداکثر (نامحدود)' },
    allModelsTab: 'همه مدل‌ها',
    workspaceModelsTab: 'مدل‌های این بخش',
    searchModelsPlaceholder: 'جستجوی مدل (GPT-6.2، Gemini 4، Claude 5.5، Grok، DeepSeek)...',
    thinkingTrace: 'فرآیند استدلال مدل',
    promptSettings: 'تنظیمات پرامپت',
    attachFiles: 'پیوست عکس، ویدیو، صدا، PDF، کد یا پروژه پریمیر',
    recordVoice: 'ضبط صدا',
    stopRecording: 'توقف ضبط',
    send: 'ارسال',
    stop: 'توقف',
    today: 'امروز',
    previous7Days: '۷ روز گذشته',
    recentProjects: 'پروژه‌های اخیر',
    noHistory: 'هنوز گفتگویی ذخیره نشده است',
    settings: 'تنظیمات',
    languageTitle: 'زبان و جهت رابط کاربری',
    modelSyncTitle: 'به‌روزرسانی خودکار ۲۴ ساعته مدل‌ها',
    syncNow: 'همگام‌سازی فوری',
    syncing: 'در حال همگام‌سازی...',
    lastSynced: 'آخرین همگام‌سازی',
    neverSynced: 'در انتظار همگام‌سازی اولیه',
    syncDuration: 'مدت زمان همگام‌سازی',
    providerStatusTitle: 'وضعیت ارائه‌دهندگان متصل',
    configured: 'متصل',
    missingKey: 'کلید در .env تنظیم نشده',
    close: 'بستن',
    premierePipeline: 'خروجی ادوبی پریمیر پرو',
    exportPremiere: 'خروجی پریمیر پرو (.prproj)',
    addToPremiere: 'افزودن به تایم‌لاین پریمیر',
    softwareMode: 'مهندسی نرم‌افزار',
    motionMode: 'موشن گرافیک + پریمیر',
    copyCode: 'کپی کد',
    copied: 'کپی شد',
    downloadZip: 'دانلود فایل ZIP',
    exportJsx: 'اسکریپت JSX',
    exportMogrt: 'قالب موشن (.mogrt)',
    exportWebmAlpha: 'خروجی WebM با آلفا',
    livePreview: 'پیش‌نمایش زنده کامپوزیشن',
    essentialGraphics: 'پارامترهای Essential Graphics',
    alphaBackground: 'پس‌زمینه شفاف (آلفا)',
    solidBackground: 'استودیو تیره',
    sources: 'منابع وب تایید شده',
    newBadge: 'جدید',
    workspaces: {
      chat: {
        label: 'گفتگو و تفکر عمیق',
        desc: 'مدل‌های مرزی استدلال با نمایش زنده زنجیره فکر',
        placeholder: 'سوالتان را بپرسید، فایل پیوست کنید یا تفکر عمیق را فعال کنید...',
      },
      image: {
        label: 'ساخت عکس',
        desc: 'تولید و ویرایش تصاویر 4K با Nano Banana، GPT-Image و Flux',
        placeholder: 'تصویر مورد نظر را توصیف کنید یا برای ویرایش عکس پیوست کنید...',
      },
      video: {
        label: 'ساخت ویدیو',
        desc: 'تولید ویدیوی سینمایی با Veo 3.1، Seedance 2.5، Kling 3.0 و Sora 2',
        placeholder: 'صحنه ویدیو و حرکت دوربین را توصیف کنید یا تصویر مرجع بفرستید...',
      },
      voice: {
        label: 'ساخت صدا',
        desc: 'تولید گفتار چندزبانه، طراحی صدا و تبدیل گفتار به متن',
        placeholder: 'متن را برای تبدیل به صدا بنویسید یا فایل صوتی برای پیاده‌سازی پیوست کنید...',
      },
      music: {
        label: 'ساخت موزیک',
        desc: 'ساخت قطعات استریو و ترانه با Google Lyria 3.5، Suno و Stable Audio',
        placeholder: 'سبک، فضا و سازهای موسیقی را توصیف کنید یا تصویر الهام‌بخش بفرستید...',
      },
      search: {
        label: 'سرچ هوشمند',
        desc: 'جستجوی زنده وب با ارجاع منابع دقیق در گوگل، پرپلکسیتی، گراک و دیپ‌سیک',
        placeholder: 'در وب زنده با منابع معتبر جستجو کنید...',
      },
      code: {
        label: 'آراس کد',
        desc: 'محیط کدنویسی چندفایلی، موشن گرافیک زنده و خروجی مستقیم ادوبی پریمیر',
        placeholder: 'اپلیکیشن، موشن گرافیک سه‌بعدی یا اسکریپت پریمیر مورد نظر را توصیف کنید...',
      },
    },
    quickActions: [
      {
        label: 'استودیو طراحی تصویر 4K',
        workspace: 'image',
        prompt: 'رندر معماری مدرن از یک پاویون شیشه‌ای مشرف به رودخانه مه‌آلود کوهستانی در سپیده‌دم، فوق‌العاده واقعی 4K.',
      },
      {
        label: 'برنامه‌نویسی در آراس کد',
        workspace: 'code',
        prompt: 'یک داشبورد تعاملی تحلیل‌گر طیف صوتی با HTML5 Canvas و تایپ‌اسکریپت بساز.',
      },
      {
        label: 'موشن گرافیک و خروجی پریمیر',
        workspace: 'code',
        prompt: 'یک تایتل موشن گرافیک سینمایی با درخشش سبز یشمی، انیمیشن نرم بزیه و اسکریپت ExtendScript JSX برای ادوبی پریمیر پرو بساز.',
      },
      {
        label: 'جستجوی هوشمند وب',
        workspace: 'search',
        prompt: 'جدیدترین پیشرفت‌های مدل‌های هوش مصنوعی چندرسانه‌ای و تولید ویدیو در این ماه چیست؟',
      },
      {
        label: 'ساخت موسیقی متن',
        workspace: 'music',
        prompt: 'موسیقی متن سینمایی اتمسفریک با سینتی‌سایزر آنالوگ گرم، ویولنسل و ریتم ملایم، تمپو ۱۱۰.',
      },
    ],
    cards: [
      {
        title: 'دسترسی کامل و نامحدود',
        subtitle: 'تمامی مدل‌های گفتگو، تصویر، ویدیو، صدا و موزیک بدون محدودیت مصرف در دسترس هستند.',
        badge: 'همه مدل‌ها',
      },
      {
        title: 'استودیو تصویر و ویدیو 4K',
        subtitle: 'تولید تصاویر فوتورئال، ویدیوهای سینمایی چندصحنه‌ای و ویرایش هوشمند با فریم مرجع.',
        badge: 'استودیو 4K',
      },
      {
        title: 'آراس کد و ادوبی پریمیر',
        subtitle: 'توسعه نرم‌افزار چندفایلی، موشن گرافیک با پس‌زمینه شفاف و خروجی آماده .prproj و XML.',
        badge: 'خروجی پریمیر',
      },
    ],
  },
};

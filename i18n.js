// Extensible global internationalization (i18n) registry for EMARNI.
// Nine launch languages with full RTL support for Arabic. User-generated content is never altered;
// only the app's own interface strings are translated. Add a new language by appending one entry
// to LANGUAGES and one dictionary object — no other file needs to change.

export const LANGUAGES = [
  { code: "en", name: "English", dir: "ltr" },
  { code: "bn", name: "বাংলা (Bengali)", dir: "ltr" },
  { code: "ar", name: "العربية (Arabic)", dir: "rtl" },
  { code: "es", name: "Español (Spanish)", dir: "ltr" },
  { code: "fr", name: "Français (French)", dir: "ltr" },
  { code: "de", name: "Deutsch (German)", dir: "ltr" },
  { code: "hi", name: "हिन्दी (Hindi)", dir: "ltr" },
  { code: "zh", name: "中文 (Chinese)", dir: "ltr" },
  { code: "ja", name: "日本語 (Japanese)", dir: "ltr" }
];

const DICT = {
  en: {
    chats: "Chats", feed: "Feed", adopt: "Adopt", ads: "Ads", me: "Me",
    settings: "Settings", about: "About", admin: "Admin", signOut: "Sign out",
    signIn: "Sign in", createAccount: "Create account",
    tagline: "Connecting People · Better Digital Future",
    poweredBy: "Powered by Raflido Studios", badges: "Emarni Badges",
    weather: "Weather", location: "Location", search: "Search", sendMessage: "Send message",
    reply: "Reply", react: "React", delete: "Delete", edit: "Edit", save: "Save", cancel: "Cancel",
    confirm: "Confirm", loading: "Loading…", retry: "Retry", offline: "Offline", online: "Online",
    notifications: "Notifications", calls: "Calls", camera: "Camera", microphone: "Microphone",
    shareScreen: "Share screen", whiteboard: "Whiteboard", profile: "Profile", groups: "Groups",
    friends: "Friends", logout: "Sign out", email: "Email", password: "Password", displayName: "Display name",
    hourly: "Hourly", daily: "3-day forecast", feelsLike: "Feels like", humidity: "Humidity",
    wind: "Wind", sunrise: "Sunrise", sunset: "Sunset", clearLocation: "Clear location",
    favorite: "Favorite", recent: "Recent", preciseGps: "Use my precise location", autoIp: "Auto IP",
    chooseContinent: "Choose continent", chooseCountry: "Choose country", chooseCity: "Search city or region",
    noResults: "No matching places found", privacyNote: "Address details stay on this device and are never published.",
    temperature: "Temperature", celsius: "°C", fahrenheit: "°F", connection: "Connection",
    retryWeather: "Retry weather", globalSelector: "Global selector", notSupported: "Not supported on this device"
  },
  bn: {
    chats: "চ্যাট", feed: "ফিড", adopt: "দত্তক", ads: "বিজ্ঞাপন", me: "প্রোফাইল",
    settings: "সেটিংস", about: "সম্পর্কে", admin: "অ্যাডমিন", signOut: "সাইন আউট",
    signIn: "সাইন ইন", createAccount: "অ্যাকাউন্ট খুলুন",
    tagline: "মানুষের সংযোগ · উন্নত ডিজিটাল ভবিষ্যৎ",
    poweredBy: "রাফলিডো স্টুডিওস দ্বারা চালিত", badges: "ইমার্নি ব্যাজ",
    weather: "আবহাওয়া", location: "অবস্থান", search: "খুঁজুন", sendMessage: "বার্তা পাঠান",
    reply: "উত্তর", react: "প্রতিক্রিয়া", delete: "মুছুন", edit: "সম্পাদনা", save: "সংরক্ষণ", cancel: "বাতিল",
    confirm: "নিশ্চিত করুন", loading: "লোড হচ্ছে…", retry: "আবার চেষ্টা করুন", offline: "অফলাইন", online: "অনলাইন",
    notifications: "বিজ্ঞপ্তি", calls: "কল", camera: "ক্যামেরা", microphone: "মাইক্রোফোন",
    shareScreen: "স্ক্রিন শেয়ার", whiteboard: "হোয়াইটবোর্ড", profile: "প্রোফাইল", groups: "গ্রুপ",
    friends: "বন্ধু", logout: "সাইন আউট", email: "ইমেইল", password: "পাসওয়ার্ড", displayName: "নাম",
    hourly: "ঘণ্টাভিত্তিক", daily: "৩ দিনের পূর্বাভাস", feelsLike: "অনুভূতি", humidity: "আর্দ্রতা",
    wind: "বাতাস", sunrise: "সূর্যোদয়", sunset: "সূর্যাস্ত", clearLocation: "অবস্থান মুছুন",
    favorite: "প্রিয়", recent: "সাম্প্রতিক", preciseGps: "নির্ভুল অবস্থান ব্যবহার করুন", autoIp: "স্বয়ংক্রিয় আইপি",
    chooseContinent: "মহাদেশ বেছে নিন", chooseCountry: "দেশ বেছে নিন", chooseCity: "শহর অথবা অঞ্চল খুঁজুন",
    noResults: "কোনো ফলাফল পাওয়া যায়নি", privacyNote: "ঠিকানার তথ্য আপনার ডিভাইসেই থাকে, প্রকাশিত হয় না।",
    temperature: "তাপমাত্রা", celsius: "°সে", fahrenheit: "°ফা", connection: "সংযোগ",
    retryWeather: "আবহাওয়া পুনরায় নিন", globalSelector: "গ্লোবাল নির্বাচক", notSupported: "এই ডিভাইসে সমর্থিত নয়"
  },
  ar: {
    chats: "الدردشات", feed: "المنشورات", adopt: "التبني", ads: "الإعلانات", me: "حسابي",
    settings: "الإعدادات", about: "حول", admin: "الإدارة", signOut: "تسجيل الخروج",
    signIn: "تسجيل الدخول", createAccount: "إنشاء حساب",
    tagline: "ربط الناس · مستقبل رقمي أفضل",
    poweredBy: "مشغل بواسطة Raflido Studios", badges: "شارات إيمارني",
    weather: "الطقس", location: "الموقع", search: "بحث", sendMessage: "إرسال رسالة",
    reply: "رد", react: "تفاعل", delete: "حذف", edit: "تعديل", save: "حفظ", cancel: "إلغاء",
    confirm: "تأكيد", loading: "جارٍ التحميل…", retry: "إعادة المحاولة", offline: "غير متصل", online: "متصل",
    notifications: "الإشعارات", calls: "المكالمات", camera: "الكاميرا", microphone: "الميكروفون",
    shareScreen: "مشاركة الشاشة", whiteboard: "السبورة", profile: "الملف الشخصي", groups: "المجموعات",
    friends: "الأصدقاء", logout: "تسجيل الخروج", email: "البريد الإلكتروني", password: "كلمة المرور", displayName: "الاسم الظاهر",
    hourly: "كل ساعة", daily: "توقعات 3 أيام", feelsLike: "الإحساس", humidity: "الرطوبة",
    wind: "الرياح", sunrise: "الشروق", sunset: "الغروب", clearLocation: "مسح الموقع",
    favorite: "المفضلة", recent: "الأخيرة", preciseGps: "استخدام موقعي الدقيق", autoIp: "تلقائي IP",
    chooseContinent: "اختر القارة", chooseCountry: "اختر البلد", chooseCity: "ابحث عن مدينة أو منطقة",
    noResults: "لا توجد نتائج مطابقة", privacyNote: "تفاصيل العنوان تبقى على جهازك ولا تُنشر أبدًا.",
    temperature: "درجة الحرارة", celsius: "°م", fahrenheit: "°ف", connection: "الاتصال",
    retryWeather: "إعادة المحاولة للطقس", globalSelector: "المنتقي العالمي", notSupported: "غير مدعوم على هذا الجهاز"
  },
  es: {
    chats: "Chats", feed: "Inicio", adopt: "Adoptar", ads: "Anuncios", me: "Yo",
    settings: "Ajustes", about: "Acerca de", admin: "Admin", signOut: "Cerrar sesión",
    signIn: "Iniciar sesión", createAccount: "Crear cuenta",
    tagline: "Conectando Personas · Mejor Futuro Digital",
    poweredBy: "Desarrollado por Raflido Studios", badges: "Insignias de Emarni",
    weather: "Clima", location: "Ubicación", search: "Buscar", sendMessage: "Enviar mensaje",
    reply: "Responder", react: "Reaccionar", delete: "Eliminar", edit: "Editar", save: "Guardar", cancel: "Cancelar",
    confirm: "Confirmar", loading: "Cargando…", retry: "Reintentar", offline: "Sin conexión", online: "En línea",
    notifications: "Notificaciones", calls: "Llamadas", camera: "Cámara", microphone: "Micrófono",
    shareScreen: "Compartir pantalla", whiteboard: "Pizarra", profile: "Perfil", groups: "Grupos",
    friends: "Amigos", logout: "Cerrar sesión", email: "Correo", password: "Contraseña", displayName: "Nombre visible",
    hourly: "Por hora", daily: "Pronóstico de 3 días", feelsLike: "Sensación", humidity: "Humedad",
    wind: "Viento", sunrise: "Amanecer", sunset: "Atardecer", clearLocation: "Borrar ubicación",
    favorite: "Favorito", recent: "Recientes", preciseGps: "Usar mi ubicación exacta", autoIp: "IP automática",
    chooseContinent: "Elige continente", chooseCountry: "Elige país", chooseCity: "Buscar ciudad o región",
    noResults: "Sin resultados", privacyNote: "La dirección permanece en tu dispositivo y nunca se publica.",
    temperature: "Temperatura", celsius: "°C", fahrenheit: "°F", connection: "Conexión",
    retryWeather: "Reintentar clima", globalSelector: "Selector global", notSupported: "No compatible en este dispositivo"
  },
  fr: {
    chats: "Discussions", feed: "Fil", adopt: "Adopter", ads: "Pubs", me: "Moi",
    settings: "Paramètres", about: "À propos", admin: "Admin", signOut: "Déconnexion",
    signIn: "Connexion", createAccount: "Créer un compte",
    tagline: "Connecter les gens · Meilleur avenir numérique",
    poweredBy: "Propulsé par Raflido Studios", badges: "Badges Emarni",
    weather: "Météo", location: "Localisation", search: "Rechercher", sendMessage: "Envoyer un message",
    reply: "Répondre", react: "Réagir", delete: "Supprimer", edit: "Modifier", save: "Enregistrer", cancel: "Annuler",
    confirm: "Confirmer", loading: "Chargement…", retry: "Réessayer", offline: "Hors ligne", online: "En ligne",
    notifications: "Notifications", calls: "Appels", camera: "Caméra", microphone: "Microphone",
    shareScreen: "Partager l'écran", whiteboard: "Tableau blanc", profile: "Profil", groups: "Groupes",
    friends: "Amis", logout: "Déconnexion", email: "E-mail", password: "Mot de passe", displayName: "Nom affiché",
    hourly: "Par heure", daily: "Prévisions sur 3 jours", feelsLike: "Ressenti", humidity: "Humidité",
    wind: "Vent", sunrise: "Lever du jour", sunset: "Coucher du soleil", clearLocation: "Effacer la position",
    favorite: "Favori", recent: "Récents", preciseGps: "Utiliser ma position précise", autoIp: "IP auto",
    chooseContinent: "Choisir un continent", chooseCountry: "Choisir un pays", chooseCity: "Rechercher ville ou région",
    noResults: "Aucun résultat", privacyNote: "L'adresse reste sur votre appareil et n'est jamais publiée.",
    temperature: "Température", celsius: "°C", fahrenheit: "°F", connection: "Connexion",
    retryWeather: "Réessayer la météo", globalSelector: "Sélecteur mondial", notSupported: "Non pris en charge sur cet appareil"
  },
  de: {
    chats: "Chats", feed: "Feed", adopt: "Adoptieren", ads: "Werbung", me: "Ich",
    settings: "Einstellungen", about: "Über", admin: "Admin", signOut: "Abmelden",
    signIn: "Anmelden", createAccount: "Konto erstellen",
    tagline: "Menschen verbinden · Bessere digitale Zukunft",
    poweredBy: "Bereitgestellt von Raflido Studios", badges: "Emarni-Abzeichen",
    weather: "Wetter", location: "Standort", search: "Suchen", sendMessage: "Nachricht senden",
    reply: "Antworten", react: "Reagieren", delete: "Löschen", edit: "Bearbeiten", save: "Speichern", cancel: "Abbrechen",
    confirm: "Bestätigen", loading: "Wird geladen…", retry: "Erneut versuchen", offline: "Offline", online: "Online",
    notifications: "Benachrichtigungen", calls: "Anrufe", camera: "Kamera", microphone: "Mikrofon",
    shareScreen: "Bildschirm teilen", whiteboard: "Whiteboard", profile: "Profil", groups: "Gruppen",
    friends: "Freunde", logout: "Abmelden", email: "E-Mail", password: "Passwort", displayName: "Anzeigename",
    hourly: "Stündlich", daily: "3-Tage-Vorhersage", feelsLike: "Gefühlt wie", humidity: "Luftfeuchtigkeit",
    wind: "Wind", sunrise: "Sonnenaufgang", sunset: "Sonnenuntergang", clearLocation: "Standort löschen",
    favorite: "Favorit", recent: "Zuletzt", preciseGps: "Genauen Standort verwenden", autoIp: "Auto-IP",
    chooseContinent: "Kontinent wählen", chooseCountry: "Land wählen", chooseCity: "Stadt oder Region suchen",
    noResults: "Keine Treffer", privacyNote: "Adressdaten bleiben auf Ihrem Gerät und werden nie veröffentlicht.",
    temperature: "Temperatur", celsius: "°C", fahrenheit: "°F", connection: "Verbindung",
    retryWeather: "Wetter erneut laden", globalSelector: "Globale Auswahl", notSupported: "Auf diesem Gerät nicht unterstützt"
  },
  hi: {
    chats: "चैट", feed: "फ़ीड", adopt: "गोद लें", ads: "विज्ञापन", me: "मैं",
    settings: "सेटिंग्स", about: "परिचय", admin: "एडमिन", signOut: "साइन आउट",
    signIn: "साइन इन", createAccount: "खाता बनाएं",
    tagline: "लोगों को जोड़ना · बेहतर डिजिटल भविष्य",
    poweredBy: "Raflido Studios द्वारा संचालित", badges: "इमार्नी बैज",
    weather: "मौसम", location: "स्थान", search: "खोजें", sendMessage: "संदेश भेजें",
    reply: "उत्तर", react: "प्रतिक्रिया", delete: "हटाएं", edit: "संपादन", save: "सहेजें", cancel: "रद्द करें",
    confirm: "पुष्टि करें", loading: "लोड हो रहा है…", retry: "पुनः प्रयास", offline: "ऑफ़लाइन", online: "ऑनलाइन",
    notifications: "सूचनाएं", calls: "कॉल", camera: "कैमरा", microphone: "माइक्रोफ़ोन",
    shareScreen: "स्क्रीन साझा करें", whiteboard: "व्हाइटबोर्ड", profile: "प्रोफ़ाइल", groups: "समूह",
    friends: "मित्र", logout: "साइन आउट", email: "ईमेल", password: "पासवर्ड", displayName: "प्रदर्शित नाम",
    hourly: "घंटावार", daily: "3 दिन का पूर्वानुमान", feelsLike: "महसूस", humidity: "आर्द्रता",
    wind: "हवा", sunrise: "सूर्योदय", sunset: "सूर्यास्त", clearLocation: "स्थान हटाएं",
    favorite: "पसंदीदा", recent: "हाल के", preciseGps: "सटीक स्थान उपयोग करें", autoIp: "स्वतः IP",
    chooseContinent: "महादेश चुनें", chooseCountry: "देश चुनें", chooseCity: "शहर या क्षेत्र खोजें",
    noResults: "कोई परिणाम नहीं", privacyNote: "पता विवरण आपके डिवाइस पर रहता है, प्रकाशित नहीं होता।",
    temperature: "तापमान", celsius: "°से", fahrenheit: "°फा", connection: "कनेक्शन",
    retryWeather: "मौसम पुनः लोड करें", globalSelector: "वैश्विक चयनकर्ता", notSupported: "इस डिवाइस पर समर्थित नहीं"
  },
  zh: {
    chats: "聊天", feed: "动态", adopt: "领养", ads: "广告", me: "我",
    settings: "设置", about: "关于", admin: "管理", signOut: "退出登录",
    signIn: "登录", createAccount: "创建账号",
    tagline: "连接彼此 · 更美好的数字未来",
    poweredBy: "由 Raflido Studios 提供支持", badges: "Emarni 徽章",
    weather: "天气", location: "位置", search: "搜索", sendMessage: "发送消息",
    reply: "回复", react: "回应", delete: "删除", edit: "编辑", save: "保存", cancel: "取消",
    confirm: "确认", loading: "加载中…", retry: "重试", offline: "离线", online: "在线",
    notifications: "通知", calls: "通话", camera: "摄像头", microphone: "麦克风",
    shareScreen: "共享屏幕", whiteboard: "白板", profile: "个人资料", groups: "群组",
    friends: "好友", logout: "退出登录", email: "邮箱", password: "密码", displayName: "昵称",
    hourly: "每小时", daily: "三天预报", feelsLike: "体感", humidity: "湿度",
    wind: "风", sunrise: "日出", sunset: "日落", clearLocation: "清除位置",
    favorite: "收藏", recent: "最近", preciseGps: "使用精确位置", autoIp: "自动 IP",
    chooseContinent: "选择大洲", chooseCountry: "选择国家", chooseCity: "搜索城市或地区",
    noResults: "未找到匹配结果", privacyNote: "地址详情仅保存在本设备，绝不会公开。",
    temperature: "温度", celsius: "°C", fahrenheit: "°F", connection: "连接状态",
    retryWeather: "重试天气", globalSelector: "全球选择器", notSupported: "此设备不支持"
  },
  ja: {
    chats: "チャット", feed: "フィード", adopt: "里親", ads: "広告", me: "自分",
    settings: "設定", about: "概要", admin: "管理", signOut: "ログアウト",
    signIn: "ログイン", createAccount: "アカウント作成",
    tagline: "人をつなぐ · より良いデジタルの未来",
    poweredBy: "Powered by Raflido Studios", badges: "Emarni バッジ",
    weather: "天気", location: "位置", search: "検索", sendMessage: "メッセージを送信",
    reply: "返信", react: "リアクション", delete: "削除", edit: "編集", save: "保存", cancel: "キャンセル",
    confirm: "確認", loading: "読み込み中…", retry: "再試行", offline: "オフライン", online: "オンライン",
    notifications: "通知", calls: "通話", camera: "カメラ", microphone: "マイク",
    shareScreen: "画面共有", whiteboard: "ホワイトボード", profile: "プロフィール", groups: "グループ",
    friends: "フレンド", logout: "ログアウト", email: "メール", password: "パスワード", displayName: "表示名",
    hourly: "時間ごと", daily: "3日間予報", feelsLike: "体感", humidity: "湿度",
    wind: "風", sunrise: "日の出", sunset: "日の入り", clearLocation: "位置をクリア",
    favorite: "お気に入り", recent: "最近", preciseGps: "正確な位置を使用", autoIp: "自動 IP",
    chooseContinent: "大陸を選択", chooseCountry: "国を選択", chooseCity: "都市・地域を検索",
    noResults: "該当する場所が見つかりません", privacyNote: "住所情報はこの端末にのみ保存され、公開されません。",
    temperature: "気温", celsius: "°C", fahrenheit: "°F", connection: "接続",
    retryWeather: "天気を再読み込み", globalSelector: "グローバル選択", notSupported: "このデバイスでは非対応"
  }
};

const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function t(key, lang = null) {
  const active = lang || (DICT[document.documentElement.lang] ? document.documentElement.lang : "en");
  return (DICT[active] && DICT[active][key]) || DICT.en[key] || key;
}

export function dirFor(code) {
  return LANGUAGES.find(l => l.code === code)?.dir || "ltr";
}

export function langName(code) {
  return LANGUAGES.find(l => l.code === code)?.name || code;
}

// Locale-aware number and date helpers (no external library).
export function fmtNumber(value, lang = null) {
  try { return new Intl.NumberFormat(lang || document.documentElement.lang || "en").format(Number(value) || 0); }
  catch { return String(value); }
}
export function fmtDate(value, lang = null, style = "medium") {
  try { return new Intl.DateTimeFormat(lang || document.documentElement.lang || "en", { dateStyle: style }).format(new Date(value)); }
  catch { return new Date(value).toLocaleDateString(); }
}

export function applyLanguage(lang = "en") {
  const meta = LANGUAGES.find(l => l.code === lang) || LANGUAGES[0];
  document.documentElement.lang = meta.code;
  document.documentElement.dir = meta.dir;
  $$("[data-nav]").forEach(btn => {
    const k = btn.dataset.nav;
    const span = btn.querySelector("span");
    if (span && DICT[meta.code]?.[k]) span.textContent = DICT[meta.code][k];
  });
  // Generic translatable elements marked with data-i18n="key".
  $$("[data-i18n]").forEach(el => {
    const label = t(el.dataset.i18n, meta.code);
    if (label && !el.dataset.i18nKeep) el.textContent = label;
  });
  const tag = document.querySelector(".brand-tag");
  if (tag && DICT[meta.code]?.tagline) tag.textContent = DICT[meta.code].tagline;
  try {
    localStorage.setItem("emarni-lang", meta.code);
    const prefs = JSON.parse(localStorage.getItem("emarni-prefs-v3") || "{}");
    prefs.lang = meta.code;
    localStorage.setItem("emarni-prefs-v3", JSON.stringify(prefs));
  } catch { /* private mode */ }
}

import * as Localization from "expo-localization";
import { I18n } from "i18n-js";
import { appStrings } from "./strings";

/**
 * Sign-in screen strings, as flat keys. The signed-in app's strings live in
 * src/strings, one file per screen, under "<screen>.<key>". Read any of them
 * through useT() (src/useT.ts), never i18n.t() in a component: the React
 * Compiler caches a call with constant arguments, so a global i18n.t() keeps
 * showing the old language after a switch.
 */
const signInEn = {
    // HOME
    appName: "GetMyHelp",
    landingLine1: "Domestic help,",
    landingLine2: "organised by your society.",
    landingSub: "Verified helpers. Agreed rates. Leave, covered.",
    chatAsk: "Didi, aaj nahi aa paungi",
    chatReply: "No worries — Sunita is covering.",
    heroEyebrow: "Organised by your society",
    heroCardName: "Sunita",
    heroCardRole: "Cleaning · Utensils",
    heroCardPresent: "Present",
    heroCardToday: "Today",
    tagline: "Trusted help for your home",
    getStarted: "Get Started",
    heroLine1: "Everyday help,",
    heroLine2: "organised.",
    heroTaglineA: "Verified helpers, society-agreed rates",
    heroTaglineB: "and attendance — in one place.",
    heroCardBubble: "Arrived at 8:42 AM",
    heroCardGreat: "Great!",
    heroCardTotal: "Total",
    heroCardMid: "Days worked this month",
    heroCardMonth: "month",
    heroCardValue: "26",
    termsNote: "By continuing, you agree to our",
    terms: "Terms",
    termsAnd: "and",
    privacy: "Privacy Policy",
    termsTail: "",

    // PHONE
    phoneTitle: "Enter your phone number",
    phoneSubtitle: "We’ll send you an OTP to continue",
    phonePlaceholder: "Enter phone number",
    getOtp: "Get OTP",
    phoneError: "Please enter a valid 10-digit phone number",

    // OTP
    otpTitle: "Enter OTP",
    otpSubtitle: "We've sent a 6-digit code to your phone.",
    otpError: "Please enter the 6-digit OTP",
    verifyContinue: "Verify & Continue",
    didntReceive: "Didn’t receive the code?",
    resend: "Resend",

    // LOCATION
    step1: "Step 1 of 3",
    whereDoYouLive: "Where do you live?",
    locationSubtitle: "Search and choose your residential community.",
    areaDetected: "detected",
    selectSociety: "Select your society",
    useCurrentLocation: "Use my current location",
    fetchingLocation: "Fetching location...",
    locationPermissionError:
      "Location access is required to detect nearby societies.",
    locationFetchError: "Unable to fetch current location",
    continue: "Continue",
    enterLocationManually: "Enter location manually",


    // TOWER
    step2: "Step 2 of 3",
    selectTower: "What's your flat or house number?",
    towerSubtitle: "Enter your exact flat or house number.",
    seeMore: "See more",
    showLess: "Show less",

    step3: "Step 3 of 3",
    houseTitle: "What’s your house number?",
    houseSubtitle: "Enter your exact house number",
    houseError: "Please enter your house number",
    housePlaceholder: "e.g. 116C",

    selectPlan: "Select your plan",
    planSubtitle: "Choose a membership that fits your home",
    mostPopular: "Most Popular",
    perMonth: "/ month",
    getPlan: "Get Plan",

    // DASHBOARD
    greeting: "Good Morning",
    homeOverview: "Here's your home help overview.",
    activeMaids: "Active Maids",
    quickActions: "Quick Actions",
    emergencyHelp: "Emergency Help",

    // LANGUAGE
    chooseLanguage: "Choose Language",
};

const signInHi: Record<keyof typeof signInEn, string> = {
    // HOME
    appName: "GetMyHelp",
    landingLine1: "घरेलू मदद,",
    landingLine2: "आपकी सोसाइटी के साथ व्यवस्थित।",
    landingSub: "सत्यापित सहायक। तय दरें। छुट्टी में भी मदद।",
    chatAsk: "Didi, aaj nahi aa paungi",
    chatReply: "कोई बात नहीं — आज सुनीता आ रही हैं।",
    heroEyebrow: "आपकी सोसाइटी द्वारा व्यवस्थित",
    heroCardName: "सुनीता",
    heroCardRole: "सफ़ाई · बर्तन",
    heroCardPresent: "उपस्थित",
    heroCardToday: "आज",
    tagline: "आपके घर के लिए भरोसेमंद मदद",
    getStarted: "शुरू करें",
    heroLine1: "रोज़ की मदद,",
    heroLine2: "व्यवस्थित।",
    heroTaglineA: "सत्यापित सहायक, सोसाइटी द्वारा तय दरें",
    heroTaglineB: "और हाज़िरी — सब एक जगह।",
    heroCardBubble: "सुबह 8:42 बजे पहुँचीं",
    heroCardGreat: "बढ़िया!",
    heroCardTotal: "कुल",
    heroCardMid: "इस महीने काम के दिन",
    heroCardMonth: "महीने",
    heroCardValue: "26",
    termsNote: "जारी रखने पर आप हमारी",
    terms: "शर्तों",
    termsAnd: "और",
    privacy: "गोपनीयता नीति",
    termsTail: "से सहमत होते हैं।",

    // PHONE
    phoneTitle: "मोबाइल नंबर दर्ज करें",
    phoneSubtitle: "आगे बढ़ने के लिए हम आपको OTP भेजेंगे",
    phonePlaceholder: "मोबाइल नंबर दर्ज करें",
    getOtp: "OTP प्राप्त करें",
    phoneError: "कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें",

    otpSubtitle: "हमने आपके फोन पर 6 अंकों का कोड भेजा है।",
    otpError: "कृपया 6 अंकों का OTP दर्ज करें",
    verifyContinue: "सत्यापित करें और आगे बढ़ें",
    didntReceive: "कोड नहीं मिला?",
    resend: "दोबारा भेजें",
    otpTitle: "OTP दर्ज करें",

    step1: "चरण 1 / 3",
    whereDoYouLive: "आप कहाँ रहते हैं?",
    locationSubtitle: "अपनी रेसिडेंशियल सोसाइटी चुनें।",
    areaDetected: "पता चला",
    selectSociety: "अपनी सोसाइटी चुनें",
    useCurrentLocation: "मेरी वर्तमान लोकेशन का उपयोग करें",
    fetchingLocation: "लोकेशन प्राप्त की जा रही है...",
    enterLocationManually: "लोकेशन ख़ुद दर्ज करें",
    locationPermissionError: "पास की सोसाइटी खोजने के लिए लोकेशन की अनुमति आवश्यक है।",
    locationFetchError: "लोकेशन प्राप्त नहीं हो सकी",
    continue: "आगे बढ़ें",

    step2: "चरण 2 / 3",
    selectTower: "आपका फ्लैट या मकान नंबर क्या है?",
    towerSubtitle: "अपना सटीक फ्लैट या मकान नंबर दर्ज करें।",
    seeMore: "और देखें",
    showLess: "कम दिखाएं",

    step3: "चरण 3 / 3",
    houseTitle: "आपका घर नंबर क्या है?",
    houseSubtitle: "अपना सटीक घर नंबर दर्ज करें",
    houseError: "कृपया घर नंबर दर्ज करें",
    housePlaceholder: "जैसे 116C",

    selectPlan: "अपनी योजना चुनें",
    planSubtitle: "अपने घर के लिए उपयुक्त सदस्यता चुनें",
    mostPopular: "सबसे लोकप्रिय",
    perMonth: "/ माह",
    getPlan: "योजना लें",

    greeting: "शुभ प्रभात",
    homeOverview: "यह आपकी होम हेल्प जानकारी है।",
    activeMaids: "सक्रिय मेड",
    quickActions: "त्वरित क्रियाएँ",
    emergencyHelp: "आपातकालीन सहायता",


    // LANGUAGE
    chooseLanguage: "भाषा चुनें",
};

export type SignInKey = keyof typeof signInEn;

const i18n = new I18n({
  en: { ...signInEn, ...appStrings.en },
  hi: { ...signInHi, ...appStrings.hi },
});

// SAFE locale detection for modern expo-localization
const locales = Localization.getLocales();
const deviceLocale = locales && locales.length > 0 ? locales[0].languageCode : "en";

// Until LanguageProvider reads the saved choice: Hindi only for a Hindi phone.
i18n.locale = deviceLocale?.split("-")[0] === "hi" ? "hi" : "en";
i18n.enableFallback = true;

export default i18n;

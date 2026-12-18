import type { LanguageCode } from '@/types/bi';

export interface PerformanceAlertCopy {
  monthlyRevenueTitle: string;
  grossProfitMarginTitle: string;
  operatingExpensesTitle: string;
  inventoryValueTitle: string;
  productSalesPrefix: string;
  productMarginPrefix: string;
  priorSuffix: string;
  maSuffix: string;
  upperFenceLabel: string;
  thresholdSuffix: string;
  currentVsPriorPeriod: string;
  methodPeriodPct: string;
  methodZScore: string;
  methodIqrFence: string;
  methodIqrUpperFence: string;
  methodPeriodMaSuffix: string;
  methodPctDelta: string;
  methodProductChange: string;
  methodProductFloor: string;
  methodKpiDelta: string;
  noteRevenue: string;
  noteOpex: string;
  noteInventory: string;
  noteKpi: string;
  revenueReason: (isDrop: boolean, absPct: number, pct: number, prevLabel: string, zText: string) => string;
  marginReason: (diffAbs: number, threshold: number) => string;
  marginNote: (revFormatted: string, cogsFormatted: string) => string;
  opexReason: (pct: number, prevLabel: string, zText: string) => string;
  inventoryReason: (increased: boolean, absPct: number, prevLabel: string) => string;
  productDeclineReason: (name: string, absPct: number) => string;
  productDeclineNote: (category: string, units: number) => string;
  productLowMarginReason: (name: string, marginPct: number, floorPct: number) => string;
  productLowMarginNote: (revFormatted: string, cogsFormatted: string) => string;
  kpiReason: (metricName: string, deltaText: string) => string;
}

const ALERT_COPY: Record<LanguageCode, PerformanceAlertCopy> = {
  en: {
    monthlyRevenueTitle: 'Monthly Revenue',
    grossProfitMarginTitle: 'Gross Profit Margin',
    operatingExpensesTitle: 'Operating Expenses',
    inventoryValueTitle: 'Inventory Value',
    productSalesPrefix: 'Product Sales',
    productMarginPrefix: 'Product Margin',
    priorSuffix: 'prior',
    maSuffix: 'MA',
    upperFenceLabel: 'Upper fence:',
    thresholdSuffix: 'threshold',
    currentVsPriorPeriod: 'Current vs Prior Period',
    methodPeriodPct: 'Period % Change',
    methodZScore: 'Z-Score',
    methodIqrFence: 'IQR Fence',
    methodIqrUpperFence: 'IQR Upper Fence',
    methodPeriodMaSuffix: 'Period MA',
    methodPctDelta: 'Percentage-Point Delta',
    methodProductChange: 'Product Period-over-Period % Change',
    methodProductFloor: 'Product Margin Floor Check',
    methodKpiDelta: 'KPI Period-over-Period Delta',
    noteRevenue: 'Based strictly on recorded period revenues; no external root cause assumed.',
    noteOpex: 'Reflects recorded operating_expenses totals only.',
    noteInventory: 'Derived from recorded inventory snapshots.',
    noteKpi: 'Calculated from active dataset records.',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `Revenue decreased by ${absPct.toFixed(1)}% compared to ${prevLabel}${zText}.`
        : `Revenue increased by ${pct.toFixed(1)}% compared to ${prevLabel}${zText}.`,
    marginReason: (diffAbs, threshold) =>
      `Gross profit margin declined by ${diffAbs.toFixed(1)} percentage points (exceeding ${threshold.toFixed(1)} pt threshold).`,
    marginNote: (revFormatted, cogsFormatted) =>
      `Latest Revenue ${revFormatted}, COGS ${cogsFormatted}.`,
    opexReason: (pct, prevLabel, zText) =>
      `Operating expenses jumped by ${pct.toFixed(1)}% above ${prevLabel}${zText}.`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `Inventory valuation ${increased ? 'increased' : 'decreased'} by ${absPct.toFixed(1)}% vs ${prevLabel}.`,
    productDeclineReason: (name, absPct) =>
      `Sales for "${name}" dropped by ${absPct.toFixed(1)}% vs prior period.`,
    productDeclineNote: (category, units) =>
      `Category: ${category}; Units sold overall: ${units}.`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `Product "${name}" gross margin (${marginPct.toFixed(1)}%) is below configured floor (${floorPct}%).`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `Total Revenue: ${revFormatted}, COGS: ${cogsFormatted}.`,
    kpiReason: (metricName, deltaText) =>
      `${metricName} changed by ${deltaText} compared to the previous window.`,
  },
  hi: {
    monthlyRevenueTitle: 'मासिक राजस्व',
    grossProfitMarginTitle: 'सकल लाभ मार्जिन',
    operatingExpensesTitle: 'संचालन व्यय',
    inventoryValueTitle: 'इन्वेंटरी मूल्य',
    productSalesPrefix: 'उत्पाद बिक्री',
    productMarginPrefix: 'उत्पाद मार्जिन',
    priorSuffix: 'पिछला',
    maSuffix: 'औसत',
    upperFenceLabel: 'ऊपरी सीमा:',
    thresholdSuffix: 'सीमा',
    currentVsPriorPeriod: 'वर्तमान बनाम पिछली अवधि',
    methodPeriodPct: 'अवधि % परिवर्तन',
    methodZScore: 'Z-स्कोर',
    methodIqrFence: 'IQR सीमा',
    methodIqrUpperFence: 'IQR ऊपरी सीमा',
    methodPeriodMaSuffix: 'अवधि MA',
    methodPctDelta: 'प्रतिशत-अंक अंतर',
    methodProductChange: 'उत्पाद अवधि-दर-अवधि % परिवर्तन',
    methodProductFloor: 'उत्पाद न्यूनतम मार्जिन जांच',
    methodKpiDelta: 'KPI अवधि-दर-अवधि अंतर',
    noteRevenue: 'केवल दर्ज अवधि राजस्व पर आधारित; कोई बाहरी कारण नहीं माना गया।',
    noteOpex: 'केवल दर्ज संचालन व्यय योग को दर्शाता है।',
    noteInventory: 'दर्ज इन्वेंटरी स्नैपशॉट से प्राप्त।',
    noteKpi: 'सक्रिय डेटासेट रिकॉर्ड से गणना की गई।',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `${prevLabel} की तुलना में राजस्व में ${absPct.toFixed(1)}% की कमी हुई${zText}।`
        : `${prevLabel} की तुलना में राजस्व में ${pct.toFixed(1)}% की वृद्धि हुई${zText}।`,
    marginReason: (diffAbs, threshold) =>
      `सकल लाभ मार्जिन ${diffAbs.toFixed(1)} प्रतिशत अंक गिरा (${threshold.toFixed(1)} अंक सीमा से अधिक)।`,
    marginNote: (revFormatted, cogsFormatted) =>
      `नवीनतम राजस्व ${revFormatted}, COGS ${cogsFormatted}।`,
    opexReason: (pct, prevLabel, zText) =>
      `${prevLabel} की तुलना में संचालन व्यय ${pct.toFixed(1)}% बढ़ा${zText}।`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `${prevLabel} की तुलना में इन्वेंटरी मूल्य ${absPct.toFixed(1)}% ${increased ? 'बढ़ा' : 'घटा'}।`,
    productDeclineReason: (name, absPct) =>
      `पिछली अवधि की तुलना में "${name}" की बिक्री ${absPct.toFixed(1)}% कम हुई।`,
    productDeclineNote: (category, units) =>
      `श्रेणी: ${category}; कुल बेची गई इकाइयाँ: ${units}।`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `उत्पाद "${name}" का सकल मार्जिन (${marginPct.toFixed(1)}%) निर्धारित सीमा (${floorPct}%) से कम है।`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `कुल राजस्व: ${revFormatted}, COGS: ${cogsFormatted}।`,
    kpiReason: (metricName, deltaText) =>
      `पिछली अवधि की तुलना में ${metricName} में ${deltaText} का बदलाव हुआ।`,
  },
  kn: {
    monthlyRevenueTitle: 'ಮಾಸಿಕ ಆದಾಯ',
    grossProfitMarginTitle: 'ಸ್ಥೂಲ ಲಾಭದ ಮಾರ್ಜಿನ್',
    operatingExpensesTitle: 'ಕಾರ್ಯಾಚರಣೆ ವೆಚ್ಚಗಳು',
    inventoryValueTitle: 'ದಾಸ್ತಾನು ಮೌಲ್ಯ',
    productSalesPrefix: 'ಉತ್ಪನ್ನ ಮಾರಾಟ',
    productMarginPrefix: 'ಉತ್ಪನ್ನ ಮಾರ್ಜಿನ್',
    priorSuffix: 'ಹಿಂದಿನದು',
    maSuffix: 'ಸರಾಸರಿ',
    upperFenceLabel: 'ಮೇಲಿನ ಮಿತಿ:',
    thresholdSuffix: 'ಮಿತಿ',
    currentVsPriorPeriod: 'ಪ್ರಸ್ತುತ ಮತ್ತು ಹಿಂದಿನ ಅವಧಿ',
    methodPeriodPct: 'ಅವಧಿ % ಬದಲಾವಣೆ',
    methodZScore: 'Z-ಸ್ಕೋರ್',
    methodIqrFence: 'IQR ಮಿತಿ',
    methodIqrUpperFence: 'IQR ಮೇಲಿನ ಮಿತಿ',
    methodPeriodMaSuffix: 'ಅವಧಿ MA',
    methodPctDelta: 'ಶೇಕಡಾವಾರು ವ್ಯತ್ಯಾಸ',
    methodProductChange: 'ಉತ್ಪನ್ನ ಅವಧಿ-ಪ್ರತಿ-% ಬದಲಾವಣೆ',
    methodProductFloor: 'ಉತ್ಪನ್ನ ಕನಿಷ್ಠ ಮಾರ್ಜಿನ್ ಪರಿಶೀಲನೆ',
    methodKpiDelta: 'KPI ಅವಧಿ ವ್ಯತ್ಯಾಸ',
    noteRevenue: 'ದಾಖಲಾದ ಅವಧಿಯ ಆದಾಯದ ಆಧಾರದ ಮೇಲೆ ಮಾತ್ರ; ಯಾವುದೇ ಬಾಹ್ಯ ಕಾರಣ ಊಹಿಸಲಾಗಿಲ್ಲ.',
    noteOpex: 'ದಾಖಲಾದ ಕಾರ್ಯಾಚರಣೆ ವೆಚ್ಚದ ಮೊತ್ತವನ್ನು ಮಾತ್ರ ಪ್ರತಿಬಿಂಬಿಸುತ್ತದೆ.',
    noteInventory: 'ದಾಖಲಾದ ದಾಸ್ತಾನು ಮಾಹಿತಿಯಿಂದ ಪಡೆಯಲಾಗಿದೆ.',
    noteKpi: 'ಸಕ್ರಿಯ ಡೇಟಾಸೆಟ್ ದಾಖಲೆಗಳಿಂದ ಲೆಕ್ಕಹಾಕಲಾಗಿದೆ.',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `${prevLabel} ಗೆ ಹೋಲಿಸಿದರೆ ಆದಾಯವು ${absPct.toFixed(1)}% ಕಡಿಮೆಯಾಗಿದೆ${zText}.`
        : `${prevLabel} ಗೆ ಹೋಲಿಸಿದರೆ ಆದಾಯವು ${pct.toFixed(1)}% ಹೆಚ್ಚಾಗಿದೆ${zText}.`,
    marginReason: (diffAbs, threshold) =>
      `ಸ್ಥೂಲ ಲಾಭದ ಮಾರ್ಜಿನ್ ${diffAbs.toFixed(1)} ಶೇಕಡಾ ಅಂಶಗಳಷ್ಟು ಇಳಿದಿದೆ (${threshold.toFixed(1)} ಮಿತಿ ಮೀರಿದೆ).`,
    marginNote: (revFormatted, cogsFormatted) =>
      `ಇತ್ತೀಚಿನ ಆದಾಯ ${revFormatted}, COGS ${cogsFormatted}.`,
    opexReason: (pct, prevLabel, zText) =>
      `${prevLabel} ಕ್ಕಿಂತ ಕಾರ್ಯಾಚರಣೆ ವೆಚ್ಚವು ${pct.toFixed(1)}% ಹೆಚ್ಚಾಗಿದೆ${zText}.`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `${prevLabel} ಗೆ ಹೋಲಿಸಿದರೆ ದಾಸ್ತಾನು ಮೌಲ್ಯವು ${absPct.toFixed(1)}% ${increased ? 'ಹೆಚ್ಚಾಗಿದೆ' : 'ಕಡಿಮೆಯಾಗಿದೆ'}.`,
    productDeclineReason: (name, absPct) =>
      `ಹಿಂದಿನ ಅವಧಿಗೆ ಹೋಲಿಸಿದರೆ "${name}" ಮಾರಾಟವು ${absPct.toFixed(1)}% ಕುಸಿದಿದೆ.`,
    productDeclineNote: (category, units) =>
      `ವರ್ಗ: ${category}; ಒಟ್ಟು ಮಾರಾಟವಾದ ಘಟಕಗಳು: ${units}.`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `"${name}" ಉತ್ಪನ್ನದ ಸ್ಥೂಲ ಮಾರ್ಜಿನ್ (${marginPct.toFixed(1)}%) ನಿಗದಿತ ಮಿತಿಗಿಂತ (${floorPct}%) ಕಡಿಮೆಯಿದೆ.`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `ಒಟ್ಟು ಆದಾಯ: ${revFormatted}, COGS: ${cogsFormatted}.`,
    kpiReason: (metricName, deltaText) =>
      `ಹಿಂದಿನ ಅವಧಿಗೆ ಹೋಲಿಸಿದರೆ ${metricName} ${deltaText} ಬದಲಾಗಿದೆ.`,
  },
  te: {
    monthlyRevenueTitle: 'నెలవారీ ఆదాయం',
    grossProfitMarginTitle: 'స్థూల లాభ మార్జిన్',
    operatingExpensesTitle: 'నిర్వహణ ఖర్చులు',
    inventoryValueTitle: 'ఇన్వెంటరీ విలువ',
    productSalesPrefix: 'ఉత్పత్తి అమ్మకాలు',
    productMarginPrefix: 'ఉత్పత్తి మార్జిన్',
    priorSuffix: 'మునుపటిది',
    maSuffix: 'సగటు',
    upperFenceLabel: 'ఎగువ పరిమితి:',
    thresholdSuffix: 'పరిమితి',
    currentVsPriorPeriod: 'ప్రస్తుతం vs మునుపటి కాలం',
    methodPeriodPct: 'కాలం % మార్పు',
    methodZScore: 'Z-స్కోర్',
    methodIqrFence: 'IQR పరిమితి',
    methodIqrUpperFence: 'IQR ఎగువ పరిమితి',
    methodPeriodMaSuffix: 'కాలం MA',
    methodPctDelta: 'శాతం-పాయింట్ల వ్యత్యాసం',
    methodProductChange: 'ఉత్పత్తి కాలానుగుణ % మార్పు',
    methodProductFloor: 'ఉత్పత్తి కనీస మార్జిన్ తనిఖీ',
    methodKpiDelta: 'KPI కాలానుగుణ మార్పు',
    noteRevenue: 'నమోదైన కాల ఆదాయంపై మాత్రమే ఆధారితం; బాహ్య కారణాలు ఊహించబడలేదు.',
    noteOpex: 'నమోదైన నిర్వహణ ఖర్చుల మొత్తాలను మాత్రమే చూపిస్తుంది.',
    noteInventory: 'నమోదైన ఇన్వెంటరీ వివరాల నుండి తీసుకోబడింది.',
    noteKpi: 'యాక్టివ్ డేటాసెట్ రికార్డుల నుండి లెక్కించబడింది.',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `${prevLabel} తో పోలిస్తే ఆదాయం ${absPct.toFixed(1)}% తగ్గింది${zText}.`
        : `${prevLabel} తో పోలిస్తే ఆదాయం ${pct.toFixed(1)}% పెరిగింది${zText}.`,
    marginReason: (diffAbs, threshold) =>
      `స్థూల లాభ మార్జిన్ ${diffAbs.toFixed(1)} శాతం పాయింట్లు తగ్గింది (${threshold.toFixed(1)} పరిమితికి మించి).`,
    marginNote: (revFormatted, cogsFormatted) =>
      `తాజా ఆదాయం ${revFormatted}, COGS ${cogsFormatted}.`,
    opexReason: (pct, prevLabel, zText) =>
      `${prevLabel} కంటే నిర్వహణ ఖర్చులు ${pct.toFixed(1)}% పెరిగాయి${zText}.`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `${prevLabel} తో పోలిస్తే ఇన్వెంటరీ విలువ ${absPct.toFixed(1)}% ${increased ? 'పెరిగింది' : 'తగ్గింది'}.`,
    productDeclineReason: (name, absPct) =>
      `మునుపటి కాలంతో పోలిస్తే "${name}" అమ్మకాలు ${absPct.toFixed(1)}% తగ్గాయి.`,
    productDeclineNote: (category, units) =>
      `వర్గం: ${category}; మొత్తం అమ్మిన యూనిట్లు: ${units}.`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `"${name}" ఉత్పత్తి స్థూల మార్జిన్ (${marginPct.toFixed(1)}%) కనీస పరిమితి (${floorPct}%) కంటే తక్కువగా ఉంది.`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `మొత్తం ఆదాయం: ${revFormatted}, COGS: ${cogsFormatted}.`,
    kpiReason: (metricName, deltaText) =>
      `మునుపటి కాలంతో పోలిస్తే ${metricName} ${deltaText} మారింది.`,
  },
  ta: {
    monthlyRevenueTitle: 'மாதாந்திர வருவாய்',
    grossProfitMarginTitle: 'மொத்த லாப வரம்பு',
    operatingExpensesTitle: 'செயல்பாட்டு செலவுகள்',
    inventoryValueTitle: 'சரக்கு மதிப்பு',
    productSalesPrefix: 'தயாரிப்பு விற்பனை',
    productMarginPrefix: 'தயாரிப்பு வரம்பு',
    priorSuffix: 'முந்தையது',
    maSuffix: 'சராசரி',
    upperFenceLabel: 'மேல் வரம்பு:',
    thresholdSuffix: 'வரம்பு',
    currentVsPriorPeriod: 'தற்போது vs முந்தைய காலம்',
    methodPeriodPct: 'காலம் % மாற்றம்',
    methodZScore: 'Z-மதிப்பெண்',
    methodIqrFence: 'IQR வரம்பு',
    methodIqrUpperFence: 'IQR மேல் வரம்பு',
    methodPeriodMaSuffix: 'காலம் MA',
    methodPctDelta: 'சதவீதப் புள்ளி வேறுபாடு',
    methodProductChange: 'தயாரிப்பு கால மாற்றம் (%)',
    methodProductFloor: 'தயாரிப்பு குறைந்தபட்ச வரம்பு சோதனை',
    methodKpiDelta: 'KPI கால வேறுபாடு',
    noteRevenue: 'பதிவான வருவாய் தரவின் அடிப்படையில் மட்டுமே; வெளி காரணங்கள் அனுமானிக்கப்படவில்லை.',
    noteOpex: 'பதிவான செயல்பாட்டு செலவு மொத்தத்தை மட்டுமே காட்டுகிறது.',
    noteInventory: 'பதிவான சரக்கு விவரங்களிலிருந்து பெறப்பட்டது.',
    noteKpi: 'செயலில் உள்ள தரவுப் பதிவுகளிலிருந்து கணக்கிடப்பட்டது.',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `${prevLabel} உடன் ஒப்பிடுகையில் வருவாய் ${absPct.toFixed(1)}% குறைந்துள்ளது${zText}.`
        : `${prevLabel} உடன் ஒப்பிடுகையில் வருவாய் ${pct.toFixed(1)}% அதிகரித்துள்ளது${zText}.`,
    marginReason: (diffAbs, threshold) =>
      `மொத்த லாப வரம்பு ${diffAbs.toFixed(1)} சதவீத புள்ளிகள் குறைந்துள்ளது (${threshold.toFixed(1)} வரம்பை விட அதிகம்).`,
    marginNote: (revFormatted, cogsFormatted) =>
      `சமீபத்திய வருவாய் ${revFormatted}, COGS ${cogsFormatted}.`,
    opexReason: (pct, prevLabel, zText) =>
      `${prevLabel} ஐ விட செயல்பாட்டு செலவுகள் ${pct.toFixed(1)}% உயர்ந்துள்ளன${zText}.`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `${prevLabel} உடன் ஒப்பிடுகையில் சரக்கு மதிப்பு ${absPct.toFixed(1)}% ${increased ? 'அதிகரித்தது' : 'குறைந்தது'}.`,
    productDeclineReason: (name, absPct) =>
      `முந்தைய காலத்துடன் ஒப்பிடுகையில் "${name}" விற்பனை ${absPct.toFixed(1)}% குறைந்துள்ளது.`,
    productDeclineNote: (category, units) =>
      `பிரிவு: ${category}; மொத்த விற்பனை அலகுகள்: ${units}.`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `"${name}" தயாரிப்பு லாப வரம்பு (${marginPct.toFixed(1)}%) நிர்ணயிக்கப்பட்ட வரம்பை விட (${floorPct}%) குறைவாக உள்ளது.`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `மொத்த வருவாய்: ${revFormatted}, COGS: ${cogsFormatted}.`,
    kpiReason: (metricName, deltaText) =>
      `முந்தைய காலத்துடன் ஒப்பிடுகையில் ${metricName} ${deltaText} மாறியுள்ளது.`,
  },
  mr: {
    monthlyRevenueTitle: 'मासिक महसूल',
    grossProfitMarginTitle: 'सकल नफा मार्जिन',
    operatingExpensesTitle: 'कार्यकारी खर्च',
    inventoryValueTitle: 'साठा मूल्य',
    productSalesPrefix: 'उत्पादन विक्री',
    productMarginPrefix: 'उत्पादन मार्जिन',
    priorSuffix: 'मागील',
    maSuffix: 'सरासरी',
    upperFenceLabel: 'वरची मर्यादा:',
    thresholdSuffix: 'मर्यादा',
    currentVsPriorPeriod: 'सध्याचा vs मागील कालावधी',
    methodPeriodPct: 'कालावधी % बदल',
    methodZScore: 'Z-स्कोअर',
    methodIqrFence: 'IQR मर्यादा',
    methodIqrUpperFence: 'IQR वरची मर्यादा',
    methodPeriodMaSuffix: 'कालावधी MA',
    methodPctDelta: 'टक्केवारी-बिंदू फरक',
    methodProductChange: 'उत्पादन कालावधी % बदल',
    methodProductFloor: 'उत्पादन किमान मार्जिन तपासणी',
    methodKpiDelta: 'KPI कालावधी फरक',
    noteRevenue: 'फक्त नोंदवलेल्या कालावधीच्या महसूलावर आधारित; कोणतेही बाह्य कारण गृहीत धरलेले नाही.',
    noteOpex: 'फक्त नोंदवलेल्या कार्यकारी खर्चाची बेरीज दर्शवते.',
    noteInventory: 'नोंदवलेल्या साठा नोंदींमधून काढलेले.',
    noteKpi: 'सक्रिय डेटासेट नोंदींवरून मोजलेले.',
    revenueReason: (isDrop, absPct, pct, prevLabel, zText) =>
      isDrop
        ? `${prevLabel} च्या तुलनेत महसूल ${absPct.toFixed(1)}% कमी झाला${zText}.`
        : `${prevLabel} च्या तुलनेत महसूल ${pct.toFixed(1)}% वाढला${zText}.`,
    marginReason: (diffAbs, threshold) =>
      `सकल नफा मार्जिन ${diffAbs.toFixed(1)} टक्केवारी बिंदूंनी घटले (${threshold.toFixed(1)} मर्यादेपेक्षा जास्त).`,
    marginNote: (revFormatted, cogsFormatted) =>
      `ताजा महसूल ${revFormatted}, COGS ${cogsFormatted}.`,
    opexReason: (pct, prevLabel, zText) =>
      `${prevLabel} पेक्षा कार्यकारी खर्च ${pct.toFixed(1)}% वाढला${zText}.`,
    inventoryReason: (increased, absPct, prevLabel) =>
      `${prevLabel} च्या तुलनेत साठा मूल्य ${absPct.toFixed(1)}% ${increased ? 'वाढले' : 'कमी झाले'}.`,
    productDeclineReason: (name, absPct) =>
      `मागील कालावधीच्या तुलनेत "${name}" ची विक्री ${absPct.toFixed(1)}% घटली.`,
    productDeclineNote: (category, units) =>
      `श्रेणी: ${category}; एकूण विकलेली युनिट्स: ${units}.`,
    productLowMarginReason: (name, marginPct, floorPct) =>
      `"${name}" उत्पादनाचे सकल मार्जिन (${marginPct.toFixed(1)}%) निर्धारित मर्यादेपेक्षा (${floorPct}%) कमी आहे.`,
    productLowMarginNote: (revFormatted, cogsFormatted) =>
      `एकूण महसूल: ${revFormatted}, COGS: ${cogsFormatted}.`,
    kpiReason: (metricName, deltaText) =>
      `मागील कालावधीच्या तुलनेत ${metricName} ${deltaText} बदलले.`,
  },
};

export function getPerformanceAlertCopy(language: LanguageCode): PerformanceAlertCopy {
  return ALERT_COPY[language] ?? ALERT_COPY.en;
}

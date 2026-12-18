import type { LanguageCode, MetricDomain, ThemeMode } from '@/types/bi';

export interface LanguageOption {
  code: LanguageCode;
  label: string;
  nativeLabel: string;
}

export interface ThemeOption {
  id: ThemeMode;
  swatch: string;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'kn', label: 'Kannada', nativeLabel: 'ಕನ್ನಡ' },
  { code: 'te', label: 'Telugu', nativeLabel: 'తెలుగు' },
  { code: 'ta', label: 'Tamil', nativeLabel: 'தமிழ்' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

export const SUPPORTED_THEMES: ThemeOption[] = [
  { id: 'dark', swatch: '#7c5cff' },
  { id: 'light', swatch: '#f8fafc' },
];

export interface TranslationPack {
  navSections: {
    core: string;
    intelligence: string;
    system: string;
  };
  navItems: Record<string, string>;
  themes: Record<ThemeMode, string>;
  common: {
    demoMode: string;
    active: string;
    off: string;
    enableDemo: string;
    exitDemo: string;
    logout: string;
    exitPreview: string;
    darkMode: string;
    lightMode: string;
    themeLabel: string;
    language: string;
    popOut: string;
    aiAssistant: string;
    openAiPanel: string;
    closeAiPanel: string;
    askPlaceholder: string;
    askButton: string;
    circularCharts: string;
    searchPlaceholder: string;
    notifications: string;
    markAllRead: string;
    noNotifications: string;
    datasetsAll: string;
    editDataSheet: string;
    menu: string;
    projectMenuTitle: string;
  };
  datePresets: {
    all: string;
    '30d': string;
    '90d': string;
    '6m': string;
    ytd: string;
    custom: string;
  };
  emptyState: {
    title: string;
    description: string;
    uploadCsv: string;
    enableDemo: string;
  };
  dashboard: {
    title: string;
    subtitle: string;
    demoBadge: string;
    userDatasetBadge: string;
    noDatasetBadge: string;
    formulaDocs: string;
    askAiAssistant: string;
    heroTotalRevenue: string;
    heroTotalCost: string;
    heroRevenue: string;
    heroProfitAndEbitda: string;
    heroProfitAndLoss: string;
    profitLabel: string;
    lossLabel: string;
    showMetricsBtn: string;
    hideMetricsBtn: string;
    showGraphsBtn: string;
    hideGraphsBtn: string;
    heroTotalProfit: string;
    heroGrossProfit: string;
    heroSalesGrowth: string;
    heroEbitda: string;
    missingInputs: string;
    currentPeriod: string;
    overviewTitle: string;
    overviewSubtitle: string;
    daily: string;
    monthly: string;
    quarterly: string;
    yearly: string;
    revenueByProduct: string;
    revenueByCategory: string;
    circularDist: string;
    byCategory: string;
    byProduct: string;
    totalRevenueCenter: string;
    keyMetricsTitle: string;
    keyMetricsDesc: string;
    viewAll: string;
    currentScope: string;
    recentInsightsTitle: string;
    viewDetails: string;
    noInsightsShort: string;
    periodGranularity: string;
    categoryFilter: string;
    allCategories: string;
    productFilter: string;
    allProducts: string;
    searchLabel: string;
    searchPlaceholder: string;
    resetFilters: string;
    financialSplitTitle: string;
    financialSplitDesc: string;
    profitRingsTitle: string;
    profitRingsDesc: string;
    productShareTitle: string;
    productShareDesc: string;
    productsCenter: string;
    revenueTrendTitle: string;
    revenueTrendDesc: string;
    profitTrendTitle: string;
    profitTrendDesc: string;
    ebitdaTrendTitle: string;
    ebitdaTrendDesc: string;
    comparisonTitle: string;
    comparisonDesc: string;
    salesByProductTitle: string;
    salesByProductDesc: string;
    deepDive: string;
    salesByCategoryTitle: string;
    salesByCategoryDesc: string;
    customerPerfTitle: string;
    customerPerfDesc: string;
    inventoryPerfTitle: string;
    inventoryPerfDesc: string;
    recentActivityTitle: string;
    recentActivityDesc: string;
    manageData: string;
    businessInsightsTitle: string;
    businessInsightsDesc: string;
    askAiExplainMore: string;
    explain: string;
    actual: string;
    estimate: string;
    singlePeriod: string;
    unavailable: string;
    missingPrefix: string;
    colDate: string;
    colOrderProduct: string;
    colCategory: string;
    colRevenue: string;
    colStatus: string;
    viewTabs: {
      overview: string;
      metrics: string;
      charts: string;
      activity: string;
    };
    chartGroups: {
      circles: string;
      trends: string;
      products: string;
      customers: string;
    };
    tabs: Record<MetricDomain | 'all', string>;
  };
  aiPanel: {
    greeting: string;
    suggestedQuestionsTitle: string;
    clearChat: string;
    copyResponse: string;
    openFullAi: string;
    revShort: string;
    gmShort: string;
    demoData: string;
    datasetsSuffix: string;
    noDataBanner: string;
    enableDemoBtn: string;
    uploadCsvBtn: string;
    statusEdgeReady: string;
    statusSignInNeeded: string;
    statusEdgeOffline: string;
    statusSetupNeeded: string;
    quickPrompts: string[];
    lookupTitle: string;
    lookupSubtitle: string;
    signInAction: string;
    settingsAction: string;
    aiLanguageLabel: string;
    analyzeDatasetBtn: string;
    analyzeDatasetPrompt: string;
    listenBtn: string;
    stopVoiceBtn: string;
    analyzingTitle: string;
    analyzingDesc: string;
    retryQuestionBtn: string;
  };
  login: {
    title: string;
    subtitle: string;
    welcomeBack: string;
    signInAccount: string;
    taglineTop: string;
    taglineBottom: string;
    workEmail: string;
    emailPlaceholder: string;
    password: string;
    passwordPlaceholder: string;
    rememberMe: string;
    forgotPassword: string;
    signIn: string;
    previewPrototype: string;
    needAccount: string;
    dontHaveAccount: string;
    registerBusiness: string;
    signUpCta: string;
    connectionDiagnostics: string;
  };
}

export const TRANSLATIONS: Record<LanguageCode, TranslationPack> = {
  en: {
    navSections: {
      core: 'Analytics Workspace',
      intelligence: 'Decision Intelligence',
      system: 'Reporting & System',
    },
    navItems: {
      '/dashboard': 'Dashboard',
      '/data-upload': 'Upload Data Sheet',
      '/analytics': 'Financial Analytics',
      '/performance': 'Business Performance',
      '/forecasting': 'Predictive Analytics',
      '/what-if': 'What-If Analysis',
      '/ai-assistant': 'AI Business Assistant',
      '/reports': 'Reports',
      '/calculations': 'Calculation Docs',
      '/settings': 'Settings',
      '/history': 'History',
    },
    themes: {
      dark: 'Dark Mode',
      light: 'Light Mode',
    },
    common: {
      demoMode: 'Demo Mode',
      active: 'Active',
      off: 'Off',
      enableDemo: 'Enable Demo Mode',
      exitDemo: 'Exit Demo Mode',
      logout: 'Logout',
      exitPreview: 'Exit Preview / Logout',
      darkMode: 'Dark',
      lightMode: 'Light',
      themeLabel: 'Theme',
      language: 'Language',
      popOut: 'Pop Out',
      aiAssistant: 'AI Business Assistant',
      openAiPanel: 'AI Assistant',
      closeAiPanel: 'Hide AI',
      askPlaceholder: 'Ask about revenue, margins, risks...',
      askButton: 'Ask AI',
      circularCharts: 'Circular Graphs',
      searchPlaceholder: 'Search anything... (Ctrl + K)',
      notifications: 'Notifications',
      markAllRead: 'Mark all read',
      noNotifications: 'No notifications yet.',
      datasetsAll: 'All Uploaded Datasets',
      editDataSheet: 'Edit Data Sheet',
      menu: 'Menu',
      projectMenuTitle: 'Inside Project — All Features',
    },
    datePresets: {
      all: 'All Time',
      '30d': 'Last 30 Days',
      '90d': 'Last 90 Days',
      '6m': 'Last 6 Months',
      ytd: 'Year to Date',
      custom: 'Custom Range',
    },
    emptyState: {
      title: 'No business data sheet loaded yet',
      description:
        'Upload one business data sheet right here to automatically populate Dashboard, Analytics, Performance, Forecasting, What-If, Reports, and AI Assistant.',
      uploadCsv: 'Upload Data Sheet',
      enableDemo: 'Enable Demo Mode (Sample Data)',
    },
    dashboard: {
      title: 'Business Intelligence Dashboard',
      subtitle: 'Make informed decisions, grow your business.',
      demoBadge: 'Demo Sample Data',
      userDatasetBadge: 'User Dataset Active',
      noDatasetBadge: 'No Dataset Loaded',
      formulaDocs: 'Formula Docs',
      askAiAssistant: 'Ask AI Assistant',
      heroTotalRevenue: 'Total Revenue',
      heroTotalCost: 'Total Cost',
      heroRevenue: 'Revenue',
      heroProfitAndEbitda: 'Profit & EBITDA',
      heroProfitAndLoss: 'Profit & Loss',
      profitLabel: 'Profit',
      lossLabel: 'Loss',
      showMetricsBtn: 'Show Metrics',
      hideMetricsBtn: 'Hide Metrics',
      showGraphsBtn: 'Show Graphs & Charts',
      hideGraphsBtn: 'Hide Graphs & Charts',
      heroTotalProfit: 'Total Profit',
      heroGrossProfit: 'Gross Profit',
      heroSalesGrowth: 'Sales Growth',
      heroEbitda: 'EBITDA',
      missingInputs: 'Missing inputs',
      currentPeriod: 'Current period',
      overviewTitle: 'Business Performance Overview',
      overviewSubtitle: 'Revenue & Profit trajectory',
      daily: 'Daily (Up to 31 Days)',
      monthly: 'Monthly',
      quarterly: 'Quarterly',
      yearly: 'Yearly',
      revenueByProduct: 'Revenue by Product',
      revenueByCategory: 'Revenue by Category',
      circularDist: 'Circular share distribution',
      byCategory: 'By Category',
      byProduct: 'By Product',
      totalRevenueCenter: 'Total Revenue',
      keyMetricsTitle: 'Key Metrics (25 Business Metrics)',
      keyMetricsDesc: 'Click any metric card to inspect formula & inputs',
      viewAll: 'View All',
      currentScope: 'Current scope',
      recentInsightsTitle: 'Recent Insights',
      viewDetails: 'View Details',
      noInsightsShort: 'Upload or filter records to view verified deterministic insights.',
      periodGranularity: 'Period Granularity',
      categoryFilter: 'Category Filter',
      allCategories: 'All Categories',
      productFilter: 'Product Filter',
      allProducts: 'All Products',
      searchLabel: 'Search Records & KPIs',
      searchPlaceholder: 'Product, order ID, customer...',
      resetFilters: 'Reset Filters',
      financialSplitTitle: 'Financial Split Circle',
      financialSplitDesc: 'COGS, Gross Profit & EBITDA circular breakdown',
      profitRingsTitle: 'Profitability Circle Rings',
      profitRingsDesc: 'Concentric margin ratios from computed KPIs',
      productShareTitle: 'Product Share Circle',
      productShareDesc: 'Top product revenue distribution in circular view',
      productsCenter: 'Products',
      revenueTrendTitle: 'Revenue Trend',
      revenueTrendDesc: 'Real aggregated revenue across selected filters',
      profitTrendTitle: 'Profit Trend',
      profitTrendDesc: 'Gross Profit and Net Profit over time',
      ebitdaTrendTitle: 'EBITDA Trend',
      ebitdaTrendDesc: 'EBIT + Depreciation + Amortization (operating profitability)',
      comparisonTitle: 'Period Revenue vs. Cost Comparison',
      comparisonDesc: 'Side-by-side Revenue, COGS, and Operating Expenses',
      salesByProductTitle: 'Sales by Product',
      salesByProductDesc: 'Top products by revenue and gross profit',
      deepDive: 'Deep Dive',
      salesByCategoryTitle: 'Sales by Category',
      salesByCategoryDesc: 'Revenue share across business categories',
      customerPerfTitle: 'Customer Performance',
      customerPerfDesc: 'Top customers ranked by total revenue contribution',
      inventoryPerfTitle: 'Inventory Performance',
      inventoryPerfDesc: 'Inventory valuation trend across snapshots or stocked SKUs',
      recentActivityTitle: 'Recent Activity (Sortable)',
      recentActivityDesc: 'Click any column header to sort matching transactions',
      manageData: 'Manage Data',
      businessInsightsTitle: 'Business Insights',
      businessInsightsDesc: 'Deterministic observations derived from active calculations',
      askAiExplainMore: 'Ask AI Assistant to Explain More',
      explain: 'Explain',
      actual: 'Actual',
      estimate: 'Est.',
      singlePeriod: 'Single period',
      unavailable: 'Unavailable',
      missingPrefix: 'Missing',
      colDate: 'Date',
      colOrderProduct: 'Order / Product',
      colCategory: 'Category',
      colRevenue: 'Revenue',
      colStatus: 'Status',
      viewTabs: {
        overview: 'Overview',
        metrics: '13 Metrics',
        charts: 'Charts & Graphs',
        activity: 'Activity & Insights',
      },
      chartGroups: {
        circles: 'Circular Rings',
        trends: 'Revenue, Profit & EBITDA',
        products: 'Products & Categories',
        customers: 'Customers, Inventory & Compare',
      },
      tabs: {
        financial_performance: 'Financial Performance',
        profitability: 'Profitability',
        liquidity_health: 'Liquidity & Financial Health',
        operational_sales: 'Operational & Sales',
        advanced_analytics: 'Advanced Analytics',
        all: 'All 25 Metrics',
      },
    },
    aiPanel: {
      greeting:
        "Hi! I'm your AI Business Assistant. Ask me anything about your verified business data, analytics, or scenario impacts.",
      suggestedQuestionsTitle: 'Suggested Questions:',
      clearChat: 'Clear Chat',
      copyResponse: 'Copy response',
      openFullAi: 'Open full AI workspace',
      revShort: 'Rev',
      gmShort: 'GM',
      demoData: 'Demo Data',
      datasetsSuffix: 'datasets',
      noDataBanner:
        'Upload a business data sheet so the assistant can analyze your real calculated business metrics.',
      enableDemoBtn: 'Enable Demo Data',
      uploadCsvBtn: 'Upload Data Sheet',
      statusEdgeReady: 'Edge Ready',
      statusSignInNeeded: 'Sign In Needed',
      statusEdgeOffline: 'Edge Function Offline',
      statusSetupNeeded: 'Setup Needed',
      quickPrompts: [
        'What is my total revenue?',
        'Calculate my EBITDA',
        'Which product has the highest revenue?',
        'Why did revenue decrease?',
        'What happens if I increase the selling price by 5%?',
      ],
      lookupTitle: 'Verified Metric Readout (Local Engine — Not AI)',
      lookupSubtitle: 'Exact pre-computed figures matched from your active dataset:',
      signInAction: 'Sign In for Live AI',
      settingsAction: 'Check Setup',
      aiLanguageLabel: 'AI Language',
      analyzeDatasetBtn: 'Analyze dataset & give solutions',
      analyzeDatasetPrompt:
        'Analyze this entire dataset (metrics, categories, products, customers, and trends) and give actionable business solutions.',
      listenBtn: 'Listen',
      stopVoiceBtn: 'Stop',
      analyzingTitle: 'Analyzing your data with Google Gemini...',
      analyzingDesc:
        'Reviewing your verified dataset metrics and trends (automatically retrying if Google servers are busy).',
      retryQuestionBtn: 'Retry Question',
    },
    login: {
      title: 'Sign in to your workspace',
      subtitle: 'Access your business datasets, 25 explainable metrics, and decision support tools.',
      welcomeBack: 'Welcome Back',
      signInAccount: 'Sign in to your account',
      taglineTop: 'Intelligent Business.',
      taglineBottom: 'Smarter Decisions.',
      workEmail: 'Work Email',
      emailPlaceholder: 'Email Address',
      password: 'Password',
      passwordPlaceholder: 'Password',
      rememberMe: 'Remember me',
      forgotPassword: 'Forgot password?',
      signIn: 'Sign In',
      previewPrototype: 'Preview Prototype (Offline Local Mode)',
      needAccount: 'Need an account?',
      dontHaveAccount: "Don't have an account?",
      registerBusiness: 'Register your business',
      signUpCta: 'Sign Up',
      connectionDiagnostics: 'Run Supabase Connection & Schema Check',
    },
  },
  hi: {
    navSections: {
      core: 'एनालिटिक्स कार्यक्षेत्र',
      intelligence: 'निर्णय बुद्धिमत्ता',
      system: 'रिपोर्टिंग और सिस्टम',
    },
    navItems: {
      '/dashboard': 'डैशबोर्ड',
      '/data-upload': 'डेटा शीट अपलोड करें',
      '/analytics': 'वित्तीय विश्लेषण',
      '/performance': 'व्यापार प्रदर्शन',
      '/forecasting': 'भविष्यवाणी विश्लेषण',
      '/what-if': 'व्हाट-इफ विश्लेषण',
      '/ai-assistant': 'AI व्यापार सहायक',
      '/reports': 'रिपोर्ट्स',
      '/calculations': 'गणना दस्तावेज़',
      '/settings': 'सेटिंग्स',
      '/history': 'इतिहास',
    },
    themes: {
      dark: 'डार्क मोड',
      light: 'लाइट मोड',
    },
    common: {
      demoMode: 'डेमो मोड',
      active: 'सक्रिय',
      off: 'बंद',
      enableDemo: 'डेमो मोड चालू करें',
      exitDemo: 'डेमो मोड बंद करें',
      logout: 'लॉगआउट',
      exitPreview: 'प्रीव्यू बंद / लॉगआउट',
      darkMode: 'डार्क',
      lightMode: 'लाइट',
      themeLabel: 'थीम',
      language: 'भाषा',
      popOut: 'पॉप आउट',
      aiAssistant: 'AI व्यापार सहायक',
      openAiPanel: 'AI सहायक',
      closeAiPanel: 'बंद करें',
      askPlaceholder: 'राजस्व, लाभ या जोखिम के बारे में पूछें...',
      askButton: 'AI से पूछें',
      circularCharts: 'सर्कुलर ग्राफ',
      searchPlaceholder: 'कुछ भी खोजें... (Ctrl + K)',
      notifications: 'सूचनाएं',
      markAllRead: 'सभी पढ़ा हुआ चिह्नित करें',
      noNotifications: 'अभी कोई सूचना नहीं है।',
      datasetsAll: 'सभी अपलोड डेटासेट',
      editDataSheet: 'डेटा शीट संपादित करें',
      menu: 'मेनू',
      projectMenuTitle: 'प्रोजेक्ट के अंदर — सभी सुविधाएँ',
    },
    datePresets: {
      all: 'सभी समय',
      '30d': 'पिछले 30 दिन',
      '90d': 'पिछले 90 दिन',
      '6m': 'पिछले 6 महीने',
      ytd: 'वर्ष से अब तक',
      custom: 'कस्टम अवधि',
    },
    emptyState: {
      title: 'अभी कोई डेटा शीट लोड नहीं हुई है',
      description:
        'डैशबोर्ड, विश्लेषण, प्रदर्शन, पूर्वानुमान, व्हाट-इफ, रिपोर्ट और AI सहायक में सभी मेट्रिक्स लागू करने के लिए एक डेटा शीट अपलोड करें।',
      uploadCsv: 'डेटा शीट अपलोड करें',
      enableDemo: 'डेमो मोड चालू करें (नमूना डेटा)',
    },
    dashboard: {
      title: 'व्यापार बुद्धिमत्ता डैशबोर्ड',
      subtitle: 'सटीक जानकारी से निर्णय लें, अपना व्यापार बढ़ाएं।',
      demoBadge: 'डेमो नमूना डेटा',
      userDatasetBadge: 'उपयोगकर्ता डेटासेट सक्रिय',
      noDatasetBadge: 'कोई डेटासेट लोड नहीं',
      formulaDocs: 'सूत्र दस्तावेज़',
      askAiAssistant: 'AI सहायक से पूछें',
      heroTotalRevenue: 'कुल राजस्व',
      heroTotalCost: 'कुल लागत',
      heroRevenue: 'राजस्व',
      heroProfitAndEbitda: 'लाभ और EBITDA',
      heroProfitAndLoss: 'लाभ और हानि',
      profitLabel: 'लाभ',
      lossLabel: 'हानि',
      showMetricsBtn: 'मैट्रिक्स दिखाएं',
      hideMetricsBtn: 'मैट्रिक्स छुपाएं',
      showGraphsBtn: 'ग्राफ़ और चार्ट दिखाएं',
      hideGraphsBtn: 'ग्राफ़ और चार्ट छुपाएं',
      heroTotalProfit: 'कुल लाभ',
      heroGrossProfit: 'सकल लाभ',
      heroSalesGrowth: 'बिक्री वृद्धि',
      heroEbitda: 'EBITDA',
      missingInputs: 'अनुपलब्ध इनपुट',
      currentPeriod: 'वर्तमान अवधि',
      overviewTitle: 'व्यापार प्रदर्शन अवलोकन',
      overviewSubtitle: 'राजस्व और लाभ का रुझान',
      daily: 'दैनिक (अधिकतम 31 दिन)',
      monthly: 'मासिक',
      quarterly: 'त्रैमासिक',
      yearly: 'वार्षिक',
      revenueByProduct: 'उत्पाद के अनुसार राजस्व',
      revenueByCategory: 'श्रेणी के अनुसार राजस्व',
      circularDist: 'वृत्ताकार हिस्सा वितरण',
      byCategory: 'श्रेणी अनुसार',
      byProduct: 'उत्पाद अनुसार',
      totalRevenueCenter: 'कुल राजस्व',
      keyMetricsTitle: 'प्रमुख मेट्रिक्स (25 व्यावसायिक मेट्रिक्स)',
      keyMetricsDesc: 'सूत्र और इनपुट देखने के लिए किसी भी कार्ड पर क्लिक करें',
      viewAll: 'सभी देखें',
      currentScope: 'वर्तमान दायरा',
      recentInsightsTitle: 'ताज़ा अंतर्दृष्टि',
      viewDetails: 'विवरण देखें',
      noInsightsShort: 'सत्यापित अंतर्दृष्टि देखने के लिए डेटा अपलोड या फ़िल्टर करें।',
      periodGranularity: 'अवधि विवरण',
      categoryFilter: 'श्रेणी फ़िल्टर',
      allCategories: 'सभी श्रेणियाँ',
      productFilter: 'उत्पाद फ़िल्टर',
      allProducts: 'सभी उत्पाद',
      searchLabel: 'रिकॉर्ड और KPI खोजें',
      searchPlaceholder: 'उत्पाद, ऑर्डर ID, ग्राहक...',
      resetFilters: 'फ़िल्टर रीसेट करें',
      financialSplitTitle: 'वित्तीय विभाजन चक्र',
      financialSplitDesc: 'COGS, सकल लाभ और EBITDA वितरण',
      profitRingsTitle: 'लाभप्रदता चक्र रिंग्स',
      profitRingsDesc: 'गणना किए गए KPI से मार्जिन अनुपात',
      productShareTitle: 'उत्पाद हिस्सा चक्र',
      productShareDesc: 'शीर्ष उत्पादों का राजस्व हिस्सा',
      productsCenter: 'उत्पाद',
      revenueTrendTitle: 'राजस्व रुझान',
      revenueTrendDesc: 'चयनित फ़िल्टर के अनुसार कुल राजस्व',
      profitTrendTitle: 'लाभ रुझान',
      profitTrendDesc: 'समय के साथ सकल और शुद्ध लाभ',
      ebitdaTrendTitle: 'EBITDA रुझान',
      ebitdaTrendDesc: 'EBIT + मूल्यह्रास + परिशोधन',
      comparisonTitle: 'अवधि राजस्व बनाम लागत तुलना',
      comparisonDesc: 'राजस्व, COGS और परिचालन व्यय की तुलना',
      salesByProductTitle: 'उत्पाद के अनुसार बिक्री',
      salesByProductDesc: 'राजस्व और सकल लाभ के अनुसार शीर्ष उत्पाद',
      deepDive: 'गहन विश्लेषण',
      salesByCategoryTitle: 'श्रेणी के अनुसार बिक्री',
      salesByCategoryDesc: 'विभिन्न श्रेणियों में राजस्व हिस्सेदारी',
      customerPerfTitle: 'ग्राहक प्रदर्शन',
      customerPerfDesc: 'कुल राजस्व योगदान के अनुसार शीर्ष ग्राहक',
      inventoryPerfTitle: 'इन्वेंटरी प्रदर्शन',
      inventoryPerfDesc: 'इन्वेंटरी मूल्यांकन रुझान',
      recentActivityTitle: 'हाल की गतिविधि',
      recentActivityDesc: 'लेन-देन क्रमबद्ध करने के लिए कॉलम शीर्षक पर क्लिक करें',
      manageData: 'डेटा प्रबंधित करें',
      businessInsightsTitle: 'व्यापार अंतर्दृष्टि',
      businessInsightsDesc: 'सक्रिय गणनाओं से प्राप्त सत्यापित निष्कर्ष',
      askAiExplainMore: 'AI सहायक से विस्तार में पूछें',
      explain: 'समझाएं',
      actual: 'वास्तविक',
      estimate: 'अनुमान',
      singlePeriod: 'एकल अवधि',
      unavailable: 'अनुपलब्ध',
      missingPrefix: 'कमी',
      colDate: 'तिथि',
      colOrderProduct: 'ऑर्डर / उत्पाद',
      colCategory: 'श्रेणी',
      colRevenue: 'राजस्व',
      colStatus: 'स्थिति',
      viewTabs: {
        overview: 'सारांश',
        metrics: '13 मेट्रिक्स',
        charts: 'चार्ट और ग्राफ',
        activity: 'गतिविधि और अंतर्दृष्टि',
      },
      chartGroups: {
        circles: 'सर्कुलर रिंग्स',
        trends: 'राजस्व, लाभ और EBITDA',
        products: 'उत्पाद और श्रेणियाँ',
        customers: 'ग्राहक, स्टॉक और तुलना',
      },
      tabs: {
        financial_performance: 'वित्तीय प्रदर्शन',
        profitability: 'लाभप्रदता',
        liquidity_health: 'तरलता और वित्तीय स्वास्थ्य',
        operational_sales: 'परिचालन और बिक्री',
        advanced_analytics: 'उन्नत विश्लेषण',
        all: 'सभी 25 मेट्रिक्स',
      },
    },
    aiPanel: {
      greeting:
        'नमस्ते! मैं आपका AI व्यापार सहायक हूँ। अपने सत्यापित व्यापार डेटा, मेट्रिक्स या परिदृश्यों के बारे में कुछ भी पूछें।',
      suggestedQuestionsTitle: 'सुझाए गए प्रश्न:',
      clearChat: 'चैट साफ़ करें',
      copyResponse: 'उत्तर कॉपी करें',
      openFullAi: 'पूर्ण AI पृष्ठ खोलें',
      revShort: 'राजस्व',
      gmShort: 'सकल मार्जिन',
      demoData: 'डेमो डेटा',
      datasetsSuffix: 'डेटासेट',
      noDataBanner:
        'अपने वास्तविक व्यापार मेट्रिक्स का विश्लेषण करने के लिए यहीं डेटा शीट अपलोड करें।',
      enableDemoBtn: 'डेमो डेटा चालू करें',
      uploadCsvBtn: 'डेटा शीट अपलोड करें',
      statusEdgeReady: 'एज तैयार',
      statusSignInNeeded: 'साइन इन आवश्यक',
      statusEdgeOffline: 'एज फ़ंक्शन ऑफ़लाइन',
      statusSetupNeeded: 'सेटअप आवश्यक',
      quickPrompts: [
        'मेरा कुल राजस्व कितना है?',
        'मेरा EBITDA निकालें',
        'किस उत्पाद का राजस्व सबसे अधिक है?',
        'राजस्व क्यों घटा?',
        'यदि बिक्री मूल्य 5% बढ़ाएं तो क्या होगा?',
      ],
      lookupTitle: 'सत्यापित मेट्रिक रीडआउट (स्थानीय इंजन — AI नहीं)',
      lookupSubtitle: 'आपके सक्रिय डेटासेट से सीधे मेल खाते सत्यापित आँकड़े:',
      signInAction: 'लाइव AI के लिए साइन इन करें',
      settingsAction: 'सेटअप जांचें',
      aiLanguageLabel: 'AI भाषा',
      analyzeDatasetBtn: 'पूरे डेटासेट का विश्लेषण और समाधान पाएं',
      analyzeDatasetPrompt:
        'इस पूरे डेटासेट (मेट्रिक्स, श्रेणियां, उत्पाद, ग्राहक और रुझान) का विश्लेषण करें और व्यावहारिक व्यावसायिक समाधान दें।',
      listenBtn: 'सुनें',
      stopVoiceBtn: 'रोकें',
      analyzingTitle: 'Google Gemini के साथ आपके डेटा का विश्लेषण हो रहा है...',
      analyzingDesc:
        'आपके सत्यापित डेटासेट मेट्रिक्स और रुझानों की समीक्षा की जा रही है।',
      retryQuestionBtn: 'पुनः प्रयास करें',
    },
    login: {
      title: 'अपने कार्यक्षेत्र में साइन इन करें',
      subtitle: 'अपने व्यावसायिक डेटासेट, 25 मेट्रिक्स और निर्णय सहायता टूल का उपयोग करें।',
      welcomeBack: 'वापसी पर स्वागत है',
      signInAccount: 'अपने खाते में साइन इन करें',
      taglineTop: 'बुद्धिमान व्यवसाय।',
      taglineBottom: 'स्मार्ट निर्णय।',
      workEmail: 'कार्य ईमेल',
      emailPlaceholder: 'ईमेल पता',
      password: 'पासवर्ड',
      passwordPlaceholder: 'पासवर्ड',
      rememberMe: 'मुझे याद रखें',
      forgotPassword: 'पासवर्ड भूल गए?',
      signIn: 'साइन इन',
      previewPrototype: 'प्रोटोटाइप प्रीव्यू (ऑफ़लाइन मोड)',
      needAccount: 'नया खाता चाहिए?',
      dontHaveAccount: 'क्या आपका खाता नहीं है?',
      registerBusiness: 'अपना व्यवसाय पंजीकृत करें',
      signUpCta: 'साइन अप करें',
      connectionDiagnostics: 'Supabase कनेक्शन जांच चलाएं',
    },
  },
  kn: {
    navSections: {
      core: 'ವಿಶ್ಲೇಷಣಾ ಕಾರ್ಯಕ್ಷೇತ್ರ',
      intelligence: 'ನಿರ್ಣಯ ಬುದ್ಧಿಮತ್ತೆ',
      system: 'ವರದಿಗಳು ಮತ್ತು ವ್ಯವಸ್ಥೆ',
    },
    navItems: {
      '/dashboard': 'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      '/data-upload': 'ಡೇಟಾ ಶೀಟ್ ಅಪ್‌ಲೋಡ್',
      '/analytics': 'ಹಣಕಾಸು ವಿಶ್ಲೇಷಣೆ',
      '/performance': 'ವ್ಯಾಪಾರ ಕಾರ್ಯಕ್ಷಮತೆ',
      '/forecasting': 'ಮುನ್ಸೂಚನೆ ವಿಶ್ಲೇಷಣೆ',
      '/what-if': 'ವಾಟ್-ಇಫ್ ವಿಶ್ಲೇಷಣೆ',
      '/ai-assistant': 'AI ವ್ಯಾಪಾರ ಸಹಾಯಕ',
      '/reports': 'ವರದಿಗಳು',
      '/calculations': 'ಸೂತ್ರ ದಾಖಲೆಗಳು',
      '/settings': 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      '/history': 'ಇತಿಹಾಸ',
    },
    themes: {
      dark: 'ಡಾರ್ಕ್ ಮೋಡ್',
      light: 'ಲೈಟ್ ಮೋಡ್',
    },
    common: {
      demoMode: 'ಡೆಮೊ ಮೋಡ್',
      active: 'ಸಕ್ರಿಯ',
      off: 'ಆಫ್',
      enableDemo: 'ಡೆಮೊ ಆನ್ ಮಾಡಿ',
      exitDemo: 'ಡೆಮೊ ಆಫ್ ಮಾಡಿ',
      logout: 'ಲಾಗ್‌ಔಟ್',
      exitPreview: 'ಪೂರ್ವವೀಕ್ಷಣೆ ಮುಚ್ಚಿ / ಲಾಗ್‌ಔಟ್',
      darkMode: 'ಡಾರ್ಕ್',
      lightMode: 'ಲೈಟ್',
      themeLabel: 'ಥೀಮ್',
      language: 'ಭಾಷೆ',
      popOut: 'ಪಾಪ್ ಔಟ್',
      aiAssistant: 'AI ವ್ಯಾಪಾರ ಸಹಾಯಕ',
      openAiPanel: 'AI ಸಹಾಯಕ',
      closeAiPanel: 'ಮರೆಮಾಡಿ',
      askPlaceholder: 'ಆದಾಯ, ಲಾಭ ಅಥವಾ ಅಪಾಯಗಳ ಬಗ್ಗೆ ಕೇಳಿ...',
      askButton: 'AI ಕೇಳಿ',
      circularCharts: 'ವೃತ್ತಾಕಾರದ ಗ್ರಾಫ್‌ಗಳು',
      searchPlaceholder: 'ಯಾವುದನ್ನಾದರೂ ಹುಡುಕಿ... (Ctrl + K)',
      notifications: 'ಅಧಿಸೂಚನೆಗಳು',
      markAllRead: 'ಎಲ್ಲವನ್ನೂ ಓದಿದ್ದಾಗಿ ಗುರುತಿಸಿ',
      noNotifications: 'ಇನ್ನೂ ಯಾವುದೇ ಅಧಿಸೂಚನೆಗಳಿಲ್ಲ.',
      datasetsAll: 'ಎಲ್ಲಾ ಅಪ್‌ಲೋಡ್ ಡೇಟಾಸೆಟ್‌ಗಳು',
      editDataSheet: 'ಡೇಟಾ ಶೀಟ್ ಸಂಪಾದಿಸಿ',
      menu: 'ಮೆನು',
      projectMenuTitle: 'ಪ್ರಾಜೆಕ್ಟ್ ಒಳಗೆ — ಎಲ್ಲಾ ವೈಶಿಷ್ಟ್ಯಗಳು',
    },
    datePresets: {
      all: 'ಎಲ್ಲಾ ಅವಧಿ',
      '30d': 'ಕಳೆದ 30 ದಿನಗಳು',
      '90d': 'ಕಳೆದ 90 ದಿನಗಳು',
      '6m': 'ಕಳೆದ 6 ತಿಂಗಳು',
      ytd: 'ವರ್ಷದ ಆರಂಭದಿಂದ ಇಂದಿನವರೆಗೆ',
      custom: 'ಕಸ್ಟಮ್ ಅವಧಿ',
    },
    emptyState: {
      title: 'ಇನ್ನೂ ಯಾವುದೇ ವ್ಯಾಪಾರ ಡೇಟಾ ಶೀಟ್ ಲೋಡ್ ಆಗಿಲ್ಲ',
      description:
        'ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಮತ್ತು ಎಲ್ಲಾ ವಿಶ್ಲೇಷಣಾ ಮಾಡ್ಯೂಲ್‌ಗಳಿಗೆ ಅನ್ವಯಿಸಲು ನಿಮ್ಮ ವ್ಯಾಪಾರ ಡೇಟಾ ಶೀಟ್ ಅನ್ನು ಇಲ್ಲಿಯೇ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
      uploadCsv: 'ಡೇಟಾ ಶೀಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
      enableDemo: 'ಡೆಮೊ ಮೋಡ್ ಆನ್ ಮಾಡಿ (ಮಾದರಿ ಡೇಟಾ)',
    },
    dashboard: {
      title: 'ವ್ಯಾಪಾರ ಬುದ್ಧಿಮತ್ತೆ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
      subtitle: 'ಮಾಹಿತಿಯುಕ್ತ ನಿರ್ಧಾರಗಳನ್ನು ತೆಗೆದುಕೊಳ್ಳಿ, ವ್ಯಾಪಾರವನ್ನು ಬೆಳೆಸಿ.',
      demoBadge: 'ಡೆಮೊ ಮಾದರಿ ಡೇಟಾ',
      userDatasetBadge: 'ಬಳಕೆದಾರ ಡೇಟಾಸೆಟ್ ಸಕ್ರಿಯ',
      noDatasetBadge: 'ಡೇಟಾಸೆಟ್ ಲೋಡ್ ಆಗಿಲ್ಲ',
      formulaDocs: 'ಸೂತ್ರ ದಾಖಲೆಗಳು',
      askAiAssistant: 'AI ಸಹಾಯಕರನ್ನು ಕೇಳಿ',
      heroTotalRevenue: 'ಒಟ್ಟು ಆದಾಯ',
      heroTotalCost: 'ಒಟ್ಟು ವೆಚ್ಚ',
      heroRevenue: 'ಆದಾಯ',
      heroProfitAndEbitda: 'ಲಾಭ ಮತ್ತು EBITDA',
      heroProfitAndLoss: 'ಲಾಭ ಮತ್ತು ನಷ್ಟ',
      profitLabel: 'ಲಾಭ',
      lossLabel: 'ನಷ್ಟ',
      showMetricsBtn: 'ಮೆಟ್ರಿಕ್ಸ್ ತೋರಿಸಿ',
      hideMetricsBtn: 'ಮೆಟ್ರಿಕ್ಸ್ ಮರೆಮಾಡಿ',
      showGraphsBtn: 'ಗ್ರಾಫ್‌ಗಳು ಮತ್ತು ಚಾರ್ಟ್‌ಗಳನ್ನು ತೋರಿಸಿ',
      hideGraphsBtn: 'ಗ್ರಾಫ್‌ಗಳು ಮತ್ತು ಚಾರ್ಟ್‌ಗಳನ್ನು ಮರೆಮಾಡಿ',
      heroTotalProfit: 'ಒಟ್ಟು ಲಾಭ',
      heroGrossProfit: 'ಸ್ಥೂಲ ಲಾಭ',
      heroSalesGrowth: 'ಮಾರಾಟ ಬೆಳವಣಿಗೆ',
      heroEbitda: 'EBITDA',
      missingInputs: 'ಕಾಣೆಯಾದ ಮಾಹಿತಿ',
      currentPeriod: 'ಪ್ರಸ್ತುತ ಅವಧಿ',
      overviewTitle: 'ವ್ಯಾಪಾರ ಕಾರ್ಯಕ್ಷಮತೆ ಅವಲೋಕನ',
      overviewSubtitle: 'ಆದಾಯ ಮತ್ತು ಲಾಭದ ಪಥ',
      daily: 'ದೈನಂದಿನ (ಗರಿಷ್ಠ 31 ದಿನಗಳು)',
      monthly: 'ಮಾಸಿಕ',
      quarterly: 'ತ್ರೈಮಾಸಿಕ',
      yearly: 'ವಾರ್ಷಿಕ',
      revenueByProduct: 'ಉತ್ಪನ್ನದ ಪ್ರಕಾರ ಆದಾಯ',
      revenueByCategory: 'ವರ್ಗದ ಪ್ರಕಾರ ಆದಾಯ',
      circularDist: 'ವೃತ್ತಾಕಾರದ ಪಾಲು ವಿತರಣೆ',
      byCategory: 'ವರ್ಗದ ಪ್ರಕಾರ',
      byProduct: 'ಉತ್ಪನ್ನದ ಪ್ರಕಾರ',
      totalRevenueCenter: 'ಒಟ್ಟು ಆದಾಯ',
      keyMetricsTitle: 'ಪ್ರಮುಖ ಮೆಟ್ರಿಕ್‌ಗಳು (25 ವ್ಯಾಪಾರ ಮೆಟ್ರಿಕ್‌ಗಳು)',
      keyMetricsDesc: 'ಸೂತ್ರ ಮತ್ತು ವಿವರಗಳನ್ನು ನೋಡಲು ಯಾವುದೇ ಕಾರ್ಡ್ ಕ್ಲಿಕ್ ಮಾಡಿ',
      viewAll: 'ಎಲ್ಲಾ ನೋಡಿ',
      currentScope: 'ಪ್ರಸ್ತುತ ವ್ಯಾಪ್ತಿ',
      recentInsightsTitle: 'ಇತ್ತೀಚಿನ ಒಳನೋಟಗಳು',
      viewDetails: 'ವಿವರ ನೋಡಿ',
      noInsightsShort: 'ಪರಿಶೀಲಿಸಿದ ಒಳನೋಟಗಳನ್ನು ನೋಡಲು ಡೇಟಾ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ ಅಥವಾ ಫಿಲ್ಟರ್ ಮಾಡಿ.',
      periodGranularity: 'ಅವಧಿ ವಿವರ',
      categoryFilter: 'ವರ್ಗ ಫಿಲ್ಟರ್',
      allCategories: 'ಎಲ್ಲಾ ವರ್ಗಗಳು',
      productFilter: 'ಉತ್ಪನ್ನ ಫಿಲ್ಟರ್',
      allProducts: 'ಎಲ್ಲಾ ಉತ್ಪನ್ನಗಳು',
      searchLabel: 'ದಾಖಲೆಗಳು ಮತ್ತು KPI ಹುಡುಕಿ',
      searchPlaceholder: 'ಉತ್ಪನ್ನ, ಆರ್ಡರ್ ID, ಗ್ರಾಹಕ...',
      resetFilters: 'ಫಿಲ್ಟರ್ ಮರುಹೊಂದಿಸಿ',
      financialSplitTitle: 'ಹಣಕಾಸು ವಿಭಜನೆ ವೃತ್ತ',
      financialSplitDesc: 'COGS, ಸ್ಥೂಲ ಲಾಭ ಮತ್ತು EBITDA ವಿತರಣೆ',
      profitRingsTitle: 'ಲಾಭದಾಯಕತೆ ವೃತ್ತ ಉಂಗುರಗಳು',
      profitRingsDesc: 'ಲೆಕ್ಕಾಚಾರ ಮಾಡಿದ KPI ಗಳಿಂದ ಲಾಭದ ಅನುಪಾತಗಳು',
      productShareTitle: 'ಉತ್ಪನ್ನ ಪಾಲು ವೃತ್ತ',
      productShareDesc: 'ಪ್ರಮುಖ ಉತ್ಪನ್ನಗಳ ಆದಾಯ ವಿತರಣೆ',
      productsCenter: 'ಉತ್ಪನ್ನಗಳು',
      revenueTrendTitle: 'ಆದಾಯ ಪ್ರವೃತ್ತಿ',
      revenueTrendDesc: 'ಆಯ್ಕೆಮಾಡಿದ ಫಿಲ್ಟರ್‌ಗಳ ಪ್ರಕಾರ ಒಟ್ಟು ಆದಾಯ',
      profitTrendTitle: 'ಲಾಭ ಪ್ರವೃತ್ತಿ',
      profitTrendDesc: 'ಸಮಯಕ್ಕೆ ಅನುಗುಣವಾಗಿ ಸ್ಥೂಲ ಮತ್ತು ನಿವ್ವಳ ಲಾಭ',
      ebitdaTrendTitle: 'EBITDA ಪ್ರವೃತ್ತಿ',
      ebitdaTrendDesc: 'EBIT + ಸವಕಳಿ + ಅಮಾರ್ಟೈಸೇಶನ್',
      comparisonTitle: 'ಅವಧಿ ಆದಾಯ ಮತ್ತು ವೆಚ್ಚ ಹೋಲಿಕೆ',
      comparisonDesc: 'ಆದಾಯ, COGS ಮತ್ತು ಕಾರ್ಯಾಚರಣೆ ವೆಚ್ಚಗಳ ಹೋಲಿಕೆ',
      salesByProductTitle: 'ಉತ್ಪನ್ನದ ಪ್ರಕಾರ ಮಾರಾಟ',
      salesByProductDesc: 'ಆದಾಯ ಮತ್ತು ಸ್ಥೂಲ ಲಾಭದ ಪ್ರಕಾರ ಪ್ರಮುಖ ಉತ್ಪನ್ನಗಳು',
      deepDive: 'ಆಳವಾದ ವಿಶ್ಲೇಷಣೆ',
      salesByCategoryTitle: 'ವರ್ಗದ ಪ್ರಕಾರ ಮಾರಾಟ',
      salesByCategoryDesc: 'ವ್ಯಾಪಾರ ವರ್ಗಗಳಲ್ಲಿ ಆದಾಯದ ಪಾಲು',
      customerPerfTitle: 'ಗ್ರಾಹಕರ ಕಾರ್ಯಕ್ಷಮತೆ',
      customerPerfDesc: 'ಒಟ್ಟು ಆದಾಯದ ಆಧಾರದ ಮೇಲೆ ಪ್ರಮುಖ ಗ್ರಾಹಕರು',
      inventoryPerfTitle: 'ದಾಸ್ತಾನು ಕಾರ್ಯಕ್ಷಮತೆ',
      inventoryPerfDesc: 'ದಾಸ್ತಾನು ಮೌಲ್ಯಮಾಪನ ಪ್ರವೃತ್ತಿ',
      recentActivityTitle: 'ಇತ್ತೀಚಿನ ಚಟುವಟಿಕೆ',
      recentActivityDesc: 'ವಹಿವಾಟುಗಳನ್ನು ವಿಂಗಡಿಸಲು ಕಾಲಮ್ ಶೀರ್ಷಿಕೆ ಕ್ಲಿಕ್ ಮಾಡಿ',
      manageData: 'ಡೇಟಾ ನಿರ್ವಹಿಸಿ',
      businessInsightsTitle: 'ವ್ಯಾಪಾರ ಒಳನೋಟಗಳು',
      businessInsightsDesc: 'ಸಕ್ರಿಯ ಲೆಕ್ಕಾಚಾರಗಳಿಂದ ಪಡೆದ ನಿಖರ ವೀಕ್ಷಣೆಗಳು',
      askAiExplainMore: 'AI ಸಹಾಯಕರಲ್ಲಿ ಇನ್ನಷ್ಟು ಕೇಳಿ',
      explain: 'ವಿವರಿಸಿ',
      actual: 'ನಿಜವಾದ',
      estimate: 'ಅಂದಾಜು',
      singlePeriod: 'ಒಂದೇ ಅವಧಿ',
      unavailable: 'ಲಭ್ಯವಿಲ್ಲ',
      missingPrefix: 'ಕೊರತೆ',
      colDate: 'ದಿನಾಂಕ',
      colOrderProduct: 'ಆರ್ಡರ್ / ಉತ್ಪನ್ನ',
      colCategory: 'ವರ್ಗ',
      colRevenue: 'ಆದಾಯ',
      colStatus: 'ಸ್ಥಿತಿ',
      viewTabs: {
        overview: 'ಅವಲೋಕನ',
        metrics: '13 ಮೆಟ್ರಿಕ್‌ಗಳು',
        charts: 'ಚಾರ್ಟ್‌ಗಳು ಮತ್ತು ಗ್ರಾಫ್‌ಗಳು',
        activity: 'ಚಟುವಟಿಕೆ ಮತ್ತು ಒಳನೋಟ',
      },
      chartGroups: {
        circles: 'ವೃತ್ತಾಕಾರದ ರಿಂಗ್‌ಗಳು',
        trends: 'ಆದಾಯ, ಲಾಭ ಮತ್ತು EBITDA',
        products: 'ಉತ್ಪನ್ನಗಳು ಮತ್ತು ವರ್ಗಗಳು',
        customers: 'ಗ್ರಾಹಕರು, ಸ್ಟಾಕ್ ಮತ್ತು ಹೋಲಿಕೆ',
      },
      tabs: {
        financial_performance: 'ಹಣಕಾಸು ಕಾರ್ಯಕ್ಷಮತೆ',
        profitability: 'ಲಾಭದಾಯಕತೆ',
        liquidity_health: 'ದ್ರವ್ಯತೆ ಮತ್ತು ಆರ್ಥಿಕ ಆರೋಗ್ಯ',
        operational_sales: 'ಕಾರ್ಯಾಚರಣೆ ಮತ್ತು ಮಾರಾಟ',
        advanced_analytics: 'ಸುಧಾರಿತ ವಿಶ್ಲೇಷಣೆ',
        all: 'ಎಲ್ಲಾ 25 ಮೆಟ್ರಿಕ್‌ಗಳು',
      },
    },
    aiPanel: {
      greeting:
        'ನಮಸ್ಕಾರ! ನಾನು ನಿಮ್ಮ AI ವ್ಯಾಪಾರ ಸಹಾಯಕ. ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ವ್ಯಾಪಾರ ಡೇಟಾ, ವಿಶ್ಲೇಷಣೆ ಅಥವಾ ಸನ್ನಿವೇಶಗಳ ಬಗ್ಗೆ ಏನನ್ನಾದರೂ ಕೇಳಿ.',
      suggestedQuestionsTitle: 'ಸೂಚಿಸಲಾದ ಪ್ರಶ್ನೆಗಳು:',
      clearChat: 'ಚಾಟ್ ಅಳಿಸಿ',
      copyResponse: 'ಉತ್ತರ ನಕಲಿಸಿ',
      openFullAi: 'ಪೂರ್ಣ AI ಪುಟ ತೆರೆಯಿರಿ',
      revShort: 'ಆದಾಯ',
      gmShort: 'ಸ್ಥೂಲ ಲಾಭ',
      demoData: 'ಡೆಮೊ ಡೇಟಾ',
      datasetsSuffix: 'ಡೇಟಾಸೆಟ್‌ಗಳು',
      noDataBanner:
        'ಸಹಾಯಕರು ನಿಮ್ಮ ನಿಜವಾದ ಮೆಟ್ರಿಕ್‌ಗಳನ್ನು ವಿಶ್ಲೇಷಿಸಲು ಡೇಟಾ ಶೀಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ.',
      enableDemoBtn: 'ಡೆಮೊ ಡೇಟಾ ಆನ್ ಮಾಡಿ',
      uploadCsvBtn: 'ಡೇಟಾ ಶೀಟ್ ಅಪ್‌ಲೋಡ್ ಮಾಡಿ',
      statusEdgeReady: 'ಎಡ್ಜ್ ಸಿದ್ಧ',
      statusSignInNeeded: 'ಸೈನ್ ಇನ್ ಅಗತ್ಯವಿದೆ',
      statusEdgeOffline: 'ಎಡ್ಜ್ ಸೇವೆ ಆಫ್‌ಲೈನ್',
      statusSetupNeeded: 'ಸೆಟಪ್ ಅಗತ್ಯವಿದೆ',
      quickPrompts: [
        'ನನ್ನ ಒಟ್ಟು ಆದಾಯ ಎಷ್ಟು?',
        'ನನ್ನ EBITDA ಲೆಕ್ಕಹಾಕಿ',
        'ಯಾವ ಉತ್ಪನ್ನವು ಅತಿ ಹೆಚ್ಚು ಆದಾಯ ತರುತ್ತದೆ?',
        'ಆದಾಯ ಏಕೆ ಕಡಿಮೆಯಾಯಿತು?',
        'ಮಾರಾಟ ಬೆಲೆಯನ್ನು 5% ಹೆಚ್ಚಿಸಿದರೆ ಏನಾಗುತ್ತದೆ?',
      ],
      lookupTitle: 'ಪರಿಶೀಲಿಸಿದ ಮೆಟ್ರಿಕ್ ಮಾಹಿತಿ (ಸ್ಥಳೀಯ ಎಂಜಿನ್ — AI ಅಲ್ಲ)',
      lookupSubtitle: 'ನಿಮ್ಮ ಸಕ್ರಿಯ ಡೇಟಾಸೆಟ್‌ನಿಂದ ನಿಖರ ಲೆಕ್ಕಾಚಾರದ ಫಲಿತಾಂಶಗಳು:',
      signInAction: 'ಲೈವ್ AI ಗಾಗಿ ಸೈನ್ ಇನ್ ಮಾಡಿ',
      settingsAction: 'ಸೆಟಪ್ ಪರಿಶೀಲಿಸಿ',
      aiLanguageLabel: 'AI ಭಾಷೆ',
      analyzeDatasetBtn: 'ಡೇಟಾಸೆಟ್ ವಿಶ್ಲೇಷಿಸಿ ಮತ್ತು ಪರಿಹಾರ ಪಡೆಯಿರಿ',
      analyzeDatasetPrompt:
        'ಈ ಸಂಪೂರ್ಣ ಡೇಟಾಸೆಟ್ (ಮೆಟ್ರಿಕ್‌ಗಳು, ವರ್ಗಗಳು, ಉತ್ಪನ್ನಗಳು, ಗ್ರಾಹಕರು ಮತ್ತು ಪ್ರವೃತ್ತಿಗಳು) ವಿಶ್ಲೇಷಿಸಿ ಮತ್ತು ಪ್ರಾಯೋಗಿಕ ವ್ಯಾಪಾರ ಪರಿಹಾರಗಳನ್ನು ನೀಡಿ.',
      listenBtn: 'ಕೇಳಿ',
      stopVoiceBtn: 'ನಿಲ್ಲಿಸಿ',
      analyzingTitle: 'Google Gemini ಯೊಂದಿಗೆ ನಿಮ್ಮ ಡೇಟಾವನ್ನು ವಿಶ್ಲೇಷಿಸಲಾಗುತ್ತಿದೆ...',
      analyzingDesc:
        'ನಿಮ್ಮ ಪರಿಶೀಲಿಸಿದ ಡೇಟಾಸೆಟ್ ಮೆಟ್ರಿಕ್‌ಗಳು ಮತ್ತು ಪ್ರವೃತ್ತಿಗಳನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ.',
      retryQuestionBtn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
    },
    login: {
      title: 'ನಿಮ್ಮ ಕಾರ್ಯಕ್ಷೇತ್ರಕ್ಕೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
      subtitle: 'ವ್ಯಾಪಾರ ಡೇಟಾ, 25 ಮೆಟ್ರಿಕ್‌ಗಳು ಮತ್ತು ನಿರ್ಣಯ ಬೆಂಬಲ ಸಾಧನಗಳನ್ನು ಪ್ರವೇಶಿಸಿ.',
      welcomeBack: 'ಮತ್ತೆ ಸ್ವಾಗತ',
      signInAccount: 'ನಿಮ್ಮ ಖಾತೆಗೆ ಸೈನ್ ಇನ್ ಮಾಡಿ',
      taglineTop: 'ಬುದ್ಧಿವಂತ ವ್ಯಾಪಾರ.',
      taglineBottom: 'ಚುರುಕಾದ ನಿರ್ಧಾರಗಳು.',
      workEmail: 'ಕೆಲಸದ ಇಮೇಲ್',
      emailPlaceholder: 'ಇಮೇಲ್ ವಿಳಾಸ',
      password: 'ಪಾಸ್‌ವರ್ಡ್',
      passwordPlaceholder: 'ಪಾಸ್‌ವರ್ಡ್',
      rememberMe: 'ನನ್ನನ್ನು ನೆನಪಿಡಿ',
      forgotPassword: 'ಪಾಸ್‌ವರ್ಡ್ ಮರೆತಿದ್ದೀರಾ?',
      signIn: 'ಸೈನ್ ಇನ್',
      previewPrototype: 'ಪ್ರೋಟೋಟೈಪ್ ಪೂರ್ವವೀಕ್ಷಣೆ (ಆಫ್‌ಲೈನ್)',
      needAccount: 'ಹೊಸ ಖಾತೆ ಬೇಕೇ?',
      dontHaveAccount: 'ಖಾತೆ ಇಲ್ಲವೇ?',
      registerBusiness: 'ನಿಮ್ಮ ವ್ಯವಹಾರವನ್ನು ನೋಂದಾಯಿಸಿ',
      signUpCta: 'ಸೈನ್ ಅಪ್ ಮಾಡಿ',
      connectionDiagnostics: 'Supabase ಸಂಪರ್ಕ ಪರೀಕ್ಷೆ ನಡೆಸಿ',
    },
  },
  ta: {
    navSections: {
      core: 'பகுப்பாய்வு தளம்',
      intelligence: 'முடிவு நுண்ணறிவு',
      system: 'அறிக்கைகள் & அமைப்புகள்',
    },
    navItems: {
      '/dashboard': 'டாஷ்போர்டு',
      '/data-upload': 'தரவு தாள் பதிவேற்றம்',
      '/analytics': 'நிதி பகுப்பாய்வு',
      '/performance': 'வணிக செயல்திறன்',
      '/forecasting': 'முன்கணிப்பு பகுப்பாய்வு',
      '/what-if': 'என்ன-என்றால் பகுப்பாய்வு',
      '/ai-assistant': 'AI வணிக உதவியாளர்',
      '/reports': 'அறிக்கைகள்',
      '/calculations': 'சூத்திர ஆவணங்கள்',
      '/settings': 'அமைப்புகள்',
      '/history': 'வரலாறு',
    },
    themes: {
      dark: 'இருள் பயன்முறை',
      light: 'ஒளி பயன்முறை',
    },
    common: {
      demoMode: 'டெமோ பயன்முறை',
      active: 'செயலில்',
      off: 'நிறுத்தம்',
      enableDemo: 'டெமோவை இயக்கு',
      exitDemo: 'டெமோவை நிறுத்து',
      logout: 'வெளியேறு',
      exitPreview: 'வெளியேறு',
      darkMode: 'இருண்ட',
      lightMode: 'ஒளி',
      themeLabel: 'தீம்',
      language: 'மொழி',
      popOut: 'பாப் அவுட்',
      aiAssistant: 'AI வணிக உதவியாளர்',
      openAiPanel: 'AI உதவியாளர்',
      closeAiPanel: 'மறை',
      askPlaceholder: 'வருவாய், லாபம் பற்றி கேளுங்கள்...',
      askButton: 'AI கேள்',
      circularCharts: 'வட்ட வரைபடங்கள்',
      searchPlaceholder: 'தேடுங்கள்... (Ctrl + K)',
      notifications: 'அறிவிப்புகள்',
      markAllRead: 'அனைத்தும் படித்ததாக குறி',
      noNotifications: 'அறிவிப்புகள் இல்லை.',
      datasetsAll: 'அனைத்து தரவுத்தொகுப்புகள்',
      editDataSheet: 'தரவு தாளைத் திருத்து',
      menu: 'பட்டியல்',
      projectMenuTitle: 'திட்டத்தின் உள்ளே — அனைத்து அம்சங்கள்',
    },
    datePresets: {
      all: 'முழு காலம்',
      '30d': 'கடந்த 30 நாட்கள்',
      '90d': 'கடந்த 90 நாட்கள்',
      '6m': 'கடந்த 6 மாதங்கள்',
      ytd: 'ஆண்டு தொடக்கம் முதல்',
      custom: 'தனிப்பயன் காலம்',
    },
    emptyState: {
      title: 'வணிகத் தரவு தாள் இன்னும் ஏற்றப்படவில்லை',
      description:
        'டாஷ்போர்டு மற்றும் அனைத்து பகுப்பாய்வு பகுதிகளிலும் பயன்படுத்த உங்கள் வணிகத் தரவு தாளை இங்கேயே பதிவேற்றவும்.',
      uploadCsv: 'தரவு தாள் பதிவேற்று',
      enableDemo: 'டெமோ பயன்முறை இயக்கு',
    },
    dashboard: {
      title: 'வணிக நுண்ணறிவு டாஷ்போர்டு',
      subtitle: 'சரியான தகவலுடன் முடிவுகள் எடுத்து, வணிகத்தை வளர்க்கவும்.',
      demoBadge: 'டெமோ மாதிரி தரவு',
      userDatasetBadge: 'பயனர் தரவு செயலில்',
      noDatasetBadge: 'தரவு இல்லை',
      formulaDocs: 'சூத்திர ஆவணங்கள்',
      askAiAssistant: 'AI உதவியாளரைக் கேள்',
      heroTotalRevenue: 'மொத்த வருவாய்',
      heroTotalCost: 'மொத்த செலவு',
      heroRevenue: 'வருவாய்',
      heroProfitAndEbitda: 'லாபம் மற்றும் EBITDA',
      heroProfitAndLoss: 'லாபம் மற்றும் நஷ்டம்',
      profitLabel: 'லாபம்',
      lossLabel: 'நஷ்டம்',
      showMetricsBtn: 'அளவீடுகளைக் காட்டு',
      hideMetricsBtn: 'அளவீடுகளை மறை',
      showGraphsBtn: 'வரைபடங்களைக் காட்டு',
      hideGraphsBtn: 'வரைபடங்களை மறை',
      heroTotalProfit: 'மொத்த லாபம்',
      heroGrossProfit: 'மொத்த வர்த்தக லாபம்',
      heroSalesGrowth: 'விற்பனை வளர்ச்சி',
      heroEbitda: 'EBITDA',
      missingInputs: 'விடுபட்ட தகவல்கள்',
      currentPeriod: 'நடப்பு காலம்',
      overviewTitle: 'வணிக செயல்திறன் கண்ணோட்டம்',
      overviewSubtitle: 'வருவாய் & லாபப் போக்கு',
      daily: 'தினசரி (அதிகபட்சம் 31 நாட்கள்)',
      monthly: 'மாதாந்திர',
      quarterly: 'காலாண்டு',
      yearly: 'வருடாந்திர',
      revenueByProduct: 'பொருள் வாரியான வருவாய்',
      revenueByCategory: 'வகை வாரியான வருவாய்',
      circularDist: 'வட்டப் பகிர்வு',
      byCategory: 'வகை வாரியாக',
      byProduct: 'பொருள் வாரியாக',
      totalRevenueCenter: 'மொத்த வருவாய்',
      keyMetricsTitle: 'முக்கிய அளவீடுகள் (25 வணிக அளவீடுகள்)',
      keyMetricsDesc: 'சூத்திரம் மற்றும் உள்ளீடுகளைப் பார்க்க அட்டையை கிளிக் செய்க',
      viewAll: 'அனைத்தும் பார்',
      currentScope: 'தற்போதைய வரம்பு',
      recentInsightsTitle: 'சமீபத்திய நுண்ணறிவுகள்',
      viewDetails: 'விவரம் பார்',
      noInsightsShort: 'நுண்ணறிவுகளைப் பார்க்க தரவைப் பதிவேற்றவும்.',
      periodGranularity: 'கால அளவு',
      categoryFilter: 'வகை வடிகட்டி',
      allCategories: 'அனைத்து வகைகள்',
      productFilter: 'பொருள் வடிகட்டி',
      allProducts: 'அனைத்து பொருட்கள்',
      searchLabel: 'பதிவுகள் & KPI தேடல்',
      searchPlaceholder: 'பொருள், ஆர்டர் எண், வாடிக்கையாளர்...',
      resetFilters: 'வடிகட்டியை மீட்டமை',
      financialSplitTitle: 'நிதிப் பிரிவு வட்டம்',
      financialSplitDesc: 'COGS, மொத்த லாபம் & EBITDA விவரம்',
      profitRingsTitle: 'லாப வட்ட வளையங்கள்',
      profitRingsDesc: 'கணக்கிடப்பட்ட KPI லாப விகிதங்கள்',
      productShareTitle: 'பொருள் பங்கு வட்டம்',
      productShareDesc: 'முதன்மை பொருட்களின் வருவாய் பங்கு',
      productsCenter: 'பொருட்கள்',
      revenueTrendTitle: 'வருவாய் போக்கு',
      revenueTrendDesc: 'தேர்ந்தெடுக்கப்பட்ட வடிகட்டிகளின் மொத்த வருவாய்',
      profitTrendTitle: 'லாபப் போக்கு',
      profitTrendDesc: 'மொத்த மற்றும் நிகர லாபம்',
      ebitdaTrendTitle: 'EBITDA போக்கு',
      ebitdaTrendDesc: 'EBIT + தேய்மானம் + கழிவு',
      comparisonTitle: 'கால வருவாய் vs செலவு ஒப்பீடு',
      comparisonDesc: 'வருவாய், COGS மற்றும் செயல்பாட்டு செலவுகள்',
      salesByProductTitle: 'பொருள் வாரியான விற்பனை',
      salesByProductDesc: 'வருவாய் அடிப்படையில் சிறந்த பொருட்கள்',
      deepDive: 'விரிவான பார்வை',
      salesByCategoryTitle: 'வகை வாரியான விற்பனை',
      salesByCategoryDesc: 'வணிக வகைகளின் வருவாய் பங்கு',
      customerPerfTitle: 'வாடிக்கையாளர் செயல்திறன்',
      customerPerfDesc: 'மொத்த வருவாயின் அடிப்படையில் வாடிக்கையாளர்கள்',
      inventoryPerfTitle: 'சரக்கு செயல்திறன்',
      inventoryPerfDesc: 'சரக்கு மதிப்பீட்டுப் போக்கு',
      recentActivityTitle: 'சமீபத்திய செயல்பாடு',
      recentActivityDesc: 'வரிசைப்படுத்த நெடுவரிசை தலைப்பைக் கிளிக் செய்க',
      manageData: 'தரவை நிர்வகி',
      businessInsightsTitle: 'வணிக நுண்ணறிவுகள்',
      businessInsightsDesc: 'கணக்கீடுகளிலிருந்து பெறப்பட்ட சரிபார்க்கப்பட்ட தகவல்கள்',
      askAiExplainMore: 'AI உதவியாளரிடம் மேலும் கேளுங்கள்',
      explain: 'விளக்கு',
      actual: 'உண்மை',
      estimate: 'மதிப்பீடு',
      singlePeriod: 'ஒற்றை காலம்',
      unavailable: 'கிடைக்கவில்லை',
      missingPrefix: 'குறைவு',
      colDate: 'தேதி',
      colOrderProduct: 'ஆர்டர் / பொருள்',
      colCategory: 'வகை',
      colRevenue: 'வருவாய்',
      colStatus: 'நிலை',
      viewTabs: {
        overview: 'கண்ணோட்டம்',
        metrics: '13 அளவீடுகள்',
        charts: 'வரைபடங்கள்',
        activity: 'செயல்பாடு & நுண்ணறிவு',
      },
      chartGroups: {
        circles: 'வட்ட வளையங்கள்',
        trends: 'வருவாய், லாபம் & EBITDA',
        products: 'பொருட்கள் & வகைகள்',
        customers: 'வாடிக்கையாளர்கள் & சரக்கு',
      },
      tabs: {
        financial_performance: 'நிதி செயல்திறன்',
        profitability: 'லாபத்தன்மை',
        liquidity_health: 'பணப்புழக்கம் & நிதி நிலை',
        operational_sales: 'செயல்பாடு & விற்பனை',
        advanced_analytics: 'மேம்பட்ட பகுப்பாய்வு',
        all: 'அனைத்து 25 அளவீடுகள்',
      },
    },
    aiPanel: {
      greeting:
        'வணக்கம்! நான் உங்கள் AI வணிக உதவியாளர். உங்கள் சரிபார்க்கப்பட்ட வணிகத் தரவு, அளவீடுகள் பற்றி கேளுங்கள்.',
      suggestedQuestionsTitle: 'பரிந்துரைக்கப்பட்ட கேள்விகள்:',
      clearChat: 'அரட்டையை அழி',
      copyResponse: 'பதிலை நகலெடு',
      openFullAi: 'முழு AI பக்கம் திற',
      revShort: 'வருவாய்',
      gmShort: 'மொத்த லாபம்',
      demoData: 'டெமோ தரவு',
      datasetsSuffix: 'தரவுகள்',
      noDataBanner:
        'உங்கள் உண்மையான அளவீடுகளை பகுப்பாய்வு செய்ய தரவு தாளைப் பதிவேற்றவும்.',
      enableDemoBtn: 'டெமோ தரவு இயக்கு',
      uploadCsvBtn: 'தரவு தாள் பதிவேற்று',
      statusEdgeReady: 'எட்ஜ் தயார்',
      statusSignInNeeded: 'உள்நுழைவு தேவை',
      statusEdgeOffline: 'எட்ஜ் ஆஃப்லைன்',
      statusSetupNeeded: 'அமைப்பு தேவை',
      quickPrompts: [
        'என் மொத்த வருவாய் எவ்வளவு?',
        'என் EBITDA-வை கணக்கிடு',
        'எந்தப் பொருள் அதிக வருவாய் தருகிறது?',
        'வருவாய் ஏன் குறைந்தது?',
        'விற்பனை விலையை 5% உயர்த்தினால் என்ன ஆகும்?',
      ],
      lookupTitle: 'சரிபார்க்கப்பட்ட அளவீட்டு முடிவு (உள்ளூர் கணினி — AI அல்ல)',
      lookupSubtitle: 'செயலில் உள்ள தரவிலிருந்து நேரடி கணக்கீடுகள்:',
      signInAction: 'நேரடி AI-க்கு உள்நுழையவும்',
      settingsAction: 'அமைப்பைப் பார்',
      aiLanguageLabel: 'AI மொழி',
      analyzeDatasetBtn: 'தரவை ஆய்வு செய்து தீர்வுகள் பெறுக',
      analyzeDatasetPrompt:
        'இந்த முழு தரவையும் (அளவீடுகள், வகைகள், பொருட்கள், வாடிக்கையாளர்கள் மற்றும் போக்குகள்) ஆய்வு செய்து செயல்முறை வணிகத் தீர்வுகளை வழங்கவும்.',
      listenBtn: 'கேள்',
      stopVoiceBtn: 'நிறுத்து',
      analyzingTitle: 'Google Gemini உடன் உங்கள் தரவு ஆய்வு செய்யப்படுகிறது...',
      analyzingDesc:
        'சரிபார்க்கப்பட்ட தரவு அளவீடுகள் மற்றும் போக்குகள் மதிப்பாய்வு செய்யப்படுகின்றன.',
      retryQuestionBtn: 'மீண்டும் முயற்சி செய்க',
    },
    login: {
      title: 'உங்கள் பணியிடத்தில் உள்நுழையவும்',
      subtitle: 'வணிக தரவு, 25 அளவீடுகள் மற்றும் AI முடிவு உதவியாளரை அணுகவும்.',
      welcomeBack: 'மீண்டும் வருக',
      signInAccount: 'உங்கள் கணக்கில் உள்நுழையவும்',
      taglineTop: 'புத்திசாலித்தனமான வணிகம்.',
      taglineBottom: 'சிறந்த முடிவுகள்.',
      workEmail: 'அலுவலக மின்னஞ்சல்',
      emailPlaceholder: 'மின்னஞ்சல் முகவரி',
      password: 'கடவுச்சொல்',
      passwordPlaceholder: 'கடவுச்சொல்',
      rememberMe: 'என்னை நினைவில் கொள்',
      forgotPassword: 'கடவுச்சொல் மறந்ததா?',
      signIn: 'உள்நுழை',
      previewPrototype: 'முன்னோட்டம் (ஆஃப்லைன்)',
      needAccount: 'கணக்கு தேவையா?',
      dontHaveAccount: 'கணக்கு இல்லையா?',
      registerBusiness: 'வணிகத்தை பதிவு செய்யவும்',
      signUpCta: 'பதிவு செய்யவும்',
      connectionDiagnostics: 'Supabase இணைப்பு சோதனை',
    },
  },
  te: {
    navSections: {
      core: 'విశ్లేషణ వర్క్‌స్పేస్',
      intelligence: 'నిర్ణయ మేధస్సు',
      system: 'నివేదికలు & సిస్టమ్',
    },
    navItems: {
      '/dashboard': 'డాష్‌బోర్డ్',
      '/data-upload': 'డేటా షీట్ అప్‌లోడ్',
      '/analytics': 'ఆర్థిక విశ్లేషణ',
      '/performance': 'వ్యాపార పనితీరు',
      '/forecasting': 'అంచనా విశ్లేషణ',
      '/what-if': 'వాట్-ఇఫ్ విశ్లేషణ',
      '/ai-assistant': 'AI వ్యాపార సహాయకుడు',
      '/reports': 'నివేదికలు',
      '/calculations': 'లెక్కల పత్రాలు',
      '/settings': 'సెట్టింగులు',
      '/history': 'చరిత్ర',
    },
    themes: {
      dark: 'డార్క్ మోడ్',
      light: 'లైట్ మోడ్',
    },
    common: {
      demoMode: 'డెమో మోడ్',
      active: 'సక్రియం',
      off: 'ఆఫ్',
      enableDemo: 'డెమో ఆన్ చేయండి',
      exitDemo: 'డెమో ఆఫ్ చేయండి',
      logout: 'లాగ్అవుట్',
      exitPreview: 'నిష్క్రమించు',
      darkMode: 'డార్క్',
      lightMode: 'లైట్',
      themeLabel: 'థీమ్',
      language: 'భాష',
      popOut: 'పాప్ అవుట్',
      aiAssistant: 'AI వ్యాపార సహాయకుడు',
      openAiPanel: 'AI సహాయకుడు',
      closeAiPanel: 'దాచు',
      askPlaceholder: 'ఆదాయం, లాభం గురించి అడగండి...',
      askButton: 'AI అడగండి',
      circularCharts: 'సర్కిల్ గ్రాఫ్‌లు',
      searchPlaceholder: 'ఏదైనా వెతకండి... (Ctrl + K)',
      notifications: 'నోటిఫికేషన్‌లు',
      markAllRead: 'అన్నీ చదివినట్లు గుర్తించు',
      noNotifications: 'నోటిఫికేషన్‌లు లేవు.',
      datasetsAll: 'అన్ని డేటాసెట్లు',
      editDataSheet: 'డేటా షీట్ సవరించు',
      menu: 'మెనూ',
      projectMenuTitle: 'ప్రాజెక్ట్ లోపల — అన్ని ఫీచర్లు',
    },
    datePresets: {
      all: 'అన్ని సమయం',
      '30d': 'గత 30 రోజులు',
      '90d': 'గత 90 రోజులు',
      '6m': 'గత 6 నెలలు',
      ytd: 'సంవత్సరం నుండి',
      custom: 'కస్టమ్ పరిధి',
    },
    emptyState: {
      title: 'వ్యాపార డేటా షీట్ ఇంకా లోడ్ కాలేదు',
      description:
        'డాష్‌బోర్డ్ మరియు అన్ని విశ్లేషణ మాడ్యూళ్లలో వర్తింపజేయడానికి మీ వ్యాపార డేటా షీట్‌ను ఇక్కడే అప్‌లోడ్ చేయండి.',
      uploadCsv: 'డేటా షీట్ అప్‌లోడ్ చేయండి',
      enableDemo: 'డెమో మోడ్ ఆన్ చేయండి',
    },
    dashboard: {
      title: 'బిజినెస్ ఇంటెలిజెన్స్ డాష్‌బోర్డ్',
      subtitle: 'సమాచారంతో కూడిన నిర్ణయాలు తీసుకోండి, వ్యాపారాన్ని పెంచండి.',
      demoBadge: 'డెమో నమూనా డేటా',
      userDatasetBadge: 'వినియోగదారు డేటా సక్రియం',
      noDatasetBadge: 'డేటా లోడ్ కాలేదు',
      formulaDocs: 'ఫార్ములా పత్రాలు',
      askAiAssistant: 'AI సహాయకుడిని అడగండి',
      heroTotalRevenue: 'మొత్తం ఆదాయం',
      heroTotalCost: 'మొత్తం ఖర్చు',
      heroRevenue: 'ఆదాయం',
      heroProfitAndEbitda: 'లాభం మరియు EBITDA',
      heroProfitAndLoss: 'లాభం మరియు నష్టం',
      profitLabel: 'లాభం',
      lossLabel: 'నష్టం',
      showMetricsBtn: 'మెట్రిక్‌లను చూపించు',
      hideMetricsBtn: 'మెట్రిక్‌లను దాచు',
      showGraphsBtn: 'గ్రాఫ్‌లు & చార్ట్‌లను చూపించు',
      hideGraphsBtn: 'గ్రాఫ్‌లు & చార్ట్‌లను దాచు',
      heroTotalProfit: 'మొత్తం లాభం',
      heroGrossProfit: 'స్థూల లాభం',
      heroSalesGrowth: 'అమ్మకాల వృద్ధి',
      heroEbitda: 'EBITDA',
      missingInputs: 'లేని ఇన్‌పుట్‌లు',
      currentPeriod: 'ప్రస్తుత కాలం',
      overviewTitle: 'వ్యాపార పనితీరు అవలోకనం',
      overviewSubtitle: 'ఆదాయం & లాభం ధోరణి',
      daily: 'రోజువారీ (గరిష్టంగా 31 రోజులు)',
      monthly: 'నెలవారీ',
      quarterly: 'త్రైమాసిక',
      yearly: 'వార్షిక',
      revenueByProduct: 'ఉత్పత్తి వారీగా ఆదాయం',
      revenueByCategory: 'వర్గం వారీగా ఆదాయం',
      circularDist: 'వృత్తాకార వాటా పంపిణీ',
      byCategory: 'వర్గం ద్వారా',
      byProduct: 'ఉత్పత్తి ద్వారా',
      totalRevenueCenter: 'మొత్తం ఆదాయం',
      keyMetricsTitle: 'ప్రధాన మెట్రిక్‌లు (25 వ్యాపార మెట్రిక్‌లు)',
      keyMetricsDesc: 'ఫార్ములా చూడటానికి కార్డుపై క్లిక్ చేయండి',
      viewAll: 'అన్నీ చూడండి',
      currentScope: 'ప్రస్తుత పరిధి',
      recentInsightsTitle: 'తాజా అంతర్దృష్టులు',
      viewDetails: 'వివరాలు చూడండి',
      noInsightsShort: 'అంతర్దృష్టుల కోసం డేటాను అప్‌లోడ్ చేయండి.',
      periodGranularity: 'కాల వ్యవధి',
      categoryFilter: 'వర్గం ఫిల్టర్',
      allCategories: 'అన్ని వర్గాలు',
      productFilter: 'ఉత్పత్తి ఫిల్టర్',
      allProducts: 'అన్ని ఉత్పత్తులు',
      searchLabel: 'రికార్డులు & KPI వెతకండి',
      searchPlaceholder: 'ఉత్పత్తి, ఆర్డర్ ID, కస్టమర్...',
      resetFilters: 'ఫిల్టర్లు రీసెట్',
      financialSplitTitle: 'ఆర్థిక విభజన వృత్తం',
      financialSplitDesc: 'COGS, స్థూల లాభం & EBITDA వివరాలు',
      profitRingsTitle: 'లాభదాయకత వృత్త వలయాలు',
      profitRingsDesc: 'లెక్కించిన KPI మార్జిన్ నిష్పత్తులు',
      productShareTitle: 'ఉత్పత్తి వాటా వృత్తం',
      productShareDesc: 'ప్రముఖ ఉత్పత్తుల ఆదాయ వాటా',
      productsCenter: 'ఉత్పత్తులు',
      revenueTrendTitle: 'ఆదాయ ధోరణి',
      revenueTrendDesc: 'ఎంచుకున్న ఫిల్టర్ల ప్రకారం ఆదాయం',
      profitTrendTitle: 'లాభ ధోరణి',
      profitTrendDesc: 'స్థూల మరియు నికర లాభం',
      ebitdaTrendTitle: 'EBITDA ధోరణి',
      ebitdaTrendDesc: 'EBIT + తరుగుదల + రుణ విమోచన',
      comparisonTitle: 'ఆదాయం vs ఖర్చు పోలిక',
      comparisonDesc: 'ఆదాయం, COGS మరియు నిర్వహణ ఖర్చులు',
      salesByProductTitle: 'ఉత్పత్తి వారీగా అమ్మకాలు',
      salesByProductDesc: 'ఆదాయం ప్రకారం అగ్ర ఉత్పత్తులు',
      deepDive: 'లోతైన విశ్లేషణ',
      salesByCategoryTitle: 'వర్గం వారీగా అమ్మకాలు',
      salesByCategoryDesc: 'వ్యాపార వర్గాల వారీగా వాటా',
      customerPerfTitle: 'కస్టమర్ పనితీరు',
      customerPerfDesc: 'ఆదాయ సహకారం ప్రకారం కస్టమర్లు',
      inventoryPerfTitle: 'ఇన్వెంటరీ పనితీరు',
      inventoryPerfDesc: 'ఇన్వెంటరీ విలువ ధోరణి',
      recentActivityTitle: 'ఇటీవలి కార్యకలాపాలు',
      recentActivityDesc: 'లావాదేవీలను క్రమబద్ధీకరించడానికి క్లిక్ చేయండి',
      manageData: 'డేటా నిర్వహణ',
      businessInsightsTitle: 'వ్యాపార అంతర్దృష్టులు',
      businessInsightsDesc: 'సక్రియ లెక్కల ఆధారంగా పరిశీలనలు',
      askAiExplainMore: 'AI సహాయకుడిని అడగండి',
      explain: 'వివరించు',
      actual: 'వాస్తవం',
      estimate: 'అంచనా',
      singlePeriod: 'ఒకే కాలం',
      unavailable: 'అందుబాటులో లేదు',
      missingPrefix: 'లోపం',
      colDate: 'తేదీ',
      colOrderProduct: 'ఆర్డర్ / ఉత్పత్తి',
      colCategory: 'వర్గం',
      colRevenue: 'ఆదాయం',
      colStatus: 'స్థితి',
      viewTabs: {
        overview: 'అవలోకనం',
        metrics: '13 కొలమానాలు',
        charts: 'చార్ట్‌లు & గ్రాఫ్‌లు',
        activity: 'కార్యకలాపాలు & అంతర్దృష్టి',
      },
      chartGroups: {
        circles: 'సర్క్యులర్ రింగ్స్',
        trends: 'ఆదాయం, లాభం & EBITDA',
        products: 'ఉత్పత్తులు & వర్గాలు',
        customers: 'కస్టమర్లు & ఇన్వెంటరీ',
      },
      tabs: {
        financial_performance: 'ఆర్థిక పనితీరు',
        profitability: 'లాభదాయకత',
        liquidity_health: 'ద్రవ్యత & ఆర్థిక ఆరోగ్యం',
        operational_sales: 'కార్యకలాపాలు & అమ్మకాలు',
        advanced_analytics: 'అధునాతన విశ్లేషణ',
        all: 'అన్ని 25 మెట్రిక్‌లు',
      },
    },
    aiPanel: {
      greeting:
        'నమస్కారం! నేను మీ AI వ్యాపార సహాయకుడిని. మీ వ్యాపార డేటా మరియు మెట్రిక్‌ల గురించి అడగండి.',
      suggestedQuestionsTitle: 'సూచించిన ప్రశ్నలు:',
      clearChat: 'చాట్ క్లియర్',
      copyResponse: 'సమాధానం కాపీ',
      openFullAi: 'పూర్తి AI పేజీ',
      revShort: 'ఆదాయం',
      gmShort: 'స్థూల లాభం',
      demoData: 'డెమో డేటా',
      datasetsSuffix: 'డేటాసెట్లు',
      noDataBanner: 'నిజమైన మెట్రిక్‌లను విశ్లేషించడానికి డేటా షీట్ అప్‌లోడ్ చేయండి.',
      enableDemoBtn: 'డెమో డేటా ఆన్',
      uploadCsvBtn: 'డేటా షీట్ అప్‌లోడ్',
      statusEdgeReady: 'ఎడ్జ్ సిద్ధం',
      statusSignInNeeded: 'సైన్ ఇన్ అవసరం',
      statusEdgeOffline: 'ఎడ్జ్ ఆఫ్‌లైన్',
      statusSetupNeeded: 'సెటప్ అవసరం',
      quickPrompts: [
        'నా మొత్తం ఆదాయం ఎంత?',
        'నా EBITDA లెక్కించండి',
        'ఏ ఉత్పత్తికి అత్యధిక ఆదాయం ఉంది?',
        'ఆదాయం ఎందుకు తగ్గింది?',
        'ధరను 5% పెంచితే ఏమి జరుగుతుంది?',
      ],
      lookupTitle: 'ధృవీకరించబడిన మెట్రిక్ రీడౌట్ (లోకల్ ఇంజిన్ — AI కాదు)',
      lookupSubtitle: 'మీ డేటాసెట్ నుండి ఖచ్చితమైన గణాంకాలు:',
      signInAction: 'లైవ్ AI కోసం సైన్ ఇన్ చేయండి',
      settingsAction: 'సెటప్ తనిఖీ',
      aiLanguageLabel: 'AI భాష',
      analyzeDatasetBtn: 'డేటాసెట్ విశ్లేషించి పరిష్కారాలు పొందండి',
      analyzeDatasetPrompt:
        'ఈ మొత్తం డేటాసెట్ (మెట్రిక్స్, వర్గాలు, ఉత్పత్తులు, కస్టమర్లు మరియు ట్రెండ్‌లు) విశ్లేషించి ఆచరణీయ వ్యాపార పరిష్కారాలు ఇవ్వండి.',
      listenBtn: 'వినండి',
      stopVoiceBtn: 'ఆపండి',
      analyzingTitle: 'Google Gemini తో మీ డేటా విశ్లేషించబడుతోంది...',
      analyzingDesc:
        'ధృవీకరించబడిన డేటాసెట్ మెట్రిక్స్ మరియు ట్రెండ్‌లను సమీక్షిస్తున్నాము.',
      retryQuestionBtn: 'మళ్ళీ ప్రయత్నించండి',
    },
    login: {
      title: 'మీ వర్క్‌స్పేస్‌లోకి సైన్ ఇన్ చేయండి',
      subtitle: 'వ్యాపార డేటాసెట్లు, 25 మెట్రిక్‌లు మరియు నిర్ణయ సహాయ సాధనాలను చూడండి.',
      welcomeBack: 'తిరిగి స్వాగతం',
      signInAccount: 'మీ ఖాతలోకి సైన్ ఇన్ చేయండి',
      taglineTop: 'తెలివైన వ్యాపారం.',
      taglineBottom: 'మెరుగైన నిర్ణయాలు.',
      workEmail: 'పని ఇమెయిల్',
      emailPlaceholder: 'ఇమెయిల్ చిరునామా',
      password: 'పాస్‌వర్డ్',
      passwordPlaceholder: 'పాస్‌వర్డ్',
      rememberMe: 'నన్ను గుర్తుంచుకో',
      forgotPassword: 'పాస్‌వర్డ్ మర్చిపోయారా?',
      signIn: 'సైన్ ఇన్',
      previewPrototype: 'ప్రోటోటైప్ ప్రివ్యూ (ఆఫ్‌లైన్)',
      needAccount: 'ఖాతా లేదా?',
      dontHaveAccount: 'ఖాతా లేదా?',
      registerBusiness: 'వ్యాపారాన్ని నమోదు చేయండి',
      signUpCta: 'సైన్ అప్ చేయండి',
      connectionDiagnostics: 'Supabase కనెక్షన్ తనిఖీ',
    },
  },
  mr: {
    navSections: {
      core: 'विश्लेषण कार्यक्षेत्र',
      intelligence: 'निर्णय बुद्धिमत्ता',
      system: 'अहवाल आणि प्रणाली',
    },
    navItems: {
      '/dashboard': 'डॅशबोर्ड',
      '/data-upload': 'डेटा शीट अपलोड',
      '/analytics': 'आर्थिक विश्लेषण',
      '/performance': 'व्यवसाय कामगिरी',
      '/forecasting': 'भविष्यवेधी विश्लेषण',
      '/what-if': 'व्हॉट-इफ विश्लेषण',
      '/ai-assistant': 'AI व्यवसाय सहाय्यक',
      '/reports': 'अहवाल',
      '/calculations': 'गणना सूत्रे',
      '/settings': 'सेटिंग्ज',
      '/history': 'इतिहास',
    },
    themes: {
      dark: 'डार्क मोड',
      light: 'लाइट मोड',
    },
    common: {
      demoMode: 'डेमो मोड',
      active: 'सक्रिय',
      off: 'बंद',
      enableDemo: 'डेमो सुरू करा',
      exitDemo: 'डेमो बंद करा',
      logout: 'लॉगआउट',
      exitPreview: 'पूर्वावलोकन बंद करा / लॉगआउट',
      darkMode: 'डार्क',
      lightMode: 'लाइट',
      themeLabel: 'थीम',
      language: 'भाषा',
      popOut: 'पॉप आउट',
      aiAssistant: 'AI व्यवसाय सहाय्यक',
      openAiPanel: 'AI सहाय्यक',
      closeAiPanel: 'AI लपवा',
      askPlaceholder: 'महसूल, नफा किंवा जोखमीबद्दल विचारा...',
      askButton: 'AI ला विचारा',
      circularCharts: 'वर्तुळाकार आलेख',
      searchPlaceholder: 'काहीही शोधा... (Ctrl + K)',
      notifications: 'सूचना',
      markAllRead: 'सर्व वाचले म्हणून खूण करा',
      noNotifications: 'अद्याप कोणतीही सूचना नाही.',
      datasetsAll: 'सर्व अपलोड केलेले डेटासेट',
      editDataSheet: 'डेटा शीट संपादित करा',
      menu: 'मेनू',
      projectMenuTitle: 'प्रकल्पातील सर्व वैशिष्ट्ये',
    },
    datePresets: {
      all: 'संपूर्ण कालावधी',
      '30d': 'मागील 30 दिवस',
      '90d': 'मागील 90 दिवस',
      '6m': 'मागील 6 महिने',
      ytd: 'वर्षाच्या सुरुवातीपासून आजपर्यंत',
      custom: 'सानुकूल कालावधी',
    },
    emptyState: {
      title: 'अद्याप कोणतीही व्यवसाय डेटा शीट लोड केलेली नाही',
      description:
        'डॅशबोर्ड, विश्लेषण, कामगिरी, अंदाज, व्हॉट-इफ, अहवाल आणि AI सहाय्यक आपोआप अद्ययावत करण्यासाठी एक डेटा शीट येथे अपलोड करा.',
      uploadCsv: 'डेटा शीट अपलोड करा',
      enableDemo: 'डेमो मोड सुरू करा (नमुना डेटा)',
    },
    dashboard: {
      title: 'व्यवसाय बुद्धिमत्ता डॅशबोर्ड',
      subtitle: 'अचूक माहितीने निर्णय घ्या, व्यवसाय वाढवा.',
      demoBadge: 'डेमो नमुना डेटा',
      userDatasetBadge: 'वापरकर्ता डेटासेट सक्रिय',
      noDatasetBadge: 'डेटासेट लोड नाही',
      formulaDocs: 'सूत्र दस्तऐवज',
      askAiAssistant: 'AI सहाय्यकाला विचारा',
      heroTotalRevenue: 'एकूण महसूल',
      heroTotalCost: 'एकूण खर्च',
      heroRevenue: 'महसूल',
      heroProfitAndEbitda: 'नफा आणि EBITDA',
      heroProfitAndLoss: 'नफा आणि तोटा',
      profitLabel: 'नफा',
      lossLabel: 'तोटा',
      showMetricsBtn: 'मेट्रिक्स दाखवा',
      hideMetricsBtn: 'मेट्रिक्स लपवा',
      showGraphsBtn: 'आलेख आणि चार्ट दाखवा',
      hideGraphsBtn: 'आलेख आणि चार्ट लपवा',
      heroTotalProfit: 'एकूण नफा',
      heroGrossProfit: 'सकल नफा',
      heroSalesGrowth: 'विक्री वाढ',
      heroEbitda: 'EBITDA',
      missingInputs: 'माहिती अपूर्ण',
      currentPeriod: 'सध्याचा कालावधी',
      overviewTitle: 'व्यवसाय कामगिरी आढावा',
      overviewSubtitle: 'महसूल आणि नफ्याचा आलेख',
      daily: 'दैनिक (कमाल 31 दिवस)',
      monthly: 'मासिक',
      quarterly: 'तिमाही',
      yearly: 'वार्षिक',
      revenueByProduct: 'उत्पादनानुसार महसूल',
      revenueByCategory: 'श्रेणीनुसार महसूल',
      circularDist: 'वर्तुळाकार वाटा वितरण',
      byCategory: 'श्रेणीनुसार',
      byProduct: 'उत्पादनानुसार',
      totalRevenueCenter: 'एकूण महसूल',
      keyMetricsTitle: 'मुख्य मेट्रिक्स (25 व्यवसाय मेट्रिक्स)',
      keyMetricsDesc: 'सूत्र आणि घटक पाहण्यासाठी कोणत्याही कार्डवर क्लिक करा',
      viewAll: 'सर्व पहा',
      currentScope: 'सध्याची व्याप्ती',
      recentInsightsTitle: 'अलीकडील निरीक्षणे',
      viewDetails: 'तपशील पहा',
      noInsightsShort: 'पडताळलेली निरीक्षणे पाहण्यासाठी डेटा अपलोड किंवा फिल्टर करा.',
      periodGranularity: 'कालावधी प्रकार',
      categoryFilter: 'श्रेणी फिल्टर',
      allCategories: 'सर्व श्रेण्या',
      productFilter: 'उत्पादन फिल्टर',
      allProducts: 'सर्व उत्पादने',
      searchLabel: 'नोंदी आणि KPI शोधा',
      searchPlaceholder: 'उत्पादन, ऑर्डर ID, ग्राहक...',
      resetFilters: 'फिल्टर रीसेट करा',
      financialSplitTitle: 'आर्थिक विभाजन वर्तुळ',
      financialSplitDesc: 'COGS, सकल नफा आणि EBITDA वर्तुळाकार विभागणी',
      profitRingsTitle: 'नफाक्षमता वर्तुळ रिंग्ज',
      profitRingsDesc: 'गणना केलेल्या KPI मधून नफ्याचे प्रमाण',
      productShareTitle: 'उत्पादन वाटा वर्तुळ',
      productShareDesc: 'प्रमुख उत्पादनांचे महसूल वितरण',
      productsCenter: 'उत्पादने',
      revenueTrendTitle: 'महसूल कल',
      revenueTrendDesc: 'निवडलेल्या फिल्टरनुसार एकूण महसूल',
      profitTrendTitle: 'नफा कल',
      profitTrendDesc: 'काळानुसार सकल आणि निव्वळ नफा',
      ebitdaTrendTitle: 'EBITDA कल',
      ebitdaTrendDesc: 'EBIT + घसारा + कर्जफेड (कार्यकारी नफा)',
      comparisonTitle: 'कालावधी महसूल विरुद्ध खर्च तुलना',
      comparisonDesc: 'महसूल, COGS आणि कार्यकारी खर्चांची तुलना',
      salesByProductTitle: 'उत्पादनानुसार विक्री',
      salesByProductDesc: 'महसूल आणि सकल नफ्यानुसार प्रमुख उत्पादने',
      deepDive: 'सखोल विश्लेषण',
      salesByCategoryTitle: 'श्रेणीनुसार विक्री',
      salesByCategoryDesc: 'व्यवसाय श्रेण्यांमधील महसुलाचा वाटा',
      customerPerfTitle: 'ग्राहक कामगिरी',
      customerPerfDesc: 'एकूण महसुलात योगदान देणारे प्रमुख ग्राहक',
      inventoryPerfTitle: 'साठा कामगिरी',
      inventoryPerfDesc: 'साठा मूल्यमापन कल',
      recentActivityTitle: 'अलीकडील व्यवहार',
      recentActivityDesc: 'व्यवहार क्रमवारी लावण्यासाठी स्तंभ शीर्षकावर क्लिक करा',
      manageData: 'डेटा व्यवस्थापित करा',
      businessInsightsTitle: 'व्यवसाय अंतर्दृष्टी',
      businessInsightsDesc: 'सक्रिय गणनेतून मिळालेली अचूक निरीक्षणे',
      askAiExplainMore: 'AI सहाय्यकाकडून अधिक स्पष्टीकरण मिळवा',
      explain: 'स्पष्ट करा',
      actual: 'वास्तविक',
      estimate: 'अंदाजे',
      singlePeriod: 'एकल कालावधी',
      unavailable: 'उपलब्ध नाही',
      missingPrefix: 'अपूर्ण',
      colDate: 'दिनांक',
      colOrderProduct: 'ऑर्डर / उत्पादन',
      colCategory: 'श्रेणी',
      colRevenue: 'महसूल',
      colStatus: 'स्थिती',
      viewTabs: {
        overview: 'आढावा',
        metrics: '13 मेट्रिक्स',
        charts: 'चार्ट आणि आलेख',
        activity: 'व्यवहार आणि अंतर्दृष्टी',
      },
      chartGroups: {
        circles: 'वर्तुळाकार रिंग्ज',
        trends: 'महसूल, नफा आणि EBITDA',
        products: 'उत्पादने आणि श्रेण्या',
        customers: 'ग्राहक, साठा आणि तुलना',
      },
      tabs: {
        financial_performance: 'आर्थिक कामगिरी',
        profitability: 'नफाक्षमता',
        liquidity_health: 'तरलता आणि आर्थिक स्थिती',
        operational_sales: 'कार्यकारी आणि विक्री',
        advanced_analytics: 'प्रगत विश्लेषण',
        all: 'सर्व 25 मेट्रिक्स',
      },
    },
    aiPanel: {
      greeting:
        'नमस्कार! मी तुमचा AI व्यवसाय सहाय्यक आहे. तुमच्या पडताळलेल्या व्यवसाय डेटा, मेट्रिक्स किंवा परिस्थितींबद्दल काहीही विचारा.',
      suggestedQuestionsTitle: 'सुचवलेले प्रश्न:',
      clearChat: 'चॅट साफ करा',
      copyResponse: 'उत्तर कॉपी करा',
      openFullAi: 'पूर्ण AI पृष्ठ उघडा',
      revShort: 'महसूल',
      gmShort: 'सकल नफा',
      demoData: 'डेमो डेटा',
      datasetsSuffix: 'डेटासेट',
      noDataBanner:
        'सहाय्यकाने तुमच्या वास्तविक व्यवसाय मेट्रिक्सचे विश्लेषण करण्यासाठी डेटा शीट अपलोड करा.',
      enableDemoBtn: 'डेमो डेटा सुरू करा',
      uploadCsvBtn: 'डेटा शीट अपलोड करा',
      statusEdgeReady: 'एज सज्ज',
      statusSignInNeeded: 'साइन इन आवश्यक',
      statusEdgeOffline: 'एज सेवा ऑफलाइन',
      statusSetupNeeded: 'सेटअप आवश्यक',
      quickPrompts: [
        'माझा एकूण महसूल किती आहे?',
        'माझा EBITDA मोजा',
        'कोणत्या उत्पादनातून सर्वाधिक महसूल मिळतो?',
        'महसूल का कमी झाला?',
        'विक्री किंमत 5% वाढवल्यास काय होईल?',
      ],
      lookupTitle: 'पडताळलेले मेट्रिक वाचन (स्थानिक इंजिन — AI नाही)',
      lookupSubtitle: 'तुमच्या सक्रिय डेटासेटमधील अचूक गणना केलेले आकडे:',
      signInAction: 'लाइव्ह AI साठी साइन इन करा',
      settingsAction: 'सेटअप तपासा',
      aiLanguageLabel: 'AI भाषा',
      analyzeDatasetBtn: 'डेटासेट विश्लेषण आणि उपाय मिळवा',
      analyzeDatasetPrompt:
        'या संपूर्ण डेटासेटचे (मेट्रिक्स, श्रेणी, उत्पादने, ग्राहक आणि ट्रेंड) विश्लेषण करा आणि व्यावहारिक व्यवसाय उपाय द्या.',
      listenBtn: 'ऐका',
      stopVoiceBtn: 'थांबवा',
      analyzingTitle: 'Google Gemini द्वारे तुमच्या डेटाचे विश्लेषण सुरू आहे...',
      analyzingDesc:
        'तुमच्या पडताळलेल्या डेटासेट मेट्रिक्स आणि ट्रेंडची तपासणी सुरू आहे.',
      retryQuestionBtn: 'पुन्हा प्रयत्न करा',
    },
    login: {
      title: 'तुमच्या कार्यक्षेत्रात साइन इन करा',
      subtitle: 'तुमचे व्यवसाय डेटासेट, 25 स्पष्ट मेट्रिक्स आणि निर्णय साधने वापरा.',
      welcomeBack: 'पुन्हा स्वागत आहे',
      signInAccount: 'तुमच्या खात्यात साइन इन करा',
      taglineTop: 'बुद्धिमान व्यवसाय.',
      taglineBottom: 'स्मार्ट निर्णय.',
      workEmail: 'कामाचा ईमेल',
      emailPlaceholder: 'ईमेल पत्ता',
      password: 'पासवर्ड',
      passwordPlaceholder: 'पासवर्ड',
      rememberMe: 'मला लक्षात ठेवा',
      forgotPassword: 'पासवर्ड विसरलात?',
      signIn: 'साइन इन करा',
      previewPrototype: 'प्रोटोटाइप पूर्वावलोकन (ऑफलाइन मोड)',
      needAccount: 'खाते हवे आहे का?',
      dontHaveAccount: 'तुमचे खाते नाही का?',
      registerBusiness: 'तुमच्या व्यवसायाची नोंदणी करा',
      signUpCta: 'साइन अप करा',
      connectionDiagnostics: 'Supabase कनेक्शन तपासणी करा',
    },
  },
};

export function getTranslations(lang: LanguageCode): TranslationPack {
  return TRANSLATIONS[lang] ?? TRANSLATIONS.en;
}

export const en = {
  appName: "Health Tracker",
  copyright: "© 2026 Matheus Laureano. All rights reserved.",
  measurementTypes: {
    bloodPressure: "Blood pressure",
    weight: "Weight",
    temperature: "Temperature",
  },
  pageState: {
    loading: "Loading...",
    connectionError: "Couldn't connect",
    connectionHint: "Check your connection. Nothing you saved is lost.",
    tryAgain: "Try again",
  },
  notFound: {
    title: "Page not found",
    hint: "The address may be mistyped, or the page may have moved.",
    toStart: "Go to the start page",
  },
  messages: "Messages",
  settings: {
    language: "Language",
    theme: "Theme",
    themes: { device: "Device", light: "Light", dark: "Dark" },
    temperatureUnit: "Temperature unit",
    signOutError: "Couldn't sign out. Check your connection and try again.",
  },
  auth: {
    signIn: "Sign In",
    createAccount: "Create Account",
    welcomeBack: "Welcome back",
    startTracking: "Start tracking your readings",
    email: "Email",
    password: "Password",
    emailPlaceholder: "you@example.com",
    signingIn: "Signing in...",
    creatingAccount: "Creating account...",
    continueWithout: "Continue without account →",
    alreadyHaveAccount: "Already have an account? Sign in",
    dontHaveAccount: "Don't have an account? Sign up",
    accountCreated:
      "Account created! Check your email to confirm your account.",
    emailInvalid: "Enter a valid email address",
    passwordMin: "Password must be at least 6 characters",
    problems: {
      connection: "Couldn't connect. Check your connection and try again.",
      credentials: "Wrong email or password.",
      notConfirmed: "Confirm your email first, using the link we sent you.",
      emailTaken: "There is already an account with this email.",
      tooManyAttempts: "Too many attempts. Wait a few minutes and try again.",
      other: "Something went wrong. Try again in a moment.",
    },
  },
  panel: {
    add: "Add a reading",
    edit: "Edit reading",
    type: "Measurement type",
    systolic: "Systolic (upper)",
    diastolic: "Diastolic (lower)",
    when: "Date and time",
    notes: "Notes (optional)",
    save: "Save reading",
    saveChanges: "Save changes",
    saving: "Saving...",
    delete: "Delete reading",
    deleting: "Deleting...",
    close: "Close",
    added: "Reading added",
    edited: "Reading updated",
    deleted: "Reading deleted",
    timeMissing: "Enter a date and time",
    timeFuture: "The time can't be in the future",
    addFailed:
      "We couldn't confirm that this was saved. Check your connection and save again. It won't be added twice.",
    editFailed:
      "We couldn't confirm that your changes were saved. Check your connection and save again.",
    deleteFailed:
      "We couldn't confirm that this was deleted. Check your connection and try again.",
    tabFailed: "This couldn't be saved in this tab. Your browser may be blocking storage.",
    interruptedAdd:
      "You were signed out, and your reading wasn't confirmed as saved. To get it back, sign in again with the same account before you close or reload this tab.",
    interruptedEdit:
      "You were signed out, and your changes weren't confirmed as saved. To get them back, sign in again with the same account before you close or reload this tab.",
    interruptedDelete:
      "You were signed out, and we couldn't confirm that your reading was deleted. To try again, sign in with the same account before you close or reload this tab.",
    deleteQuestion: "Delete this reading?",
    deleteExplanation: "This can't be undone.",
    cancel: "Cancel",
    confirmDelete: "Delete",
    discardQuestion: "Discard what you entered?",
    discardExplanation: "It hasn't been saved.",
    discardUncertain: "It may have been saved already. Look in your history before adding it again.",
    discardUncertainEdit: "Your changes may have been saved already.",
    keepEditing: "Keep editing",
    discard: "Discard",
  },
  validation: {
    names: {
      systolic_pressure: "Systolic pressure",
      diastolic_pressure: "Diastolic pressure",
      weight: "Weight",
      temperature: "Temperature",
    },
    number: (name: string, decimals: number) =>
      decimals === 0
        ? `${name} must be a whole number`
        : `${name} must be a number with up to ${decimals} ${decimals === 1 ? "decimal" : "decimals"}`,
    range: (name: string, min: number, max: number, unit: string) =>
      `${name} must be between ${min} and ${max} ${unit}`,
    notesMax: (max: number) => `Notes must be at most ${max} characters`,
  },
  days: {
    today: "Today",
    yesterday: "Yesterday",
    daysAgo: (days: number) => `${days} days ago`,
  },
  latest: {
    title: "Latest reading",
    startsAt: (category: string, value: string) => `${category} starts at ${value}`,
    above: (difference: string) => `${difference} above your 30-day average`,
    below: (difference: string) => `${difference} below your 30-day average`,
    same: "About the same as your 30-day average",
    systolic: "(systolic)",
    none: {
      bloodPressure: "No blood pressure readings yet",
      weight: "No weight readings yet",
      temperature: "No temperature readings yet",
    },
    addFirst: "Add your first one and it will appear here.",
  },
  overview: {
    trendNote: "Trends show the last 30 days.",
    trend: (count: number, first: string) =>
      `${count} readings in the last 30 days, the first ${first}`,
    oneReading: "1 reading in the last 30 days",
    addFirst: "Add the first one",
  },
  period: {
    label: "Period",
    options: { "7days": "7 days", "30days": "30 days", "90days": "90 days", all: "All" },
    none: {
      "7days": "No readings in the last 7 days",
      "30days": "No readings in the last 30 days",
      "90days": "No readings in the last 90 days",
      all: "No readings",
    },
    showAll: "Show all readings",
  },
  list: {
    title: "History",
    gap: (days: number) => `No readings for ${days} days`,
    showMore: "Show more",
  },
  chart: {
    gapNote: "Dotted lines cross days without readings.",
  },
  compare: {
    view: "View",
    stacked: "Stacked",
    overlaid: "Overlaid",
    types: "Measurement types",
    noReadingsYet: "no readings yet",
    noneChosen: "Choose at least one type to show.",
    noneInPeriod: "The chosen types have no readings in this period.",
    empty: "No readings yet",
    emptyHint: "Add readings of two types or more to compare them here.",
    ownScales:
      "Each type has its own scale. Compare when the lines rise and fall, not how high they are or where they cross.",
    sharedScale: "Systolic and diastolic share one.",
  },
  graph: {
    filters: {
      "7days": "Last 7 days",
      "30days": "Last 30 days",
      "90days": "Last 90 days",
      all: "All data",
    },
    dateLabel: "Date",
  },
  bloodPressure: {
    historyTitle: "Blood Pressure History",
    columns: {
      systolic: "Systolic",
      diastolic: "Diastolic",
      category: "Category",
    },
    categories: {
      lowSevere: "Low (Severe)",
      low: "Low",
      normal: "Normal",
      elevated: "Elevated",
      stage1: "Stage 1",
      stage2: "Stage 2",
      crisis: "Crisis",
    },
    lowCategoriesNote: "The Low and Low (Severe) categories are the app's own, not part of the guideline.",
  },
  guestReadings: {
    notice: "Readings you add here are kept only in this browser tab. If you close it, they're lost.",
    signIn: "Sign in to keep them",
    question: (count: number) =>
      `Add ${count} ${count === 1 ? "reading" : "readings"} to your account?`,
    explanation: (email: string) =>
      `Recorded in this tab before signing in. The account is ${email}.`,
    add: "Add",
    notNow: "Not now",
    moving: "Adding...",
    moved: (count: number, email: string) =>
      `${count} ${count === 1 ? "reading" : "readings"} added to ${email}`,
    notAllMoved: "Some readings weren't added",
    failed: (count: number) =>
      count === 1
        ? "1 reading couldn't be added. It's still in this tab."
        : `${count} readings couldn't be added. They're still in this tab.`,
    inOtherAccount: (count: number) =>
      count === 1
        ? "1 reading is already in another account, so it wasn't added here."
        : `${count} readings are already in another account, so they weren't added here.`,
    tryAgain: "Try again",
    close: "Close",
    reminder: (count: number) =>
      count === 1 ? "1 reading is only in this tab." : `${count} readings are only in this tab.`,
    addToAccount: "Add to account",
  },
  weight: {
    historyTitle: "Weight History",
    columns: {
      weight: "Weight",
    },
  },
  temperature: {
    historyTitle: "Temperature History",
    columns: {
      temperature: "Temperature",
      category: "Category",
    },
    categories: {
      hypothermia: "Hypothermia",
      belowNormal: "Below Normal",
      normal: "Normal",
      lowGradeFever: "Low-grade Fever",
      fever: "Fever",
      highFever: "High Fever",
      hyperthermia: "Hyperthermia",
    },
  },
  nav: {
    label: "Pages",
    overview: "Overview",
    pressure: "Pressure",
    weight: "Weight",
    temperature: "Temp",
    compare: "Compare",
    settings: "Settings",
    signOut: "Sign Out",
  },
  export: {
    button: "Export",
    csv: "Export as CSV",
    pdf: "Export as PDF",
    exporting: "Exporting...",
    csvError: "Failed to export CSV",
    pdfError: "Failed to export PDF",
    exportedOn: "Exported on",
    dateFormat: "MMM dd, yyyy",
    dataTable: "Data Table",
    time: "Time",
    page: "Page",
    of: "of",
    notes: "Notes",
  },
};

export type Translations = typeof en;

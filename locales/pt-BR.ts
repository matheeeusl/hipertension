import { Translations } from "./en";

export const ptBR: Translations = {
  appName: "Health Tracker",
  copyright: "© 2026 Matheus Laureano. Todos os direitos reservados.",
  measurementTypes: {
    bloodPressure: "Pressão arterial",
    weight: "Peso",
    temperature: "Temperatura",
  },
  pageState: {
    loading: "Carregando...",
    connectionError: "Não foi possível conectar",
    connectionHint: "Verifique sua conexão. Nada do que você salvou foi perdido.",
    tryAgain: "Tentar novamente",
  },
  notFound: {
    title: "Página não encontrada",
    hint: "O endereço pode estar errado ou a página pode ter mudado de lugar.",
    toStart: "Ir para a página inicial",
  },
  messages: "Mensagens",
  settings: {
    language: "Idioma",
    theme: "Tema",
    themes: { device: "Dispositivo", light: "Claro", dark: "Escuro" },
    temperatureUnit: "Unidade de temperatura",
    signOutError: "Não foi possível sair. Verifique sua conexão e tente novamente.",
  },
  auth: {
    signIn: "Entrar",
    createAccount: "Criar conta",
    welcomeBack: "Que bom ver você de novo",
    startTracking: "Comece a acompanhar suas medições",
    email: "E-mail",
    password: "Senha",
    emailPlaceholder: "voce@exemplo.com",
    signingIn: "Entrando...",
    creatingAccount: "Criando conta...",
    continueWithout: "Continuar sem conta →",
    alreadyHaveAccount: "Já tem uma conta? Entre",
    dontHaveAccount: "Não tem uma conta? Cadastre-se",
    accountCreated: "Conta criada! Confirme pelo link que enviamos ao seu e-mail.",
    emailInvalid: "Informe um endereço de e-mail válido",
    passwordMin: "A senha deve ter pelo menos 6 caracteres",
    problems: {
      connection: "Não foi possível conectar. Verifique sua conexão e tente novamente.",
      credentials: "E-mail ou senha incorretos.",
      notConfirmed: "Confirme seu e-mail primeiro, pelo link que enviamos.",
      emailTaken: "Já existe uma conta com este e-mail.",
      tooManyAttempts: "Muitas tentativas. Aguarde alguns minutos e tente novamente.",
      other: "Algo deu errado. Tente novamente em instantes.",
    },
  },
  panel: {
    add: "Adicionar medição",
    edit: "Editar medição",
    type: "Tipo de medição",
    systolic: "Sistólica (máxima)",
    diastolic: "Diastólica (mínima)",
    when: "Data e hora",
    notes: "Observações (opcional)",
    save: "Salvar medição",
    saveChanges: "Salvar alterações",
    saving: "Salvando...",
    delete: "Excluir medição",
    deleting: "Excluindo...",
    close: "Fechar",
    added: "Medição adicionada",
    edited: "Medição atualizada",
    deleted: "Medição excluída",
    timeMissing: "Informe a data e a hora",
    timeFuture: "A data e a hora não podem estar no futuro",
    addFailed:
      "Não foi possível confirmar se a medição foi salva. Verifique sua conexão e salve novamente. Ela não será adicionada duas vezes.",
    editFailed:
      "Não foi possível confirmar se as alterações foram salvas. Verifique sua conexão e salve novamente.",
    deleteFailed:
      "Não foi possível confirmar se a medição foi excluída. Verifique sua conexão e tente novamente.",
    tabFailed: "Não foi possível salvar nesta aba. Seu navegador pode estar bloqueando o armazenamento.",
    interruptedAdd:
      "Sua sessão foi encerrada e não foi possível confirmar se a medição foi salva. Para recuperá-la, entre novamente com a mesma conta antes de fechar ou recarregar esta aba.",
    interruptedEdit:
      "Sua sessão foi encerrada e não foi possível confirmar se as alterações foram salvas. Para recuperá-las, entre novamente com a mesma conta antes de fechar ou recarregar esta aba.",
    interruptedDelete:
      "Sua sessão foi encerrada e não foi possível confirmar se a medição foi excluída. Para tentar de novo, entre com a mesma conta antes de fechar ou recarregar esta aba.",
    deleteQuestion: "Excluir esta medição?",
    deleteExplanation: "Esta ação não pode ser desfeita.",
    cancel: "Cancelar",
    confirmDelete: "Excluir",
    discardQuestion: "Descartar o que você digitou?",
    discardExplanation: "Ainda não foi salvo.",
    discardUncertain: "Talvez já tenha sido salvo. Confira o histórico antes de adicionar novamente.",
    discardUncertainEdit: "Talvez suas alterações já tenham sido salvas.",
    keepEditing: "Continuar editando",
    discard: "Descartar",
  },
  validation: {
    names: {
      systolic_pressure: "A pressão sistólica",
      diastolic_pressure: "A pressão diastólica",
      weight: "O peso",
      temperature: "A temperatura",
    },
    number: (name, decimals) =>
      decimals === 0
        ? `${name} deve ser um número inteiro`
        : `${name} deve ser um número com até ${decimals} ${decimals === 1 ? "casa decimal" : "casas decimais"}`,
    range: (name, min, max, unit) => `${name} deve estar entre ${min} e ${max} ${unit}`,
    notesMax: (max) => `As observações devem ter no máximo ${max} caracteres`,
  },
  days: {
    today: "Hoje",
    yesterday: "Ontem",
    daysAgo: (days) => `Há ${days} dias`,
  },
  latest: {
    title: "Última medição",
    startsAt: (category, value) => `${category} a partir de ${value}`,
    above: (difference) => `${difference} acima da sua média de 30 dias`,
    below: (difference) => `${difference} abaixo da sua média de 30 dias`,
    same: "Praticamente igual à sua média de 30 dias",
    systolic: "(sistólica)",
    none: {
      bloodPressure: "Ainda não há medições de pressão arterial",
      weight: "Ainda não há medições de peso",
      temperature: "Ainda não há medições de temperatura",
    },
    addFirst: "Adicione a primeira e ela aparecerá aqui.",
  },
  overview: {
    trendNote: "As tendências mostram os últimos 30 dias.",
    trend: (count, first) => `${count} medições nos últimos 30 dias, a primeira de ${first}`,
    oneReading: "1 medição nos últimos 30 dias",
    addFirst: "Adicionar a primeira",
  },
  period: {
    label: "Período",
    options: { "7days": "7 dias", "30days": "30 dias", "90days": "90 dias", all: "Tudo" },
    none: {
      "7days": "Nenhuma medição nos últimos 7 dias",
      "30days": "Nenhuma medição nos últimos 30 dias",
      "90days": "Nenhuma medição nos últimos 90 dias",
      all: "Nenhuma medição",
    },
    showAll: "Mostrar todas as medições",
  },
  list: {
    title: "Histórico",
    gap: (days) => `Sem medições por ${days} dias`,
    showMore: "Mostrar mais",
  },
  chart: {
    gapNote: "As linhas pontilhadas passam por dias sem medições.",
  },
  compare: {
    view: "Visualização",
    stacked: "Empilhado",
    overlaid: "Sobreposto",
    types: "Tipos de medição",
    noReadingsYet: "ainda sem medições",
    noneChosen: "Escolha pelo menos um tipo para mostrar.",
    noneInPeriod: "Os tipos escolhidos não têm medições neste período.",
    empty: "Ainda não há medições",
    emptyHint: "Adicione medições de dois tipos ou mais para compará-los aqui.",
    ownScales:
      "Cada tipo tem sua própria escala. Compare quando as linhas sobem e descem, não a altura delas nem onde se cruzam.",
    sharedScale: "A sistólica e a diastólica usam a mesma.",
  },
  graph: {
    filters: {
      "7days": "Últimos 7 dias",
      "30days": "Últimos 30 dias",
      "90days": "Últimos 90 dias",
      all: "Todos os dados",
    },
    dateLabel: "Data",
  },
  bloodPressure: {
    historyTitle: "Histórico de pressão arterial",
    columns: {
      systolic: "Sistólica",
      diastolic: "Diastólica",
      category: "Categoria",
    },
    categories: {
      lowSevere: "Baixa (severa)",
      low: "Baixa",
      normal: "Normal",
      elevated: "Elevada",
      stage1: "Estágio 1",
      stage2: "Estágio 2",
      crisis: "Crise",
    },
    lowCategoriesNote: "As categorias Baixa e Baixa (severa) são do próprio aplicativo e não fazem parte da diretriz.",
  },
  guestReadings: {
    notice:
      "As medições que você adiciona aqui ficam só nesta aba do navegador. Se você fechar a aba, elas serão perdidas.",
    signIn: "Entre para guardá-las",
    question: (count) =>
      `Adicionar ${count} ${count === 1 ? "medição" : "medições"} à sua conta?`,
    explanation: (email) => `O registro foi feito nesta aba, antes de você entrar. A conta é ${email}.`,
    add: "Adicionar",
    notNow: "Agora não",
    moving: "Adicionando...",
    moved: (count, email) =>
      count === 1 ? `1 medição adicionada a ${email}` : `${count} medições adicionadas a ${email}`,
    notAllMoved: "Algumas medições não foram adicionadas",
    failed: (count) =>
      count === 1
        ? "Não foi possível adicionar 1 medição. Ela continua nesta aba."
        : `Não foi possível adicionar ${count} medições. Elas continuam nesta aba.`,
    inOtherAccount: (count) =>
      count === 1
        ? "1 medição já está em outra conta, por isso não foi adicionada aqui."
        : `${count} medições já estão em outra conta, por isso não foram adicionadas aqui.`,
    tryAgain: "Tentar novamente",
    close: "Fechar",
    reminder: (count) =>
      count === 1 ? "1 medição está só nesta aba." : `${count} medições estão só nesta aba.`,
    addToAccount: "Adicionar à conta",
  },
  weight: {
    historyTitle: "Histórico de peso",
    columns: {
      weight: "Peso",
    },
  },
  temperature: {
    historyTitle: "Histórico de temperatura",
    columns: {
      temperature: "Temperatura",
      category: "Categoria",
    },
    categories: {
      hypothermia: "Hipotermia",
      belowNormal: "Abaixo do normal",
      normal: "Normal",
      lowGradeFever: "Febre baixa",
      fever: "Febre",
      highFever: "Febre alta",
      hyperthermia: "Hipertermia",
    },
  },
  nav: {
    label: "Páginas",
    overview: "Visão geral",
    pressure: "Pressão",
    weight: "Peso",
    temperature: "Temp.",
    compare: "Comparar",
    settings: "Configurações",
    signOut: "Sair",
  },
  export: {
    button: "Exportar",
    csv: "Exportar como CSV",
    pdf: "Exportar como PDF",
    exporting: "Exportando...",
    csvError: "Falha ao exportar CSV",
    pdfError: "Falha ao exportar PDF",
    exportedOn: "Exportado em",
    dateFormat: "dd/MM/yyyy",
    dataTable: "Tabela de dados",
    time: "Hora",
    page: "Página",
    of: "de",
    notes: "Observações",
  },
};

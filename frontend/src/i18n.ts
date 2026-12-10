export type Language = 'en' | 'pt-BR'

const portuguese = {
  "API liveness": "Disponibilidade da API",
  "Application process": "Processo da aplicação",
  "Database readiness": "Disponibilidade do banco",
  "PostgreSQL connection": "Conexão com PostgreSQL",
  "Checking": "Verificando",
  "Healthy": "Operacional",
  "Unavailable": "Indisponível",
  "Interactive portfolio demo": "Demonstração interativa de portfólio",
  "All endpoints, health checks and measurements are simulated in your browser. No real network connections, database, or monitoring service.": "Todos os dispositivos, verificações e medições são simulados no seu navegador. Não há conexões de rede reais, banco de dados ou serviço de monitoramento.",
  "SIMULATED INSTANCE": "INSTÂNCIA SIMULADA",
  "LOCAL INSTANCE": "INSTÂNCIA LOCAL",
  "System health": "Saúde do sistema",
  "Check again": "Verificar novamente",
  "Inactive": "Inativo",
  "Pending": "Pendente",
  "Stale": "Desatualizado",
  "Up": "Online",
  "Down": "Offline",
  "Connection attempt time · oldest to newest · scale maximum": "Tempo de tentativa de conexão · do mais antigo ao mais recente · máximo da escala",
  "Connection attempt time chart. Full values are listed in the table below.": "Gráfico de tempo de conexão. Os valores completos estão na tabela abaixo.",
  "Green: successful connection. Red: failed connection. Failed attempts include timeout duration.": "Verde: conexão bem-sucedida. Vermelho: conexão com falha. As falhas incluem o tempo limite de espera.",
  "Could not load history. Use Check again to retry.": "Não foi possível carregar o histórico. Use Verificar novamente para tentar de novo.",
  "Loading history…": "Carregando histórico…",
  "Observation history": "Histórico de verificações",
  "% successful checks on this page": "% de verificações bem-sucedidas nesta página",
  "No observations on this page.": "Nenhuma verificação nesta página.",
  "Checked at": "Horário da verificação",
  "Result": "Resultado",
  "Attempt time": "Tempo de tentativa",
  "Success": "Sucesso",
  "Failed": "Falha",
  "History pages": "Páginas do histórico",
  "Previous history": "Histórico anterior",
  "Older history": "Histórico mais antigo",
  "Could not load targets. Use Check again to retry.": "Não foi possível carregar os dispositivos. Use Verificar novamente para tentar de novo.",
  "Loading targets…": "Carregando dispositivos…",
  "Last refreshed:": "Última atualização:",
  "Targets on this page": "Dispositivos nesta página",
  "Attention: a configured endpoint is down or has stale observations.": "Atenção: um dispositivo configurado está offline ou com dados desatualizados.",
  "No targets on this page. Configure authorized endpoints in the local environment file.": "Nenhum dispositivo nesta página. Configure os destinos autorizados no arquivo de ambiente local.",
  "Endpoint": "Dispositivo",
  "Status": "Status",
  "Last attempt": "Última tentativa",
  "Target pages": "Páginas de dispositivos",
  "Previous targets": "Dispositivos anteriores",
  "Next targets": "Próximos dispositivos",
  "History for ": "Histórico de ",
  "TCP monitoring": "Monitoramento TCP",
  "SIMULATED ENDPOINTS": "DISPOSITIVOS SIMULADOS",
  "AUTHORIZED ENDPOINTS": "DISPOSITIVOS AUTORIZADOS",
  "This page refreshes every 30 seconds. Select an endpoint to inspect its history.": "Esta página é atualizada a cada 30 segundos. Selecione um dispositivo para consultar seu histórico.",
  "Language": "Idioma"
} as const
type Message = keyof typeof portuguese

export function translator(language: Language) {
  return (message: Message): string => language === 'pt-BR' ? portuguese[message] : message
}

const storageKey = 'netwatch-language'

export function readLanguage(): Language {
  try {
    return localStorage.getItem(storageKey) === 'pt-BR' ? 'pt-BR' : 'en'
  } catch {
    return 'en'
  }
}

export function saveLanguage(language: Language) {
  try {
    localStorage.setItem(storageKey, language)
  } catch {
    // The selector remains usable when browser storage is disabled.
  }
}

export function formatLatency(value: number, language: Language) {
  return value.toLocaleString(language === 'en' ? 'en-US' : language, {
    minimumFractionDigits: 1, maximumFractionDigits: 1,
  })
}

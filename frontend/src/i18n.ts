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
  "Language": "Idioma",
  "Overview": "Visão geral",
  "Devices": "Dispositivos",
  "Monitoring history": "Histórico de monitoramento",
  "Settings": "Configurações",
  "Operations console": "Console de operações",
  "Workspace": "Área de trabalho",
  "Network status at a glance": "Estado da rede em um só lugar",
  "Registered targets": "Destinos cadastrados",
  "Needs attention": "Requer atenção",
  "Offline or stale": "Offline ou desatualizados",
  "Mean latency": "Latência média",
  "Successful latest checks": "Últimas verificações bem-sucedidas",
  "Monitored endpoints": "Dispositivos monitorados",
  "View devices": "Ver dispositivos",
  "Search endpoints": "Buscar dispositivos",
  "All statuses": "Todos os estados",
  "No matching endpoints.": "Nenhum dispositivo encontrado.",
  "Select an endpoint": "Selecione um dispositivo",
  "Protocol": "Protocolo",
  "Current snapshot": "Estado atual",
  "Demo environment": "Ambiente de demonstração",
  "Synthetic data only": "Somente dados fictícios",
  "Refresh data": "Atualizar dados",
  "No offline or stale endpoints on this page.": "Nenhum dispositivo offline ou desatualizado nesta página.",
  "Monitoring interval": "Intervalo de atualização",
  "30 seconds": "30 segundos",
  "Display preferences": "Preferências de exibição",
  "Data source": "Fonte de dados",
  "Browser simulation": "Simulação no navegador",
  "Local API": "API local",
  "Read-only": "Somente leitura",
  "Overview of the current page of endpoints.": "Visão geral da página atual de dispositivos.",
  "Current endpoint status and TCP attempt times.": "Status atual dos dispositivos e tempos de tentativa TCP.",
  "Inspect connection attempts for a selected endpoint.": "Consulte as tentativas de conexão de um dispositivo.",
  "Application and database health checks.": "Verificações de disponibilidade da aplicação e do banco.",
  "Language and instance information.": "Idioma e informações da instância.",
  "No endpoints to inspect.": "Nenhum dispositivo para consultar.",
  "Successful connections": "Conexões bem-sucedidas",
  "Infrastructure": "Infraestrutura",
  "Monitoring overview": "Visão geral do monitoramento",
  "Endpoint count": "Total de dispositivos",
  "Attention queue": "Fila de atenção",
  "Latest checks available": "Últimas verificações disponíveis",
  "Simulation · No real network connections": "Simulação · Sem conexões reais de rede",
  "Main navigation": "Navegação principal",
  "No real credentials or database are used.": "Nenhuma credencial ou banco de dados real é utilizado."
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

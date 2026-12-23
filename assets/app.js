// Captura erros que antes falhavam em silencio (tela "travada" sem nenhuma
// pista visivel, so descobrivel abrindo o console). Mostra um aviso com a
// mensagem do erro pra quem estiver usando o chat conseguir repassar o texto
// exato, em vez de so "travou". Throttle pra nao empilhar toasts se o mesmo
// erro repetir varias vezes seguidas.
let ultimoErroCapturadoEm = 0;
function avisarErroInesperado(origem, detalhe) {
  const agora = Date.now();
  console.error(`[erro-${origem}]`, detalhe);
  if (agora - ultimoErroCapturadoEm < 8000) return;
  ultimoErroCapturadoEm = agora;
  const mensagem = detalhe?.message || String(detalhe || 'erro desconhecido');
  try {
    mostrarNotificacao(`Erro inesperado (${origem}): ${mensagem}. Recarregue a pagina; se continuar, avise o suporte com essa mensagem.`, 'error');
  } catch (_e) {
    // mostrarNotificacao pode nao estar disponivel ainda no boot inicial.
  }
}
window.addEventListener('error', (event) => {
  avisarErroInesperado('script', event.error || event.message);
});
window.addEventListener('unhandledrejection', (event) => {
  avisarErroInesperado('promise', event.reason);
});

let socket = null;
let sessaoAtiva = false;
let usuarioAtual = null;
let templatesCache = [];
let templatesOwnerId = null;
let templatesLoadSequence = 0;
let templatesLoadController = null;
let templatesLoadState = 'idle';
let templateSelectedKey = null;
let templatePickerTrigger = null;
let tipoChat = null;
let chatIdAtual = null;
let nomeChatAtual = '';
let jaConectouSocket = false;
let lastLocalActivityAt = Date.now();
let lastActivitySignalAt = 0;
let activityHeartbeatInterval = null;
let presenceRefreshInterval = null;

let gruposCache = [];
let contatosCache = [];
let unreadState = {};
let lastPreviewState = {};
let lastTimeState = {};
let lastTimestampState = {};
let onlineState = new Set();
let userStatusState = {};
let lastSeenState = {};
let typingUsers = new Map();
let adminUsuariosCache = [];
let adminGruposCache = [];
let adminBackupsCache = [];
let adminBackupSelecionadoId = '';
let adminBackupAgendamento = null;
let currentMessagesCache = [];
let currentMessagesHasMore = false;
let currentMessagesNextBefore = null;
let currentMessagesLoadingOlder = false;
let currentChatLoadSeq = 0;
let initialScrollLockTimers = [];
let activeReplyMessageId = null;
let editingMessageId = null;
let currentMessageSearch = '';
let conversationSearchTerm = '';
let conversationSearchRemoteMatches = new Set();
let conversationSearchTimer = null;
let conversationRenderTimer = null;
let sidebarRenderFrame = null;
let pendingSidebarGroupsRender = false;
let pendingSidebarContactsRender = false;
let conversationFilter = 'todos';
let favoriteChats = new Set();
let priorityChats = new Set();
let mutedChats = new Set();
let notificationSoundEnabled = false;
let contextPanelMode = null;
let activeThreadRootId = null;
let contextPanelRequestSeq = 0;
let currentMessagesHasNewer = false;
let firstUnreadMessageId = null;
let priorityMessages = new Set();
let savedStickers = [];
let pinnedMessagesByConversation = {};
let attendanceStatusState = {};
let conversationTagsState = {};
let conversationNotesCountState = {};
let conversationNotesCache = {};
let conversationAssigneeState = {};
let workflowExpandedChats = new Set();
let mentionsInbox = [];
let mentionSuggestionsState = {
  active: false,
  query: '',
  start: -1,
  end: -1,
  selected: 0,
  items: []
};
let forwardMessageId = null;
let globalSearchTimer = null;
let globalSearchController = null;
let globalSearchSequence = 0;
let globalSearchConversation = null;
let globalSearchReturnFocus = null;
let globalSearchPage = 1;
let globalSearchTotalPages = 0;
let globalSearchOpeningResult = false;
let globalSearchOwnerId = null;
let globalSearchContext = false;
let titleBlinkInterval = null;
let titleBlinkVisible = false;
const secureAttachmentBlobUrls = new Map();
const secureAttachmentBlobCache = new Map();
const secureAttachmentPending = new Map();
let currentAttachmentViewerMessageId = null;
const SHARED_PASSWORD_PANEL_ENABLED = false;
let painelSenhaState = {
  senhaAtual: '',
  observacao: '',
  atualizadoPor: '',
  atualizadoEm: null
};
let plantaoState = {
  escreventes: [],
  ferias: [],
  escalas: []
};
let plantaoCollapsed = false;
let plantaoActiveTab = 'escala';
let plantaoEditingPeriodoKey = '';
const REACTION_OPTIONS = ['\u{1F44D}', '\u2764\uFE0F', '\u{1F602}', '\u{1F44F}', '\u{1F525}', '\u{1F440}'];
const STORAGE_KEY = 'chatinterno.session';
const THEME_KEY = 'chatinterno.theme';
const FAVORITES_KEY = 'chatinterno.favoriteChats';
const PRIORITY_KEY = 'chatinterno.priorityChats';
const MESSAGE_PRIORITY_KEY = 'chatinterno.priorityMessages';
const STICKERS_KEY = 'chatinterno.savedStickers';
const ATTENDANCE_STATUS_KEY = 'chatinterno.attendanceStatus';
// O armazenamento antigo não identifica o autor. Mantê-lo intocado evita
// atribuir ou exibir um rascunho de outra conta em um computador compartilhado.
const DRAFTS_KEY = 'chatinterno.messageDrafts.v2';
const draftVolatileValues = new Map();
const MENTIONS_KEY = 'chatinterno.mentionsInbox';
const SIDEBAR_KEY = 'chatinterno.sidebarCollapsed';
const DENSITY_KEY = 'chatinterno.messageDensity';
const MESSAGE_RENDER_LIMIT = 220;
const ATTACHMENT_PLACEHOLDER_SRC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==';
const NOTIFICATION_PROMPT_KEY = 'chatinterno.notificationPromptDismissed';
const ATTENDANCE_STATUS_LABELS = {
  pendente: 'Pendente',
  aguardando: 'Aguardando',
  resolvido: 'Resolvido',
  urgente: 'Urgente'
};
const SLA_ALERT_HOURS = 4;
const ONLINE_ACTIVITY_TIMEOUT_MS = 60 * 1000;
const ACTIVITY_SIGNAL_INTERVAL_MS = 15 * 1000;
const MESSAGE_PAGE_SIZE = 50;
const DAILY_MOTIVATION_MESSAGES = [
  'Cada ato que fazemos transforma vidas, vamos fazer sempre o nosso melhor.',
  'Cada atendimento carrega uma história; que hoje a nossa entrega seja cuidadosa e humana.',
  'Nos detalhes do nosso trabalho nascem segurança, confiança e tranquilidade para muitas pessoas.',
  'Que cada conversa de hoje seja conduzida com atenção, respeito e vontade de resolver.',
  'Fazer bem o simples também transforma vidas. Hoje é mais um dia para entregar o nosso melhor.',
  'Quando trabalhamos com cuidado, cada documento vira parte de uma conquista importante.',
  'Que o nosso atendimento seja claro, gentil e eficiente do primeiro contato ao último retorno.',
  'Cada pessoa atendida merece sentir que seu pedido foi tratado com seriedade e respeito.',
  'Nosso trabalho ganha valor quando unimos agilidade, precisão e empatia.',
  'Hoje é um bom dia para transformar responsabilidade em confiança.',
  'Pequenas atitudes de cuidado deixam grandes marcas no atendimento.',
  'Que cada resposta enviada hoje aproxime alguém da solução que precisa.',
  'Excelência também está na forma como acolhemos, orientamos e finalizamos cada demanda.',
  'Cada ato feito com atenção reforça a confiança que as pessoas depositam em nosso trabalho.',
  'Vamos cuidar de cada detalhe, porque por trás de cada pedido existe uma vida em movimento.',
  'Que hoje a equipe trabalhe com foco, leveza e orgulho pelo que entrega.',
  'Ser melhor a cada dia também é ouvir com calma, responder com clareza e agir com compromisso.',
  'Cada atendimento bem conduzido mostra que qualidade e cuidado caminham juntos.',
  'Que a nossa rotina seja feita de colaboração, respeito e vontade de fazer bem feito.',
  'O melhor resultado nasce quando cada um faz sua parte com atenção e responsabilidade.',
  'Hoje, mais uma vez, temos a chance de facilitar caminhos e entregar segurança.',
  'Que cada mensagem respondida leve clareza, tranquilidade e confiança.',
  'Transformar vidas também está em cumprir cada etapa com carinho, critério e dedicação.',
  'Vamos fazer do atendimento de hoje uma experiência mais simples, humana e eficiente.',
  'Cada detalhe importa quando o objetivo é servir bem.',
  'Nossa melhor entrega é aquela que une precisão técnica e cuidado com as pessoas.',
  'Que a dedicação de hoje vire tranquilidade para quem espera uma resposta.',
  'Atender bem é transformar uma necessidade em confiança.',
  'Que cada ato de hoje tenha a marca do nosso compromisso com o melhor.',
  'Trabalhar com excelência é lembrar que cada processo tem alguém contando conosco.'
];
const EMOJI_OPTIONS = [
  '😀','😃','😄','😁','😆','😅','😂','🤣','🙂',
  '🙃','😉','😊','😇','🥰','😍','🤩','😘','😗',
  '😚','😋','😛','😜','🤪','😝','🤑','🤗','🤭',
  '🤫','🤔','🫡','🤐','🤨','😐','😑','😶','😏',
  '😒','🙄','😬','😮‍💨','🤥','😌','😔','😪','🤤',
  '😴','😷','🤒','🤕','🤧','🥵','🥶','🥴','😵',
  '😎','🤓','🧐','😕','🫤','😟','🙁','☹️','😮',
  '😯','😲','😳','🥺','😭','😤','😡','🤯','😱',
  '👍','👎','👌','🤌','🤏','✌️','🤞','🫰','🤟',
  '🤘','🤙','👈','👉','👆','👇','☝️','✋','🤚',
  '🖐️','🖖','👋','🤝','🙏','👏','🙌','🫶','💪',
  '❤️','🧡','💛','💚','💙','💜','🖤','🤍','🤎',
  '💔','❣️','💕','💞','💓','💗','💖','💘','💝',
  '✅','☑️','✔️','❌','❗','❓','⚠️','🚨','📌',
  '📎','📄','📑','🗂️','📅','⏰','📢','🔔','🔍',
  '💬','👀','💡','🔥','✨','⭐','🎉','🎊','🏆',
  '☕','🍕','🍰','🚗','🏠','🏢','💻','📱','🔒'
];
const DEFAULT_TITLE = 'Chat Interno - Equipe';
const DEFAULT_FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%232563eb'/%3E%3Cpath d='M18 22c0-4.4 3.6-8 8-8h12c4.4 0 8 3.6 8 8v9c0 4.4-3.6 8-8 8H31l-8 7v-7h-1c-4.4 0-8-3.6-8-8V22Z' fill='white'/%3E%3Ccircle cx='27' cy='27' r='3' fill='%232563eb'/%3E%3Ccircle cx='33' cy='27' r='3' fill='%232563eb'/%3E%3Ccircle cx='39' cy='27' r='3' fill='%232563eb'/%3E%3C/svg%3E";
const ALERT_FAVICON_A = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23ef4444'/%3E%3Ccircle cx='32' cy='32' r='23' fill='%23fef2f2'/%3E%3Cpath d='M32 18 18 44h28L32 18Z' fill='%23ef4444'/%3E%3Crect x='30' y='26' width='4' height='10' rx='2' fill='white'/%3E%3Ccircle cx='32' cy='40' r='2.2' fill='white'/%3E%3C/svg%3E";
const ALERT_FAVICON_B = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' rx='16' fill='%23f59e0b'/%3E%3Ccircle cx='32' cy='32' r='23' fill='%23fffbeb'/%3E%3Cpath d='M32 18 18 44h28L32 18Z' fill='%23f59e0b'/%3E%3Crect x='30' y='26' width='4' height='10' rx='2' fill='%2378360f'/%3E%3Ccircle cx='32' cy='40' r='2.2' fill='%2378360f'/%3E%3C/svg%3E";
const DEFAULT_STICKERS = [
  ['1F600', 'sorriso'],
  ['1F602', 'risada'],
  ['1F60D', 'apaixonado'],
  ['1F914', 'pensando'],
  ['1F642', 'simpatia'],
  ['1F44D', 'positivo'],
  ['1F44F', 'aplausos'],
  ['1F64F', 'agradecimento'],
  ['1F91D', 'combinado'],
  ['1F525', 'urgente'],
  ['1F440', 'olhando'],
  ['2728', 'brilho'],
  ['1F389', 'comemoracao'],
  ['1F3C6', 'trofeu'],
  ['2615', 'cafe'],
  ['1F355', 'pizza'],
  ['1F382', 'aniversario'],
  ['1F680', 'foguete'],
  ['1F4A1', 'ideia'],
  ['1F4CC', 'fixado'],
  ['2705', 'concluido'],
  ['26A0', 'atencao'],
  ['1F4AC', 'mensagem'],
  ['1F4C4', 'documento'],
  ['1F4DE', 'telefone']
].map(([code, label]) => ({
  url: `/assets/stickers/openmoji/${code}.png`,
  name: `openmoji-${label}.png`,
  mimetype: 'image/png',
  size: 0,
  bundled: true,
  savedAt: 'bundled'
}));

function getDailyMotivationMessage(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date - start) / 86400000);
  return DAILY_MOTIVATION_MESSAGES[dayOfYear % DAILY_MOTIVATION_MESSAGES.length];
}

function updateDailyMotivation() {
  const motivation = document.getElementById('headerMotivation');
  if (motivation) motivation.textContent = getDailyMotivationMessage();
}

function getChatKey(tipo, id) {
  return `${tipo}-${id}`;
}

async function carregarConversasSilenciadas() {
  try {
    const response = await fetch('/api/conversas/silenciadas', { headers: authHeaders() });
    if (!response.ok) return;
    const data = await response.json();
    mutedChats = new Set(Array.isArray(data.conversas) ? data.conversas : []);
    atualizarBotaoFavorito();
    renderGrupos();
    renderContatos();
  } catch (err) {
    console.error('Falha ao carregar conversas silenciadas:', err);
  }
}

async function alternarSilencioAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const key = getChatKey(tipoChat, chatIdAtual);
  const silenciado = !mutedChats.has(key);
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/silenciar`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ silenciado })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao alterar notificações');
    if (data.silenciado) mutedChats.add(key);
    else mutedChats.delete(key);
    atualizarBotaoFavorito();
    renderGrupos();
    renderContatos();
    if (contextPanelMode === 'info') renderPainelConversa();
    mostrarNotificacao(data.silenciado ? 'Conversa silenciada' : 'Notificações da conversa ativadas', 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

function alternarSomNotificacoes() {
  notificationSoundEnabled = !notificationSoundEnabled;
  localStorage.setItem('chatinterno.notificationSound', notificationSoundEnabled ? '1' : '0');
  if (contextPanelMode === 'info') renderPainelConversa();
}

function tocarSomNotificacao() {
  if (!notificationSoundEnabled) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const context = new AudioContext();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 660;
    gain.gain.setValueAtTime(0.025, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.12);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + 0.12);
    oscillator.onended = () => context.close();
  } catch (_err) { /* o navegador pode bloquear áudio em segundo plano */ }
}

function carregarFavoritos() {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVORITES_KEY) || '[]');
    favoriteChats = new Set(Array.isArray(stored) ? stored : []);
  } catch (_err) {
    favoriteChats = new Set();
  }
}

function salvarFavoritos() {
  localStorage.setItem(FAVORITES_KEY, JSON.stringify(Array.from(favoriteChats)));
}

function carregarPrioridades() {
  try {
    const stored = JSON.parse(localStorage.getItem(PRIORITY_KEY) || '[]');
    priorityChats = new Set(Array.isArray(stored) ? stored : []);
  } catch (_err) {
    priorityChats = new Set();
  }
}

function salvarPrioridades() {
  localStorage.setItem(PRIORITY_KEY, JSON.stringify(Array.from(priorityChats)));
}

function getMessagePriorityKey(messageId) {
  if (!messageId) return '';
  return String(Number(messageId));
}

function carregarMensagensPrioritarias() {
  try {
    const stored = JSON.parse(localStorage.getItem(MESSAGE_PRIORITY_KEY) || '[]');
    priorityMessages = new Set(Array.isArray(stored) ? stored : []);
  } catch (_err) {
    priorityMessages = new Set();
  }
}

function salvarMensagensPrioritarias() {
  localStorage.setItem(MESSAGE_PRIORITY_KEY, JSON.stringify(Array.from(priorityMessages)));
}

function isMensagemPrioritaria(messageId) {
  const key = getMessagePriorityKey(messageId);
  return Boolean(key && priorityMessages.has(key));
}

function getCurrentConversationKey() {
  return tipoChat && chatIdAtual ? getChatKey(tipoChat, chatIdAtual) : '';
}

function atualizarModoTelaInicial() {
  const main = document.querySelector('.main-content');
  if (!main) return;
  main.classList.toggle('home-mode', !(tipoChat && chatIdAtual));
}

function getPinnedMessagesForCurrentChat() {
  const key = getCurrentConversationKey();
  return key ? (pinnedMessagesByConversation[key] || []) : [];
}

function isMensagemFixada(messageId) {
  return getPinnedMessagesForCurrentChat().some((item) => Number(item.messageId) === Number(messageId));
}

function setPinnedMessageLocal(key, item, pinned) {
  if (!key || !item?.messageId) return;
  const current = Array.isArray(pinnedMessagesByConversation[key]) ? pinnedMessagesByConversation[key] : [];
  pinnedMessagesByConversation[key] = pinned
    ? [item, ...current.filter((entry) => Number(entry.messageId) !== Number(item.messageId))].slice(0, 5)
    : current.filter((entry) => Number(entry.messageId) !== Number(item.messageId));
}

async function alternarFixarMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  const key = getCurrentConversationKey();
  if (!message || !key) return;
  const pinned = !isMensagemFixada(messageId);
  const item = {
    messageId: Number(messageId),
    usuarioNome: message.usuarioNome || message.usuario_nome || 'Usuario',
    texto: getMessageSnippet(message),
    tipo: message.tipo || 'texto',
    fixadoEm: new Date().toISOString()
  };

  setPinnedMessageLocal(key, item, pinned);
  renderPinnedMessageBar();
  renderMessages();

  try {
    const response = await fetch(`/api/mensagens/${Number(messageId)}/fixar`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ pinned })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao fixar mensagem');
  } catch (err) {
    setPinnedMessageLocal(key, item, !pinned);
    renderPinnedMessageBar();
    renderMessages();
    mostrarNotificacao(err.message, 'error');
  }
}

async function alternarPrioridadeMensagem(messageId) {
  const key = getMessagePriorityKey(messageId);
  if (!key) return;
  const highlighted = !priorityMessages.has(key);
  if (highlighted) priorityMessages.add(key);
  else priorityMessages.delete(key);
  salvarMensagensPrioritarias();
  renderMessages();

  try {
    const response = await fetch(`/api/mensagens/${Number(messageId)}/prioridade`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ highlighted })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao destacar mensagem');
  } catch (err) {
    if (highlighted) priorityMessages.delete(key);
    else priorityMessages.add(key);
    salvarMensagensPrioritarias();
    renderMessages();
    mostrarNotificacao(err.message, 'error');
  }
}

function carregarStatusAtendimento() {
  try {
    const stored = JSON.parse(localStorage.getItem(ATTENDANCE_STATUS_KEY) || '{}');
    attendanceStatusState = stored && typeof stored === 'object' && !Array.isArray(stored) ? stored : {};
  } catch (_err) {
    attendanceStatusState = {};
  }
}

function salvarStatusAtendimento() {
  localStorage.setItem(ATTENDANCE_STATUS_KEY, JSON.stringify(attendanceStatusState));
}

function getAttendanceStatus(key) {
  const status = attendanceStatusState[key];
  return ATTENDANCE_STATUS_LABELS[status] ? status : '';
}

function getAttendanceLabel(status) {
  return ATTENDANCE_STATUS_LABELS[status] || '';
}

function getAttendanceChipHtml(key) {
  const status = getAttendanceStatus(key);
  if (!status) return '';
  return `<div class="attendance-chip ${escapeHtml(status)}">${escapeHtml(getAttendanceLabel(status))}</div>`;
}

function getCurrentChatKey() {
  return tipoChat && chatIdAtual ? getChatKey(tipoChat, chatIdAtual) : '';
}

function getConversationTags(key = getCurrentChatKey()) {
  return Array.isArray(conversationTagsState[key]) ? conversationTagsState[key] : [];
}

function getConversationAssignee(key = getCurrentChatKey()) {
  const value = conversationAssigneeState[key];
  return value && Number(value.usuario_id) ? value : null;
}

function getAssignableUsersForCurrentChat() {
  if (!tipoChat || !chatIdAtual) return [];
  if (tipoChat === 'privado') {
    const ids = [usuarioAtual, contatosCache.find((u) => Number(u.id) === Number(chatIdAtual))]
      .filter(Boolean)
      .map((u) => ({ id: Number(u.id), nome: u.nome || u.email || `#${u.id}` }));
    return ids.filter((u, index, arr) => arr.findIndex((item) => item.id === u.id) === index);
  }
  const grupo = gruposCache.find((item) => Number(item.id) === Number(chatIdAtual));
  const membros = Array.isArray(grupo?.membros) ? grupo.membros.map(Number) : [];
  return contatosCache
    .filter((u) => !membros.length || membros.includes(Number(u.id)) || Number(u.id) === Number(usuarioAtual?.id))
    .concat(usuarioAtual ? [{ id: Number(usuarioAtual.id), nome: usuarioAtual.nome || usuarioAtual.email }] : [])
    .filter((u, index, arr) => arr.findIndex((item) => Number(item.id) === Number(u.id)) === index)
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
}

function formatDurationFromNow(iso) {
  const ts = toTimestamp(iso);
  if (!ts) return '';
  const minutes = Math.max(0, Math.floor((Date.now() - ts) / 60000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

function getCurrentSlaInfo(key = getCurrentChatKey()) {
  const status = getAttendanceStatus(key);
  if (!['pendente', 'aguardando', 'urgente'].includes(status)) return null;
  const lastTs = Number(lastTimestampState[key] || 0);
  if (!lastTs) return null;
  const ageHours = (Date.now() - lastTs) / 36e5;
  if (ageHours < SLA_ALERT_HOURS && status !== 'urgente') return null;
  return {
    status,
    overdue: ageHours >= SLA_ALERT_HOURS,
    label: ageHours >= SLA_ALERT_HOURS
      ? `Sem resposta ha ${formatDurationFromNow(new Date(lastTs).toISOString())}`
      : 'Acompanhar'
  };
}

function carregarMencoesInbox() {
  try {
    const stored = JSON.parse(localStorage.getItem(MENTIONS_KEY) || '[]');
    mentionsInbox = Array.isArray(stored) ? stored.slice(0, 40) : [];
  } catch (_err) {
    mentionsInbox = [];
  }
}

function salvarMencoesInbox() {
  localStorage.setItem(MENTIONS_KEY, JSON.stringify(mentionsInbox.slice(0, 40)));
}

function registrarMencaoInbox(data = {}) {
  if (!data?.tipoChat || !data?.chatId) return;
  const id = `${data.tipoChat}-${data.chatId}-${data.messageId || Date.now()}`;
  mentionsInbox = [
    {
      id,
      tipoChat: data.tipoChat,
      chatId: Number(data.chatId),
      messageId: Number(data.messageId || 0),
      title: data.title || 'Voce foi mencionado',
      body: data.body || '',
      usuarioNome: data.usuarioNome || '',
      criadoEm: new Date().toISOString(),
      visto: false
    },
    ...mentionsInbox.filter((item) => item.id !== id)
  ].slice(0, 40);
  salvarMencoesInbox();
  atualizarBadgeOperacional();
}

function getChatNameByKey(key) {
  const [tipo, id] = String(key || '').split('-');
  if (tipo === 'grupo') return gruposCache.find((grupo) => Number(grupo.id) === Number(id))?.nome || 'Grupo';
  if (tipo === 'privado') return contatosCache.find((contato) => Number(contato.id) === Number(id))?.nome || 'Contato';
  return 'Conversa';
}

function getOperationalChatItems() {
  const items = [
    ...gruposCache.map((grupo) => ({ tipo: 'grupo', id: Number(grupo.id), key: getChatKey('grupo', grupo.id), nome: grupo.nome })),
    ...contatosCache.map((contato) => ({ tipo: 'privado', id: Number(contato.id), key: getChatKey('privado', contato.id), nome: contato.nome }))
  ];
  return items.map((item) => {
    const status = getAttendanceStatus(item.key);
    const assignee = getConversationAssignee(item.key);
    const sla = getCurrentSlaInfo(item.key);
    return {
      ...item,
      status,
      assignee,
      sla,
      unread: Number(unreadState[item.key] || 0),
      preview: lastPreviewState[item.key] || '',
      time: lastTimeState[item.key] || ''
    };
  });
}

function getOperationsCount() {
  const items = getOperationalChatItems();
  const mentions = mentionsInbox.filter((item) => !item.visto).length;
  const unread = items.reduce((sum, item) => sum + (Number(item.unread) || 0), 0);
  return mentions + unread;
}

function atualizarBadgeOperacional() {
  const badge = document.getElementById('operationsBadge');
  if (!badge) return;
  const total = getOperationsCount();
  badge.textContent = total > 99 ? '99+' : String(total);
  badge.classList.toggle('hidden', total <= 0);
}

function getOperationItemHtml(item, label, tone = '') {
  return `
    <button class="operation-item ${tone}" type="button" onclick="abrirItemOperacional('${escapeHtml(item.tipo)}', ${Number(item.id)})">
      <span class="operation-dot"></span>
      <span class="operation-main">
        <strong>${escapeHtml(item.nome)}</strong>
        <small>${escapeHtml(label)}</small>
      </span>
      <span class="operation-meta">${escapeHtml(item.time || 'abrir')}</span>
    </button>
  `;
}

function renderCentralOperacional() {
  const body = document.getElementById('operationsPanelBody');
  if (!body) return;
  const items = getOperationalChatItems();
  const naoLidas = items.filter((item) => item.unread > 0).slice(0, 8);
  const mencoes = mentionsInbox.slice(0, 8);

  const mentionsHtml = mencoes.length
    ? mencoes.map((item) => `
      <button class="operation-item mention ${item.visto ? 'seen' : ''}" type="button" onclick="abrirMencaoOperacional('${escapeHtml(item.id)}')">
        <span class="operation-dot"></span>
        <span class="operation-main">
          <strong>${escapeHtml(getChatNameByKey(getChatKey(item.tipoChat, item.chatId)))}</strong>
          <small>${escapeHtml(item.body || item.title || 'Mencao recebida')}</small>
        </span>
        <span class="operation-meta">${escapeHtml(formatMessageTimestamp(item.criadoEm))}</span>
      </button>
    `).join('')
    : '<div class="operation-empty">Nenhuma mencao recente.</div>';

  body.innerHTML = `
    <section class="operation-section">
      <div class="operation-section-title">Menções</div>
      ${mentionsHtml}
    </section>
    <section class="operation-section">
      <div class="operation-section-title">Não lidas</div>
      ${naoLidas.length ? naoLidas.map((item) => getOperationItemHtml(item, `${item.unread} nao lida(s) - ${item.preview}`, 'unread')).join('') : '<div class="operation-empty">Sem mensagens nao lidas.</div>'}
    </section>
  `;
  atualizarBadgeOperacional();
}

function abrirCentralOperacional() {
  renderCentralOperacional();
  document.getElementById('operationsPanel')?.classList.remove('hidden');
}

function fecharCentralOperacional() {
  document.getElementById('operationsPanel')?.classList.add('hidden');
}

function abrirItemOperacional(tipo, id) {
  const nome = getChatNameByKey(getChatKey(tipo, id));
  fecharCentralOperacional();
  carregarChat(tipo, id, nome);
}

function abrirMencaoOperacional(id) {
  const mention = mentionsInbox.find((item) => item.id === id);
  if (!mention) return;
  mention.visto = true;
  salvarMencoesInbox();
  abrirItemOperacional(mention.tipoChat, mention.chatId);
}

function parseTagsInput(value) {
  return [...new Set(String(value || '')
    .split(',')
    .map((item) => item.trim().slice(0, 40))
    .filter(Boolean))]
    .slice(0, 8);
}

function renderWorkflowPanel() {
  const panel = document.getElementById('conversationWorkflowPanel');
  if (!panel) return;
  const hasChat = Boolean(tipoChat && chatIdAtual);
  panel.classList.toggle('hidden', !hasChat);
  if (!hasChat) {
    document.getElementById('conversationNotesPanel')?.classList.add('hidden');
    return;
  }

  const key = getCurrentChatKey();
  const tags = getConversationTags(key);
  const tagsList = document.getElementById('conversationTagsList');
  const tagsInput = document.getElementById('conversationTagsInput');
  const notesCount = document.getElementById('conversationNotesCount');
  const responsibleSelect = document.getElementById('conversationResponsibleSelect');
  const slaRow = document.getElementById('conversationSlaRow');
  const status = document.getElementById('conversationWorkflowStatus');
  const toggle = document.getElementById('conversationWorkflowToggle');
  const details = document.getElementById('conversationWorkflowDetails');
  const assignee = getConversationAssignee(key);
  const sla = getCurrentSlaInfo(key);
  const noteCount = Number(conversationNotesCountState[key] || 0);
  const summaryParts = [];

  if (assignee) summaryParts.push(`Responsável: ${assignee.usuario_nome || 'Equipe'}`);
  if (tags.length) summaryParts.push(`${tags.length} etiqueta${tags.length === 1 ? '' : 's'}`);
  if (noteCount) summaryParts.push(`${noteCount} nota${noteCount === 1 ? '' : 's'}`);
  if (sla) summaryParts.push(sla.label);
  const hasRelevantInfo = summaryParts.length > 0;
  const expanded = workflowExpandedChats.has(key);

  if (status) status.textContent = hasRelevantInfo ? summaryParts.join(' · ') : 'Sem informações de atendimento';
  if (details) details.classList.toggle('hidden', !expanded);
  panel.classList.toggle('is-compact', !expanded);
  panel.classList.toggle('has-workflow-info', hasRelevantInfo);
  if (toggle) {
    toggle.textContent = expanded ? 'Recolher' : (hasRelevantInfo ? 'Ver atendimento' : 'Adicionar atendimento');
    toggle.setAttribute('aria-expanded', String(expanded));
  }

  if (tagsList) {
    tagsList.innerHTML = tags.length
      ? tags.map((tag) => `<span class="workflow-tag">${escapeHtml(tag)}</span>`).join('')
      : '<span class="workflow-empty">Sem etiquetas</span>';
  }
  if (tagsInput && document.activeElement !== tagsInput) tagsInput.value = tags.join(', ');
  if (notesCount) {
    const count = Number(conversationNotesCountState[key] || 0);
    notesCount.textContent = count ? `(${count})` : '';
  }
  if (responsibleSelect) {
    const users = getAssignableUsersForCurrentChat();
    if (assignee && !users.some((user) => Number(user.id) === Number(assignee.usuario_id))) {
      users.push({ id: Number(assignee.usuario_id), nome: assignee.usuario_nome || `#${assignee.usuario_id}` });
    }
    const currentValue = assignee ? String(assignee.usuario_id) : '';
    responsibleSelect.innerHTML = '<option value="">Sem responsável</option>' + users
      .map((user) => `<option value="${Number(user.id)}">${escapeHtml(user.nome)}</option>`)
      .join('');
    responsibleSelect.value = currentValue;
  }
  if (slaRow) {
    const parts = [];
    if (assignee) parts.push(`Responsável: ${escapeHtml(assignee.usuario_nome || 'Equipe')}`);
    if (sla) parts.push(`<span class="${sla.overdue ? 'sla-overdue' : 'sla-watch'}">${escapeHtml(sla.label)}</span>`);
    slaRow.innerHTML = parts.length ? parts.join(' · ') : '';
    slaRow.classList.toggle('hidden', !parts.length);
  }
}

function alternarWorkflowAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const key = getCurrentChatKey();
  if (workflowExpandedChats.has(key)) workflowExpandedChats.delete(key);
  else workflowExpandedChats.add(key);
  renderWorkflowPanel();
}

async function salvarEtiquetasAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const input = document.getElementById('conversationTagsInput');
  const key = getCurrentChatKey();
  const previous = getConversationTags(key);
  const etiquetas = parseTagsInput(input?.value || '');
  conversationTagsState[key] = etiquetas;
  renderWorkflowPanel();
  scheduleSidebarRender({ groups: true, contacts: true });

  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/etiquetas`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ etiquetas })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao salvar etiquetas');
    mostrarNotificacao('Etiquetas salvas', 'success');
  } catch (err) {
    conversationTagsState[key] = previous;
    renderWorkflowPanel();
    mostrarNotificacao(err.message, 'error');
  }
}

async function salvarResponsavelAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const select = document.getElementById('conversationResponsibleSelect');
  const key = getCurrentChatKey();
  const previous = getConversationAssignee(key);
  const usuarioId = Number(select?.value || 0);
  if (usuarioId) {
    const user = getAssignableUsersForCurrentChat().find((item) => Number(item.id) === usuarioId);
    conversationAssigneeState[key] = {
      usuario_id: usuarioId,
      usuario_nome: user?.nome || `#${usuarioId}`,
      atribuido_em: new Date().toISOString()
    };
  } else {
    delete conversationAssigneeState[key];
  }
  renderWorkflowPanel();
  scheduleSidebarRender({ groups: true, contacts: true });

  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/responsavel`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ usuarioId })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao salvar responsável');
    if (data.responsavel) conversationAssigneeState[key] = data.responsavel;
    else delete conversationAssigneeState[key];
    renderWorkflowPanel();
    mostrarNotificacao(usuarioId ? 'Responsável atribuído' : 'Responsável removido', 'success');
  } catch (err) {
    if (previous) conversationAssigneeState[key] = previous;
    else delete conversationAssigneeState[key];
    renderWorkflowPanel();
    mostrarNotificacao(err.message, 'error');
  }
}

function renderNotasConversa(notas = null) {
  const key = getCurrentChatKey();
  const list = document.getElementById('conversationNotesList');
  if (!list) return;
  const items = Array.isArray(notas) ? notas : (conversationNotesCache[key] || []);
  conversationNotesCache[key] = items;
  conversationNotesCountState[key] = items.length;

  if (!items.length) {
    list.innerHTML = '<div class="workflow-empty note-empty">Nenhuma nota interna.</div>';
    renderWorkflowPanel();
    return;
  }

  list.innerHTML = items
    .slice()
    .reverse()
    .map((nota) => {
      const canDelete = Number(nota.autor_id) === Number(usuarioAtual?.id) || Boolean(usuarioAtual?.admin);
      return `
        <div class="note-item">
          <div class="note-meta">
            <strong>${escapeHtml(nota.autor_nome || 'Equipe')}</strong>
            <span>${escapeHtml(formatMessageTimestamp(nota.criado_em))}</span>
          </div>
          <div class="note-text">${escapeHtml(nota.texto || '')}</div>
          ${canDelete ? `<button class="note-delete" type="button" onclick="excluirNotaAtual(${Number(nota.id)})">Remover</button>` : ''}
        </div>
      `;
    })
    .join('');
  renderWorkflowPanel();
}

async function carregarNotasAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const key = getCurrentChatKey();
  const list = document.getElementById('conversationNotesList');
  if (list) list.innerHTML = '<div class="workflow-empty note-empty">Carregando notas...</div>';
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/notas`, { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao carregar notas');
    conversationNotesCache[key] = Array.isArray(data.notas) ? data.notas : [];
    renderNotasConversa(conversationNotesCache[key]);
  } catch (err) {
    if (list) list.innerHTML = `<div class="workflow-empty note-empty">${escapeHtml(err.message)}</div>`;
  }
}

async function alternarNotasConversa() {
  if (!tipoChat || !chatIdAtual) return;
  const panel = document.getElementById('conversationNotesPanel');
  if (!panel) return;
  const willOpen = panel.classList.contains('hidden');
  panel.classList.toggle('hidden', !willOpen);
  if (willOpen) await carregarNotasAtual();
}

async function adicionarNotaAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const input = document.getElementById('conversationNoteInput');
  const texto = String(input?.value || '').trim();
  if (!texto) {
    mostrarNotificacao('Escreva a nota antes de adicionar', 'error');
    return;
  }
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/notas`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ texto })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao salvar nota');
    const key = getCurrentChatKey();
    conversationNotesCache[key] = [...(conversationNotesCache[key] || []), data.nota].slice(-200);
    if (input) input.value = '';
    renderNotasConversa(conversationNotesCache[key]);
    mostrarNotificacao('Nota interna adicionada', 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

async function excluirNotaAtual(notaId) {
  if (!tipoChat || !chatIdAtual || !notaId) return;
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/notas/${Number(notaId)}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao remover nota');
    const key = getCurrentChatKey();
    conversationNotesCache[key] = (conversationNotesCache[key] || []).filter((nota) => Number(nota.id) !== Number(notaId));
    renderNotasConversa(conversationNotesCache[key]);
    mostrarNotificacao('Nota removida', 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

async function alterarStatusAtendimentoAtual(status) {
  if (!tipoChat || !chatIdAtual) return;
  const normalized = ATTENDANCE_STATUS_LABELS[status] ? status : '';
  const key = getChatKey(tipoChat, chatIdAtual);
  const previous = attendanceStatusState[key] || '';
  if (normalized) attendanceStatusState[key] = normalized;
  else delete attendanceStatusState[key];
  salvarStatusAtendimento();
  atualizarBotaoFavorito();
  updateHeaderStatus();
  renderGrupos();
  renderContatos();
  atualizarPainelInicialSeAberto();

  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/status-atendimento`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status: normalized })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao alterar status');
  } catch (err) {
    if (previous) attendanceStatusState[key] = previous;
    else delete attendanceStatusState[key];
    salvarStatusAtendimento();
    atualizarBotaoFavorito();
    updateHeaderStatus();
    renderGrupos();
    renderContatos();
    atualizarPainelInicialSeAberto();
    mostrarNotificacao(err.message, 'error');
  }
}

function uiIcon(name) {
  const icons = {
    menu: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    panel: '<svg viewBox="0 0 24 24"><path d="M4 5h7v14H4z"/><path d="M15 5h5v14h-5z"/></svg>',
    moon: '<svg viewBox="0 0 24 24"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
    star: '<svg viewBox="0 0 24 24"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"/></svg>'
  };
  return icons[name] || '';
}

function atualizarBotaoFavorito() {
  const btn = document.getElementById('favoriteChatBtn');
  const muteBtn = document.getElementById('muteChatBtn');
  const detailsBtn = document.getElementById('chatDetailsBtn');
  const priorityBtn = document.getElementById('priorityChatBtn');
  const exportBtn = document.getElementById('exportChatBtn');
  const homeBtn = document.getElementById('homeChatBtn');
  const attendanceSelect = document.getElementById('attendanceStatusSelect');
  if (!btn || !priorityBtn || !exportBtn || !homeBtn || !attendanceSelect) return;
  const hasChat = Boolean(tipoChat && chatIdAtual);
  const galleryBtn = document.getElementById('galleryChatBtn');
  const exportPdfBtn = document.getElementById('exportPdfBtn');
  if (galleryBtn) galleryBtn.classList.toggle('hidden', !hasChat);
  if (exportPdfBtn) exportPdfBtn.classList.toggle('hidden', !hasChat);
  homeBtn.classList.toggle('hidden', !hasChat);
  muteBtn?.classList.toggle('hidden', !hasChat);
  detailsBtn?.classList.toggle('hidden', !hasChat);
  btn.classList.toggle('hidden', !hasChat);
  priorityBtn.classList.toggle('hidden', !hasChat);
  exportBtn.classList.toggle('hidden', !hasChat);
  attendanceSelect.classList.toggle('hidden', !hasChat);
  if (!hasChat) {
    attendanceSelect.value = '';
    return;
  }
  const key = getChatKey(tipoChat, chatIdAtual);
  const isFavorite = favoriteChats.has(key);
  const isPriority = priorityChats.has(key);
  const isMuted = mutedChats.has(key);
  if (muteBtn) {
    muteBtn.setAttribute('aria-pressed', String(isMuted));
    muteBtn.setAttribute('aria-label', isMuted ? 'Ativar notificações da conversa' : 'Silenciar conversa');
    muteBtn.title = isMuted ? 'Ativar notificações' : 'Silenciar conversa';
    muteBtn.querySelector('.action-text').textContent = isMuted ? 'Ativar alertas' : 'Silenciar';
  }
  attendanceSelect.value = getAttendanceStatus(key);
  const favoriteIcon = btn.querySelector('.action-icon');
  const favoriteText = btn.querySelector('.action-text');
  if (favoriteIcon) favoriteIcon.innerHTML = uiIcon('star');
  if (favoriteText) favoriteText.textContent = isFavorite ? 'Fixado' : 'Fixar';
  btn.classList.toggle('is-active', isFavorite);
  btn.setAttribute('aria-pressed', String(isFavorite));
  btn.setAttribute('aria-label', isFavorite ? 'Remover conversa dos favoritos' : 'Fixar conversa no topo');
  btn.title = isFavorite ? 'Remover dos favoritos' : 'Fixar conversa no topo';
  const priorityText = priorityBtn.querySelector('.action-text');
  if (priorityText) priorityText.textContent = isPriority ? 'Prioridade ativa' : 'Prioridade';
  priorityBtn.classList.toggle('is-active', isPriority);
  priorityBtn.classList.toggle('priority-active', isPriority);
  priorityBtn.setAttribute('aria-pressed', String(isPriority));
  priorityBtn.setAttribute('aria-label', isPriority ? 'Remover prioridade da conversa' : 'Marcar conversa como prioridade');
  priorityBtn.title = isPriority ? 'Remover prioridade' : 'Marcar como prioridade';
  atualizarPainelInicialSeAberto();
}

function alternarFavoritoAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const key = getChatKey(tipoChat, chatIdAtual);
  if (favoriteChats.has(key)) favoriteChats.delete(key);
  else favoriteChats.add(key);
  salvarFavoritos();
  atualizarBotaoFavorito();
  renderGrupos();
  renderContatos();
}

function alternarPrioridadeAtual() {
  if (!tipoChat || !chatIdAtual) return;
  const key = getChatKey(tipoChat, chatIdAtual);
  if (priorityChats.has(key)) priorityChats.delete(key);
  else priorityChats.add(key);
  salvarPrioridades();
  atualizarBotaoFavorito();
  renderGrupos();
  renderContatos();
  atualizarPainelInicialSeAberto();
}

function aplicarTema(theme = localStorage.getItem(THEME_KEY) || 'light') {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  document.body.classList.toggle('theme-dark', normalized === 'dark');
  const select = document.getElementById('ajustesTema');
  if (select) select.value = normalized;
  atualizarBotaoTema(normalized);
}

function salvarTemaPreferido(theme) {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  localStorage.setItem(THEME_KEY, normalized);
  aplicarTema(normalized);
}

function atualizarBotaoTema(theme = localStorage.getItem(THEME_KEY) || 'light') {
  const normalized = theme === 'dark' ? 'dark' : 'light';
  const btn = document.getElementById('themeToggleBtn');
  const icon = document.getElementById('themeToggleIcon');
  const text = document.getElementById('themeToggleText');
  const nextTitle = normalized === 'dark' ? 'Usar tema claro' : 'Usar tema escuro';
  if (btn) {
    btn.classList.toggle('is-active', normalized === 'dark');
    btn.setAttribute('aria-pressed', String(normalized === 'dark'));
    btn.title = nextTitle;
  }
  if (icon) icon.innerHTML = uiIcon(normalized === 'dark' ? 'sun' : 'moon');
  if (text) text.textContent = normalized === 'dark' ? 'Claro' : 'Escuro';
}

function alternarTemaRapido() {
  const atual = localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  salvarTemaPreferido(atual === 'dark' ? 'light' : 'dark');
}

function aplicarEstadoSidebar(collapsed = localStorage.getItem(SIDEBAR_KEY) === 'true') {
  const isCollapsed = Boolean(collapsed);
  document.body.classList.toggle('sidebar-collapsed', isCollapsed);
  const btn = document.getElementById('sidebarToggleBtn');
  const icon = document.getElementById('sidebarToggleIcon');
  const text = document.getElementById('sidebarToggleText');
  if (btn) {
    btn.classList.toggle('is-active', isCollapsed);
    btn.setAttribute('aria-pressed', String(isCollapsed));
    btn.setAttribute('aria-label', isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral');
    btn.title = isCollapsed ? 'Expandir menu lateral' : 'Recolher menu lateral';
  }
  if (icon) icon.innerHTML = uiIcon(isCollapsed ? 'panel' : 'menu');
  if (text) text.textContent = isCollapsed ? 'Abrir' : 'Menu';
}

function alternarSidebar() {
  const next = !document.body.classList.contains('sidebar-collapsed');
  localStorage.setItem(SIDEBAR_KEY, String(next));
  aplicarEstadoSidebar(next);
}

function aplicarDensidadeMensagens(mode = localStorage.getItem(DENSITY_KEY) || 'comfortable') {
  const normalized = mode === 'compact' ? 'compact' : 'comfortable';
  document.body.classList.toggle('messages-compact', normalized === 'compact');
  const btn = document.getElementById('densityToggleBtn');
  const text = document.getElementById('densityToggleText');
  if (btn) {
    btn.classList.toggle('is-active', normalized === 'compact');
    btn.setAttribute('aria-pressed', String(normalized === 'compact'));
    btn.title = normalized === 'compact' ? 'Usar mensagens confortáveis' : 'Usar mensagens compactas';
  }
  if (text) text.textContent = normalized === 'compact' ? 'Conforto' : 'Compacto';
}

function alternarDensidadeMensagens() {
  const atual = document.body.classList.contains('messages-compact') ? 'compact' : 'comfortable';
  const next = atual === 'compact' ? 'comfortable' : 'compact';
  localStorage.setItem(DENSITY_KEY, next);
  aplicarDensidadeMensagens(next);
}

function mostrarStatusConexao(desconectado) {
  const el = document.getElementById('connectionStatusBanner');
  if (!el) return;
  el.classList.toggle('hidden', !desconectado);
  const text = document.getElementById('connectionStatusText');
  if (text) text.textContent = desconectado ? 'Conexão perdida. Tentando reconectar...' : 'Conectado';
}

function reconectarSocket() {
  if (!socket) return conectarSocket();
  socket.disconnect();
  socket.connect();
}

const RESPOSTA_RAPIDA_ATALHOS = {
  '1': 'Bom dia! Já estou verificando e retorno em instantes.',
  '2': 'Pode me enviar mais detalhes, por favor?',
  '3': 'Resolvido. Qualquer coisa fico à disposição.',
  '4': 'Vou encaminhar para o setor responsável e acompanho por aqui.'
};

function montarInsercaoRespostaRapida(atual, texto, posicao) {
  const original = String(atual ?? '');
  const resposta = String(texto ?? '');
  const inicio = Number.isInteger(posicao) ? Math.max(0, Math.min(original.length, posicao)) : original.length;
  if (!resposta.trim()) return { valor: original, cursor: inicio };
  const antes = original.slice(0, inicio);
  const depois = original.slice(inicio);
  const prefixo = antes && !/\s$/.test(antes) ? '\n' : '';
  const sufixo = depois && !/^\s/.test(depois) ? '\n' : '';
  return { valor: `${antes}${prefixo}${resposta}${sufixo}${depois}`, cursor: antes.length + prefixo.length + resposta.length };
}

function usarRespostaRapida(texto) {
  const input = document.getElementById('messageInput');
  if (!input || !sessaoAtiva || !usuarioAtual || !tipoChat || !chatIdAtual) return false;
  if (editingMessageId) {
    mostrarNotificacao('Conclua ou cancele a edição antes de inserir uma resposta rápida.', 'error');
    return false;
  }
  if (!String(texto ?? '').trim()) return false;
  const { valor, cursor } = montarInsercaoRespostaRapida(input.value, texto, input.selectionStart);
  input.value = valor;
  fecharTemplatePicker();
  autoResizeComposer();
  input.focus();
  input.setSelectionRange(cursor, cursor);
  salvarRascunhoAtual();
  fecharSugestoesMencao();
  emitirDigitando();
  return true;
}

function setModalTab(scope, tab) {
  document.querySelectorAll(`[data-${scope}-tab]`).forEach((btn) => {
    btn.classList.toggle('active', btn.dataset[`${scope}Tab`] === tab);
  });
  document.querySelectorAll(`[data-${scope}-panel]`).forEach((panel) => {
    panel.classList.toggle('hidden', panel.dataset[`${scope}Panel`] !== tab);
  });
}

function setAdminTab(tab) {
  setModalTab('admin', tab || 'usuarios');
}

function setSettingsTab(tab) {
  setModalTab('settings', tab || 'perfil');
}

function authHeaders(extra = {}) {
  return { ...extra };
}

function getPrivateChatUnreadCount(userId) {
  return Number(unreadState[getChatKey('privado', userId)] || 0);
}

function escapeHtml(texto) {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function initials(nome) {
  if (!nome) return '?';
  const partes = nome.trim().split(/\s+/).slice(0, 2);
  return partes.map(p => p[0]?.toUpperCase() || '').join('');
}

function stringHash(value) {
  return String(value || '').split('').reduce((hash, char) => (
    ((hash << 5) - hash + char.charCodeAt(0)) | 0
  ), 0);
}

function avatarGradient(value) {
  const palettes = [
    ['#2563eb', '#06b6d4'],
    ['#7c3aed', '#db2777'],
    ['#059669', '#84cc16'],
    ['#ea580c', '#f59e0b'],
    ['#0f766e', '#14b8a6'],
    ['#4338ca', '#3b82f6'],
    ['#be123c', '#fb7185'],
    ['#155e75', '#38bdf8']
  ];
  const pair = palettes[Math.abs(stringHash(value)) % palettes.length];
  return `linear-gradient(135deg, ${pair[0]}, ${pair[1]})`;
}

function avatarStyle(value) {
  return `style="background:${avatarGradient(value)}"`;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Bom dia';
  if (hour < 18) return 'Boa tarde';
  return 'Boa noite';
}

function foldSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function normalizeSearchText(value) {
  return foldSearchText(value).trim();
}

function atualizarBuscaConversas(value) {
  conversationSearchTerm = normalizeSearchText(value);
  conversationSearchRemoteMatches = new Set();
  const clearButton = document.getElementById('conversationSearchClear');
  if (clearButton) clearButton.classList.toggle('hidden', !String(value || '').trim());
  clearTimeout(conversationSearchTimer);
  scheduleConversationRender();
}

function limparBuscaConversas() {
  const input = document.getElementById('conversationSearchInput');
  if (!input) return;
  input.value = '';
  atualizarBuscaConversas('');
  input.focus();
}

function setConversationFilter(filter) {
  conversationFilter = filter || 'todos';
  document.querySelectorAll('.conversation-filter-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.filter === conversationFilter);
    btn.setAttribute('aria-pressed', String(btn.dataset.filter === conversationFilter));
  });
  renderSidebarInbox();
  scheduleConversationRender();
}

function renderSidebarInbox() {
  const container = document.getElementById('sidebarInboxShortcuts');
  if (!container) return;
  const unread = Object.values(unreadState).reduce((total, value) => total + (Number(value) || 0), 0);
  const priorities = Array.from(priorityChats).filter((key) => getChatNameByKey(key)).length;
  const recent = [...gruposCache.map((item) => ({ tipo: 'grupo', item })), ...contatosCache.map((item) => ({ tipo: 'privado', item }))]
    .filter(({ tipo, item }) => Number(lastTimestampState[getChatKey(tipo, item.id)] || 0) > 0)
    .length;
  const shortcuts = [
    { filter: 'nao-lidas', label: 'Não lidas', value: unread },
    { filter: 'prioridade', label: 'Prioridades', value: priorities },
    { filter: 'todos', label: 'Recentes', value: recent }
  ];
  container.innerHTML = shortcuts.map(({ filter, label, value }) => `
    <button class="inbox-shortcut ${conversationFilter === filter ? 'active' : ''}" type="button" onclick="abrirAtalhoCaixaEntrada('${filter}')">
      <span>${label}</span><strong>${value}</strong>
    </button>
  `).join('');
}

function abrirAtalhoCaixaEntrada(filter) {
  setConversationFilter(filter);
  document.querySelector('.sidebar-section:not(.inbox-section)')?.scrollIntoView({ block: 'nearest' });
}

function scheduleConversationRender() {
  clearTimeout(conversationRenderTimer);
  conversationRenderTimer = setTimeout(() => {
    renderGrupos();
    renderContatos();
  }, 90);
}

function scheduleSidebarRender({ groups = false, contacts = false } = {}) {
  pendingSidebarGroupsRender = pendingSidebarGroupsRender || groups;
  pendingSidebarContactsRender = pendingSidebarContactsRender || contacts;
  if (sidebarRenderFrame) return;

  sidebarRenderFrame = requestAnimationFrame(() => {
    sidebarRenderFrame = null;
    const shouldRenderGroups = pendingSidebarGroupsRender;
    const shouldRenderContacts = pendingSidebarContactsRender;
    pendingSidebarGroupsRender = false;
    pendingSidebarContactsRender = false;

    if (shouldRenderGroups) renderGrupos();
    if (shouldRenderContacts) renderContatos();
  });
}

function conversationMatchesFilter(key, options = {}) {
  const unread = Number(options.unread || 0);
  const online = Boolean(options.online);
  const isGroup = options.tipo === 'grupo';
  const attendanceStatus = getAttendanceStatus(key);

  if (conversationFilter === 'online') return !isGroup && online;
  if (conversationFilter === 'grupos') return isGroup;
  if (conversationFilter === 'fixadas') return favoriteChats.has(key);
  if (conversationFilter === 'prioridade') return priorityChats.has(key);
  if (conversationFilter === 'nao-lidas') return unread > 0;
  if (conversationFilter === 'pendentes') return attendanceStatus === 'pendente';
  if (conversationFilter === 'urgentes') return attendanceStatus === 'urgente';
  return true;
}

async function buscarConversasPorConteudo() {
  clearTimeout(conversationSearchTimer);
  conversationSearchRemoteMatches = new Set();

  if (conversationSearchTerm.length < 2) return;

  conversationSearchTimer = setTimeout(async () => {
    try {
      const response = await fetch(`/api/busca-conversas?q=${encodeURIComponent(conversationSearchTerm)}`, { headers: authHeaders() });
      if (!response.ok) return;
      const data = await response.json();
      conversationSearchRemoteMatches = new Set(Array.isArray(data.matches) ? data.matches : []);
      renderGrupos();
      renderContatos();
    } catch (err) {
      console.error(err);
    }
  }, 220);
}

function chatMatchesSearch(parts, key) {
  if (!conversationSearchTerm) return true;
  return normalizeSearchText(parts.filter(Boolean).join(' ')).includes(conversationSearchTerm);
}

function getTypingName(tipo, id) {
  return typingUsers.get(getChatKey(tipo, id)) || '';
}

function getTypingPreviewHtml(tipo, id) {
  const nome = getTypingName(tipo, id);
  return nome ? `<span class="typing-preview">${escapeHtml(nome)} digitando...</span>` : '';
}

function getUserStatus(userId) {
  return userStatusState[Number(userId)] || 'disponivel';
}

function getStatusLabel(status) {
  return {
    disponivel: 'Disponível',
    ocupado: 'Ocupado',
    ausente: 'Ausente'
  }[status] || 'Disponível';
}

function formatLastSeen(value) {
  if (!value) return 'Offline';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Offline';

  const time = date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
  const now = new Date();
  const sameDay = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate();

  if (sameDay) return `Visto por último às ${time}`;

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const wasYesterday = date.getFullYear() === yesterday.getFullYear()
    && date.getMonth() === yesterday.getMonth()
    && date.getDate() === yesterday.getDate();
  if (wasYesterday) return `Visto por último ontem às ${time}`;

  const day = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  return `Visto por último em ${day} às ${time}`;
}

function isRecentlyActive(value) {
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) && Date.now() - timestamp < ONLINE_ACTIVITY_TIMEOUT_MS;
}

function signalUserActivity(force = false, recordLocalActivity = true) {
  if (recordLocalActivity) lastLocalActivityAt = Date.now();
  if (!socket?.connected) return;
  if (!force && Date.now() - lastActivitySignalAt < ACTIVITY_SIGNAL_INTERVAL_MS) return;
  lastActivitySignalAt = Date.now();
  socket.emit('atividade-usuario');
}

function startActivityTracking() {
  if (activityHeartbeatInterval) return;

  ['pointerdown', 'pointermove', 'keydown', 'touchstart'].forEach((eventName) => {
    document.addEventListener(eventName, () => signalUserActivity(), { passive: true });
  });
  window.addEventListener('focus', () => signalUserActivity(true));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) signalUserActivity(true);
  });

  activityHeartbeatInterval = setInterval(() => {
    if (document.hidden || !document.hasFocus()) return;
    if (Date.now() - lastLocalActivityAt >= ONLINE_ACTIVITY_TIMEOUT_MS) return;
    signalUserActivity(true, false);
  }, ACTIVITY_SIGNAL_INTERVAL_MS);

  presenceRefreshInterval = setInterval(() => {
    if (tipoChat === 'privado') updateHeaderStatus();
  }, 10 * 1000);
}

function formatTime(date = new Date()) {
  return new Date(date).toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit'
  });
}

function isSameCalendarDay(dateA, dateB) {
  const a = new Date(dateA);
  const b = new Date(dateB);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return false;
  return a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
}

function formatCalendarDayLabel(date = new Date()) {
  const target = new Date(date);
  if (Number.isNaN(target.getTime())) return '';

  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  if (isSameCalendarDay(target, now)) return 'Hoje';
  if (isSameCalendarDay(target, yesterday)) return 'Ontem';

  return target.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

function formatRelativeTime(timestamp) {
  if (!timestamp) return '';
  const target = new Date(Number(timestamp));
  if (Number.isNaN(target.getTime())) return '';
  const diffMs = Date.now() - target.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora';
  if (diffMin < 60) return `há ${diffMin} min`;
  const now = new Date();
  if (isSameCalendarDay(target, now)) return `há ${Math.floor(diffMin / 60)}h`;
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (isSameCalendarDay(target, yesterday)) return 'ontem';
  return target.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
}

function formatMessageTimestamp(date = new Date()) {
  const target = new Date(date);
  if (Number.isNaN(target.getTime())) return formatTime();
  return `${formatCalendarDayLabel(target)} às ${formatTime(target)}`;
}

function formatDateOnlyBr(value) {
  const dateText = String(value || '').slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return '';
  const [year, month, day] = dateText.split('-');
  return `${day}/${month}/${year}`;
}

function getTodayDateInput() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function toTimestamp(value) {
  const ts = new Date(value || Date.now()).getTime();
  return Number.isNaN(ts) ? 0 : ts;
}

function formatFileSize(bytes) {
  const value = Number(bytes || 0);
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function normalizeMessage(msg) {
  const normalizedId = Number(msg.id);
  if (msg.prioridade) {
    priorityMessages.add(String(normalizedId));
  }
  return {
    ...msg,
    id: normalizedId,
    usuario_id: Number(msg.usuario_id ?? msg.usuarioId ?? msg.remetente_id ?? 0),
    usuarioId: Number(msg.usuarioId ?? msg.usuario_id ?? msg.remetente_id ?? 0),
    lido: Number(msg.lido || 0),
    entregue: Number(msg.entregue || 0),
    tipo: msg.tipo || 'texto',
    reacoes: typeof msg.reacoes === 'object' && msg.reacoes ? msg.reacoes : {},
    reacoes_nomes: typeof msg.reacoes_nomes === 'object' && msg.reacoes_nomes ? msg.reacoes_nomes : {},
    mencoes_usuario_ids: Array.isArray(msg.mencoes_usuario_ids)
      ? msg.mencoes_usuario_ids.map(Number).filter(Boolean)
      : [],
    leituras_grupo: Array.isArray(msg.leituras_grupo)
      ? msg.leituras_grupo
          .map((item) => ({
            usuario_id: Number(item?.usuario_id),
            usuario_nome: item?.usuario_nome || '',
            lido_em: item?.lido_em || null
          }))
          .filter((item) => Number.isFinite(item.usuario_id))
      : [],
    reply_preview: msg.reply_preview || null,
    reply_to_id: Number(msg.reply_to_id || 0) || null,
    usuario_nome: msg.usuario_nome || msg.usuarioNome || msg.remetenteNome || '',
    usuarioNome: msg.usuarioNome || msg.usuario_nome || msg.remetenteNome || ''
  };
}

function isMessageMentioningMe(message) {
  return Array.isArray(message?.mencoes_usuario_ids)
    && message.mencoes_usuario_ids.some((id) => Number(id) === Number(usuarioAtual?.id));
}

function getLeiturasGrupo(message) {
  const leituras = Array.isArray(message?.leituras_grupo) ? message.leituras_grupo : [];
  return leituras.filter((item, index, arr) => (
    Number(item?.usuario_id) !== Number(message?.usuarioId) &&
    arr.findIndex((entry) => Number(entry?.usuario_id) === Number(item?.usuario_id)) === index
  ));
}

    function getResumoLeituraGrupo(message) {
  const leituras = getLeiturasGrupo(message);
  if (!leituras.length) {
    return {
      status: '\u2713',
      detalhe: 'Ninguém do grupo viu ainda',
      tooltip: 'Ninguém do grupo viu ainda'
    };
  }

  const nomes = leituras
    .map((item) => item.usuario_nome || 'Membro')
    .filter(Boolean);

  const detalhe = nomes.length <= 2
    ? `Lido por ${nomes.join(', ')}`
    : `Lido por ${nomes[0]}, ${nomes[1]} e mais ${nomes.length - 2}`;

  return {
    status: '\u2713\u2713',
    detalhe,
    tooltip: `Lido por: ${nomes.join(', ')}`,
    total: nomes.length
  };
}

function getReactionNames(message, emoji, userIds = []) {
  const fromServer = Array.isArray(message?.reacoes_nomes?.[emoji])
    ? message.reacoes_nomes[emoji].filter(Boolean)
    : [];
  if (fromServer.length) return fromServer;

  return userIds.map((id) => {
    if (Number(id) === Number(usuarioAtual?.id)) return usuarioAtual?.nome || 'Voce';
    return contatosCache.find((usuario) => Number(usuario.id) === Number(id))?.nome || `Usuario ${id}`;
  });
}

function getMessageSnippet(message) {
  if (!message) return '';
  if (message.tipo === 'arquivo') {
    return `${getAttachmentKindLabel(message)}: ${message.arquivo_nome_original || 'anexo'}`;
  }
  return String(message.conteudo || '').trim() || 'Mensagem';
}

function getMessageByIdFromCache(messageId) {
  return currentMessagesCache.find((msg) => Number(msg.id) === Number(messageId)) || null;
}

function highlightText(text, query) {
  const raw = String(text ?? '');
  const needle = normalizeSearchText(query);
  if (!needle) return escapeHtml(raw);
  const folded = foldSearchText(raw);
  if (!folded.includes(needle)) return escapeHtml(raw);

  // Relaciona a forma pesquisável aos caracteres originais, incluindo acentos decompostos.
  const ranges = [];
  for (const match of raw.matchAll(/[\s\S][\u0300-\u036f]*/gu)) {
    const fragment = foldSearchText(match[0]);
    const range = { start: match.index, end: match.index + match[0].length };
    for (let i = 0; i < fragment.length; i += 1) ranges.push(range);
  }

  let result = '';
  let cursor = 0;
  let position = folded.indexOf(needle);
  while (position !== -1) {
    const start = ranges[position].start;
    const end = ranges[position + needle.length - 1].end;
    if (start >= cursor) {
      result += escapeHtml(raw.slice(cursor, start));
      result += `<mark class="message-search-hit">${escapeHtml(raw.slice(start, end))}</mark>`;
      cursor = end;
    }
    position = folded.indexOf(needle, position + needle.length);
  }
  return result + escapeHtml(raw.slice(cursor));
}

function isMessageMatch(message, query) {
  if (!query) return true;
  const needle = normalizeSearchText(query);
  return [
    message.usuarioNome,
    message.usuario_nome,
    message.conteudo,
    message.arquivo_nome_original,
    message.reply_preview?.conteudo,
    message.reply_preview?.usuario_nome
  ].some((value) => normalizeSearchText(value).includes(needle));
}

function isImageAttachment(message) {
  return message?.tipo === 'arquivo' && /\.(png|jpe?g|gif|webp)$/i.test(String(message.arquivo_nome_original || message.arquivo_url || ''));
}

function isStickerAttachment(message) {
  if (!isImageAttachment(message)) return false;
  const name = String(message.arquivo_nome_original || message.arquivo_url || '');
  const mimetype = String(message.arquivo_mimetype || '').toLowerCase();
  const extSticker = /\.(gif|webp)$/i.test(name);
  const smallImage = Number(message.arquivo_tamanho || 0) > 0 && Number(message.arquivo_tamanho || 0) <= 512 * 1024;
  return extSticker || (mimetype.startsWith('image/') && smallImage);
}

function getAttachmentKindLabel(message) {
  if (!message || message.tipo !== 'arquivo') return '';
  if (message.arquivo_expirado_em) return 'Arquivo removido';
  if (isStickerAttachment(message)) return 'Figurinha';
  if (isImageAttachment(message)) return 'Imagem';
  if (isVideoAttachment(message)) return 'Video';
  if (isPdfAttachment(message)) return 'PDF';
  return 'Arquivo';
}

function getAttachmentExtension(message) {
  const name = String(message?.arquivo_nome_original || message?.arquivo_url || '');
  const match = name.match(/\.([a-z0-9]{2,6})(?:$|\?)/i);
  return match ? match[1].toUpperCase() : '';
}

function getAttachmentTags(message) {
  if (!message || message.tipo !== 'arquivo') return [];
  const tags = [getAttachmentKindLabel(message)].filter(Boolean);
  const extension = getAttachmentExtension(message);
  if (extension && !tags.some((tag) => tag.toUpperCase() === extension)) tags.push(extension);
  if (Number(message.arquivo_tamanho || 0) > 0) tags.push(formatFileSize(message.arquivo_tamanho));
  if (message.arquivo_expirado_em || !message.arquivo_url) tags.push('Indisponivel');
  else tags.push('Anexo seguro');
  return tags.slice(0, 4);
}

function getAttachmentTagsHtml(message) {
  const tags = getAttachmentTags(message);
  if (!tags.length) return '';
  return `<div class="attachment-tags">${tags.map((tag) => `<span class="attachment-tag">${escapeHtml(tag)}</span>`).join('')}</div>`;
}

function isOfficeAttachment(message) {
  return message?.tipo === 'arquivo' && /\.(docx?|xlsx?)$/i.test(String(message.arquivo_nome_original || message.arquivo_url || ''));
}

function getAttachmentFileName(rawUrl = '') {
  const value = String(rawUrl || '');
  if (!value) return '';
  try {
    const pathname = new URL(value, window.location.origin).pathname;
    return decodeURIComponent(pathname.split('/').filter(Boolean).pop() || '');
  } catch (_err) {
    return decodeURIComponent(value.split('/').filter(Boolean).pop() || '');
  }
}

function getProtectedAttachmentUrl(rawUrl = '', variant = '') {
  const fileName = getAttachmentFileName(rawUrl);
  if (!fileName) return '';
  return variant ? `/api/uploads/${encodeURIComponent(fileName)}/${variant}` : `/api/uploads/${encodeURIComponent(fileName)}`;
}

function isBundledSticker(sticker) {
  return Boolean(sticker?.bundled || String(sticker?.url || '').startsWith('/assets/stickers/'));
}

function getCachedAttachmentObjectUrl(rawUrl = '', variant = '') {
  const protectedUrl = getProtectedAttachmentUrl(rawUrl, variant);
  return protectedUrl ? (secureAttachmentBlobUrls.get(protectedUrl) || '') : '';
}

async function fetchProtectedAttachmentBlob(rawUrl = '', variant = '') {
  const protectedUrl = getProtectedAttachmentUrl(rawUrl, variant);
  if (!protectedUrl) throw new Error('Arquivo inválido');
  if (secureAttachmentBlobCache.has(protectedUrl)) return secureAttachmentBlobCache.get(protectedUrl);
  if (secureAttachmentPending.has(protectedUrl)) return secureAttachmentPending.get(protectedUrl);

  const pending = fetch(protectedUrl, { headers: authHeaders() })
    .then((response) => {
      if (!response.ok) throw new Error('Arquivo indisponível ou sem permissão');
      return response.blob();
    })
    .then((blob) => {
      secureAttachmentBlobCache.set(protectedUrl, blob);
      if (!secureAttachmentBlobUrls.has(protectedUrl)) {
        secureAttachmentBlobUrls.set(protectedUrl, URL.createObjectURL(blob));
      }
      return blob;
    })
    .finally(() => secureAttachmentPending.delete(protectedUrl));

  secureAttachmentPending.set(protectedUrl, pending);
  return pending;
}

async function getProtectedAttachmentObjectUrl(rawUrl = '', variant = '') {
  const protectedUrl = getProtectedAttachmentUrl(rawUrl, variant);
  const cached = protectedUrl ? secureAttachmentBlobUrls.get(protectedUrl) : '';
  if (cached) return cached;
  await fetchProtectedAttachmentBlob(rawUrl, variant);
  return secureAttachmentBlobUrls.get(protectedUrl) || '';
}

function hydrateSecureAttachments(root = document) {
  root.querySelectorAll('[data-secure-attachment]').forEach(async (element) => {
    const rawUrl = element.getAttribute('data-secure-attachment');
    if (!rawUrl || element.dataset.secureLoaded === 'true') return;
    try {
      const objectUrl = await getProtectedAttachmentObjectUrl(rawUrl);
      if (!objectUrl) return;
      if (element.tagName === 'IMG' || element.tagName === 'VIDEO' || element.tagName === 'IFRAME') {
        element.src = objectUrl;
        element.dataset.secureLoaded = 'true';
      }
    } catch (_err) {
      element.classList.add('attachment-load-error');
    }
  });

  // Miniatura leve (gerada no servidor) para grids como a Galeria de midia;
  // cai para o arquivo original no proprio endpoint se nao houver thumb.
  root.querySelectorAll('[data-secure-thumb]').forEach(async (element) => {
    const rawUrl = element.getAttribute('data-secure-thumb');
    if (!rawUrl || element.dataset.secureLoaded === 'true') return;
    try {
      const objectUrl = await getProtectedAttachmentObjectUrl(rawUrl, 'thumb');
      if (!objectUrl) return;
      if (element.tagName === 'IMG') {
        element.src = objectUrl;
        element.dataset.secureLoaded = 'true';
      }
    } catch (_err) {
      element.classList.add('attachment-load-error');
    }
  });

  root.querySelectorAll('[data-secure-pdf-placeholder]').forEach(async (element) => {
    const rawUrl = element.getAttribute('data-secure-pdf-placeholder');
    if (!rawUrl || element.dataset.secureLoaded === 'true') return;
    try {
      const objectUrl = await getProtectedAttachmentObjectUrl(rawUrl);
      if (!objectUrl) return;
      const iframe = document.createElement('iframe');
      iframe.src = `${objectUrl}#toolbar=0&navpanes=0`;
      iframe.title = 'Previa do PDF anexado';
      iframe.loading = 'lazy';
      element.replaceWith(iframe);
    } catch (_err) {
      element.classList.add('attachment-load-error');
      element.innerHTML = '<span>PDF</span><small>Abra para visualizar</small>';
    }
  });
}

async function baixarArquivoMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  if (!message?.arquivo_url) return;
  try {
    await fetchProtectedAttachmentBlob(message.arquivo_url);
    const objectUrl = await getProtectedAttachmentObjectUrl(message.arquivo_url);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = message.arquivo_nome_original || 'arquivo';
    document.body.appendChild(link);
    link.click();
    link.remove();
  } catch (err) {
    mostrarNotificacao(err.message || 'Erro ao baixar arquivo', 'error');
  }
}

function getAttachmentViewerMode(message) {
  if (isImageAttachment(message)) return 'image';
  if (isPdfAttachment(message)) return 'pdf';
  if (isVideoAttachment(message)) return 'video';
  if (isOfficeAttachment(message)) return 'office';
  return 'file';
}

function setAttachmentViewerLoading(message) {
  const title = document.getElementById('attachmentViewerTitle');
  const meta = document.getElementById('attachmentViewerMeta');
  const body = document.getElementById('attachmentViewerBody');
  const printBtn = document.getElementById('attachmentPrintBtn');
  if (title) title.textContent = message?.arquivo_nome_original || 'Arquivo';
  if (meta) meta.textContent = `${getAttachmentKindLabel(message)} · ${formatFileSize(message?.arquivo_tamanho)}`;
  if (body) body.innerHTML = '<div class="attachment-viewer-fallback"><strong>Carregando arquivo...</strong><p>Preparando a visualizacao segura.</p></div>';
  if (printBtn) printBtn.disabled = true;
}

async function abrirVisualizadorArquivo(messageId) {
  const message = getMessageByIdFromCache(messageId);
  if (!message?.arquivo_url) {
    mostrarNotificacao('Arquivo indisponível', 'error');
    return;
  }

  currentAttachmentViewerMessageId = Number(messageId);
  setAttachmentViewerLoading(message);
  document.getElementById('attachmentViewerModal')?.classList.add('active');

  try {
    const objectUrl = await getProtectedAttachmentObjectUrl(message.arquivo_url);
    const mode = getAttachmentViewerMode(message);
    const body = document.getElementById('attachmentViewerBody');
    const printBtn = document.getElementById('attachmentPrintBtn');
    const canPrint = mode === 'image' || mode === 'pdf';
    if (printBtn) printBtn.disabled = !canPrint;

    if (mode === 'image') {
      body.innerHTML = `<img src="${escapeHtml(objectUrl)}" alt="${escapeHtml(message.arquivo_nome_original || 'Imagem anexada')}" />`;
    } else if (mode === 'pdf') {
      body.innerHTML = `<iframe id="attachmentViewerFrame" src="${escapeHtml(objectUrl)}" title="${escapeHtml(message.arquivo_nome_original || 'PDF')}"></iframe>`;
    } else if (mode === 'video') {
      body.innerHTML = `<video src="${escapeHtml(objectUrl)}" controls autoplay></video>`;
    } else if (mode === 'office') {
      body.innerHTML = `
        <div class="attachment-viewer-fallback">
          <strong>Documento pronto para baixar</strong>
          <p>Arquivos do Word e Excel nao sao exibidos diretamente pelo navegador de forma segura dentro do chat. Use Baixar para abrir no aplicativo correspondente.</p>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="attachment-viewer-fallback">
          <strong>Previa nao disponivel</strong>
          <p>Este tipo de arquivo nao possui visualizacao interna. Voce ainda pode baixar o anexo.</p>
        </div>
      `;
    }
  } catch (err) {
    document.getElementById('attachmentViewerBody').innerHTML = `
      <div class="attachment-viewer-fallback">
        <strong>Nao foi possivel abrir</strong>
        <p>${escapeHtml(err.message || 'Erro ao carregar arquivo')}</p>
      </div>
    `;
  }
}

function fecharVisualizadorArquivo() {
  document.getElementById('attachmentViewerModal')?.classList.remove('active');
  const body = document.getElementById('attachmentViewerBody');
  if (body) body.innerHTML = '';
  currentAttachmentViewerMessageId = null;
}

function baixarArquivoVisualizado() {
  if (!currentAttachmentViewerMessageId) return;
  baixarArquivoMensagem(currentAttachmentViewerMessageId);
}

async function imprimirArquivoVisualizado() {
  const message = getMessageByIdFromCache(currentAttachmentViewerMessageId);
  if (!message?.arquivo_url) return;

  try {
    const objectUrl = await getProtectedAttachmentObjectUrl(message.arquivo_url);
    if (isPdfAttachment(message)) {
      const frame = document.getElementById('attachmentViewerFrame');
      if (frame?.contentWindow) {
        frame.contentWindow.focus();
        frame.contentWindow.print();
        return;
      }
    }

    if (isImageAttachment(message)) {
      const printFrame = document.createElement('iframe');
      printFrame.style.position = 'fixed';
      printFrame.style.right = '0';
      printFrame.style.bottom = '0';
      printFrame.style.width = '0';
      printFrame.style.height = '0';
      printFrame.style.border = '0';
      document.body.appendChild(printFrame);
      const doc = printFrame.contentDocument;
      doc.open();
      doc.write(`<!doctype html><html><head><title>${escapeHtml(message.arquivo_nome_original || 'Imagem')}</title><style>body{margin:0;display:grid;place-items:center;min-height:100vh}img{max-width:100%;max-height:100vh}</style></head><body><img src="${escapeHtml(objectUrl)}" onload="window.focus();window.print();"></body></html>`);
      doc.close();
      setTimeout(() => printFrame.remove(), 3000);
      return;
    }

    mostrarNotificacao('Impressão disponível para PDF e imagens', 'info');
  } catch (err) {
    mostrarNotificacao(err.message || 'Erro ao imprimir arquivo', 'error');
  }
}

function getStickerFromMessage(message) {
  if (!isStickerAttachment(message) || !message.arquivo_url) return null;
  return {
    url: message.arquivo_url,
    name: message.arquivo_nome_original || 'figurinha.webp',
    mimetype: message.arquivo_mimetype || 'image/webp',
    size: Number(message.arquivo_tamanho || 0),
    savedAt: new Date().toISOString()
  };
}

function carregarFigurinhasSalvas() {
  try {
    const stored = JSON.parse(localStorage.getItem(STICKERS_KEY) || '[]');
    const customStickers = Array.isArray(stored)
      ? stored.filter((item) => item?.url && item?.name && !isBundledSticker(item))
      : [];
    const merged = [...DEFAULT_STICKERS, ...customStickers];
    const seen = new Set();
    savedStickers = merged
      .filter((item) => {
        const key = String(item.url || '');
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .slice(0, 80);
  } catch (_err) {
    savedStickers = [...DEFAULT_STICKERS];
  }
}

function salvarFigurinhasSalvas() {
  localStorage.setItem(STICKERS_KEY, JSON.stringify(savedStickers.filter((item) => !isBundledSticker(item)).slice(0, 80)));
}

function adicionarFigurinhaSalva(message, { notify = false } = {}) {
  const sticker = getStickerFromMessage(message);
  if (!sticker) return false;
  const exists = savedStickers.some((item) => item.url === sticker.url);
  if (exists) return false;
  savedStickers = [sticker, ...savedStickers].slice(0, 80);
  salvarFigurinhasSalvas();
  renderStickerPicker();
  if (notify) mostrarNotificacao('Figurinha salva', 'success');
  return true;
}

function adicionarFigurinhasSalvasEmLote(messages = []) {
  const currentUrls = new Set(savedStickers.map((item) => item.url));
  const newStickers = [];

  messages.forEach((message) => {
    const sticker = getStickerFromMessage(message);
    if (!sticker || currentUrls.has(sticker.url)) return;
    currentUrls.add(sticker.url);
    newStickers.push(sticker);
  });

  if (!newStickers.length) return false;
  savedStickers = [...newStickers, ...savedStickers].slice(0, 80);
  salvarFigurinhasSalvas();
  return true;
}

function salvarFigurinhaMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  if (!message) return;
  const added = adicionarFigurinhaSalva(message, { notify: true });
  if (!added) mostrarNotificacao('Essa figurinha ja esta salva', 'info');
}

function fecharStickerPicker() {
  document.getElementById('stickerPicker')?.classList.add('hidden');
  document.getElementById('stickerToggleBtn')?.setAttribute('aria-expanded', 'false');
}

function renderStickerPicker() {
  const picker = document.getElementById('stickerPicker');
  if (!picker) return;
  const headerHtml = `
    <div class="sticker-picker-header">
      <span>Figurinhas</span>
      <button type="button" class="sticker-picker-close" onclick="fecharStickerPicker()" aria-label="Fechar figurinhas" title="Fechar figurinhas">Fechar</button>
    </div>
  `;
  if (!savedStickers.length) {
    picker.innerHTML = `${headerHtml}<div class="sticker-empty">Nenhuma figurinha salva</div>`;
    return;
  }
  picker.innerHTML = headerHtml + savedStickers.map((sticker, index) => `
    <button type="button" class="sticker-option" data-sticker-index="${index}" title="${escapeHtml(sticker.name)}" aria-label="Enviar figurinha ${escapeHtml(sticker.name)}">
      <img src="${escapeHtml(isBundledSticker(sticker) ? sticker.url : (getCachedAttachmentObjectUrl(sticker.url) || ATTACHMENT_PLACEHOLDER_SRC))}" ${isBundledSticker(sticker) ? '' : `data-secure-attachment="${escapeHtml(sticker.url)}"`} alt="${escapeHtml(sticker.name)}" loading="lazy" />
    </button>
  `).join('');
  picker.querySelectorAll('[data-sticker-index]').forEach((button) => {
    button.addEventListener('click', () => enviarFigurinhaSalva(Number(button.dataset.stickerIndex)));
  });
  hydrateSecureAttachments(picker);
}

async function fetchStickerBlob(sticker) {
  if (isBundledSticker(sticker)) {
    const response = await fetch(sticker.url);
    if (!response.ok) throw new Error('Figurinha indisponível');
    return response.blob();
  }
  return fetchProtectedAttachmentBlob(sticker.url);
}

function alternarFigurinhas(event) {
  event.stopPropagation();
  const picker = document.getElementById('stickerPicker');
  if (!picker) return;
  renderStickerPicker();
  picker.classList.toggle('hidden');
  document.getElementById('stickerToggleBtn')?.setAttribute('aria-expanded', String(!picker.classList.contains('hidden')));
  fecharEmojiPicker();
  fecharTemplatePicker();
}

async function enviarFigurinhaSalva(index) {
  const sticker = savedStickers[index];
  if (!sticker) return;
  if (!tipoChat || !chatIdAtual) {
    mostrarNotificacao('Selecione uma conversa antes de enviar figurinha', 'error');
    return;
  }
  try {
    const blob = await fetchStickerBlob(sticker);
    const extension = getClipboardExtension(blob.type || sticker.mimetype) || '.webp';
    const cleanName = String(sticker.name || 'figurinha.webp').replace(/\.[^.]+$/, '') || 'figurinha';
    const file = new File([blob], `${cleanName}${extension}`, { type: blob.type || sticker.mimetype || 'image/webp' });
    fecharStickerPicker();
    await enviarArquivoSelecionado(file, { clearInput: false });
  } catch (err) {
    mostrarNotificacao(err.message || 'Erro ao enviar figurinha', 'error');
  }
}

function isPdfAttachment(message) {
  return message?.tipo === 'arquivo' && /\.pdf$/i.test(String(message.arquivo_nome_original || message.arquivo_url || ''));
}

function isVideoAttachment(message) {
  return message?.tipo === 'arquivo' && /\.(avi)$/i.test(String(message.arquivo_nome_original || message.arquivo_url || ''));
}

function linkifyTextHtml(text, query) {
  const inline = (line) => {
    const markup = escapeHtml(line)
      .replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
      .replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>')
      .replace(/(https?:\/\/[^\s<]+)/g, '<a class="message-link" href="$1" target="_blank" rel="noopener noreferrer">$1</a>');
    const needle = normalizeSearchText(query);
    if (!needle || !foldSearchText(line).includes(needle)) return markup;

    // O destaque atua apenas no texto exibido, sem dividir endereços de links ou atributos HTML.
    const template = document.createElement('template');
    template.innerHTML = markup;
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      if (!foldSearchText(node.data).includes(needle)) continue;
      const highlighted = document.createElement('template');
      highlighted.innerHTML = highlightText(node.data, query);
      node.replaceWith(highlighted.content);
    }
    return template.innerHTML;
  };
  const lines = String(text ?? '').split(/\r?\n/);
  let inList = false;
  const html = [];
  for (const line of lines) {
    const listItem = line.match(/^\s*(?:[-•]|\d+\.)\s+(.+)$/);
    if (listItem) {
      if (!inList) html.push('<ul class="message-list">');
      inList = true;
      html.push(`<li>${inline(listItem[1])}</li>`);
    } else {
      if (inList) html.push('</ul>');
      inList = false;
      html.push(`<div class="message-line">${inline(line) || '&nbsp;'}</div>`);
    }
  }
  if (inList) html.push('</ul>');
  return html.join('');
}

function getFirstUrl(text) {
  const match = String(text || '').match(/https?:\/\/[^\s]+/);
  return match ? match[0] : '';
}

function getLinkPreviewHtml(text) {
  const url = getFirstUrl(text);
  if (!url) return '';
  let host = url;
  try { host = new URL(url).hostname; } catch (_err) {}
  return `<a class="link-preview" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><strong>${escapeHtml(host)}</strong><span>${escapeHtml(url)}</span></a>`;
}

function getMessageCopyText(message) {
  if (!message) return '';
  if (message.tipo === 'arquivo') {
    if (message.arquivo_expirado_em) {
      return [message.arquivo_nome_original || 'Arquivo', 'Arquivo removido'].join('\n');
    }
    const url = message.arquivo_url ? new URL(getProtectedAttachmentUrl(message.arquivo_url), window.location.origin).href : '';
    return [message.arquivo_nome_original || 'Arquivo', url].filter(Boolean).join('\n');
  }
  return String(message.conteudo || '').trim();
}

async function copiarMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  const text = getMessageCopyText(message);
  if (!text) return;

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
    }
    mostrarNotificacao('Mensagem copiada', 'success');
  } catch (err) {
    mostrarNotificacao('Nao foi possivel copiar: ' + err.message, 'error');
  }
}

function getForwardText(message) {
  const body = getMessageCopyText(message);
  return message?.tipo === 'arquivo'
    ? `Encaminhado: ${body}`
    : `Encaminhado: ${body}`;
}

function abrirEncaminharMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  if (!message) return;
  forwardMessageId = Number(messageId);
  const select = document.getElementById('forwardTargetSelect');
  select.innerHTML = '';
  gruposCache.forEach((grupo) => {
    const option = document.createElement('option');
    option.value = `grupo-${grupo.id}`;
    option.textContent = `# ${grupo.nome}`;
    select.appendChild(option);
  });
  contatosCache.forEach((usuario) => {
    const option = document.createElement('option');
    option.value = `privado-${usuario.id}`;
    option.textContent = usuario.nome;
    select.appendChild(option);
  });
  document.getElementById('forwardPreviewText').textContent = getMessageSnippet(message);
  document.getElementById('forwardModal').classList.add('active');
}

async function confirmarEncaminhamento() {
  const message = getMessageByIdFromCache(forwardMessageId);
  const target = document.getElementById('forwardTargetSelect').value;
  if (!message || !target) return;
  const [tipoDestino, idDestino] = target.split('-');
  const conteudo = getForwardText(message);

  if (tipoDestino === 'grupo') {
    socket.emit('mensagem-grupo', {
      grupoId: Number(idDestino),
      usuarioId: usuarioAtual.id,
      usuarioNome: usuarioAtual.nome,
      conteudo,
      replyToId: null
    });
  } else {
    socket.emit('mensagem-privada', {
      remetente_id: usuarioAtual.id,
      destinatario_id: Number(idDestino),
      remetenteNome: usuarioAtual.nome,
      conteudo,
      replyToId: null,
      client_temp_id: `forward-${Date.now()}`
    });
  }

  mostrarNotificacao('Mensagem encaminhada', 'success');
  fecharModal('forwardModal');
}

function atualizarBarraContexto() {
  const bar = document.getElementById('messageContextBar');
  const label = document.getElementById('messageContextLabel');
  const text = document.getElementById('messageContextText');

  if (editingMessageId) {
    const message = getMessageByIdFromCache(editingMessageId);
    label.textContent = 'Editando mensagem';
    text.textContent = getMessageSnippet(message);
    bar.classList.remove('hidden');
    return;
  }

  if (activeReplyMessageId) {
    const message = getMessageByIdFromCache(activeReplyMessageId);
    label.textContent = 'Respondendo mensagem';
    text.textContent = message ? `${message.usuarioNome || message.usuario_nome}: ${getMessageSnippet(message)}` : 'Mensagem selecionada';
    bar.classList.remove('hidden');
    return;
  }

  bar.classList.add('hidden');
}

function limparContextoMensagem() {
  const wasEditing = Boolean(editingMessageId);
  activeReplyMessageId = null;
  editingMessageId = null;
  if (wasEditing) restaurarRascunhoAtual();
  autoResizeComposer();
  atualizarBarraContexto();
}

function responderMensagem(messageId) {
  if (editingMessageId) {
    editingMessageId = null;
    restaurarRascunhoAtual();
  }
  activeReplyMessageId = Number(messageId);
  atualizarBarraContexto();
  document.getElementById('messageInput').focus();
}

function prepararEdicaoMensagem(messageId) {
  const message = getMessageByIdFromCache(messageId);
  if (!message || message.tipo !== 'texto' || Number(message.usuarioId) !== Number(usuarioAtual.id)) return;
  salvarRascunhoAtual();
  activeReplyMessageId = null;
  editingMessageId = Number(messageId);
  document.getElementById('messageInput').value = message.conteudo || '';
  autoResizeComposer();
  atualizarBarraContexto();
  document.getElementById('messageInput').focus();
}

function atualizarBuscaMensagens(value) {
  abrirBuscaGlobal('conversa', value);
}

function sortByRecent(items, tipo) {
  if (!Array.isArray(items)) return [];
  return [...items].sort((a, b) => {
    const aFav = favoriteChats.has(getChatKey(tipo, a.id)) ? 1 : 0;
    const bFav = favoriteChats.has(getChatKey(tipo, b.id)) ? 1 : 0;
    if (aFav !== bFav) return bFav - aFav;
    const aPriority = priorityChats.has(getChatKey(tipo, a.id)) ? 1 : 0;
    const bPriority = priorityChats.has(getChatKey(tipo, b.id)) ? 1 : 0;
    if (aPriority !== bPriority) return bPriority - aPriority;
    const aTs = lastTimestampState[getChatKey(tipo, a.id)] || 0;
    const bTs = lastTimestampState[getChatKey(tipo, b.id)] || 0;
    return bTs - aTs;
  });
}

function getTotalUnread() {
  return Object.values(unreadState).reduce((acc, cur) => acc + (Number(cur) || 0), 0);
}

function getUnreadTitle(total = getTotalUnread()) {
  return total > 0
    ? `(${total}) Chat Interno - Equipe`
    : DEFAULT_TITLE;
}

function getUnreadBadgeTitle(total) {
  const count = Number(total) || 0;
  return `${count} ${count === 1 ? 'mensagem nao lida' : 'mensagens nao lidas'}`;
}

function getFaviconElement() {
  return document.getElementById('appFavicon');
}

function setFavicon(href) {
  const favicon = getFaviconElement();
  if (favicon) favicon.href = href;
}

function stopTitleBlink(resetTitle = true) {
  if (titleBlinkInterval) {
    clearInterval(titleBlinkInterval);
    titleBlinkInterval = null;
  }
  titleBlinkVisible = false;
  setFavicon(DEFAULT_FAVICON);
  if (resetTitle) {
    document.title = getUnreadTitle();
  }
}

function startTitleBlink(total) {
  if (document.visibilityState === 'visible' || total <= 0) {
    stopTitleBlink(true);
    return;
  }

  const unreadTitle = getUnreadTitle(total);
  const alertTitle = '*** RESPONDER MENSAGENS ***';

  if (titleBlinkInterval) {
    document.title = titleBlinkVisible ? alertTitle : unreadTitle;
    setFavicon(titleBlinkVisible ? ALERT_FAVICON_B : ALERT_FAVICON_A);
    return;
  }

  titleBlinkVisible = false;
  document.title = unreadTitle;
  setFavicon(ALERT_FAVICON_A);
  titleBlinkInterval = setInterval(() => {
    titleBlinkVisible = !titleBlinkVisible;
    document.title = titleBlinkVisible ? alertTitle : unreadTitle;
    setFavicon(titleBlinkVisible ? ALERT_FAVICON_B : ALERT_FAVICON_A);
  }, 900);
}

function updateBrowserTitle() {
  const total = getTotalUnread();
  if (total <= 0) {
    stopTitleBlink(true);
    return;
  }

  if (document.visibilityState === 'visible') {
    stopTitleBlink(false);
    document.title = getUnreadTitle(total);
    return;
  }

  startTitleBlink(total);
}

document.addEventListener('visibilitychange', () => {
  updateBrowserTitle();
  marcarConversaAtualComoLidaSeVisivel();
});

window.addEventListener('focus', () => {
  updateBrowserTitle();
  marcarConversaAtualComoLidaSeVisivel();
});

function isAppVisibleAndFocused() {
  return document.visibilityState === 'visible' && document.hasFocus();
}

function marcarConversaAtualComoLidaSeVisivel() {
  if (!socket || !tipoChat || !chatIdAtual || !usuarioAtual || !isAppVisibleAndFocused()) return false;
  const key = getChatKey(tipoChat, chatIdAtual);

  if (tipoChat === 'grupo') {
    socket.emit('marcar-lidas-grupo', {
      grupoId: chatIdAtual,
      usuarioId: usuarioAtual.id
    });
    unreadState[key] = 0;
    scheduleSidebarRender({ groups: true });
  } else {
    socket.emit('marcar-lidas', {
      remetenteId: chatIdAtual,
      destinatarioId: usuarioAtual.id
    });
    unreadState[key] = 0;
    scheduleSidebarRender({ contacts: true });
  }

  updateBrowserTitle();
  return true;
}

document.addEventListener('paste', (event) => {
  const target = event.target;
  const isComposerPaste = target?.id === 'messageInput' || target?.closest?.('.composer');
  if (!isComposerPaste) return;
  lidarColarArquivo(event);
});

document.addEventListener('dragover', (event) => {
  if (!tipoChat || !chatIdAtual) return;
  if (!Array.from(event.dataTransfer?.types || []).includes('Files')) return;
  event.preventDefault();
  document.querySelector('.main-content')?.classList.add('dragging-file');
});

document.addEventListener('dragleave', (event) => {
  if (!event.relatedTarget) {
    document.querySelector('.main-content')?.classList.remove('dragging-file');
  }
});

document.addEventListener('drop', async (event) => {
  document.querySelector('.main-content')?.classList.remove('dragging-file');
  const files = Array.from(event.dataTransfer?.files || []);
  if (!files.length) return;
  event.preventDefault();
  await confirmarEnvioArquivo(files[0], 'arquivo arrastado');
});

function updateHeaderIcon(tipo, nome = '') {
  const icon = document.getElementById('chatHeaderAvatar');
  icon.classList.toggle('brand-avatar', !tipo);
  icon.classList.toggle('header-avatar-private', tipo === 'privado');
  icon.classList.toggle('header-avatar-group', tipo === 'grupo');
  icon.removeAttribute('style');
  if (tipo === 'grupo') icon.textContent = '#';
  else if (tipo === 'privado') {
    const online = onlineState.has(Number(chatIdAtual));
    const status = getUserStatus(chatIdAtual);
    icon.innerHTML = `${escapeHtml(initials(nome))}<span class="presence-dot ${online ? 'online' : ''} status-${escapeHtml(status)}" title="${escapeHtml(online ? getStatusLabel(status) : 'Offline')}"></span>`;
    icon.setAttribute('style', `background:${avatarGradient(nome)}`);
  }
  else icon.innerHTML = getMiniBrandMarkup();
}

function updateHeaderStatus() {
  const subtitle = document.getElementById('headerSubtitle');
  const motivation = document.getElementById('headerMotivation');
  if (!subtitle || !motivation) return;
  updateDailyMotivation();
  if (tipoChat === 'grupo') {
    const status = getAttendanceStatus(getChatKey('grupo', chatIdAtual));
    subtitle.textContent = status ? `Conversa em grupo - ${getAttendanceLabel(status)}` : 'Conversa em grupo';
    motivation.classList.add('hidden');
  } else if (tipoChat === 'privado') {
    const contato = contatosCache.find(c => Number(c.id) === Number(chatIdAtual));
    const status = getAttendanceStatus(getChatKey('privado', chatIdAtual));
    const statusSuffix = status ? ` - ${getAttendanceLabel(status)}` : '';
    if (contato) {
      const online = onlineState.has(Number(contato.id));
      const lastSeen = lastSeenState[Number(contato.id)] || contato.ultimo_visto_em;
      if (online && isRecentlyActive(lastSeen)) {
        subtitle.textContent = `Online agora - ${getStatusLabel(getUserStatus(contato.id))}${statusSuffix}`;
      } else if (online) {
        subtitle.textContent = `Online, ${formatLastSeen(lastSeen).replace(/^Visto/, 'visto')}${statusSuffix}`;
      } else {
        subtitle.textContent = `${formatLastSeen(lastSeen)}${statusSuffix}`;
      }
    } else {
      subtitle.textContent = `Conversa privada${statusSuffix}`;
    }
    motivation.classList.add('hidden');
  } else {
    subtitle.textContent = 'Selecione um grupo ou contato para iniciar';
    motivation.classList.remove('hidden');
  }
}

function renderPinnedNotice() {
  const bar = document.getElementById('pinnedNoticeBar');
  const text = document.getElementById('pinnedNoticeText');
  if (!bar || !text) return;

  const grupo = tipoChat === 'grupo'
    ? gruposCache.find((item) => Number(item.id) === Number(chatIdAtual))
    : null;
  const aviso = String(grupo?.aviso_fixado || '').trim();

  text.textContent = aviso;
  bar.classList.toggle('active', Boolean(aviso));
}

function renderPinnedMessageBar() {
  const bar = document.getElementById('pinnedMessageBar');
  const text = document.getElementById('pinnedMessageText');
  if (!bar || !text) return;

  const pinned = getPinnedMessagesForCurrentChat();
  const first = pinned[0];
  bar.classList.toggle('active', Boolean(first));
  text.textContent = first ? `${first.usuarioNome || 'Usuario'}: ${first.texto || 'Mensagem'}` : '';
  bar.dataset.messageId = first?.messageId || '';
}

function abrirMensagemFixadaAtual() {
  const messageId = Number(document.getElementById('pinnedMessageBar')?.dataset?.messageId || 0);
  if (!messageId) return;
  const row = document.querySelector(`[data-message-id="${messageId}"]`);
  if (row) {
    row.scrollIntoView({ behavior: 'smooth', block: 'center' });
    row.classList.add('highlight-target');
    setTimeout(() => row.classList.remove('highlight-target'), 1800);
    return;
  }
  mostrarNotificacao('A mensagem fixada esta em uma parte mais antiga da conversa. Use carregar mensagens anteriores.', 'info');
}

function desfixarMensagemAtual() {
  const messageId = Number(document.getElementById('pinnedMessageBar')?.dataset?.messageId || 0);
  if (messageId) alternarFixarMensagem(messageId);
}

function renderTypingIndicator() {
  const el = document.getElementById('typingIndicator');
  const key = `${tipoChat}-${chatIdAtual}`;
  const nome = typingUsers.get(key);
  el.textContent = nome ? `${nome} está digitando...` : '';
}

function renderTypingSurfaces() {
  renderTypingIndicator();
  scheduleSidebarRender({ groups: true, contacts: true });
}

function getMiniBrandMarkup() {
  return '<span class="brand-mark"><span>D</span><small></small><span>C</span></span>';
}

function mostrarErro(mensagem) {
  const loginVisivel = !document.getElementById('loginContainer').classList.contains('hidden');
  if (loginVisivel) {
    const target = document.getElementById('loginError');
    target.textContent = mensagem;
    setTimeout(() => { target.textContent = ''; }, 5000);
  } else {
    mostrarNotificacao(mensagem, 'error');
  }
}

function mostrarNotificacao(mensagem, tipo = 'info') {
  const container = document.getElementById('notificationContainer');
  const notif = document.createElement('div');
  const kind = tipo || 'info';
  const config = {
    success: { icon: '?', title: 'Sucesso' },
    error: { icon: '!', title: 'Erro' },
    warning: { icon: '!', title: 'Aviso' },
    info: { icon: 'i', title: 'Informacao' }
  }[kind] || { icon: 'i', title: 'Informacao' };

  notif.className = `notification ${kind}`.trim();
  notif.innerHTML = `
    <div class="notification-icon">${config.icon}</div>
    <div class="notification-body">
      <div class="notification-title">${config.title}</div>
      <div class="notification-message">${escapeHtml(mensagem)}</div>
    </div>
    <button class="notification-close" type="button" aria-label="Fechar" title="Fechar">x</button>
  `;

  const close = () => {
    notif.style.animation = 'fadeOutToast .18s ease forwards';
    setTimeout(() => notif.remove(), 180);
  };

  notif.querySelector('.notification-close').addEventListener('click', close);
  container.appendChild(notif);
  setTimeout(close, 4500);
}

function setUploadStatus(texto) {
  document.getElementById('uploadStatus').textContent = texto || '';
}

function autoResizeComposer() {
  const input = document.getElementById('messageInput');
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 150)}px`;
}

function getClipboardExtension(mimeType = '') {
  const normalized = String(mimeType || '').toLowerCase();
  return {
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/jpg': '.jpg',
    'image/gif': '.gif',
    'image/webp': '.webp',
    'application/pdf': '.pdf',
    'application/msword': '.doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': '.docx',
    'application/vnd.ms-excel': '.xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': '.xlsx'
  }[normalized] || '';
}

function hasAllowedUploadExtension(fileName = '') {
  return /\.(pdf|docx?|xlsx?|jpe?g|png|gif|webp|avi)$/i.test(String(fileName || ''));
}

async function hasWebpSignature(file) {
  if (!file?.slice || !file?.arrayBuffer) return false;
  try {
    const bytes = new Uint8Array(await file.slice(0, 16).arrayBuffer());
    const text = Array.from(bytes).map((byte) => String.fromCharCode(byte)).join('');
    return text.startsWith('RIFF') && text.slice(8, 12) === 'WEBP';
  } catch (_err) {
    return false;
  }
}

async function normalizeUploadFile(file) {
  if (!file) return null;
  if (hasAllowedUploadExtension(file.name)) return file;

  const isWebp = String(file.type || '').toLowerCase() === 'image/webp' || await hasWebpSignature(file);
  if (!isWebp) return file;

  const cleanBase = String(file.name || 'figurinha-whatsapp')
    .replace(/\.[^.]+$/, '')
    .replace(/\s+/g, ' ')
    .trim() || 'figurinha-whatsapp';

  try {
    return new File([file], `${cleanBase}.webp`, { type: 'image/webp' });
  } catch (_err) {
    return file;
  }
}

function normalizeClipboardFile(file) {
  if (!file) return null;
  if (file.name) return file;

  const extension = getClipboardExtension(file.type);
  const baseName = file.type && file.type.startsWith('image/')
    ? 'imagem-colada'
    : 'arquivo-colado';

  try {
    return new File([file], `${baseName}${extension}`, { type: file.type || 'application/octet-stream' });
  } catch (_err) {
    return file;
  }
}

function formatBoardTimestamp(value) {
  if (!value) return 'Sem atualizacao';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Sem atualizacao';
  return `${date.toLocaleDateString('pt-BR')} ${formatTime(date)}`;
}

function syncPainelSenhaVisibility() {
  const panel = document.getElementById('ticketBoardPanel');
  if (!panel) return;
  panel.style.display = SHARED_PASSWORD_PANEL_ENABLED ? '' : 'none';
}

function renderPainelSenha() {
  if (!SHARED_PASSWORD_PANEL_ENABLED) {
    syncPainelSenhaVisibility();
    return;
  }
  const current = document.getElementById('ticketBoardCurrent');
  const updated = document.getElementById('ticketBoardUpdated');
  const input = document.getElementById('ticketBoardInput');
  const note = document.getElementById('ticketBoardNote');
  if (!current || !updated || !input || !note) return;

  current.textContent = painelSenhaState.senhaAtual || '--';

  const metaParts = [];
  if (painelSenhaState.observacao) metaParts.push(painelSenhaState.observacao);
  if (painelSenhaState.atualizadoPor) metaParts.push(`por ${painelSenhaState.atualizadoPor}`);
  if (painelSenhaState.atualizadoEm) metaParts.push(formatBoardTimestamp(painelSenhaState.atualizadoEm));
  updated.textContent = metaParts.length ? metaParts.join(' • ') : 'Sem atualizacao';

  input.value = painelSenhaState.senhaAtual || '';
  note.value = painelSenhaState.observacao || '';
}

async function carregarPainelSenha() {
  if (!SHARED_PASSWORD_PANEL_ENABLED) {
    syncPainelSenhaVisibility();
    return;
  }
  try {
    const response = await fetch('/api/painel-senhas', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar painel de senhas');
    painelSenhaState = await response.json();
    renderPainelSenha();
  } catch (err) {
    mostrarNotificacao('Erro ao carregar painel de senha: ' + err.message, 'error');
  }
}

async function salvarPainelSenha() {
  if (!SHARED_PASSWORD_PANEL_ENABLED) return;
  const senhaAtual = document.getElementById('ticketBoardInput').value.trim().toUpperCase();
  const observacao = document.getElementById('ticketBoardNote').value.trim();

  try {
    const response = await fetch('/api/painel-senhas', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ senhaAtual, observacao })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao atualizar painel de senha', 'error');
      return;
    }

    painelSenhaState = data;
    renderPainelSenha();
    mostrarNotificacao('Painel de senha atualizado', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao atualizar painel de senha: ' + err.message, 'error');
  }
}

async function limparPainelSenha() {
  if (!SHARED_PASSWORD_PANEL_ENABLED) return;
  document.getElementById('ticketBoardInput').value = '';
  document.getElementById('ticketBoardNote').value = '';
  await salvarPainelSenha();
}

function preencherFormularioAjustes() {
  document.getElementById('ajustesNome').value = usuarioAtual?.nome || '';
  document.getElementById('ajustesEmail').value = usuarioAtual?.email || '';
  document.getElementById('ajustesSenhaAtual').value = '';
  document.getElementById('ajustesNovaSenha').value = '';
}

function renderGrupoMembrosSelector() {
  const container = document.getElementById('adminGrupoMembros');
  if (!container) return;

  const ativos = adminUsuariosCache.filter((usuario) => usuario.ativo);
  container.innerHTML = '';

  if (!ativos.length) {
    container.textContent = 'Nenhum usuário disponível.';
    return;
  }

  ativos.forEach((usuario) => {
    const item = document.createElement('label');
    item.style.display = 'flex';
    item.style.alignItems = 'center';
    item.style.gap = '10px';
    item.style.marginBottom = '8px';
    item.style.cursor = 'pointer';

    const isCurrent = Number(usuario.id) === Number(usuarioAtual?.id);
    item.innerHTML = `
      <input type="checkbox" class="admin-grupo-membro" value="${usuario.id}" ${isCurrent ? 'checked disabled' : ''} />
      <span>${escapeHtml(usuario.nome)} <small style="color:#64748b;">(${escapeHtml(usuario.email)})</small></span>
    `;
    container.appendChild(item);
  });
}

function renderAvisosGrupoAdmin() {
  const select = document.getElementById('adminAvisoGrupoSelect');
  if (!select) return;

  const currentValue = select.value;
  select.innerHTML = '<option value="">Selecione um grupo</option>';
  gruposCache.forEach((grupo) => {
    const option = document.createElement('option');
    option.value = grupo.id;
    option.textContent = grupo.nome;
    select.appendChild(option);
  });

  if (currentValue && gruposCache.some((grupo) => Number(grupo.id) === Number(currentValue))) {
    select.value = currentValue;
  }
  preencherAvisoGrupoSelecionado();
}

function preencherAvisoGrupoSelecionado() {
  const select = document.getElementById('adminAvisoGrupoSelect');
  const textarea = document.getElementById('adminAvisoGrupoTexto');
  if (!select || !textarea) return;
  const grupo = gruposCache.find((item) => Number(item.id) === Number(select.value));
  textarea.value = grupo?.aviso_fixado || '';
}

function fecharEmojiPicker() {
  document.getElementById('emojiPicker').classList.add('hidden');
  document.getElementById('emojiToggleBtn')?.setAttribute('aria-expanded', 'false');
}

// Troca os emojis nativos (que no Windows/Chrome sem GPU costumam renderizar
// "craquelados", pixelizados) por imagens SVG nitidas do Twemoji. Se o CDN
// falhar (sem internet), o emoji nativo continua visivel normalmente.
function aplicarTwemoji(el) {
  if (window.twemoji && el) {
    try { twemoji.parse(el, { folder: 'svg', ext: '.svg' }); } catch (_e) {}
  }
}

function renderEmojiPicker() {
  const picker = document.getElementById('emojiPicker');
  if (!picker || picker.dataset.rendered === 'true') return;
  picker.innerHTML = EMOJI_OPTIONS.map((emoji) => `
    <button type="button" class="emoji-option" onclick="inserirEmoji('${escapeHtml(emoji).replace(/'/g, '&#039;')}')" title="${escapeHtml(emoji)}" aria-label="Inserir emoji ${escapeHtml(emoji)}">${escapeHtml(emoji)}</button>
  `).join('');
  aplicarTwemoji(picker);
  picker.dataset.rendered = 'true';
}

function alternarEmojis(event) {
  event.stopPropagation();
  renderEmojiPicker();
  const picker = document.getElementById('emojiPicker');
  picker.classList.toggle('hidden');
  document.getElementById('emojiToggleBtn')?.setAttribute('aria-expanded', String(!picker.classList.contains('hidden')));
  fecharStickerPicker();
  fecharTemplatePicker();
}

function inserirEmoji(emoji) {
  const input = document.getElementById('messageInput');
  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? input.value.length;
  input.value = `${input.value.slice(0, start)}${emoji}${input.value.slice(end)}`;
  const novaPosicao = start + emoji.length;
  input.focus();
  input.setSelectionRange(novaPosicao, novaPosicao);
  autoResizeComposer();
  fecharEmojiPicker();
  emitirDigitando();
  salvarRascunhoAtual();
}

function alternarNegrito(event) {
  event?.preventDefault();
  const input = document.getElementById('messageInput');
  if (!input) return;

  const start = input.selectionStart ?? input.value.length;
  const end = input.selectionEnd ?? start;
  const selecionado = input.value.slice(start, end);
  const antes = input.value.slice(Math.max(0, start - 2), start);
  const depois = input.value.slice(end, end + 2);

  if (selecionado && antes === '**' && depois === '**') {
    input.value = `${input.value.slice(0, start - 2)}${selecionado}${input.value.slice(end + 2)}`;
    input.focus();
    input.setSelectionRange(start - 2, end - 2);
  } else if (selecionado) {
    input.value = `${input.value.slice(0, start)}**${selecionado}**${input.value.slice(end)}`;
    input.focus();
    input.setSelectionRange(start + 2, end + 2);
  } else {
    input.value = `${input.value.slice(0, start)}****${input.value.slice(end)}`;
    input.focus();
    input.setSelectionRange(start + 2, start + 2);
  }

  autoResizeComposer();
  emitirDigitando();
  salvarRascunhoAtual();
}

function salvarSessao() {
  if (!sessaoAtiva || !usuarioAtual) return;
  try { localStorage.setItem(STORAGE_KEY, '1'); } catch (_err) { /* sessão autenticada permanece no cookie */ }
}

function limparSessao() {
  salvarRascunhoAtual();
  try { localStorage.removeItem(STORAGE_KEY); } catch (_err) { /* armazenamento indisponível */ }
  currentChatLoadSeq += 1;
  editingMessageId = null;
  activeReplyMessageId = null;
  const composer = document.getElementById('messageInput');
  if (composer) composer.value = '';
  // O próximo login pode começar antes de a lista de contatos terminar de carregar.
  document.getElementById('gruposList')?.replaceChildren();
  document.getElementById('contatosList')?.replaceChildren();
  invalidarTemplatesSessao();
  fecharBuscaGlobal(false, true);
  sessaoAtiva = false;
}

async function registrarServiceWorkerNotificacoes() {
  if (!('serviceWorker' in navigator)) return null;
  try {
    return await navigator.serviceWorker.register('/sw.js');
  } catch (err) {
    console.warn('Service worker indisponível', err);
    return null;
  }
}

async function mostrarNotificacaoNavegador(title, options = {}) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const payload = {
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    tag: options.tag || 'chatinterno-message',
    renotify: true,
    ...options
  };

  try {
    const registration = 'serviceWorker' in navigator
      ? await navigator.serviceWorker.ready
      : null;
    if (registration?.showNotification) {
      await registration.showNotification(title, payload);
      return;
    }
  } catch (_err) {
    // fallback below
  }

  new Notification(title, payload);
}

function atualizarBotaoNotificacoes() {
  const button = document.getElementById('notificationPermissionBtn');
  if (!button) return;

  if (!('Notification' in window)) {
    button.classList.add('hidden');
    return;
  }

  const permission = Notification.permission;
  button.classList.toggle('hidden', permission === 'denied');
  button.classList.toggle('is-enabled', permission === 'granted');
  button.disabled = permission === 'granted';
  button.textContent = permission === 'granted' ? 'Notificações ativas' : 'Ativar notificações';
  button.title = permission === 'granted'
    ? 'Este navegador já avisa quando chegam mensagens'
    : 'Receber avisos mesmo quando o chat estiver em segundo plano';
}

async function ativarNotificacoesNavegador() {
  if (!('Notification' in window)) {
    mostrarNotificacao('Este navegador não oferece notificações.', 'warning');
    return;
  }

  try {
    await registrarServiceWorkerNotificacoes();
    const permission = Notification.permission === 'default'
      ? await Notification.requestPermission()
      : Notification.permission;
    atualizarBotaoNotificacoes();

    if (permission === 'granted') {
      const push = await inicializarWebPush();
      localStorage.removeItem(NOTIFICATION_PROMPT_KEY);
      if (push.ok || push.motivo === 'not-configured') {
        mostrarNotificacao(
          push.ok
            ? 'Notificações do navegador ativadas.'
            : 'Notificações locais ativadas. O envio em segundo plano ainda não está configurado no servidor.',
          push.ok ? 'success' : 'warning'
        );
      } else {
        mostrarNotificacao('A permissão foi concedida, mas não foi possível registrar o envio em segundo plano.', 'warning');
      }
      return;
    }

    localStorage.setItem(NOTIFICATION_PROMPT_KEY, '1');
    mostrarNotificacao('As notificações não foram ativadas neste navegador.', 'warning');
  } catch (err) {
    mostrarNotificacao('Não foi possível ativar as notificações: ' + err.message, 'error');
  }
}

async function carregarDadosIniciais() {
  // As listas laterais são independentes: uma falha transitória em outra
  // chamada não pode impedir que grupos e colegas sejam carregados.
  await Promise.allSettled([
    carregarConversasSilenciadas(),
    carregarWorkflow(),
    carregarGrupos(),
    carregarContatos(),
    carregarResumoConversas()
  ]);
  await registrarServiceWorkerNotificacoes();
  updateBrowserTitle();
  atualizarBotaoNotificacoes();
  atualizarPainelInicialSeAberto();
  if ('Notification' in window && Notification.permission === 'granted') inicializarWebPush();
}

function aplicarSessaoUsuario() {
  document.getElementById('loginContainer').classList.add('hidden');
  document.getElementById('chatContainer').classList.remove('hidden');
  document.getElementById('currentUserName').textContent = usuarioAtual.nome;
  document.getElementById('currentUserEmail').textContent = usuarioAtual.email;
  document.getElementById('currentUserAvatar').textContent = initials(usuarioAtual.nome);
  document.getElementById('currentUserAvatar').parentElement.setAttribute('style', `background:${avatarGradient(usuarioAtual.nome || usuarioAtual.email)}`);
  userStatusState[Number(usuarioAtual.id)] = usuarioAtual.status || 'disponivel';
  startActivityTracking();
  document.getElementById('userStatusSelect').value = usuarioAtual.status || 'disponivel';

  const isAdmin = Boolean(usuarioAtual.admin);
  notificationSoundEnabled = localStorage.getItem('chatinterno.notificationSound') === '1';
  document.getElementById('adminBadge').style.display = isAdmin ? 'inline-flex' : 'none';
  document.getElementById('adminSection').classList.toggle('hidden', !isAdmin);
  document.getElementById('novoGrupoBtn').style.display = isAdmin ? 'inline-flex' : 'none';
  restaurarSecoesSidebar();
  document.getElementById('ajustesBtn').classList.remove('hidden');
  carregarMencoesInbox();
  atualizarBadgeOperacional();
  atualizarBotaoNotificacoes();
  void carregarVersaoIaCartorio();
  updateDailyMotivation();
  if (!tipoChat || !chatIdAtual) renderWelcomeState();
}

const ASSISTENTE_JURIDICO_LIBERACAO_EM = new Date('2026-08-12T00:00:00-03:00').getTime();
let ASSISTENTE_JURIDICO_ATIVO = Date.now() >= ASSISTENTE_JURIDICO_LIBERACAO_EM;
let VERSAO_IA_CARTORIO = '';

function rotuloVersaoIaCartorio() {
  return VERSAO_IA_CARTORIO ? `Versão ${VERSAO_IA_CARTORIO}` : 'Versão';
}

async function carregarVersaoIaCartorio() {
  if (!usuarioAtual) return;

  try {
    const response = await fetch('/api/ia-cartorio/versao', { headers: authHeaders() });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !/^\d+\.\d+$/.test(String(payload.version || ''))) return;

    VERSAO_IA_CARTORIO = payload.version;
    atualizarDisponibilidadeAssistente();
    atualizarPainelInicialSeAberto();
  } catch {
    // O selo permanece genérico se o diagnóstico de versão estiver indisponível.
  }
}

function atualizarDisponibilidadeAssistente() {
  const estavaAtivo = ASSISTENTE_JURIDICO_ATIVO;
  ASSISTENTE_JURIDICO_ATIVO = Date.now() >= ASSISTENTE_JURIDICO_LIBERACAO_EM;
  const badge = document.getElementById('assistantHeaderBadge');
  if (badge) {
    badge.textContent = ASSISTENTE_JURIDICO_ATIVO ? rotuloVersaoIaCartorio() : 'EM BREVE';
    badge.classList.toggle('coming-soon', !ASSISTENTE_JURIDICO_ATIVO);
  }
  if (ASSISTENTE_JURIDICO_ATIVO && !estavaAtivo) {
    atualizarPainelInicialSeAberto();
    mostrarNotificacao('A IA Cartório Dias de Castro está em teste supervisionado.', 'info');
  }
}

function agendarLiberacaoAssistente() {
  atualizarDisponibilidadeAssistente();
  const espera = ASSISTENTE_JURIDICO_LIBERACAO_EM - Date.now();
  if (espera > 0) setTimeout(atualizarDisponibilidadeAssistente, espera + 250);
}

agendarLiberacaoAssistente();

function avisarAssistenteEmBreve() {
  mostrarNotificacao('IA Cartório Dias de Castro estará disponível em teste às 13h25.', 'info');
}

function abrirAssistenteJuridico() {
  if (!ASSISTENTE_JURIDICO_ATIVO) {
    avisarAssistenteEmBreve();
    return;
  }
  if (!usuarioAtual) return;
  const panel = document.getElementById('assistantNativePanel');
  document.getElementById('assistantNativeUser').textContent = usuarioAtual.nome || usuarioAtual.email;
  panel?.classList.remove('hidden');
  document.body.classList.add('assistant-native-open');
  definirModoAssistente('orientacao');
  iniciarConversaAssistente();
  carregarHistoricoIa();
  atualizarStatusAssistente('Conversa privada de trabalho · pronta para ajudar');
  setTimeout(() => { restaurarRascunhoAssistente(); ajustarAlturaInputAssistente(); document.getElementById('assistantQuestion')?.focus(); }, 80);
}

function fecharAssistenteJuridico() {
  document.getElementById('assistantNativePanel')?.classList.add('hidden');
  document.body.classList.remove('assistant-native-open');
}

let modoAssistente = 'orientacao';
let historicoIaCache = [];
let historicoIaAbertoId = null;
let conversaIaAtualId = null;
let conversaIaNativaId = null;

function chaveRascunhoAssistente() {
  return `ia-cartorio-rascunho-${usuarioAtual?.id || usuarioAtual?.email || 'colaborador'}`;
}

function salvarRascunhoAssistente(input = document.getElementById('assistantQuestion')) {
  if (!input) return;
  try {
    const texto = String(input.value || '');
    if (texto.trim()) sessionStorage.setItem(chaveRascunhoAssistente(), texto);
    else sessionStorage.removeItem(chaveRascunhoAssistente());
  } catch (_error) {
    // O rascunho é apenas um conforto local; a conversa continua funcionando sem ele.
  }
}

function restaurarRascunhoAssistente() {
  const input = document.getElementById('assistantQuestion');
  if (!input || input.value) return;
  try {
    const rascunho = sessionStorage.getItem(chaveRascunhoAssistente()) || '';
    if (rascunho) {
      input.value = rascunho;
      ajustarAlturaInputAssistente(input);
    }
  } catch (_error) {
    // Alguns navegadores podem bloquear o armazenamento; isso não impede o uso da IA.
  }
}

function limparRascunhoAssistente() {
  try { sessionStorage.removeItem(chaveRascunhoAssistente()); } catch (_error) { /* opcional */ }
}

function atualizarStatusAssistente(texto) {
  const status = document.getElementById('assistantNativeStatusText');
  if (status && texto) status.textContent = texto;
  const indicador = document.querySelector('.assistant-native-status');
  if (indicador) indicador.setAttribute('aria-busy', /Consultando|Enviando/i.test(String(texto || '')) ? 'true' : 'false');
}

function normalizarAssistente(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function getRespostaAssistente(question, mode = modoAssistente) {
  const normalized = normalizarAssistente(question);
  const isPersonal = /\b(receita|namorad|casament[o|a] pessoal|relacionamento|horoscopo|filme|serie|jogo|viagem|dieta|academia|fofoca|conselho pessoal|vida pessoal)\b/.test(normalized);
  const isCartorio = /cartorio|registro|registral|certidao|casamento|nascimento|obito|averbacao|emancipacao|pacto|protesto|rtd|rcpn|rcpj|estatuto|associacao|ata|documento|reconhecimento de firma|autenticacao|nota devolutiva|exigencia|oficial|habilitacao|protocolo|pessoa juridica|atendimento|email|e-mail/.test(normalized);
  if (isPersonal || !isCartorio) {
    return {
      level: 'ESCOPO INTERNO',
      title: 'Assunto fora do escopo do Assistente',
      text: 'Essa pergunta é pessoal ou não está ligada à rotina do cartório e, por isso, não pode ser atendida pelo Assistente.',
      basis: 'Regra de uso interno: assuntos pessoais e gerais não são processados nem enviados para a IA.',
      nextStep: 'A tentativa foi registrada para ciência do administrador. Reformule a dúvida informando o ato do cartório ou o documento que precisa conferir.'
    };
  }
  const isSensitive = /recusa|falso|falsidade|competencia|suscitacao|estado civil|filiacao|incapacidade|divergencia relevante|fraude|documento adulterado/.test(normalized);
  if (isSensitive) {
    return {
      level: 'OFICIAL',
      title: 'Encaminhamento obrigatório ao Oficial',
      text: 'Esta situação deve ser submetida ao Oficial. Ela pode envolver interpretação jurídica relevante, competência, responsabilidade da serventia ou reflexos no direito de terceiros. Reúna os documentos e descreva objetivamente a divergência antes do encaminhamento.',
      basis: 'Encaminhamento preventivo conforme o protocolo interno de segurança registral.',
      nextStep: 'Não envie resposta definitiva ao usuário antes da validação do Oficial.'
    };
  }
  if (mode === 'email') {
    if (/certidao/.test(normalized)) {
      return {
        level: 'ROTINA',
        title: 'Minuta de resposta para e-mail ou WhatsApp',
        text: 'Olá, [Nome].\n\nA solicitação de certidão pode ser realizada pelo portal oficial de forma rápida e segura. Caso prefira atendimento presencial, pedimos que informe qual certidão necessita e os dados disponíveis para localizarmos o registro.\n\nFicamos à disposição.\n\nCartório Dias de Castro',
        basis: 'Minuta de atendimento: não confirme a localização do registro sem a consulta correspondente.',
        nextStep: 'Substitua [Nome] e envie o link oficial de solicitação quando for adequado.',
        link: { href: 'https://serp.registros.org.br/', label: 'Abrir solicitação oficial de certidão (SERP)' }
      };
    }
    if (/casamento|habilitacao/.test(normalized)) {
      return {
        level: 'ROTINA',
        title: 'Minuta de resposta por e-mail',
        text: 'Olá, [Nome].\n\nAgradecemos o seu contato. Para iniciarmos a orientação sobre a habilitação de casamento, pedimos que nos informe o estado civil de ambos os nubentes e apresente os documentos de identificação, as certidões atualizadas compatíveis com o estado civil e o comprovante de residência.\n\nApós a conferência dos documentos, informaremos os próximos passos e eventual necessidade de documentação complementar.\n\nAtenciosamente,\nCartório Dias de Castro',
        basis: 'Minuta de atendimento: conferir dados, documentos e normas internas antes do envio.',
        nextStep: 'Substitua [Nome], ajuste os documentos ao caso concreto e revise antes de enviar.'
      };
    }
    if (/estatuto|rcpj|associacao|ata/.test(normalized)) {
      return {
        level: 'ATENÇÃO',
        title: 'Minuta de resposta por e-mail',
        text: 'Olá, [Nome].\n\nPara a análise do pedido de registro, pedimos o envio da versão consolidada do estatuto, da ata correspondente, da convocação, da lista de presença e dos demais documentos que comprovem as deliberações e assinaturas exigidas.\n\nA documentação será qualificada após o protocolo. Caso seja identificada alguma necessidade complementar, será emitida orientação específica.\n\nAtenciosamente,\nCartório Dias de Castro',
        basis: 'Minuta de atendimento para RCPJ: a qualificação definitiva depende dos documentos protocolados.',
        nextStep: 'Não antecipe deferimento por e-mail; confirme a situação somente após a qualificação.'
      };
    }
    return {
      level: 'ROTINA',
      title: 'Minuta de resposta por e-mail',
      text: 'Olá, [Nome].\n\nAgradecemos o seu contato. Para que possamos orientar corretamente, pedimos que nos informe o ato pretendido e encaminhe os documentos disponíveis para conferência.\n\nApós essa análise inicial, retornaremos com os próximos passos e eventuais documentos complementares.\n\nAtenciosamente,\nCartório Dias de Castro',
      basis: 'Minuta de atendimento: revisar o conteúdo e adequar ao caso antes do envio.',
      nextStep: 'Cole a mensagem recebida ou explique o caso com mais detalhes para uma minuta mais específica.'
    };
  }
  if (mode === 'nota') {
    return {
      level: 'ATENÇÃO',
      title: 'Estrutura segura para nota devolutiva',
      text: '1. Descreva objetivamente o documento ou ato apresentado.\n2. Aponte a inconsistência encontrada, sem linguagem conclusiva além do necessário.\n3. Indique a providência que permitirá o prosseguimento.\n4. Inclua a base legal ou normativa somente depois de confirmada.\n5. Revise clareza, prazo e identificação do protocolo antes da emissão.\n\nModelo inicial:\n“Verificou-se a necessidade de [providência]. Para o prosseguimento do pedido, solicita-se [documento/retificação], observada a norma aplicável ao caso.”',
      basis: 'Nunca emita exigência sem fundamento confirmado na legislação, no Código de Normas e nos procedimentos internos.',
      nextStep: 'Se houver dúvida de competência, interpretação ou impacto a terceiros, encaminhe ao Oficial.'
    };
  }
  if (/casamento|habilita/.test(normalized)) {
    return {
      level: 'ROTINA',
      title: 'Habilitação de casamento — triagem inicial',
      text: 'Para iniciar a habilitação, confira a identificação dos nubentes, as certidões de nascimento ou de casamento com as averbações cabíveis e o comprovante de residência. A conferência final depende do estado civil e da documentação apresentada.',
      basis: 'Lei nº 6.015/1973 e Código de Normas da CGJ/SC: confirmar a redação vigente na base normativa interna.',
      nextStep: 'Identifique o estado civil de cada nubente antes de informar a relação final de documentos.'
    };
  }
  if (/certidao|segunda via|2a via/.test(normalized)) {
    return {
      level: 'ROTINA',
      title: 'Certidões — orientação ao atendimento',
      text: 'Identifique qual certidão é necessária e solicite os dados disponíveis para localização do registro. Quando o usuário preferir o serviço online, indique o portal oficial de solicitações. Não confirme prazo, valor ou existência do registro antes da consulta apropriada.',
      basis: 'Orientação de atendimento do cartório e canal oficial de solicitação eletrônica.',
      nextStep: 'Informe ao usuário o canal adequado e confira se a certidão pretendida exige dado complementar.',
      link: { href: 'https://serp.registros.org.br/', label: 'Abrir solicitações de certidões (SERP)' }
    };
  }
  if (/nascimento|recem nascido|recem-nascido/.test(normalized)) {
    return {
      level: 'ROTINA',
      title: 'Registro de nascimento — triagem inicial',
      text: 'Para a triagem, confira a declaração de nascido vivo quando aplicável, a identificação dos responsáveis e os elementos necessários para o assento. Situações com ausência de documentação, reconhecimento de paternidade, declaração especial ou divergência de dados devem ser apresentadas ao Oficial antes da orientação definitiva.',
      basis: 'Lei nº 6.015/1973 e Código de Normas da CGJ/SC: conferir a regra vigente e os documentos do caso.',
      nextStep: 'Registre quais documentos foram apresentados e identifique qualquer divergência de nome, filiação ou data.'
    };
  }
  if (/obito|plantao/.test(normalized)) {
    return {
      level: 'ATENÇÃO',
      title: 'Registro de óbito — atendimento e plantão',
      text: 'Confirme a urgência, a declaração de óbito e a identificação de quem fará a declaração. No plantão, concentre a orientação no registro de óbito e encaminhe situações incomuns ou inconsistências documentais ao responsável pelo serviço.',
      basis: 'Rotina de atendimento do cartório e legislação aplicável ao Registro Civil das Pessoas Naturais.',
      nextStep: 'Confirme o horário e canal de plantão vigente antes de orientar o usuário.',
      link: { href: 'https://registrocivilchapeco.com.br/', label: 'Consultar canais e plantão no site do cartório' }
    };
  }
  if (/averb|anotacao/.test(normalized)) {
    return {
      level: 'ATENÇÃO',
      title: 'Anotações e averbações — conferência inicial',
      text: 'Identifique o assento que será alterado e o título que fundamenta o pedido. Confira se o documento é compatível com o ato pretendido, se os dados coincidem com o registro e se há averbações anteriores relevantes. Não antecipe o resultado da qualificação.',
      basis: 'Lei nº 6.015/1973, Código de Normas da CGJ/SC e título apresentado.',
      nextStep: 'Separe o assento, o título base e as divergências encontradas para a qualificação.'
    };
  }
  if (/titulo|rtd|notificacao extrajudicial/.test(normalized)) {
    return {
      level: 'ATENÇÃO',
      title: 'Títulos e Documentos — triagem inicial',
      text: 'Confirme a natureza do instrumento, a finalidade do registro, a integridade do documento e a identificação das partes. Verifique se há anexos, assinaturas e elementos indispensáveis para a publicidade pretendida. Casos de competência duvidosa ou eficácia perante terceiros devem ser submetidos ao Oficial.',
      basis: 'Lei nº 6.015/1973 e procedimento interno para Registro de Títulos e Documentos.',
      nextStep: 'Descreva o tipo de documento e a finalidade informada pelo apresentante antes de orientar os próximos passos.'
    };
  }
  if (/estatuto|rcpj|associa/.test(normalized)) {
    return {
      level: 'ATENÇÃO',
      title: 'RCPJ — conferência inicial',
      text: 'Confira a versão consolidada do estatuto, convocação, quórum, lista de presença, assinaturas e a compatibilidade da ata com as regras estatutárias. Se houver divergência entre o estatuto e a deliberação, encaminhe ao Oficial antes de concluir a qualificação.',
      basis: 'Código Civil, Lei nº 6.015/1973 e normas aplicáveis ao RCPJ; verificar a base interna antes da resposta definitiva.',
      nextStep: 'Monte uma lista objetiva das pendências e confronte cada uma com o estatuto apresentado.'
    };
  }
  if (/nota devolutiva|exig[êe]ncia/.test(normalized)) {
    return {
      level: 'ATENÇÃO',
      title: 'Nota devolutiva — orientação',
      text: 'A nota devolutiva deve apontar o problema encontrado, indicar de forma clara a providência necessária e mencionar a base normativa quando ela estiver localizada. Não formule exigência sem suporte legal ou normativo.',
      basis: 'Protocolo interno de qualificação e legislação aplicável ao ato solicitado.',
      nextStep: 'Use o modo “Nota devolutiva” para receber uma estrutura de redação segura.'
    };
  }
  return {
    level: 'ATENÇÃO',
    title: 'Orientação inicial',
    text: 'A orientação inicial é conferir os documentos apresentados, o procedimento correspondente na base normativa interna e os modelos aprovados pela serventia. Se houver situação excepcional, ausência de regra clara ou risco registral, submeta ao Oficial.',
    basis: 'Consultar a legislação aplicável, o Código de Normas da CGJ/SC e as orientações internas vigentes.',
    nextStep: 'Informe o tipo de ato e o que já foi apresentado para receber uma orientação mais direcionada.'
  };
}

function definirModoAssistente(mode) {
  modoAssistente = ['orientacao', 'email', 'nota'].includes(mode) ? mode : 'orientacao';
  const config = {
    orientacao: { label: 'Orientação', placeholder: 'Ex.: quais documentos preciso para habilitação de casamento?' },
    email: { label: 'Resposta para e-mail / WhatsApp', placeholder: 'Ex.: preciso responder sobre documentos de casamento' },
    nota: { label: 'Nota devolutiva', placeholder: 'Descreva a pendência encontrada no documento...' }
  }[modoAssistente];
  document.querySelectorAll('[data-assistant-mode]').forEach((button) => {
    button.classList.toggle('active', button.dataset.assistantMode === modoAssistente);
  });
  document.querySelectorAll('[data-dashboard-assistant-mode]').forEach((button) => {
    button.classList.toggle('active', button.dataset.dashboardAssistantMode === modoAssistente);
  });
  ['assistantQuestion', 'dashboardAssistantQuestion'].forEach((id) => {
    const input = document.getElementById(id);
    if (input) input.placeholder = config.placeholder;
  });
  document.querySelectorAll('[data-assistant-mode-label]').forEach((element) => {
    element.textContent = config.label;
  });
}

function consultarServicoAssistente(question) {
  definirModoAssistente('orientacao');
  usarAtalhoAssistente(question);
}

async function registrarUsoAssistenteBloqueado() {
  try {
    await fetch('/api/assistente/uso-bloqueado', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ motivo: 'assunto fora do escopo interno' })
    });
  } catch (_err) {
    // O bloqueio continua válido mesmo se a auditoria estiver temporariamente indisponível.
  }
}

async function consultarIaCartorio(question, conversaId = '') {
  const response = await fetch('/api/ia-cartorio', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ mensagem: question, modo: modoAssistente, conversa_id: conversaId || undefined })
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.erro || 'Não foi possível consultar a IA Cartório Dias.');
  return payload;
}

function textoExibicaoIa(texto) {
  return String(texto || '')
    .replace(/^\s{0,3}#{1,6}\s*/gm, '')
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/__(.*?)__/g, '$1')
    .replace(/`([^`]+)`/g, '$1');
}

function formatarDataHistoricoIa(data) {
  const valor = new Date(data || 0);
  if (Number.isNaN(valor.getTime())) return '';
  return valor.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function renderHistoricoIa() {
  const busca = String(document.getElementById('dashboardAssistantHistorySearch')?.value || '').trim();
  const termo = normalizarAssistente(busca);
  const itens = historicoIaCache.filter((item) => !termo || normalizarAssistente(`${item.pergunta} ${item.titulo} ${item.resposta}`).includes(termo));
  const lista = document.getElementById('dashboardAssistantHistoryList');
  if (!lista) return;
  if (!itens.length) {
    lista.innerHTML = `<div class="dashboard-assistant-history-empty">${busca ? 'Nenhuma consulta encontrada.' : 'Suas consultas aparecerão aqui.'}</div>`;
    return;
  }
  lista.innerHTML = itens.slice(0, 20).map((item) => `<div class="dashboard-assistant-history-row"><button class="dashboard-assistant-history-item" type="button" onclick="abrirHistoricoIa('${escapeHtml(item.id)}')"><span>${escapeHtml(formatarDataHistoricoIa(item.criado_em))}</span><strong>${escapeHtml(item.pergunta)}</strong><small>${escapeHtml(item.titulo || 'Consulta ao assistente')}</small></button><button class="dashboard-assistant-history-delete" type="button" onclick="excluirHistoricoIa('${escapeHtml(item.id)}')" aria-label="Excluir esta consulta" title="Excluir consulta">×</button></div>`).join('');
}

function gruposHistoricoAssistenteNativo() {
  const grupos = new Map();
  historicoIaCache.forEach((item) => {
    const id = String(item.conversa_id || item.id || '');
    if (!id) return;
    if (!grupos.has(id)) grupos.set(id, []);
    grupos.get(id).push(item);
  });
  return [...grupos.entries()];
}

function renderHistoricoAssistenteNativo() {
  const lista = document.getElementById('assistantNativeHistoryList');
  if (!lista) return;
  const termo = normalizarAssistente(document.getElementById('assistantNativeHistorySearch')?.value || '');
  const grupos = gruposHistoricoAssistenteNativo().filter(([, itens]) => !termo || itens.some((item) => normalizarAssistente(`${item.pergunta} ${item.titulo} ${item.resposta}`).includes(termo)));
  lista.innerHTML = '';
  if (!grupos.length) {
    const vazio = document.createElement('span');
    vazio.textContent = termo ? 'Nenhuma conversa encontrada.' : 'Suas conversas aparecerão aqui.';
    lista.appendChild(vazio);
    return;
  }
  grupos.slice(0, 30).forEach(([conversaId, itens]) => {
    const primeiro = itens[itens.length - 1];
    const maisRecente = itens[0];
    const linha = document.createElement('div');
    linha.className = 'assistant-native-history-row';
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'assistant-native-history-item';
    botao.classList.toggle('active', String(conversaIaNativaId || '') === conversaId);
    const data = document.createElement('small');
    data.textContent = formatarDataHistoricoIa(maisRecente.criado_em);
    const titulo = document.createElement('strong');
    titulo.textContent = String(primeiro.pergunta || 'Conversa com a IA').replace(/\s+/g, ' ').slice(0, 88);
    const meta = document.createElement('span');
    meta.textContent = `${itens.length} ${itens.length === 1 ? 'mensagem' : 'mensagens'}`;
    botao.append(data, titulo, meta);
    botao.addEventListener('click', () => abrirConversaAssistenteNativa(conversaId));
    const excluir = document.createElement('button');
    excluir.type = 'button';
    excluir.className = 'assistant-native-history-delete';
    excluir.textContent = 'Excluir';
    excluir.title = 'Excluir esta conversa do histórico';
    excluir.setAttribute('aria-label', 'Excluir esta conversa do histórico');
    excluir.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      excluirConversaAssistenteNativa(conversaId);
    });
    linha.append(botao, excluir);
    lista.appendChild(linha);
  });
}

function abrirConversaAssistenteNativa(conversaId) {
  const itens = historicoIaCache.filter((item) => String(item.conversa_id || '') === String(conversaId)).slice().reverse();
  if (!itens.length) return;
  conversaIaNativaId = String(conversaId);
  atualizarTituloConversaAssistente(itens[itens.length - 1]?.pergunta || 'Conversa anterior');
  const mensagens = document.getElementById('assistantNativeMessages');
  if (mensagens) mensagens.innerHTML = '';
  itens.forEach((item) => {
    adicionarMensagemAssistente('user', item.pergunta);
    adicionarMensagemAssistente('assistant', { level: item.nivel || item.classificacao, title: item.titulo, text: item.resposta, basis: item.base, nextStep: item.proximo_passo, fundamentos: item.fundamentos || [], referencias: item.referencias || [] });
  });
  renderHistoricoAssistenteNativo();
  document.getElementById('assistantQuestion')?.focus();
}

function filtrarHistoricoAssistenteNativo() {
  renderHistoricoAssistenteNativo();
}

async function excluirConversaAssistenteNativa(conversaId) {
  if (!conversaId) return;
  if (!window.confirm('Excluir esta conversa do seu histórico? Esta ação remove todas as mensagens desta conversa.')) return;
  try {
    const response = await fetch(`/api/ia-cartorio/conversas/${encodeURIComponent(conversaId)}`, { method: 'DELETE', headers: authHeaders() });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.erro || 'Não foi possível excluir a conversa.');
    if (String(conversaIaNativaId || '') === String(conversaId)) {
      conversaIaNativaId = null;
      const mensagens = document.getElementById('assistantNativeMessages');
      if (mensagens) mensagens.innerHTML = '';
      iniciarConversaAssistente();
    }
    await carregarHistoricoIa();
    mostrarNotificacao('Conversa excluída do seu histórico.', 'success');
  } catch (error) {
    mostrarNotificacao(error.message || 'Não foi possível excluir a conversa.', 'error');
  }
}

async function carregarHistoricoIa() {
  if (!usuarioAtual || !ASSISTENTE_JURIDICO_ATIVO) return;
  try {
    const response = await fetch('/api/ia-cartorio/historico', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar histórico');
    historicoIaCache = await response.json();
    renderHistoricoIa();
    renderHistoricoAssistenteNativo();
  } catch (_error) {
    const lista = document.getElementById('dashboardAssistantHistoryList');
    if (lista) lista.innerHTML = '<div class="dashboard-assistant-history-empty">Histórico indisponível no momento.</div>';
    const listaNativa = document.getElementById('assistantNativeHistoryList');
    if (listaNativa) listaNativa.textContent = 'Histórico indisponível no momento.';
  }
}

function filtrarHistoricoIa() {
  renderHistoricoIa();
}

function preencherRespostaDashboard(response, question = '', historicoId = '') {
  const answer = document.getElementById('dashboardAssistantAnswer');
  const level = document.getElementById('dashboardAssistantLevel');
  if (!answer || !level) return;
  level.textContent = response.level;
  level.className = `dashboard-assistant-level ${String(response.level || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`;
  document.getElementById('dashboardAssistantTitle').textContent = response.title || question || 'Orientação';
  document.getElementById('dashboardAssistantText').textContent = textoExibicaoIa(response.text);
  const fontes = Array.isArray(response.fundamentos) && response.fundamentos.length
    ? response.fundamentos.map((fonte) => `${fonte.tipo_fonte || 'FONTE'}: ${fonte.documento || fonte.titulo || 'Documento'}${fonte.artigo_item ? `, ${fonte.artigo_item}` : ''}${fonte.pagina_trecho ? `, ${fonte.pagina_trecho}` : ''}${fonte.status_vigencia ? ` (${fonte.status_vigencia})` : ''}`).join('\n')
    : '';
  document.getElementById('dashboardAssistantBasis').textContent = [textoExibicaoIa(response.basis), fontes, ...(response.alertas || [])].filter(Boolean).join('\n');
  document.getElementById('dashboardAssistantNext').textContent = textoExibicaoIa(response.nextStep);
  const answerLink = document.getElementById('dashboardAssistantLink');
  if (response.link?.href && answerLink) {
    answerLink.href = response.link.href;
    answerLink.textContent = `↗ ${response.link.label}`;
    answerLink.classList.remove('hidden');
  } else if (answerLink) {
    answerLink.removeAttribute('href');
    answerLink.classList.add('hidden');
  }
  historicoIaAbertoId = historicoId || response.historicoId || null;
  conversaIaAtualId = response.conversaId || conversaIaAtualId || null;
  atualizarAcaoFavoritaDashboard(Boolean(response.favorita));
  answer.classList.remove('hidden');
}

function abrirHistoricoIa(id) {
  const item = historicoIaCache.find((registro) => String(registro.id) === String(id));
  if (!item) return;
  conversaIaAtualId = item.conversa_id || null;
  preencherRespostaDashboard({ level: item.nivel, title: item.titulo, text: item.resposta, basis: item.base, nextStep: item.proximo_passo, provider: item.provider, favorita: item.favorita, conversaId: item.conversa_id }, item.pergunta, item.id);
}

function textoRespostaDashboard() {
  return [
    document.getElementById('dashboardAssistantTitle')?.textContent,
    document.getElementById('dashboardAssistantText')?.textContent,
    document.getElementById('dashboardAssistantBasis')?.textContent,
    document.getElementById('dashboardAssistantNext')?.textContent
  ].filter(Boolean).join('\n\n').trim();
}

async function copiarTextoDaIa(texto, mensagemSucesso) {
  if (!texto) return;
  try {
    await navigator.clipboard.writeText(texto);
    mostrarNotificacao(mensagemSucesso, 'success');
  } catch (_error) {
    mostrarNotificacao('Não foi possível copiar automaticamente. Selecione e copie o texto da resposta.', 'warning');
  }
}

function copiarRespostaDashboard() {
  copiarTextoDaIa(`REVISAR ANTES DE UTILIZAR\n\n${textoRespostaDashboard()}`, 'Resposta copiada para revisão.');
}

function prepararRespostaDashboard(canal) {
  const titulo = document.getElementById('dashboardAssistantTitle')?.textContent || 'Orientação';
  const texto = document.getElementById('dashboardAssistantText')?.textContent || '';
  const aviso = 'Mensagem preparada pela IA CDC. Revise informações, documentos e fundamento antes de enviar.';
  const conteudo = canal === 'whatsapp'
    ? `Olá!\n\n${texto}\n\n${aviso}`
    : `Assunto: ${titulo}\n\nOlá,\n\n${texto}\n\nAtenciosamente,\nCartório Dias de Castro\n\n${aviso}`;
  copiarTextoDaIa(conteudo, `Versão para ${canal === 'whatsapp' ? 'WhatsApp' : 'e-mail'} copiada para revisão.`);
}

async function salvarRascunhoNotaDashboard() {
  const texto = textoRespostaDashboard();
  if (!texto) return;
  try {
    const response = await fetch('/api/ia-cartorio/rascunhos', {
      method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ titulo: document.getElementById('dashboardAssistantTitle')?.textContent || 'Rascunho de nota devolutiva', texto: `RASCUNHO — REVISAR ANTES DE UTILIZAR\n\n${texto}`, historico_id: historicoIaAbertoId })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.erro || 'Falha ao salvar rascunho');
    mostrarNotificacao('Rascunho de nota devolutiva salvo para revisão.', 'success');
  } catch (error) {
    mostrarNotificacao(error.message, 'error');
  }
}

function atualizarAcaoFavoritaDashboard(favorita) {
  const button = document.getElementById('dashboardAssistantFavoriteBtn');
  if (!button) return;
  button.textContent = favorita ? '★ Favorita' : '☆ Favoritar';
  button.classList.toggle('is-favorite', favorita);
}

async function alternarFavoritoDashboard() {
  if (!historicoIaAbertoId) return;
  const item = historicoIaCache.find((registro) => String(registro.id) === String(historicoIaAbertoId));
  const favorita = !Boolean(item?.favorita);
  try {
    const response = await fetch(`/api/ia-cartorio/historico/${encodeURIComponent(historicoIaAbertoId)}/favorito`, { method: 'PATCH', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ favorita }) });
    if (!response.ok) throw new Error('Falha ao atualizar favorito');
    if (item) item.favorita = favorita;
    atualizarAcaoFavoritaDashboard(favorita);
    renderHistoricoIa();
    mostrarNotificacao(favorita ? 'Consulta adicionada aos favoritos.' : 'Consulta removida dos favoritos.', 'success');
  } catch (_error) {
    mostrarNotificacao('Não foi possível atualizar o favorito.', 'error');
  }
}

async function enviarFeedbackIaDashboard(tipo) {
  if (!historicoIaAbertoId) return;
  try {
    const response = await fetch('/api/ia-cartorio/feedback', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ tipo, historico_id: historicoIaAbertoId }) });
    if (!response.ok) throw new Error('Falha ao registrar feedback');
    const mensagem = { ajudou: 'Obrigado pelo feedback.', desatualizada: 'Sinalização enviada para revisão da base.', revisao_oficial: 'Solicitação encaminhada para a fila de revisão do Oficial.' }[tipo];
    mostrarNotificacao(mensagem, 'success');
  } catch (_error) {
    mostrarNotificacao('Não foi possível registrar o feedback.', 'error');
  }
}

function voltarParaConsultaDashboard() {
  historicoIaAbertoId = null;
  conversaIaAtualId = null;
  document.getElementById('dashboardAssistantAnswer')?.classList.add('hidden');
  const input = document.getElementById('dashboardAssistantQuestion');
  if (input) {
    input.value = '';
    input.focus();
  }
}

async function excluirHistoricoIa(id = historicoIaAbertoId) {
  if (!id) {
    mostrarNotificacao('Selecione uma consulta do histórico para excluir.', 'info');
    return;
  }
  if (!confirm('Excluir esta consulta do seu histórico? Esta ação não pode ser desfeita.')) return;
  try {
    const response = await fetch(`/api/ia-cartorio/historico/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: authHeaders()
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.erro || 'Não foi possível excluir a consulta.');
    if (String(historicoIaAbertoId) === String(id)) voltarParaConsultaDashboard();
    await carregarHistoricoIa();
    mostrarNotificacao('Consulta excluída do seu histórico.', 'success');
  } catch (error) {
    mostrarNotificacao(error.message, 'error');
  }
}

function rolarConversaAssistente() {
  const mensagens = document.getElementById('assistantNativeMessages');
  if (mensagens) mensagens.scrollTop = mensagens.scrollHeight;
}

function atualizarTituloConversaAssistente(texto = '') {
  const titulo = document.getElementById('assistantNativeConversationTitle');
  if (!titulo) return;
  const valor = String(texto || '').replace(/\s+/g, ' ').trim();
  titulo.textContent = valor ? `${valor.slice(0, 62)}${valor.length > 62 ? '…' : ''}` : 'Nova conversa';
}

function ajustarAlturaInputAssistente(input = document.getElementById('assistantQuestion')) {
  if (!input) return;
  input.style.height = 'auto';
  input.style.height = `${Math.min(Math.max(input.scrollHeight, 54), 170)}px`;
}

function mostrarAssistenteDigitando() {
  const mensagens = document.getElementById('assistantNativeMessages');
  if (!mensagens || document.getElementById('assistantTyping')) return;
  const mensagem = document.createElement('article');
  mensagem.id = 'assistantTyping';
  mensagem.className = 'assistant-chat-message assistant assistant-chat-thinking';
  mensagem.innerHTML = '<span class="assistant-chat-message-name">IA Cartório Dias de Castro</span><div class="assistant-chat-bubble"><span></span><span></span><span></span></div>';
  mensagens.appendChild(mensagem);
  rolarConversaAssistente();
}

function removerAssistenteDigitando() {
  document.getElementById('assistantTyping')?.remove();
}

async function copiarMensagemAssistente(texto) {
  try {
    await navigator.clipboard.writeText(String(texto || '').trim());
    mostrarNotificacao('Resposta copiada.', 'success');
  } catch (_error) {
    mostrarNotificacao('Não foi possível copiar a resposta.', 'warning');
  }
}

function criarFeedbackAssistente(historicoId) {
  const painel = document.createElement('section');
  painel.className = 'assistant-chat-feedback';
  painel.dataset.historicoId = String(historicoId || '');

  const titulo = document.createElement('strong');
  titulo.textContent = 'Ajude a melhorar a IA';
  const descricao = document.createElement('p');
  descricao.textContent = 'O que você gostou nesta resposta ou o que pode melhorar?';
  const opcoes = document.createElement('div');
  opcoes.className = 'assistant-chat-feedback-options';
  const campo = document.createElement('textarea');
  campo.rows = 2;
  campo.maxLength = 1500;
  campo.placeholder = 'Escolha uma opção acima. Seu comentário é opcional para “Gostei”.';
  const enviar = document.createElement('button');
  enviar.type = 'button';
  enviar.className = 'assistant-chat-feedback-send';
  enviar.textContent = 'Enviar feedback anônimo';
  const privacidade = document.createElement('small');
  privacidade.textContent = 'O ADM receberá somente a categoria e o comentário. Nome, perfil, pergunta e histórico não são enviados.';

  const textos = {
    gostou: { botao: 'Gostei', placeholder: 'Se quiser, conte o que funcionou bem.' },
    melhoria: { botao: 'Pode melhorar', placeholder: 'Descreva o que ficou confuso, incompleto ou incorreto.' },
    implementacao: { botao: 'Sugestão de implementação', placeholder: 'Qual recurso ou melhoria você gostaria de ter?' }
  };
  Object.entries(textos).forEach(([tipo, config]) => {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.textContent = config.botao;
    botao.addEventListener('click', () => {
      painel.dataset.tipo = tipo;
      opcoes.querySelectorAll('button').forEach((item) => item.classList.toggle('active', item === botao));
      campo.placeholder = config.placeholder;
      campo.focus();
    });
    opcoes.appendChild(botao);
  });

  enviar.addEventListener('click', async () => {
    const tipo = painel.dataset.tipo || '';
    const comentario = String(campo.value || '').trim();
    if (!tipo) {
      mostrarNotificacao('Escolha uma opção de feedback.', 'warning');
      return;
    }
    if (['melhoria', 'implementacao'].includes(tipo) && comentario.length < 3) {
      mostrarNotificacao('Descreva brevemente sua sugestão.', 'warning');
      campo.focus();
      return;
    }
    enviar.disabled = true;
    enviar.textContent = 'Enviando...';
    try {
      const response = await fetch('/api/ia-cartorio/feedback', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ tipo, comentario, historico_id: painel.dataset.historicoId })
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.erro || 'Não foi possível enviar o feedback.');
      painel.classList.add('sent');
      painel.replaceChildren();
      const confirmado = document.createElement('strong');
      confirmado.textContent = 'Obrigado pela contribuição.';
      const detalhe = document.createElement('p');
      detalhe.textContent = 'Seu feedback anônimo foi encaminhado ao ADM para aperfeiçoar a IA.';
      painel.append(confirmado, detalhe);
    } catch (error) {
      enviar.disabled = false;
      enviar.textContent = 'Enviar feedback anônimo';
      mostrarNotificacao(error.message || 'Não foi possível enviar o feedback.', 'error');
    }
  });

  painel.append(titulo, descricao, opcoes, campo, enviar, privacidade);
  return painel;
}

function adicionarMensagemAssistente(tipo, conteudo) {
  const mensagens = document.getElementById('assistantNativeMessages');
  if (!mensagens) return;
  const mensagem = document.createElement('article');
  mensagem.className = `assistant-chat-message ${tipo}`;
  const identificacao = document.createElement('span');
  identificacao.className = 'assistant-chat-message-name';
  identificacao.textContent = tipo === 'user' ? 'Você' : 'IA Cartório Dias de Castro';
  const balao = document.createElement('div');
  balao.className = 'assistant-chat-bubble';
  if (tipo === 'user') {
    balao.textContent = String(conteudo || '');
  } else {
    const resposta = conteudo || {};
    if (resposta.level) {
      const nivel = document.createElement('span');
      nivel.className = `assistant-chat-level ${String(resposta.level).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')}`;
      nivel.textContent = resposta.level;
      balao.appendChild(nivel);
    }
    if (resposta.title) {
      const titulo = document.createElement('strong');
      titulo.className = 'assistant-chat-title';
      titulo.textContent = resposta.title;
      balao.appendChild(titulo);
    }
    const texto = document.createElement('p');
    texto.textContent = textoExibicaoIa(resposta.text || resposta.resposta || 'Não foi possível gerar uma resposta.');
    balao.appendChild(texto);
    const fontes = Array.isArray(resposta.fundamentos) ? resposta.fundamentos.filter((fonte) => fonte?.url) : [];
    if (fontes.length) {
      const fonteResumo = document.createElement('div');
      fonteResumo.className = 'assistant-chat-source-summary';
      const rotulo = document.createElement('span');
      rotulo.textContent = 'Fonte confirmada:';
      const link = document.createElement('a');
      link.href = fontes[0].url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = fontes[0].documento || 'Abrir fonte oficial';
      fonteResumo.append(rotulo, link);
      const referencias = Array.isArray(resposta.referencias) ? resposta.referencias.filter(Boolean) : [];
      if (referencias.length || fontes[0].artigo_item) {
        const referencia = document.createElement('small');
        referencia.textContent = `Referências localizadas: ${referencias.length ? referencias.join(' · ') : fontes[0].artigo_item}`;
        fonteResumo.appendChild(referencia);
      }
      balao.appendChild(fonteResumo);
    }
    if (resposta.basis || fontes.length) {
      const base = document.createElement('details');
      base.className = 'assistant-chat-details';
      base.innerHTML = '<summary>Base e cuidados</summary>';
      if (resposta.basis) {
        const baseTexto = document.createElement('div');
        baseTexto.textContent = textoExibicaoIa(resposta.basis);
        base.appendChild(baseTexto);
      }
      if (fontes.length) {
        const listaFontes = document.createElement('div');
        listaFontes.className = 'assistant-chat-sources';
        const tituloFontes = document.createElement('strong');
        tituloFontes.textContent = 'Fontes consultadas';
        listaFontes.appendChild(tituloFontes);
        fontes.forEach((fonte) => {
          const link = document.createElement('a');
          link.href = fonte.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = fonte.documento || fonte.url;
          listaFontes.appendChild(link);
        });
        base.appendChild(listaFontes);
      }
      balao.appendChild(base);
    }
    if (resposta.nextStep) {
      const proximo = document.createElement('div');
      proximo.className = 'assistant-chat-next';
      proximo.textContent = `Próximo passo: ${textoExibicaoIa(resposta.nextStep)}`;
      balao.appendChild(proximo);
    }
    const acoes = document.createElement('div');
    acoes.className = 'assistant-chat-actions';
    const copiar = document.createElement('button');
    copiar.type = 'button';
    copiar.textContent = 'Copiar resposta';
    copiar.addEventListener('click', () => copiarMensagemAssistente(resposta.text || resposta.resposta));
    acoes.appendChild(copiar);
    balao.appendChild(acoes);
    if (resposta.solicitarFeedback && resposta.historicoId) {
      balao.appendChild(criarFeedbackAssistente(resposta.historicoId));
    }
  }
  mensagem.append(identificacao, balao);
  mensagens.appendChild(mensagem);
  rolarConversaAssistente();
}

function iniciarConversaAssistente() {
  const mensagens = document.getElementById('assistantNativeMessages');
  if (!mensagens || mensagens.childElementCount) return;
  atualizarTituloConversaAssistente();
  adicionarMensagemAssistente('assistant', {
    level: rotuloVersaoIaCartorio(),
    title: 'Olá! Como posso ajudar?',
    text: 'Posso auxiliar com textos de atendimento, e-mails, minutas, procedimentos e dúvidas de trabalho. Você pode continuar a conversa normalmente para pedir ajustes ou acrescentar informações.',
    basis: 'A IA CDC pode cometer erros. Revise informações relevantes antes de usar.',
    nextStep: 'Escreva sua dúvida ou cole a mensagem recebida.'
  });
}

function novaConversaAssistente() {
  conversaIaNativaId = null;
  limparRascunhoAssistente();
  const mensagens = document.getElementById('assistantNativeMessages');
  if (mensagens) mensagens.innerHTML = '';
  iniciarConversaAssistente();
  atualizarTituloConversaAssistente();
  atualizarStatusAssistente('Conversa privada de trabalho · pronta para ajudar');
  const input = document.getElementById('assistantQuestion');
  if (input) {
    input.value = '';
    ajustarAlturaInputAssistente(input);
  }
  renderHistoricoAssistenteNativo();
  input?.focus();
}

function preencherRespostaAssistente(response, question) {
  adicionarMensagemAssistente('assistant', { ...response, title: response.title || question });
}

async function responderPerguntaAssistente() {
  if (!ASSISTENTE_JURIDICO_ATIVO) {
    avisarAssistenteEmBreve();
    return;
  }
  const input = document.getElementById('assistantQuestion');
  const question = String(input?.value || '').trim();
  if (!question) {
    input?.focus();
    mostrarNotificacao('Escreva uma pergunta para o Assistente.', 'warning');
    return;
  }
  if (!conversaIaNativaId) atualizarTituloConversaAssistente(question);
  const button = document.querySelector('.assistant-native-input-row button');
  const nativeButton = document.querySelector('.assistant-native-composer button');
  const sendButton = nativeButton || button;
  sendButton?.setAttribute('disabled', 'disabled');
  if (sendButton) sendButton.textContent = 'Enviando...';
  atualizarStatusAssistente('Consultando a base interna e as fontes oficiais…');
  adicionarMensagemAssistente('user', question);
  if (input) {
    input.value = '';
    ajustarAlturaInputAssistente(input);
  }
  limparRascunhoAssistente();
  mostrarAssistenteDigitando();
  try {
    const response = await consultarIaCartorio(question, conversaIaNativaId);
    conversaIaNativaId = response.conversaId || conversaIaNativaId;
    removerAssistenteDigitando();
    adicionarMensagemAssistente('assistant', response);
    await carregarHistoricoIa();
  } catch (error) {
    removerAssistenteDigitando();
    adicionarMensagemAssistente('assistant', { level: 'ATENÇÃO', title: 'Não foi possível concluir agora', text: error.message, nextStep: 'Tente novamente em alguns instantes ou encaminhe o caso ao Oficial.' });
    atualizarStatusAssistente('Não foi possível concluir agora · você pode tentar novamente');
    mostrarNotificacao(error.message, 'error');
  } finally {
    sendButton?.removeAttribute('disabled');
    if (sendButton) sendButton.innerHTML = 'Enviar <span>→</span>';
    if (!document.querySelector('.assistant-chat-message:last-child .assistant-chat-title')?.textContent?.includes('Não foi possível concluir agora')) {
      atualizarStatusAssistente('Conversa privada de trabalho · pronta para ajudar');
    }
    input?.focus();
  }
}

function enviarPerguntaAssistente(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    responderPerguntaAssistente();
  }
}

function usarAtalhoAssistente(question) {
  const input = document.getElementById('assistantQuestion');
  input.value = question;
  responderPerguntaAssistente();
}

async function copiarRespostaAssistente() {
  const text = [
    document.getElementById('assistantAnswerQuestion')?.textContent,
    document.getElementById('assistantAnswerText')?.textContent,
    document.getElementById('assistantAnswerBasis')?.textContent,
    document.getElementById('assistantAnswerNext')?.textContent
  ].filter(Boolean).join('\n\n');
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    mostrarNotificacao('Resposta copiada.', 'success');
  } catch (_err) {
    mostrarNotificacao('Não foi possível copiar a resposta.', 'warning');
  }
}

async function responderPerguntaDashboard() {
  if (!ASSISTENTE_JURIDICO_ATIVO) {
    avisarAssistenteEmBreve();
    return;
  }
  const input = document.getElementById('dashboardAssistantQuestion');
  const question = String(input?.value || '').trim();
  if (!question) {
    input?.focus();
    return;
  }
  const button = document.querySelector('.dashboard-assistant-input button');
  button?.setAttribute('disabled', 'disabled');
  if (button) button.textContent = '…';
  try {
    const response = await consultarIaCartorio(question);
    preencherRespostaDashboard(response, question);
    await carregarHistoricoIa();
  } catch (error) {
    mostrarNotificacao(error.message, 'error');
  } finally {
    button?.removeAttribute('disabled');
    if (button) button.textContent = '→';
  }
}

function enviarPerguntaDashboard(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    responderPerguntaDashboard();
  }
}

async function continuarConversaIaDashboard() {
  if (!ASSISTENTE_JURIDICO_ATIVO) return avisarAssistenteEmBreve();
  if (!conversaIaAtualId) return voltarParaConsultaDashboard();
  const input = document.getElementById('dashboardAssistantFollowup');
  const question = String(input?.value || '').trim();
  if (!question) {
    input?.focus();
    return;
  }
  const button = document.getElementById('dashboardAssistantFollowupSend');
  button?.setAttribute('disabled', 'disabled');
  if (button) button.textContent = '…';
  try {
    const response = await consultarIaCartorio(question, conversaIaAtualId);
    preencherRespostaDashboard(response, question);
    if (input) input.value = '';
    await carregarHistoricoIa();
  } catch (error) {
    mostrarNotificacao(error.message, 'error');
  } finally {
    button?.removeAttribute('disabled');
    if (button) button.textContent = '→';
  }
}

function enviarContinuidadeIaDashboard(event) {
  if (event.key === 'Enter') {
    event.preventDefault();
    continuarConversaIaDashboard();
  }
}

function usarAtalhoDashboard(question, mode = 'orientacao') {
  definirModoAssistente(mode);
  const input = document.getElementById('dashboardAssistantQuestion');
  input.value = question;
  responderPerguntaDashboard();
}

function consultarServicoDashboard(question) {
  definirModoAssistente('orientacao');
  usarAtalhoDashboard(question);
}

// Os botões do index.html usam onclick inline; exponha explicitamente as ações
// para funcionar também quando o bundle é servido em modo estrito/cacheado.
window.abrirAssistenteJuridico = abrirAssistenteJuridico;
window.fecharAssistenteJuridico = fecharAssistenteJuridico;
window.novaConversaAssistente = novaConversaAssistente;
window.filtrarHistoricoAssistenteNativo = filtrarHistoricoAssistenteNativo;
window.ajustarAlturaInputAssistente = ajustarAlturaInputAssistente;
window.enviarPerguntaAssistente = enviarPerguntaAssistente;
window.responderPerguntaAssistente = responderPerguntaAssistente;
window.usarAtalhoAssistente = usarAtalhoAssistente;
window.copiarRespostaAssistente = copiarRespostaAssistente;
window.definirModoAssistente = definirModoAssistente;
window.consultarServicoAssistente = consultarServicoAssistente;
window.enviarPerguntaDashboard = enviarPerguntaDashboard;
window.responderPerguntaDashboard = responderPerguntaDashboard;
window.usarAtalhoDashboard = usarAtalhoDashboard;
window.consultarServicoDashboard = consultarServicoDashboard;
window.abrirHistoricoIa = abrirHistoricoIa;
window.filtrarHistoricoIa = filtrarHistoricoIa;
window.voltarParaConsultaDashboard = voltarParaConsultaDashboard;
window.excluirHistoricoIa = excluirHistoricoIa;
window.copiarRespostaDashboard = copiarRespostaDashboard;
window.prepararRespostaDashboard = prepararRespostaDashboard;
window.continuarConversaIaDashboard = continuarConversaIaDashboard;
window.enviarContinuidadeIaDashboard = enviarContinuidadeIaDashboard;
window.salvarRascunhoNotaDashboard = salvarRascunhoNotaDashboard;
window.alternarFavoritoDashboard = alternarFavoritoDashboard;
window.enviarFeedbackIaDashboard = enviarFeedbackIaDashboard;

async function carregarWorkflow() {
  try {
    const response = await fetch('/api/workflow', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar fluxo de atendimento');
    const data = await response.json();
    attendanceStatusState = data.statusAtendimento && typeof data.statusAtendimento === 'object'
      ? data.statusAtendimento
      : {};
    conversationTagsState = data.etiquetas && typeof data.etiquetas === 'object'
      ? data.etiquetas
      : {};
    conversationNotesCountState = data.notasCount && typeof data.notasCount === 'object'
      ? data.notasCount
      : {};
    conversationAssigneeState = data.responsaveis && typeof data.responsaveis === 'object'
      ? data.responsaveis
      : {};
    priorityMessages = new Set((Array.isArray(data.mensagensPrioritarias) ? data.mensagensPrioritarias : []).map((id) => String(Number(id))));
    pinnedMessagesByConversation = data.mensagensFixadas && typeof data.mensagensFixadas === 'object'
      ? data.mensagensFixadas
      : {};
    salvarStatusAtendimento();
    renderWorkflowPanel();
    salvarMensagensPrioritarias();
    atualizarBadgeOperacional();
  } catch (err) {
    console.error(err);
  }
}

function getDashboardChatItems(filter, limit = 4) {
  const groupItems = gruposCache.map((grupo) => ({
    tipo: 'grupo',
    id: grupo.id,
    nome: grupo.nome,
    preview: lastPreviewState[getChatKey('grupo', grupo.id)] || grupo.descricao || 'Grupo da equipe',
    unread: Number(unreadState[getChatKey('grupo', grupo.id)] || 0),
    priority: priorityChats.has(getChatKey('grupo', grupo.id)),
    favorite: favoriteChats.has(getChatKey('grupo', grupo.id)),
    attendanceStatus: getAttendanceStatus(getChatKey('grupo', grupo.id)),
    online: false,
    time: lastTimeState[getChatKey('grupo', grupo.id)] || '',
    timestamp: lastTimestampState[getChatKey('grupo', grupo.id)] || 0
  }));

  const contactItems = contatosCache.map((usuario) => ({
    tipo: 'privado',
    id: usuario.id,
    nome: usuario.nome,
    preview: lastPreviewState[getChatKey('privado', usuario.id)] || usuario.email || 'Conversa privada',
    unread: Number(unreadState[getChatKey('privado', usuario.id)] || 0),
    priority: priorityChats.has(getChatKey('privado', usuario.id)),
    favorite: favoriteChats.has(getChatKey('privado', usuario.id)),
    attendanceStatus: getAttendanceStatus(getChatKey('privado', usuario.id)),
    online: onlineState.has(Number(usuario.id)),
    time: lastTimeState[getChatKey('privado', usuario.id)] || '',
    timestamp: lastTimestampState[getChatKey('privado', usuario.id)] || 0
  }));

  let items = [...groupItems, ...contactItems];
  if (filter === 'priority') items = items.filter((item) => item.priority);
  if (filter === 'unread') items = items.filter((item) => item.unread > 0);
  if (filter === 'online') items = items.filter((item) => item.online);
  if (filter === 'pending') items = items.filter((item) => item.attendanceStatus === 'pendente');
  if (filter === 'urgent') items = items.filter((item) => item.attendanceStatus === 'urgente');

  return items
    .sort((a, b) => {
      if (a.priority !== b.priority) return a.priority ? -1 : 1;
      if (a.unread !== b.unread) return b.unread - a.unread;
      if (a.favorite !== b.favorite) return a.favorite ? -1 : 1;
      if (a.timestamp !== b.timestamp) return b.timestamp - a.timestamp;
      return String(a.nome).localeCompare(String(b.nome), 'pt-BR');
    })
    .slice(0, limit);
}

function getDashboardChatCard(item) {
  const meta = item.unread > 0 ? (item.unread > 99 ? '99+' : item.unread) : (formatRelativeTime(item.timestamp) || item.time || (item.online ? 'on' : ''));
  const icon = item.tipo === 'grupo' ? '#' : initials(item.nome);
  const statusLabel = getAttendanceLabel(item.attendanceStatus);
  return `
    <button class="dashboard-chat-card" type="button" onclick="abrirAtalhoDashboard(this)" data-chat-type="${escapeHtml(item.tipo)}" data-chat-id="${escapeHtml(item.id)}" data-chat-name="${escapeHtml(item.nome)}">
      <span class="dashboard-chat-icon">${escapeHtml(icon)}</span>
      <span>
        <span class="dashboard-chat-name">${item.favorite ? '★ ' : ''}${escapeHtml(item.nome)}</span>
        <span class="dashboard-chat-preview">${statusLabel ? `${escapeHtml(statusLabel)} - ` : ''}${escapeHtml(item.preview)}</span>
      </span>
      <span class="dashboard-chat-meta">${escapeHtml(meta || 'abrir')}</span>
    </button>
  `;
}

function getDashboardStatCard(label, value, filter, extraClass = '') {
  return `
    <button class="welcome-stat-card ${extraClass}" type="button" onclick="aplicarFiltroDashboard('${escapeHtml(filter)}')">
      <strong>${escapeHtml(value)}</strong>
      <span>${label}</span>
    </button>
  `;
}

const DASHBOARD_EMPTY_ICONS = {
  check: '<svg class="dashboard-empty-icon dashboard-empty-icon-ok" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>',
  chat: '<svg class="dashboard-empty-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-4.7 7.6 8.5 8.5 0 0 1-9.8-1.6L3 21l1.6-4.7A8.38 8.38 0 0 1 3 11.5a8.5 8.5 0 0 1 8-8.48V3h.5a8.5 8.5 0 0 1 8.5 8.5Z"/></svg>'
};

function getDashboardListHtml(title, subtitle, items, emptyText, emptyIcon = 'check', panelClass = '') {
  const iconSvg = DASHBOARD_EMPTY_ICONS[emptyIcon] || DASHBOARD_EMPTY_ICONS.check;
  return `
    <section class="dashboard-panel ${panelClass}">
      <div class="dashboard-panel-title">${title}<span>${subtitle}</span></div>
      <div class="dashboard-list">
        ${items.length ? items.map(getDashboardChatCard).join('') : `<div class="dashboard-empty">${iconSvg}<span>${emptyText}</span></div>`}
      </div>
    </section>
  `;
}

// Faixa simples de situação para a central compacta.
function getDashboardQuietBannerHtml() {
  return `
    <div class="dashboard-quiet-banner" role="status">
      ${DASHBOARD_EMPTY_ICONS.check}
      <span>Tudo em dia.</span>
    </div>
  `;
}

function abrirAtalhoDashboard(button) {
  const tipo = button?.dataset?.chatType;
  const id = button?.dataset?.chatId;
  const nome = button?.dataset?.chatName;
  if (!tipo || !id || !nome) return;
  carregarChat(tipo, id, nome);
}

function aplicarFiltroDashboard(filter) {
  setConversationFilter(filter);
  if (window.innerWidth <= 980 && document.body.classList.contains('sidebar-collapsed')) {
    alternarSidebar();
  }
}

function isBrazilCheerDay() {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());
    const dateParts = Object.fromEntries(parts.map((part) => [part.type, part.value]));
    const today = `${dateParts.year}-${dateParts.month}-${dateParts.day}`;
    return today === '2026-06-24';
  } catch (_err) {
    return new Date().toISOString().slice(0, 10) === '2026-06-24';
  }
}

function getBrazilCheerCardHtml() {
  if (!isBrazilCheerDay()) return '';
  return `
    <section class="brazil-cheer-card" aria-label="Torcida pela selecao brasileira">
      <div class="brazil-cheer-visual" aria-hidden="true">
        <div class="brazil-flag">
          <span class="flag-diamond"></span>
          <span class="flag-orb"></span>
          <span class="flag-stripe"></span>
        </div>
        <svg class="soccer-ball" viewBox="0 0 80 80" role="img" aria-hidden="true">
          <circle cx="40" cy="40" r="35" />
          <path d="M40 19l14 10-5 16H31l-5-16 14-10Z" />
          <path d="M26 29l-13 5M54 29l13 5M31 45l-9 13M49 45l9 13M40 19V8M22 58l-8 7M58 58l8 7" />
        </svg>
      </div>
      <div class="brazil-cheer-copy">
        <span class="brazil-cheer-kicker">Hoje &eacute; dia de torcida</span>
        <strong>Estamos na torcida pela Sele&ccedil;&atilde;o Brasileira hoje.</strong>
        <span>Que venha a classifica&ccedil;&atilde;o. Vai, Brasil!</span>
      </div>
    </section>
  `;
}

function getLegacyWelcomeStateHtml() {
  const totalOnline = contatosCache.filter((usuario) => onlineState.has(Number(usuario.id))).length;
  const totalGrupos = gruposCache.length;
  const totalNaoLidas = Object.values(unreadState).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const nomeUsuario = String(usuarioAtual?.nome || '').trim();
  const emailUsuario = String(usuarioAtual?.email || '').trim();
  const firstNameRaw = /^\(?usu[aá]rio/i.test(nomeUsuario)
    ? (emailUsuario.split('@')[0] || 'Admin')
    : (nomeUsuario.split(/\s+/)[0] || emailUsuario.split('@')[0] || 'equipe');
  const firstName = firstNameRaw.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '') || 'equipe';
  const urgentItems = getDashboardChatItems('urgent', 4);
  const unreadItems = getDashboardChatItems('unread', 4);
  return `
    <div class="empty-state welcome-state dashboard-home">
      <div class="dashboard-hero">
        <div class="welcome-logo-card" aria-label="Logo Dias de Castro">
          <svg viewBox="0 0 360 460" role="img" aria-hidden="true">
            <defs>
              <linearGradient id="logoSilverRuntime" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="#f5f7fa" />
                <stop offset=".45" stop-color="#b9bec5" />
                <stop offset="1" stop-color="#eef1f4" />
              </linearGradient>
            </defs>
            <rect width="360" height="460" rx="8" fill="#050505" />
            <path d="M180 28c85 0 154 69 154 154v96c0 85-69 154-154 154S26 363 26 278v-96C26 97 95 28 180 28Z" fill="none" stroke="url(#logoSilverRuntime)" stroke-width="4" />
            <path d="M180 42c77 0 140 63 140 140v96c0 77-63 140-140 140S40 355 40 278v-96C40 105 103 42 180 42Z" fill="none" stroke="url(#logoSilverRuntime)" stroke-width="3" opacity=".95" />
            <text x="180" y="205" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="148" fill="url(#logoSilverRuntime)">D</text>
            <rect x="122" y="236" width="116" height="7" fill="url(#logoSilverRuntime)" />
            <text x="180" y="365" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="142" fill="url(#logoSilverRuntime)">C</text>
          </svg>
        </div>
        <div class="dashboard-title-group">
          <div class="welcome-eyebrow">Painel inicial</div>
          <div class="welcome-title">${getGreeting()}, ${escapeHtml(firstName)}</div>
          <div class="welcome-copy">Um painel rápido para abrir prioridades, acompanhar não lidas e continuar conversas sem procurar demais.</div>
          <div class="dashboard-actions">
            <button class="dashboard-action-btn primary" type="button" onclick="aplicarFiltroDashboard('nao-lidas')">Ver não lidas</button>
            <button class="dashboard-action-btn" type="button" onclick="aplicarFiltroDashboard('pendentes')">Pendentes</button>
            <button class="dashboard-action-btn" type="button" onclick="aplicarFiltroDashboard('urgentes')">Urgentes</button>
            <button class="dashboard-action-btn" type="button" onclick="aplicarFiltroDashboard('online')">Equipe online</button>
            <button class="dashboard-action-btn" type="button" onclick="abrirBuscaGlobal()">Busca global</button>
          </div>
        </div>
      </div>
      ${getBrazilCheerCardHtml()}
      <section class="assistant-promo" aria-label="IA Cartório Dias de Castro em breve">
        <div class="assistant-promo-icon">✦</div>
        <div class="assistant-promo-copy">
          <div class="assistant-promo-title"><span class="assistant-promo-badge">EM BREVE</span> IA Cartório Dias de Castro</div>
          <div class="assistant-promo-text">A área está preparada e será liberada quando a IA for autorizada pelo administrador.</div>
        </div>
        <button class="assistant-promo-btn" type="button" onclick="abrirAssistenteJuridico()">Em breve <span>◷</span></button>
      </section>
      <div class="welcome-stats dashboard-stats">
        <div class="welcome-stat-card ${totalOnline > 0 ? 'is-active' : 'is-zero'}">
          <strong>${totalOnline}</strong>
          <span>online agora</span>
        </div>
        <div class="welcome-stat-card ${totalNaoLidas > 0 ? 'is-active' : 'is-zero'}">
          <strong>${totalNaoLidas}</strong>
          <span>não lidas</span>
        </div>
        <div class="welcome-stat-card">
          <strong>${totalGrupos}</strong>
          <span>grupos</span>
        </div>
        <div class="welcome-stat-card priority ${totalPendentes > 0 ? 'is-active' : 'is-zero'}">
          <strong>${totalPendentes}</strong>
          <span>pendentes</span>
        </div>
        <div class="welcome-stat-card urgent ${totalUrgentes > 0 ? 'is-active' : 'is-zero'}">
          <strong>${totalUrgentes}</strong>
          <span>urgentes</span>
        </div>
      </div>
      <div class="dashboard-grid">
        ${getDashboardListHtml('Urgentes', 'atenção agora', urgentItems, 'Nenhuma conversa urgente.')}
        ${getDashboardListHtml('Não lidas', 'pendências', unreadItems, 'Tudo em dia por aqui.')}
      </div>
    </div>
  `;
}

function getWelcomeStateHtml() {
  const totalOnline = contatosCache.filter((usuario) => onlineState.has(Number(usuario.id))).length;
  const totalGrupos = gruposCache.length;
  const totalNaoLidas = Object.values(unreadState).reduce((sum, value) => sum + (Number(value) || 0), 0);
  const totalPendentes = Object.values(attendanceStatusState).filter((status) => status === 'pendente').length;
  const totalUrgentes = Object.values(attendanceStatusState).filter((status) => status === 'urgente').length;
  const nomeUsuario = String(usuarioAtual?.nome || '').trim();
  const emailUsuario = String(usuarioAtual?.email || '').trim();
  const firstNameRaw = /^\(?usuário/i.test(nomeUsuario)
    ? (emailUsuario.split('@')[0] || 'Admin')
    : (nomeUsuario.split(/\s+/)[0] || emailUsuario.split('@')[0] || 'equipe');
  const firstName = firstNameRaw.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '') || 'equipe';
  const unreadItems = getDashboardChatItems('unread', 4);
  const recentItems = getDashboardChatItems('all', 6);
  const attentionItems = [...getDashboardChatItems('urgent', 4), ...getDashboardChatItems('pending', 4)]
    .filter((item, index, items) => items.findIndex((candidate) => candidate.tipo === item.tipo && Number(candidate.id) === Number(item.id)) === index)
    .slice(0, 4);
  const priorityItems = [...getDashboardChatItems('priority', 4), ...unreadItems]
    .filter((item, index, items) => items.findIndex((candidate) => candidate.tipo === item.tipo && Number(candidate.id) === Number(item.id)) === index)
    .slice(0, 4);
  const iaEmBreve = !ASSISTENTE_JURIDICO_ATIVO;
  const tudoEmDia = attentionItems.length === 0 && priorityItems.length === 0;
  return `
    <div class="empty-state welcome-state dashboard-home">
      <div class="dashboard-split">
        <section class="dashboard-conversations-card">
          <div class="dashboard-hero compact">
            <div class="dashboard-title-group">
              <div class="welcome-eyebrow">VISÃO DE TRABALHO</div>
              <div class="welcome-title">${getGreeting()}, ${escapeHtml(firstName)}</div>
              <div class="welcome-copy">Priorize o que precisa de atenção e retome as conversas recentes.</div>
              <div class="dashboard-actions">
                <button class="dashboard-action-btn primary" type="button" onclick="abrirBuscaGlobal()">Buscar conversas</button>
                <button class="dashboard-action-btn" type="button" onclick="aplicarFiltroDashboard('nao-lidas')">${totalNaoLidas} não lida${totalNaoLidas === 1 ? '' : 's'}</button>
                ${totalPendentes || totalUrgentes ? `<button class="dashboard-action-btn attention" type="button" onclick="aplicarFiltroDashboard('pendentes')">${totalPendentes + totalUrgentes} em atenção</button>` : ''}
              </div>
            </div>
          </div>
          <div class="dashboard-activity-summary" aria-label="Resumo da equipe">
            ${getDashboardStatCard('online agora', totalOnline, 'online', totalOnline > 0 ? 'is-active' : 'is-zero')}
            ${getDashboardStatCard('grupos', totalGrupos, 'grupos', '')}
          </div>
          ${tudoEmDia ? getDashboardQuietBannerHtml() : ''}
          <div class="dashboard-grid dashboard-work-grid ${tudoEmDia ? 'is-clear' : ''}">
            ${getDashboardListHtml('Recentes', 'continuar atendimento', recentItems, 'As conversas recentes aparecerão aqui.', 'chat', 'dashboard-recent-panel')}
            ${!tudoEmDia ? `<div class="dashboard-secondary">
              ${getDashboardListHtml('Para sua atenção', attentionItems.length ? 'prioridades e pendências' : 'nenhuma pendência', attentionItems, 'Nenhuma pendência no momento.')}
              ${getDashboardListHtml('Não lidas e prioridades', priorityItems.length ? 'prioridades marcadas' : 'responder primeiro', priorityItems, 'Tudo em dia por aqui.')}
            </div>` : ''}
          </div>
        </section>
        <aside class="dashboard-assistant-contact compact ${iaEmBreve ? 'is-coming-soon' : ''}" aria-label="IA Cartório Dias de Castro">
          <button type="button" onclick="abrirAssistenteJuridico()" ${iaEmBreve ? 'disabled' : ''}>
            <span class="dashboard-assistant-contact-avatar" aria-hidden="true">✦</span>
            <span class="dashboard-assistant-contact-copy"><strong>${iaEmBreve ? 'IA em preparação' : 'Assistente de trabalho'}</strong></span>
            <span class="dashboard-assistant-contact-open">${iaEmBreve ? 'Em breve' : 'Abrir IA'}</span>
          </button>
          <p>Revise as respostas da IA antes de utilizá-las.</p>
        </aside>
      </div>
    </div>
  `;
}

function renderWelcomeState() {
  atualizarModoTelaInicial();
  document.getElementById('messagesContainer').innerHTML = getWelcomeStateHtml();
  atualizarBotaoTema();
  carregarHistoricoIa();
}

function atualizarPainelInicialSeAberto() {
  if (!tipoChat && !chatIdAtual) renderWelcomeState();
}

function voltarTelaInicial() {
  salvarRascunhoAtual();
  currentChatLoadSeq += 1;
  fecharTemplatePicker(false);
  fecharSugestoesMencao();
  fecharPainelConversa();
  tipoChat = null;
  chatIdAtual = null;
  currentMessageSearch = '';
  currentMessagesCache = [];
  currentMessagesHasMore = false;
  currentMessagesNextBefore = null;
  currentMessagesLoadingOlder = false;
  activeReplyMessageId = null;
  editingMessageId = null;

  document.getElementById('messageSearchInput').value = '';
  document.getElementById('messageInput').value = '';
  document.getElementById('headerTitle').textContent = 'Central de conversas';
  document.getElementById('headerSubtitle').textContent = 'Selecione um grupo ou contato para iniciar';
  document.getElementById('typingIndicator').textContent = '';
  autoResizeComposer();
  atualizarBarraContexto();
  updateHeaderIcon(null);
  updateHeaderStatus();
  renderWorkflowPanel();
  renderPinnedNotice();
  renderPinnedMessageBar();
  atualizarVisibilidadePlantaoPanel();
  atualizarBotaoFavorito();
  renderGrupos();
  renderContatos();
  renderWelcomeState();
  updateBrowserTitle();
}

function abrirChamadorSenha() {
  window.open('/emergencia/index.html', '_blank', 'noopener');
}

function abrirPainelSenhaPublico() {
  window.open('/emergencia/painel.html', '_blank', 'noopener');
}
async function restaurarSessao() {
  try {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (_err) { /* tenta restaurar pelo cookie */ }
    let session = null;
    if (raw) {
      try { session = JSON.parse(raw); } catch (_err) { limparSessao(); }
    }

    let response = null;
    if (session?.token) {
      response = await fetch('/api/session/migrate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: '{}'
      });
    }

    if (!response?.ok) response = await fetch('/api/me');
    if (!response.ok) {
      limparSessao();
      return;
    }

    usuarioAtual = await response.json();
    sessaoAtiva = true;
    salvarSessao();
    aplicarSessaoUsuario();
    conectarSocket();
    await carregarPainelSenha();
    await carregarDadosIniciais();
  } catch (_err) {
    limparSessao();
  }
}

function processarMensagemGrupo(data) {
  const message = normalizeMessage({
    ...data,
    usuarioNome: data.usuarioNome,
    usuarioId: data.usuarioId
  });
  adicionarFigurinhaSalva(message);
  const chatKey = getChatKey('grupo', data.grupoId);
  const isCurrent = tipoChat === 'grupo' && Number(chatIdAtual) === Number(data.grupoId);
  const preview = data.tipo === 'arquivo'
    ? `${data.usuarioNome}: ${getAttachmentKindLabel(data)}: ${data.arquivo_nome_original}`
    : `${data.usuarioNome}: ${data.conteudo}`;

  lastPreviewState[chatKey] = preview;
  lastTimeState[chatKey] = formatTime(data.criado_em || new Date());
  lastTimestampState[chatKey] = toTimestamp(data.criado_em || new Date());

  if (isCurrent) {
    upsertMessageInCache(message, { scrollToBottom: contextPanelMode === 'thread' && Number(message.reply_to_id) === activeThreadRootId ? false : undefined });
    if (Number(data.usuarioId) !== Number(usuarioAtual.id)) {
      if (isAppVisibleAndFocused() && document.getElementById('messagesContainer').scrollHeight - document.getElementById('messagesContainer').scrollTop - document.getElementById('messagesContainer').clientHeight < 100) {
        marcarConversaAtualComoLidaSeVisivel();
      } else {
        unreadState[chatKey] = (unreadState[chatKey] || 0) + 1;
      }
    }
  } else if (Number(data.usuarioId) !== Number(usuarioAtual.id)) {
    unreadState[chatKey] = (unreadState[chatKey] || 0) + 1;
  }

  typingUsers.delete(`grupo-${data.grupoId}`);
  renderTypingSurfaces();
  scheduleSidebarRender({ groups: true });
  updateBrowserTitle();
  atualizarPainelInicialSeAberto();
  if (contextPanelMode === 'thread' && Number(message.reply_to_id) === activeThreadRootId) void carregarThreadPainel();

  const foiMencionado = Array.isArray(message.mencoes_usuario_ids) && message.mencoes_usuario_ids.includes(Number(usuarioAtual.id));
  if (Number(data.usuarioId) !== Number(usuarioAtual.id) && !mutedChats.has(chatKey) && !foiMencionado) {
    mostrarNotificacao(`${data.usuarioNome} enviou ${data.tipo === 'arquivo' ? 'um arquivo' : 'uma mensagem'} no grupo`, 'success');
    tocarSomNotificacao();
    if (!isAppVisibleAndFocused()) mostrarNotificacaoNavegador('Nova mensagem em grupo', {
      body: data.tipo === 'arquivo'
        ? `${data.usuarioNome}: Arquivo ${data.arquivo_nome_original}`
        : `${data.usuarioNome}: ${data.conteudo}`,
      tag: `grupo-${data.grupoId}`
    });
  }
}

function processarMensagemPrivada(data) {
  const message = normalizeMessage({
    ...data,
    usuarioNome: data.remetenteNome,
    usuarioId: data.remetente_id
  });
  adicionarFigurinhaSalva(message);
  const chatKey = getChatKey('privado', data.remetente_id);
  const isCurrent = tipoChat === 'privado' && Number(chatIdAtual) === Number(data.remetente_id);
  const preview = data.tipo === 'arquivo'
    ? `${data.remetenteNome}: ${getAttachmentKindLabel(data)}: ${data.arquivo_nome_original}`
    : `${data.remetenteNome}: ${data.conteudo}`;

  lastPreviewState[chatKey] = preview;
  lastTimeState[chatKey] = formatTime(data.criado_em || new Date());
  lastTimestampState[chatKey] = toTimestamp(data.criado_em || new Date());

  if (isCurrent) {
    upsertMessageInCache(message, { scrollToBottom: contextPanelMode === 'thread' && Number(message.reply_to_id) === activeThreadRootId ? false : undefined });

    if (isAppVisibleAndFocused() && document.getElementById('messagesContainer').scrollHeight - document.getElementById('messagesContainer').scrollTop - document.getElementById('messagesContainer').clientHeight < 100) {
      marcarConversaAtualComoLidaSeVisivel();
    } else {
      unreadState[chatKey] = (unreadState[chatKey] || 0) + 1;
    }
  } else {
    unreadState[chatKey] = (unreadState[chatKey] || 0) + 1;
  }

  typingUsers.delete(`privado-${data.remetente_id}`);
  renderTypingSurfaces();
  scheduleSidebarRender({ contacts: true });
  updateBrowserTitle();
  atualizarPainelInicialSeAberto();
  if (contextPanelMode === 'thread' && Number(message.reply_to_id) === activeThreadRootId) void carregarThreadPainel();

  if (!mutedChats.has(chatKey)) {
    mostrarNotificacao(`${data.remetenteNome} enviou ${data.tipo === 'arquivo' ? 'um arquivo' : 'uma mensagem privada'}`, 'success');
    tocarSomNotificacao();

  if (!isAppVisibleAndFocused()) mostrarNotificacaoNavegador('Nova mensagem privada', {
    body: data.tipo === 'arquivo'
      ? `${data.remetenteNome}: Arquivo ${data.arquivo_nome_original}`
      : `${data.remetenteNome}: ${data.conteudo}`,
    tag: `privado-${data.remetente_id}`
  });
  }
}

async function fazerLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const senha = document.getElementById('loginSenha').value;

  if (!email) {
    mostrarErro('Informe seu e-mail.');
    document.getElementById('loginEmail').focus();
    return;
  }

  if (!document.getElementById('loginEmail').checkValidity()) {
    mostrarErro('Informe um e-mail válido.');
    document.getElementById('loginEmail').focus();
    return;
  }

  if (!senha) {
    mostrarErro('Informe sua senha.');
    document.getElementById('loginSenha').focus();
    return;
  }

  try {
    const response = await fetch('/api/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, senha })
    });

    const data = await response.json();

    if (!response.ok) {
      mostrarErro(data.erro || 'Erro ao fazer login');
      return;
    }

    sessaoAtiva = true;
    usuarioAtual = data.usuario;

    salvarSessao();
    aplicarSessaoUsuario();

    conectarSocket();
    await carregarPainelSenha();
    await carregarDadosIniciais();
  } catch (err) {
    mostrarErro('Erro na conexão: ' + err.message);
  }
}

function alternarVisibilidadeSenha() {
  const input = document.getElementById('loginSenha');
  const button = document.getElementById('loginPasswordToggle');
  if (!input || !button) return;
  const mostrar = input.type === 'password';
  input.type = mostrar ? 'text' : 'password';
  button.textContent = mostrar ? 'Ocultar' : 'Mostrar';
  button.setAttribute('aria-pressed', String(mostrar));
  button.setAttribute('aria-label', mostrar ? 'Ocultar senha' : 'Mostrar senha');
}

function limparErroLogin() {
  const target = document.getElementById('loginError');
  if (target) target.textContent = '';
}

document.getElementById('loginForm')?.addEventListener('submit', (event) => {
  event.preventDefault();
  fazerLogin();
});
document.getElementById('loginEmail')?.addEventListener('input', limparErroLogin);
document.getElementById('loginSenha')?.addEventListener('input', limparErroLogin);

function conectarSocket() {
  socket = io();

  socket.on('connect', () => {
    mostrarStatusConexao(false);
    socket.emit('conectar-usuario', usuarioAtual.id);
    signalUserActivity(true);

    // Em reconexoes (queda de rede, proxy do Railway derrubando conexao ociosa),
    // recarrega contatos/grupos/presenca e a conversa aberta para trazer o que
    // chegou durante a queda. So recarregar a conversa aberta nao bastava: a
    // lista lateral (quem esta online, quem da pra chamar) ficava presa no
    // estado de antes da queda e so se atualizava com F5 na pagina.
    if (jaConectouSocket) {
      carregarDadosIniciais();
      if (chatIdAtual != null && tipoChat) {
        carregarChat(tipoChat, chatIdAtual, nomeChatAtual);
      }
    }
    jaConectouSocket = true;
  });

  socket.on('disconnect', () => {
    mostrarStatusConexao(true);
  });

  socket.on('presenca-atualizada', (data) => {
    onlineState = new Set((data.online || []).map(Number));
    userStatusState = data.status || userStatusState || {};
    lastSeenState = data.ultimoVisto || lastSeenState || {};
    contatosCache = contatosCache.map((contato) => ({
      ...contato,
      ultimo_visto_em: lastSeenState[Number(contato.id)] || contato.ultimo_visto_em || null
    }));
    scheduleSidebarRender({ contacts: true });
    updateHeaderIcon(tipoChat, nomeChatAtual);
    updateHeaderStatus();
    atualizarPainelInicialSeAberto();
  });

  socket.on('atividade-usuario-atualizada', (data) => {
    const usuarioId = Number(data?.usuarioId);
    if (!usuarioId || !data?.ultimoVistoEm) return;
    lastSeenState[usuarioId] = data.ultimoVistoEm;
    contatosCache = contatosCache.map((contato) => (
      Number(contato.id) === usuarioId
        ? { ...contato, ultimo_visto_em: data.ultimoVistoEm }
        : contato
    ));
    if (tipoChat === 'privado' && Number(chatIdAtual) === usuarioId) updateHeaderStatus();
  });

  socket.on('painel-senhas-atualizado', (data) => {
    painelSenhaState = data || {};
    renderPainelSenha();
  });

  socket.on('backup-restaurado', async () => {
    await carregarDadosIniciais();
    if (!document.getElementById('adminModal').classList.contains('active')) return;
    await carregarBackupsAdmin();
  });

  socket.on('backup-automatico-criado', async () => {
    if (!document.getElementById('adminModal').classList.contains('active')) return;
    await carregarBackupsAdmin();
    await carregarAgendamentoBackupAdmin();
  });

  socket.on('backup-agendamento-atualizado', async () => {
    if (!document.getElementById('adminModal').classList.contains('active')) return;
    await carregarAgendamentoBackupAdmin();
  });

  socket.on('grupo-aviso-atualizado', (data) => {
    gruposCache = gruposCache.map((grupo) => (
      Number(grupo.id) === Number(data.grupoId)
        ? { ...grupo, aviso_fixado: data.aviso || '' }
        : grupo
    ));
    renderPinnedNotice();
    renderAvisosGrupoAdmin();
    if (tipoChat === 'grupo' && Number(chatIdAtual) === Number(data.grupoId)) {
      mostrarNotificacao(data.aviso ? 'Aviso do grupo atualizado' : 'Aviso do grupo removido', 'info');
    }
  });

  socket.on('grupos-atualizados', async () => {
    await carregarGrupos();
    if (tipoChat === 'grupo' && !gruposCache.some((grupo) => Number(grupo.id) === Number(chatIdAtual))) {
      voltarTelaInicial();
      mostrarNotificacao('Seu acesso a este espaço foi atualizado.', 'info');
    }
  });

  socket.on('plantao-escala-atualizada', (data) => {
    normalizarPlantaoState(data);
    renderPlantaoPanel();
  });

  socket.on('usuario-digitando', (data) => {
    if (Number(data.usuarioId) === Number(usuarioAtual.id)) return;
    typingUsers.set(`${data.tipo}-${data.chatId}`, data.usuarioNome);
    renderTypingSurfaces();
  });

  socket.on('usuario-parou-digitacao', (data) => {
    typingUsers.delete(`${data.tipo}-${data.chatId}`);
    renderTypingSurfaces();
  });

  socket.on('nova-mensagem-grupo', (data) => {
    processarMensagemGrupo(data);
  });

  socket.on('nova-mensagem-privada', (data) => {
    processarMensagemPrivada(data);
  });

  socket.on('mencao-recebida', (data) => {
    registrarMencaoInbox(data);
    if (!mutedChats.has(getChatKey(data?.tipoChat || 'grupo', data?.chatId))) {
      mostrarNotificacao(data?.title || 'Você foi mencionado', 'info');
      tocarSomNotificacao();
      mostrarNotificacaoNavegador(data?.title || 'Você foi mencionado', {
        body: data?.body || 'Abra o chat para ver a mensagem.',
        tag: `mencao-${data?.tipoChat || 'chat'}-${data?.chatId || 'atual'}`
      });
    }
    if (data?.tipoChat === 'grupo') {
      unreadState[getChatKey('grupo', data.chatId)] = Math.max(Number(unreadState[getChatKey('grupo', data.chatId)] || 0), 1);
      scheduleSidebarRender({ groups: true });
      updateBrowserTitle();
    }
  });

  socket.on('novo-arquivo-grupo', (data) => {
    processarMensagemGrupo(data);
  });

  socket.on('novo-arquivo-privado', (data) => {
    processarMensagemPrivada(data);
  });
  socket.on('mensagem-enviada-confirmacao', (data) => {
    const chatKey = getChatKey('privado', data.destinatario_id);
    lastPreviewState[chatKey] = `Voce: ${data.conteudo}`;
    lastTimeState[chatKey] = formatTime(data.criado_em || new Date());
    lastTimestampState[chatKey] = toTimestamp(data.criado_em || new Date());
    if (tipoChat === 'privado' && Number(chatIdAtual) === Number(data.destinatario_id)) {
      replaceTemporaryMessage(data.client_temp_id, {
        ...data,
        usuarioNome: usuarioAtual.nome,
        usuarioId: usuarioAtual.id
      }, { scrollToBottom: !(contextPanelMode === 'thread' && Number(data.reply_to_id) === activeThreadRootId) });
      if (contextPanelMode === 'thread' && Number(data.reply_to_id) === activeThreadRootId) void carregarThreadPainel();
    }
    scheduleSidebarRender({ contacts: true });
  });

  socket.on('arquivo-enviado-confirmacao', (data) => {
    const chatKey = getChatKey('privado', data.destinatario_id);
    lastPreviewState[chatKey] = `Voce: ${getAttachmentKindLabel(data)}: ${data.arquivo_nome_original}`;
    lastTimeState[chatKey] = formatTime(data.criado_em || new Date());
    lastTimestampState[chatKey] = toTimestamp(data.criado_em || new Date());
    scheduleSidebarRender({ contacts: true });
  });

  socket.on('mensagem-excluida', async (data) => {
    const chatCorreto = data.tipoChat === 'grupo'
      ? (tipoChat === 'grupo' && Number(chatIdAtual) === Number(data.grupoId))
      : (tipoChat === 'privado' && Number(chatIdAtual) === Number(data.remetenteId === usuarioAtual.id ? data.destinatarioId : data.remetenteId));

    if (chatCorreto) {
      await atualizarChatAposExclusao(data);
    } else if (data.tipoChat === 'grupo') {
      await carregarGrupos();
    } else {
      await carregarResumoConversas();
      await carregarContatos();
    }
  });

  socket.on('mensagens-lidas', (data) => {
    if (tipoChat === 'privado' && Number(chatIdAtual) === Number(data.destinatarioId)) {
      marcarMensagensComoLidasNaTela(Number(data.remetenteId));
    }
  });

  socket.on('mensagens-entregues', (data) => {
    if (tipoChat === 'privado' && Number(chatIdAtual) === Number(data.destinatarioId)) {
      marcarMensagensComoEntreguesNaTela();
    }
  });

  socket.on('mensagem-atualizada', (data) => {
    const chatCorreto = data.tipoChat === 'grupo'
      ? (tipoChat === 'grupo' && Number(chatIdAtual) === Number(data.grupoId))
      : (tipoChat === 'privado' && [Number(data.remetenteId), Number(data.destinatarioId)].includes(Number(chatIdAtual)));

    if (chatCorreto && data.message) {
      upsertMessageInCache({
        ...data.message,
        usuarioNome: data.message.usuario_nome,
        usuarioId: data.message.usuario_id,
        showReactionPicker: false
      }, { scrollToBottom: false });
      if (contextPanelMode === 'thread' && (Number(data.message.id) === activeThreadRootId || Number(data.message.reply_to_id) === activeThreadRootId)) void carregarThreadPainel();
    }

    if (data.tipoChat === 'grupo') {
      carregarGrupos();
    } else {
      carregarResumoConversas();
      carregarContatos();
    }
  });

  socket.on('workflow-conversa-atualizado', (data) => {
    if (!data?.key) return;
    if (data.tipoEvento === 'etiquetas') {
      conversationTagsState[data.key] = Array.isArray(data.etiquetas) ? data.etiquetas : [];
    } else if (data.tipoEvento === 'notas') {
      conversationNotesCountState[data.key] = Number(data.notasCount || 0);
      delete conversationNotesCache[data.key];
      if (data.key === getCurrentChatKey() && !document.getElementById('conversationNotesPanel')?.classList.contains('hidden')) {
        carregarNotasAtual();
      }
    } else if (data.tipoEvento === 'responsavel') {
      if (data.responsavel) conversationAssigneeState[data.key] = data.responsavel;
      else delete conversationAssigneeState[data.key];
    } else {
      if (data.status) attendanceStatusState[data.key] = data.status;
      else delete attendanceStatusState[data.key];
      salvarStatusAtendimento();
    }
    atualizarBotaoFavorito();
    updateHeaderStatus();
    renderWorkflowPanel();
    scheduleSidebarRender({ groups: true, contacts: true });
    atualizarPainelInicialSeAberto();
  });

  socket.on('mensagem-prioridade-atualizada', (data) => {
    const key = getMessagePriorityKey(data?.messageId);
    if (!key) return;
    if (data.highlighted) priorityMessages.add(key);
    else priorityMessages.delete(key);
    salvarMensagensPrioritarias();
    renderMessages();
  });

  socket.on('mensagem-fixada-atualizada', (data) => {
    if (!data?.key || !data?.messageId) return;
    setPinnedMessageLocal(data.key, {
      messageId: Number(data.messageId),
      usuarioNome: data.usuarioNome || 'Usuario',
      texto: data.texto || 'Mensagem',
      tipo: data.tipo || 'texto',
      fixadoEm: data.fixadoEm || null
    }, Boolean(data.pinned));
    renderPinnedMessageBar();
    renderMessages();
  });
}

function isGrupoPlantaoSelecionado() {
  if (tipoChat !== 'grupo' || !chatIdAtual) return false;
  const grupo = gruposCache.find((item) => Number(item.id) === Number(chatIdAtual));
  return String(grupo?.nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim() === 'plantao';
}

function getPlantaoEscreventeNome(escreventeId) {
  const escrevente = plantaoState.escreventes.find((item) => Number(item.id) === Number(escreventeId));
  return escrevente?.nome || 'Sem escrevente';
}

function getPlantaoColor(escreventeId) {
  const palette = [
    { bg: '#fee2e2', border: '#fca5a5', text: '#7f1d1d' },
    { bg: '#dcfce7', border: '#86efac', text: '#14532d' },
    { bg: '#dbeafe', border: '#93c5fd', text: '#1e3a8a' },
    { bg: '#fef3c7', border: '#fbbf24', text: '#78350f' },
    { bg: '#ede9fe', border: '#c4b5fd', text: '#4c1d95' },
    { bg: '#cffafe', border: '#67e8f9', text: '#164e63' }
  ];
  const index = Math.max(0, plantaoState.escreventes.findIndex((item) => Number(item.id) === Number(escreventeId)));
  return palette[index % palette.length];
}

function getPlantaoColorStyle(escreventeId, conflito = false) {
  if (conflito) return '';
  const color = getPlantaoColor(escreventeId);
  return `style="--plantao-bg:${color.bg};--plantao-border:${color.border};--plantao-text:${color.text};"`;
}

function addDaysToDateInput(value, days) {
  const [year, month, day] = String(value || '').split('-').map(Number);
  if (!year || !month || !day) return '';
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  const nextYear = date.getFullYear();
  const nextMonth = String(date.getMonth() + 1).padStart(2, '0');
  const nextDay = String(date.getDate()).padStart(2, '0');
  return `${nextYear}-${nextMonth}-${nextDay}`;
}

function getPlantaoEscalaPeriodos() {
  const ordenadas = [...plantaoState.escalas].sort((a, b) => String(a.data).localeCompare(String(b.data)));
  return ordenadas.reduce((periodos, item) => {
    const anterior = periodos[periodos.length - 1];
    const mesmaPessoa = anterior && Number(anterior.escreventeId) === Number(item.escreventeId);
    const mesmoConflito = anterior && Boolean(anterior.conflito) === Boolean(item.conflito);
    const mesmaObservacao = anterior && String(anterior.observacao || '') === String(item.observacao || '');
    const diaSeguinte = anterior && addDaysToDateInput(anterior.fim, 1) === item.data;

    if (mesmaPessoa && mesmoConflito && mesmaObservacao && diaSeguinte) {
      anterior.fim = item.data;
      return periodos;
    }

    periodos.push({
      inicio: item.data,
      fim: item.data,
      escreventeId: item.escreventeId,
      conflito: Boolean(item.conflito),
      observacao: item.observacao || ''
    });
    return periodos;
  }, []);
}

function getPlantaoPeriodoKey(inicio, fim) {
  return `${String(inicio || '')}|${String(fim || '')}`;
}

function normalizarPlantaoState(data) {
  plantaoState = {
    escreventes: Array.isArray(data?.escreventes) ? data.escreventes : [],
    ferias: Array.isArray(data?.ferias) ? data.ferias : [],
    escalas: Array.isArray(data?.escalas) ? data.escalas : []
  };
}

async function carregarEscalaPlantao() {
  if (!sessaoAtiva) return;
  try {
    const response = await fetch('/api/plantao/escala', { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao carregar escala');
    normalizarPlantaoState(data);
    renderPlantaoPanel();
  } catch (err) {
    mostrarNotificacao('Erro na escala de plantao: ' + err.message, 'error');
  }
}

function atualizarVisibilidadePlantaoPanel() {
  const panel = document.getElementById('plantaoPanel');
  if (!panel) return;
  const visible = isGrupoPlantaoSelecionado();
  const mainContent = panel.closest('.main-content');
  if (mainContent) mainContent.classList.toggle('plantao-mode', visible);
  panel.classList.toggle('hidden', !visible);
  if (visible) {
    prepararCamposPlantao();
    carregarEscalaPlantao();
  }
}

function prepararCamposPlantao() {
  const hoje = getTodayDateInput();
  const feriasInicio = document.getElementById('plantaoFeriasInicio');
  const feriasFim = document.getElementById('plantaoFeriasFim');
  const escalaInicio = document.getElementById('plantaoEscalaInicio');
  const escalaFim = document.getElementById('plantaoEscalaFim');
  const periodoInicio = document.getElementById('plantaoPeriodoInicio');
  const periodoFim = document.getElementById('plantaoPeriodoFim');
  if (feriasInicio && !feriasInicio.value) feriasInicio.value = hoje;
  if (feriasFim && !feriasFim.value) feriasFim.value = hoje;
  if (escalaInicio && !escalaInicio.value) escalaInicio.value = hoje;
  if (escalaFim && !escalaFim.value) escalaFim.value = hoje;
  if (periodoInicio && !periodoInicio.value) periodoInicio.value = hoje;
  if (periodoFim && !periodoFim.value) periodoFim.value = addDaysToDateInput(hoje, 6);
}

function alternarPlantaoPanel() {
  plantaoCollapsed = !plantaoCollapsed;
  renderPlantaoPanel();
}

function alternarAbaPlantao(tab) {
  if (!['escala', 'equipe'].includes(tab)) return;
  plantaoActiveTab = tab;
  const entries = [
    ['escala', 'plantaoTabEscala', 'plantaoEscalaTab'],
    ['equipe', 'plantaoTabEquipe', 'plantaoEquipeTab']
  ];
  entries.forEach(([key, buttonId, panelId]) => {
    const active = key === plantaoActiveTab;
    const button = document.getElementById(buttonId);
    const panel = document.getElementById(panelId);
    button?.classList.toggle('active', active);
    button?.setAttribute('aria-selected', String(active));
    panel?.classList.toggle('hidden', !active);
    if (panel) panel.hidden = !active;
  });
}

function renderPlantaoPanel() {
  const panel = document.getElementById('plantaoPanel');
  if (!panel) return;
  const body = document.getElementById('plantaoBody');
  const icon = document.getElementById('plantaoToggleIcon');
  const toggle = panel.querySelector('.plantao-icon-btn');
  if (body) body.classList.toggle('hidden', plantaoCollapsed);
  if (icon) icon.textContent = plantaoCollapsed ? '+' : '-';
  if (toggle) {
    toggle.setAttribute('aria-expanded', String(!plantaoCollapsed));
    toggle.title = plantaoCollapsed ? 'Expandir escala' : 'Recolher escala';
    toggle.setAttribute('aria-label', toggle.title);
  }
  alternarAbaPlantao(plantaoActiveTab);

  const escreventesList = document.getElementById('plantaoEscreventesList');
  const feriasList = document.getElementById('plantaoFeriasList');
  const feriasSelect = document.getElementById('plantaoFeriasEscrevente');
  const periodoSelect = document.getElementById('plantaoPeriodoEscrevente');
  const escalaList = document.getElementById('plantaoEscalaList');
  const resumo = document.getElementById('plantaoResumo');

  const escreventeOptions = plantaoState.escreventes.length
    ? plantaoState.escreventes.map((item) => `<option value="${Number(item.id)}">${escapeHtml(item.nome)}</option>`).join('')
    : '<option value="">Cadastre um escrevente</option>';
  if (feriasSelect) feriasSelect.innerHTML = escreventeOptions;
  if (periodoSelect) {
    const currentValue = periodoSelect.value;
    periodoSelect.innerHTML = escreventeOptions;
    if (currentValue) periodoSelect.value = currentValue;
  }

  if (escreventesList) {
    escreventesList.innerHTML = plantaoState.escreventes.length
      ? plantaoState.escreventes.map((item) => `
        <div class="plantao-row plantao-person-row" ${getPlantaoColorStyle(item.id)}>
          <span class="plantao-color-dot"></span>
          <span>${escapeHtml(item.nome)}</span>
          <button type="button" onclick="removerEscreventePlantao(${Number(item.id)})" title="Remover escrevente" aria-label="Remover escrevente">x</button>
        </div>
      `).join('')
      : '<div class="plantao-empty">Nenhum escrevente cadastrado.</div>';
  }

  if (feriasList) {
    feriasList.innerHTML = plantaoState.ferias.length
      ? [...plantaoState.ferias].sort((a, b) => String(a.inicio).localeCompare(String(b.inicio))).map((item) => `
        <div class="plantao-row">
          <span>${escapeHtml(getPlantaoEscreventeNome(item.escreventeId))}</span>
          <small>${formatDateOnlyBr(item.inicio)} a ${formatDateOnlyBr(item.fim)}</small>
          <button type="button" onclick="removerFeriasPlantao(${Number(item.id)})" title="Remover ferias" aria-label="Remover ferias">x</button>
        </div>
      `).join('')
      : '<div class="plantao-empty">Nenhum periodo de ferias cadastrado.</div>';
  }

  const conflitos = plantaoState.escalas.filter((item) => item.conflito).length;
  const periodosCount = getPlantaoEscalaPeriodos().length;
  if (resumo) {
    resumo.innerHTML = `
      <span><strong>${periodosCount}</strong> ${periodosCount === 1 ? 'período' : 'períodos'}</span>
      <span><strong>${plantaoState.escreventes.length}</strong> ${plantaoState.escreventes.length === 1 ? 'escrevente' : 'escreventes'}</span>
      <span class="${conflitos ? 'plantao-conflict-text' : ''}"><strong>${conflitos}</strong> ${conflitos === 1 ? 'conflito' : 'conflitos'}</span>
    `;
  }

  if (escalaList) {
    const periodos = getPlantaoEscalaPeriodos();
    escalaList.innerHTML = periodos.length
      ? periodos.map((item) => {
        const periodoKey = getPlantaoPeriodoKey(item.inicio, item.fim);
        const isEditing = plantaoEditingPeriodoKey === periodoKey;
        const editOptions = plantaoState.escreventes.length
          ? plantaoState.escreventes.map((escrevente) => `
            <option value="${Number(escrevente.id)}" ${Number(escrevente.id) === Number(item.escreventeId) ? 'selected' : ''}>${escapeHtml(escrevente.nome)}</option>
          `).join('')
          : '<option value="">Cadastre um escrevente</option>';
        return `
        <div class="plantao-scale-row ${item.conflito ? 'conflict' : ''}" ${getPlantaoColorStyle(item.escreventeId, item.conflito)}>
          <div class="plantao-scale-main">
            <strong>${formatDateOnlyBr(item.inicio)} a ${formatDateOnlyBr(item.fim)}</strong>
            <span class="plantao-scale-name">${item.conflito ? 'Conflito de férias' : escapeHtml(getPlantaoEscreventeNome(item.escreventeId))}</span>
          </div>
          <div class="plantao-scale-actions">
            <button class="plantao-scale-edit" type="button" onclick="editarPeriodoEscalaPlantao('${escapeHtml(item.inicio)}','${escapeHtml(item.fim)}')" title="Editar periodo e escrevente" aria-label="Editar periodo e escrevente">Editar</button>
            <button class="plantao-scale-delete" type="button" onclick="excluirPeriodoEscalaPlantao('${escapeHtml(item.inicio)}','${escapeHtml(item.fim)}')" title="Excluir este periodo" aria-label="Excluir este periodo">x</button>
          </div>
          ${isEditing ? `
            <div class="plantao-period-edit">
              <select class="field" id="plantaoEditPeriodoSelect">
                ${editOptions}
              </select>
              <label class="plantao-date-edit">
                <span>Inicio</span>
                <input class="field" id="plantaoEditPeriodoInicio" type="date" value="${escapeHtml(item.inicio)}" />
              </label>
              <label class="plantao-date-edit">
                <span>Fim</span>
                <input class="field" id="plantaoEditPeriodoFim" type="date" value="${escapeHtml(item.fim)}" />
              </label>
              <button class="btn btn-primary plantao-edit-save" type="button" onclick="salvarEdicaoPeriodoEscalaPlantao('${escapeHtml(item.inicio)}','${escapeHtml(item.fim)}')">Salvar</button>
              <button class="btn btn-secondary plantao-edit-cancel" type="button" onclick="cancelarEdicaoPeriodoEscalaPlantao()">Cancelar</button>
            </div>
          ` : ''}
          ${item.observacao ? `<small>${escapeHtml(item.observacao)}</small>` : ''}
        </div>
      `;
      }).join('')
      : '<div class="plantao-empty">Gere a escala para visualizar os plantoes.</div>';
  }
}

async function salvarPlantaoViaApi(url, options, successMessage) {
  try {
    const response = await fetch(url, {
      ...options,
      headers: authHeaders({ 'Content-Type': 'application/json', ...(options?.headers || {}) })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao salvar escala');
    normalizarPlantaoState(data);
    renderPlantaoPanel();
    if (successMessage) mostrarNotificacao(successMessage, 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

async function adicionarEscreventePlantao() {
  const input = document.getElementById('plantaoNomeInput');
  const nome = input.value.trim();
  if (!nome) {
    mostrarNotificacao('Informe o nome do escrevente', 'warning');
    return;
  }
  await salvarPlantaoViaApi('/api/plantao/escreventes', {
    method: 'POST',
    body: JSON.stringify({ nome })
  }, 'Escrevente cadastrado');
  input.value = '';
}

async function removerEscreventePlantao(escreventeId) {
  if (!confirm('Remover este escrevente, suas ferias e escalas futuras?')) return;
  await salvarPlantaoViaApi(`/api/plantao/escreventes/${Number(escreventeId)}`, { method: 'DELETE' }, 'Escrevente removido');
}

async function adicionarFeriasPlantao() {
  const escreventeId = Number(document.getElementById('plantaoFeriasEscrevente').value);
  const inicio = document.getElementById('plantaoFeriasInicio').value;
  const fim = document.getElementById('plantaoFeriasFim').value;
  await salvarPlantaoViaApi('/api/plantao/ferias', {
    method: 'POST',
    body: JSON.stringify({ escreventeId, inicio, fim })
  }, 'Ferias adicionadas');
}

async function removerFeriasPlantao(feriasId) {
  await salvarPlantaoViaApi(`/api/plantao/ferias/${Number(feriasId)}`, { method: 'DELETE' }, 'Ferias removidas');
}

async function gerarEscalaPlantao() {
  const inicio = document.getElementById('plantaoEscalaInicio').value;
  const fim = document.getElementById('plantaoEscalaFim').value;
  await salvarPlantaoViaApi('/api/plantao/gerar-escala', {
    method: 'POST',
    body: JSON.stringify({ inicio, fim })
  }, 'Escala gerada');
}

async function cadastrarPeriodoPlantao() {
  const escreventeId = Number(document.getElementById('plantaoPeriodoEscrevente').value);
  const inicio = document.getElementById('plantaoPeriodoInicio').value;
  const fim = document.getElementById('plantaoPeriodoFim').value;
  await salvarPlantaoViaApi('/api/plantao/escala-periodo', {
    method: 'POST',
    body: JSON.stringify({ escreventeId, inicio, fim })
  }, 'Periodo cadastrado');
}

function editarPeriodoEscalaPlantao(inicio, fim) {
  plantaoEditingPeriodoKey = getPlantaoPeriodoKey(inicio, fim);
  renderPlantaoPanel();
}

function cancelarEdicaoPeriodoEscalaPlantao() {
  plantaoEditingPeriodoKey = '';
  renderPlantaoPanel();
}

async function salvarEdicaoPeriodoEscalaPlantao(inicio, fim) {
  const select = document.getElementById('plantaoEditPeriodoSelect');
  const escreventeId = Number(select?.value);
  const novoInicio = document.getElementById('plantaoEditPeriodoInicio')?.value;
  const novoFim = document.getElementById('plantaoEditPeriodoFim')?.value;
  if (!escreventeId) {
    mostrarNotificacao('Selecione um escrevente para este periodo', 'warning');
    return;
  }
  if (!novoInicio || !novoFim || novoInicio > novoFim) {
    mostrarNotificacao('Informe um periodo valido', 'warning');
    return;
  }
  plantaoEditingPeriodoKey = '';
  await salvarPlantaoViaApi('/api/plantao/escala-periodo', {
    method: 'POST',
    body: JSON.stringify({ escreventeId, originalInicio: inicio, originalFim: fim, inicio: novoInicio, fim: novoFim })
  }, 'Periodo atualizado');
}

async function excluirEscalaPlantao() {
  if (!plantaoState.escalas.length) {
    mostrarNotificacao('Nao ha escala para excluir', 'info');
    return;
  }
  if (!confirm('Excluir toda a escala atual? Os escreventes e ferias cadastrados serao mantidos.')) return;
  await salvarPlantaoViaApi('/api/plantao/escala', { method: 'DELETE' }, 'Escala excluida');
}

async function excluirPeriodoEscalaPlantao(inicio, fim) {
  if (!confirm(`Excluir a escala de ${formatDateOnlyBr(inicio)} a ${formatDateOnlyBr(fim)}?`)) return;
  await salvarPlantaoViaApi('/api/plantao/escala-periodo', {
    method: 'DELETE',
    body: JSON.stringify({ inicio, fim })
  }, 'Periodo excluido');
}

async function carregarGrupos() {
  try {
    const response = await fetch('/api/grupos', { headers: authHeaders(), credentials: 'same-origin' });
    if (!response.ok) throw new Error('Falha ao carregar grupos');
    gruposCache = await response.json();
    if (!Array.isArray(gruposCache)) gruposCache = [];
    gruposCache.forEach((grupo) => {
      const key = getChatKey('grupo', grupo.id);
      unreadState[key] = Number(grupo.naoLidas || 0);
      lastPreviewState[key] = grupo.ultimaMensagem || '';
      lastTimeState[key] = grupo.criado_em ? formatTime(grupo.criado_em) : '';
      lastTimestampState[key] = grupo.criado_em ? toTimestamp(grupo.criado_em) : 0;
    });
    renderGrupos();
    renderPinnedNotice();
    renderAvisosGrupoAdmin();
    atualizarVisibilidadePlantaoPanel();
    atualizarPainelInicialSeAberto();
  } catch (err) {
    console.error(err);
    renderGrupos();
    renderPinnedNotice();
    renderAvisosGrupoAdmin();
    atualizarVisibilidadePlantaoPanel();
  atualizarPainelInicialSeAberto();
  atualizarBadgeOperacional();
}
}

async function carregarContatos() {
  try {
    const response = await fetch('/api/usuarios', { headers: authHeaders(), credentials: 'same-origin' });
    if (!response.ok) throw new Error('Falha ao carregar contatos');
    contatosCache = await response.json();
    if (!Array.isArray(contatosCache)) contatosCache = [];
    contatosCache = contatosCache.filter(u => Number(u.id) !== Number(usuarioAtual.id));
    contatosCache.forEach((contato) => {
      lastSeenState[Number(contato.id)] = contato.ultimo_visto_em || null;
    });
    renderContatos();
    atualizarPainelInicialSeAberto();
  } catch (err) {
    console.error(err);
    renderContatos();
  atualizarPainelInicialSeAberto();
  atualizarBadgeOperacional();
}
}

async function carregarResumoConversas() {
  try {
    const response = await fetch('/api/conversas/privadas/resumo', { headers: authHeaders() });
    if (!response.ok) return;
    const resumo = await response.json();
    if (!Array.isArray(resumo)) return;

    resumo.forEach(item => {
      const key = getChatKey('privado', item.usuarioId);
      unreadState[key] = item.naoLidas || 0;
      lastPreviewState[key] = item.ultimaMensagem || '';
      lastTimeState[key] = item.criado_em ? formatTime(item.criado_em) : '';
      lastTimestampState[key] = item.criado_em ? toTimestamp(item.criado_em) : 0;
    });

    renderContatos();
    updateBrowserTitle();
    atualizarPainelInicialSeAberto();
  } catch (err) {
    console.error(err);
  }
}

function renderGrupos() {
  const gruposList = document.getElementById('gruposList');
  gruposList.innerHTML = '';
  renderSidebarInbox();

  const visiveis = sortByRecent(gruposCache, 'grupo').filter((grupo) => {
    const key = getChatKey('grupo', grupo.id);
    const unread = unreadState[key] || 0;
    if (!conversationMatchesFilter(key, { tipo: 'grupo', unread })) return false;
    return chatMatchesSearch([grupo.nome, grupo.descricao], key);
  });

  const renderSection = (list, items, label) => {
    if (!items.length) {
      list.innerHTML = `<div class="empty-list"><span>${conversationSearchTerm ? `Nenhum ${label} encontrado` : `Sem ${label} para mostrar`}</span></div>`;
      return;
    }
    items.forEach((grupo) => {
    const key = getChatKey('grupo', grupo.id);
    const unread = unreadState[key] || 0;
    const typingPreviewHtml = getTypingPreviewHtml('grupo', grupo.id);
    const isPriority = priorityChats.has(key);
    const isFavorite = favoriteChats.has(key);
    const attendanceStatus = getAttendanceStatus(key);

    const item = document.createElement('button');
    item.type = 'button';
    item.className = `chat-item ${tipoChat === 'grupo' && Number(chatIdAtual) === Number(grupo.id) ? 'active' : ''} ${unread > 0 ? 'unread' : ''} ${isPriority ? 'priority' : ''} ${attendanceStatus ? `attendance-${attendanceStatus}` : ''}`;
    const isChannel = grupo.tipo === 'canal';
    const icon = isChannel ? (grupo.visibilidade === 'privado' ? '🔒' : '#') : '◈';
    item.innerHTML = `
      <div class="chat-icon group ${isChannel ? grupo.visibilidade : ''}" aria-hidden="true">${icon}</div>
      <div class="chat-details">
        <div class="chat-top">
          <div class="chat-name">${isFavorite ? '★ ' : ''}${escapeHtml(grupo.nome)}${mutedChats.has(key) ? ' <span class="muted-mark" title="Notificações silenciadas">🔕</span>' : ''}</div>
          <div class="chat-time">${lastTimeState[key] || ''}</div>
        </div>
        <div class="chat-preview-row">
          <div class="chat-preview">${typingPreviewHtml || escapeHtml(lastPreviewState[key] || grupo.descricao || 'Sem mensagens recentes')}</div>
          ${getDraftIndicatorHtml(key)}
          ${unread > 0 ? `<span class="notification-badge" title="${escapeHtml(getUnreadBadgeTitle(unread))}">${unread > 99 ? '99+' : unread}</span>` : ''}
        </div>
        ${getAttendanceChipHtml(key)}
      </div>
    `;
    item.addEventListener('click', () => carregarChat('grupo', grupo.id, grupo.nome));
    list.appendChild(item);
    });
  };
  renderSection(gruposList, visiveis.filter((grupo) => grupo.tipo !== 'canal'), 'grupo');
}

function alternarSecaoSidebar(section) {
  const id = { grupos: 'gruposList', equipe: 'contatosList' }[section];
  if (!id) return;
  const list = document.getElementById(id);
  const collapsed = list.classList.toggle('sidebar-collapsed');
  const button = document.querySelector(`[aria-controls="${id}"]`);
  button?.setAttribute('aria-expanded', String(!collapsed));
  if (button) button.firstChild.textContent = collapsed ? '▸ ' : '▾ ';
  localStorage.setItem(`chatinterno.sidebar.${section}`, collapsed ? '1' : '0');
}

function restaurarSecoesSidebar() {
  for (const section of ['grupos', 'equipe']) {
    const id = { grupos: 'gruposList', equipe: 'contatosList' }[section];
    const collapsed = localStorage.getItem(`chatinterno.sidebar.${section}`) === '1';
    document.getElementById(id)?.classList.toggle('sidebar-collapsed', collapsed);
    const button = document.querySelector(`[aria-controls="${id}"]`);
    button?.setAttribute('aria-expanded', String(!collapsed));
    if (button) button.firstChild.textContent = collapsed ? '▸ ' : '▾ ';
  }
}

function renderContatos() {
  const contatosList = document.getElementById('contatosList');
  contatosList.innerHTML = '';
  renderSidebarInbox();

  const onlineContainer = document.createElement('div');
  onlineContainer.className = 'contact-group-items';

  const offlineContainer = document.createElement('div');
  offlineContainer.className = 'contact-group-items';

  const gruposContatos = document.createElement('div');
  gruposContatos.className = 'contact-groups';

  const criarGrupoContatos = (titulo, quantidade, container, extraClass = '') => {
    const group = document.createElement('div');
    group.className = `contact-group ${extraClass}`.trim();
    group.innerHTML = `
      <div class="contact-group-header">
        <div class="contact-group-title">${titulo}</div>
        <span class="contact-group-count ${quantidade ? '' : 'zero'}">${quantidade}</span>
      </div>
    `;
    group.appendChild(container);
    return group;
  };

  const contatosOrdenados = sortByRecent(contatosCache, 'privado').filter((usuario) => {
    const key = getChatKey('privado', usuario.id);
    const unread = unreadState[key] || 0;
    const online = onlineState.has(Number(usuario.id));
    if (!conversationMatchesFilter(key, { tipo: 'privado', unread, online })) return false;
    return chatMatchesSearch([usuario.nome, usuario.email], key);
  });
  const contatosOnline = contatosOrdenados.filter(usuario => onlineState.has(Number(usuario.id)));
  const contatosOffline = contatosOrdenados.filter(usuario => !onlineState.has(Number(usuario.id)));

  const criarItemContato = (usuario, online) => {
    const key = getChatKey('privado', usuario.id);
    const unread = unreadState[key] || 0;
    const isPriority = priorityChats.has(key);
    const isFavorite = favoriteChats.has(key);
    const attendanceStatus = getAttendanceStatus(key);
    const typingPreviewHtml = getTypingPreviewHtml('privado', usuario.id);
    const status = getUserStatus(usuario.id);
    const preview = lastPreviewState[key] || (online ? 'Online agora' : usuario.email);
    const lastSeen = lastSeenState[Number(usuario.id)] || usuario.ultimo_visto_em;
    const item = document.createElement('div');
    item.className = `chat-item ${tipoChat === 'privado' && Number(chatIdAtual) === Number(usuario.id) ? 'active' : ''} ${unread > 0 ? 'unread' : ''} ${isPriority ? 'priority' : ''} ${attendanceStatus ? `attendance-${attendanceStatus}` : ''}`;
    item.innerHTML = `
      <div class="chat-icon private" ${avatarStyle(usuario.nome || usuario.email)}>
        ${escapeHtml(initials(usuario.nome))}
        <span class="presence-dot ${online ? 'online' : ''} status-${escapeHtml(status)}" title="${escapeHtml(online ? `${getStatusLabel(status)} · ${isRecentlyActive(lastSeen) ? 'ativo agora' : 'ativo recentemente'}` : formatLastSeen(lastSeen))}"></span>
      </div>
      <div class="chat-details">
        <div class="chat-top">
          <div class="chat-name">${isFavorite ? '★ ' : ''}${escapeHtml(usuario.nome)}${mutedChats.has(key) ? ' <span class="muted-mark" title="Notificações silenciadas">🔕</span>' : ''}</div>
          <div class="chat-time">${lastTimeState[key] || ''}</div>
        </div>
        <div class="chat-preview-row">
          <div class="chat-preview">${typingPreviewHtml || escapeHtml(preview)}</div>
          ${getDraftIndicatorHtml(key)}
          ${unread > 0 ? `<span class="notification-badge" title="${escapeHtml(getUnreadBadgeTitle(unread))}">${unread > 99 ? '99+' : unread}</span>` : ''}
        </div>
        ${getAttendanceChipHtml(key)}
      </div>
    `;
    item.addEventListener('click', () => carregarChat('privado', usuario.id, usuario.nome));
    return item;
  };

  contatosOnline.forEach(usuario => {
    onlineContainer.appendChild(criarItemContato(usuario, true));
  });

  contatosOffline.forEach(usuario => {
    offlineContainer.appendChild(criarItemContato(usuario, false));
  });

  gruposContatos.appendChild(criarGrupoContatos('Online', contatosOnline.length, onlineContainer, 'online-group'));
  gruposContatos.appendChild(criarGrupoContatos('Offline', contatosOffline.length, offlineContainer, 'offline-group'));
  contatosList.appendChild(gruposContatos);

  if (!contatosOrdenados.length) {
    contatosList.innerHTML = conversationSearchTerm
      ? `<div class="empty-list"><strong>Nenhum contato encontrado</strong><span>Confira o nome digitado ou veja todos os contatos.</span></div>`
      : `<div class="empty-list"><strong>Sem contatos neste filtro</strong><span>Altere o filtro para ver mais pessoas da equipe.</span></div>`;
  }
}

async function carregarChat(tipo, id, nome, { aroundMessageId = null } = {}) {
  const loadSeq = ++currentChatLoadSeq;
  let contextPayload = null;
  if (aroundMessageId) {
    // Conferir o alvo antes de alterar a conversa atual, seu rascunho ou contadores.
    const contextEndpoint = tipo === 'grupo'
      ? `/api/mensagens/grupo/${id}?limit=${MESSAGE_PAGE_SIZE}&around=${encodeURIComponent(aroundMessageId)}`
      : `/api/mensagens/privadas/${id}?limit=${MESSAGE_PAGE_SIZE}&around=${encodeURIComponent(aroundMessageId)}`;
    try {
      const response = await fetch(contextEndpoint, { headers: authHeaders() });
      if (loadSeq !== currentChatLoadSeq) return false;
      if (!response.ok) throw new Error('Mensagem indisponível');
      contextPayload = await response.json();
      if (loadSeq !== currentChatLoadSeq) return false;
      const contextMessages = Array.isArray(contextPayload) ? contextPayload : contextPayload.mensagens;
      if (!Array.isArray(contextMessages) || !contextMessages.some(message => Number(message.id) === Number(aroundMessageId))) throw new Error('Mensagem indisponível');
    } catch (_error) {
      if (loadSeq !== currentChatLoadSeq) return false;
      mostrarNotificacao('Não foi possível abrir a mensagem. Confira a conexão e o acesso à conversa.', 'error');
      return false;
    }
  }
  globalSearchContext = false;
  salvarRascunhoAtual();
  fecharTemplatePicker(false);
  fecharSugestoesMencao();
  fecharPainelConversa();
  tipoChat = tipo;
  chatIdAtual = id;
  nomeChatAtual = nome;
  atualizarModoTelaInicial();
  currentMessageSearch = '';
  currentMessagesCache = [];
  currentMessagesHasMore = false;
  currentMessagesHasNewer = false;
  firstUnreadMessageId = null;
  currentMessagesNextBefore = null;
  currentMessagesLoadingOlder = false;
  activeReplyMessageId = null;
  editingMessageId = null;
  document.getElementById('messageSearchInput').value = '';
  document.getElementById('messageInput').value = '';
  document.getElementById('schedulePanel')?.classList.add('hidden');
  restaurarRascunhoAtual();
  autoResizeComposer();
  atualizarBarraContexto();

  unreadState[getChatKey(tipo, id)] = 0;
  renderGrupos();
  renderContatos();
  updateBrowserTitle();

  typingUsers.delete(`${tipo}-${id}`);
  renderTypingSurfaces();

  const currentGroup = tipo === 'grupo' ? gruposCache.find((group) => Number(group.id) === Number(id)) : null;
  document.getElementById('headerTitle').textContent = (currentGroup?.visibilidade === 'privado' ? '🔒 ' : tipo === 'grupo' ? '# ' : '') + nome;
  updateHeaderIcon(tipo, nome);
  updateHeaderStatus();
  renderWorkflowPanel();
  renderPinnedNotice();
  renderPinnedMessageBar();
  atualizarBotaoFavorito();
  atualizarVisibilidadePlantaoPanel();
  const messagesContainer = document.getElementById('messagesContainer');
  messagesContainer.classList.add('preparing-scroll');
  messagesContainer.innerHTML = '';

  try {
    const endpointBase = tipo === 'grupo'
      ? `/api/mensagens/grupo/${id}?limit=${MESSAGE_PAGE_SIZE}`
      : `/api/mensagens/privadas/${id}?limit=${MESSAGE_PAGE_SIZE}`;
    const endpoint = aroundMessageId ? `${endpointBase}&around=${encodeURIComponent(aroundMessageId)}` : endpointBase;

    let payload = contextPayload;
    if (!payload) {
      const response = await fetch(endpoint, { headers: authHeaders() });
      if (!response.ok) throw new Error('Falha ao carregar mensagens');
      payload = await response.json();
    }
    if (loadSeq !== currentChatLoadSeq || tipoChat !== tipo || Number(chatIdAtual) !== Number(id)) return false;

    const mensagens = Array.isArray(payload) ? payload : payload.mensagens;
    currentMessagesHasMore = Boolean(payload?.hasMore);
    currentMessagesHasNewer = Boolean(payload?.hasNewer);
    currentMessagesNextBefore = payload?.nextBefore || (Array.isArray(mensagens) && mensagens.length ? mensagens[0].criado_em : null);
    currentMessagesCache = Array.isArray(mensagens)
      ? mensagens.map((msg) => normalizeMessage({
          ...msg,
          usuarioNome: msg.usuario_nome,
          usuarioId: msg.usuario_id,
          showReactionPicker: false
        }))
      : [];
    if (!aroundMessageId) {
      const firstUnread = currentMessagesCache.find((message) => Number(message.usuarioId) !== Number(usuarioAtual.id) && (
        tipo === 'grupo'
          ? !getLeiturasGrupo(message).some((read) => Number(read.usuario_id) === Number(usuarioAtual.id))
          : !message.lido
      ));
      firstUnreadMessageId = firstUnread?.id || null;
    }
    adicionarFigurinhasSalvasEmLote(currentMessagesCache);
    renderMessages({ scrollToBottom: !aroundMessageId, stabilizeBottom: !aroundMessageId });

    if (aroundMessageId) requestAnimationFrame(() => {
      const row = document.querySelector(`[data-message-id="${Number(aroundMessageId)}"]`);
      row?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      row?.classList.add('unread');
      if (row) setTimeout(() => row.classList.remove('unread'), 1800);
    });

    if (tipo === 'grupo') {
      socket.emit('entrar-grupo', { grupoId: id, usuarioId: usuarioAtual.id });
    }
    marcarConversaAtualComoLidaSeVisivel();
    return true;
  } catch (err) {
    if (loadSeq !== currentChatLoadSeq || tipoChat !== tipo || Number(chatIdAtual) !== Number(id)) return false;
    console.error(err);
    messagesContainer.classList.remove('preparing-scroll');
    messagesContainer.innerHTML = '<div class="empty-state"><strong>Não foi possível carregar o histórico</strong><p>Confira sua conexão ou abra a mensagem novamente pela busca.</p><button type="button" class="load-older-btn" onclick="carregarChat(tipoChat, chatIdAtual, nomeChatAtual)">Carregar mensagens recentes</button></div>';
    mostrarNotificacao(aroundMessageId ? 'Não foi possível abrir a mensagem no histórico. Confira a conexão e o acesso à conversa.' : 'Erro ao carregar conversa', 'error');
    return false;
  }
}

function getReactionUsers(emojiMap, emoji) {
  const users = emojiMap?.[emoji];
  return Array.isArray(users) ? users.map(Number) : [];
}

function fecharPainelConversa() {
  contextPanelRequestSeq += 1;
  contextPanelMode = null;
  activeThreadRootId = null;
  document.getElementById('chatContextPanel')?.classList.add('hidden');
  document.getElementById('chatContainer')?.classList.remove('context-open');
}

function abrirPainelConversa(mode = 'info') {
  if (!tipoChat || !chatIdAtual) return;
  contextPanelMode = mode;
  document.getElementById('chatContextPanel').classList.remove('hidden');
  document.getElementById('chatContainer').classList.add('context-open');
  renderPainelConversa();
}

function abrirThread(messageId) {
  const message = getMessageByIdFromCache(messageId);
  activeThreadRootId = Number(message?.reply_to_id || messageId);
  abrirPainelConversa('thread');
  document.getElementById('threadInput')?.focus();
}

function renderPainelConversa() {
  const body = document.getElementById('chatContextBody');
  const tabs = document.getElementById('chatContextTabs');
  const composer = document.getElementById('threadComposer');
  const title = document.getElementById('chatContextTitle');
  const eyebrow = document.getElementById('chatContextEyebrow');
  if (!body || !contextPanelMode) return;
  contextPanelRequestSeq += 1;
  tabs.classList.toggle('hidden', contextPanelMode === 'thread');
  composer.classList.toggle('hidden', contextPanelMode !== 'thread');
  tabs.querySelectorAll('[data-context-tab]').forEach((button) => {
    button.classList.toggle('active', button.dataset.contextTab === contextPanelMode);
  });
  eyebrow.textContent = nomeChatAtual;
  title.textContent = contextPanelMode === 'thread' ? 'Thread' : contextPanelMode === 'files' ? 'Arquivos compartilhados' : 'Detalhes da conversa';
  if (contextPanelMode === 'files') {
    body.textContent = 'Carregando arquivos...';
    void carregarArquivosPainel(contextPanelRequestSeq);
    return;
  }
  if (contextPanelMode === 'thread') {
    body.textContent = 'Carregando thread...';
    void carregarThreadPainel(contextPanelRequestSeq);
    return;
  }
  const grupo = tipoChat === 'grupo' ? gruposCache.find((item) => Number(item.id) === Number(chatIdAtual)) : null;
  const isChannel = grupo?.tipo === 'canal';
  const isPublic = grupo?.visibilidade === 'publico';
  const participants = tipoChat === 'privado'
    ? [usuarioAtual, contatosCache.find((user) => Number(user.id) === Number(chatIdAtual))].filter(Boolean)
    : isPublic
      ? [usuarioAtual, ...contatosCache]
      : [usuarioAtual, ...contatosCache].filter((user) => grupo?.membros?.includes(Number(user.id)));
  const key = getChatKey(tipoChat, chatIdAtual);
  body.innerHTML = `
    <div class="context-summary">
      <span class="context-type">${tipoChat === 'privado' ? 'Conversa individual' : isChannel ? (isPublic ? 'Canal público' : 'Canal privado') : 'Grupo privado'}</span>
      <h4>${escapeHtml(nomeChatAtual)}</h4>
      <p>${escapeHtml(grupo?.descricao || (tipoChat === 'privado' ? 'Conversa direta entre duas pessoas.' : 'Sem descrição cadastrada.'))}</p>
    </div>
    <div class="context-actions">
      <button type="button" onclick="alternarSilencioAtual()">${mutedChats.has(key) ? 'Ativar notificações' : 'Silenciar notificações'}</button>
      <button type="button" onclick="alternarSomNotificacoes()">Som: ${notificationSoundEnabled ? 'ativado' : 'desativado'}</button>
      ${usuarioAtual.admin && grupo ? '<button type="button" onclick="abrirEdicaoGrupoAtual()">Gerenciar participantes</button>' : ''}
    </div>
    <h4 class="context-section-title">Participantes · ${participants.length}</h4>
    <div class="context-participants">${participants.map((user) => `<div><span class="context-avatar" ${avatarStyle(user.nome || user.email)}>${escapeHtml(initials(user.nome))}</span><span>${escapeHtml(user.nome)}</span></div>`).join('')}</div>
  `;
}

async function carregarArquivosPainel(requestSeq) {
  const body = document.getElementById('chatContextBody');
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/arquivos`, { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao carregar arquivos');
    if (requestSeq !== contextPanelRequestSeq) return;
    const arquivos = Array.isArray(data.arquivos) ? data.arquivos : [];
    body.innerHTML = arquivos.length ? arquivos.map((arquivo) => `
      <div class="context-file">
        <strong>${escapeHtml(arquivo.nome)}</strong>
        <small>${escapeHtml(arquivo.remetente)} · ${escapeHtml(formatMessageTimestamp(arquivo.criadoEm))} · ${escapeHtml(formatFileSize(arquivo.tamanho))}</small>
        ${arquivo.nomeSalvo ? `<a href="/api/uploads/${encodeURIComponent(arquivo.nomeSalvo)}" target="_blank" rel="noopener noreferrer">Abrir arquivo</a>` : '<span>Arquivo expirado</span>'}
      </div>`).join('') : '<div class="context-empty">Nenhum arquivo compartilhado nesta conversa.</div>';
  } catch (err) {
    if (requestSeq === contextPanelRequestSeq) body.textContent = err.message;
  }
}

function renderMensagemThread(message) {
  const content = message.tipo === 'arquivo'
    ? `<strong>📎 ${escapeHtml(message.arquivo_nome_original || 'Arquivo')}</strong>`
    : linkifyTextHtml(message.conteudo || '');
  return `<article class="thread-message"><div class="thread-author">${escapeHtml(message.usuario_nome || message.usuarioNome || 'Usuário')} <time>${escapeHtml(formatMessageTimestamp(message.criado_em))}</time></div><div class="thread-text">${content}</div></article>`;
}

async function carregarThreadPainel(requestSeq = contextPanelRequestSeq) {
  const body = document.getElementById('chatContextBody');
  const rootId = activeThreadRootId;
  if (!rootId) return;
  const wasNearBottom = body.scrollHeight - body.scrollTop - body.clientHeight < 90;
  const previousScrollTop = body.scrollTop;
  try {
    const response = await fetch(`/api/mensagens/${rootId}/thread`, { headers: authHeaders() });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao carregar thread');
    if (requestSeq !== contextPanelRequestSeq || rootId !== activeThreadRootId) return;
    body.innerHTML = `
      <button class="context-back" type="button" onclick="abrirPainelConversa('info')">← Detalhes da conversa</button>
      ${renderMensagemThread(data.root)}
      <div class="thread-divider">${data.replies.length} ${data.replies.length === 1 ? 'resposta' : 'respostas'}</div>
      ${data.replies.length ? data.replies.map(renderMensagemThread).join('') : '<div class="context-empty">Seja a primeira pessoa a responder.</div>'}
    `;
    body.scrollTop = wasNearBottom ? body.scrollHeight : previousScrollTop;
  } catch (err) {
    if (requestSeq === contextPanelRequestSeq) body.textContent = err.message;
  }
}

function enviarThreadSeEnter(event) {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    enviarRespostaThread();
  }
}

function enviarRespostaThread() {
  const input = document.getElementById('threadInput');
  const conteudo = input.value.trim();
  if (!conteudo || !activeThreadRootId || !tipoChat || !chatIdAtual) return;
  if (!socket?.connected) return mostrarNotificacao('Aguarde a reconexão para responder.', 'error');
  const payload = { conteudo, replyToId: activeThreadRootId, client_temp_id: `thread-${Date.now()}-${Math.random().toString(36).slice(2)}` };
  if (tipoChat === 'grupo') socket.emit('mensagem-grupo', { ...payload, grupoId: chatIdAtual });
  else socket.emit('mensagem-privada', { ...payload, destinatario_id: chatIdAtual });
  input.value = '';
}

async function abrirEdicaoGrupoAtual() {
  if (!usuarioAtual?.admin || tipoChat !== 'grupo') return;
  abrirPainelAdmin();
  setAdminTab('grupos');
  await carregarGruposAdmin();
  document.getElementById('adminGrupoEditarSelect').value = String(chatIdAtual);
  preencherGrupoEdicao();
}

function renderMessageRow(message) {
  const ehOutro = Number(message.usuarioId) !== Number(usuarioAtual.id);
  const isPriorityMessage = isMensagemPrioritaria(message.id);
  const horarioMensagem = formatMessageTimestamp(message.criado_em || new Date());
  const query = currentMessageSearch;
  const resumoLeituraGrupo = !ehOutro && tipoChat === 'grupo'
    ? getResumoLeituraGrupo(message)
    : null;
  const replyHtml = message.reply_preview
    ? `
      <div class="message-reply-preview">
        <div class="reply-quote-label">Resposta</div>
        <div class="reply-author">${escapeHtml(message.reply_preview.usuario_nome || 'Mensagem')}</div>
        <div class="reply-snippet">${highlightText(message.reply_preview.conteudo || '', query)}</div>
      </div>
    `
    : '';
  const editedHtml = message.editado_em ? `<span class="message-edited">(editada)</span>` : '';
  const stickerAttachment = isStickerAttachment(message);
  const attachmentLabel = getAttachmentKindLabel(message);
  const attachmentTagsHtml = getAttachmentTagsHtml(message);
  const attachmentExpired = message.tipo === 'arquivo' && Boolean(message.arquivo_expirado_em || !message.arquivo_url);
  const secureAttachmentSrc = getCachedAttachmentObjectUrl(message.arquivo_url);
  const filePreviewHtml = attachmentExpired
    ? `<div class="file-preview pdf expired"><span>&#128196;</span><span>Anexo removido</span></div>`
    : message.tipo === 'arquivo' && isImageAttachment(message)
    ? `<div class="file-preview image ${stickerAttachment ? 'sticker' : ''}"><img src="${escapeHtml(secureAttachmentSrc || ATTACHMENT_PLACEHOLDER_SRC)}" data-secure-attachment="${escapeHtml(message.arquivo_url)}" alt="${escapeHtml(message.arquivo_nome_original || 'Imagem anexada')}" loading="lazy" /></div>`
    : message.tipo === 'arquivo' && isPdfAttachment(message)
      ? `<div class="file-preview pdf inline-pdf">
          ${secureAttachmentSrc
            ? `<iframe src="${escapeHtml(secureAttachmentSrc)}#toolbar=0&navpanes=0" title="${escapeHtml(message.arquivo_nome_original || 'PDF anexado')}" loading="lazy"></iframe>`
            : `<div class="pdf-loading-preview" data-secure-pdf-placeholder="${escapeHtml(message.arquivo_url)}"><span>PDF</span><small>Preparando previa...</small></div>`}
        </div>`
      : message.tipo === 'arquivo' && isVideoAttachment(message)
        ? `<div class="file-preview video"><video src="${escapeHtml(secureAttachmentSrc)}" data-secure-attachment="${escapeHtml(message.arquivo_url)}" controls preload="metadata"></video></div>`
      : '';
  const innerContent = message.tipo === 'arquivo'
    ? attachmentExpired
      ? `<div class="file-card expired-file ${stickerAttachment ? 'sticker-card' : ''}">
         <strong>&#128196; ${escapeHtml(attachmentLabel)}: ${highlightText(message.arquivo_nome_original || 'arquivo', query)}</strong>
         ${attachmentTagsHtml}
         <small>Arquivo indisponível</small>
       </div>${filePreviewHtml}`
      : `<a class="file-card ${stickerAttachment ? 'sticker-card' : ''}" href="#" onclick="abrirVisualizadorArquivo(${Number(message.id)}); return false;">
         <strong>${stickerAttachment ? '&#128444;' : '&#128206;'} ${escapeHtml(attachmentLabel)}: ${highlightText(message.arquivo_nome_original, query)}</strong>
         ${attachmentTagsHtml}
         <small>${escapeHtml(formatFileSize(message.arquivo_tamanho))}</small>
         <div class="file-card-actions">
           <span class="file-inline-action">Visualizar</span>
           <span class="file-inline-action" role="button" tabindex="0" onclick="event.preventDefault(); event.stopPropagation(); baixarArquivoMensagem(${Number(message.id)});">Baixar</span>
         </div>
       </a>${filePreviewHtml}`
    : `<div class="message-text">${linkifyTextHtml(message.conteudo, query)}</div>${getLinkPreviewHtml(message.conteudo)}`;

  const quickVotesHtml = `<div class="message-quick-votes" role="group" aria-label="Responder com positivo ou negativo">
    ${[['👍', 'Positivo', 'positive'], ['👎', 'Negativo', 'negative']].map(([emoji, label, variant]) => {
      const users = message.reacoes?.[emoji];
      const userIds = Array.isArray(users) ? users.map(Number) : [];
      const active = userIds.includes(Number(usuarioAtual.id));
      const names = getReactionNames(message, emoji, userIds);
      const title = `${label}: ${names.length ? names.join(', ') : 'Nenhuma resposta'}${active ? '. Clique para retirar sua resposta.' : ''}`;
      return `<button type="button" class="message-vote ${variant}" aria-pressed="${active}" aria-label="${label}: ${userIds.length} respostas" title="${escapeHtml(title)}" onclick="alternarReacao(${Number(message.id)}, '${emoji}')"><span aria-hidden="true">${emoji}</span>${userIds.length ? `<strong>${userIds.length}</strong>` : ''}</button>`;
    }).join('')}
  </div>`;
  const reactions = Object.entries(message.reacoes || {}).filter(([emoji]) => emoji !== '👍' && emoji !== '👎');
  const reactionsHtml = reactions.length
    ? `<div class="message-reactions">
        ${reactions.map(([emoji, users]) => {
          const userIds = Array.isArray(users) ? users.map(Number) : [];
          const active = userIds.includes(Number(usuarioAtual.id));
          const nomes = getReactionNames(message, emoji, userIds);
          const title = nomes.length
            ? `${emoji} ${nomes.join(', ')}`
            : `${emoji} Sem reacoes`;
          const label = nomes.length === 1
            ? nomes[0]
            : `${userIds.length} pessoas`;
          return `<button class="reaction-chip ${active ? 'active' : ''}" onclick="alternarReacao(${Number(message.id)}, '${escapeHtml(emoji).replace(/'/g, '&#039;')}')" title="${escapeHtml(title)}"><span>${escapeHtml(emoji)} ${userIds.length}</span><small>${escapeHtml(label)}</small></button>`;
        }).join('')}
      </div>`
    : '';

  const actionButtons = `
    <details class="message-action-menu" ontoggle="posicionarMenuAcoes(this)">
      <summary class="message-action-trigger" title="Ações da mensagem" aria-label="Abrir ações da mensagem">⋯</summary>
      <span class="message-actions">
      <button class="message-action-btn ${isPriorityMessage ? 'active' : ''}" onclick="alternarPrioridadeMensagem(${Number(message.id)})" title="${isPriorityMessage ? 'Remover destaque da mensagem' : 'Destacar mensagem como prioridade'}" aria-label="${isPriorityMessage ? 'Remover destaque da mensagem' : 'Destacar mensagem como prioridade'}" aria-pressed="${isPriorityMessage ? 'true' : 'false'}">${isPriorityMessage ? 'Remover prioridade' : 'Prioridade'}</button>
      <button class="message-action-btn ${isMensagemFixada(message.id) ? 'active' : ''}" onclick="alternarFixarMensagem(${Number(message.id)})" title="${isMensagemFixada(message.id) ? 'Desfixar mensagem' : 'Fixar mensagem no topo da conversa'}" aria-label="${isMensagemFixada(message.id) ? 'Desfixar mensagem' : 'Fixar mensagem no topo da conversa'}" aria-pressed="${isMensagemFixada(message.id) ? 'true' : 'false'}">${isMensagemFixada(message.id) ? 'Desfixar' : 'Fixar'}</button>
      <button class="message-action-btn" onclick="responderMensagem(${Number(message.id)})" title="Responder" aria-label="Responder mensagem">Responder</button>
      <button class="message-action-btn" onclick="abrirThread(${Number(message.id)})" title="Abrir thread" aria-label="Abrir thread da mensagem">Thread</button>
      <button class="message-action-btn" onclick="copiarMensagem(${Number(message.id)})" title="Copiar mensagem" aria-label="Copiar mensagem">Copiar</button>
      <button class="message-action-btn" onclick="abrirEncaminharMensagem(${Number(message.id)})" title="Encaminhar" aria-label="Encaminhar mensagem">Encaminhar</button>
      ${stickerAttachment ? `<button class="message-action-btn" onclick="salvarFigurinhaMensagem(${Number(message.id)})" title="Salvar figurinha" aria-label="Salvar figurinha">Salvar figurinha</button>` : ''}
      ${ehOutro && tipoChat === 'privado' ? `<button class="message-action-btn" onclick="marcarConversaComoNaoLida(${Number(message.id)}, ${Number(message.usuarioId)})" title="Marcar conversa como não lida" aria-label="Marcar conversa como não lida">Não lido</button>` : ''}
      ${!ehOutro && message.tipo === 'texto' ? `<button class="message-action-btn" onclick="prepararEdicaoMensagem(${Number(message.id)})" title="Editar mensagem" aria-label="Editar mensagem">Editar</button>` : ''}
      <button class="message-action-btn" onclick="alternarReacaoRapida(${Number(message.id)}, event)" title="Reagir à mensagem" aria-label="Reagir à mensagem" aria-controls="reaction-picker-${Number(message.id)}" aria-expanded="false">Reagir</button>
      ${!ehOutro ? `<button class="message-delete-btn" onclick="apagarMensagem(${Number(message.id)})" title="Apagar mensagem" aria-label="Apagar mensagem">Apagar</button>` : ''}
      <span class="reaction-picker" id="reaction-picker-${Number(message.id)}" role="group" aria-label="Escolher reação" hidden>
        ${REACTION_OPTIONS.map((emoji) => `<button type="button" class="reaction-picker-btn" onclick="alternarReacao(${Number(message.id)}, '${emoji}')" title="Reagir com ${emoji}" aria-label="Reagir com ${emoji}">${emoji}</button>`).join('')}
      </span>
      </span>
    </details>
  `;

  const priorityBadgeHtml = isPriorityMessage
    ? '<div class="message-priority-badge">Mensagem prioritária</div>'
    : '';
  const mentionBadgeHtml = isMessageMentioningMe(message)
    ? '<div class="message-mention-badge">Voce foi mencionado</div>'
    : '';

  if (ehOutro) {
    const nomeMensagem = message.usuarioNome || message.usuario_nome || 'Usuario';
    return `
      <div class="message-avatar" ${avatarStyle(nomeMensagem)}>${escapeHtml(initials(nomeMensagem))}</div>
      <div class="message other ${stickerAttachment ? 'sticker-message' : ''}">
        ${priorityBadgeHtml}
        ${mentionBadgeHtml}
        <div class="message-sender">${escapeHtml(nomeMensagem)}</div>
        ${replyHtml}
        ${innerContent}
        ${quickVotesHtml}
        ${reactionsHtml}
        <div class="message-time">${actionButtons} ${editedHtml} <span class="message-timestamp">${escapeHtml(horarioMensagem)}</span></div>
      </div>
    `;
  }

  const statusClass = tipoChat === 'grupo'
    ? (getLeiturasGrupo(message).length ? 'lida' : '')
    : (message.lido ? 'lida' : '');
  const statusTitle = tipoChat === 'grupo'
    ? (resumoLeituraGrupo?.tooltip || '')
    : (message.lido ? 'Mensagem lida' : (message.entregue ? 'Mensagem entregue' : 'Mensagem enviada'));
  // Checkmarks visuais: ✓ enviada (cinza), ✓✓ entregue (cinza), ✓✓ lida (azul)
  const SVG_CHECK_SINGLE = `<svg class="check-icon" viewBox="0 0 16 16" fill="none" xmlns="http://www.w3.org/2000/svg"><polyline points="3,9 7,13 13,5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const SVG_CHECK_DOUBLE = `<svg class="check-icon check-double" viewBox="0 0 20 16" fill="none" xmlns="http://www.w3.org/2000/svg"><polyline points="1,9 5,13 11,5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><polyline points="6,9 10,13 16,5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
  const statusText = tipoChat === 'grupo'
    ? (getLeiturasGrupo(message).length ? SVG_CHECK_DOUBLE : SVG_CHECK_SINGLE)
    : ((message.lido || message.entregue) ? SVG_CHECK_DOUBLE : SVG_CHECK_SINGLE);
  const resumoHtml = tipoChat === 'grupo'
    ? `<div class="message-read-summary ${resumoLeituraGrupo?.total ? 'has-readers' : ''}" title="${escapeHtml(resumoLeituraGrupo?.tooltip || '')}"><strong>Visto por:</strong> ${escapeHtml(resumoLeituraGrupo?.detalhe || 'Ninguém do grupo viu ainda')}</div>`
    : '';

  return `
    <div class="message-avatar" ${avatarStyle(usuarioAtual.nome || usuarioAtual.email)}>${escapeHtml(initials(usuarioAtual.nome))}</div>
    <div class="message own ${stickerAttachment ? 'sticker-message' : ''}">
      ${priorityBadgeHtml}
      ${mentionBadgeHtml}
      <div class="message-sender">${escapeHtml(usuarioAtual.nome || 'Voce')}</div>
      ${replyHtml}
      ${innerContent}
      ${quickVotesHtml}
        ${reactionsHtml}
      <div class="message-time">${actionButtons} ${editedHtml} <span class="message-timestamp">${escapeHtml(horarioMensagem)}</span> <span class="message-status ${statusClass}" title="${escapeHtml(statusTitle)}">${statusText}</span></div>
      ${resumoHtml}
    </div>
  `;
}

function scrollMessagesToBottom({ stabilize = false } = {}) {
  const container = document.getElementById('messagesContainer');
  if (!container) return;

  const applyScroll = () => {
    const previousScrollBehavior = container.style.scrollBehavior;
    container.style.scrollBehavior = 'auto';
    container.scrollTop = container.scrollHeight;
    container.style.scrollBehavior = previousScrollBehavior;
    container.classList.remove('preparing-scroll');
  };

  applyScroll();
  requestAnimationFrame(() => {
    applyScroll();
    requestAnimationFrame(applyScroll);
  });

  if (!stabilize) return;

  initialScrollLockTimers.forEach(clearTimeout);
  initialScrollLockTimers = [80, 180, 420, 900, 1400].map((delay) => setTimeout(applyScroll, delay));

  container.querySelectorAll('img, video').forEach((media) => {
    if (media.complete || media.readyState >= 1) return;
    media.addEventListener('load', applyScroll, { once: true });
    media.addEventListener('loadedmetadata', applyScroll, { once: true });
  });
}

function renderMessages(options = {}) {
  const { scrollToBottom = true, stabilizeBottom = false } = options;
  const container = document.getElementById('messagesContainer');
  const allFiltered = currentMessagesCache.filter((message) => isMessageMatch(message, currentMessageSearch));
  const hasRenderLimit = !currentMessageSearch && allFiltered.length > MESSAGE_RENDER_LIMIT;
  const filtered = hasRenderLimit ? allFiltered.slice(-MESSAGE_RENDER_LIMIT) : allFiltered;

  if (!allFiltered.length) {
    container.innerHTML = currentMessageSearch
      ? `
        <div class="empty-state">
          <span class="emoji">&#128269;</span>
          <div style="font-weight:800; margin-bottom:8px; color:#e5e7eb;">Nenhum resultado nas mensagens carregadas</div>
          <div>Revise o termo ou busque por nome de arquivo, pessoa ou trecho da mensagem.</div>
        </div>
      `
      : `
        <div class="empty-state">
          <span class="emoji">&#128172;</span>
          <div style="font-weight:800; margin-bottom:8px; color:#e5e7eb;">Conversa pronta para comecar</div>
          <div>Envie uma mensagem, cole uma imagem ou arraste um arquivo para registrar o atendimento.</div>
        </div>
      `;
    container.classList.remove('preparing-scroll');
    return;
  }

  let lastRenderedDay = '';
  let previousMessage = null;
  const loadOlderHtml = currentMessagesHasMore && !currentMessageSearch
    ? `<div class="load-older-wrap"><button class="load-older-btn" onclick="carregarMensagensAnteriores()" ${currentMessagesLoadingOlder ? 'disabled' : ''}>${currentMessagesLoadingOlder ? 'Carregando...' : 'Carregar mensagens anteriores'}</button></div>`
    : '';
  const renderLimitHtml = hasRenderLimit
    ? `<div class="message-render-note">Mostrando as ${MESSAGE_RENDER_LIMIT} mensagens mais recentes para manter o chat rapido.</div>`
    : '';
  const loadNewerHtml = currentMessagesHasNewer
    ? '<div class="message-render-note"><button type="button" class="load-older-btn" onclick="carregarChat(tipoChat, chatIdAtual, nomeChatAtual)">Ir para as mensagens recentes</button></div>'
    : '';
  const searchReturnHtml = globalSearchContext && Number(globalSearchOwnerId) === Number(usuarioAtual?.id)
    ? '<div class="message-render-note"><button type="button" class="load-older-btn" onclick="abrirBuscaGlobal(\'retomar\')">← Voltar aos resultados da busca</button></div>' : '';
  container.innerHTML = searchReturnHtml + loadOlderHtml + renderLimitHtml + filtered.map((message) => {
    const ehOutro = Number(message.usuarioId) !== Number(usuarioAtual.id);
    const currentDay = formatCalendarDayLabel(message.criado_em || new Date());
    const dividerHtml = currentDay && currentDay !== lastRenderedDay
      ? `<div class="message-date-divider"><span>${escapeHtml(currentDay)}</span></div>`
      : '';
    const unreadDividerHtml = Number(message.id) === Number(firstUnreadMessageId) && firstUnreadMessageId
      ? '<div class="message-unread-divider"><span>Novas mensagens</span></div>' : '';
    const compact = !dividerHtml &&
      previousMessage &&
      Number(previousMessage.usuarioId) === Number(message.usuarioId) &&
      Math.abs(toTimestamp(message.criado_em) - toTimestamp(previousMessage.criado_em)) < 5 * 60 * 1000;
    lastRenderedDay = currentDay || lastRenderedDay;
    previousMessage = message;
    const priorityClass = isMensagemPrioritaria(message.id) ? 'message-priority-row' : '';
    const mentionClass = isMessageMentioningMe(message) ? 'message-mention-row' : '';
    return `${dividerHtml}${unreadDividerHtml}<div class="message-row ${ehOutro ? '' : 'own'} ${compact ? 'compact' : ''} ${priorityClass} ${mentionClass}" data-message-id="${Number(message.id)}" data-usuario-id="${Number(message.usuarioId || 0)}">${renderMessageRow(message)}</div>`;
  }).join('') + loadNewerHtml;
  hydrateSecureAttachments(container);
  aplicarTwemoji(container);
  if (scrollToBottom) scrollMessagesToBottom({ stabilize: stabilizeBottom });
  else container.classList.remove('preparing-scroll');
}

async function carregarMensagensAnteriores() {
  if (!tipoChat || !chatIdAtual || !currentMessagesHasMore || currentMessagesLoadingOlder || !currentMessagesNextBefore) return;
  const loadSeq = currentChatLoadSeq;
  const requestTipo = tipoChat;
  const requestChatId = chatIdAtual;
  const container = document.getElementById('messagesContainer');
  const previousHeight = container.scrollHeight;
  currentMessagesLoadingOlder = true;
  renderMessages({ scrollToBottom: false });

  try {
    const endpoint = requestTipo === 'grupo'
      ? `/api/mensagens/grupo/${requestChatId}?limit=${MESSAGE_PAGE_SIZE}&before=${encodeURIComponent(currentMessagesNextBefore)}`
      : `/api/mensagens/privadas/${requestChatId}?limit=${MESSAGE_PAGE_SIZE}&before=${encodeURIComponent(currentMessagesNextBefore)}`;
    const response = await fetch(endpoint, { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar historico');
    const payload = await response.json();
    if (loadSeq !== currentChatLoadSeq || tipoChat !== requestTipo || Number(chatIdAtual) !== Number(requestChatId)) return;

    const mensagens = Array.isArray(payload) ? payload : payload.mensagens;
    const older = Array.isArray(mensagens)
      ? mensagens.map((msg) => normalizeMessage({
          ...msg,
          usuarioNome: msg.usuario_nome,
          usuarioId: msg.usuario_id,
          showReactionPicker: false
        }))
      : [];

    const existingIds = new Set(currentMessagesCache.map((message) => Number(message.id)));
    currentMessagesCache = [
      ...older.filter((message) => !existingIds.has(Number(message.id))),
      ...currentMessagesCache
    ].sort((a, b) => toTimestamp(a.criado_em) - toTimestamp(b.criado_em));
    currentMessagesHasMore = Boolean(payload?.hasMore);
    currentMessagesNextBefore = payload?.nextBefore || (currentMessagesCache.length ? currentMessagesCache[0].criado_em : null);
  } catch (err) {
    if (loadSeq !== currentChatLoadSeq || tipoChat !== requestTipo || Number(chatIdAtual) !== Number(requestChatId)) return;
    mostrarNotificacao('Erro ao carregar historico: ' + err.message, 'error');
  } finally {
    if (loadSeq !== currentChatLoadSeq || tipoChat !== requestTipo || Number(chatIdAtual) !== Number(requestChatId)) return;
    currentMessagesLoadingOlder = false;
    renderMessages({ scrollToBottom: false });
    container.scrollTop = Math.max(0, container.scrollHeight - previousHeight);
  }
}

function cancelarRequisicaoBuscaGlobal() {
  if (globalSearchOpeningResult) { currentChatLoadSeq += 1; globalSearchOpeningResult = false; }
  clearTimeout(globalSearchTimer);
  globalSearchTimer = null;
  globalSearchSequence += 1;
  globalSearchController?.abort();
  globalSearchController = null;
}

function atualizarControlesBuscaGlobal(carregando = false) {
  document.getElementById('globalSearchResults')?.setAttribute('aria-busy', String(carregando));
  const previous = document.getElementById('globalSearchPrevious');
  const next = document.getElementById('globalSearchNext');
  if (previous) previous.disabled = carregando || globalSearchPage <= 1;
  if (next) next.disabled = carregando || globalSearchPage >= globalSearchTotalPages;
  const page = document.getElementById('globalSearchPage');
  if (page) page.textContent = globalSearchTotalPages ? `Página ${globalSearchPage} de ${globalSearchTotalPages}` : 'Página 1';
}

function fecharBuscaGlobal(devolverFoco = true, limpar = false) {
  cancelarRequisicaoBuscaGlobal();
  document.getElementById('globalSearchModal')?.classList.remove('active');
  const results = document.getElementById('globalSearchResults');
  if (limpar) {
    results?.replaceChildren();
    globalSearchOwnerId = null;
    globalSearchConversation = null;
    globalSearchContext = false;
  }
  document.getElementById('globalSearchError')?.classList.add('hidden');
  globalSearchOpeningResult = false;
  atualizarControlesBuscaGlobal(false);
  if (devolverFoco && globalSearchReturnFocus?.isConnected) globalSearchReturnFocus.focus();
  globalSearchReturnFocus = null;
}

function abrirBuscaGlobal(escopo = 'todas', consultaInicial = '') {
  cancelarRequisicaoBuscaGlobal();
  globalSearchReturnFocus = document.activeElement;
  if (escopo === 'retomar' && Number(globalSearchOwnerId) === Number(usuarioAtual?.id)) {
    document.getElementById('globalSearchModal').classList.add('active');
    executarBuscaGlobal(document.getElementById('globalSearchInput').value, globalSearchPage, true);
    document.getElementById('globalSearchInput').focus();
    return;
  }
  globalSearchOwnerId = Number(usuarioAtual?.id);
  document.getElementById('globalSearchFilters').open = window.matchMedia('(min-width: 621px)').matches;
  globalSearchConversation = tipoChat && chatIdAtual ? { tipo: tipoChat, id: Number(chatIdAtual), nome: nomeChatAtual } : null;
  const scope = document.getElementById('globalSearchScope');
  scope.querySelector('[value="conversa"]').disabled = !globalSearchConversation;
  scope.value = escopo === 'conversa' && globalSearchConversation ? 'conversa' : 'todas';
  document.getElementById('globalSearchConversation').textContent = globalSearchConversation ? `Conversa atual: ${globalSearchConversation.nome}` : 'Somente conversas às quais você tem acesso.';
  const input = document.getElementById('globalSearchInput');
  input.value = String(consultaInicial || '').slice(0, 200);
  const users = [usuarioAtual, ...contatosCache].filter(Boolean);
  document.getElementById('globalSearchSender').innerHTML = '<option value="">Todos</option>' +
    [...new Map(users.map(user => [Number(user.id), user])).values()].map(user => `<option value="${Number(user.id)}">${escapeHtml(user.nome || 'Usuário')}</option>`).join('');
  document.getElementById('globalSearchFrom').value = '';
  document.getElementById('globalSearchTo').value = '';
  document.getElementById('globalSearchFiles').checked = false;
  globalSearchOpeningResult = false;
  document.getElementById('globalSearchModal').classList.add('active');
  executarBuscaGlobal(input.value);
  input.focus();
}

function limparBuscaGlobal() {
  document.getElementById('globalSearchInput').value = '';
  document.getElementById('globalSearchSender').value = '';
  document.getElementById('globalSearchFrom').value = '';
  document.getElementById('globalSearchTo').value = '';
  document.getElementById('globalSearchFiles').checked = false;
  executarBuscaGlobal('');
  document.getElementById('globalSearchInput').focus();
}

function mudarPaginaBuscaGlobal(direcao) {
  const page = globalSearchPage + direcao;
  if (page < 1 || page > globalSearchTotalPages) return;
  executarBuscaGlobal(document.getElementById('globalSearchInput').value, page, true);
}

function repetirBuscaGlobal() {
  executarBuscaGlobal(document.getElementById('globalSearchInput').value, globalSearchPage, true);
}

function destacarTermosBusca(texto, consulta) {
  const raw = String(texto || '');
  const tokens = [...new Set(normalizeSearchText(consulta).split(/\s+/).filter(Boolean))];
  const folded = foldSearchText(raw);
  const positions = [];
  for (const token of tokens) {
    let at = folded.indexOf(token);
    while (at >= 0) { positions.push([at, at + token.length]); at = folded.indexOf(token, at + token.length); }
  }
  if (!positions.length) return escapeHtml(raw);
  const ranges = [];
  for (const match of raw.matchAll(/[\s\S][\u0300-\u036f]*/gu)) {
    for (let i = 0; i < foldSearchText(match[0]).length; i += 1) ranges.push({ start: match.index, end: match.index + match[0].length });
  }
  const merged = [];
  for (const [start, end] of positions.sort((a, b) => a[0] - b[0])) {
    const last = merged[merged.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  let cursor = 0;
  let output = '';
  for (const [start, end] of merged) {
    const first = ranges[start]; const last = ranges[end - 1];
    if (!first || !last) continue;
    output += escapeHtml(raw.slice(cursor, first.start)) + `<mark class="message-search-hit">${escapeHtml(raw.slice(first.start, last.end))}</mark>`;
    cursor = last.end;
  }
  return output + escapeHtml(raw.slice(cursor));
}

function formatSearchMessageTimestamp(value) {
  if (!value) return 'Sem data';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return 'Sem data';
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(date);
}

function executarBuscaGlobal(value, pagina = 1, imediata = false, paginaReajustada = false) {
  cancelarRequisicaoBuscaGlobal();
  const modal = document.getElementById('globalSearchModal');
  if (!modal.classList.contains('active')) return;
  const sequence = globalSearchSequence;
  const userId = Number(usuarioAtual?.id);
  const query = String(value || '').trim().slice(0, 200);
  const results = document.getElementById('globalSearchResults');
  const status = document.getElementById('globalSearchStatus');
  const error = document.getElementById('globalSearchError');
  const senderId = document.getElementById('globalSearchSender').value;
  const fromValue = document.getElementById('globalSearchFrom').value;
  const toValue = document.getElementById('globalSearchTo').value;
  const filesOnly = document.getElementById('globalSearchFiles').checked;
  const activeFilters = [senderId, fromValue, toValue, filesOnly].filter(Boolean).length;
  document.getElementById('globalSearchFilterCount').textContent = activeFilters ? `${activeFilters} ${activeFilters === 1 ? 'ativo' : 'ativos'}` : 'Remetente, período e arquivos';
  const scoped = document.getElementById('globalSearchScope').value === 'conversa';
  globalSearchPage = pagina;
  globalSearchTotalPages = 0;
  error.classList.add('hidden');
  results.replaceChildren();
  atualizarControlesBuscaGlobal(false);
  if (query.length === 1 || (!query && !senderId && !fromValue && !toValue && !filesOnly)) {
    status.textContent = 'Digite pelo menos 2 caracteres ou escolha um filtro para pesquisar todo o histórico.';
    return;
  }
  if (fromValue && toValue && fromValue > toValue) {
    status.textContent = 'A data inicial deve ser anterior ou igual à data final.';
    return;
  }
  if (scoped && !globalSearchConversation) { status.textContent = 'Abra uma conversa para pesquisar neste escopo.'; return; }
  const params = new URLSearchParams({ q: query, pagina: String(pagina), por_pagina: '40' });
  if (senderId) params.set('senderId', senderId);
  if (fromValue) params.set('data_inicio', fromValue);
  if (toValue) params.set('data_fim', toValue);
  if (filesOnly) params.set('filesOnly', 'true');
  if (scoped) { params.set('tipoChat', globalSearchConversation.tipo); params.set('chatId', String(globalSearchConversation.id)); }
  status.textContent = 'Buscando em todo o histórico…';
  atualizarControlesBuscaGlobal(true);
  const valid = () => sequence === globalSearchSequence && Number(usuarioAtual?.id) === userId && modal.classList.contains('active');
  globalSearchTimer = setTimeout(async () => {
    const controller = new AbortController();
    globalSearchController = controller;
    try {
      const response = await fetch(`/api/busca-global?${params}`, { headers: authHeaders(), signal: controller.signal });
      if (!valid()) return;
      if (!response.ok) throw new Error(response.status === 401 ? 'Sua sessão expirou. Entre novamente.' : response.status === 403 ? 'Você não tem acesso a esta conversa.' : response.status === 400 ? 'Confira os termos e os filtros informados.' : 'Não foi possível concluir a pesquisa.');
      const data = await response.json();
      if (!valid()) return;
      const encontrados = Array.isArray(data.resultados) ? data.resultados : [];
      const total = Number(data.total) || 0;
      globalSearchPage = Number(data.pagina) || pagina;
      globalSearchTotalPages = Number(data.total_paginas) || 0;
      if (total > 0 && !encontrados.length) {
        if (!paginaReajustada && globalSearchPage > Math.max(1, globalSearchTotalPages)) {
          executarBuscaGlobal(query, Math.max(1, globalSearchTotalPages), true, true);
          return;
        }
        // Uma segunda alteração concorrente não deve gerar repetição sem limite
        // nem uma faixa inválida, como 0–-1. O próximo retry parte da página 1.
        globalSearchPage = 1;
        status.textContent = `${total} ${total === 1 ? 'mensagem encontrada' : 'mensagens encontradas'}. Os resultados mudaram durante a pesquisa.`;
        document.getElementById('globalSearchErrorText').textContent = 'Atualize a pesquisa para abrir a primeira página dos resultados atuais.';
        error.classList.remove('hidden');
        return;
      }
      const first = encontrados.length ? (globalSearchPage - 1) * 40 + 1 : 0;
      status.textContent = total ? `${first}–${first + encontrados.length - 1} de ${total} ${total === 1 ? 'mensagem encontrada' : 'mensagens encontradas'}` : `Nenhuma mensagem encontrada ${scoped ? 'nesta conversa' : 'nas suas conversas'}. Tente outro trecho ou altere os filtros.`;
      results.innerHTML = encontrados.map(item => `<button type="button" class="global-search-result"><strong>${escapeHtml(item.chatNome)} · ${escapeHtml(item.usuario_nome || 'Usuário')}</strong><span class="search-result-preview">${destacarTermosBusca(item.conteudo || '', query)}</span><small>${escapeHtml(formatSearchMessageTimestamp(item.criado_em))} <span aria-hidden="true">·</span> Abrir no contexto</small></button>`).join('');
      results.querySelectorAll('.global-search-result').forEach((button, index) => {
        const item = encontrados[index];
        button.addEventListener('click', () => abrirResultadoBusca(item.tipoChat, Number(item.chatId), item.chatNome, Number(item.id)));
      });
      results.scrollTop = 0;
    } catch (err) {
      if (!valid() || err.name === 'AbortError') return;
      status.textContent = 'A pesquisa não foi concluída.';
      document.getElementById('globalSearchErrorText').textContent = navigator.onLine === false ? 'Você está sem conexão. Reconecte e tente novamente.' : err.message || 'Não foi possível concluir a pesquisa.';
      error.classList.remove('hidden');
    } finally {
      if (valid()) { globalSearchController = null; atualizarControlesBuscaGlobal(false); }
    }
  }, imediata ? 0 : 300);
}

async function abrirResultadoBusca(tipo, id, nome, messageId) {
  if (globalSearchOpeningResult) return;
  globalSearchOpeningResult = true;
  const sequence = globalSearchSequence;
  const userId = Number(usuarioAtual?.id);
  const status = document.getElementById('globalSearchStatus');
  status.textContent = 'Abrindo mensagem no contexto…';
  try {
    const loaded = await carregarChat(tipo, id, nome, { aroundMessageId: messageId });
    if (sequence !== globalSearchSequence || Number(usuarioAtual?.id) !== userId) return;
    if (!loaded) {
      status.textContent = 'Não foi possível abrir essa mensagem. Ela pode ter sido removida ou o acesso mudou. Os resultados continuam disponíveis.';
      return;
    }
    globalSearchOpeningResult = false;
    globalSearchContext = true;
    renderMessages({ scrollToBottom: false });
    fecharBuscaGlobal(false);
    const row = document.querySelector(`[data-message-id="${Number(messageId)}"]`);
    if (row) { row.tabIndex = -1; row.focus({ preventScroll: true }); }
  } finally { if (sequence === globalSearchSequence) globalSearchOpeningResult = false; }
}

function exportarConversaTxt() {
  if (!tipoChat || !chatIdAtual || !currentMessagesCache.length) {
    mostrarNotificacao('Abra uma conversa com mensagens para exportar', 'error');
    return;
  }
  const title = document.getElementById('headerTitle').textContent || 'Conversa';
  const lines = [
    `Exportacao da conversa: ${title}`,
    `Gerado em: ${formatMessageTimestamp(new Date())}`,
    ''
  ];
  currentMessagesCache.forEach((message) => {
    const author = message.usuarioNome || message.usuario_nome || 'Usuario';
    lines.push(`[${formatMessageTimestamp(message.criado_em)}] ${author}: ${getMessageCopyText(message)}`);
  });
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `conversa-${Date.now()}.txt`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Busca TODAS as mensagens da conversa aberta (sem paginacao). Usado pela
// galeria de midia e pela exportacao em PDF, que precisam do historico completo.
async function fetchTodasMensagensConversa() {
  const endpoint = tipoChat === 'grupo'
    ? `/api/mensagens/grupo/${chatIdAtual}`
    : `/api/mensagens/privadas/${chatIdAtual}`;
  const resp = await fetch(endpoint, { headers: authHeaders() });
  if (!resp.ok) throw new Error('Falha ao carregar mensagens');
  const payload = await resp.json();
  const arr = Array.isArray(payload) ? payload : (payload.mensagens || []);
  return arr.map((m) => normalizeMessage({ ...m, usuarioNome: m.usuario_nome, usuarioId: m.usuario_id }));
}

// Exporta a conversa aberta em PDF usando a impressao do navegador (sem
// dependencias): abre uma janela com o conteudo formatado e dispara o print,
// onde o usuario escolhe "Salvar como PDF".
async function exportarConversaPdf() {
  if (!tipoChat || !chatIdAtual) {
    mostrarNotificacao('Abra uma conversa para exportar', 'error');
    return;
  }
  const title = document.getElementById('headerTitle').textContent || 'Conversa';
  let mensagens;
  try {
    mensagens = await fetchTodasMensagensConversa();
  } catch (_e) {
    mostrarNotificacao('Não foi possível carregar a conversa', 'error');
    return;
  }
  if (!mensagens.length) {
    mostrarNotificacao('Conversa sem mensagens para exportar', 'error');
    return;
  }
  const linhas = mensagens.map((m) => {
    const autor = escapeHtml(m.usuarioNome || m.usuario_nome || 'Usuário');
    const hora = escapeHtml(formatMessageTimestamp(m.criado_em));
    const texto = escapeHtml(getMessageCopyText(m) || '').replace(/\n/g, '<br>');
    return `<div class="msg"><div class="meta"><span class="autor">${autor}</span><span class="hora">${hora}</span></div><div class="texto">${texto}</div></div>`;
  }).join('');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
    <style>
      body{font-family:Arial,Helvetica,sans-serif;color:#142033;margin:32px;}
      h1{font-size:18px;margin:0 0 4px;}
      .sub{color:#64748b;font-size:12px;margin-bottom:20px;}
      .msg{padding:8px 0;border-bottom:1px solid #eef1f4;}
      .meta{font-size:11px;margin-bottom:2px;}
      .autor{font-weight:700;color:#1668ff;}
      .hora{color:#94a3b8;margin-left:8px;}
      .texto{font-size:13px;white-space:pre-wrap;}
    </style></head><body>
    <h1>${escapeHtml(title)}</h1>
    <div class="sub">Cartório Dias de Castro — exportado em ${escapeHtml(formatMessageTimestamp(new Date()))} · ${mensagens.length} mensagens</div>
    ${linhas}
    <script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script>
    </body></html>`;
  const win = window.open('', '_blank');
  if (!win) {
    mostrarNotificacao('Permita pop-ups para exportar em PDF', 'error');
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}

function fecharGaleriaConversa() {
  const overlay = document.getElementById('mediaGalleryOverlay');
  if (overlay) overlay.remove();
}

// Galeria de midia: reune imagens, videos e PDFs da conversa aberta num grid.
async function abrirGaleriaConversa() {
  if (!tipoChat || !chatIdAtual) {
    mostrarNotificacao('Abra uma conversa para ver a galeria', 'error');
    return;
  }
  fecharGaleriaConversa();
  const title = document.getElementById('headerTitle').textContent || 'Conversa';
  let mensagens;
  try {
    mensagens = await fetchTodasMensagensConversa();
  } catch (_e) {
    mostrarNotificacao('Não foi possível carregar a galeria', 'error');
    return;
  }
  const midias = mensagens.filter((m) => m.tipo === 'arquivo' && !m.arquivo_expirado_em
    && (isImageAttachment(m) || isVideoAttachment(m) || isPdfAttachment(m)));
  const itensHtml = midias.length
    ? midias.map((m) => {
        const url = escapeHtml(m.arquivo_url || '');
        const nome = escapeHtml(m.arquivo_nome_original || 'arquivo');
        let thumb;
        // Imagens usam a miniatura protegida (menor e mais rapida); video/PDF usam
        // o arquivo original protegido. Ambos exigem uma sessão autenticada, por
        // isso passam por data-secure-* + hydrateSecureAttachments em vez de um
        // src direto (que resultaria em 404, pois /uploads nao e publico).
        if (isImageAttachment(m)) thumb = `<img src="${ATTACHMENT_PLACEHOLDER_SRC}" data-secure-thumb="${url}" alt="${nome}" loading="lazy">`;
        else if (isVideoAttachment(m)) thumb = `<video data-secure-attachment="${url}" muted preload="metadata"></video><span class="media-badge">Vídeo</span>`;
        else thumb = `<span class="media-pdf">PDF</span>`;
        return `<button type="button" class="media-item" onclick="abrirVisualizadorArquivo(${Number(m.id)})" title="${nome}">${thumb}<span class="media-name">${nome}</span></button>`;
      }).join('')
    : '<div class="media-empty">Nenhuma mídia nesta conversa.</div>';
  const overlay = document.createElement('div');
  overlay.id = 'mediaGalleryOverlay';
  overlay.className = 'media-gallery-overlay';
  overlay.innerHTML = `
    <div class="media-gallery">
      <div class="media-gallery-head">
        <strong>Galeria — ${escapeHtml(title)}</strong>
        <button type="button" class="media-close" aria-label="Fechar galeria">&times;</button>
      </div>
      <div class="media-grid">${itensHtml}</div>
    </div>`;
  overlay.addEventListener('click', (ev) => { if (ev.target === overlay) fecharGaleriaConversa(); });
  overlay.querySelector('.media-close').addEventListener('click', fecharGaleriaConversa);
  document.body.appendChild(overlay);
  hydrateSecureAttachments(overlay);
}

function upsertMessageInCache(message, { scrollToBottom } = {}) {
  const normalized = normalizeMessage(message);
  const container = document.getElementById('messagesContainer');
  const nearBottom = container && container.scrollHeight - container.scrollTop - container.clientHeight < 100;
  const isOwnMessage = Number(normalized.usuarioId || normalized.usuario_id) === Number(usuarioAtual?.id);
  const index = currentMessagesCache.findIndex((item) => Number(item.id) === Number(normalized.id));
  if (index >= 0) currentMessagesCache[index] = { ...currentMessagesCache[index], ...normalized };
  else currentMessagesCache.push(normalized);
  currentMessagesCache.sort((a, b) => toTimestamp(a.criado_em) - toTimestamp(b.criado_em));
  renderMessages({ scrollToBottom: scrollToBottom ?? (nearBottom || isOwnMessage) });
}

function replaceTemporaryMessage(clientTempId, message, { scrollToBottom = true } = {}) {
  const normalized = normalizeMessage(message);
  const index = clientTempId
    ? currentMessagesCache.findIndex((item) => String(item.client_temp_id || '') === String(clientTempId))
    : -1;
  if (index >= 0) {
    currentMessagesCache[index] = { ...currentMessagesCache[index], ...normalized, client_temp_id: null };
  } else {
    currentMessagesCache.push(normalized);
  }
  currentMessagesCache.sort((a, b) => toTimestamp(a.criado_em) - toTimestamp(b.criado_em));
  renderMessages({ scrollToBottom });
}

function marcarMensagensComoLidasNaTela(remetenteId) {
  currentMessagesCache = currentMessagesCache.map((message) => (
    Number(message.usuarioId) === Number(usuarioAtual.id)
      ? { ...message, lido: 1 }
      : message
  ));
  renderMessages();

  const key = getChatKey('privado', remetenteId);
  unreadState[key] = 0;
  renderContatos();
  updateBrowserTitle();
}

function marcarMensagensComoEntreguesNaTela() {
  currentMessagesCache = currentMessagesCache.map((message) => (
    Number(message.usuarioId) === Number(usuarioAtual.id) && !message.entregue
      ? { ...message, entregue: 1 }
      : message
  ));
  renderMessages();
}

function removerMensagemDaTela(messageId) {
  currentMessagesCache = currentMessagesCache.filter((message) => Number(message.id) !== Number(messageId));
  if (Number(activeReplyMessageId) === Number(messageId)) activeReplyMessageId = null;
  if (Number(editingMessageId) === Number(messageId)) {
    editingMessageId = null;
    restaurarRascunhoAtual();
  }
  atualizarBarraContexto();
  renderMessages();
}

async function marcarConversaComoNaoLida(messageId, contatoId) {
  try {
    if (tipoChat !== 'privado' || !contatoId) return;

    const response = await fetch(`/api/conversas/privadas/${Number(contatoId)}/marcar-nao-lida`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ messageId: Number(messageId) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao marcar conversa como não lida', 'error');
      return;
    }

    const key = getChatKey('privado', contatoId);
    unreadState[key] = Math.max(getPrivateChatUnreadCount(contatoId), Number(data.naoLidas) || 1);
    renderContatos();
    updateBrowserTitle();
    mostrarNotificacao('Conversa marcada como não lida', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao marcar conversa como não lida: ' + err.message, 'error');
  }
}

async function atualizarChatAposExclusao(data) {
  removerMensagemDaTela(data.messageId);

  if (data.tipoChat === 'grupo') {
    await carregarGrupos();
  } else {
    await carregarResumoConversas();
    await carregarContatos();
  }

  updateBrowserTitle();
}

async function apagarMensagem(messageId) {
  if (!confirm('Apagar esta mensagem?')) return;

  try {
    const response = await fetch(`/api/mensagens/${messageId}`, {
      method: 'DELETE',
      headers: authHeaders()
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao apagar mensagem', 'error');
      return;
    }

    await atualizarChatAposExclusao(data);
    mostrarNotificacao('Mensagem apagada com sucesso', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao apagar mensagem: ' + err.message, 'error');
  }
}

function posicionarMenuAcoes(menu) {
  if (!menu?.open) {
    menu?.classList.remove('open-up');
    return;
  }
  const actions = menu.querySelector('.message-actions');
  const container = menu.closest('.messages-container');
  if (!actions || !container) return;
  menu.classList.remove('open-up');
  const bounds = container.getBoundingClientRect();
  const trigger = menu.getBoundingClientRect();
  const actionsBounds = actions.getBoundingClientRect();
  if (actionsBounds.bottom > bounds.bottom && trigger.top - bounds.top > bounds.bottom - trigger.bottom) {
    menu.classList.add('open-up');
  }
}

function alternarReacaoRapida(messageId, event) {
  const trigger = event?.currentTarget;
  const menu = trigger?.closest('.message-action-menu');
  const picker = menu?.querySelector(`#reaction-picker-${Number(messageId)}`);
  if (!picker) return;
  const opening = picker.hidden;
  picker.hidden = !opening;
  trigger.setAttribute('aria-expanded', String(opening));
  posicionarMenuAcoes(menu);
  if (opening) picker.querySelector('button')?.focus();
}

async function alternarReacao(messageId, emoji) {
  try {
    const response = await fetch(`/api/mensagens/${messageId}/reacoes`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ emoji })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao reagir à mensagem', 'error');
      return;
    }

    upsertMessageInCache({ ...data.message, showReactionPicker: false }, { scrollToBottom: false });
  } catch (err) {
    mostrarNotificacao('Erro ao reagir: ' + err.message, 'error');
  }
}

async function salvarEdicaoMensagem() {
  const conteudo = document.getElementById('messageInput').value.trim();
  if (!editingMessageId || !conteudo) return;
  const editedId = Number(editingMessageId);
  const ownerId = Number(usuarioAtual?.id);
  const key = getCurrentChatKey();

  try {
    const response = await fetch(`/api/mensagens/${editedId}`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ conteudo })
    });

    const data = await response.json();
    if (Number(usuarioAtual?.id) !== ownerId || !sessaoAtiva) return;
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao editar mensagem', 'error');
      return;
    }

    if (getCurrentChatKey() === key) upsertMessageInCache(data.message);
    lastPreviewState[key] = `Voce: ${conteudo}`;
    lastTimeState[key] = formatTime(data.message.editado_em || data.message.criado_em);
    lastTimestampState[key] = toTimestamp(data.message.editado_em || data.message.criado_em);
    if (key.startsWith('grupo-')) renderGrupos();
    else renderContatos();
    if (getCurrentChatKey() === key && Number(editingMessageId) === editedId && document.getElementById('messageInput').value.trim() === conteudo) {
      limparContextoMensagem();
    }
    mostrarNotificacao('Mensagem editada com sucesso', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao editar: ' + err.message, 'error');
  }
}

function emitirDigitando() {
  if (!socket || !tipoChat || !chatIdAtual) return;

  socket.emit('digitando', {
    tipo: tipoChat,
    chatId: chatIdAtual,
    usuarioId: usuarioAtual.id,
    usuarioNome: usuarioAtual.nome
  });
}

function getDraftStorageKey(key, userId = usuarioAtual?.id) {
  const owner = Number(userId);
  if (!Number.isSafeInteger(owner) || owner < 1 || !/^(grupo|privado)-[1-9]\d*$/.test(String(key || ''))) return null;
  return `${DRAFTS_KEY}.${owner}.${key}`;
}

function getDraftForKey(key, userId = usuarioAtual?.id) {
  const storageKey = getDraftStorageKey(key, userId);
  if (!storageKey) return '';
  if (draftVolatileValues.has(storageKey)) return draftVolatileValues.get(storageKey);
  try {
    return localStorage.getItem(storageKey) || '';
  } catch (_err) {
    return '';
  }
}

function setDraftForKey(key, value, userId = usuarioAtual?.id) {
  const storageKey = getDraftStorageKey(key, userId);
  if (!storageKey) return false;
  const text = String(value || '');
  const draft = text.trim() ? text : '';
  try {
    if (draft) localStorage.setItem(storageKey, draft);
    else localStorage.removeItem(storageKey);
    draftVolatileValues.delete(storageKey);
    return true;
  } catch (_err) {
    // Retém o texto nesta sessão, mesmo quando o navegador não permite gravar.
    draftVolatileValues.set(storageKey, draft);
    return false;
  }
}

function getDraftIndicatorHtml(key) {
  if (!getDraftStorageKey(key)) return '';
  return `<span class="chat-draft-indicator${getDraftForKey(key) ? '' : ' hidden'}" data-draft-key="${key}">Rascunho</span>`;
}

function atualizarIndicadoresRascunho(key) {
  if (!getDraftStorageKey(key)) return;
  const hasDraft = Boolean(getDraftForKey(key));
  document.querySelectorAll(`[data-draft-key="${key}"]`).forEach((indicator) => indicator.classList.toggle('hidden', !hasDraft));
}

function salvarRascunhoAtual() {
  const key = getCurrentChatKey();
  const input = document.getElementById('messageInput');
  if (!sessaoAtiva || !key || !input || editingMessageId) return;
  setDraftForKey(key, input.value);
  atualizarIndicadoresRascunho(key);
}

function restaurarRascunhoAtual() {
  const key = getCurrentChatKey();
  const input = document.getElementById('messageInput');
  if (!key || !input) return;
  input.value = getDraftForKey(key);
  autoResizeComposer();
}

function limparRascunhoAtual() {
  const key = getCurrentChatKey();
  if (!sessaoAtiva || !key) return;
  setDraftForKey(key, '');
  atualizarIndicadoresRascunho(key);
}

function getMentionableUsersForCurrentChat() {
  if (tipoChat !== 'grupo' || !chatIdAtual) return [];
  const grupo = gruposCache.find((item) => Number(item.id) === Number(chatIdAtual));
  const membros = new Set(Array.isArray(grupo?.membros) ? grupo.membros.map(Number) : []);
  return contatosCache
    .filter((user) => !membros.size || membros.has(Number(user.id)))
    .filter((user) => Number(user.id) !== Number(usuarioAtual?.id))
    .map((user) => ({
      id: Number(user.id),
      nome: user.nome || user.email || `#${user.id}`,
      email: user.email || ''
    }))
    .sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
}

function getMentionTrigger(input) {
  if (!input || tipoChat !== 'grupo') return null;
  const cursor = Number(input.selectionStart || 0);
  const before = input.value.slice(0, cursor);
  const match = /(^|\s)@([^\s@]{0,32})$/.exec(before);
  if (!match) return null;
  const query = match[2] || '';
  return {
    query,
    start: cursor - query.length - 1,
    end: cursor
  };
}

function fecharSugestoesMencao() {
  mentionSuggestionsState = { active: false, query: '', start: -1, end: -1, selected: 0, items: [] };
  const box = document.getElementById('mentionSuggestions');
  if (box) box.classList.add('hidden');
}

function renderSugestoesMencao() {
  const box = document.getElementById('mentionSuggestions');
  if (!box) return;
  const { items, selected } = mentionSuggestionsState;
  if (!items.length) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }
  box.innerHTML = items.map((user, index) => `
    <button class="mention-suggestion ${index === selected ? 'active' : ''}" type="button" role="option" aria-selected="${index === selected ? 'true' : 'false'}" onclick="selecionarSugestaoMencao(${index})">
      <span class="mention-avatar">${escapeHtml(initials(user.nome))}</span>
      <span class="mention-text">
        <strong>${escapeHtml(user.nome)}</strong>
        <small>${escapeHtml(user.email)}</small>
      </span>
    </button>
  `).join('');
  box.classList.remove('hidden');
}

function atualizarSugestoesMencao() {
  const input = document.getElementById('messageInput');
  const trigger = getMentionTrigger(input);
  if (!trigger) {
    fecharSugestoesMencao();
    return;
  }
  const query = normalizeSearchText(trigger.query);
  const items = getMentionableUsersForCurrentChat()
    .filter((user) => {
      const nome = normalizeSearchText(user.nome);
      const email = normalizeSearchText(user.email);
      return !query || nome.includes(query) || email.includes(query);
    })
    .slice(0, 8);
  mentionSuggestionsState = {
    active: items.length > 0,
    query,
    start: trigger.start,
    end: trigger.end,
    selected: 0,
    items
  };
  renderSugestoesMencao();
}

function selecionarSugestaoMencao(index = mentionSuggestionsState.selected) {
  const input = document.getElementById('messageInput');
  const user = mentionSuggestionsState.items[index];
  if (!input || !user) return false;
  const before = input.value.slice(0, mentionSuggestionsState.start);
  const after = input.value.slice(mentionSuggestionsState.end);
  const mentionText = `@${user.nome} `;
  input.value = `${before}${mentionText}${after}`;
  const cursor = before.length + mentionText.length;
  input.selectionStart = cursor;
  input.selectionEnd = cursor;
  fecharSugestoesMencao();
  autoResizeComposer();
  salvarRascunhoAtual();
  input.focus();
  return true;
}

function navegarSugestoesMencao(delta) {
  if (!mentionSuggestionsState.items.length) return false;
  const total = mentionSuggestionsState.items.length;
  mentionSuggestionsState.selected = (mentionSuggestionsState.selected + delta + total) % total;
  renderSugestoesMencao();
  return true;
}

function alternarAgendamentoMensagem(event) {
  event?.stopPropagation?.();
  if (!tipoChat || !chatIdAtual) {
    mostrarNotificacao('Abra uma conversa para agendar mensagem', 'error');
    return;
  }
  const panel = document.getElementById('schedulePanel');
  if (!panel) return;
  panel.classList.toggle('hidden');
  const input = document.getElementById('scheduleDateTimeInput');
  if (input && !input.value) {
    const date = new Date(Date.now() + 60 * 60 * 1000);
    date.setMinutes(Math.ceil(date.getMinutes() / 5) * 5, 0, 0);
    input.value = date.toISOString().slice(0, 16);
  }
}

async function agendarMensagemAtual() {
  if (!tipoChat || !chatIdAtual) return;
  if (editingMessageId) {
    mostrarNotificacao('Conclua ou cancele a edição antes de agendar uma mensagem', 'error');
    return;
  }
  const messageInput = document.getElementById('messageInput');
  const dateInput = document.getElementById('scheduleDateTimeInput');
  const originalDraft = String(messageInput?.value || '');
  const conteudo = originalDraft.trim();
  const ownerId = Number(usuarioAtual?.id);
  const draftKey = getCurrentChatKey();
  const enviarEm = dateInput?.value ? new Date(dateInput.value).toISOString() : '';
  if (!conteudo) {
    mostrarNotificacao('Escreva a mensagem antes de agendar', 'error');
    return;
  }
  if (!enviarEm || Number.isNaN(new Date(enviarEm).getTime()) || new Date(enviarEm).getTime() <= Date.now() + 30000) {
    mostrarNotificacao('Escolha uma data e hora futura', 'error');
    return;
  }
  salvarRascunhoAtual();
  try {
    const response = await fetch(`/api/conversas/${tipoChat}/${chatIdAtual}/agendar`, {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ conteudo, enviarEm })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Erro ao agendar mensagem');
    if (Number(usuarioAtual?.id) !== ownerId || !sessaoAtiva) return;
    if (getDraftForKey(draftKey, ownerId) === originalDraft) {
      setDraftForKey(draftKey, '', ownerId);
      atualizarIndicadoresRascunho(draftKey);
    }
    if (getCurrentChatKey() === draftKey && !editingMessageId && messageInput?.value === originalDraft) {
      messageInput.value = '';
      autoResizeComposer();
      document.getElementById('schedulePanel')?.classList.add('hidden');
    }
    mostrarNotificacao('Mensagem agendada', 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

function enviarMensagem() {
  const input = document.getElementById('messageInput');
  const conteudo = input.value.trim();
  if (!tipoChat || !chatIdAtual) return;
  if (editingMessageId) {
    salvarEdicaoMensagem();
    return;
  }
  if (!conteudo) return;
  if (!socket?.connected) {
    salvarRascunhoAtual();
    mostrarNotificacao('Sem conexão com o chat. Seu texto foi mantido para tentar novamente.', 'error');
    return;
  }

  const key = getChatKey(tipoChat, chatIdAtual);
  lastPreviewState[key] = `Voce: ${conteudo}`;
  lastTimeState[key] = formatTime();
  lastTimestampState[key] = Date.now();
  const replyToId = activeReplyMessageId ? Number(activeReplyMessageId) : null;

  if (tipoChat === 'grupo') {
    socket.emit('mensagem-grupo', {
      grupoId: chatIdAtual,
      usuarioId: usuarioAtual.id,
      usuarioNome: usuarioAtual.nome,
      conteudo,
      replyToId
    });
    renderGrupos();
  } else {
    const clientTempId = `temp-${Date.now()}`;
    const replyMessage = replyToId ? getMessageByIdFromCache(replyToId) : null;
    upsertMessageInCache({
      id: Date.now(),
      client_temp_id: clientTempId,
      conteudo,
      usuarioNome: usuarioAtual.nome,
      criado_em: new Date().toISOString(),
      lido: 0,
      usuarioId: usuarioAtual.id,
      tipo: 'texto',
      reply_to_id: replyToId,
      reply_preview: replyMessage ? {
        id: replyMessage.id,
        usuario_nome: replyMessage.usuarioNome || replyMessage.usuario_nome || 'Mensagem',
        conteudo: getMessageSnippet(replyMessage)
      } : null
    });

    socket.emit('mensagem-privada', {
      remetente_id: usuarioAtual.id,
      destinatario_id: chatIdAtual,
      remetenteNome: usuarioAtual.nome,
      conteudo,
      replyToId,
      client_temp_id: clientTempId
    });

    renderContatos();
  }

  updateBrowserTitle();
  input.value = '';
  limparRascunhoAtual();
  autoResizeComposer();
  input.focus();
  fecharEmojiPicker();
  fecharStickerPicker();
  activeReplyMessageId = null;
  atualizarBarraContexto();
}

async function enviarArquivoSelecionado(arquivo, options = {}) {
  const input = document.getElementById('fileInput');
  const clearInput = options.clearInput !== false;
  if (!arquivo) return;
  const uploadFile = await normalizeUploadFile(arquivo);
  if (!tipoChat || !chatIdAtual) {
    mostrarNotificacao('Selecione um grupo ou contato antes de enviar arquivo', 'error');
    if (clearInput) input.value = '';
    return;
  }

  try {
    setUploadStatus(`Enviando ${uploadFile.name}...`);
    const formData = new FormData();
    formData.append('arquivo', uploadFile);
    formData.append('tipoChat', tipoChat);
    formData.append('chatId', chatIdAtual);
    if (activeReplyMessageId) formData.append('replyToId', activeReplyMessageId);

    const response = await fetch('/api/upload', {
      method: 'POST',
      body: formData
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.erro || 'Erro ao enviar arquivo');
    }

    const key = getChatKey(tipoChat, chatIdAtual);
    lastPreviewState[key] = `Voce: ${getAttachmentKindLabel(data)}: ${data.arquivo_nome_original}`;
    lastTimeState[key] = formatTime(data.criado_em || new Date());
    lastTimestampState[key] = toTimestamp(data.criado_em || new Date());

    upsertMessageInCache({
      ...data,
      usuarioNome: usuarioAtual.nome,
      usuarioId: usuarioAtual.id,
      tipo: 'arquivo',
      showReactionPicker: false
    });
    adicionarFigurinhaSalva(normalizeMessage({
      ...data,
      usuarioNome: usuarioAtual.nome,
      usuarioId: usuarioAtual.id,
      tipo: 'arquivo'
    }));

    if (tipoChat === 'grupo') renderGrupos();
    else renderContatos();

    setUploadStatus(`Arquivo enviado: ${uploadFile.name}`);
    setTimeout(() => setUploadStatus(''), 4000);
    activeReplyMessageId = null;
    atualizarBarraContexto();
  } catch (err) {
    setUploadStatus('');
    mostrarNotificacao(err.message, 'error');
  } finally {
    if (clearInput) input.value = '';
  }
}

async function enviarArquivo() {
  const input = document.getElementById('fileInput');
  const arquivo = input.files[0];
  await enviarArquivoSelecionado(arquivo, { clearInput: true });
}

async function confirmarEnvioArquivo(arquivo, origem = 'arquivo') {
  if (!arquivo) return;
  const tamanho = formatFileSize(arquivo.size);
  const ok = confirm(`Enviar ${origem}?\n\n${arquivo.name || 'arquivo'} (${tamanho})`);
  if (!ok) return;
  await enviarArquivoSelecionado(arquivo, { clearInput: origem !== 'imagem colada' });
}

async function lidarColarArquivo(event) {
  const items = Array.from(event.clipboardData?.items || []);
  const files = items
    .filter((item) => item.kind === 'file')
    .map((item) => normalizeClipboardFile(item.getAsFile()))
    .filter(Boolean);

  if (!files.length) return;

  event.preventDefault();
  await confirmarEnvioArquivo(files[0], files[0]?.type?.startsWith('image/') ? 'imagem colada' : 'arquivo colado');
}

function enviarSeEnter(event) {
  if (mentionSuggestionsState.active) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      navegarSugestoesMencao(1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      navegarSugestoesMencao(-1);
      return;
    }
    if (event.key === 'Enter' || event.key === 'Tab') {
      event.preventDefault();
      selecionarSugestaoMencao();
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      fecharSugestoesMencao();
      return;
    }
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    fecharSugestoesMencao();
    enviarMensagem();
  }
}

async function carregarUsuariosAdmin() {
  try {
    const response = await fetch('/api/admin/usuarios', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar usuários');
    const usuarios = await response.json();
    adminUsuariosCache = Array.isArray(usuarios) ? usuarios : [];
    renderGrupoMembrosSelector();
    preencherGrupoEdicao();
    const tbody = document.getElementById('adminUsuariosTable');
    tbody.innerHTML = '';

    adminUsuariosCache.forEach(usuario => {
      const tr = document.createElement('tr');
      const online = onlineState.has(Number(usuario.id));
      tr.innerHTML = `
        <td>${escapeHtml(usuario.nome)}</td>
        <td>${escapeHtml(usuario.email)}</td>
        <td>${usuario.admin ? 'Sim' : 'Não'}</td>
        <td>${usuario.ativo ? (online ? 'Ativo / Online' : 'Ativo') : 'Inativo'}${usuario.senha_antiga_precisa_redefinir ? '<div class="status-chip offline" style="margin-top:4px">Senha antiga — redefinição necessária</div>' : ''}</td>
        <td class="table-actions">
          <button class="mini-btn btn-secondary" onclick="redefinirSenhaTemporariaUsuario(${usuario.id}, '${escapeHtml(usuario.nome).replace(/'/g, "\\'")}')">Redefinir senha</button>
          ${Number(usuario.id) !== Number(usuarioAtual.id) ? `<button class="mini-btn btn-danger" onclick="desativarUsuario(${usuario.id})">Desativar</button>` : '-'}
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error(err);
    mostrarNotificacao('Erro ao carregar usuários', 'error');
  }
}

function renderAgendamentoBackupAdmin() {
  const ativo = document.getElementById('adminBackupAutoAtivo');
  const horario = document.getElementById('adminBackupAutoHorario');
  const manter = document.getElementById('adminBackupAutoManter');
  const status = document.getElementById('adminBackupAutoStatus');
  if (!ativo || !horario || !manter || !status) return;

  const config = adminBackupAgendamento || {
    ativo: false,
    horario: '18:00',
    manterQuantidade: 3,
    timezone: 'America/Sao_Paulo',
    ultimaExecucaoEm: null
  };

  ativo.checked = Boolean(config.ativo);
  horario.value = config.horario || '18:00';
  manter.value = 'Manter somente os 3 últimos';

  const ultimaExecucao = config.ultimaExecucaoEm
    ? ` Ultimo backup automatico: ${formatMessageTimestamp(config.ultimaExecucaoEm)}.`
    : '';

  status.textContent = config.ativo
    ? `Ativo todos os dias as ${config.horario} (${config.timezone || 'America/Sao_Paulo'}). Mantem ${config.manterQuantidade} backups automaticos.${ultimaExecucao}`
    : 'Backup automatico desativado.';
}

async function carregarAgendamentoBackupAdmin() {
  try {
    const response = await fetch('/api/admin/backups/agendamento', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar agendamento');
    adminBackupAgendamento = await response.json();
    renderAgendamentoBackupAdmin();
  } catch (err) {
    adminBackupAgendamento = null;
    renderAgendamentoBackupAdmin();
    mostrarNotificacao('Erro ao carregar agendamento de backup: ' + err.message, 'error');
  }
}

async function salvarAgendamentoBackupAdmin() {
  const ativo = document.getElementById('adminBackupAutoAtivo').checked;
  const horario = document.getElementById('adminBackupAutoHorario').value;
  const manterQuantidade = 3;

  if (!horario) {
    mostrarNotificacao('Escolha um horário para o backup automático', 'error');
    return;
  }

  try {
    const response = await fetch('/api/admin/backups/agendamento', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ativo, horario, manterQuantidade })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao salvar agendamento');
    adminBackupAgendamento = data;
    renderAgendamentoBackupAdmin();
    mostrarNotificacao('Agendamento de backup salvo com sucesso', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao salvar agendamento: ' + err.message, 'error');
  }
}

function renderBackupsAdmin() {
  const select = document.getElementById('adminBackupSelect');
  const list = document.getElementById('adminBackupList');
  if (!select || !list) return;

  select.innerHTML = '<option value="">Selecione um backup</option>';

  if (!adminBackupsCache.length) {
    adminBackupSelecionadoId = '';
    list.textContent = 'Nenhum backup encontrado.';
    return;
  }

  adminBackupsCache.forEach((backup) => {
    const option = document.createElement('option');
    option.value = backup.id;
    option.textContent = `${backup.nome} - ${formatMessageTimestamp(backup.criado_em)}`;
    select.appendChild(option);
  });

  const backupSelecionadoExiste = adminBackupsCache.some((backup) => backup.id === adminBackupSelecionadoId);
  if (!backupSelecionadoExiste) adminBackupSelecionadoId = adminBackupsCache[0].id;
  select.value = adminBackupSelecionadoId;

  list.innerHTML = adminBackupsCache.map((backup) => `
    <div class="backup-item ${backup.id === adminBackupSelecionadoId ? 'active' : ''}" onclick="selecionarBackupAdmin('${escapeHtml(backup.id).replace(/'/g, "\\'")}')">
      <strong>${escapeHtml(backup.nome || backup.id)}</strong>
      <span>${escapeHtml(formatMessageTimestamp(backup.criado_em))}</span>
      <span>${escapeHtml(backup.criado_por ? `Criado por ${backup.criado_por}` : 'Criacao manual')}</span>
      <span>${escapeHtml(Array.isArray(backup.arquivos) ? backup.arquivos.join(', ') : '')}</span>
    </div>
  `).join('');
}

function sincronizarSelecaoBackup(backupId) {
  adminBackupSelecionadoId = backupId || '';
  renderBackupsAdmin();
}

function selecionarBackupAdmin(backupId) {
  adminBackupSelecionadoId = backupId || '';
  const select = document.getElementById('adminBackupSelect');
  if (select) select.value = adminBackupSelecionadoId;
  renderBackupsAdmin();
}

async function carregarBackupsAdmin() {
  try {
    const response = await fetch('/api/admin/backups', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar backups');
    adminBackupsCache = await response.json();
    if (!Array.isArray(adminBackupsCache)) adminBackupsCache = [];
    renderBackupsAdmin();
  } catch (err) {
    adminBackupsCache = [];
    renderBackupsAdmin();
    mostrarNotificacao('Erro ao carregar backups: ' + err.message, 'error');
  }
}

async function carregarMensagensApagadasAdmin() {
  const list = document.getElementById('adminDeletedMessagesList');
  if (!list) return;
  list.textContent = 'Carregando...';
  try {
    const response = await fetch('/api/admin/mensagens-apagadas', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar mensagens apagadas');
    const mensagens = await response.json();
    if (!Array.isArray(mensagens) || !mensagens.length) {
      list.textContent = 'Nenhuma mensagem apagada registrada.';
      return;
    }
    list.innerHTML = mensagens.map((message) => `
      <div class="backup-item">
        <strong>${escapeHtml(message.conversa_nome || 'Conversa')} · ${escapeHtml(message.usuario_nome || 'Usuario')}</strong>
        <span>${escapeHtml(message.tipo === 'arquivo' ? (message.arquivo_nome_original || 'Arquivo') : (message.conteudo || ''))}</span>
        <span>Enviada: ${escapeHtml(formatMessageTimestamp(message.criado_em))}</span>
        <span>Apagada: ${escapeHtml(formatMessageTimestamp(message.apagada_em))} por ${escapeHtml(message.apagada_por_nome || '')}</span>
      </div>
    `).join('');
  } catch (err) {
    list.textContent = 'Erro ao carregar: ' + err.message;
  }
}

async function gerarBackupAdmin() {
  const nome = document.getElementById('adminBackupNome').value.trim();

  try {
    const response = await fetch('/api/admin/backups', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nome })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao gerar backup', 'error');
      return;
    }

    document.getElementById('adminBackupNome').value = '';
    await carregarBackupsAdmin();
    mostrarNotificacao('Backup gerado com sucesso', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao gerar backup: ' + err.message, 'error');
  }
}

async function importarBackupAdmin() {
  const backupId = adminBackupSelecionadoId || document.getElementById('adminBackupSelect').value;
  if (!backupId) {
    mostrarNotificacao('Selecione um backup para importar', 'error');
    return;
  }

  if (!confirm('Importar este backup vai substituir os JSONs atuais. Deseja continuar?')) {
    return;
  }

  try {
    const response = await fetch('/api/admin/backups/importar', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ backupId })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao importar backup', 'error');
      return;
    }

    await carregarDadosIniciais();
    await carregarBackupsAdmin();
    mostrarNotificacao('Backup importado com sucesso', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao importar backup: ' + err.message, 'error');
  }
}

function abrirPainelAdmin() {
  setAdminTab('usuarios');
  carregarUsuariosAdmin();
  carregarGrupos();
  carregarGruposAdmin();
  carregarBackupsAdmin();
  carregarAgendamentoBackupAdmin();
  carregarMensagensApagadasAdmin();
  carregarTemplatesAdmin();
  carregarBaseIaAdmin();
  carregarFeedbackIaAdmin();
  carregarRelatorioIaAdmin();
  carregarUsoIaAdmin();
  carregarMelhoriasIaAdmin();
  document.getElementById('adminModal').classList.add('active');
}

function abrirAjustes() {
  setSettingsTab('perfil');
  preencherFormularioAjustes();
  aplicarTema();
  document.getElementById('ajustesModal').classList.add('active');
}

async function salvarAjustesConta() {
  const nome = document.getElementById('ajustesNome').value.trim();
  const email = document.getElementById('ajustesEmail').value.trim();
  const senhaAtual = document.getElementById('ajustesSenhaAtual').value;
  const novaSenha = document.getElementById('ajustesNovaSenha').value;

  if (!nome || !email) {
    mostrarNotificacao('Preencha nome e e-mail', 'error');
    return;
  }

  try {
    const response = await fetch('/api/me', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nome, email, senhaAtual, novaSenha })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao salvar ajustes', 'error');
      return;
    }

    sessaoAtiva = true;
    usuarioAtual = data.usuario;
    salvarSessao();
    if (novaSenha && socket) {
      reconectarSocket();
    }
    aplicarSessaoUsuario();
    preencherFormularioAjustes();
    renderContatos();
    mostrarNotificacao('Ajustes salvos com sucesso', 'success');
    fecharModal('ajustesModal');
  } catch (err) {
    mostrarNotificacao('Erro ao salvar ajustes: ' + err.message, 'error');
  }
}

async function alterarMeuStatus(status) {
  try {
    const response = await fetch('/api/me/status', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status })
    });
    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao alterar status', 'error');
      return;
    }
    usuarioAtual = { ...usuarioAtual, ...data };
    userStatusState[Number(usuarioAtual.id)] = usuarioAtual.status || 'disponivel';
    salvarSessao();
    renderContatos();
  } catch (err) {
    mostrarNotificacao('Erro ao alterar status: ' + err.message, 'error');
  }
}

async function cadastrarNovoUsuario() {
  const nome = document.getElementById('adminNovonome').value.trim();
  const email = document.getElementById('adminNovoEmail').value.trim();

  if (!nome || !email) {
    mostrarErro('Preencha todos os campos');
    return;
  }

  try {
    const response = await fetch('/api/admin/criar-usuario', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nome, email })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarErro(data.erro || 'Erro ao cadastrar');
      return;
    }

    mostrarNotificacao(`Usuário cadastrado. Anote agora a senha temporária: ${data.senha_temporaria}`, 'success');
    document.getElementById('adminNovonome').value = '';
    document.getElementById('adminNovoEmail').value = '';
    carregarUsuariosAdmin();
    carregarContatos();
  } catch (err) {
    mostrarErro('Erro: ' + err.message);
  }
}

async function desativarUsuario(usuarioId) {
  if (!confirm('Desativar este usuário?')) return;

  try {
    const response = await fetch(`/api/admin/usuarios/${usuarioId}`, {
      method: 'DELETE',
      headers: authHeaders()
    });

    if (response.ok) {
      mostrarNotificacao('Usuário desativado com sucesso', 'success');
      carregarUsuariosAdmin();
      carregarContatos();
    }
  } catch (err) {
    mostrarErro('Erro: ' + err.message);
  }
}

function exibirSenhaTemporariaAdministrador(senhaTemporaria) {
  let senha = String(senhaTemporaria || '');
  if (!senha) {
    mostrarNotificacao('Não foi possível apresentar a senha temporária.', 'error');
    return;
  }
  const modal = document.createElement('div');
  modal.className = 'modal active';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-label', 'Senha temporária do usuário');
  const content = document.createElement('div');
  content.className = 'modal-content';
  content.style.maxWidth = '520px';
  const title = document.createElement('h3');
  title.textContent = 'Senha temporária — mostre apenas ao usuário';
  const notice = document.createElement('p');
  notice.textContent = 'Esta senha é exibida somente agora e não é armazenada pelo ChatInterno.';
  const passwordValue = document.createElement('code');
  passwordValue.textContent = senha;
  passwordValue.style.cssText = 'display:block;overflow-wrap:anywhere;margin:16px 0;padding:12px;border-radius:8px;background:#eff6ff;color:#0f172a;font-size:15px;font-weight:700;user-select:all';
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;justify-content:flex-end;gap:8px';
  const copyButton = document.createElement('button');
  copyButton.type = 'button';
  copyButton.className = 'btn btn-secondary';
  copyButton.textContent = 'Copiar senha';
  const closeButton = document.createElement('button');
  closeButton.type = 'button';
  closeButton.className = 'btn';
  closeButton.textContent = 'Fechar';
  const close = () => {
    passwordValue.textContent = '';
    senha = '';
    copyButton.removeEventListener('click', copy);
    closeButton.removeEventListener('click', close);
    modal.remove();
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(senha);
      mostrarNotificacao('Senha temporária copiada.', 'success');
    } catch {
      mostrarNotificacao('Não foi possível copiar. Selecione e copie a senha manualmente antes de fechar.', 'error');
    }
  };
  copyButton.addEventListener('click', copy);
  closeButton.addEventListener('click', close);
  actions.append(copyButton, closeButton);
  content.append(title, notice, passwordValue, actions);
  modal.appendChild(content);
  document.body.appendChild(modal);
  closeButton.focus();
}

async function redefinirSenhaTemporariaUsuario(usuarioId, nomeUsuario) {
  if (!confirm(`Redefinir a senha de ${nomeUsuario}? A senha temporária atual deixará de funcionar.`)) return;
  try {
    const response = await fetch(`/api/admin/usuarios/${usuarioId}/redefinir-senha`, {
      method: 'POST',
      headers: authHeaders()
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao redefinir senha', 'error');
      return;
    }

    exibirSenhaTemporariaAdministrador(data.senha_temporaria);
    carregarUsuariosAdmin();
  } catch (err) {
    mostrarNotificacao('Erro ao redefinir senha: ' + err.message, 'error');
  }
}

async function carregarGruposAdmin() {
  if (!usuarioAtual?.admin) return;
  try {
    const response = await fetch('/api/admin/grupos', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar grupos e canais');
    const data = await response.json();
    adminGruposCache = Array.isArray(data) ? data : [];
    const select = document.getElementById('adminGrupoEditarSelect');
    const selected = select.value;
    select.replaceChildren(new Option('Selecione um grupo ou canal', ''));
    adminGruposCache.sort((a, b) => String(a.nome).localeCompare(String(b.nome), 'pt-BR')).forEach((grupo) => {
      select.add(new Option(`${grupo.tipo === 'canal' ? 'Canal' : 'Grupo'} · ${grupo.nome}`, String(grupo.id)));
    });
    if (adminGruposCache.some((grupo) => String(grupo.id) === selected)) select.value = selected;
    preencherGrupoEdicao();
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

function preencherGrupoEdicao() {
  const id = Number(document.getElementById('adminGrupoEditarSelect')?.value);
  const grupo = adminGruposCache.find((item) => Number(item.id) === id);
  const nome = document.getElementById('adminGrupoEditarNome');
  const descricao = document.getElementById('adminGrupoEditarDesc');
  const visibilidade = document.getElementById('adminGrupoEditarVisibilidade');
  const membros = document.getElementById('adminGrupoEditarMembros');
  if (!nome || !descricao || !visibilidade || !membros) return;
  nome.value = grupo?.nome || '';
  descricao.value = grupo?.descricao || '';
  visibilidade.value = grupo?.visibilidade || 'privado';
  visibilidade.querySelector('[value="publico"]').disabled = grupo?.tipo !== 'canal';
  membros.replaceChildren();
  if (!grupo) return;
  adminUsuariosCache.filter((user) => user.ativo).forEach((user) => {
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'admin-grupo-editar-membro';
    checkbox.value = String(user.id);
    checkbox.checked = grupo.membros?.includes(Number(user.id)) || false;
    label.append(checkbox, document.createTextNode(user.nome));
    membros.appendChild(label);
  });
}

async function salvarGrupoEditado() {
  const id = Number(document.getElementById('adminGrupoEditarSelect').value);
  if (!id) return mostrarNotificacao('Selecione um grupo ou canal', 'error');
  const nome = document.getElementById('adminGrupoEditarNome').value.trim();
  const descricao = document.getElementById('adminGrupoEditarDesc').value.trim();
  const visibilidade = document.getElementById('adminGrupoEditarVisibilidade').value;
  const memberIds = [...document.querySelectorAll('.admin-grupo-editar-membro:checked')].map((input) => Number(input.value));
  try {
    const response = await fetch(`/api/admin/grupos/${id}`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nome, descricao, visibilidade, memberIds })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.erro || 'Falha ao salvar grupo');
    await Promise.all([carregarGruposAdmin(), carregarGrupos()]);
    if (tipoChat === 'grupo' && Number(chatIdAtual) === id) {
      nomeChatAtual = nome;
      document.getElementById('headerTitle').textContent = `# ${nome}`;
      if (contextPanelMode === 'info') renderPainelConversa();
    }
    mostrarNotificacao('Alterações salvas', 'success');
  } catch (err) {
    mostrarNotificacao(err.message, 'error');
  }
}

async function criarNovoGrupo() {
  const nome = document.getElementById('adminNovoGrupoNome').value.trim();
  const descricao = document.getElementById('adminNovoGrupoDesc').value.trim();
  const tipo = document.getElementById('adminNovoGrupoTipo').value;
  const visibilidade = document.getElementById('adminNovoGrupoVisibilidade').value;
  const memberIds = Array.from(document.querySelectorAll('.admin-grupo-membro:checked'))
    .map((checkbox) => Number(checkbox.value));

  if (!nome) {
    mostrarErro('Digite o nome do grupo');
    return;
  }

  try {
    const response = await fetch('/api/admin/criar-grupo', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ nome, descricao, tipo, visibilidade, memberIds })
    });

    const data = await response.json();
    if (!response.ok) {
      mostrarErro(data.erro || 'Erro ao criar grupo');
      return;
    }

    mostrarNotificacao(tipo === 'canal' ? 'Canal criado com sucesso' : 'Grupo criado com sucesso', 'success');
    document.getElementById('adminNovoGrupoNome').value = '';
    document.getElementById('adminNovoGrupoDesc').value = '';
    renderGrupoMembrosSelector();
    carregarGrupos();
    carregarGruposAdmin();
  } catch (err) {
    mostrarErro('Erro: ' + err.message);
  }
}

async function salvarAvisoGrupoAdmin() {
  const grupoId = Number(document.getElementById('adminAvisoGrupoSelect').value);
  const aviso = document.getElementById('adminAvisoGrupoTexto').value.trim();
  if (!grupoId) {
    mostrarNotificacao('Selecione um grupo para fixar o aviso', 'error');
    return;
  }

  try {
    const response = await fetch(`/api/admin/grupos/${grupoId}/aviso`, {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ aviso })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      mostrarNotificacao(data.erro || 'Erro ao salvar aviso', 'error');
      return;
    }

    gruposCache = gruposCache.map((grupo) => (
      Number(grupo.id) === Number(grupoId)
        ? { ...grupo, aviso_fixado: aviso }
        : grupo
    ));
    renderPinnedNotice();
    renderAvisosGrupoAdmin();
    mostrarNotificacao(aviso ? 'Aviso fixado salvo' : 'Aviso removido', 'success');
  } catch (err) {
    mostrarNotificacao('Erro ao salvar aviso: ' + err.message, 'error');
  }
}

async function limparAvisoGrupoAdmin() {
  const textarea = document.getElementById('adminAvisoGrupoTexto');
  if (textarea) textarea.value = '';
  await salvarAvisoGrupoAdmin();
}

function abrirNovoGrupo() {
  abrirPainelAdmin();
  setAdminTab('grupos');
  document.getElementById('adminNovoGrupoTipo').value = 'grupo';
  atualizarTipoNovoGrupo();
  document.getElementById('adminNovoGrupoNome').focus();
}

function abrirNovoCanal() {
  abrirPainelAdmin();
  setAdminTab('grupos');
  document.getElementById('adminNovoGrupoTipo').value = 'canal';
  atualizarTipoNovoGrupo();
  document.getElementById('adminNovoGrupoNome').focus();
}

function atualizarTipoNovoGrupo() {
  const tipo = document.getElementById('adminNovoGrupoTipo').value;
  const visibilidade = document.getElementById('adminNovoGrupoVisibilidade');
  visibilidade.querySelector('[value="publico"]').disabled = tipo !== 'canal';
  visibilidade.value = tipo === 'canal' ? 'publico' : 'privado';
}
function abrirNovoContato() { mostrarNotificacao('Todos os contatos cadastrados aparecem na lista', 'success'); }

async function fazerLogout() {
  try { await fetch('/api/logout', { method: 'POST' }); } catch (_err) { /* limpa a sessão local mesmo sem rede */ }
  limparSessao();
  sessaoAtiva = false;
  usuarioAtual = null;
  tipoChat = null;
  chatIdAtual = null;
  gruposCache = [];
  contatosCache = [];
  unreadState = {};
  lastPreviewState = {};
  lastTimeState = {};
  lastTimestampState = {};
  onlineState = new Set();
  userStatusState = {};
  typingUsers = new Map();

  if (socket) {
    socket.disconnect();
    socket = null;
  }

  document.getElementById('loginContainer').classList.remove('hidden');
  document.getElementById('chatContainer').classList.add('hidden');
  document.getElementById('loginEmail').value = '';
  document.getElementById('loginSenha').value = '';
  document.getElementById('currentUserName').textContent = '';
  document.getElementById('currentUserEmail').textContent = '';
  document.getElementById('currentUserAvatar').textContent = 'U';
  document.getElementById('currentUserAvatar').parentElement.removeAttribute('style');
  document.getElementById('userStatusSelect').value = 'disponivel';
  document.getElementById('adminBadge').style.display = 'none';
  document.getElementById('adminSection').classList.add('hidden');
  document.getElementById('novoGrupoBtn').style.display = 'none';
  document.getElementById('ajustesBtn').classList.add('hidden');
  document.getElementById('homeChatBtn').classList.add('hidden');
  document.getElementById('favoriteChatBtn').classList.add('hidden');
  document.getElementById('priorityChatBtn').classList.add('hidden');
  document.getElementById('exportChatBtn').classList.add('hidden');
  document.getElementById('galleryChatBtn')?.classList.add('hidden');
  document.getElementById('exportPdfBtn')?.classList.add('hidden');
  fecharGaleriaConversa();
  document.getElementById('messagesContainer').innerHTML = '';
  document.getElementById('headerTitle').textContent = 'Central de conversas';
  document.getElementById('headerSubtitle').textContent = 'Selecione um grupo ou contato para iniciar';
  updateDailyMotivation();
  document.getElementById('headerMotivation').classList.remove('hidden');
  document.getElementById('typingIndicator').textContent = '';
  renderPinnedNotice();
  atualizarVisibilidadePlantaoPanel();
  document.getElementById('fileInput').value = '';
  setUploadStatus('');
  updateHeaderIcon(null);
  updateBrowserTitle();
}

function fecharModal(modalId) {
  if (modalId === 'globalSearchModal') { fecharBuscaGlobal(); return; }
  if (modalId === 'attachmentViewerModal') {
    fecharVisualizadorArquivo();
    return;
  }
  document.getElementById(modalId).classList.remove('active');
}

window.onclick = function(event) {
  if (!event.target.closest('.composer')) {
    fecharEmojiPicker();
    fecharStickerPicker();
  }
  if (event.target.classList.contains('modal')) {
    if (event.target.id === 'attachmentViewerModal') fecharVisualizadorArquivo();
    else fecharModal(event.target.id);
  }
};

document.addEventListener('keydown', (event) => {
  const templatePicker = document.getElementById('templatePicker');
  if (event.key === 'Escape' && templatePicker && !templatePicker.classList.contains('hidden')) {
    event.preventDefault();
    fecharTemplatePicker(true);
    return;
  }
  const search = document.getElementById('globalSearchModal');
  if (search?.classList.contains('active')) {
    if (event.key === 'Escape') { event.preventDefault(); fecharBuscaGlobal(); return; }
    if (event.key === 'Tab') {
      const controls = [...search.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), summary')].filter(element => element.getClientRects().length);
      const first = controls[0]; const last = controls[controls.length - 1];
      if (event.shiftKey && (document.activeElement === first || !search.contains(document.activeElement))) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !search.contains(document.activeElement))) { event.preventDefault(); first?.focus(); }
    }
    return;
  }
  const assistantPanel = document.getElementById('assistantNativePanel');
  const assistantOpen = assistantPanel && !assistantPanel.classList.contains('hidden');
  if (assistantOpen && (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    document.getElementById('assistantQuestion')?.focus();
    return;
  }
  if (assistantOpen && event.key === 'Escape') {
    event.preventDefault();
    fecharAssistenteJuridico();
    return;
  }
  if (event.altKey && !event.ctrlKey && !event.metaKey && !event.repeat && !assistantOpen && RESPOSTA_RAPIDA_ATALHOS[event.key] && tipoChat && chatIdAtual != null && !document.querySelector('.modal.active') && (!event.target?.closest?.('input, textarea, select, [contenteditable="true"]') || event.target.id === 'messageInput')) {
    event.preventDefault();
    usarRespostaRapida(RESPOSTA_RAPIDA_ATALHOS[event.key]);
    return;
  }
  if (event.key !== 'Escape') return;
  fecharEmojiPicker();
  fecharStickerPicker();
  fecharVisualizadorArquivo();
  fecharTemplatePicker();
});

Object.assign(window, {
  abrirVisualizadorArquivo,
  fecharVisualizadorArquivo,
  baixarArquivoMensagem,
  baixarArquivoVisualizado,
  imprimirArquivoVisualizado,
  abrirGaleriaConversa,
  fecharGaleriaConversa,
  exportarConversaPdf
});

carregarFavoritos();
carregarPrioridades();
carregarMensagensPrioritarias();
carregarFigurinhasSalvas();
carregarStatusAtendimento();
aplicarTema();
aplicarEstadoSidebar();

// ═══════════════════════════════════════════════════════════════════════════
// ADMIN — VISUALIZADOR DE CONVERSAS
// ═══════════════════════════════════════════════════════════════════════════
const _adminConv = {
  lista: [],          // lista completa de conversas carregadas
  listaFiltrada: [],  // lista após filtro de busca
  selecionada: null,  // { tipo, uid1, uid2 } | { tipo, grupoId, nome }
  pagina: 1,
  porPagina: 60,
  totalMsgs: 0,
  busca: ''
};

async function carregarListaConversasAdmin() {
  const el = document.getElementById('adminConvLista');
  el.innerHTML = '<p style="padding:12px;font-size:13px;color:#64748b;">Carregando...</p>';
  try {
    const r = await fetch('/api/admin/conversas', { headers: authHeaders() });
    if (!r.ok) throw new Error();
    const { privados, grupos } = await r.json();
    _adminConv.lista = [
      ...privados.map((p) => ({ ...p, _label: `${p.usuario1_nome} ↔ ${p.usuario2_nome}` })),
      ...grupos.map((g) => ({ ...g, _label: g.nome }))
    ];
    _adminConv.listaFiltrada = _adminConv.lista;
    renderListaConversasAdmin();
  } catch (_e) {
    el.innerHTML = '<p style="padding:12px;font-size:13px;color:#ef4444;">Erro ao carregar.</p>';
  }
}

function filtrarListaConversasAdmin() {
  const q = normalizeSearchText(document.getElementById('adminConvBuscaLista')?.value);
  _adminConv.listaFiltrada = _adminConv.lista.filter((c) => normalizeSearchText(c._label).includes(q));
  renderListaConversasAdmin();
}

function renderListaConversasAdmin() {
  const el = document.getElementById('adminConvLista');
  if (!_adminConv.listaFiltrada.length) {
    el.innerHTML = '<p style="padding:12px;font-size:13px;color:#64748b;">Nenhuma conversa encontrada.</p>';
    return;
  }
  el.innerHTML = _adminConv.listaFiltrada.map((c, i) => {
    const label  = c._label;
    const tipo   = c.tipo;
    const ultima = c.ultima_em ? new Date(c.ultima_em).toLocaleDateString('pt-BR') : '';
    const sel    = _adminConv.selecionada;
    const ativo  = sel && (
      (tipo === 'privado' && sel.uid1 === c.usuario1_id && sel.uid2 === c.usuario2_id) ||
      (tipo === 'grupo'   && sel.grupoId === c.grupo_id)
    );
    return `<div class="admin-conv-item ${ativo ? 'active' : ''}" onclick="selecionarConversaAdmin(${i})">
      <div class="conv-title">${escapeHtml(label)}</div>
      <div class="conv-meta"><span class="conv-badge tipo-${tipo}">${tipo}</span>${c.total} msg${c.total !== 1 ? 's' : ''} ${ultima ? '· ' + ultima : ''}</div>
    </div>`;
  }).join('');
}

async function selecionarConversaAdmin(idx) {
  const conv = _adminConv.listaFiltrada[idx];
  if (!conv) return;
  _adminConv.pagina = 1;
  _adminConv.busca  = '';
  if (document.getElementById('adminConvBuscaMsgs')) document.getElementById('adminConvBuscaMsgs').value = '';
  if (conv.tipo === 'privado') {
    _adminConv.selecionada = { tipo: 'privado', uid1: conv.usuario1_id, uid2: conv.usuario2_id, titulo: conv._label };
  } else {
    _adminConv.selecionada = { tipo: 'grupo', grupoId: conv.grupo_id, titulo: conv.nome };
  }
  renderListaConversasAdmin();
  await carregarMensagensConversaAdmin();
}

async function carregarMensagensConversaAdmin() {
  const sel = _adminConv.selecionada;
  if (!sel) return;
  const msgsEl = document.getElementById('adminConvMensagens');
  msgsEl.innerHTML = '<p style="color:#64748b;font-size:13px;">Carregando...</p>';

  const busca = encodeURIComponent(_adminConv.busca);
  let url;
  if (sel.tipo === 'privado') {
    url = `/api/admin/conversas/privadas/${sel.uid1}/${sel.uid2}?pagina=${_adminConv.pagina}&por_pagina=${_adminConv.porPagina}&busca=${busca}`;
  } else {
    url = `/api/admin/conversas/grupo/${sel.grupoId}?pagina=${_adminConv.pagina}&por_pagina=${_adminConv.porPagina}&busca=${busca}`;
  }

  try {
    const r = await fetch(url, { headers: authHeaders() });
    if (!r.ok) throw new Error();
    const { mensagens, total } = await r.json();
    _adminConv.totalMsgs = total;

    // Header
    document.getElementById('adminConvHeader').innerHTML =
      `<span class="conv-badge tipo-${sel.tipo}">${sel.tipo}</span> ${escapeHtml(sel.titulo)}`;
    document.getElementById('adminConvTotal').textContent = `${total} mensagem${total !== 1 ? 's' : ''}`;

    // Bolhas
    if (!mensagens.length) {
      msgsEl.innerHTML = '<p style="color:#64748b;font-size:13px;">Nenhuma mensagem encontrada.</p>';
    } else {
      const primeiroUid = sel.tipo === 'privado' ? sel.uid1 : null;
      msgsEl.innerHTML = mensagens.map((m) => renderAdminMsgBubble(m, primeiroUid)).join('');
    }

    // Paginação
    renderPaginacaoAdmin();
  } catch (_e) {
    msgsEl.innerHTML = '<p style="color:#ef4444;font-size:13px;">Erro ao carregar mensagens.</p>';
  }
}

function renderAdminMsgBubble(m, refUid) {
  // "own" = primeiro usuário da conversa privada OU remetente fixo de grupo (visual apenas)
  const isOwn = refUid ? m.usuario_id === refUid : false;
  const nome  = m.usuario_nome || 'Desconhecido';
  const hora  = m.criado_em ? new Date(m.criado_em).toLocaleString('pt-BR', { day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' }) : '';

  let conteudo = '';
  if (m.tipo === 'arquivo') {
    const nomeArquivo = m.arquivo_nome_original || m.arquivo_nome_salvo || 'arquivo';
    conteudo = `📎 <button type="button" data-file="${escapeHtml(m.arquivo_nome_salvo || '')}" data-name="${escapeHtml(nomeArquivo)}" onclick="baixarArquivoAdminProtegido(this.dataset.file,this.dataset.name)" style="border:0;background:transparent;padding:0;color:#60a5fa;cursor:pointer;text-decoration:underline;">${highlightText(nomeArquivo, _adminConv.busca)}</button>`;
  } else {
    conteudo = highlightText(m.conteudo, _adminConv.busca);
  }

  const grad = avatarGradient(nome);
  return `<div class="admin-msg-bubble ${isOwn ? 'own' : 'other'}">
    <div class="admin-msg-avatar" style="background:${grad};">${escapeHtml(initials(nome))}</div>
    <div class="admin-msg-body">
      <div class="admin-msg-name">${escapeHtml(nome)}</div>
      <div class="admin-msg-text">${conteudo}</div>
      <div class="admin-msg-time">${hora}</div>
    </div>
  </div>`;
}

async function baixarArquivoAdminProtegido(fileName, originalName = 'arquivo') {
  if (!fileName) return;
  try {
    const response = await fetch(`/api/uploads/${encodeURIComponent(fileName)}`, { headers: authHeaders() });
    if (!response.ok) throw new Error('Arquivo indisponivel');
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = originalName || fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } catch (err) {
    mostrarNotificacao(err.message || 'Erro ao baixar arquivo', 'error');
  }
}

function renderPaginacaoAdmin() {
  const el = document.getElementById('adminConvPaginacao');
  const totalPags = Math.ceil(_adminConv.totalMsgs / _adminConv.porPagina);
  if (totalPags <= 1) { el.innerHTML = ''; return; }
  const p = _adminConv.pagina;
  el.innerHTML = `
    <button class="admin-conv-pagbtn" onclick="irPaginaAdmin(1)"         ${p===1?'disabled':''}>«</button>
    <button class="admin-conv-pagbtn" onclick="irPaginaAdmin(${p-1})"    ${p===1?'disabled':''}>‹</button>
    <span style="font-size:12px;color:#94a3b8;padding:0 6px;">${p} / ${totalPags}</span>
    <button class="admin-conv-pagbtn" onclick="irPaginaAdmin(${p+1})"    ${p===totalPags?'disabled':''}>›</button>
    <button class="admin-conv-pagbtn" onclick="irPaginaAdmin(${totalPags})" ${p===totalPags?'disabled':''}>»</button>`;
}

async function irPaginaAdmin(pag) {
  _adminConv.pagina = pag;
  await carregarMensagensConversaAdmin();
  document.getElementById('adminConvMensagens')?.scrollTo({ top: 0 });
}

let _adminConvBuscaTimer = null;
function buscarMensagensAdmin() {
  clearTimeout(_adminConvBuscaTimer);
  _adminConvBuscaTimer = setTimeout(() => {
    _adminConv.busca  = document.getElementById('adminConvBuscaMsgs')?.value || '';
    _adminConv.pagina = 1;
    carregarMensagensConversaAdmin();
  }, 350);
}
aplicarDensidadeMensagens();
restaurarSessao();

// ═══════════════════════════════════════════════════════════════════════════
// BLOCO 2 — TEMPLATES DE RESPOSTA RÁPIDA
// ═══════════════════════════════════════════════════════════════════════════
async function carregarTemplates() {
  const ownerId = usuarioAtual?.id;
  if (!sessaoAtiva || ownerId == null) return false;
  if (templatesOwnerId !== ownerId) {
    templatesCache = [];
    templatesOwnerId = ownerId;
  }
  const sequence = ++templatesLoadSequence;
  templatesLoadController?.abort();
  const controller = new AbortController();
  templatesLoadController = controller;
  templatesLoadState = 'loading';
  atualizarTemplatePickerAberto();
  try {
    const response = await fetch('/api/templates', { headers: authHeaders(), signal: controller.signal });
    if (!response.ok) throw new Error('Falha ao carregar respostas');
    const payload = await response.json();
    if (!sessaoAtiva || usuarioAtual?.id !== ownerId || sequence !== templatesLoadSequence) return false;
    if (!Array.isArray(payload)) throw new Error('Respostas inválidas');
    templatesCache = payload.filter(item => item && Number.isSafeInteger(Number(item.id)) && Number(item.id) > 0 && typeof item.nome === 'string' && typeof item.texto === 'string').map(item => ({ ...item, id: Number(item.id) }));
    templatesLoadState = 'ready';
    return true;
  } catch (_error) {
    if (!sessaoAtiva || usuarioAtual?.id !== ownerId || sequence !== templatesLoadSequence) return false;
    templatesLoadState = 'error';
    return false;
  } finally {
    if (sequence === templatesLoadSequence) {
      templatesLoadController = null;
      atualizarTemplatePickerAberto();
    }
  }
}

function invalidarTemplatesSessao() {
  templatesLoadSequence += 1;
  templatesLoadController?.abort();
  templatesLoadController = null;
  templatesOwnerId = null;
  templatesCache = [];
  templatesLoadState = 'idle';
  fecharTemplatePicker();
  const list = document.getElementById('templateList');
  if (list) list.replaceChildren();
  const preview = document.getElementById('templatePreview');
  if (preview) preview.textContent = '';
  const adminList = document.getElementById('adminTemplateList');
  if (adminList) adminList.replaceChildren();
}

async function carregarTemplatesAdmin() {
  await carregarTemplates();
  renderTemplatesAdmin();
}

function renderTemplatesAdmin() {
  const el = document.getElementById('adminTemplateList');
  if (!el) return;
  if (templatesOwnerId !== usuarioAtual?.id) { el.textContent = ''; return; }
  if (templatesLoadState === 'error') { el.textContent = 'Não foi possível atualizar os templates. Abra esta seção novamente para tentar.'; return; }
  if (!templatesCache.length) { el.innerHTML = '<p style="color:#64748b;font-size:13px;">Nenhum template cadastrado.</p>'; return; }
  el.innerHTML = templatesCache.map((t) => `
    <div style="display:flex;align-items:flex-start;gap:10px;padding:10px;background:rgba(148,163,184,.08);border-radius:8px;">
      <div style="flex:1;">
        <strong style="font-size:13px;">${escapeHtml(t.nome)}</strong>
        <div style="font-size:12px;color:#64748b;margin-top:3px;">${escapeHtml(t.texto)}</div>
      </div>
      <button onclick="excluirTemplateAdmin(${Number(t.id)})" style="background:none;border:none;cursor:pointer;color:#ef4444;font-size:15px;" title="Excluir">&#10005;</button>
    </div>`).join('');
}

async function criarTemplateAdmin() {
  const nome = document.getElementById('templateNomeInput').value.trim();
  const texto = document.getElementById('templateTextoInput').value.trim();
  if (!nome || !texto) { mostrarNotificacaoToast('Preencha nome e texto.', 'erro'); return; }
  try {
    const r = await fetch('/api/templates', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ nome, texto }) });
    if (!r.ok) throw new Error();
    document.getElementById('templateNomeInput').value = '';
    document.getElementById('templateTextoInput').value = '';
    await carregarTemplatesAdmin();
    mostrarNotificacaoToast('Template criado!', 'sucesso');
  } catch (_e) { mostrarNotificacaoToast('Erro ao criar template.', 'erro'); }
}

async function excluirTemplateAdmin(id) {
  if (!confirm('Excluir este template?')) return;
  try {
    await fetch(`/api/templates/${id}`, { method: 'DELETE', headers: authHeaders() });
    await carregarTemplatesAdmin();
  } catch (_e) { mostrarNotificacaoToast('Erro ao excluir.', 'erro'); }
}

// Base interna que será usada como referência pela IA Cartório Dias.
let baseIaCache = [];
let baseIaEditandoId = null;

async function carregarBaseIaAdmin() {
  const list = document.getElementById('adminBaseIaList');
  try {
    const response = await fetch('/api/base-ia', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar base interna');
    baseIaCache = await response.json();
    renderBaseIaAdmin();
  } catch (_err) {
    if (list) list.innerHTML = '<p style="color:#ef4444;font-size:13px;">Erro ao carregar a Base Interna.</p>';
  }
}

async function carregarFeedbackIaAdmin() {
  const list = document.getElementById('adminIaFeedbackList');
  if (!list) return;
  try {
    const response = await fetch('/api/admin/ia-feedback', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar feedback');
    const itens = await response.json();
    if (!itens.length) {
      list.innerHTML = '<p style="color:#64748b;font-size:12px;">Nenhuma sinalização recebida.</p>';
      return;
    }
    const labels = { ajudou: 'Ajudou', desatualizada: 'Possível desatualização', revisao_oficial: 'Revisão do Oficial', gostou: 'Gostou da resposta', melhoria: 'Sugestão de melhoria', implementacao: 'Sugestão de implementação' };
    list.innerHTML = itens.map((item) => `<div style="padding:10px;border:1px solid #dbe4ee;border-radius:9px;background:#fff;"><strong style="font-size:12px;color:#334155;">${escapeHtml(labels[item.tipo] || item.tipo)}</strong>${item.comentario ? `<p style="margin:7px 0 0;color:#475569;font-size:12px;line-height:1.45;white-space:pre-wrap;">${escapeHtml(item.comentario)}</p>` : ''}<small style="display:block;margin-top:6px;color:#94a3b8;font-size:10px;">Feedback anônimo · ${escapeHtml(formatarDataHistoricoIa(item.criado_em))}</small></div>`).join('');
  } catch (_error) {
    list.innerHTML = '<p style="color:#dc2626;font-size:12px;">Não foi possível carregar os feedbacks.</p>';
  }
}

async function carregarRelatorioIaAdmin() {
  const container = document.getElementById('adminIaRelatorio');
  if (!container) return;
  try {
    const response = await fetch('/api/admin/ia-relatorio', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar relatório');
    const relatorio = await response.json();
    if (!relatorio.total_consultas) {
      container.innerHTML = '<p style="color:#64748b;font-size:12px;">Ainda não há consultas da IA nos últimos 30 dias.</p>';
      return;
    }
    const temas = (relatorio.temas || []).slice(0, 6).map((item) => {
      const temaSeguro = escapeHtml(item.tema).replace(/'/g, "\\'");
      return `<button type="button" class="admin-ia-report-topic" onclick="abrirConsultasIaAdmin('${temaSeguro}')"><strong>${escapeHtml(item.tema)}</strong><span>${Number(item.total) || 0}</span>${(item.exemplos || []).length ? `<ul>${item.exemplos.map((exemplo) => `<li>${escapeHtml(exemplo)}</li>`).join('')}</ul>` : ''}<small>Abrir consultas →</small></button>`;
    }).join('');
    const recomendacoes = (relatorio.recomendacoes || []).map((item) => `<li>${escapeHtml(item)}</li>`).join('');
    container.innerHTML = `<div style="display:flex;gap:10px;align-items:baseline;margin-bottom:10px;"><strong style="font-size:20px;color:#0f766e;">${Number(relatorio.total_consultas) || 0}</strong><span style="color:#64748b;font-size:12px;">consultas nos últimos ${Number(relatorio.dias) || 30} dias</span><button class="btn btn-secondary" style="width:auto;margin-left:auto;padding:6px 9px;font-size:11px;" type="button" onclick="abrirConsultasIaAdmin()">Ver todas</button></div><div class="admin-ia-report-topics">${temas}</div>${recomendacoes ? `<div style="margin-top:10px;padding:10px;border-radius:9px;background:#eff8f3;color:#365548;font-size:12px;line-height:1.45;"><strong style="display:block;margin-bottom:5px;">Sugestões de treinamento</strong><ul style="margin:0;padding-left:17px;">${recomendacoes}</ul></div>` : ''}`;
  } catch (_error) {
    container.innerHTML = '<p style="color:#dc2626;font-size:12px;">Não foi possível carregar o relatório.</p>';
  }
}

async function abrirConsultasIaAdmin(tema = '') {
  const container = document.getElementById('adminIaConsultas');
  if (!container) return;
  container.classList.remove('hidden');
  container.innerHTML = '<p style="margin:0;color:#64748b;font-size:12px;">Carregando consultas...</p>';
  try {
    const response = await fetch(`/api/admin/ia-consultas?tema=${encodeURIComponent(tema)}`, { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar consultas');
    const dados = await response.json();
    const itens = (dados.consultas || []).map((item) => `<details class="admin-ia-consulta"><summary><span><strong>${escapeHtml(item.tema)}</strong><small>${escapeHtml(formatarDataHistoricoIa(item.criado_em))} · ${escapeHtml(item.classificacao || 'ATENÇÃO')}</small></span><span>Abrir</span></summary><div><strong>Pergunta</strong><p>${escapeHtml(item.pergunta || '').replace(/\n/g, '<br>')}</p><strong>Resposta da IA</strong><p>${escapeHtml(item.resposta || '').replace(/\n/g, '<br>')}</p></div></details>`).join('');
    container.innerHTML = `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px;"><div><strong style="color:#284d3c;font-size:14px;">Consultas: ${escapeHtml(dados.tema || 'Todas')}</strong><small style="display:block;color:#64748b;font-size:11px;">${Number(dados.total) || 0} consulta(s); e-mails, telefones, documentos e números extensos são mascarados.</small></div><button class="btn btn-secondary" style="width:auto;padding:6px 9px;font-size:11px;" type="button" onclick="fecharConsultasIaAdmin()">Fechar</button></div>${itens || '<p style="color:#64748b;font-size:12px;">Nenhuma consulta encontrada neste tema.</p>'}`;
    container.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (_error) {
    container.innerHTML = '<p style="margin:0;color:#dc2626;font-size:12px;">Não foi possível carregar as consultas.</p>';
  }
}

function fecharConsultasIaAdmin() {
  const container = document.getElementById('adminIaConsultas');
  if (!container) return;
  container.classList.add('hidden');
  container.innerHTML = '';
}

function formatarMoedaIa(valor) {
  return Number(valor || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

async function carregarUsoIaAdmin() {
  const container = document.getElementById('adminIaUso');
  if (!container) return;
  try {
    const response = await fetch('/api/admin/ia-uso', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar uso da IA');
    const dados = await response.json();
    const percentual = dados.percentual_orcamento;
    const alerta = percentual !== null && percentual >= 80 ? '#b45309' : '#0f766e';
    container.innerHTML = `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:12px;"><div style="padding:10px;border-radius:9px;background:#eff8f3;"><strong style="display:block;color:#0f766e;font-size:18px;">${Number(dados.consultas_hoje) || 0}</strong><small style="color:#64748b;">consultas hoje</small></div><div style="padding:10px;border-radius:9px;background:#eff8f3;"><strong style="display:block;color:#0f766e;font-size:18px;">${Number(dados.consultas_mes) || 0}</strong><small style="color:#64748b;">consultas no mês</small></div><div style="padding:10px;border-radius:9px;background:#eff8f3;"><strong style="display:block;color:#0f766e;font-size:18px;">${formatarMoedaIa(dados.custo_estimado_mes)}</strong><small style="color:#64748b;">custo estimado mensal</small></div><div style="padding:10px;border-radius:9px;background:#eff8f3;"><strong style="display:block;color:#0f766e;font-size:18px;">${Number(dados.limite_diario_por_usuario) || 0}</strong><small style="color:#64748b;">limite diário por usuário</small></div></div><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:end;"><div class="form-group" style="margin:0;"><label for="adminIaCustoMedio">Custo médio estimado por consulta (R$)</label><input class="field" id="adminIaCustoMedio" type="number" min="0" step="0.01" value="${Number(dados.custo_medio_por_consulta || 0)}" /></div><div class="form-group" style="margin:0;"><label for="adminIaOrcamento">Orçamento mensal de referência (R$)</label><input class="field" id="adminIaOrcamento" type="number" min="0" step="0.01" value="${Number(dados.orcamento_mensal || 0)}" /></div></div><div style="display:flex;align-items:center;gap:10px;margin-top:8px;"><button class="btn btn-secondary" style="width:auto;" type="button" onclick="salvarUsoIaAdmin()">Salvar referência de custo</button>${percentual !== null ? `<span style="font-size:12px;color:${alerta};font-weight:800;">${percentual}% do orçamento de referência</span>` : '<span style="font-size:12px;color:#64748b;">Informe um orçamento para acompanhar o percentual.</span>'}</div>`;
  } catch (_error) {
    container.innerHTML = '<p style="color:#dc2626;font-size:12px;">Não foi possível carregar o uso da IA.</p>';
  }
}

async function salvarUsoIaAdmin() {
  const custo = Number(document.getElementById('adminIaCustoMedio')?.value || 0);
  const orcamento = Number(document.getElementById('adminIaOrcamento')?.value || 0);
  try {
    const response = await fetch('/api/admin/ia-uso/config', { method: 'PATCH', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ custo_medio_por_consulta: custo, orcamento_mensal: orcamento }) });
    if (!response.ok) throw new Error('Falha ao salvar referência de custo');
    mostrarNotificacao('Referência de custo atualizada.', 'success');
    carregarUsoIaAdmin();
  } catch (_error) { mostrarNotificacao('Não foi possível salvar a referência de custo.', 'error'); }
}

async function carregarMelhoriasIaAdmin() {
  const list = document.getElementById('adminIaMelhoriasList');
  if (!list) return;
  try {
    const response = await fetch('/api/admin/ia-melhorias', { headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao carregar fila');
    const itens = await response.json();
    if (!itens.length) { list.innerHTML = '<p style="color:#64748b;font-size:12px;">Nenhuma ação criada ainda.</p>'; return; }
    const statusLabel = { PENDENTE: 'Pendente', EM_ANDAMENTO: 'Em andamento', CONCLUIDA: 'Concluída', ARQUIVADA: 'Arquivada' };
    list.innerHTML = itens.map((item) => `<div style="padding:10px;border:1px solid #dbe4ee;border-radius:9px;background:#fff;"><div style="display:flex;justify-content:space-between;gap:10px;"><strong style="font-size:12px;color:#334155;">${escapeHtml(item.titulo)}</strong><select class="field" style="width:auto;padding:5px 7px;font-size:11px;" onchange="atualizarMelhoriaIaAdmin('${escapeHtml(item.id)}', this.value)">${Object.keys(statusLabel).map((status) => `<option value="${status}" ${item.status === status ? 'selected' : ''}>${statusLabel[status]}</option>`).join('')}</select></div><small style="display:block;margin-top:4px;color:#0f766e;font-size:10px;font-weight:800;">${escapeHtml(item.tipo || 'MELHORIA')}${item.responsavel ? ` · ${escapeHtml(item.responsavel)}` : ''}</small><p style="margin:6px 0 0;color:#64748b;font-size:12px;line-height:1.4;white-space:pre-wrap;">${escapeHtml(item.descricao)}</p></div>`).join('');
  } catch (_error) { list.innerHTML = '<p style="color:#dc2626;font-size:12px;">Não foi possível carregar a fila de melhorias.</p>'; }
}

async function criarMelhoriaIaAdmin() {
  const titulo = String(document.getElementById('adminIaMelhoriaTitulo')?.value || '').trim();
  const tipo = String(document.getElementById('adminIaMelhoriaTipo')?.value || 'MELHORIA');
  const responsavel = String(document.getElementById('adminIaMelhoriaResponsavel')?.value || '').trim();
  const descricao = String(document.getElementById('adminIaMelhoriaDescricao')?.value || '').trim();
  if (!titulo || !descricao) { mostrarNotificacao('Informe título e descrição da ação.', 'warning'); return; }
  try {
    const response = await fetch('/api/admin/ia-melhorias', { method: 'POST', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ titulo, tipo, responsavel, descricao }) });
    if (!response.ok) throw new Error('Falha ao criar ação');
    ['adminIaMelhoriaTitulo', 'adminIaMelhoriaResponsavel', 'adminIaMelhoriaDescricao'].forEach((id) => { const campo = document.getElementById(id); if (campo) campo.value = ''; });
    mostrarNotificacao('Ação adicionada à fila de melhorias.', 'success');
    carregarMelhoriasIaAdmin();
  } catch (_error) { mostrarNotificacao('Não foi possível criar a ação.', 'error'); }
}

async function atualizarMelhoriaIaAdmin(id, status) {
  try {
    const response = await fetch(`/api/admin/ia-melhorias/${encodeURIComponent(id)}`, { method: 'PATCH', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ status }) });
    if (!response.ok) throw new Error('Falha ao atualizar ação');
    mostrarNotificacao('Status da ação atualizado.', 'success');
    carregarMelhoriasIaAdmin();
  } catch (_error) { mostrarNotificacao('Não foi possível atualizar a ação.', 'error'); }
}

function renderBaseIaAdmin() {
  const list = document.getElementById('adminBaseIaList');
  if (!list) return;
  if (!baseIaCache.length) {
    list.innerHTML = '<p style="color:#64748b;font-size:13px;">Nenhum procedimento cadastrado. Comece pela rotina mais frequente do cartório.</p>';
    return;
  }
  list.innerHTML = baseIaCache.map((item) => {
    const checklist = Array.isArray(item.checklist) && item.checklist.length
      ? `<ul style="margin:9px 0 0;padding-left:18px;font-size:12px;color:#64748b;line-height:1.55;">${item.checklist.map((check) => `<li>${escapeHtml(check)}</li>`).join('')}</ul>`
      : '<div style="margin-top:8px;font-size:11px;color:#94a3b8;">Sem checklist cadastrado.</div>';
    return `<article style="padding:14px;border:1px solid #dbe4ee;border-radius:12px;background:rgba(248,250,252,.78);">
      <div style="display:flex;gap:10px;justify-content:space-between;align-items:flex-start;">
        <div><span style="display:inline-block;padding:3px 7px;border-radius:999px;background:#e8f5ed;color:#26745c;font-size:9px;font-weight:900;">${escapeHtml(item.area)}</span><span style="display:inline-block;margin-left:5px;padding:3px 7px;border-radius:999px;background:#eef2ff;color:#465b9b;font-size:9px;font-weight:900;">${escapeHtml(item.tipo_fonte || 'PROCEDIMENTO')} · ${escapeHtml(item.status || 'VIGENTE')}</span><strong style="display:block;margin-top:7px;font-size:13px;color:#1e3b31;">${escapeHtml(item.titulo)}</strong><small style="display:block;margin-top:4px;color:#64748b;">Versão ${escapeHtml(item.versao || '1.0')}${item.fundamento ? ` · ${escapeHtml(item.fundamento)}` : ''}</small></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;">${item.status === 'EM_REVISAO' || item.status === 'RASCUNHO' ? `<button class="btn btn-primary" style="width:auto;padding:6px 9px;font-size:11px;" type="button" onclick="aprovarBaseIaAdmin(${item.id})">Aprovar</button>` : ''}<button class="btn btn-secondary" style="width:auto;padding:6px 9px;font-size:11px;" type="button" onclick="editarBaseIaAdmin(${item.id})">Editar</button><button style="border:0;background:none;color:#dc2626;cursor:pointer;font-size:12px;" type="button" onclick="excluirBaseIaAdmin(${item.id})">Excluir</button></div>
      </div>
      <div style="margin-top:9px;font-size:12px;color:#475569;line-height:1.55;white-space:pre-line;">${escapeHtml(item.procedimento)}</div>
      ${checklist}
    </article>`;
  }).join('');
}

function checklistBaseIaDoFormulario() {
  return String(document.getElementById('baseIaChecklistInput')?.value || '')
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
}

async function salvarBaseIaAdmin() {
  const area = document.getElementById('baseIaAreaInput')?.value || '';
  const titulo = document.getElementById('baseIaTituloInput')?.value.trim() || '';
  const procedimento = document.getElementById('baseIaProcedimentoInput')?.value.trim() || '';
  if (!area || !titulo || !procedimento) {
    mostrarNotificacao('Preencha área, título e orientação aprovada.', 'warning');
    return;
  }
  const payload = {
    area, titulo, procedimento, checklist: checklistBaseIaDoFormulario(),
    tipo_fonte: document.getElementById('baseIaTipoFonteInput')?.value || 'PROCEDIMENTO',
    status: document.getElementById('baseIaStatusInput')?.value || 'VIGENTE',
    versao: document.getElementById('baseIaVersaoInput')?.value || '1.0',
    vigente_desde: document.getElementById('baseIaVigenteDesdeInput')?.value || '',
    vigente_ate: document.getElementById('baseIaVigenteAteInput')?.value || '',
    substitui_documento_id: document.getElementById('baseIaSubstituiInput')?.value || null,
    fundamento: document.getElementById('baseIaFundamentoInput')?.value || '',
    assunto: document.getElementById('baseIaAssuntoInput')?.value || '',
    atribuicao: document.getElementById('baseIaAtribuicaoInput')?.value || '',
    data_orientacao: document.getElementById('baseIaDataOrientacaoInput')?.value || '',
    responsavel: document.getElementById('baseIaResponsavelInput')?.value || '',
    palavras_chave: document.getElementById('baseIaPalavrasChaveInput')?.value || ''
  };
  const editing = Boolean(baseIaEditandoId);
  try {
    const response = await fetch(editing ? `/api/admin/base-ia/${baseIaEditandoId}` : '/api/admin/base-ia', {
      method: editing ? 'PUT' : 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error('Falha ao salvar procedimento');
    cancelarEdicaoBaseIa();
    await carregarBaseIaAdmin();
    mostrarNotificacao(editing ? 'Procedimento atualizado.' : 'Procedimento adicionado à Base Interna.', 'success');
  } catch (_err) {
    mostrarNotificacao('Não foi possível salvar o procedimento.', 'error');
  }
}

function editarBaseIaAdmin(id) {
  const item = baseIaCache.find((registro) => Number(registro.id) === Number(id));
  if (!item) return;
  baseIaEditandoId = item.id;
  document.getElementById('baseIaAreaInput').value = item.area;
  document.getElementById('baseIaTituloInput').value = item.titulo;
  document.getElementById('baseIaProcedimentoInput').value = item.procedimento;
  document.getElementById('baseIaChecklistInput').value = (item.checklist || []).join('\n');
  document.getElementById('baseIaTipoFonteInput').value = item.tipo_fonte || 'PROCEDIMENTO';
  document.getElementById('baseIaStatusInput').value = item.status || 'VIGENTE';
  document.getElementById('baseIaVersaoInput').value = item.versao || '1.0';
  document.getElementById('baseIaVigenteDesdeInput').value = item.vigente_desde || '';
  document.getElementById('baseIaVigenteAteInput').value = item.vigente_ate || '';
  document.getElementById('baseIaSubstituiInput').value = item.substitui_documento_id || '';
  document.getElementById('baseIaFundamentoInput').value = item.fundamento || '';
  document.getElementById('baseIaAssuntoInput').value = item.assunto || '';
  document.getElementById('baseIaAtribuicaoInput').value = item.atribuicao || '';
  document.getElementById('baseIaDataOrientacaoInput').value = item.data_orientacao || '';
  document.getElementById('baseIaResponsavelInput').value = item.responsavel || '';
  document.getElementById('baseIaPalavrasChaveInput').value = item.palavras_chave || '';
  document.getElementById('baseIaCancelBtn')?.classList.remove('hidden');
  document.getElementById('baseIaTituloInput')?.focus();
}

function cancelarEdicaoBaseIa() {
  baseIaEditandoId = null;
  ['baseIaTituloInput', 'baseIaProcedimentoInput', 'baseIaChecklistInput', 'baseIaFundamentoInput', 'baseIaAssuntoInput', 'baseIaAtribuicaoInput', 'baseIaDataOrientacaoInput', 'baseIaResponsavelInput', 'baseIaPalavrasChaveInput', 'baseIaVigenteDesdeInput', 'baseIaVigenteAteInput', 'baseIaSubstituiInput'].forEach((id) => {
    const field = document.getElementById(id);
    if (field) field.value = '';
  });
  const area = document.getElementById('baseIaAreaInput');
  if (area) area.selectedIndex = 0;
  const tipo = document.getElementById('baseIaTipoFonteInput'); if (tipo) tipo.value = 'PROCEDIMENTO';
  const status = document.getElementById('baseIaStatusInput'); if (status) status.value = 'VIGENTE';
  const versao = document.getElementById('baseIaVersaoInput'); if (versao) versao.value = '1.0';
  document.getElementById('baseIaCancelBtn')?.classList.add('hidden');
}

async function excluirBaseIaAdmin(id) {
  const item = baseIaCache.find((registro) => Number(registro.id) === Number(id));
  if (!item || !confirm(`Excluir o procedimento “${item.titulo}”?`)) return;
  try {
    const response = await fetch(`/api/admin/base-ia/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (!response.ok) throw new Error('Falha ao excluir procedimento');
    if (Number(baseIaEditandoId) === Number(id)) cancelarEdicaoBaseIa();
    await carregarBaseIaAdmin();
    mostrarNotificacao('Procedimento excluído.', 'success');
  } catch (_err) {
    mostrarNotificacao('Não foi possível excluir o procedimento.', 'error');
  }
}

async function aprovarBaseIaAdmin(id) {
  const item = baseIaCache.find((registro) => Number(registro.id) === Number(id));
  if (!item) return;
  const status = item.tipo_fonte === 'ORIENTACAO_OFICIAL' ? 'APROVADA' : 'VIGENTE';
  if (!confirm(`Confirmar “${item.titulo}” como ${status}? Revise o fundamento antes de aprovar.`)) return;
  try {
    const response = await fetch(`/api/admin/base-ia/${id}`, {
      method: 'PUT', headers: authHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ ...item, status })
    });
    if (!response.ok) throw new Error('Falha ao aprovar fonte');
    await carregarBaseIaAdmin();
    mostrarNotificacao(`Fonte marcada como ${status}.`, 'success');
  } catch (_err) {
    mostrarNotificacao('Não foi possível aprovar a fonte.', 'error');
  }
}

window.salvarBaseIaAdmin = salvarBaseIaAdmin;
window.editarBaseIaAdmin = editarBaseIaAdmin;
window.cancelarEdicaoBaseIa = cancelarEdicaoBaseIa;
window.excluirBaseIaAdmin = excluirBaseIaAdmin;
window.aprovarBaseIaAdmin = aprovarBaseIaAdmin;

// Template picker no campo de mensagem
function listarRespostasRapidas() {
  const titulos = ['Verificando', 'Pedir detalhes', 'Resolvido', 'Encaminhar'];
  const padroes = Object.entries(RESPOSTA_RAPIDA_ATALHOS).map(([atalho, texto], index) => ({
    key: `padrao-${atalho}`, nome: titulos[index], texto, atalho
  }));
  const equipe = templatesOwnerId === usuarioAtual?.id ? templatesCache : [];
  return [...padroes, ...equipe.map(item => ({ ...item, key: `template-${item.id}` }))];
}

function filtrarRespostasRapidas(itens, consulta) {
  const termos = normalizeSearchText(consulta).split(/\s+/).filter(Boolean);
  return itens.filter(item => {
    const texto = normalizeSearchText(`${item.nome || ''} ${item.texto || ''}`);
    return termos.every(termo => texto.includes(termo));
  });
}

function fecharTemplatePicker(devolverFoco = false) {
  document.getElementById('templatePicker')?.classList.add('hidden');
  document.getElementById('quickRepliesToggleBtn')?.setAttribute('aria-expanded', 'false');
  document.getElementById('templateToggleBtn')?.setAttribute('aria-expanded', 'false');
  templateSelectedKey = null;
  const trigger = templatePickerTrigger;
  templatePickerTrigger = null;
  if (devolverFoco && trigger?.isConnected) trigger.focus();
}

function alternarTemplates(event) {
  event.stopPropagation();
  const picker = document.getElementById('templatePicker');
  if (!picker || !sessaoAtiva || !usuarioAtual || !tipoChat || !chatIdAtual) return;
  if (!picker.classList.contains('hidden')) { fecharTemplatePicker(true); return; }
  if (editingMessageId) { mostrarNotificacao('Conclua ou cancele a edição antes de inserir uma resposta rápida.', 'error'); return; }
  templatePickerTrigger = event.currentTarget;
  templateSelectedKey = null;
  const search = document.getElementById('templateSearchInput');
  search.value = '';
  picker.classList.remove('hidden');
  document.getElementById('templateToggleBtn')?.setAttribute('aria-expanded', 'true');
  document.getElementById('quickRepliesToggleBtn')?.setAttribute('aria-expanded', 'true');
  fecharEmojiPicker();
  fecharStickerPicker();
  fecharSugestoesMencao();
  search.focus();
  carregarTemplates();
}

function atualizarTemplatePickerAberto() {
  const picker = document.getElementById('templatePicker');
  if (picker && !picker.classList.contains('hidden')) renderTemplatePicker();
}

function selecionarRespostaRapida(key) {
  const resposta = listarRespostasRapidas().find(item => item.key === key);
  templateSelectedKey = resposta?.key || null;
  document.getElementById('templatePreviewTitle').textContent = resposta?.nome || 'Prévia';
  document.getElementById('templatePreview').textContent = resposta?.texto || 'Escolha uma resposta para visualizar o texto completo.';
  document.getElementById('templateInsert').disabled = !resposta;
  document.querySelectorAll('#templateList .template-option').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.key === templateSelectedKey));
  });
}

function renderTemplatePicker() {
  const list = document.getElementById('templateList');
  if (!list) return;
  const items = filtrarRespostasRapidas(listarRespostasRapidas(), document.getElementById('templateSearchInput').value);
  const status = document.getElementById('templateStatus');
  const retry = document.getElementById('templateRetry');
  retry.classList.toggle('hidden', templatesLoadState !== 'error');
  list.setAttribute('aria-busy', String(templatesLoadState === 'loading'));
  const count = `${items.length} ${items.length === 1 ? 'resposta encontrada' : 'respostas encontradas'}`;
  if (templatesLoadState === 'loading') status.textContent = `${count} · Carregando respostas da equipe…`;
  else if (templatesLoadState === 'error') status.textContent = `${count} · Não foi possível atualizar as respostas da equipe.`;
  else status.textContent = items.length ? count : 'Nenhuma resposta encontrada. Tente outro termo.';
  list.replaceChildren();
  for (const item of items) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'template-option';
    button.dataset.key = item.key;
    const title = document.createElement('strong');
    title.textContent = item.nome;
    const description = document.createElement('small');
    description.textContent = item.atalho ? `Alt+${item.atalho} · Padrão` : 'Equipe';
    button.append(title, description);
    button.addEventListener('click', () => selecionarRespostaRapida(item.key));
    list.appendChild(button);
  }
  const selected = items.find(item => item.key === templateSelectedKey) || items[0];
  selecionarRespostaRapida(selected?.key);
}

function inserirRespostaSelecionada() {
  const resposta = listarRespostasRapidas().find(item => item.key === templateSelectedKey);
  if (resposta) usarRespostaRapida(resposta.texto);
}

function aplicarTemplate(id) {
  if (templatesOwnerId !== usuarioAtual?.id) return;
  const t = templatesCache.find((x) => String(x.id) === String(id));
  if (t) usarRespostaRapida(t.texto);
}

// fechar template picker ao clicar fora
document.addEventListener('click', (e) => {
  const picker = document.getElementById('templatePicker');
  if (picker && !picker.classList.contains('hidden') && !e.target.closest('.composer, .quick-replies')) {
    fecharTemplatePicker();
  }
});

// ═══════════════════════════════════════════════════════════════════════════
// BLOCO 4 — AUDITORIA DE MENSAGENS
// ═══════════════════════════════════════════════════════════════════════════
async function carregarAuditoriaAdmin() {
  const el = document.getElementById('adminAuditoriaList');
  if (!el) return;
  const acao = document.getElementById('auditoriaFiltroAcao')?.value || '';
  el.innerHTML = 'Carregando...';
  try {
    const url = `/api/admin/auditoria?limite=300${acao ? `&acao=${acao}` : ''}`;
    const r = await fetch(url, { headers: authHeaders() });
    if (!r.ok) throw new Error();
    const registros = await r.json();
    if (!registros.length) { el.innerHTML = '<p style="color:#64748b;">Nenhum registro encontrado.</p>'; return; }
    const ACAO_CORES = { enviada: '#22c55e', apagada: '#ef4444', encaminhada: '#3b82f6', editada: '#f59e0b' };
    el.innerHTML = `<table style="width:100%;border-collapse:collapse;font-size:11.5px;">
      <thead><tr style="border-bottom:1px solid rgba(148,163,184,.2);">
        <th style="text-align:left;padding:6px 8px;">Ação</th>
        <th style="text-align:left;padding:6px 8px;">Usuário</th>
        <th style="text-align:left;padding:6px 8px;">Detalhe</th>
        <th style="text-align:left;padding:6px 8px;">IP</th>
        <th style="text-align:left;padding:6px 8px;">Data/Hora</th>
      </tr></thead>
      <tbody>${registros.map((r) => `
        <tr style="border-bottom:1px solid rgba(148,163,184,.08);">
          <td style="padding:5px 8px;"><span style="color:${ACAO_CORES[r.acao]||'#94a3b8'};font-weight:700;">${escapeHtml(r.acao||'')}</span></td>
          <td style="padding:5px 8px;">${escapeHtml(r.usuario_nome||String(r.usuario_id||''))}</td>
          <td style="padding:5px 8px;color:#94a3b8;">${escapeHtml(r.detalhe||'')}</td>
          <td style="padding:5px 8px;color:#64748b;">${escapeHtml(r.ip||'')}</td>
          <td style="padding:5px 8px;color:#64748b;">${r.em ? new Date(r.em).toLocaleString('pt-BR') : ''}</td>
        </tr>`).join('')}
      </tbody></table>`;
  } catch (_e) { el.innerHTML = '<p style="color:#ef4444;">Erro ao carregar auditoria.</p>'; }
}

// ═══════════════════════════════════════════════════════════════════════════
// BLOCO 5 — MÉTRICAS E ANÁLISE DE USO
// ═══════════════════════════════════════════════════════════════════════════
let _chartDia = null;
let _chartUsuario = null;

async function carregarMetricasAdmin() {
  const summaryEl = document.getElementById('adminMetricasSummary');
  if (!summaryEl) return;
  summaryEl.innerHTML = 'Carregando...';
  try {
    const r = await fetch('/api/admin/metricas', { headers: authHeaders() });
    if (!r.ok) throw new Error();
    const d = await r.json();
    document.getElementById('adminMetricasExtra')?.remove();

    // Cards de resumo
    const cards = [
      { label: 'Total de mensagens', val: d.totalMsgs, cor: '#3b82f6' },
      { label: 'Urgentes',           val: d.totalUrgentes, cor: '#ef4444' },
      { label: 'Em grupos',          val: d.totalGrupo, cor: '#8b5cf6' },
      { label: 'Privadas',           val: d.totalPrivado, cor: '#06b6d4' },
      { label: 'Apagadas',           val: d.totalApagadas, cor: '#f59e0b' },
      { label: 'Tempo médio resposta', val: d.tempoMedioRespostaMin ? `${d.tempoMedioRespostaMin} min` : '-', cor: '#16a34a' },
      { label: 'Agendadas pendentes', val: d.totalAgendadasPendentes || 0, cor: '#0f766e' },
      { label: 'Pendentes/SLA', val: (d.statusConversas?.pendente || 0) + (d.statusConversas?.urgente || 0), cor: '#dc2626' },
    ];
    summaryEl.innerHTML = cards.map((c) => `
      <div style="background:rgba(148,163,184,.08);border-radius:10px;padding:14px;text-align:center;">
        <div style="font-size:22px;font-weight:800;color:${c.cor};">${c.val}</div>
        <div style="font-size:11px;color:#64748b;margin-top:4px;">${c.label}</div>
      </div>`).join('');

    // Gráfico por dia
    const ctxDia = document.getElementById('metricasChartDia');
    if (ctxDia) {
      if (_chartDia) _chartDia.destroy();
      _chartDia = new Chart(ctxDia, {
        type: 'bar',
        data: {
          labels: Object.keys(d.porDia).map((k) => k.slice(5)), // MM-DD
          datasets: [{ label: 'Mensagens por dia', data: Object.values(d.porDia), backgroundColor: 'rgba(59,130,246,.7)', borderRadius: 4 }]
        },
        options: { responsive: true, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } }
      });
    }

    // Gráfico por usuário
    const ctxUsr = document.getElementById('metricasChartUsuario');
    if (ctxUsr && d.topUsuarios.length) {
      if (_chartUsuario) _chartUsuario.destroy();
      _chartUsuario = new Chart(ctxUsr, {
        type: 'bar',
        data: {
          labels: d.topUsuarios.map((u) => u.nome),
          datasets: [{ label: 'Mensagens por usuário', data: d.topUsuarios.map((u) => u.total), backgroundColor: 'rgba(139,92,246,.7)', borderRadius: 4 }]
        },
        options: { indexAxis: 'y', responsive: true, plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true, ticks: { precision: 0 } } } }
      });
    }
    const etiquetas = Array.isArray(d.topEtiquetas) && d.topEtiquetas.length
      ? `<div style="margin-top:12px;font-size:12px;color:#64748b;"><strong>Etiquetas mais usadas:</strong> ${d.topEtiquetas.map((t) => `${escapeHtml(t.nome)} (${t.total})`).join(', ')}</div>`
      : '';
    summaryEl.insertAdjacentHTML('afterend', `<div id="adminMetricasExtra">${etiquetas}</div>`);
  } catch (_e) { summaryEl.innerHTML = '<p style="color:#ef4444;">Erro ao carregar métricas.</p>'; }
}

// ═══════════════════════════════════════════════════════════════════════════
// BLOCO 3 — WEB PUSH NOTIFICATIONS
// ═══════════════════════════════════════════════════════════════════════════
async function inicializarWebPush() {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return { ok: false, motivo: 'unsupported' };
  if (Notification.permission !== 'granted') return { ok: false, motivo: 'permission' };
  try {
    const kr = await fetch('/api/push/vapid-public-key');
    if (!kr.ok) return { ok: false, motivo: 'server' };
    const { key } = await kr.json();
    if (!key) return { ok: false, motivo: 'not-configured' }; // VAPID não configurado no servidor

    const reg = await navigator.serviceWorker.ready;
    const existente = await reg.pushManager.getSubscription();
    if (existente) return { ok: true, existing: true }; // já inscrito

    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(key)
    });
    const response = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ subscription: sub.toJSON() })
    });
    if (!response.ok) return { ok: false, motivo: 'subscribe' };
    console.log('Web Push inscrito.');
    return { ok: true };
  } catch (e) {
    console.warn('Web Push subscribe falhou:', e);
    return { ok: false, motivo: 'error', erro: e };
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

// Chamar após login bem-sucedido
setTimeout(() => { if (sessaoAtiva) inicializarWebPush(); }, 3000);

import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import pg from "pg";
import crypto from "node:crypto";

const { Pool } = pg;
const app = express();
const PORT = Number(process.env.PORT || 10000);
const FRONTEND_URL = process.env.FRONTEND_URL || "https://five0-centavos.onrender.com";
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_URL?.includes("localhost") ? false : { rejectUnauthorized: false },
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: FRONTEND_URL, credentials: true }));
app.use(express.json({ limit: "32kb" }));
app.use(cookieParser());
app.use("/api/auth", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false }));
app.use("/api/checkout", rateLimit({ windowMs: 60 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));

const premiumContent = {
  "d1": {
    "title": "Desafio dos 60 segundos",
    "body": "🎯 MISSÃO: escolha uma tarefa pequena que você vem adiando. Pode ser arrumar uma gaveta, responder uma mensagem ou organizar a mochila.\n\n⏱️ REGRA: coloque 60 segundos no relógio e comece imediatamente. Não tente terminar tudo; o objetivo é quebrar a inércia.\n\n🏁 FINAL: quando o minuto acabar, decida: parar sem culpa ou continuar por mais cinco minutos.\n\nPor que funciona? Começar costuma ser mais difícil do que continuar. Uma tarefa minúscula transforma intenção em movimento. Seu desafio de hoje não é ser perfeito: é sair do zero."
  },
  "c2": {
    "title": "O céu que você não vê",
    "body": "🌌 VIAGEM PELO TEMPO\n\nA luz não chega instantaneamente. Ela viaja a cerca de 300 mil quilômetros por segundo. Isso significa que a luz do Sol leva aproximadamente 8 minutos e 20 segundos para chegar à Terra.\n\nQuando observamos estrelas muito distantes, vemos a luz que elas emitiram há muitos anos. Algumas imagens do céu mostram objetos como eram antes mesmo de a humanidade existir.\n\n🔭 EXPERIMENTO: olhe para o céu hoje. Identifique a Lua ou uma estrela e lembre: você está recebendo uma mensagem luminosa que atravessou o espaço.\n\nA noite é um arquivo gigantesco do passado."
  },
  "h2": {
    "title": "A tartaruga motivacional",
    "body": "🐢 A FILOSOFIA DA TARTARUGA\n\nA tartaruga não precisa vencer a corrida dos outros. Precisa continuar na própria direção.\n\nTRÊS LIÇÕES:\n1. Ritmo sustentável: avançar um pouco todos os dias costuma ser melhor do que começar com tudo e desistir.\n2. Proteja sua energia: nem toda provocação merece sua resposta.\n3. Carregue o essencial: leve consigo o que ajuda, não o peso de cada opinião.\n\nDESAFIO: escolha uma meta que parece grande e escreva o menor passo possível para hoje. Faça apenas esse passo.\n\nLembrete: lentidão não é fracasso. Ficar parado por medo de não ser rápido é que atrasa a jornada."
  },
  "m2": {
    "title": "Parte 1 — Comece por você",
    "body": "🌻 PEQUENOS GESTOS, GRANDES CAMINHOS\nPARTE 1 DE 5 — ACOLHER-SE\n\nToda mudança começa melhor quando não nasce de uma cobrança impossível. Antes de tentar resolver tudo, faça uma pausa e reconheça como você realmente está.\n\nÀs vezes, o dia pesa. Às vezes, falta energia. Isso não apaga sua capacidade nem diminui seu valor.\n\nSUA PRIMEIRA PEQUENA MISSÃO:\n1. Dê nome ao que está sentindo, sem se julgar.\n2. Escolha uma coisa pequena que pode tornar as próximas horas um pouco melhores.\n3. Se estiver difícil carregar tudo sozinho, considere conversar com alguém em quem confia.\n4. Faça esse pequeno gesto — sem exigir que ele resolva tudo.\n\nGUARDE: “Eu não preciso dar conta de tudo de uma vez. Posso começar cuidando do próximo passo.”\n\nFECHAMENTO: você começou reconhecendo a si mesmo. Na próxima parte, vamos olhar para o caminho que já percorreu e perceber conquistas que talvez tenham passado despercebidas."
  },
  "d2": {
    "title": "Dez minutos de mundo real",
    "body": "📵 MISSÃO: DEZ MINUTOS FORA DA TELA\n\n1. Coloque o celular no silencioso e deixe-o longe do alcance.\n2. Escolha uma atividade simples: caminhar, alongar, organizar algo ou conversar.\n3. Durante dez minutos, faça uma coisa por vez.\n4. Ao terminar, perceba como está sua atenção e seu humor — sem se julgar.\n\nMODO DIFÍCIL: faça a pausa sem música ou vídeo, apenas observando o ambiente.\n\nA ideia não é demonizar a tecnologia. É lembrar que você controla a ferramenta, não o contrário. Dez minutos já são um começo."
  },
  "c3": {
    "title": "O polvo de três corações",
    "body": "🐙 TRÊS CORAÇÕES E UM TRUQUE IMPRESSIONANTE\n\nO polvo tem três corações. Dois impulsionam o sangue pelas brânquias; o terceiro o distribui pelo corpo. Seu sangue é azulado porque utiliza uma proteína chamada hemocianina, que contém cobre e transporta oxigênio.\n\nE tem mais: muitos polvos conseguem mudar a cor e a textura da pele para se camuflar. São animais capazes de resolver problemas e explorar objetos com seus braços cheios de sensores.\n\n🧠 TESTE DE CURIOSIDADE: conte essa história para alguém sem revelar o número de corações no começo. Pergunte quantos a pessoa imagina.\n\nA natureza parece ficção científica — só que de verdade."
  },
  "h3": {
    "title": "A teoria do café",
    "body": "☕ A TEORIA DO CAFÉ — E O PLANO DE EMERGÊNCIA\n\nAntes do café: sistema iniciando. Depois do café: atualização instalada. Mas café nenhum substitui descanso.\n\nCHECKLIST PARA DESTRAVAR:\n1. Beba água.\n2. Escolha uma única prioridade.\n3. Trabalhe nela por 15 minutos.\n4. Faça uma pausa curta.\n\nSe a cabeça continuar lenta, talvez o corpo esteja pedindo sono, comida ou descanso — não outra dose de cafeína.\n\nVEREDITO: café pode fazer parte do ritual, mas quem faz o trabalho é você."
  },
  "m3": {
    "title": "Parte 2 — Perceba o quanto caminhou",
    "body": "⭐ PEQUENOS GESTOS, GRANDES CAMINHOS\nPARTE 2 DE 5 — RECONHECER A CAMINHADA\n\nNa primeira parte, você escolheu olhar para si com mais gentileza. Agora, em vez de medir sua vida apenas pelo que falta, vamos observar o que já mudou.\n\nNem todo progresso aparece como uma grande vitória. Às vezes, ele está numa habilidade que você aprendeu, numa decisão mais consciente ou numa dificuldade que hoje consegue enfrentar de outro jeito.\n\nEXERCÍCIO — TRÊS MARCOS:\n• Antes, eu tinha dificuldade com...\n• Hoje, consigo...\n• Uma coisa que aprendi no caminho foi...\n\nLeia suas respostas com calma. Não compare seu capítulo atual com o melhor momento de outra pessoa. Você conhece seus bastidores; não conhece todos os bastidores dos outros.\n\nFRASE PARA GUARDAR: “Meu caminho não precisa ser igual ao de ninguém para ter valor.”\n\nFECHAMENTO: reconhecer o próprio esforço nos ajuda a enxergar também quem caminhou ao nosso lado. Na próxima parte, vamos transformar essa percepção em gratidão."
  },
  "d3": {
    "title": "Caçador de detalhes",
    "body": "📸 CAÇADOR DE DETALHES: MISSÃO FOTOGRÁFICA\n\nSua missão é encontrar beleza em algo que normalmente passa despercebido.\n\nROTEIRO:\n1. Procure uma sombra interessante, uma textura, uma cor ou um reflexo.\n2. Aproxime-se e observe o enquadramento.\n3. Tire três fotos: uma de longe, uma de perto e uma de um ângulo diferente.\n4. Escolha a que conta a melhor história.\n\nREGRA DE OURO: não precisa de câmera cara nem edição. Atenção é o equipamento principal.\n\nBÔNUS: dê um título à foto como se fosse uma obra de museu. Às vezes, o cotidiano só precisa de um novo olhar."
  },
  "m4": {
    "title": "Parte 3 — Valorize quem caminha com você",
    "body": "🤝 PEQUENOS GESTOS, GRANDES CAMINHOS\nPARTE 3 DE 5 — VALORIZAR OS VÍNCULOS\n\nNa parte anterior, você reconheceu um pouco da própria caminhada. Agora pense nas pessoas que, de alguma maneira, fizeram parte dela.\n\nTalvez alguém tenha escutado você, oferecido ajuda, ensinado algo ou simplesmente permanecido por perto. Nem sempre essas pessoas sabem o quanto um gesto delas significou.\n\nMISSÃO — GRATIDÃO CONCRETA:\n1. Pense em alguém cuja presença fez diferença.\n2. Lembre de uma atitude específica dessa pessoa.\n3. Se fizer sentido, diga isso diretamente. Você pode usar esta mensagem:\n\n“Queria agradecer por uma coisa que talvez tenha parecido pequena para você, mas que significou muito para mim. Sua presença e sua atitude fizeram diferença. Obrigado por isso.”\n\nNão precisa enviar se não for adequado. O exercício também vale como reflexão privada. Gratidão não cria dívida e não obriga ninguém a manter uma relação.\n\nFECHAMENTO: reconhecer uma presença é bonito. Às vezes, isso também abre espaço para reconstruir uma conversa. Na próxima parte, vamos aprender a dar esse passo com respeito e sem pressão."
  },
  "cr1": {
    "title": "Invente um mundo em 3 frases",
    "body": "✍️ CONSTRUA UM MUNDO EM TRÊS FRASES\n\nVocê é o criador de um lugar impossível. Complete:\n\n1. O lugar se chama __________ e fica __________.\n2. Seus habitantes são __________ e têm o costume de __________.\n3. Existe uma regra que ninguém pode quebrar: __________.\n\nEXEMPLO: “A Ilha dos Relógios fica no meio de uma tempestade. Seus habitantes são pássaros que colecionam lembranças. Ninguém pode dizer a hora exata, porque o tempo muda quando alguém sente saudade.”\n\nAGORA É SUA VEZ: escreva suas três frases e dê um título ao mundo. Não procure a resposta certa — a graça é inventar uma que só poderia ser sua."
  },
  "b1": {
    "title": "Pausa para recarregar",
    "body": "🌿 PAUSA DE UM MINUTO\n\nEste é um convite para desacelerar, não uma fórmula mágica.\n\n• Solte a mandíbula e deixe os ombros descansarem.\n• Apoie os pés no chão e perceba o contato com a superfície.\n• Inspire confortavelmente e solte o ar devagar, sem forçar.\n• Observe três sons ao seu redor.\n• Pergunte a si mesmo: qual é a próxima coisa simples de que preciso?\n\nSe respirar de forma controlada causar desconforto, volte ao ritmo natural. Você não precisa executar nada perfeitamente.\n\nÀs vezes, cuidar de si começa com um minuto de atenção."
  },
  "b2": {
    "title": "Três coisas boas",
    "body": "🌱 TRÊS COISAS BOAS — EXERCÍCIO DE ATENÇÃO\n\nAntes de dormir ou no fim do dia, pense em três coisas que foram boas. Não precisam ser grandes:\n\n1. Uma coisa que você apreciou: __________________\n2. Um momento em que alguém ajudou ou sorriu: __________________\n3. Algo que você fez e merece reconhecer: __________________\n\nAgora escolha uma dessas lembranças e descreva mentalmente um detalhe: uma voz, um cheiro, uma cor ou uma sensação.\n\nO objetivo não é fingir que os problemas não existem. É treinar a atenção para perceber que, mesmo em dias complicados, nem tudo foi ruim."
  },
  "h5": {
    "title": "O boleto que tinha sonhos",
    "body": "🧾 O BOLETO QUE TINHA SONHOS\n\nEra uma vez um boleto que não queria vencer. Queria viajar, conhecer o mundo e talvez virar uma conta de streaming. Mas todo mês alguém olhava para ele e dizia: “Você chegou de novo?”\n\nMORAL DA HISTÓRIA: a vida adulta é uma sequência de pequenas surpresas, algumas com código de barras.\n\nDESAFIO: escolha uma conta ou tarefa chata que está pendente e resolva o menor pedaço dela hoje. Depois se dê cinco minutos de descanso. Você não derrotou a vida adulta inteira — mas venceu uma fase."
  },
  "c5": {
    "title": "O tubarão é mais antigo que as árvores",
    "body": "🦈 UMA LINHA DO TEMPO IMPRESSIONANTE\n\nOs ancestrais dos tubarões surgiram há centenas de milhões de anos, antes das primeiras árvores modernas aparecerem. Isso significa que linhagens de tubarões já existiam nos oceanos quando as paisagens terrestres ainda eram muito diferentes das atuais.\n\nA palavra tubarão reúne muitos animais diferentes, com tamanhos, hábitos e estratégias variadas. Nem todos são gigantes e nem todos representam perigo para pessoas.\n\n🧠 PERGUNTA RELÂMPAGO: o que você acha que apareceu primeiro: tubarões ou árvores? Os ancestrais dos tubarões são mais antigos.\n\nA história da Terra é muito maior do que nossa imaginação costuma alcançar."
  },
  "c6": {
    "title": "A banana é uma fruta curiosa",
    "body": "🍌 BANANA: FRUTA E CONFUSÃO\n\nNa botânica, o fruto da bananeira se desenvolve a partir do ovário da flor e, em variedades cultivadas comuns, forma-se sem sementes desenvolvidas. Algumas classificações botânicas incluem a banana entre as bagas.\n\nO que chamamos de árvore da banana, na verdade, é uma planta herbácea gigante: seu tronco aparente é formado por camadas de folhas compactadas.\n\n🌱 OLHE DE NOVO: da próxima vez que vir uma bananeira, repare nas folhas enormes e no cacho. Parece uma árvore, mas a natureza adora enganar nossa primeira impressão."
  },
  "m5": {
    "title": "Parte 4 — Abra uma ponte",
    "body": "💌 PEQUENOS GESTOS, GRANDES CAMINHOS\nPARTE 4 DE 5 — REAPROXIMAR-SE COM RESPEITO\n\nNas partes anteriores, você cuidou de si, reconheceu seu caminho e valorizou quem esteve ao seu lado. Agora, se existir alguém com quem você gostaria de conversar novamente, pode considerar abrir uma pequena ponte.\n\nReaproximar não significa apagar o passado, exigir intimidade ou cobrar uma resposta. Significa apenas oferecer uma possibilidade de conversa, respeitando a liberdade dos dois lados.\n\nMENSAGEM POSSÍVEL:\n“Oi! Faz um tempo que a gente não conversa e hoje lembrei de você. Espero que esteja tudo bem por aí. Se algum dia quiser conversar, vou gostar. Sem pressão.”\n\nANTES DE ENVIAR:\n• Pense se esse contato é saudável e apropriado.\n• Respeite limites que a outra pessoa já tenha comunicado.\n• Envie apenas se representar o que você realmente sente.\n• Aceite que a pessoa pode não responder — e não insista.\n\nSe não for adequado entrar em contato, escreva o que gostaria de dizer numa carta que não precisa ser enviada. Às vezes, organizar os próprios sentimentos já é um passo importante.\n\nFECHAMENTO: você não controla a resposta de outra pessoa; controla apenas a honestidade e o respeito do seu gesto. Na última parte, vamos reunir o que descobriu e escolher como levar isso adiante."
  },
  "m6": {
    "title": "Parte 5 — Leve o aprendizado adiante",
    "body": "🏆 PEQUENOS GESTOS, GRANDES CAMINHOS\nPARTE 5 DE 5 — CONTINUAR COM INTENÇÃO\n\nVocê chegou à última parte desta jornada. Ao longo dela, fez cinco movimentos: acolheu o que sente, reconheceu seu caminho, valorizou vínculos, considerou uma reaproximação respeitosa e agora pode escolher o que deseja levar consigo.\n\nNão é uma prova e não existe uma nota final. O valor está em perceber o que fez sentido para você.\n\nSEU FECHAMENTO — COMPLETE:\n• Uma coisa que passei a reconhecer em mim: __________\n• Uma pessoa ou relação que quero tratar com mais atenção: __________\n• Um gesto pequeno que posso fazer nos próximos dias: __________\n\nESCOLHA UM PASSO REALISTA. Pode ser descansar sem culpa, agradecer alguém, retomar um hábito ou simplesmente continuar prestando atenção ao que precisa.\n\nUMA ÚLTIMA MENSAGEM:\n“Eu posso seguir em frente sem apagar o que vivi. Posso reconhecer minhas conquistas, cuidar dos meus vínculos e construir o próximo passo com calma.”\n\nSEQUÊNCIA CONCLUÍDA ✨\nObrigado por percorrer este caminho. Você não precisa correr para começar outra jornada. O que importa é que algo daqui possa acompanhar você para além da tela."
  },
  "d5": {
    "title": "Desafio das cinco perguntas",
    "body": "🧩 JOGO: CINCO PERGUNTAS, UMA BOA CONVERSA\n\nConvide alguém para responder, alternando as perguntas. Não vale julgar as respostas.\n\n1. Qual comida sempre melhora seu dia?\n2. Que lugar você gostaria de conhecer?\n3. Qual habilidade gostaria de aprender?\n4. Que lembrança simples faz você sorrir?\n5. Se pudesse dominar uma atividade por um dia, qual seria?\n\nMODO EXTRA: cada pessoa escolhe uma resposta da outra e faz uma pergunta complementar.\n\nO objetivo não é acertar nada. É descobrir algo novo sobre alguém que talvez você já conheça há muito tempo."
  },
  "d6": {
    "title": "Treino de memória: observe e lembre",
    "body": "🧠 DESAFIO DE MEMÓRIA\n\nObserve o ambiente por 20 segundos. Repare em cores, objetos e posições. Depois olhe para outro lado e tente lembrar:\n\n1. Quantos objetos vermelhos você viu?\n2. Qual era o objeto mais próximo da porta?\n3. Havia algo redondo sobre uma mesa?\n4. Qual detalhe você quase não percebeu?\n\nAgora confira o que acertou. Repita em outro cômodo e tente notar mais detalhes, sem transformar isso em prova.\n\nÉ um jogo simples para exercitar observação e atenção no cotidiano."
  },
  "cr3": {
    "title": "Crie um filme em 60 segundos",
    "body": "🎬 DIRETOR POR UM MINUTO\n\nEscolha três elementos que estejam perto de você. Exemplo: uma chave, um copo e uma sandália. Agora invente uma história que use os três.\n\nROTEIRO EXPRESSO:\n• Personagem principal: quem é?\n• Problema: o que deu errado?\n• Reviravolta: qual detalhe muda tudo?\n• Final: como termina?\n\nEXEMPLO: uma chave abre uma porta que só aparece quando alguém derruba água no copo. A sandália é o mapa para encontrá-la.\n\nConte sua história em voz alta em até um minuto. Quanto mais inesperada, melhor."
  },
  "b3": {
    "title": "Reinicie o ambiente",
    "body": "🪟 PEQUENA RENOVAÇÃO\n\nEscolha um espaço pequeno: uma mesa, uma prateleira ou um canto do quarto.\n\n1. Retire o que não pertence ali.\n2. Descarte apenas o que realmente não serve.\n3. Organize três objetos.\n4. Abra a janela, se for seguro e possível.\n5. Observe a diferença antes e depois.\n\nNão tente arrumar a casa inteira. A missão é melhorar um pedaço do ambiente e sentir a satisfação de concluir algo concreto.\n\nÀs vezes, cinco minutos de ordem já ajudam a começar o próximo passo."
  },
  "b4": {
    "title": "Fechamento gentil do dia",
    "body": "🌤️ ANTES DE ENCERRAR O DIA\n\nReserve dois minutos e responda mentalmente ou no papel:\n\n1. O que consegui fazer hoje, mesmo que pequeno?\n2. O que posso deixar para amanhã sem culpa?\n3. O que preciso preparar para facilitar meu começo?\n\nEscolha uma única prioridade para amanhã. Se puder, deixe algo pronto: uma roupa separada, uma lista curta ou o material necessário.\n\nFINAL: reconheça que o dia terminou. Você não precisa continuar resolvendo tudo na cabeça enquanto descansa. Amanhã terá seu próprio espaço."
  }
};

const packs = {
  starter: { id: "starter", name: "10 créditos", credits: 10, amount: 5.00 },
  popular: { id: "popular", name: "20 créditos", credits: 20, amount: 10.00 },
  explorer: { id: "explorer", name: "50 créditos", credits: 50, amount: 25.00 }
};

async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id UUID PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS signup_codes (
      email TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS wallet_orders (
      id UUID PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      pack_id TEXT NOT NULL,
      credits INTEGER NOT NULL CHECK (credits > 0),
      amount_cents INTEGER NOT NULL CHECK (amount_cents > 0),
      status TEXT NOT NULL DEFAULT 'pending',
      preference_id TEXT,
      payment_id TEXT UNIQUE,
      checkout_url TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      paid_at TIMESTAMPTZ
    );
    CREATE TABLE IF NOT EXISTS wallet_ledger (
      id BIGSERIAL PRIMARY KEY,
      user_id UUID NOT NULL REFERENCES users(id),
      order_id UUID UNIQUE REFERENCES wallet_orders(id),
      credits INTEGER NOT NULL,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS wallet_unlocks (
      user_id UUID NOT NULL REFERENCES users(id),
      item_id TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY(user_id,item_id)
    );
    CREATE INDEX IF NOT EXISTS wallet_orders_user_created ON wallet_orders(user_id, created_at DESC);
    CREATE INDEX IF NOT EXISTS signup_codes_expiry ON signup_codes(expires_at);
  `);
}

function makeToken(user) {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres.");
  return jwt.sign({ sub: user.id, email: user.email }, process.env.JWT_SECRET, { expiresIn: "30d" });
}
function setSession(res, user) {
  res.cookie("fc_session", makeToken(user), {
    httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 30 * 24 * 60 * 60 * 1000
  });
}
async function auth(req, res, next) {
  try {
    const token = req.cookies.fc_session;
    if (!token) return res.status(401).json({ error: "Entre na sua conta para continuar." });
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const { rows } = await pool.query("SELECT id,email,email_verified FROM users WHERE id=$1", [payload.sub]);
    if (!rows[0] || !rows[0].email_verified) return res.status(401).json({ error: "Sessão inválida. Entre novamente." });
    req.user = rows[0];
    next();
  } catch {
    return res.status(401).json({ error: "Sessão expirada. Entre novamente." });
  }
}
function normalizeEmail(value) {
  return String(value || "").trim().toLowerCase().slice(0, 254);
}
async function sendCode(email, code) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) throw new Error("O envio de e-mail ainda não foi configurado no servidor.");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to: [email],
      subject: "Seu código de acesso ao 50 Centavos",
      html: `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px"><h1>50 Centavos ✨</h1><p>Use este código para confirmar seu e-mail:</p><div style="font-size:32px;font-weight:bold;letter-spacing:8px;padding:18px;background:#f2efff;border-radius:12px;text-align:center">${code}</div><p>O código expira em 10 minutos. Se você não solicitou, ignore esta mensagem.</p></div>`
    })
  });
  if (!response.ok) throw new Error("Não foi possível enviar o e-mail de confirmação.");
}

app.get("/healthz", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ ok: true, service: "50-centavos-api" }); }
  catch { res.status(503).json({ ok: false }); }
});
app.get("/api/packs", (_req, res) => res.json(Object.values(packs).map(({id,name,credits,amount}) => ({id,name,credits,amount}))));

app.post("/api/auth/register", async (req, res) => {
  try {
    const email = normalizeEmail(req.body.email);
    const password = String(req.body.password || "");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: "Informe um e-mail válido." });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: "A senha precisa ter entre 8 e 72 caracteres." });
    const existing = await pool.query("SELECT id FROM users WHERE email=$1", [email]);
    if (existing.rowCount) return res.status(409).json({ error: "Este e-mail já possui conta. Entre nela." });
    const code = String(crypto.randomInt(100000, 1000000));
    const passwordHash = await bcrypt.hash(password, 12);
    const codeHash = await bcrypt.hash(code, 10);
    await pool.query(`INSERT INTO signup_codes(email,password_hash,code_hash,expires_at,attempts)
      VALUES($1,$2,$3,NOW()+INTERVAL '10 minutes',0)
      ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,code_hash=EXCLUDED.code_hash,expires_at=EXCLUDED.expires_at,attempts=0,created_at=NOW()`,
      [email, passwordHash, codeHash]);
    await sendCode(email, code);
    res.json({ ok: true, message: "Enviamos um código de confirmação para seu e-mail." });
  } catch (error) { res.status(503).json({ error: error.message || "Não foi possível criar a conta agora." }); }
});
app.post("/api/auth/verify", async (req, res) => {
  const email = normalizeEmail(req.body.email), code = String(req.body.code || "").trim();
  if (!email || !/^\d{6}$/.test(code)) return res.status(400).json({ error: "Confira o e-mail e o código de seis dígitos." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT * FROM signup_codes WHERE email=$1 FOR UPDATE", [email]);
    const pending = result.rows[0];
    if (!pending || new Date(pending.expires_at) < new Date() || pending.attempts >= 5) {
      await client.query("DELETE FROM signup_codes WHERE email=$1", [email]);
      await client.query("COMMIT");
      return res.status(400).json({ error: "Código expirado ou inválido. Faça o cadastro novamente." });
    }
    if (!await bcrypt.compare(code, pending.code_hash)) {
      await client.query("UPDATE signup_codes SET attempts=attempts+1 WHERE email=$1", [email]);
      await client.query("COMMIT");
      return res.status(400).json({ error: "Código incorreto." });
    }
    const userId = crypto.randomUUID();
    const created = await client.query("INSERT INTO users(id,email,password_hash,email_verified) VALUES($1,$2,$3,TRUE) RETURNING id,email,email_verified", [userId,email,pending.password_hash]);
    await client.query("DELETE FROM signup_codes WHERE email=$1", [email]);
    await client.query("COMMIT");
    setSession(res, created.rows[0]);
    res.json({ ok: true, user: { email, credits: 0 } });
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Não foi possível confirmar a conta." });
  } finally { client.release(); }
});
app.post("/api/auth/login", async (req, res) => {
  const email = normalizeEmail(req.body.email), password = String(req.body.password || "");
  const result = await pool.query("SELECT id,email,password_hash,email_verified FROM users WHERE email=$1", [email]);
  const user = result.rows[0];
  if (!user || !user.email_verified || !await bcrypt.compare(password, user.password_hash)) return res.status(401).json({ error: "E-mail ou senha incorretos." });
  setSession(res, user);
  res.json({ ok: true, user: { email: user.email } });
});
app.post("/api/auth/logout", (_req, res) => {
  res.clearCookie("fc_session", { httpOnly: true, secure: true, sameSite: "none", path: "/" });
  res.json({ ok: true });
});
app.get("/api/me", auth, async (req, res) => {
  const result = await pool.query(`SELECT COALESCE(SUM(credits),0)::int AS credits FROM wallet_ledger WHERE user_id=$1`, [req.user.id]);
  res.json({ user: { email: req.user.email }, credits: result.rows[0].credits });
});
app.post("/api/content/:id", auth, async (req, res) => {
  const item = premiumContent[req.params.id];
  if (!item) return res.status(404).json({ error: "Experiência não encontrada." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT id FROM users WHERE id=$1 FOR UPDATE", [req.user.id]);
    const unlocked = await client.query("SELECT 1 FROM wallet_unlocks WHERE user_id=$1 AND item_id=$2", [req.user.id,req.params.id]);
    if (!unlocked.rowCount) {
      const balance = await client.query("SELECT COALESCE(SUM(credits),0)::int AS credits FROM wallet_ledger WHERE user_id=$1", [req.user.id]);
      if (balance.rows[0].credits < 1) {
        await client.query("ROLLBACK");
        return res.status(402).json({ error: "Você precisa de 1 crédito para abrir esta experiência." });
      }
      await client.query("INSERT INTO wallet_unlocks(user_id,item_id) VALUES($1,$2)", [req.user.id,req.params.id]);
      await client.query("INSERT INTO wallet_ledger(user_id,credits,reason) VALUES($1,-1,$2)", [req.user.id,"unlock:"+req.params.id]);
    }
    await client.query("COMMIT");
    const balance = await pool.query("SELECT COALESCE(SUM(credits),0)::int AS credits FROM wallet_ledger WHERE user_id=$1", [req.user.id]);
    res.json({ id:req.params.id, title:item.title, body:item.body, credits:balance.rows[0].credits });
  } catch (error) {
    await client.query("ROLLBACK");
    res.status(500).json({ error: "Não foi possível liberar a experiência." });
  } finally { client.release(); }
});

app.get("/api/orders", auth, async (req, res) => {
  const result = await pool.query("SELECT id,pack_id,credits,amount_cents,status,created_at,paid_at FROM wallet_orders WHERE user_id=$1 ORDER BY created_at DESC LIMIT 20", [req.user.id]);
  res.json({ orders: result.rows });
});
app.post("/api/checkout", auth, async (req, res) => {
  try {
    if (!process.env.MP_ACCESS_TOKEN) return res.status(503).json({ error: "A conta Mercado Pago ainda não foi conectada ao servidor." });
    const pack = packs[String(req.body.packId || "")];
    if (!pack) return res.status(400).json({ error: "Pacote inválido." });
    const orderId = crypto.randomUUID();
    const amountCents = Math.round(pack.amount * 100);
    await pool.query("INSERT INTO wallet_orders(id,user_id,pack_id,credits,amount_cents) VALUES($1,$2,$3,$4,$5)", [orderId,req.user.id,pack.id,pack.credits,amountCents]);
    const preference = {
      items: [{ id: pack.id, title: `50 Centavos — ${pack.name}`, description: `${pack.credits} créditos para desbloquear experiências`, quantity: 1, currency_id: "BRL", unit_price: pack.amount }],
      external_reference: orderId,
      metadata: { order_id: orderId, user_id: req.user.id },
      notification_url: `${process.env.API_PUBLIC_URL || ""}/api/payments/webhook`,
      back_urls: { success: `${FRONTEND_URL}/?payment=success&order=${orderId}`, pending: `${FRONTEND_URL}/?payment=pending&order=${orderId}`, failure: `${FRONTEND_URL}/?payment=failure&order=${orderId}` },
      auto_return: "approved"
    };
    if (!preference.notification_url.startsWith("https://")) delete preference.notification_url;
    const mp = await fetch("https://api.mercadopago.com/checkout/preferences", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(preference)
    });
    const data = await mp.json();
    if (!mp.ok || !data.init_point) throw new Error(data.message || "O Mercado Pago não conseguiu criar o checkout.");
    await pool.query("UPDATE wallet_orders SET preference_id=$1,checkout_url=$2 WHERE id=$3", [data.id,data.init_point,orderId]);
    res.json({ orderId, checkoutUrl: data.init_point });
  } catch (error) { res.status(502).json({ error: error.message || "Falha ao iniciar pagamento." }); }
});
app.get("/api/orders/:id", auth, async (req, res) => {
  const result = await pool.query("SELECT id,credits,amount_cents,status,paid_at FROM wallet_orders WHERE id=$1 AND user_id=$2", [req.params.id,req.user.id]);
  if (!result.rowCount) return res.status(404).json({ error: "Pedido não encontrado." });
  res.json({ order: result.rows[0] });
});

function validWebhookSignature(req) {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true;
  const signature = req.get("x-signature") || "";
  const requestId = req.get("x-request-id") || "";
  const dataId = String(req.query["data.id"] || req.body?.data?.id || "").toLowerCase();
  const ts = signature.match(/ts=([^,]+)/)?.[1];
  const v1 = signature.match(/v1=([a-f0-9]+)/i)?.[1];
  if (!ts || !v1 || !requestId || !dataId) return false;
  const manifest = `id:${dataId};request-id:${requestId};ts:${ts};`;
  const expected = crypto.createHmac("sha256", secret).update(manifest).digest("hex");
  return v1.length === expected.length && crypto.timingSafeEqual(Buffer.from(v1), Buffer.from(expected));
}
app.post("/api/payments/webhook", async (req, res) => {
  try {
    if (!validWebhookSignature(req)) return res.sendStatus(401);
    const paymentId = String(req.query["data.id"] || req.body?.data?.id || "");
    if (!paymentId || !process.env.MP_ACCESS_TOKEN) return res.sendStatus(200);
    const response = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}` }
    });
    if (!response.ok) return res.sendStatus(502);
    const payment = await response.json();
    if (payment.status !== "approved") return res.sendStatus(200);
    const orderId = String(payment.external_reference || "");
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const found = await client.query("SELECT * FROM wallet_orders WHERE id=$1 FOR UPDATE", [orderId]);
      const order = found.rows[0];
      if (!order) { await client.query("ROLLBACK"); return res.sendStatus(200); }
      if (order.status !== "paid" && Math.round(Number(payment.transaction_amount) * 100) === order.amount_cents && String(payment.currency_id) === "BRL") {
        await client.query("UPDATE wallet_orders SET status='paid',payment_id=$1,paid_at=NOW() WHERE id=$2", [String(payment.id),order.id]);
        await client.query("INSERT INTO wallet_ledger(user_id,order_id,credits,reason) VALUES($1,$2,$3,'purchase') ON CONFLICT(order_id) DO NOTHING", [order.user_id,order.id,order.credits]);
      }
      await client.query("COMMIT");
    } catch (error) { await client.query("ROLLBACK"); throw error; }
    finally { client.release(); }
    res.sendStatus(200);
  } catch { res.sendStatus(500); }
});

app.use((err, _req, res, _next) => {
  res.status(500).json({ error: "Erro interno. Tente novamente." });
});
initDb().then(() => app.listen(PORT, "0.0.0.0", () => console.log(`50 Centavos API listening on ${PORT}`)))
  .catch(error => { console.error("Database initialization failed", error.message); process.exit(1); });

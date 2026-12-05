import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Compass,
  Flame,
  Gamepad2,
  Globe,
  Keyboard,
  RotateCcw,
  Search,
  Shield,
  Smartphone,
  Sparkles,
  Swords,
  TrendingUp,
  X,
} from 'lucide-react';

export type GuidePlatform = 'pc' | 'mobile';

type GuideSectionId =
  | 'basico'
  | 'controles'
  | 'combate'
  | 'atributos'
  | 'equipamentos'
  | 'respiracoes'
  | 'missoes'
  | 'online_corps';

interface ControlBinding {
  action: string;
  pc: string;
  mobile: string;
  detail: string;
}

interface GuideCardItem {
  title: string;
  meta?: string;
  body: string;
  tip?: string;
}

interface GuideSectionMeta {
  id: GuideSectionId;
  shortLabel: string;
  title: string;
  kanji: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  keywords: string[];
}

const GUIDE_SECTIONS: GuideSectionMeta[] = [
  {
    id: 'basico',
    shortLabel: 'Conceitos Básicos',
    title: 'Conceitos Básicos & Mundo Aberto',
    kanji: '基礎',
    subtitle: 'Primeiros passos na Era Taishō, ciclo dia/noite, vilas seguras e sobrevivência.',
    icon: Compass,
    keywords: [
      'inicio',
      'basico',
      'vila',
      'okutama',
      'saburo',
      'dia',
      'noite',
      'fome',
      'vida',
      'estamina',
      'clima',
      'spawn',
      'save',
      'personagem',
    ],
  },
  {
    id: 'controles',
    shortLabel: 'Controles PC / Mobile',
    title: 'Controles Completos (PC e Celular)',
    kanji: '操作',
    subtitle: 'Todos os atalhos de teclado/mouse e gestos de toque atualizados do jogo.',
    icon: Gamepad2,
    keywords: [
      'controles',
      'teclas',
      'wasd',
      'mouse',
      'mobile',
      'celular',
      'joystick',
      'hud',
      'shift',
      'camera',
      'atalhos',
      'roda',
      'radial',
    ],
  },
  {
    id: 'combate',
    shortLabel: 'Combate & Postura',
    title: 'Combate, Aparagem, Postura & Execuções',
    kanji: '剣戟',
    subtitle: 'Domine combos leves/pesados, bloqueio, parry perfeito, riposte e decapitação.',
    icon: Swords,
    keywords: [
      'combate',
      'combo',
      'ataque',
      'leve',
      'pesado',
      'parry',
      'aparar',
      'bloquear',
      'defesa',
      'postura',
      'guarda',
      'quebra',
      'rolar',
      'esquiva',
      'execucao',
      'riposte',
      'bainha',
    ],
  },
  {
    id: 'atributos',
    shortLabel: 'Atributos & Treino',
    title: '9 Atributos, Poder Geral & Treinamento',
    kanji: '修業',
    subtitle: 'Evolução orgânica por prática real: cada ação fortalece um atributo específico.',
    icon: TrendingUp,
    keywords: [
      'atributos',
      'exp',
      'nivel',
      'poder geral',
      'kenjutsu',
      'esgrima',
      'vitalidade',
      'estamina',
      'respiracao',
      'regeneracao',
      'defesa',
      'velocidade',
      'salto',
      'forca',
      'boneco',
      'treino',
      'exercicio',
    ],
  },
  {
    id: 'equipamentos',
    shortLabel: 'Armas, Forja & Trajes',
    title: 'Armas, Ferrarias, Trajes & Relíquias',
    kanji: '鍛冶',
    subtitle: 'Progressão de katanas, machado, lanterna, loja de roupas e lâminas raras.',
    icon: Shield,
    keywords: [
      'arma',
      'katana',
      'bambu',
      'shinai',
      'bokken',
      'ferro',
      'aco',
      'tamahagane',
      'machado',
      'lanterna',
      'onigiri',
      'roupa',
      'haori',
      'nichirin',
      'reliquia',
      'katana negra',
      'forja',
    ],
  },
  {
    id: 'respiracoes',
    shortLabel: 'Respirações',
    title: 'Respirações Elementais (Trovão, Chamas & Água)',
    kanji: '呼吸',
    subtitle: 'Desperte estilos com os Mestres, complete 5 provações e libere todas as Formas.',
    icon: Flame,
    keywords: [
      'respiracao',
      'trovao',
      'chamas',
      'agua',
      'formas',
      'mestre',
      'jigoro',
      'raiko',
      'sagiri',
      'enmei',
      'folego',
      'teleporte',
      'provacoes',
      'estilo',
    ],
  },
  {
    id: 'missoes',
    shortLabel: 'Missões & Ruínas',
    title: 'Missões, Caçada Noturna & 6 Ruínas (E–EX)',
    kanji: '任務',
    subtitle: 'Tarefas nas vilas, caça de Onis por chifres, masmorras elementais e baús.',
    icon: Sparkles,
    keywords: [
      'missoes',
      'quest',
      'saburo',
      'raizo',
      'oni',
      'chifre',
      'ruina',
      'raiko',
      'narukami',
      'emmei',
      'kagutsuchi',
      'mizuchi',
      'wadatsumi',
      'rank',
      'chefe',
      'bau',
      'mapa',
      'waypoint',
    ],
  },
  {
    id: 'online_corps',
    shortLabel: 'Seleção Final & Online',
    title: 'Seleção Final, Corpo de Caçadores & Modo Online',
    kanji: '鬼殺',
    subtitle: 'Monte Fujikasane, Corvo Kasugai, patentes até Hashira, Parties e PvP aberto.',
    icon: Globe,
    keywords: [
      'selecao final',
      'fujikasane',
      'kisatsutai',
      'corvo',
      'kasugai',
      'hashira',
      'mizunoto',
      'kinoe',
      'online',
      'servidor',
      'party',
      'grupo',
      'pvp',
      'duelo',
      'coop',
      'chat',
    ],
  },
];

const MOVEMENT_CONTROLS: ControlBinding[] = [
  {
    action: 'Andar / Mover',
    pc: 'W A S D ou Setas',
    mobile: 'Joystick Esquerdo',
    detail: 'Desloca o personagem em 360° relativo à câmera.',
  },
  {
    action: 'Girar Câmera',
    pc: 'Arrastar Mouse (ou V p/ Livre)',
    mobile: 'Deslizar no lado direito da tela',
    detail: 'No PC, pressione V para alternar entre arrasto e câmera livre.',
  },
  {
    action: 'Zoom da Câmera',
    pc: 'Roda do Mouse (Scroll)',
    mobile: 'Escala no Editor HUD',
    detail: 'Aproxima ou afasta a câmera em terceira pessoa.',
  },
  {
    action: 'Correr (Alternar)',
    pc: 'C',
    mobile: 'Botão CORRER',
    detail: 'Aumenta a velocidade gastando estamina e evolui o atributo Velocidade.',
  },
  {
    action: 'Pular',
    pc: 'Espaço',
    mobile: 'Botão PULAR',
    detail: 'Salta obstáculos e permite executar ataques aéreos.',
  },
  {
    action: 'Shift-Lock / Travar Mira',
    pc: 'Shift (Shift-Lock) · Tab (Mira)',
    mobile: 'MIRA: Toque = Travar · Segurar = Shift-Lock',
    detail: 'Alinha as costas do personagem à câmera ou foca automaticamente no Oni mais próximo.',
  },
];

const COMBAT_CONTROLS: ControlBinding[] = [
  {
    action: 'Golpe Leve (Combo 4 hits)',
    pc: 'Clique Esq. ou J',
    mobile: 'Toque em LEVE / CORTAR / SOCAR',
    detail: 'Encadeia até 4 golpes consecutivos ou corta árvores com o Machado.',
  },
  {
    action: 'Golpe Pesado',
    pc: 'U',
    mobile: 'Botão PESADO',
    detail: 'Ataque carregado com alto dano de postura e curto tempo de recarga.',
  },
  {
    action: 'Bloquear / Guarda',
    pc: 'Segurar Z ou Clique Dir.',
    mobile: 'Botão DEFESA (alterna guarda)',
    detail: 'Reduz o dano recebido usando estamina e fortalece o atributo Defesa.',
  },
  {
    action: 'Aparar (Parry Perfeito)',
    pc: 'G',
    mobile: 'Botão APARAR',
    detail: 'Acionado no momento exato do impacto, anula o golpe e abre janela de Crítico.',
  },
  {
    action: 'Rolar / Esquivar (ou Trovão)',
    pc: 'X',
    mobile: 'Botão ROLAR / ⚡ TROVÃO',
    detail: 'Esquiva com invencibilidade curta; com Respiração do Trovão vira Teleporte Relâmpago.',
  },
  {
    action: 'Sacar / Guardar na Bainha',
    pc: 'B',
    mobile: 'Botão SACAR / BAINHA',
    detail: 'Embainha ou saca a katana; atacar embainhado faz saque rápido.',
  },
];

const WORLD_CONTROLS: ControlBinding[] = [
  {
    action: 'Concentrar Fôlego (Respiração)',
    pc: 'Segurar R',
    mobile: 'Segurar FÔLEGO',
    detail: 'Enche a barra de Respiração, regenera estamina mais rápido e dá EXP de Respiração.',
  },
  {
    action: 'Usar Formas Elementais',
    pc: 'Teclas 1 a 0 (ou Q p/ Gaveta)',
    mobile: 'Segurar botão de Ataque (Roda Radial)',
    detail: 'Dispara as técnicas desbloqueadas do estilo de Respiração ativo.',
  },
  {
    action: 'Interagir / Executar Oni / Portões',
    pc: 'F',
    mobile: 'Botão contextual INTERAGIR / EXECUTAR',
    detail: 'Fala com NPCs, abre lojas e baús, usa bonecos de treino, abre portões e executa Onis caídos.',
  },
  {
    action: 'Exercício Físico',
    pc: 'E',
    mobile: 'Botão TREINO',
    detail: 'Faz séries físicas no lugar para ganhar EXP de Força, Vitalidade e Estamina.',
  },
  {
    action: 'Usar Consumível (Onigiri / Tônico)',
    pc: 'Barra rápida inferior esquerda',
    mobile: 'Botão ITEM (Onigiri / Tônico)',
    detail: 'Restaura fome, vida ou vigor instantaneamente em campo.',
  },
  {
    action: 'Lanterna & Corvo Kasugai',
    pc: 'L (Lanterna) · Y (Corvo)',
    mobile: 'Botões na barra superior do mundo',
    detail: 'Ilumina a floresta noturna ou chama o Corvo após concluir a Seleção Final.',
  },
  {
    action: 'Atalhos de Menus',
    pc: 'M Missões · I Inventário · K Habilidades · N Mapa · H Crônicas · Esc Fechar',
    mobile: 'Barra superior do mundo (Missões, Inventário, Habilidades, Mapa)',
    detail: 'Acesso imediato ao mapa interativo, progresso de missões e equipamentos.',
  },
];

const BASIC_CARDS: GuideCardItem[] = [
  {
    title: 'Zonas Seguras & 5 Vilas Interligadas',
    meta: 'Okutama · Asakusa · Kiri · Hinokami · Nishijin',
    body: 'Você desperta na Vila Okutama, uma zona segura protegida contra Onis selvagens e contra ataques PvP no modo online. Estradas de terra e trilhas de montanha ligam todas as vilas, cada uma com ferreiros, tendas de onigiri, compradores de chifres e guardiões de retorno (spawn).',
    tip: 'Fale com o Guardião de Retorno de qualquer vila usando Interagir para definir lá o seu ponto de renascimento.',
  },
  {
    title: 'Ciclo Dia & Noite + Clima Dinâmico',
    meta: 'Dia Solar · Noite de Caça · Chuva e Neblina',
    body: 'Durante o Dia Solar a floresta é mais segura para coletar recursos, viajar até mestres e explorar; a luz do sol queima Onis expostos ao ar livre. Ao cair da Noite, Onis selvagens patrulham a floresta aberta — leve sua Lanterna de Caçador e atenção redobrada.',
    tip: 'Acompanhe o relógio no canto superior direito para saber exatamente quanto tempo resta até o amanhecer ou o anoitecer.',
  },
  {
    title: 'Barras Vitais: PV, Estamina, Fôlego e Fome',
    meta: 'Sobrevivência · Regeneração',
    body: 'Seu PV mostra uma trilha dourada de dano recente. A Estamina alimenta corridas, saltos, esquivas e bloqueios — se chegar a zero, você fica Exausto por alguns instantes. A Fome diminui gradualmente com o esforço: abaixo de 30%, sua regeneração natural cai 75%.',
    tip: 'Coma Onigiris de Arroz em campo ou descanse na sua cama na casa de Vila Okutama para restaurar 100% de PV e Fome.',
  },
  {
    title: 'Sua Primeira Missão: Lenhador Saburo',
    meta: 'Vila Okutama · +75 Mon · +3.500 EXP Força',
    body: 'Logo ao sair da casa inicial em Okutama, procure Saburo (marcado com um cristal dourado acima da cabeça). Ele entrega gratuitamente o Machado de Lenhador para você derrubar 4 carvalhos nos arredores e paga 75 Mon e 3.500 EXP ao retornar.',
    tip: 'Use as primeiras moedas para comprar a Katana de Bambu (Shinai) na ferraria e destravar o treino contínuo no Boneco da Vila.',
  },
];

const COMBAT_CARDS: GuideCardItem[] = [
  {
    title: 'Combos Leves, Pesados, Corrida e Salto',
    meta: '4 golpes em sequência · Ataques contextuais',
    body: 'Pressionar o ataque leve em ritmo encadeia até 4 golpes com animações distintas. Atacar enquanto corre dispara uma estocada de avanço, e atacar no ar executa um golpe descendente. O Golpe Pesado consome mais estamina, possui curta recarga e causa grande dano à postura inimiga.',
  },
  {
    title: 'Bloqueio, Aparagem (Parry) & Crítico (Riposte)',
    meta: 'Timing preciso · Quebra de Guarda',
    body: 'Manter a Guarda reduz drasticamente o dano recebido, mas consome estamina a cada impacto — se acabar, ocorre Quebra de Guarda e você fica vulnerável. Já a Aparagem acionada no instante exato em que o golpe inimigo conecta anula o dano, atordoa o atacante e libera um Contra-Ataque Crítico devastador.',
  },
  {
    title: 'Rolamento Evasivo & Teleporte do Trovão',
    meta: 'Invencibilidade curta · Posicionamento',
    body: 'O rolamento concede uma janela breve de invencibilidade (i-frames) para atravessar investidas amplas de Onis e chefes. Quando o estilo ativo for a Respiração do Trovão, o comando de rolamento se transforma em um Teleporte Relâmpago instantâneo.',
  },
  {
    title: 'Postura Inimiga & Execução Cinematográfica',
    meta: 'Decapitação · Alvo Travado',
    body: 'Cada golpe, golpe pesado e aparagem preenche a barra de postura do Oni. Ao derrubá-lo, aproxime-se e pressione Interagir (F no PC ou botão EXECUTAR no Mobile) para finalizar o demônio em um golpe decisivo. Use Travar Mira para manter o inimigo sempre centralizado.',
  },
];

const ATTRIBUTES_LIST: Array<{ name: string; effect: string; howToTrain: string }> = [
  {
    name: 'Esgrima (Kenjutsu)',
    effect: 'Aumenta o dano base e a eficiência de todos os golpes de katana.',
    howToTrain: 'Treine no Boneco da Vila com katana equipada ou enfrente Onis com espada.',
  },
  {
    name: 'Vitalidade',
    effect: 'Amplia seus Pontos de Vida (PV) máximos para resistir combates longos.',
    howToTrain: 'Evolui ao receber/resistir combate real, concluir missões e fazer exercícios físicos.',
  },
  {
    name: 'Estamina',
    effect: 'Aumenta o limite de energia para atacar, correr, bloquear e rolar sem ficar Exausto.',
    howToTrain: 'Evolui correndo, esquivando, treinando no boneco e praticando exercícios.',
  },
  {
    name: 'Respiração',
    effect: 'Enche o Fôlego mais rápido, reduz custo das Formas e amplia o poder elemental.',
    howToTrain: 'Segure R (PC) ou FÔLEGO (Mobile) para concentrar vapor respiratório e use Formas.',
  },
  {
    name: 'Regeneração',
    effect: 'Acelera a recuperação passiva de PV e o ritmo de recuperação de fôlego.',
    howToTrain: 'Evolui recuperando vida fora de combate e mantendo a Fome acima de 30%.',
  },
  {
    name: 'Defesa',
    effect: 'Reduz dano recebido e diminui a estamina drenada ao defender ataques.',
    howToTrain: 'Evolui bloqueando ataques de Onis/rivais e acertando Aparagens (Parry).',
  },
  {
    name: 'Velocidade',
    effect: 'Aumenta a velocidade de deslocamento a pé e em corrida pelo mapa.',
    howToTrain: 'Evolui naturalmente ao caminhar e correr longas distâncias pelo mundo aberto.',
  },
  {
    name: 'Salto',
    effect: 'Aumenta a altura e o alcance dos saltos para escalar rochas e atacar no ar.',
    howToTrain: 'Evolui ao saltar durante exploração e realizar ataques aéreos.',
  },
  {
    name: 'Força',
    effect: 'Amplia dano físico bruto com punhos, machado e impacto de golpes pesados.',
    howToTrain: 'Evolui cortando árvores com o Machado, fazendo exercícios (E / TREINO) e missões físicas.',
  },
];

const EQUIPMENT_CARDS: GuideCardItem[] = [
  {
    title: 'Progressão de Armas na Ferraria',
    meta: 'Bambu · Madeira · Ferro · Aço Tamahagane',
    body: 'Comece com a Katana de Bambu (Shinai) que concede +50% de EXP no Boneco de Treino. Conforme acumula Mon, evolua para Bokken de Madeira, Katana de Ferro e Katana de Aço Tamahagane. No menu Inventário você pode inspecionar em 3D o comprimento, padrão hamon, tsuba e trançado de cada lâmina.',
  },
  {
    title: 'Ferramentas Essenciais: Machado & Lanterna',
    meta: 'Coleta · Exploração Noturna',
    body: 'O Machado de Lenhador é obtido com Saburo na primeira missão e equipa automaticamente ao aceitar a coleta de carvalhos. A Lanterna de Caçador (85 Mon nas ferrarias) cria um halo quente de luz ao redor do personagem à noite e pode ser ligada/desligada rapidamente.',
  },
  {
    title: 'Grande Loja de Roupas & Haoris',
    meta: 'Vila Nishijin · 2 Andares · Provador 3D',
    body: 'Na Vila Nishijin, visite a Grande Loja de Roupas para experimentar trajes completos no 1º andar e Haoris exclusivos no 2º andar diretamente nos cabides, ou converse com o Mestre Alfaiate Kiyoshi no balcão.',
  },
  {
    title: 'Katana Nichirin & Relíquias Elementais',
    meta: 'Seleção Final · Drop de Ruínas (incl. 1% Katana Negra)',
    body: 'A Katana Nichirin é forjada ao concluir a Seleção Final com cor de lâmina sorteada para seu caçador. Nas Ruínas Elementais, chefes e baús podem conceder Relíquias com auras 3D e bônus passivos únicos: Katana do Trovão, Katana das Chamas, Katana das Águas (Suijin) e a lendária Katana Negra (1% de chance).',
  },
];

const BREATHING_CARDS: GuideCardItem[] = [
  {
    title: 'Como Treinar o Fôlego desde o Primeiro Minuto',
    meta: 'Segurar R (PC) · Segurar FÔLEGO (Mobile)',
    body: 'Você não precisa esperar aprender um estilo elemental para evoluir o atributo Respiração. Segure o botão de Respiração a qualquer momento para encher a barra com vapor visível no rosto do personagem — quanto maior seu nível de Respiração, mais rápidas e econômicas serão suas Formas.',
  },
  {
    title: 'Respiração do Trovão — Mestre Jigoro (Monte Raikō)',
    meta: '10 Formas · Alta Velocidade · Teleporte em X / ROLAR',
    body: 'Suba até o cume do Monte Raikō para encontrar o Mestre Jigoro. Após pagar a taxa de admissão (Mon + Chifres de Oni) e superar as 5 provações, você domina golpes relâmpago de avanço fulminante e substitui o rolamento comum por um Teleporte Elétrico.',
  },
  {
    title: 'Respiração das Chamas — Mansão das Chamas (Enmei-tei)',
    meta: '9 Formas · Explosão Frontal · Alto Dano de Postura',
    body: 'Na Mansão das Chamas, o Mestre ensina cortes incendiários de grande alcance e impacto contínuo. Ideal para romper a postura de Onis resistentes e limpar grupos dentro das Ruínas.',
  },
  {
    title: 'Respiração da Água — Casa Tradicional da Água (Monte Sagiri)',
    meta: '10 Formas · Fluxo Contínuo · Defesa & Controle',
    body: 'No Monte Sagiri, o Mestre da Água ensina técnicas fluidas com amplo arco defensivo, contra-ataques suaves e excelente sustentabilidade em duelos prolongados.',
  },
];

const MISSIONS_CARDS: GuideCardItem[] = [
  {
    title: 'Missões de Vila & Repetição Automática',
    meta: 'Saburo (Okutama) · Capitão Raizo (Nishijin)',
    body: 'Além da Coleta de Lenha de Saburo em Vila Okutama, o Capitão Raizo na Vila Nishijin oferece contratos de Caçada Noturna de Onis com recompensas elevadas. No painel de Missões (M) você pode acompanhar metas, cancelar ou ativar a repetição automática.',
  },
  {
    title: 'Chifres de Oni & Economia de Mon',
    meta: '80 Mon por Chifre · Taxa de Mestres',
    body: 'Derrotar Onis na floresta noturna e em Ruínas rende Mon e Chifres de Oni. Você pode vendê-los aos Comerciantes de Chifres em qualquer vila por 80 Mon cada ou reservá-los para pagar a admissão dos Mestres de Respiração.',
  },
  {
    title: '6 Ruínas Elementais (Ranks E até EX)',
    meta: 'Raiko · Narukami · Emmei · Kagutsuchi · Mizuchi · Wadatsumi',
    body: 'Espalhadas pelo mapa existem 6 Ruínas com múltiplos níveis de dificuldade (do Rank E ao EX). Derrote os guardiões e o chefe da câmara para liberar o Baú do Tesouro (Interagir) com grandes recompensas de EXP, Mon e chance de Relíquias Elementais.',
  },
  {
    title: 'Mapa Interativo & Feixe Guia 3D (Waypoint)',
    meta: 'Tecla N (PC) · Botão Mapa (Mobile)',
    body: 'Abra o Mapa do Mundo para visualizar todas as 5 vilas, os 3 Mestres de Respiração, as 6 Ruínas e o Monte Fujikasane. Clique em qualquer ponto para ativar um Feixe Luminoso dourado no horizonte 3D que guia seu caminho em tempo real.',
  },
];

const ONLINE_CORPS_CARDS: GuideCardItem[] = [
  {
    title: 'Seleção Final — Monte Fujikasane',
    meta: '1,5 km a Leste de Vila Nishijin · Exame Oficial',
    body: 'Quando estiver preparado com katana e atributos treinados, viaje até o Monte Fujikasane e converse com as Gêmeas Guias. Sobreviva às ondas de Onis do exame para ingressar oficialmente no Corpo de Caçadores (Kisatsutai), ganhando o Uniforme Oficial, sua Katana Nichirin e o Corvo Kasugai.',
  },
  {
    title: 'Corvo Kasugai & Patentes (Mizunoto → Hashira)',
    meta: 'Tecla Y (PC) · Botão Corvo (Mobile) · Rotação 10 min',
    body: 'Chame seu Corvo Kasugai para receber ordens rotativas do quartel-general a cada 10 minutos. Cada missão concluída concede Pontos de Contribuição que promovem sua patente de Mizunoto até Kinoe e Pilar (Hashira), concedendo bônus percentuais permanentes de EXP Global.',
  },
  {
    title: 'Modo Online: Servidor Único, Vilas Seguras & PvP',
    meta: 'Vilas sem PvP · Floresta com PvP · Nocaute de 6s',
    body: 'Ao escolher Jogue Online, todos os caçadores compartilham o mesmo mundo em tempo real — incluindo movimentos, posturas, partículas de Respirações, árvores cortadas, Onis e Ruínas. As 5 vilas são santuários sem PvP; fora delas, duelos PvP são permitidos com nocaute de 6s e escudo de recuperação sem perda de itens.',
  },
  {
    title: 'Sistema de Party (Grupo), Co-op & Reconexão',
    meta: 'Sem limite de membros · Sem fogo amigo · Bônus Co-op',
    body: 'Crie ou entre em uma Party pelo painel Online para caçar em equipe: membros do mesmo grupo não causam dano entre si e ganham bônus cooperativo de EXP quando combatem juntos o mesmo Oni ou Ruína. Em caso de oscilação de rede, o cliente tenta retomar sua sessão automaticamente por até 12 segundos.',
  },
];

interface GameGuideViewProps {
  isMobileMode: boolean;
  hasCompletedTutorial: boolean;
  onRestartTutorial?: () => void;
  onClose?: () => void;
  isModal?: boolean;
}

export const GameGuideView: React.FC<GameGuideViewProps> = ({
  isMobileMode,
  hasCompletedTutorial,
  onRestartTutorial,
  onClose,
  isModal = false,
}) => {
  const [activeSection, setActiveSection] = useState<GuideSectionId>('basico');
  const [platformView, setPlatformView] = useState<GuidePlatform>(isMobileMode ? 'mobile' : 'pc');
  const [searchQuery, setSearchQuery] = useState('');

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const matchingSections = useMemo(() => {
    if (!normalizedQuery) return GUIDE_SECTIONS;
    return GUIDE_SECTIONS.filter(
      (sec) =>
        sec.title.toLowerCase().includes(normalizedQuery) ||
        sec.shortLabel.toLowerCase().includes(normalizedQuery) ||
        sec.subtitle.toLowerCase().includes(normalizedQuery) ||
        sec.keywords.some((kw) => kw.includes(normalizedQuery))
    );
  }, [normalizedQuery]);

  const currentSectionMeta =
    GUIDE_SECTIONS.find((s) => s.id === activeSection) || GUIDE_SECTIONS[0];

  const renderControlTable = (title: string, rows: ControlBinding[]) => (
    <div className="bg-[#F5EFE2] border-2 border-[#121316] shadow-[2px_2px_0_#121316] overflow-hidden">
      <div className="px-3 py-2 bg-[#1B263B] border-b-2 border-[#121316] flex items-center justify-between gap-2">
        <h3 className="font-display text-xs font-extrabold text-[#E6DCC8]">{title}</h3>
        <span className="text-[10px] font-bold text-[#C5A059] whitespace-nowrap">
          {platformView === 'pc' ? 'Teclado & Mouse' : 'Toque Mobile'}
        </span>
      </div>
      <div className="divide-y divide-[#121316]/20">
        {rows.map((row) => (
          <div
            key={row.action}
            className="px-3 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
          >
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-[#121316]">{row.action}</div>
              <p className="text-[11px] text-[#1B263B] leading-snug mt-0.5">{row.detail}</p>
            </div>
            <div className="shrink-0 sm:text-right">
              <kbd className="inline-block px-2 py-1 bg-[#121316] border border-[#C5A059] text-[#FDE68A] font-mono-tabular text-[11px] font-bold">
                {platformView === 'pc' ? row.pc : row.mobile}
              </kbd>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderCardsGrid = (cards: GuideCardItem[]) => (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {cards.map((card) => (
        <article
          key={card.title}
          className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[2px_2px_0_#121316] flex flex-col justify-between gap-2"
        >
          <div>
            <h3 className="font-display text-[13px] font-black text-[#121316] leading-snug">
              {card.title}
            </h3>
            {card.meta && (
              <div className="text-[10px] font-bold text-[#8B1E24] mt-0.5">{card.meta}</div>
            )}
            <p className="mt-2 text-xs text-[#121316]/90 leading-relaxed">{card.body}</p>
          </div>
          {card.tip && (
            <div className="pt-2 border-t border-[#121316]/20 text-[11px] font-semibold text-[#1B263B] leading-snug">
              <span className="font-black text-[#2D6A4F]">Dica: </span>
              {card.tip}
            </div>
          )}
        </article>
      ))}
    </div>
  );

  const content = (
    <div className="washi-surface woodblock-panel-gold text-[#121316] overflow-hidden flex flex-col">
      {/* Top Header Strip */}
      <div className="px-4 py-3 bg-[#121316] border-b-2 border-[#C5A059] text-[#E6DCC8] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="hanko-seal px-2 py-1 text-xs font-black shrink-0">指南</span>
          <div className="min-w-0">
            <h2 className="font-display text-base sm:text-lg font-black text-[#E6DCC8] leading-tight truncate">
              Guia do Caçador
            </h2>
            <p className="text-[11px] text-[#C5A059] font-medium truncate">
              Conceitos básicos · Controles PC e Mobile · Todas as mecânicas do jogo
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Platform Switcher */}
          <div
            role="group"
            aria-label="Selecionar controles do guia"
            className="flex items-center bg-[#1B263B] border border-[#C5A059] p-0.5"
          >
            <button
              type="button"
              onClick={() => setPlatformView('pc')}
              className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                platformView === 'pc'
                  ? 'bg-[#C5A059] text-[#121316]'
                  : 'text-[#E6DCC8]/85 hover:text-[#E6DCC8]'
              }`}
            >
              <Keyboard className="w-3.5 h-3.5 shrink-0" />
              <span>PC</span>
            </button>
            <button
              type="button"
              onClick={() => setPlatformView('mobile')}
              className={`min-h-[36px] sm:min-h-[32px] px-2.5 py-1 text-[11px] font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                platformView === 'mobile'
                  ? 'bg-[#C5A059] text-[#121316]'
                  : 'text-[#E6DCC8]/85 hover:text-[#E6DCC8]'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>Mobile</span>
            </button>
          </div>

          {onRestartTutorial && (
            <button
              type="button"
              onClick={onRestartTutorial}
              className="woodblock-btn min-h-[36px] sm:min-h-[32px] px-3 py-1 bg-[#2D6A4F] hover:bg-[#23553e] text-[#F5EFE2] text-[11px] font-extrabold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{hasCompletedTutorial ? 'Refazer Tutorial' : 'Iniciar Tutorial'}</span>
            </button>
          )}

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar Guia do Caçador"
              className="woodblock-btn min-h-[36px] min-w-[36px] sm:min-h-[32px] px-2.5 py-1 bg-[#8B1E24] hover:bg-[#a6262d] text-[#E6DCC8] text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Fechar</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar & Mobile Chapter Strip */}
      <div className="px-4 py-2.5 bg-[#E6DCC8] border-b-2 border-[#121316] flex flex-col gap-2">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-[#1B263B] absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              const nextVal = e.target.value;
              setSearchQuery(nextVal);
              const q = nextVal.trim().toLowerCase();
              if (q) {
                const firstMatch = GUIDE_SECTIONS.find(
                  (sec) =>
                    sec.title.toLowerCase().includes(q) ||
                    sec.shortLabel.toLowerCase().includes(q) ||
                    sec.subtitle.toLowerCase().includes(q) ||
                    sec.keywords.some((kw) => kw.includes(q))
                );
                if (firstMatch) setActiveSection(firstMatch.id);
              }
            }}
            placeholder="Buscar mecânica, controle, respiração, ruína ou atributo..."
            className="w-full min-h-[40px] pl-9 pr-8 py-1.5 bg-[#F5EFE2] border-2 border-[#121316] focus:border-[#8B1E24] text-xs font-semibold text-[#121316] placeholder-[#1B263B]/55 outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Limpar busca"
              className="absolute right-2 p-1 text-[#8B1E24] hover:text-[#121316] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Horizontal Chapter Bar for Mobile / Tablet */}
        <div className="flex lg:hidden items-center gap-1.5 overflow-x-auto pb-0.5">
          {matchingSections.map((sec) => {
            const Icon = sec.icon;
            const isSelected = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`min-h-[44px] px-3 py-1.5 border-2 border-[#121316] text-[11px] font-extrabold whitespace-nowrap shrink-0 flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#8B1E24] text-[#E6DCC8]'
                    : 'bg-[#F5EFE2] text-[#121316] hover:bg-[#C5A059]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{sec.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split Body: Desktop Left Index + Right Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 flex-1 min-h-0">
        {/* Desktop Sidebar Navigation */}
        <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col bg-[#DDD1B8] border-r-2 border-[#121316] p-3 gap-1.5">
          <div className="text-[10px] font-black uppercase tracking-wider text-[#1B263B] px-1 pb-1 border-b border-[#121316]/25">
            Capítulos do Manual ({matchingSections.length}/{GUIDE_SECTIONS.length})
          </div>
          {matchingSections.map((sec) => {
            const Icon = sec.icon;
            const isSelected = activeSection === sec.id;
            return (
              <button
                key={sec.id}
                type="button"
                onClick={() => setActiveSection(sec.id)}
                className={`w-full text-left px-3 py-2.5 border-2 border-[#121316] flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-[#8B1E24] text-[#E6DCC8] shadow-[2px_2px_0_#121316]'
                    : 'bg-[#F5EFE2] text-[#121316] hover:bg-[#E6DCC8]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      isSelected ? 'text-[#C5A059]' : 'text-[#8B1E24]'
                    }`}
                  />
                  <span className="text-xs font-extrabold truncate">{sec.shortLabel}</span>
                </div>
                <span
                  className={`text-[10px] font-black shrink-0 ${
                    isSelected ? 'text-[#C5A059]' : 'text-[#1B263B]/70'
                  }`}
                >
                  {sec.kanji}
                </span>
              </button>
            );
          })}
          {matchingSections.length === 0 && (
            <div className="p-3 bg-[#F5EFE2] border-2 border-[#121316] text-xs font-semibold text-[#1B263B]">
              Nenhum capítulo corresponde a &ldquo;{searchQuery}&rdquo;.
            </div>
          )}

          {/* Sidebar Quick Tip Box */}
          <div className="mt-auto pt-3">
            <div className="bg-[#1B263B] border-2 border-[#121316] p-3 text-[#E6DCC8] space-y-1.5">
              <div className="flex items-center gap-1.5 text-[11px] font-black text-[#C5A059]">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Tutorial Interativo</span>
              </div>
              <p className="text-[11px] text-[#E6DCC8]/90 leading-snug">
                Quer praticar os movimentos e a missão inicial do Lenhador Saburo diretamente no
                mundo 3D?
              </p>
              {onRestartTutorial && (
                <button
                  type="button"
                  onClick={onRestartTutorial}
                  className="woodblock-btn w-full mt-1 py-1.5 px-2 bg-[#C5A059] hover:bg-[#d8b46b] text-[#121316] text-[11px] font-black cursor-pointer"
                >
                  {hasCompletedTutorial ? 'Reativar Tutorial no Mundo' : 'Tutorial Ativo ao Entrar'}
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* Active Chapter Reading Pane */}
        <section className="lg:col-span-8 xl:col-span-9 p-4 space-y-4 overflow-y-auto">
          <div className="border-b-2 border-[#121316] pb-2.5 flex items-start justify-between gap-3">
            <div>
              <h3 className="font-display text-base sm:text-lg font-black text-[#121316]">
                {currentSectionMeta.title}
              </h3>
              <p className="text-xs text-[#1B263B] font-medium mt-0.5">
                {currentSectionMeta.subtitle}
              </p>
            </div>
            <span className="hanko-seal px-2 py-0.5 text-xs font-black shrink-0">
              {currentSectionMeta.kanji}
            </span>
          </div>

          {activeSection === 'basico' && (
            <div className="space-y-3">
              {renderCardsGrid(BASIC_CARDS)}
              <div className="bg-[#1B263B] border-2 border-[#121316] p-3.5 text-[#E6DCC8]">
                <div className="text-xs font-black text-[#C5A059] mb-1">
                  Rota Recomendada para Iniciantes
                </div>
                <p className="text-xs leading-relaxed text-[#E6DCC8]/95">
                  1. Conclua o Tutorial e a coleta de 4 carvalhos com <strong>Saburo</strong> em
                  Vila Okutama · 2. Compre a <strong>Katana de Bambu (Shinai)</strong> na ferraria
                  para ganhar +50% EXP no Boneco da Vila · 3. Compre a{' '}
                  <strong>Lanterna de Caçador</strong> e enfrente seus primeiros Onis noturnos por
                  Chifres · 4. Escolha um Mestre (Monte Raikō, Mansão das Chamas ou Monte Sagiri) e
                  desperte sua Respiração · 5. Conquiste Ruínas e passe na{' '}
                  <strong>Seleção Final</strong> no Monte Fujikasane.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'controles' && (
            <div className="space-y-3">
              <div className="bg-[#E6DCC8] border-2 border-[#121316] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#121316]">
                  Exibindo comandos para:{' '}
                  <strong className="text-[#8B1E24]">
                    {platformView === 'pc'
                      ? 'Computador (Teclado e Mouse)'
                      : 'Celular / Tablet (Controles de Toque)'}
                  </strong>
                </span>
                <span className="text-[11px] font-semibold text-[#1B263B]">
                  Você pode personalizar tamanho e posição dos botões no Editor HUD.
                </span>
              </div>
              {renderControlTable('Movimentação & Câmera', MOVEMENT_CONTROLS)}
              {renderControlTable('Combate, Defesa & Esquiva', COMBAT_CONTROLS)}
              {renderControlTable('Respiração, Interação & Menus', WORLD_CONTROLS)}
            </div>
          )}

          {activeSection === 'combate' && (
            <div className="space-y-3">
              {renderCardsGrid(COMBAT_CARDS)}
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[2px_2px_0_#121316]">
                <h4 className="font-display text-xs font-black text-[#8B1E24] mb-1">
                  Ordem de Prioridade em Lutas Difíceis
                </h4>
                <p className="text-xs text-[#121316]/90 leading-relaxed">
                  Trave a mira no Oni (
                  <strong>{platformView === 'pc' ? 'Tab' : 'toque em MIRA'}</strong>), leia o
                  telegraph de ataque para executar <strong>Aparagem</strong> (
                  <strong>{platformView === 'pc' ? 'G' : 'APARAR'}</strong>) ou{' '}
                  <strong>Rolamento</strong> (
                  <strong>{platformView === 'pc' ? 'X' : 'ROLAR'}</strong>), encaixe o{' '}
                  <strong>Crítico</strong> quando a guarda quebrar e finalize com{' '}
                  <strong>Execução</strong> (
                  <strong>{platformView === 'pc' ? 'F' : 'EXECUTAR'}</strong>) assim que o Oni
                  cair.
                </p>
              </div>
            </div>
          )}

          {activeSection === 'atributos' && (
            <div className="space-y-3">
              <div className="bg-[#E6DCC8] border-2 border-[#121316] p-3 text-xs text-[#121316] leading-relaxed">
                <strong>Progressão por Prática Real:</strong> Cada atributo sobe de nível conforme
                você realiza sua ação no mundo 3D. A soma de todos eles compõe seu{' '}
                <strong>Poder Geral</strong> e sua patente de caçador.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {ATTRIBUTES_LIST.map((attr) => (
                  <div
                    key={attr.name}
                    className="bg-[#F5EFE2] border-2 border-[#121316] p-3 shadow-[2px_2px_0_#121316] space-y-1"
                  >
                    <h4 className="font-display text-xs font-black text-[#8B1E24]">{attr.name}</h4>
                    <p className="text-[11px] font-semibold text-[#121316] leading-snug">
                      {attr.effect}
                    </p>
                    <p className="text-[11px] text-[#1B263B] leading-snug pt-1 border-t border-[#121316]/15">
                      <strong>Como treinar:</strong> {attr.howToTrain}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeSection === 'equipamentos' && renderCardsGrid(EQUIPMENT_CARDS)}

          {activeSection === 'respiracoes' && (
            <div className="space-y-3">
              {renderCardsGrid(BREATHING_CARDS)}
              <div className="bg-[#F5EFE2] border-2 border-[#121316] p-3.5 shadow-[2px_2px_0_#121316] space-y-1">
                <h4 className="font-display text-xs font-black text-[#8B1E24]">
                  Como Ativar Formas em Combate ({platformView === 'pc' ? 'PC' : 'Mobile'})
                </h4>
                <p className="text-xs text-[#121316]/90 leading-relaxed">
                  {platformView === 'pc'
                    ? 'Carregue o Fôlego segurando R e pressione as teclas 1 a 0 para disparar cada Forma desbloqueada, ou abra a gaveta de Respirações com Q. Você pode alternar entre múltiplos estilos aprendidos na aba Respiração do Menu Principal.'
                    : 'Carregue o Fôlego segurando o botão FÔLEGO. Depois, segure o botão de Ataque (LEVE) por um instante para abrir a Roda Radial Elemental e arraste o dedo até o número da Forma desejada, soltando para executar.'}
                </p>
              </div>
            </div>
          )}

          {activeSection === 'missoes' && renderCardsGrid(MISSIONS_CARDS)}

          {activeSection === 'online_corps' && renderCardsGrid(ONLINE_CORPS_CARDS)}
        </section>
      </div>
    </div>
  );

  if (isModal) {
    return (
      <div
        data-ui-modal="true"
        className="fixed inset-0 z-[120] bg-[#0B0C10]/82 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4"
        onClick={(e) => {
          if (e.target === e.currentTarget && onClose) onClose();
        }}
      >
        <div className="w-full max-w-[960px] max-h-[92vh] flex flex-col overflow-hidden">
          {content}
        </div>
      </div>
    );
  }

  return content;
};

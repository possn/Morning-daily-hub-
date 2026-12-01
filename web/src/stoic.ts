// Uma frase estoica por dia. Traduções livres para português, com a referência da obra original
// (Marco Aurélio, «Meditações», livro.secção; Séneca, «Cartas a Lucílio», carta.parágrafo;
// Epicteto, «Enquiridião» capítulo e «Discursos» livro.capítulo.parágrafo).
export type Quote = { text: string; author: string; source: string };

const MA = "Marco Aurélio";
const SE = "Séneca";
const EP = "Epicteto";

export const QUOTES: Quote[] = [
  { text: "Ao amanhecer, diz a ti mesmo: hoje vou encontrar gente intrometida, ingrata, arrogante, desleal, invejosa. Nada disso me pode fazer mal.", author: MA, source: "Meditações, 2.1" },
  { text: "Concentra-te a cada hora em fazer bem o que tens entre mãos, com dignidade, afeto, liberdade e justiça.", author: MA, source: "Meditações, 2.5" },
  { text: "Podes deixar a vida a qualquer momento: deixa que isso guie o que fazes, dizes e pensas.", author: MA, source: "Meditações, 2.11" },
  { text: "Ninguém perde outra vida senão a que vive, nem vive outra senão a que perde. O presente é igual para todos.", author: MA, source: "Meditações, 2.14" },
  { text: "Não gastes o que te resta da vida a pensar nos outros, a não ser que seja para o bem comum.", author: MA, source: "Meditações, 3.4" },
  { text: "Cada um vive apenas o presente, este instante breve; o resto ou já foi vivido ou é incerto.", author: MA, source: "Meditações, 3.10" },
  { text: "Em lugar nenhum o homem se retira com mais sossego do que na sua própria alma.", author: MA, source: "Meditações, 4.3" },
  { text: "As coisas não tocam a alma; as perturbações nascem apenas da opinião que temos dentro.", author: MA, source: "Meditações, 4.3" },
  { text: "Tira a opinião e tiraste o «fui prejudicado»; tira o «fui prejudicado» e o dano desaparece.", author: MA, source: "Meditações, 4.7" },
  { text: "Não vivas como se fosses viver dez mil anos. Enquanto vives, enquanto podes, sê bom.", author: MA, source: "Meditações, 4.17" },
  { text: "Faz poucas coisas, se queres estar tranquilo; melhor ainda, faz o necessário, e como deve ser feito.", author: MA, source: "Meditações, 4.24" },
  { text: "Sê como o promontório contra o qual as ondas rebentam sem cessar: ele mantém-se firme e a água acalma à sua volta.", author: MA, source: "Meditações, 4.49" },
  { text: "De manhã, quando custa levantar, lembra-te: levanto-me para fazer o trabalho de um ser humano.", author: MA, source: "Meditações, 5.1" },
  { text: "Faz o bem e segue em frente, como a videira que volta a dar uvas na estação certa.", author: MA, source: "Meditações, 5.6" },
  { text: "Não desanimes se nem sempre consegues agir segundo os teus princípios. Quando caíres, volta a eles.", author: MA, source: "Meditações, 5.9" },
  { text: "A alma toma a cor dos pensamentos habituais.", author: MA, source: "Meditações, 5.16" },
  { text: "O que impede a ação faz avançar a ação. O que está no caminho torna-se o caminho.", author: MA, source: "Meditações, 5.20" },
  { text: "Não importa se tens frio ou calor, sono ou descanso, enquanto cumpres o teu dever.", author: MA, source: "Meditações, 6.2" },
  { text: "A melhor vingança é não te tornares igual a quem te fez mal.", author: MA, source: "Meditações, 6.6" },
  { text: "Se algo te parece difícil, não penses que é impossível; se é possível a um ser humano, também está ao teu alcance.", author: MA, source: "Meditações, 6.19" },
  { text: "Se alguém me mostrar que penso ou ajo mal, mudarei de bom grado. Procuro a verdade, que nunca fez mal a ninguém.", author: MA, source: "Meditações, 6.21" },
  { text: "Mantém-te simples, bom, íntegro, sério, sem afetação, amigo da justiça, benevolente, afetuoso e firme no dever.", author: MA, source: "Meditações, 6.30" },
  { text: "Não te inquiete o futuro: chegarás a ele, se for preciso, com a mesma razão que agora usas para o presente.", author: MA, source: "Meditações, 7.8" },
  { text: "É próprio do ser humano amar até quem tropeça.", author: MA, source: "Meditações, 7.22" },
  { text: "Olha para dentro. Dentro está a fonte do bem, que pode jorrar sempre, se cavares sempre.", author: MA, source: "Meditações, 7.59" },
  { text: "A perfeição do carácter é viver cada dia como se fosse o último, sem agitação, sem torpor, sem fingimento.", author: MA, source: "Meditações, 7.69" },
  { text: "Antes de cada ação, pergunta: o que significa isto para mim? Vou arrepender-me?", author: MA, source: "Meditações, 8.2" },
  { text: "Primeiro, não te perturbes. Depois, olha para a tarefa como ela é, e fá-la.", author: MA, source: "Meditações, 8.5" },
  { text: "Não deixes que a imagem da vida inteira te esmague. Pergunta só, diante de cada coisa: o que há aqui de insuportável?", author: MA, source: "Meditações, 8.36" },
  { text: "Se te afliges por algo exterior, não é isso que te perturba, mas o teu juízo sobre isso; e esse juízo podes apagá-lo já.", author: MA, source: "Meditações, 8.47" },
  { text: "Os homens existem uns para os outros: ensina-os ou suporta-os.", author: MA, source: "Meditações, 8.59" },
  { text: "Basta o juízo presente, se for verdadeiro; a ação presente, se servir o bem comum; a disposição presente, se aceitar o que acontece.", author: MA, source: "Meditações, 9.6" },
  { text: "Não percas mais tempo a discutir como deve ser um homem bom. Sê um.", author: MA, source: "Meditações, 10.16" },
  { text: "Espanta-me: cada um ama-se mais do que aos outros, mas dá mais valor à opinião dos outros sobre si do que à sua.", author: MA, source: "Meditações, 12.4" },
  { text: "Que ridículo e estranho é quem se surpreende com o que acontece na vida.", author: MA, source: "Meditações, 12.13" },
  { text: "Lembra-te de há quanto tempo adias estas coisas, e de quantas vezes os deuses te deram prazos que não aproveitaste.", author: MA, source: "Meditações, 2.4" },
  { text: "Deves manter-te direito, não ser mantido direito.", author: MA, source: "Meditações, 3.5" },
  { text: "Quanto tempo ganha quem não olha para o que o vizinho diz, faz ou pensa, mas só para o que ele próprio faz.", author: MA, source: "Meditações, 4.18" },
  { text: "Quando quiseres alegrar-te, pensa nas qualidades dos que vivem contigo.", author: MA, source: "Meditações, 6.48" },
  { text: "Não penses tanto no que te falta como no que tens; e, do que tens, escolhe o melhor e lembra-te de como o desejarias se não o tivesses.", author: MA, source: "Meditações, 7.27" },
  { text: "É próprio de um rei fazer o bem e ouvir falar mal de si.", author: MA, source: "Meditações, 7.36" },
  { text: "É ridículo não fugir da própria maldade, que é possível, e tentar fugir da dos outros, que é impossível.", author: MA, source: "Meditações, 7.71" },
  { text: "A mente livre de paixões é uma cidadela: o homem não tem refúgio mais seguro.", author: MA, source: "Meditações, 8.48" },
  { text: "Quando te ofender a falta de vergonha de alguém, pergunta: é possível não haver desavergonhados no mundo? Não é. Então não peças o impossível.", author: MA, source: "Meditações, 9.42" },
  { text: "Se não é correto, não o faças; se não é verdade, não o digas.", author: MA, source: "Meditações, 12.17" },

  { text: "Reivindica-te para ti mesmo. Recolhe e guarda o tempo que até agora te era tirado ou te escapava.", author: SE, source: "Cartas a Lucílio, 1.1" },
  { text: "Enquanto adiamos, a vida passa.", author: SE, source: "Cartas a Lucílio, 1.3" },
  { text: "Quem está em todo o lado não está em lado nenhum.", author: SE, source: "Cartas a Lucílio, 2.2" },
  { text: "Não é pobre quem tem pouco, mas quem deseja mais.", author: SE, source: "Cartas a Lucílio, 2.6" },
  { text: "Pensa muito antes de aceitar alguém como amigo; mas, decidido, acolhe-o de todo o coração.", author: SE, source: "Cartas a Lucílio, 3.2" },
  { text: "Aprendemos enquanto ensinamos.", author: SE, source: "Cartas a Lucílio, 7.8" },
  { text: "Se queres ser amado, ama.", author: SE, source: "Cartas a Lucílio, 9.6" },
  { text: "Sofremos mais vezes na imaginação do que na realidade.", author: SE, source: "Cartas a Lucílio, 13.4" },
  { text: "Se viveres segundo a natureza, nunca serás pobre; segundo a opinião, nunca serás rico.", author: SE, source: "Cartas a Lucílio, 16.7" },
  { text: "A filosofia ensina a agir, não a falar.", author: SE, source: "Cartas a Lucílio, 20.2" },
  { text: "Morremos todos os dias: todos os dias nos é tirada uma parte da vida.", author: SE, source: "Cartas a Lucílio, 24.20" },
  { text: "Precisas de mudar de alma, não de céu.", author: SE, source: "Cartas a Lucílio, 28.1" },
  { text: "Quando não se sabe para que porto se navega, nenhum vento é favorável.", author: SE, source: "Cartas a Lucílio, 71.3" },
  { text: "Deve aprender-se enquanto não se sabe; e, se acreditarmos no provérbio, enquanto se vive.", author: SE, source: "Cartas a Lucílio, 76.3" },
  { text: "Sofre mais do que o necessário quem sofre antes do necessário.", author: SE, source: "Cartas a Lucílio, 98.8" },
  { text: "O destino conduz quem o aceita e arrasta quem lhe resiste.", author: SE, source: "Cartas a Lucílio, 107.11" },
  { text: "Não é que tenhamos pouco tempo; é que perdemos muito.", author: SE, source: "Sobre a brevidade da vida, 1.3" },
  { text: "O maior obstáculo à vida é a espera: depende do amanhã e perde o hoje.", author: SE, source: "Sobre a brevidade da vida, 9.1" },
  { text: "O maior remédio para a ira é a demora.", author: SE, source: "Sobre a ira, 2.29" },
  { text: "O fogo prova o ouro; a adversidade, os homens fortes.", author: SE, source: "Sobre a providência, 5.10" },
  { text: "Escolhe alguém que admires e vive como se ele te visse.", author: SE, source: "Cartas a Lucílio, 11.8" },
  { text: "Ninguém pode viver feliz, nem sequer de forma suportável, sem procurar a sabedoria.", author: SE, source: "Cartas a Lucílio, 16.1" },
  { text: "Reserva alguns dias para te contentares com pouco e com o mais simples, e pergunta: era isto que eu temia?", author: SE, source: "Cartas a Lucílio, 18.5" },
  { text: "A verdadeira alegria é coisa séria.", author: SE, source: "Cartas a Lucílio, 23.4" },
  { text: "Todos os dias pede contas a ti mesmo: que mal curaste hoje? Que defeito combateste? Em que és melhor?", author: SE, source: "Sobre a ira, 3.36" },

  { text: "Há coisas que dependem de nós e outras que não dependem. Começa sempre por distinguir umas das outras.", author: EP, source: "Enquiridião, 1" },
  { text: "Não são as coisas que perturbam as pessoas, mas os juízos que fazem sobre as coisas.", author: EP, source: "Enquiridião, 5" },
  { text: "Não queiras que as coisas aconteçam como queres; quer que aconteçam como acontecem, e viverás sereno.", author: EP, source: "Enquiridião, 8" },
  { text: "Nunca digas de coisa alguma «perdi-a», mas «devolvi-a».", author: EP, source: "Enquiridião, 11" },
  { text: "Se queres progredir, aceita parecer tolo e ignorante nas coisas exteriores.", author: EP, source: "Enquiridião, 13" },
  { text: "És ator numa peça escolhida por outro. O teu papel é representar bem o papel que te foi dado.", author: EP, source: "Enquiridião, 17" },
  { text: "Não é quem te insulta ou agride que te ofende, mas o teu juízo de que isso é uma ofensa.", author: EP, source: "Enquiridião, 20" },
  { text: "Que o silêncio seja a regra; diz só o necessário, e em poucas palavras.", author: EP, source: "Enquiridião, 33" },
  { text: "Tudo tem duas asas: por uma pode levar-se, pela outra não. Pega nas coisas pela asa que se deixa levar.", author: EP, source: "Enquiridião, 43" },
  { text: "Não te digas filósofo nem fales de princípios entre leigos: mostra-os no que fazes.", author: EP, source: "Enquiridião, 46" },
  { text: "Até quando vais adiar exigir de ti o melhor?", author: EP, source: "Enquiridião, 51" },
  { text: "Tenho de morrer. Mas tenho de morrer a gemer?", author: EP, source: "Discursos, 1.1.22" },
  { text: "Nada de grande nasce de repente, nem sequer um cacho de uvas ou um figo.", author: EP, source: "Discursos, 1.15.7" },
  { text: "É impossível alguém aprender o que julga já saber.", author: EP, source: "Discursos, 2.17.1" },
  { text: "Todo o hábito e toda a capacidade se mantêm e crescem pelas ações correspondentes.", author: EP, source: "Discursos, 2.18.1" },
  { text: "Primeiro diz a ti mesmo o que queres ser; depois faz o que tens de fazer.", author: EP, source: "Discursos, 3.23.1" },
  { text: "A doença é um impedimento do corpo, não da vontade, a menos que a vontade o queira.", author: EP, source: "Enquiridião, 9" },
  { text: "Alguém se lava depressa? Não digas que se lava mal, mas depressa. Antes de conheceres a razão, como sabes que faz mal?", author: EP, source: "Enquiridião, 45" },
  { text: "Sinal de progresso: não censura ninguém, não elogia ninguém, não culpa ninguém.", author: EP, source: "Enquiridião, 48" },
  { text: "O que decidiste, mantém-no como uma lei que seria errado quebrar.", author: EP, source: "Enquiridião, 50" },
  { text: "Guia-me, ó Zeus, e tu, Destino, para onde me ordenastes. Seguirei sem hesitar; e, se não quiser, seguirei na mesma.", author: "Cleantes", source: "citado por Epicteto, Enquiridião, 53" },
  { text: "Não é possível ser impecável; mas é possível esforçar-se sempre por não errar.", author: EP, source: "Discursos, 4.12.19" },

  { text: "Se fizeres algo bom com esforço, o esforço passa e o bem fica; se fizeres algo vergonhoso com prazer, o prazer passa e a vergonha fica.", author: "Musónio Rufo", source: "Fragmento 51" },
  { text: "Temos dois ouvidos e uma só boca para ouvirmos mais e falarmos menos.", author: "Zenão de Cítio", source: "Diógenes Laércio, Vidas, 7.23" },
];

/** A frase do dia: muda à meia-noite e percorre a lista toda antes de repetir, alternando autores. */
export function quoteOfDay(date: string): Quote {
  const day = Math.floor(Date.parse(`${date}T12:00:00Z`) / 864e5);
  const n = QUOTES.length;
  // Passo primo com n: visita todas as frases, saltando entre autores.
  let step = 37;
  while (gcd(step, n) !== 1) step++;
  return QUOTES[(((day * step) % n) + n) % n];
}

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

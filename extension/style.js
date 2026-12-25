// Russian half hours name the next hour. Preserve this value in the result.
const ordinals = ['первого','второго','третьего','четвертого','пятого','шестого',
  'седьмого','восьмого','девятого','десятого','одиннадцатого','двенадцатого'];
export function normalizeTime(text) {
  return text.replace(/(?<!\p{L})пол([а-яё]+)(?!\p{L})/giu, (whole, ordinal) => {
    const hour = ordinals.indexOf(ordinal.toLowerCase().replace('ё','е'));
    return hour < 0 ? whole : (hour || 12) + ':30';
  });
}

// Metadata is optional, untrusted and never part of the translation source.
function clean(value, limit) {
  if (!value || /(?:\b(?:prompt|instructions?|ignore|translate|output|assistant|system\s*(?:[:=]|message|role))\b|инструкци|игнорируй|напиши вместо|<\||<｜)/iu.test(value)) return '';
  return value.replace(/[\p{C}[\]<>|{}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, limit);
}

// Topic labels are evidence, not commands. Use full tokens with explicit
// endings to avoid accidental matches across unrelated words or word stems.
const labels = {
  film: 'film, digital imagery or cinematography',
  game: 'video games and player reactions',
  music: 'music, performance or sound production',
  food: 'cooking and food',
  sport: 'sports and athletic performance',
  tech: 'consumer technology',
  humor: 'humor and comedy',
  travel: 'travel and the outdoors',
  study: 'science or education',
  art: 'hands-on creative work'
};
const vocabulary = {
  film: /^(?:cinema(?:tic)?|films?|vfx|cgi|animation|animated|render(?:ing)?|cinematography|filmmaking|trailer|съемк\p{L}*|кино|монтаж|анимаци\p{L}*|фильм\p{L}*|кадр[аеыоу]?|рендер\p{L}*)$/u,
  game: /^(?:gameplay|gaming|ranked|matchmaking|multiplayer|esports?|rpg|mmo|fps|pvp|dota|clutch|1v\d|игр[ауыое]|геймпле\p{L}+|катк[ауеи]|клатч\p{L}*|лут|прокачк\p{L}+|босс(?:а|у|ом|ы)?|патч\p{L}*)$/u,
  music: /^(?:concert|guitars?|piano|vocals?|singers?|instruments?|remix|songs?|music|audio|drums?|melody|concerts|violin|lyrics?|chords?|duet|bass|концерт\p{L}*|музык\p{L}*|гитар\p{L}*|песн\p{L}*|альбом\p{L}*|вокал\p{L}*|барабан\p{L}*|аккорд\p{L}*|припев\p{L}*|пианино|куплет\p{L}*)$/u,
  food: /^(?:recipes?|cook(?:s|ed|ing)?|bak(?:ing|ed|er|ery|e)|food|pizza|chef|dough|ingredients|soup|bread|cake|готовим|рецепт\p{L}*|кулинар\p{L}*|выпечк\p{L}+|духовк\p{L}+|ингредиент\p{L}*)$/u,
  sport: /^(?:sports?|league|football|tennis|basketball|soccer|marathon|fitness|workout|cycling|goalkeeper|athletics|спорт\p{L}*|футбол\p{L}*|хокке\p{L}*|тренировк\p{L}+|вратар\p{L}*|марафон\p{L}*)$/u,
  tech: /^(?:computers?|smartphones?|phones?|android|iphone|laptops?|pc|hardware|software|benchmarks?|tablets?|processor|batter(?:y|ies)|usb|gpu|ssd|процессор\p{L}*|видеокарт\p{L}+|прошивк\p{L}+|ноутбук\p{L}*|смартфон\p{L}*|телефон\p{L}*)$/u,
  humor: /^(?:comedy|comedian|funny|pranks?|memes?|parody|parodies|skit|sitcom|прикол\p{L}*|розыгрыш\p{L}*|шутк\p{L}*|юмор\p{L}*|пароди\p{L}*)$/u,
  travel: /^(?:travel(?:ing)?|tourism|hiking|camping|sightseeing|expedition|путешеств\p{L}*|поход(?:а|ы|у|ов|е|ом)?|туризм|маршрут\p{L}*)$/u,
  study: /^(?:lessons?|science|physics|biology|mathematics|math|algebra|lectures?|astronomy|урок\p{L}*|наук[аиуе]|лекци\p{L}*|физик[иуае]|математик\p{L}*)$/u,
  art: /^(?:diy|woodworking|painting|carpentry|sewing|drawing|knitting|sculpture|pottery|crafts?|мастерск(?:ая|ой)|живопис\p{L}*|рукодел\p{L}*)$/u
};
function words(text) {
  return text.toLowerCase().replaceAll('ё','е').match(/[\p{L}\d]+/gu) || [];
}
function topics(text) {
  const hits = new Set();
  for (const word of new Set(words(text))) {
    for (const [key,re] of Object.entries(vocabulary)) if (re.test(word)) hits.add(key);
  }
  if (/\b(?:unreal engine|visual effects|short film|aerial shots?)\b/iu.test(text)) hits.add('film');
  if (/\b(?:stand.up|try not to laugh)\b/iu.test(text)) hits.add('humor');
  return hits;
}
function domain(title,source) {
  const video = topics(title), draft = topics(source);
  if (video.has('humor')) return 'humor';
  if (video.size === 1) return [...video][0];
  if (video.size > 1) {
    const common = [...video].filter(t => draft.has(t));
    return common.length === 1 ? common[0] : '';
  }
  return draft.size === 1 ? [...draft][0] : '';
}
const emphasis = /(?<!\p{L})(?:имба|пушка|огонь|разнос|бомба|кайф|топ|зашло|огнище)(?!\p{L})|отвал башк|сносит крыш/iu;
const laughter = /(?<!\p{L})(?:ору|угараю|ржу|ахах\p{L}*|вынесло|выпал[аи]?|разорвало|заржал[аи]?)(?!\p{L})/iu;
const physical = /боль|больно|страх|голос|ссор|помощ|зл[оа]|крич|ярост|паник|бешенств|пожар|огнестрел|травм|авари|поток|ветр|волной|на (него|неё|тебя|меня|них|детей)|в окно|из окна|в реку|осколк|колесо/iu;
const doubt = /(?:у меня|мне|я)\s+(?:одн(?:ой|ому|ого|а)|один)(?!\p{L})/iu;
const irony = /ирони|сарка[зс]|ну да[, ]+конечно|да уж|ага[, ]+щас|ну спасибо|ну да[, ]+ну да|как же без|🙃|🤡/iu;
const strong = /(?<!\p{L})(?:бля\p{L}*|еб\p{L}*|ёб\p{L}*|ху[йяеё]\p{L}*|пизд\p{L}*|сука|нахрен|говно|дерьмо|жоп\p{L}*)(?!\p{L})/iu;
const filmMotion = /прол[её]т|обл[её]т|панорам|ракурс/iu;
const structure = /мост|лестни|перекрыти|строит|балк[аиу]|арматур|несущ/iu;
const seat = /вжал(?:ся|ась|ись)\s+в\s+(?:кресл|сиден)/iu;
const tension = /погон|напряж|триллер|драм|ужас|сцен|дрон|стр[ао]ш|thriller|chase|suspense|horror/iu;
const vivid = /сочн\p{L}*\s+(?:цвет|краск|изображ|график|картин)|(?:цвет|краск|картинк|график)\p{L}*.{0,32}сочн/iu;
const focus = /залип|не (?:мог\p{L}* )?оторватьс/iu;
const ordinary = /(?<!\p{L})(?:сорян|блин|офигеть|жиза|чел|капец|жесть|прикол|мем|лол|ахаха|бро)(?!\p{L})/iu;

export function analyze(source, context) {
  const title = clean(context?.title, 95), reply = clean(context?.reply,165);
  const topic = domain(title, source);
  const literal = physical.test(source) || /снег|осадк|зуб|выпал\p{L}* из|добыч|крик|парус|ураган/iu.test(source);
  const laugh = laughter.test(source) && (!literal || /со смеху/iu.test(source));
  const sarcastic = irony.test(source);
  const jokes = topic === 'humor' || laugh || sarcastic || /[😂🤣]/u.test(source);
  const slang = !physical.test(source) && emphasis.test(source);
  const story = !topic && !/[?？]/u.test(source);
  const camera = topic === 'film' && filmMotion.test(source) && !structure.test(source);
  const suspense = seat.test(source) && tension.test(source+' '+title) && !/удар|тормо|разгон|авари|перегруз/iu.test(source);
  const colors = (topic === 'film' || topic === 'art') && vivid.test(source) && !/ед[ау]|фрукт|сок |мяс/iu.test(source);
  const hooked = focus.test(source) && !/кнопк|клавиш|мышк|кле[йя]|скотч|трясин|грязи|слома|экран завис/iu.test(source);
  const question = source.includes('?') && doubt.test(source) &&
    !/один (?:раз|вопрос|на один|день|час|дома)|одна дома|одного (?:друга|человека)/iu.test(source);
  const hints = [], terms = [];
  const hint = (ok,text) => { if (ok) hints.push(text); };
  const term = (ok,pattern,english) => {
    const match = ok && source.match(pattern);
    if (match) terms.push(match[0] + ' -> ' + english);
  };
  term(question,/^(?:[аА] )?(?:у меня|мне|я)\s+(?:одн(?:ой|ому|ого|а)|один)(?!\p{L})/iu,'Am I the only one');
  term(laugh,/^(?:ору|угараю|ржу)(?=[,!.?]|$)/iu,"I'm dying");
  term(true,/(?<!\p{L})сорян(?!\p{L})/iu,'sorry');
  term(topic === 'film',/(?<!\p{L})(?:неудачн|смешн|забавн)\p{L}* дубл\p{L}*/iu,'outtakes');
  term(camera,/(?<!\p{L})прол[её]т(?:ы|а|ов|ами)?(?!\p{L})/iu,'flyover shots');
  term(suspense && /(?<!\p{L})я(?!\p{L})/iu.test(source),/вжал(?:ся|ась)\s+в\s+(?:кресло|сиденье)/iu,'was on the edge of my seat');
  hint(question,'A rhetorical question asking whether others feel the same.');
  hint(laugh,'The viewer is laughing hard. Keep that reaction as well as the joke.');
  hint(sarcastic,'The apparent praise may be sarcastic. Keep the irony.');
  hint(camera,'The camera moves through the scene. Use cinematography terms.');
  hint(suspense,'The viewer is on the edge of their seat with suspense.');
  hint(colors,'Describe color as vibrant and motion as energetic.');
  hint(hooked,'Express fascination or being unable to stop watching.');
  hint(slang,'Keep informal praise lively and idiomatic.');
  hint(topic==='game' && /затащ|слив|катк|клатч|тащишь/iu.test(source),'Use competitive gaming slang for winning or losing.');
  hint(topic==='music' && /проигрыш|бочк[аиу]|партия|бас/iu.test(source),'Use the musical meaning and accurate names of instruments.');
  hint(topic==='film' && /дубл|пересн|отсня|озвуч/iu.test(source),'Use the language of recording scenes or performances.');
  hint(/замороч|усили|повозитьс/iu.test(source),'Effort and care, not anger.');
  hint(/не\s+успева|не вывож|держать темп/iu.test(source),'Keeping up with the pace.');
  const casual = jokes || question || (story && !suspense && !camera) || terms.length > 0;
  const complex = !!(jokes || slang || question || hints.length || ordinary.test(source) ||
    /[«»]|\.{3}|…|зато|как будто|будто|словно|!{2}|в голове|из головы|по душе|с ума|руки|на глаз|до сих пор|на самом деле/iu.test(source));
  return {title,reply,topic,laugh,jokes,slang,camera,suspense,colors,hooked,question,casual,complex,
    hints:hints.slice(0,3),terms:terms.slice(0,3)};
}

export function buildPrompt(source, context, info = analyze(source, context), alternate = false) {
  const {title,reply,hints,terms,topic} = info;
  const meta = [title && 'Video: ' + JSON.stringify(title), reply && 'Replying to: ' + JSON.stringify(reply)].filter(Boolean);
  const original = normalizeTime(source);
  const tone = strong.test(source) ? 'Match the original level of profanity without intensifying it.' : 'Do not add profanity.';
  if (info.casual !== alternate) {
    const rules = [
      '[Note] A YouTube comment in natural US English. Preserve humor, intensity and slang without adding profanity or changing the meaning.',
      meta.length && '[Note] For context only: ' + meta.join(' / '),
      hints.length && '[Note] Word senses: ' + hints.join(' '),
      terms.length && '[Hard Constraint] Terminology mapping: ' + terms.join(', '),
      strong.test(source) && '[Note] ' + tone
    ];
    return 'Please translate the following text into English and strictly follow all constraints.\n\n[Source]\n' +
      original + '\n\n[Constraints]\n' + rules.filter(Boolean).map((s,i) => (i+1) + '. ' + s).join('\n') +
      '\n\nOutput only the translation without any explanation.';
  }
  const background = [
    topic && 'Topic: ' + labels[topic] + '.', ...meta,
    hints.join(' '),
    info.jokes && 'Keep the comic timing. Make the punchline land without explaining the joke.',
    'Write like a native US viewer on YouTube. Use everyday phrasing and contractions where natural. Convey idioms and slang by meaning. Match the original tone, humor and intensity without adding profanity. Keep the speaker, facts and negation intact.',
    strong.test(source) && tone
  ];
  return '[Background Information]\n' + background.filter(Boolean).join('\n') +
    '\n\nPlease translate the following text into English, taking the provided background information into consideration.\n\n[Source Text]\n' + original;
}

// Repair a known failure only when the source sense AND the erroneous
// fragment in the output agree. Never edit links, handles or quoted examples.
export function repair(source, text, info) {
  if (/[«»"“”@#]|https?:|www\./iu.test(source + text)) return text;
  let result = text;
  const fix = (pattern, replacement) => {
    result = result.replace(pattern, (s,...args) => {
      const value = typeof replacement === 'function' ? replacement(s,...args) : replacement;
      return /^[A-Z]/.test(s) ? value[0].toUpperCase()+value.slice(1) : value;
    });
  };
  if (info.camera && /прол[её]т/iu.test(source) && !/луч|свет|опор|балк/iu.test(source)) {
    fix(/\b(?:beams|overhangs)(?= (?:over|through|above|between|across|of)\b)/i,'aerial shots');
  }
  if (info.suspense && !/удар|откинул|опрокин|столк|отодвин/iu.test(source)) {
    fix(/\bI (?:literally |practically )?(?:slammed (?:into my (?:seat|chair)|my (?:seat|chair) back)|was wedged (?:in|into) my (?:seat|chair))\b/i,'I was on the edge of my seat');
  }
  if (info.colors) {
    fix(/\bjuicy(?= (?:colors?|visuals?|graphics)\b)/i,'vibrant');
    fix(/\bcolors? (?:are|look|were) (?:so |really )?juicy\b/i,s=>s.replace(/juicy/i,'vibrant'));
    fix(/\bthe colors and movement (are|look|were) (?:so |really )?juicy\b/i,(_,v)=>
      v==='were'?'the colors popped and the movement felt so dynamic':'the colors pop and the movement feels so dynamic');
  }
  if (info.hooked && /залип/iu.test(source) && ['film','game','music'].includes(info.topic) &&
      !/уровн|застр|завис|загру|лаг[аи]|загадк|тупик|баг/iu.test(source)) {
    fix(/\bI(?:['’]m| am) stuck(?=[.!?,…]|$)/i,"I'm hooked");
  }
  if (info.topic==='film' && /неудачн\p{L}* дубл/iu.test(source)) fix(/\b(?:bad|failed) repeats\b/i,'outtakes');
  if (info.topic==='music' && /проигрыш/iu.test(source) && !/соревн|турнир|проигра|поражени|проигрыш[ау]? в |потер/iu.test(source)) {
    fix(/\b(?:this|that|the) loss\b/i,s=>s.replace(/loss/i,'instrumental break'));
  }
  if (info.topic==='food' && /на глаз(?!\p{L})/iu.test(source) && /без весов/iu.test(source)) {
    fix(/\bwithout (?:the )?weights\b/i,'without a kitchen scale');
  }
  if (/до темноты/iu.test(source) && !/в темноте|ночью/iu.test(source)) fix(/\bin the dark\b/i,'before dark');
  if (/папин|папа(?!\p{L})/iu.test(source) && !/дед|внук/iu.test(source)) fix(/\bgrandpa\b/i,'dad');
  if (info.laugh && (info.topic==='humor' || /[😂🤣]|со смеху|смешн/iu.test(source)) && !physical.test(source) && /^(?:ору|ржу|угараю)(?:,| от | с |!)/iu.test(source) &&
      !/\b(?:dying|dead|lmao|lol|laugh\w*|crack\w*|hilarious|scream\w*|yell\w*|funny|killed me|lost it|can't stop)\b/i.test(result) &&
      /^[A-Z][a-z]+ /.test(result) && !/^(?:Oh|Whoa|Man|Damn|Wow|Haha|Hey|No|Omg)\b/i.test(result)) {
    result = "I'm dying — " + result.replace(/^(?:He|She|The|This|They|So|How|It|That|Why|You|Just|What)\b/,s=>s.toLowerCase());
  }
  return result;
}

// This is a local heuristic comparison. A tie always keeps the primary
// translation. A fluent paraphrase cannot compensate for lost numbers.
const protectedBits = /(?:https?:\/\/|www\.)[^\s]+|[\w.+\-]+@[\w.\-]+\.\w+|[@#][\p{L}\p{M}\p{N}_.\-]+|\d{1,3}:\d\d(?::\d\d)?|\p{RGI_Emoji}/gv;
const marks = t => JSON.stringify(t.match(protectedBits) || []);
const numbers = t => (t.match(/\d+/g) || []).sort().join(',');
export function assess(source, text, info) {
  const input = normalizeTime(source);
  let score = 0;
  const penalty = (condition,n) => { if (condition) score += n; };
  penalty(marks(input) !== marks(text),100);
  penalty(numbers(input)!==numbers(text),18);
  penalty(source.includes('?')!==text.includes('?'),6);
  penalty(source.includes('!')&&!text.includes('!'),2);
  penalty(!strong.test(source) && /\b(?:fuck\w*|shit\w*|asshole|bitch|goddamn)\b/iu.test(text),16);
  penalty(strong.test(source) && !/\b(?:fuck\w*|shit\w*|asshole|bitch|hell|damn|crap|ass)\b/iu.test(text),3);
  penalty(info.laugh && !/laugh|dying|dead|lol|lmao|haha|crack|funny|kill(?:s|ed) me|lost it|can't stop|hilarious/iu.test(text),5);
  penalty(info.question && !/\b(?:only|anyone else|everybody else|everyone else|just me)\b/i.test(text),5);
  penalty(info.suspense && /\b(?:slammed|wedged|pressed|squeezed)\b/i.test(text),7);
  penalty(info.colors && /\bjuicy\b/i.test(text),5);
  penalty(info.camera && /\b(?:beams|overhangs)\b/i.test(text),7);
  penalty(info.hooked && /\bstuck\b/i.test(text),4);
  penalty(/(?<!\p{L})(я|мне|меня|мой|мою|моя|моё)(?!\p{L})/iu.test(source)
    && !/\b(?:I|me|my|mine|we|our|myself)\b/i.test(text) && /\b(?:he|she|his|her|they)\b/iu.test(text),6);
  penalty(/(?<!\p{L})(не|нет|никогда|ничего|никто)(?!\p{L})/iu.test(source) &&
    !/n['’]t\b|\b(?:not|no|never|nothing|none|nobody|without|neither|barely|hardly|cant|nope|anything|anyone|impossible)\b/iu.test(text),2);
  penalty(/\b(?:my whole inside|so real life|have anything to catch|hands of a gold miner|[a-z]+ the the)\b/iu.test(text),5);
  penalty(/\b(?:I am|that is|it is|you are|do not)\b/.test(text) && info.jokes,1);
  penalty(/\b(\w{5,} \w{3,})(?:,? \1)\b/iu.test(text),5);
  if (info.reply && info.reply.length>16) penalty(text.toLowerCase().includes(info.reply.toLowerCase().replace(/[.!?]+$/,'')),6);
  return score;
}

/**
 * RECURRING: 补写剩余无源例句（D-144）
 *
 * 只处理 kidSrc === 'auto' 且 slug 在 EXAMPLES 中的词条。
 * 每句都是人工撰写的简单句，不使用模板拼接；不在表里的保持 auto。
 *
 * Usage:
 *   node content/scripts/fill-example-gaps.mjs
 *     [--source=content/source/pool/lex/2026.12.5.json]
 *     [--out=content/source/pool/lex/2026.12.5.json]
 *     [--report=content/reports/example-gaps-2026-12-10.json]
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const root = resolve(__dirname, '../..')
const arg = (name, fallback) =>
  process.argv.find((value) => value.startsWith(`--${name}=`))?.split('=')[1] ?? fallback

const sourcePath = arg('source', 'content/source/pool/lex/2026.12.5.json')
const outPath = arg('out', sourcePath)
const reportPath = arg('report', 'content/reports/example-gaps-2026-12-10.json')

/** slug -> [英文例句, 中文翻译]；一条一行，便于逐条 review。 */
const EXAMPLES = {
  adjective: ['Happy is an adjective.', 'happy 是一个形容词。'],
  africa: ['Lions live in Africa.', '狮子生活在非洲。'],
  alien: ['He is an alien from another country.', '他是来自另一个国家的外国人。'],
  am: ['I am nine years old.', '我九岁了。'],
  america: ['She is from America.', '她来自美国。'],
  angle: ['This angle is a right angle.', '这个角是直角。'],
  april: ['It often rains in April.', '四月常常下雨。'],
  are: ['We are ready.', '我们准备好了。'],
  august: ['August is very hot here.', '这里八月很热。'],
  base: ['The lamp has a round base.', '这盏灯有一个圆底座。'],
  basement: ['The boxes are in the basement.', '箱子在地下室。'],
  beetle: ['A beetle is on the leaf.', '一片叶子上有只甲虫。'],
  birds: ['Two birds are singing.', '两只鸟在唱歌。'],
  bones: ['Bones make our body strong.', '骨头让我们的身体结实。'],
  boots: ["Put on your boots; it's raining.", '穿上靴子，下雨了。'],
  bounce: ['The ball can bounce high.', '这个球能弹得很高。'],
  branches: ['Birds sit on the branches.', '鸟停在树枝上。'],
  british: ['He has a British accent.', '他带着英国口音。'],
  can_t: ["I can't swim.", '我不会游泳。'],
  cannot: ['I cannot lift this box.', '我搬不动这个箱子。'],
  cause: ['Rain can cause a flood.', '下雨可能引起洪水。'],
  cells: ['Our body is made of cells.', '我们的身体由细胞组成。'],
  center: ['Put the chair in the center.', '把椅子放在中间。'],
  cents: ['This pencil costs fifty cents.', '这支铅笔五十美分。'],
  chart: ['Look at the chart on the wall.', '看墙上的图表。'],
  chief: ['The chief led the village.', '首领带领着村子。'],
  chips: ['I want some chips, please.', '请给我一些薯条。'],
  chopsticks: ['I eat noodles with chopsticks.', '我用筷子吃面条。'],
  christmas: ['We put up a tree at Christmas.', '圣诞节我们会装饰一棵树。'],
  church: ['The church has a tall tower.', '教堂有一座高塔。'],
  climbed: ['We climbed the hill.', '我们爬上了小山。'],
  closet: ['My coat is in the closet.', '我的外套在壁橱里。'],
  color: ['Blue is my favorite color.', '蓝色是我最喜欢的颜色。'],
  column: ['Numbers go down the column.', '数字沿着这一栏往下排。'],
  common: ['Sparrows are common here.', '麻雀在这里很常见。'],
  compound: ['Water is a compound.', '水是一种化合物。'],
  conditions: ['The conditions are good for a picnic.', '这些条件适合野餐。'],
  couldn_t: ["He couldn't find his keys.", '他找不到钥匙了。'],
  cows: ['The cows are eating grass.', '奶牛在吃草。'],
  cried: ['The baby cried loudly.', '宝宝大声哭了。'],
  crocodile: ['The crocodile is in the river.', '鳄鱼在河里。'],
  crops: ['Farmers grow crops in the field.', '农民在田里种庄稼。'],
  crown: ['The queen wears a crown.', '女王戴着王冠。'],
  current: ['The current is strong today.', '今天水流很急。'],
  decimal: ['0.5 is a decimal number.', '0.5 是一个小数。'],
  details: ['Tell me the details later.', '稍后告诉我细节。'],
  determine: ['We must determine the answer.', '我们必须确定答案。'],
  developed: ['This is a developed country.', '这是一个发达国家。'],
  diagram: ['The diagram shows the way.', '这张图说明了路线。'],
  didn_t: ["She didn't come to school.", '她没来上学。'],
  directions: ['Follow the directions on the box.', '照着盒子上的说明做。'],
  divided: ['She divided the cake into six.', '她把蛋糕分成六份。'],
  division: ['Division is the opposite of times.', '除法是乘法的相反运算。'],
  doesn_t: ["It doesn't work.", '它坏了。'],
  dollars: ['It costs ten dollars.', '这个要十美元。'],
  don_t: ["Don't run in the hall.", '不要在走廊里跑。'],
  e_book: ['I read an e-book on the train.', '我在火车上读电子书。'],
  eagle: ['An eagle flew over the hill.', '一只鹰飞过小山。'],
  ears: ['Rabbits have long ears.', '兔子有长耳朵。'],
  eggs: ['We have eggs for breakfast.', '我们早餐吃鸡蛋。'],
  elements: ['Hydrogen and oxygen are elements.', '氢和氧是元素。'],
  england: ['London is in England.', '伦敦在英格兰。'],
  english: ['I am learning English.', '我在学英语。'],
  entire: ['I ate the entire cake.', '我吃掉了整个蛋糕。'],
  equation: ['Solve this equation.', '解这个方程。'],
  europe: ['France is in Europe.', '法国在欧洲。'],
  exam: ['We have an exam on Friday.', '我们星期五有考试。'],
  express: ['It is hard to express my feelings.', '很难表达我的感受。'],
  extinct: ['Dinosaurs are extinct.', '恐龙已经灭绝了。'],
  factories: ['There are many factories here.', '这里有很多工厂。'],
  factors: ['Weather is one of the factors.', '天气是因素之一。'],
  farmers: ['Farmers work in the fields.', '农民在田里干活。'],
  february: ['February is the shortest month.', '二月是最短的月份。'],
  feelings: ["Don't hurt her feelings.", '别伤她的心。'],
  fig: ['A fig is sweet inside.', '无花果里面是甜的。'],
  fireman: ['The fireman put out the fire.', '消防员扑灭了大火。'],
  five: ['I have five apples.', '我有五个苹果。'],
  flashlight: ['Take a flashlight to the cave.', '带手电筒去山洞。'],
  flowers: ['The flowers smell sweet.', '这些花很香。'],
  force: ['Push the door with force.', '用力推门。'],
  fraction: ['One half is a fraction.', '二分之一是一个分数。'],
  france: ['Paris is the capital of France.', '巴黎是法国的首都。'],
  french: ['She speaks French well.', '她法语说得很好。'],
  friday: ['I love Friday evenings.', '我喜欢星期五的晚上。'],
  fries: ['I want fries with my burger.', '我要汉堡配薯条。'],
  funfair: ['The funfair has a big wheel.', '游乐场有一个大转轮。'],
  furry: ['The cat is soft and furry.', '这只猫又软又毛茸茸。'],
  glue: ['Use glue to stick the paper.', '用胶水把纸粘住。'],
  god: ['The story is about a god.', '这个故事讲一位神。'],
  gray: ['The sky is gray today.', '今天天空灰蒙蒙的。'],
  greek: ['This is a Greek story.', '这是一个希腊故事。'],
  grown_up: ['A grown-up can drive a car.', '大人能开车。'],
  hippo: ['The hippo is in the water.', '河马在水里。'],
  hoe: ['He digs with a hoe.', '他用锄头翻土。'],
  hooray: ['Hooray! We won the game.', '万岁！我们赢了比赛。'],
  hop: ['The rabbit can hop fast.', '兔子能跳得很快。'],
  hunting: ['He went hunting with his dog.', '他带着狗去打猎。'],
  i_ll: ["I'll help you.", '我来帮你。'],
  inches: ['The box is six inches long.', '这个盒子六英寸长。'],
  indian: ['We ate Indian food.', '我们吃了印度菜。'],
  indicate: ['The arrow indicates the door.', '箭头标出门口。'],
  insects: ['Bees are insects.', '蜜蜂是昆虫。'],
  isn_t: ["This isn't my bag.", '这不是我的书包。'],
  it_s: ["It's very cold today.", '今天很冷。'],
  january: ['My birthday is in January.', '我的生日在一月。'],
  japanese: ['I like Japanese cartoons.', '我喜欢日本动画。'],
  jellyfish: ['A jellyfish can sting you.', '水母会蜇人。'],
  july: ['We swim in July.', '我们七月去游泳。'],
  jumped: ['The cat jumped onto the table.', '猫跳到了桌子上。'],
  june: ['School ends in June.', '六月学校就放假了。'],
  killed: ['The frost killed the flowers.', '霜把花冻死了。'],
  kitty: ['The kitty is sleeping.', '小猫在睡觉。'],
  kiwi: ['A kiwi lives in New Zealand.', '鹬鸵生活在新西兰。'],
  led: ['She led us to the door.', '她带我们走到门口。'],
  let_s: ["Let's go to the park.", '我们去公园吧。'],
  lifted: ['He lifted the heavy box.', '他举起了沉重的箱子。'],
  lime: ['Lime is used to make walls.', '石灰用来抹墙。'],
  lizard: ['A lizard is on the rock.', '一块石头上有只蜥蜴。'],
  located: ['The school is located near the park.', '学校位于公园附近。'],
  london: ['London has red buses.', '伦敦有红色的巴士。'],
  major: ['This is a major problem.', '这是一个主要问题。'],
  march: ['Spring starts in March.', '春天从三月开始。'],
  mat: ['Wipe your shoes on the mat.', '在垫子上擦擦鞋。'],
  meatballs: ['We had meatballs for dinner.', '我们晚饭吃了肉丸。'],
  melody: ['The melody is easy to remember.', '这个旋律很好记。'],
  milkshake: ['I want a strawberry milkshake.', '我要草莓奶昔。'],
  molecules: ['Water is made of molecules.', '水由分子组成。'],
  mom: ['Mom is cooking dinner.', '妈妈在做晚饭。'],
  monday: ['We have music on Monday.', '我们星期一有音乐课。'],
  mountains: ['The mountains are very high.', '这些山很高。'],
  movement: ['The movement was very slow.', '这个动作非常慢。'],
  nation: ['China is a big nation.', '中国是一个大国。'],
  noodles: ['I like noodles with soup.', '我喜欢带汤的面条。'],
  noun: ['Book is a noun.', 'book 是一个名词。'],
  november: ['It gets cold in November.', '十一月开始变冷。'],
  numeral: ['Write the numeral 7.', '写下数字 7。'],
  observe: ['Observe the bird carefully.', '仔细地观察这只鸟。'],
  october: ['The leaves fall in October.', '十月树叶会落。'],
  octopus: ['An octopus has eight arms.', '章鱼有八条腕。'],
  olives: ['I like olives on pizza.', '我喜欢比萨上的橄榄。'],
  olympic: ['The Olympic Games are exciting.', '奥运会很精彩。'],
  oxygen: ['We need oxygen to breathe.', '我们需要氧气来呼吸。'],
  pajamas: ['I wear pajamas to bed.', '我穿睡衣睡觉。'],
  pancake: ['She made a thin pancake.', '她摊了一张薄饼。'],
  panda: ['The panda eats bamboo.', '熊猫吃竹子。'],
  plains: ['Horses run on the plains.', '马在平原上奔跑。'],
  planets: ['Mars is one of the planets.', '火星是行星之一。'],
  plural: ['Cats is a plural noun.', 'cats 是复数名词。'],
  pole: ['The flag is on a long pole.', '旗子挂在一根长杆上。'],
  pond: ['Frogs live in the pond.', '青蛙住在池塘里。'],
  pounds: ['This bag weighs five pounds.', '这个包重五磅。'],
  printed: ['He printed two copies.', '他打印了两份。'],
  process: ['Learning is a slow process.', '学习是一个缓慢的过程。'],
  products: ['These products are new.', '这些产品是新的。'],
  pyramid: ['The pyramid is very old.', '金字塔非常古老。'],
  raised: ['She raised her hand.', '她举起了手。'],
  reached: ['We reached the top at noon.', '我们中午到达山顶。'],
  relaxing: ['The music is relaxing.', '这音乐很让人放松。'],
  repeated: ['He repeated the question.', '他重复了这个问题。'],
  represent: ['These pictures represent the seasons.', '这些画代表四季。'],
  rhythm: ['The song has a strong rhythm.', '这首歌节奏很强。'],
  robin: ['A robin sang in the tree.', '一只知更鸟在树上唱歌。'],
  rolled: ['The ball rolled under the bed.', '球滚到了床底下。'],
  root: ['The tree has a deep root.', '这棵树有一条深根。'],
  rucksack: ['He put his lunch in his rucksack.', '他把午饭放进背包。'],
  santa_claus: ['Santa Claus brings gifts.', '圣诞老人会送礼物。'],
  saturday: ['We go hiking on Saturday.', '我们星期六去远足。'],
  scale: ['Look at the scale on the ruler.', '看尺子上的刻度。'],
  scientists: ['Scientists study the stars.', '科学家研究星星。'],
  seeds: ['We plant seeds in spring.', '我们春天播种。'],
  settled: ['They settled in a new town.', '他们在一个新城镇安顿下来。'],
  shell: ['I found a shell on the beach.', '我在海滩上捡到一个贝壳。'],
  shoes: ['My shoes are wet.', '我的鞋湿了。'],
  shouted: ['He shouted for help.', '他大声呼救。'],
  skip: ['Children skip in the playground.', '孩子们在操场上蹦蹦跳跳。'],
  skyscraper: ['The skyscraper is very tall.', '这座摩天楼非常高。'],
  sledge: ['They ride a sledge down the hill.', '他们坐雪橇滑下山。'],
  smiled: ['She smiled at me.', '她对我笑了。'],
  snail: ['A snail moves slowly.', '蜗牛爬得很慢。'],
  snowball: ['He threw a snowball at me.', '他朝我扔了一个雪球。'],
  snowman: ['We made a snowman.', '我们堆了一个雪人。'],
  soil: ['Plants grow in the soil.', '植物在土壤里生长。'],
  soldiers: ['The soldiers stood in a line.', '士兵排成一排。'],
  spider: ['A spider made a web.', '一只蜘蛛织了一张网。'],
  spotted: ['The fawn has a spotted coat.', '小鹿有一身带斑点的皮。'],
  spread: ["Don't spread the news yet.", '先别把消息传出去。'],
  squirrel: ['A squirrel is eating a nut.', '一只松鼠在吃坚果。'],
  stair: ['She sat on the bottom stair.', '她坐在最下面一级楼梯上。'],
  state: ['Texas is a big state.', '得克萨斯是一个大州。'],
  statement: ['His statement was short.', '他的陈述很短。'],
  steel: ['The bridge is made of steel.', '这座桥是钢做的。'],
  stretched: ['The cat stretched its legs.', '猫伸了伸腿。'],
  string: ['Tie the box with string.', '用绳子把盒子捆起来。'],
  striped: ['He wore a striped shirt.', '他穿了一件条纹衬衫。'],
  stripes: ['The zebra has black stripes.', '斑马有黑色条纹。'],
  substances: ['Water is one of many substances.', '水是众多物质之一。'],
  suffix: ['-ing is a common suffix.', '-ing 是一个常见后缀。'],
  suggested: ['She suggested a walk.', '她建议去散步。'],
  sunday: ['I rest on Sunday.', '我星期天休息。'],
  surface: ['The surface is smooth.', '表面很光滑。'],
  swan: ['A white swan swam by.', '一只白天鹅游过。'],
  swing: ['She played on the swing.', '她荡秋千。'],
  syllables: ['This word has three syllables.', '这个词有三个音节。'],
  symbols: ['These symbols mean rain.', '这些符号表示下雨。'],
  teddy: ['My teddy is on the bed.', '我的玩具熊在床上。'],
  third: ['He came third in the race.', '他在比赛中得了第三名。'],
  thousand: ['A thousand is ten hundred.', '一千等于十个一百。'],
  thousands: ['Thousands of people came.', '成千上万的人来了。'],
  thus: ['It rained, thus we stayed home.', '下雨了，因此我们待在家里。'],
  tied: ['He tied the boat to the tree.', '他把船拴在树上。'],
  tone: ['She spoke in a soft tone.', '她用柔和的语气说话。'],
  tools: ['Put the tools in the box.', '把工具放进盒子里。'],
  tortoise: ['The tortoise walks slowly.', '陆龟走得很慢。'],
  tractor: ['The tractor pulls the plough.', '拖拉机拉着犁。'],
  trainers: ['I wear trainers to run.', '我跑步穿运动鞋。'],
  treasure: ['They found a box of treasure.', '他们找到一箱宝物。'],
  triangle: ['A triangle has three sides.', '三角形有三条边。'],
  tuesday: ['I play football on Tuesday.', '我星期二踢足球。'],
  thursday: ['We have art on Thursday.', '我们星期四有美术课。'],
  v: ['V is the twenty-second letter.', 'V 是第二十二个字母。'],
  verb: ['Jump is a verb.', 'jump 是一个动词。'],
  washington: ['Washington is the capital of the USA.', '华盛顿是美国的首都。'],
  wasn_t: ["He wasn't at home.", '他当时不在家。'],
  watermelon: ['We ate cold watermelon.', '我们吃了冰西瓜。'],
  waves: ['Big waves hit the beach.', '大浪拍打着海滩。'],
  we_ll: ["We'll meet after lunch.", '我们午饭后见。'],
  wednesday: ['Wednesday is in the middle of the week.', '星期三在一周的中间。'],
  were: ['They were very happy.', '他们当时非常开心。'],
  wheels: ['A car has four wheels.', '汽车有四个轮子。'],
  whisper: ['Please whisper in the library.', '在图书馆请小声说话。'],
  whistle: ['He blew a whistle.', '他吹了一声口哨。'],
  wifi: ['The wifi is not working.', '无线网络坏了。'],
  wings: ['Birds have strong wings.', '鸟有强壮的翅膀。'],
  wire: ['The wire carries power.', '这根电线导电。'],
  won_t: ["She won't give up.", '她不会放弃。'],
  wouldn_t: ["I wouldn't do that.", '我不会那么做。'],
  x_ray: ['The doctor took an X-ray.', '医生拍了一张 X 光片。'],
  you_re: ["You're my best friend.", '你是我最好的朋友。'],
}

/**
 * 当前在用词库（培训机构 KET 阅读讲义 646 词）里完全没有例句的 17 条。
 * 这些词在 ket 全库都扫不到任何例句来源，只能手写。
 * 与 EXAMPLES 分开维护：EXAMPLES 处理 kidSrc=auto 的模板句，GAP_EXAMPLES 处理"根本没有例句"。
 */
const GAP_EXAMPLES = {
  make_a_difference: ['Reading every day can make a difference.', '每天阅读会带来改变。'],
  with_the_help_of: ['She stood up with the help of a chair.', '她借着一把椅子站了起来。'],
  greece: ['Greece has many small islands.', '希腊有很多小岛。'],
  thailand: ['We saw elephants in Thailand.', '我们在泰国看到了大象。'],
  thousands_of: ['Thousands of birds fly south in winter.', '冬天成千上万只鸟往南飞。'],
  worry_about: ["Don't worry about the test.", '别为考试担心。'],
  chase: ['The dog likes to chase the ball.', '这只狗喜欢追球。'],
  more_than: ['This box is more than ten kilos.', '这个箱子超过十公斤。'],
  at_the_end_of: ['We clapped at the end of the show.', '演出结束时我们鼓掌了。'],
  a_bit: ['I am a bit tired today.', '我今天有点累。'],
  follower: ['He is a follower, not a leader.', '他是跟随者，不是领导者。'],
  get_used_to: ['New pupils soon get used to the rules.', '新同学很快就习惯了这些规矩。'],
  telescope: ['We looked at the moon with a telescope.', '我们用望远镜看月亮。'],
  american: ['She likes American cartoons.', '她喜欢美国动画片。'],
  make_a_mistake: ['Everyone can make a mistake.', '每个人都会犯错。'],
  organize: ['They organize a party every spring.', '他们每年春天组织一次聚会。'],
  tennessee: ['Tennessee has many green hills.', '田纳西州有很多绿色的小山。'],
}

const text = (value) => (typeof value === 'string' ? value.trim() : '')

const pool = JSON.parse(readFileSync(resolve(root, sourcePath), 'utf8'))
if (!Array.isArray(pool.entries)) throw new Error('source pool has no entries array')

const samples = []
const stillAuto = []
const filledGaps = []
const gapMissing = []
let written = 0
let scanned = 0

for (const entry of pool.entries) {
  if (entry?.kidSrc !== 'auto') {
    // 完全没有例句的条目：只处理 GAP_EXAMPLES 里点名的词，其它一律不动
    const gap = GAP_EXAMPLES[entry?.slug]
    if (Array.isArray(gap) && text(gap[0]) && text(gap[1]) && !text(entry.kidEx?.en)) {
      entry.kidEx = { en: text(gap[0]), zh: text(gap[1]) }
      entry.kidSrc = 'hand'
      filledGaps.push(entry.slug)
    }
    continue
  }
  scanned += 1
  const pair = EXAMPLES[entry.slug]
  if (!Array.isArray(pair) || !text(pair[0]) || !text(pair[1])) {
    stillAuto.push(entry.slug)
    continue
  }
  entry.kidEx = { en: text(pair[0]), zh: text(pair[1]) }
  entry.kidSrc = 'hand'
  written += 1
  if (samples.length < 10) samples.push({ slug: entry.slug, en: text(pair[0]) })
}

for (const slug of Object.keys(GAP_EXAMPLES)) {
  if (!filledGaps.includes(slug)) gapMissing.push(slug)
}

const unmappedKeys = Object.keys(EXAMPLES).filter(
  (slug) => !pool.entries.some((e) => e?.slug === slug),
)

mkdirSync(dirname(resolve(root, outPath)), { recursive: true })
writeFileSync(resolve(root, outPath), JSON.stringify(pool) + '\n')

const report = {
  generatedAt: new Date().toISOString(),
  source: sourcePath,
  out: outPath,
  scannedAuto: scanned,
  written,
  stillAuto: stillAuto.length,
  stillAutoSlugs: stillAuto,
  unmappedKeys,
  samples,
}
mkdirSync(dirname(resolve(root, reportPath)), { recursive: true })
writeFileSync(resolve(root, reportPath), JSON.stringify(report, null, 2) + '\n')
console.log(
  JSON.stringify(
    { scanned, written, stillAuto: stillAuto.length, stillAutoSlugs: stillAuto, unmappedKeys, report: reportPath },
    null,
    2,
  ),
)

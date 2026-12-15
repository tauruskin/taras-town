/**
 * words.js — Family Fun's word cards, in Ukrainian, English and Polish.
 *
 * One line per card: "uk|en|pl". Keeping the three languages on one line is
 * what keeps them the same card: a family that switches language mid-game
 * moves on through the same deck, and a word can never exist in one language
 * and be missing from another.
 *
 * Every card has to work two ways: explained in words (no saying the word or
 * its root) and shown without words. So the lists are things you can picture
 * or act, and phrases where acting is the fun of it.
 *
 * The hub's "nothing scary" rule applies to the words too: no weapons, no
 * fighting, no police or crime, nothing gloomy.
 *
 * Works in a browser as window.FFWords and in Node through module.exports.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FFWords = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const easy = `
кіт|cat|kot
собака|dog|pies
корова|cow|krowa
кінь|horse|koń
свиня|pig|świnia
курка|chicken|kura
качка|duck|kaczka
жаба|frog|żaba
риба|fish|ryba
зайчик|bunny|zajączek
ведмідь|bear|niedźwiedź
лев|lion|lew
слон|elephant|słoń
мавпа|monkey|małpa
жираф|giraffe|żyrafa
черепаха|turtle|żółw
пінгвін|penguin|pingwin
кенгуру|kangaroo|kangur
метелик|butterfly|motyl
бджола|bee|pszczoła
равлик|snail|ślimak
сова|owl|sowa
білка|squirrel|wiewiórka
яблуко|apple|jabłko
банан|banana|banan
морозиво|ice cream|lody
піца|pizza|pizza
торт|cake|tort
цукерка|candy|cukierek
суп|soup|zupa
хліб|bread|chleb
яйце|egg|jajko
сир|cheese|ser
молоко|milk|mleko
морква|carrot|marchewka
кавун|watermelon|arbuz
лимон|lemon|cytryna
стілець|chair|krzesło
стіл|table|stół
ліжко|bed|łóżko
двері|door|drzwi
вікно|window|okno
лампа|lamp|lampa
телефон|phone|telefon
телевізор|TV|telewizor
годинник|clock|zegar
ключ|key|klucz
книжка|book|książka
олівець|pencil|ołówek
м’яч|ball|piłka
лялька|doll|lalka
повітряна кулька|balloon|balonik
парасолька|umbrella|parasol
капелюх|hat|kapelusz
шкарпетки|socks|skarpetki
черевики|boots|buty
окуляри|glasses|okulary
рюкзак|backpack|plecak
зубна щітка|toothbrush|szczoteczka do zębów
мило|soap|mydło
рушник|towel|ręcznik
ванна|bathtub|wanna
сонце|sun|słońce
місяць|moon|księżyc
зірка|star|gwiazda
хмара|cloud|chmura
дощ|rain|deszcz
сніговик|snowman|bałwan
веселка|rainbow|tęcza
дерево|tree|drzewo
квітка|flower|kwiat
гриб|mushroom|grzyb
море|sea|morze
гора|mountain|góra
будинок|house|dom
автобус|bus|autobus
потяг|train|pociąg
літак|airplane|samolot
корабель|ship|statek
велосипед|bicycle|rower
ракета|rocket|rakieta
трактор|tractor|traktor
лікар|doctor|lekarz
кухар|cook|kucharz
вчитель|teacher|nauczyciel
пожежник|firefighter|strażak
клоун|clown|klaun
бабуся|grandma|babcia
дідусь|grandpa|dziadek
немовля|baby|niemowlę
спати|sleep|spać
сміятися|laugh|śmiać się
танцювати|dance|tańczyć
співати|sing|śpiewać
плавати|swim|pływać
бігати|run|biegać
стрибати|jump|skakać
малювати|draw|rysować
читати|read|czytać
мити руки|wash your hands|myć ręce
чистити зуби|brush your teeth|myć zęby
обіймати|hug|przytulać
махати рукою|wave|machać ręką
позіхати|yawn|ziewać
чхати|sneeze|kichać
свистіти|whistle|gwizdać
плескати в долоні|clap your hands|klaskać
пити|drink|pić
гойдатися на гойдалці|swing on a swing|huśtać się
зуб|tooth|ząb
ніс|nose|nos
вухо|ear|ucho
сніжинка|snowflake|płatek śniegu
ялинка|Christmas tree|choinka
подарунок|present|prezent
корона|crown|korona
`;

  const medium = `
пилосос|vacuum cleaner|odkurzacz
холодильник|fridge|lodówka
пральна машина|washing machine|pralka
мікрохвильовка|microwave|mikrofalówka
праска|iron|żelazko
фен|hair dryer|suszarka do włosów
дзеркало|mirror|lustro
подушка|pillow|poduszka
ковдра|blanket|koc
сковорідка|frying pan|patelnia
каструля|pot|garnek
виделка|fork|widelec
ложка|spoon|łyżka
ножиці|scissors|nożyczki
клей|glue|klej
компас|compass|kompas
мапа|map|mapa
телескоп|telescope|teleskop
мікроскоп|microscope|mikroskop
фотоапарат|camera|aparat fotograficzny
навушники|headphones|słuchawki
пульт|remote control|pilot
гітара|guitar|gitara
піаніно|piano|pianino
барабан|drum|bęben
скрипка|violin|skrzypce
труба|trumpet|trąbka
маяк|lighthouse|latarnia morska
міст|bridge|most
замок|castle|zamek
вулкан|volcano|wulkan
пустеля|desert|pustynia
острів|island|wyspa
водоспад|waterfall|wodospad
печера|cave|jaskinia
кактус|cactus|kaktus
восьминіг|octopus|ośmiornica
дельфін|dolphin|delfin
кит|whale|wieloryb
крокодил|crocodile|krokodyl
верблюд|camel|wielbłąd
папуга|parrot|papuga
павич|peacock|paw
їжак|hedgehog|jeż
бобер|beaver|bóbr
лисиця|fox|lis
фламінго|flamingo|flaming
динозавр|dinosaur|dinozaur
дракон|dragon|smok
русалка|mermaid|syrenka
чарівник|wizard|czarodziej
принцеса|princess|księżniczka
робот|robot|robot
інопланетянин|alien|kosmita
космонавт|astronaut|astronauta
фотограф|photographer|fotograf
перукар|hairdresser|fryzjer
листоноша|mail carrier|listonosz
садівник|gardener|ogrodnik
художник|painter|malarz
пілот|pilot|pilot
ветеринар|vet|weterynarz
продавець|shop assistant|sprzedawca
будівельник|builder|budowlaniec
футбол|football|piłka nożna
теніс|tennis|tenis
шахи|chess|szachy
лижі|skis|narty
ковзани|ice skates|łyżwy
скейтборд|skateboard|deskorolka
батут|trampoline|trampolina
гамак|hammock|hamak
намет|tent|namiot
вогнище|campfire|ognisko
пікнік|picnic|piknik
день народження|birthday|urodziny
весілля|wedding|wesele
цирк|circus|cyrk
зоопарк|zoo|zoo
театр|theatre|teatr
бібліотека|library|biblioteka
аеропорт|airport|lotnisko
супермаркет|supermarket|supermarket
пляж|beach|plaża
басейн|swimming pool|basen
каток|ice rink|lodowisko
ліфт|lift|winda
світлофор|traffic lights|światła na skrzyżowaniu
гелікоптер|helicopter|helikopter
підводний човен|submarine|łódź podwodna
повітряний змій|kite|latawiec
мильні бульбашки|soap bubbles|bańki mydlane
попкорн|popcorn|popcorn
млинці|pancakes|naleśniki
вареники|dumplings|pierogi
борщ|borscht|barszcz
бутерброд|sandwich|kanapka
спагеті|spaghetti|spaghetti
ананас|pineapple|ananas
кукурудза|corn|kukurydza
мед|honey|miód
шоколад|chocolate|czekolada
чайник|kettle|czajnik
кататися на ковзанах|ice skate|jeździć na łyżwach
ловити рибу|go fishing|łowić ryby
кататися на лижах|ski|jeździć na nartach
грати на гітарі|play the guitar|grać na gitarze
робити селфі|take a selfie|robić selfie
пекти торт|bake a cake|piec ciasto
садити квіти|plant flowers|sadzić kwiaty
прасувати|iron clothes|prasować
жонглювати|juggle|żonglować
ходити навшпиньки|tiptoe|chodzić na palcach
лізти на дерево|climb a tree|wspinać się na drzewo
надувати кульку|blow up a balloon|nadmuchiwać balonik
кататися на велосипеді|ride a bike|jeździć na rowerze
пилососити|vacuum the floor|odkurzać
мити посуд|wash the dishes|zmywać naczynia
`;

  const hard = `
відпустка|holiday|urlop
сюрприз|surprise|niespodzianka
секрет|secret|sekret
мрія|dream|marzenie
лінь|laziness|lenistwo
сором’язливість|shyness|nieśmiałość
заздрість|envy|zazdrość
щастя|happiness|szczęście
нудьга|boredom|nuda
сміливість|courage|odwaga
терпіння|patience|cierpliwość
дружба|friendship|przyjaźń
кохання|love|miłość
гравітація|gravity|grawitacja
відлуння|echo|echo
тінь|shadow|cień
відображення|reflection|odbicie
сонячне затемнення|solar eclipse|zaćmienie słońca
північне сяйво|northern lights|zorza polarna
вихідні|weekend|weekend
понеділок|Monday|poniedziałek
пароль|password|hasło
вайфай|Wi-Fi|Wi-Fi
смайлик|emoji|emotka
блогер|blogger|bloger
прокрастинація|procrastination|prokrastynacja
мем|meme|mem
оплески|applause|oklaski
черга|queue|kolejka
затор|traffic jam|korek
квиток|ticket|bilet
паспорт|passport|paszport
валіза|suitcase|walizka
сувенір|souvenir|pamiątka
екскурсія|guided tour|wycieczka z przewodnikiem
фотосесія|photo shoot|sesja zdjęciowa
караоке|karaoke|karaoke
дискотека|disco|dyskoteka
феєрверк|fireworks|fajerwerki
маскарад|costume party|bal przebierańców
лабіринт|maze|labirynt
головоломка|puzzle|łamigłówka
кросворд|crossword|krzyżówka
рецепт|recipe|przepis
ранкова зарядка|morning exercises|poranna gimnastyka
медитація|meditation|medytacja
йога|yoga|joga
марафон|marathon|maraton
олімпіада|Olympics|olimpiada
чемпіон|champion|mistrz
суддя|referee|sędzia
вболівальник|sports fan|kibic
оркестр|orchestra|orkiestra
диригент|conductor|dyrygent
балерина|ballerina|baletnica
фокусник|magician|iluzjonista
мім|mime artist|mim
акробат|acrobat|akrobata
археолог|archaeologist|archeolog
винахідник|inventor|wynalazca
програміст|programmer|programista
екскурсовод|tour guide|przewodnik
стюардеса|flight attendant|stewardesa
рятувальник|lifeguard|ratownik
поспати після обіду|take a nap|uciąć sobie drzemkę
запізнитися на автобус|miss the bus|spóźnić się na autobus
загубити ключі|lose your keys|zgubić klucze
наступити на кубик|step on a toy brick|nadepnąć na klocek
спіткнутися|trip over|potknąć się
ловити таксі|hail a taxi|łapać taksówkę
шукати вайфай|look for Wi-Fi|szukać Wi-Fi
заряджати телефон|charge your phone|ładować telefon
розпаковувати подарунок|unwrap a present|rozpakowywać prezent
задувати свічки|blow out the candles|zdmuchiwać świeczki
пакувати валізу|pack a suitcase|pakować walizkę
ставити намет|put up a tent|rozbijać namiot
гладити кота|pet a cat|głaskać kota
вигулювати собаку|walk the dog|wyprowadzać psa
кататися на роликах|rollerblade|jeździć na rolkach
стояти в черзі|stand in a queue|stać w kolejce
захід сонця|sunset|zachód słońca
світанок|dawn|świt
батарейка|battery|bateria
магніт|magnet|magnes
блискавка|lightning|błyskawica
туман|fog|mgła
хуртовина|blizzard|zamieć
бурулька|icicle|sopel
калюжа|puddle|kałuża
бумеранг|boomerang|bumerang
парашут|parachute|spadochron
повітряна куля|hot-air balloon|balon na ogrzane powietrze
канатна дорога|cable car|kolejka linowa
хмарочос|skyscraper|wieżowiec
пам’ятник|monument|pomnik
фонтан|fountain|fontanna
ярмарок|fair|jarmark
вишиванка|embroidered shirt|haftowana koszula
писанка|painted Easter egg|pisanka
колядки|carols|kolędy
кататися на санчатах|go sledding|jeździć na sankach
відбиток пальця|fingerprint|odcisk palca
перегони равликів|snail race|wyścig ślimaków
зубна фея|tooth fairy|wróżka zębuszka
будильник|alarm clock|budzik
хропіти|snore|chrapać
кататися на американських гірках|ride a roller coaster|jeździć kolejką górską
ловити метелика|catch a butterfly|łapać motyla
грати в хованки|play hide-and-seek|bawić się w chowanego
будувати замок з піску|build a sandcastle|budować zamek z piasku
`;

  function parse(block) {
    return block.split('\n').map((s) => s.trim()).filter(Boolean).map((line) => line.split('|'));
  }

  return {
    LANGS: ['uk', 'en', 'pl'],
    easy: parse(easy),
    medium: parse(medium),
    hard: parse(hard),
  };
});

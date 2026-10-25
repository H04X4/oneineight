package main

import "strings"

type texts struct {
	Native      string
	Flag        string
	Welcome     string // HTML, {name}
	Play        string
	Language    string
	About       string
	AboutText   string // HTML
	LangChosen  string
	PickLang    string
	Short       string // короткое описание бота (до 120 символов)
	Description string // описание бота (до 512 символов)
	CmdStart    string
	CmdPlay     string
	CmdLang     string
	CmdHelp     string
	Menu        string
}

var langOrder = []string{"en", "ko", "ja", "zh-Hant", "zh-Hans", "vi", "fr", "th", "es", "de", "pt", "ru", "tr", "id", "it"}

var T = map[string]texts{
	"ru": {
		Native: "Русский", Flag: "🇷🇺",
		Welcome: "<b>Здравствуйте, {name}!</b>\n\n" +
			"Каждую секунду на Земле рождаются около четырёх младенцев. Сейчас один из них — <b>вы</b>.\n\n" +
			"🎲  Страна и семья выпадут случайно — по реальной статистике\n" +
			"🌱  Вы проживёте одну жизнь — от первого слова до последнего дня\n" +
			"🌍  Рядом проживут ещё четверо, рождённые в ту же секунду\n\n" +
			"<i>Нажмите «Родиться», когда будете готовы.</i>",
		Play: "✨ Родиться", Language: "🌐 Язык", About: "ℹ️ Как это устроено",
		AboutText: "<b>1 из 8 миллиардов</b> — симуляция одной человеческой жизни.\n\n" +
			"• Страна выбирается по числу рождений (ООН, 2024)\n" +
			"• Возраст смерти — по таблицам смертности для страны и пола\n" +
			"• Учёба, работа, любовь, переезды и болезни — решения ваши\n" +
			"• В 5, 15, 30, 50 и 70 лет время останавливается и задаёт вопрос\n\n" +
			"<i>Тяжёлые события случаются так же часто, как в жизни, но не показываются подробно. От 15 лет.</i>",
		LangChosen: "Готово! Язык — русский 🇷🇺", PickLang: "Выберите язык:",
		Short:       "Родитесь случайно и проживите одну жизнь — по реальной статистике 58 стран.",
		Description: "Каждую секунду рождаются около четырёх младенцев. Станьте одним из них: страна, семья и достаток выпадут по реальной статистике, а жизнь вы проживёте до конца — с учёбой, работой, любовью и выбором.",
		CmdStart:    "Начать", CmdPlay: "Открыть игру", CmdLang: "Сменить язык", CmdHelp: "Как это устроено", Menu: "Играть",
	},
	"en": {
		Native: "English", Flag: "🇬🇧",
		Welcome: "<b>Hello, {name}!</b>\n\n" +
			"About four babies are born on Earth every second. Right now, one of them is <b>you</b>.\n\n" +
			"🎲  Your country and family are drawn at random — from real statistics\n" +
			"🌱  You’ll live one life, from first word to last day\n" +
			"🌍  Four others born in the same second will live beside you\n\n" +
			"<i>Tap “Be born” when you’re ready.</i>",
		Play: "✨ Be born", Language: "🌐 Language", About: "ℹ️ How it works",
		AboutText: "<b>1 in 8 Billion</b> is a simulation of one human life.\n\n" +
			"• Your country is drawn by real birth counts (UN, 2024)\n" +
			"• Age at death follows life tables by country and sex\n" +
			"• School, work, love, migration and illness — the choices are yours\n" +
			"• At 5, 15, 30, 50 and 70, time stops and asks one question\n\n" +
			"<i>Hard events happen as often as in real life but are never shown in detail. Ages 15+.</i>",
		LangChosen: "Done! Language: English 🇬🇧", PickLang: "Choose a language:",
		Short:       "Be born at random and live one life — built on real statistics from 58 countries.",
		Description: "About four babies are born every second. Become one of them: your country, family and income are drawn from real statistics, and you live that life to its end — school, work, love and choices.",
		CmdStart:    "Start", CmdPlay: "Open the game", CmdLang: "Change language", CmdHelp: "How it works", Menu: "Play",
	},
	"ko": {
		Native: "한국어", Flag: "🇰🇷",
		Welcome: "<b>안녕하세요, {name}님!</b>\n\n" +
			"지구에서는 매초 약 네 명의 아기가 태어납니다. 지금 그중 한 명이 바로 <b>당신</b>입니다.\n\n" +
			"🎲  나라와 가족은 실제 통계에 따라 무작위로 정해집니다\n" +
			"🌱  첫 단어부터 마지막 날까지, 단 하나의 삶을 살아갑니다\n" +
			"🌍  같은 순간에 태어난 네 명이 곁에서 함께 살아갑니다\n\n" +
			"<i>준비되면 「태어나기」를 누르세요.</i>",
		Play: "✨ 태어나기", Language: "🌐 언어", About: "ℹ️ 작동 방식",
		AboutText: "<b>80억 분의 1</b>은 한 사람의 삶을 시뮬레이션합니다.\n\n" +
			"• 나라는 실제 출생 수에 따라 정해집니다 (UN, 2024)\n" +
			"• 사망 나이는 나라와 성별의 생명표를 따릅니다\n" +
			"• 학업, 일, 사랑, 이주, 질병 — 선택은 당신의 몫입니다\n" +
			"• 5, 15, 30, 50, 70세에 시간이 멈추고 질문을 던집니다\n\n" +
			"<i>힘든 일도 현실만큼 자주 일어나지만 자세히 묘사하지 않습니다. 15세 이상.</i>",
		LangChosen: "완료! 언어: 한국어 🇰🇷", PickLang: "언어를 선택하세요:",
		Short:       "무작위로 태어나 하나의 삶을 살아보세요 — 58개국의 실제 통계 기반.",
		Description: "매초 약 네 명의 아기가 태어납니다. 그중 한 명이 되어 보세요. 나라, 가족, 형편은 실제 통계로 정해지고, 학업과 일, 사랑과 선택으로 그 삶을 끝까지 살아갑니다.",
		CmdStart:    "시작", CmdPlay: "게임 열기", CmdLang: "언어 변경", CmdHelp: "작동 방식", Menu: "플레이",
	},
	"ja": {
		Native: "日本語", Flag: "🇯🇵",
		Welcome: "<b>こんにちは、{name}さん！</b>\n\n" +
			"地球では毎秒およそ4人の赤ちゃんが生まれています。いま、そのひとりが<b>あなた</b>です。\n\n" +
			"🎲  国と家族は実際の統計にもとづいてランダムに決まります\n" +
			"🌱  最初の言葉から最後の日まで、ひとつの人生を生きます\n" +
			"🌍  同じ瞬間に生まれた4人が、あなたのそばで生きていきます\n\n" +
			"<i>準備ができたら「生まれる」をタップしてください。</i>",
		Play: "✨ 生まれる", Language: "🌐 言語", About: "ℹ️ しくみ",
		AboutText: "<b>80億分の1</b>は、ひとりの人生のシミュレーションです。\n\n" +
			"• 国は実際の出生数で決まります（国連、2024年）\n" +
			"• 亡くなる年齢は国と性別ごとの生命表にもとづきます\n" +
			"• 学業、仕事、恋愛、移住、病気 — 選ぶのはあなたです\n" +
			"• 5・15・30・50・70歳で時間が止まり、ひとつ問いかけます\n\n" +
			"<i>つらい出来事も現実と同じ頻度で起こりますが、詳しくは描写しません。15歳以上。</i>",
		LangChosen: "完了！言語：日本語 🇯🇵", PickLang: "言語を選んでください：",
		Short:       "ランダムに生まれ、ひとつの人生を生きる — 58か国の実際の統計にもとづいて。",
		Description: "毎秒およそ4人の赤ちゃんが生まれています。そのひとりになってみてください。国・家族・暮らし向きは実際の統計で決まり、学業や仕事、恋愛と選択を重ねて最後まで生きていきます。",
		CmdStart:    "はじめる", CmdPlay: "ゲームを開く", CmdLang: "言語を変更", CmdHelp: "しくみ", Menu: "プレイ",
	},
	"zh-Hant": {
		Native: "繁體中文", Flag: "🇹🇼",
		Welcome: "<b>{name}，你好！</b>\n\n" +
			"地球上每秒約有四個嬰兒誕生。此刻，其中一個就是<b>你</b>。\n\n" +
			"🎲  國家與家庭依據真實統計隨機決定\n" +
			"🌱  從第一個字到最後一天，你將活過一段人生\n" +
			"🌍  同一秒出生的另外四個人，會在你身旁活出他們的一生\n\n" +
			"<i>準備好了就點「出生」。</i>",
		Play: "✨ 出生", Language: "🌐 語言", About: "ℹ️ 運作方式",
		AboutText: "<b>80億分之1</b>是一段人生的模擬。\n\n" +
			"• 國家依真實出生人數抽出（聯合國，2024）\n" +
			"• 死亡年齡依各國、各性別的生命表\n" +
			"• 學業、工作、愛情、移居與疾病——由你來選擇\n" +
			"• 在5、15、30、50與70歲時，時間會停下來問你一個問題\n\n" +
			"<i>艱難的事件與現實一樣常見，但不會詳細描寫。適合15歲以上。</i>",
		LangChosen: "完成！語言：繁體中文 🇹🇼", PickLang: "請選擇語言：",
		Short:       "隨機出生，活過一段人生——根據58個國家的真實統計。",
		Description: "每秒約有四個嬰兒出生。成為其中之一吧：國家、家庭與經濟狀況依真實統計決定，你將走完這段人生——求學、工作、愛與選擇。",
		CmdStart:    "開始", CmdPlay: "開啟遊戲", CmdLang: "變更語言", CmdHelp: "運作方式", Menu: "開始玩",
	},
	"zh-Hans": {
		Native: "简体中文", Flag: "🇨🇳",
		Welcome: "<b>{name}，你好！</b>\n\n" +
			"地球上每秒约有四个婴儿出生。此刻，其中一个就是<b>你</b>。\n\n" +
			"🎲  国家和家庭根据真实统计随机决定\n" +
			"🌱  从第一个字到最后一天，你将度过一段人生\n" +
			"🌍  同一秒出生的另外四个人，会在你身边度过他们的一生\n\n" +
			"<i>准备好了就点「出生」。</i>",
		Play: "✨ 出生", Language: "🌐 语言", About: "ℹ️ 玩法说明",
		AboutText: "<b>80亿分之1</b>是一段人生的模拟。\n\n" +
			"• 国家按真实出生人数抽取（联合国，2024）\n" +
			"• 死亡年龄依据各国、各性别的生命表\n" +
			"• 学业、工作、爱情、移居和疾病——由你来选择\n" +
			"• 在5、15、30、50和70岁时，时间会停下来问你一个问题\n\n" +
			"<i>艰难的事件与现实一样常见，但不会详细描写。适合15岁以上。</i>",
		LangChosen: "完成！语言：简体中文 🇨🇳", PickLang: "请选择语言：",
		Short:       "随机出生，度过一段人生——基于58个国家的真实统计。",
		Description: "每秒约有四个婴儿出生。成为其中之一吧：国家、家庭和经济状况由真实统计决定，你将走完这段人生——求学、工作、爱与选择。",
		CmdStart:    "开始", CmdPlay: "打开游戏", CmdLang: "更改语言", CmdHelp: "玩法说明", Menu: "开始玩",
	},
	"vi": {
		Native: "Tiếng Việt", Flag: "🇻🇳",
		Welcome: "<b>Xin chào, {name}!</b>\n\n" +
			"Mỗi giây trên Trái Đất có khoảng bốn em bé chào đời. Ngay lúc này, một trong số đó là <b>bạn</b>.\n\n" +
			"🎲  Quốc gia và gia đình được chọn ngẫu nhiên theo số liệu thật\n" +
			"🌱  Bạn sẽ sống một cuộc đời — từ tiếng nói đầu tiên đến ngày cuối cùng\n" +
			"🌍  Bốn người sinh cùng giây ấy sẽ sống bên cạnh bạn\n\n" +
			"<i>Nhấn «Chào đời» khi bạn sẵn sàng.</i>",
		Play: "✨ Chào đời", Language: "🌐 Ngôn ngữ", About: "ℹ️ Cách hoạt động",
		AboutText: "<b>1 trong 8 tỷ</b> là mô phỏng một cuộc đời con người.\n\n" +
			"• Quốc gia được chọn theo số ca sinh thực tế (LHQ, 2024)\n" +
			"• Tuổi mất theo bảng sống của từng nước và giới tính\n" +
			"• Học hành, công việc, tình yêu, di cư, bệnh tật — bạn tự lựa chọn\n" +
			"• Ở tuổi 5, 15, 30, 50 và 70, thời gian dừng lại và hỏi bạn một câu\n\n" +
			"<i>Những biến cố khó khăn xảy ra thường xuyên như ngoài đời nhưng không được mô tả chi tiết. Từ 15 tuổi.</i>",
		LangChosen: "Xong! Ngôn ngữ: Tiếng Việt 🇻🇳", PickLang: "Chọn ngôn ngữ:",
		Short:       "Chào đời ngẫu nhiên và sống một cuộc đời — dựa trên số liệu thật của 58 quốc gia.",
		Description: "Mỗi giây có khoảng bốn em bé chào đời. Hãy trở thành một trong số đó: quốc gia, gia đình và thu nhập được chọn theo số liệu thật, và bạn sống trọn cuộc đời ấy — học hành, làm việc, yêu thương và lựa chọn.",
		CmdStart:    "Bắt đầu", CmdPlay: "Mở trò chơi", CmdLang: "Đổi ngôn ngữ", CmdHelp: "Cách hoạt động", Menu: "Chơi",
	},
	"fr": {
		Native: "Français", Flag: "🇫🇷",
		Welcome: "<b>Bonjour, {name} !</b>\n\n" +
			"Chaque seconde, environ quatre bébés naissent sur Terre. En ce moment, l’un d’eux, c’est <b>vous</b>.\n\n" +
			"🎲  Le pays et la famille sont tirés au sort — d’après de vraies statistiques\n" +
			"🌱  Vous vivrez une seule vie, du premier mot au dernier jour\n" +
			"🌍  Quatre autres personnes nées à la même seconde vivront à vos côtés\n\n" +
			"<i>Touchez « Naître » quand vous êtes prêt·e.</i>",
		Play: "✨ Naître", Language: "🌐 Langue", About: "ℹ️ Comment ça marche",
		AboutText: "<b>1 sur 8 milliards</b> simule une vie humaine.\n\n" +
			"• Le pays est tiré selon le nombre réel de naissances (ONU, 2024)\n" +
			"• L’âge du décès suit les tables de mortalité par pays et par sexe\n" +
			"• Études, travail, amour, migration, maladie — à vous de choisir\n" +
			"• À 5, 15, 30, 50 et 70 ans, le temps s’arrête et vous pose une question\n\n" +
			"<i>Les épreuves arrivent aussi souvent que dans la vraie vie, sans jamais être détaillées. Dès 15 ans.</i>",
		LangChosen: "C’est fait ! Langue : français 🇫🇷", PickLang: "Choisissez une langue :",
		Short:       "Naissez au hasard et vivez une vie — d’après les vraies statistiques de 58 pays.",
		Description: "Environ quatre bébés naissent chaque seconde. Devenez l’un d’eux : pays, famille et revenus sont tirés de vraies statistiques, et vous vivez cette vie jusqu’au bout — études, travail, amour et choix.",
		CmdStart:    "Commencer", CmdPlay: "Ouvrir le jeu", CmdLang: "Changer de langue", CmdHelp: "Comment ça marche", Menu: "Jouer",
	},
	"th": {
		Native: "ไทย", Flag: "🇹🇭",
		Welcome: "<b>สวัสดี {name}!</b>\n\n" +
			"ทุกวินาทีมีทารกเกิดบนโลกประมาณสี่คน และตอนนี้หนึ่งในนั้นคือ<b>คุณ</b>\n\n" +
			"🎲  ประเทศและครอบครัวถูกสุ่มตามสถิติจริง\n" +
			"🌱  คุณจะใช้ชีวิตหนึ่งชีวิต ตั้งแต่คำแรกจนถึงวันสุดท้าย\n" +
			"🌍  อีกสี่คนที่เกิดในวินาทีเดียวกันจะใช้ชีวิตอยู่เคียงข้างคุณ\n\n" +
			"<i>แตะ «เกิด» เมื่อคุณพร้อม</i>",
		Play: "✨ เกิด", Language: "🌐 ภาษา", About: "ℹ️ วิธีการทำงาน",
		AboutText: "<b>1 ใน 8 พันล้าน</b> คือการจำลองชีวิตมนุษย์หนึ่งชีวิต\n\n" +
			"• ประเทศถูกสุ่มตามจำนวนการเกิดจริง (UN, 2024)\n" +
			"• อายุเมื่อเสียชีวิตอิงตามตารางชีพของแต่ละประเทศและเพศ\n" +
			"• การเรียน งาน ความรัก การย้ายถิ่น และความเจ็บป่วย — คุณเป็นผู้เลือก\n" +
			"• ที่อายุ 5, 15, 30, 50 และ 70 ปี เวลาจะหยุดและถามคำถามหนึ่งข้อ\n\n" +
			"<i>เหตุการณ์ยากลำบากเกิดขึ้นบ่อยเท่าชีวิตจริง แต่จะไม่บรรยายรายละเอียด สำหรับอายุ 15 ปีขึ้นไป</i>",
		LangChosen: "เรียบร้อย! ภาษา: ไทย 🇹🇭", PickLang: "เลือกภาษา:",
		Short:       "เกิดแบบสุ่มและใช้ชีวิตหนึ่งชีวิต — อิงจากสถิติจริงของ 58 ประเทศ",
		Description: "ทุกวินาทีมีทารกเกิดประมาณสี่คน มาเป็นหนึ่งในนั้น: ประเทศ ครอบครัว และฐานะถูกสุ่มจากสถิติจริง แล้วใช้ชีวิตนั้นจนถึงที่สุด — การเรียน งาน ความรัก และการเลือก",
		CmdStart:    "เริ่ม", CmdPlay: "เปิดเกม", CmdLang: "เปลี่ยนภาษา", CmdHelp: "วิธีการทำงาน", Menu: "เล่น",
	},
	"es": {
		Native: "Español", Flag: "🇪🇸",
		Welcome: "<b>¡Hola, {name}!</b>\n\n" +
			"Cada segundo nacen en la Tierra unos cuatro bebés. Ahora mismo, uno de ellos eres <b>tú</b>.\n\n" +
			"🎲  El país y la familia se sortean con estadísticas reales\n" +
			"🌱  Vivirás una sola vida, de la primera palabra al último día\n" +
			"🌍  Otras cuatro personas nacidas en el mismo segundo vivirán a tu lado\n\n" +
			"<i>Pulsa «Nacer» cuando estés listo.</i>",
		Play: "✨ Nacer", Language: "🌐 Idioma", About: "ℹ️ Cómo funciona",
		AboutText: "<b>1 entre 8 mil millones</b> simula una vida humana.\n\n" +
			"• El país se sortea según los nacimientos reales (ONU, 2024)\n" +
			"• La edad de muerte sigue las tablas de vida por país y sexo\n" +
			"• Estudios, trabajo, amor, migración y enfermedad: tú decides\n" +
			"• A los 5, 15, 30, 50 y 70 años el tiempo se detiene y te hace una pregunta\n\n" +
			"<i>Los momentos duros ocurren tan a menudo como en la vida real, pero nunca se muestran en detalle. Desde 15 años.</i>",
		LangChosen: "¡Listo! Idioma: español 🇪🇸", PickLang: "Elige un idioma:",
		Short:       "Nace al azar y vive una vida, con estadísticas reales de 58 países.",
		Description: "Cada segundo nacen unos cuatro bebés. Conviértete en uno de ellos: país, familia e ingresos salen de estadísticas reales, y vives esa vida hasta el final — estudios, trabajo, amor y decisiones.",
		CmdStart:    "Empezar", CmdPlay: "Abrir el juego", CmdLang: "Cambiar idioma", CmdHelp: "Cómo funciona", Menu: "Jugar",
	},
	"de": {
		Native: "Deutsch", Flag: "🇩🇪",
		Welcome: "<b>Hallo, {name}!</b>\n\n" +
			"Jede Sekunde kommen auf der Erde etwa vier Babys zur Welt. Gerade eben ist eines davon <b>du</b>.\n\n" +
			"🎲  Land und Familie werden nach echten Statistiken ausgelost\n" +
			"🌱  Du lebst ein Leben — vom ersten Wort bis zum letzten Tag\n" +
			"🌍  Vier andere, in derselben Sekunde geboren, leben neben dir\n\n" +
			"<i>Tippe auf „Geboren werden“, wenn du bereit bist.</i>",
		Play: "✨ Geboren werden", Language: "🌐 Sprache", About: "ℹ️ So funktioniert’s",
		AboutText: "<b>1 von 8 Milliarden</b> simuliert ein Menschenleben.\n\n" +
			"• Das Land wird nach echten Geburtenzahlen ausgelost (UN, 2024)\n" +
			"• Das Sterbealter folgt Sterbetafeln nach Land und Geschlecht\n" +
			"• Schule, Arbeit, Liebe, Auswanderung, Krankheit — du entscheidest\n" +
			"• Mit 5, 15, 30, 50 und 70 hält die Zeit an und stellt dir eine Frage\n\n" +
			"<i>Schweres passiert so oft wie im echten Leben, wird aber nie im Detail gezeigt. Ab 15 Jahren.</i>",
		LangChosen: "Fertig! Sprache: Deutsch 🇩🇪", PickLang: "Sprache wählen:",
		Short:       "Zufällig geboren werden und ein Leben leben — nach echten Daten aus 58 Ländern.",
		Description: "Jede Sekunde werden etwa vier Babys geboren. Werde eines davon: Land, Familie und Einkommen kommen aus echten Statistiken, und du lebst dieses Leben bis zum Ende — Schule, Arbeit, Liebe und Entscheidungen.",
		CmdStart:    "Starten", CmdPlay: "Spiel öffnen", CmdLang: "Sprache ändern", CmdHelp: "So funktioniert’s", Menu: "Spielen",
	},
	"pt": {
		Native: "Português", Flag: "🇧🇷",
		Welcome: "<b>Olá, {name}!</b>\n\n" +
			"A cada segundo nascem cerca de quatro bebês na Terra. Agora mesmo, um deles é <b>você</b>.\n\n" +
			"🎲  País e família são sorteados com base em estatísticas reais\n" +
			"🌱  Você viverá uma vida, da primeira palavra ao último dia\n" +
			"🌍  Outras quatro pessoas nascidas no mesmo segundo viverão ao seu lado\n\n" +
			"<i>Toque em «Nascer» quando estiver pronto.</i>",
		Play: "✨ Nascer", Language: "🌐 Idioma", About: "ℹ️ Como funciona",
		AboutText: "<b>1 em 8 bilhões</b> simula uma vida humana.\n\n" +
			"• O país é sorteado pelo número real de nascimentos (ONU, 2024)\n" +
			"• A idade da morte segue as tábuas de vida por país e sexo\n" +
			"• Estudo, trabalho, amor, migração e doença — as escolhas são suas\n" +
			"• Aos 5, 15, 30, 50 e 70 anos o tempo para e faz uma pergunta\n\n" +
			"<i>Momentos difíceis acontecem tão frequentemente quanto na vida real, mas nunca são mostrados em detalhe. A partir de 15 anos.</i>",
		LangChosen: "Pronto! Idioma: português 🇧🇷", PickLang: "Escolha um idioma:",
		Short:       "Nasça ao acaso e viva uma vida — com estatísticas reais de 58 países.",
		Description: "A cada segundo nascem cerca de quatro bebês. Seja um deles: país, família e renda vêm de estatísticas reais, e você vive essa vida até o fim — estudos, trabalho, amor e escolhas.",
		CmdStart:    "Começar", CmdPlay: "Abrir o jogo", CmdLang: "Mudar idioma", CmdHelp: "Como funciona", Menu: "Jogar",
	},
	"tr": {
		Native: "Türkçe", Flag: "🇹🇷",
		Welcome: "<b>Merhaba, {name}!</b>\n\n" +
			"Dünyada her saniye yaklaşık dört bebek doğuyor. Şu anda bunlardan biri <b>sensin</b>.\n\n" +
			"🎲  Ülke ve aile gerçek istatistiklere göre rastgele belirlenir\n" +
			"🌱  İlk kelimeden son güne kadar tek bir hayat yaşarsın\n" +
			"🌍  Aynı saniyede doğan dört kişi de yanında yaşar\n\n" +
			"<i>Hazır olduğunda «Doğ» düğmesine dokun.</i>",
		Play: "✨ Doğ", Language: "🌐 Dil", About: "ℹ️ Nasıl çalışır",
		AboutText: "<b>8 Milyarda 1</b>, bir insan hayatının simülasyonudur.\n\n" +
			"• Ülke gerçek doğum sayılarına göre seçilir (BM, 2024)\n" +
			"• Ölüm yaşı ülke ve cinsiyete göre hayat tablolarını izler\n" +
			"• Okul, iş, aşk, göç ve hastalık — seçimler senin\n" +
			"• 5, 15, 30, 50 ve 70 yaşlarında zaman durur ve bir soru sorar\n\n" +
			"<i>Zor olaylar gerçek hayattaki kadar sık yaşanır ama ayrıntılı gösterilmez. 15 yaş ve üzeri.</i>",
		LangChosen: "Tamam! Dil: Türkçe 🇹🇷", PickLang: "Bir dil seç:",
		Short:       "Rastgele doğ ve tek bir hayat yaşa — 58 ülkenin gerçek istatistikleriyle.",
		Description: "Her saniye yaklaşık dört bebek doğuyor. Onlardan biri ol: ülke, aile ve gelir gerçek istatistiklerden gelir ve o hayatı sonuna kadar yaşarsın — okul, iş, aşk ve seçimler.",
		CmdStart:    "Başla", CmdPlay: "Oyunu aç", CmdLang: "Dili değiştir", CmdHelp: "Nasıl çalışır", Menu: "Oyna",
	},
	"id": {
		Native: "Bahasa Indonesia", Flag: "🇮🇩",
		Welcome: "<b>Halo, {name}!</b>\n\n" +
			"Setiap detik sekitar empat bayi lahir di Bumi. Saat ini, salah satunya adalah <b>kamu</b>.\n\n" +
			"🎲  Negara dan keluarga diundi berdasarkan statistik nyata\n" +
			"🌱  Kamu akan menjalani satu kehidupan, dari kata pertama hingga hari terakhir\n" +
			"🌍  Empat orang lain yang lahir di detik yang sama akan hidup di sampingmu\n\n" +
			"<i>Ketuk «Lahir» saat kamu siap.</i>",
		Play: "✨ Lahir", Language: "🌐 Bahasa", About: "ℹ️ Cara kerjanya",
		AboutText: "<b>1 dari 8 Miliar</b> adalah simulasi satu kehidupan manusia.\n\n" +
			"• Negara diundi berdasarkan jumlah kelahiran nyata (PBB, 2024)\n" +
			"• Usia meninggal mengikuti tabel kehidupan per negara dan jenis kelamin\n" +
			"• Sekolah, kerja, cinta, merantau, dan sakit — kamu yang memilih\n" +
			"• Di usia 5, 15, 30, 50, dan 70, waktu berhenti dan mengajukan satu pertanyaan\n\n" +
			"<i>Peristiwa berat terjadi sesering di kehidupan nyata, tetapi tidak pernah ditampilkan secara rinci. Usia 15+.</i>",
		LangChosen: "Selesai! Bahasa: Indonesia 🇮🇩", PickLang: "Pilih bahasa:",
		Short:       "Lahir secara acak dan jalani satu kehidupan — berdasarkan statistik nyata dari 58 negara.",
		Description: "Setiap detik sekitar empat bayi lahir. Jadilah salah satunya: negara, keluarga, dan penghasilan diambil dari statistik nyata, lalu jalani hidup itu sampai akhir — sekolah, kerja, cinta, dan pilihan.",
		CmdStart:    "Mulai", CmdPlay: "Buka game", CmdLang: "Ganti bahasa", CmdHelp: "Cara kerjanya", Menu: "Main",
	},
	"it": {
		Native: "Italiano", Flag: "🇮🇹",
		Welcome: "<b>Ciao, {name}!</b>\n\n" +
			"Ogni secondo sulla Terra nascono circa quattro bambini. Proprio adesso, uno di loro sei <b>tu</b>.\n\n" +
			"🎲  Paese e famiglia vengono estratti in base a statistiche reali\n" +
			"🌱  Vivrai una sola vita, dalla prima parola all’ultimo giorno\n" +
			"🌍  Altre quattro persone nate nello stesso secondo vivranno accanto a te\n\n" +
			"<i>Tocca «Nasci» quando sei pronto.</i>",
		Play: "✨ Nasci", Language: "🌐 Lingua", About: "ℹ️ Come funziona",
		AboutText: "<b>1 su 8 miliardi</b> simula una vita umana.\n\n" +
			"• Il paese è estratto in base alle nascite reali (ONU, 2024)\n" +
			"• L’età di morte segue le tavole di mortalità per paese e sesso\n" +
			"• Studio, lavoro, amore, emigrazione e malattia: scegli tu\n" +
			"• A 5, 15, 30, 50 e 70 anni il tempo si ferma e ti fa una domanda\n\n" +
			"<i>I momenti difficili accadono spesso quanto nella vita reale, ma non vengono mai mostrati nel dettaglio. Dai 15 anni.</i>",
		LangChosen: "Fatto! Lingua: italiano 🇮🇹", PickLang: "Scegli una lingua:",
		Short:       "Nasci a caso e vivi una vita — con statistiche reali di 58 paesi.",
		Description: "Ogni secondo nascono circa quattro bambini. Diventa uno di loro: paese, famiglia e reddito vengono da statistiche reali, e vivi quella vita fino alla fine — studio, lavoro, amore e scelte.",
		CmdStart:    "Inizia", CmdPlay: "Apri il gioco", CmdLang: "Cambia lingua", CmdHelp: "Come funziona", Menu: "Gioca",
	},
}

// pickLang сопоставляет language_code Telegram с языками игры.
func pickLang(code string) string {
	code = strings.ToLower(code)
	switch {
	case code == "":
		return "en"
	case strings.HasPrefix(code, "zh"):
		if strings.Contains(code, "tw") || strings.Contains(code, "hk") || strings.Contains(code, "hant") {
			return "zh-Hant"
		}
		return "zh-Hans"
	case strings.HasPrefix(code, "pt"):
		return "pt"
	}
	for _, p := range []string{"ru", "uk", "be", "kk", "uz", "ky", "tg", "hy", "az", "ka"} {
		if strings.HasPrefix(code, p) {
			return "ru"
		}
	}
	short := code
	if len(short) > 2 {
		short = short[:2]
	}
	if _, ok := T[short]; ok {
		return short
	}
	return "en"
}

// tgLangCode — код языка для setMyCommands/setMyDescription.
func tgLangCode(l string) string {
	switch l {
	case "zh-Hant", "zh-Hans":
		return "zh"
	}
	return l
}

var backText = map[string]string{
	"ru": "⬅️ Назад", "en": "⬅️ Back", "ko": "⬅️ 뒤로", "ja": "⬅️ 戻る", "zh-Hant": "⬅️ 返回", "zh-Hans": "⬅️ 返回",
	"vi": "⬅️ Quay lại", "fr": "⬅️ Retour", "th": "⬅️ กลับ", "es": "⬅️ Atrás", "de": "⬅️ Zurück", "pt": "⬅️ Voltar",
	"tr": "⬅️ Geri", "id": "⬅️ Kembali", "it": "⬅️ Indietro",
}

// pickerCaption — экран выбора языка, понятный на любом языке.
const pickerCaption = "🌍 <b>1 / 8 000 000 000</b>\n\n" +
	"Choose your language\n" +
	"Выберите язык · Elige tu idioma\n" +
	"言語を選択 · 언어 선택 · 选择语言\n" +
	"Choisissez la langue · Sprache wählen\n" +
	"Dil seçin · Pilih bahasa · Scegli la lingua\n" +
	"Chọn ngôn ngữ · เลือกภาษา · Escolha o idioma"

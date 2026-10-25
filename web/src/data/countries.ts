import { getLang, regionName, t } from '../i18n'

// Приблизительные значения по открытым данным ООН (WPP 2024), Всемирного банка,
// ВОЗ, ЮНИСЕФ и ЮНЕСКО. Округлены — это игра, а не справочник.

export type Region =
  | 'south_asia'
  | 'east_asia'
  | 'se_asia'
  | 'africa_west'
  | 'africa_central'
  | 'africa_east'
  | 'africa_south'
  | 'mena'
  | 'europe'
  | 'cis'
  | 'latam'
  | 'north_america'
  | 'oceania'

export interface Country {
  id: string
  name: string
  /** в предложном падеже: «в Индии» */
  inName: string
  flag: string
  /** рождений в год, тыс. */
  births: number
  /** ожидаемая продолжительность жизни [мужчины, женщины] */
  le: [number, number]
  /** смертность до 5 лет, на 1000 */
  u5: number
  /** ВВП на душу по ППС, $ */
  gdp: number
  gini: number
  /** ожидаемые годы обучения */
  school: number
  /** городское население, % */
  urban: number
  /** охват высшим образованием, % */
  tertiary: number
  /** пользователи интернета, % */
  internet: number
  /** курение [м, ж], % */
  smoke: [number, number]
  /** браки до 18 лет у девушек, % */
  childMarriage: number
  region: Region
  names: string
  religions: [string, number][]
  cities: string[]
}

export const COUNTRIES: Country[] = [
  { id: 'IN', name: 'Индия', inName: 'Индии', flag: '🇮🇳', births: 23200, le: [70.6, 73.6], u5: 29, gdp: 9200, gini: 0.33, school: 12.2, urban: 36, tertiary: 32, internet: 46, smoke: [42, 14], childMarriage: 23, region: 'south_asia', names: 'indian', religions: [['Индуизм', 0.8], ['Ислам', 0.14], ['Христианство', 0.025], ['Сикхизм', 0.017]], cities: ['Мумбаи', 'Дели', 'Бангалор', 'Калькутта', 'Ченнаи'] },
  { id: 'CN', name: 'Китай', inName: 'Китае', flag: '🇨🇳', births: 9020, le: [75.2, 80.9], u5: 7, gdp: 23300, gini: 0.37, school: 14.2, urban: 65, tertiary: 64, internet: 77, smoke: [50, 2], childMarriage: 3, region: 'east_asia', names: 'chinese', religions: [['Без религии', 0.74], ['Буддизм', 0.18], ['Христианство', 0.05], ['Ислам', 0.02]], cities: ['Шанхай', 'Пекин', 'Чунцин', 'Гуанчжоу', 'Шэньчжэнь'] },
  { id: 'NG', name: 'Нигерия', inName: 'Нигерии', flag: '🇳🇬', births: 7600, le: [53.5, 55.6], u5: 105, gdp: 5900, gini: 0.35, school: 10, urban: 54, tertiary: 12, internet: 45, smoke: [8, 1], childMarriage: 30, region: 'africa_west', names: 'nigerian', religions: [['Ислам', 0.5], ['Христианство', 0.48], ['Традиционные верования', 0.02]], cities: ['Лагос', 'Кано', 'Ибадан', 'Абуджа'] },
  { id: 'PK', name: 'Пакистан', inName: 'Пакистане', flag: '🇵🇰', births: 6900, le: [65.4, 69.9], u5: 60, gdp: 6400, gini: 0.3, school: 8.7, urban: 38, tertiary: 12, internet: 33, smoke: [32, 6], childMarriage: 18, region: 'south_asia', names: 'pakistani', religions: [['Ислам', 0.96], ['Индуизм', 0.02], ['Христианство', 0.02]], cities: ['Карачи', 'Лахор', 'Фейсалабад', 'Равалпинди'] },
  { id: 'ID', name: 'Индонезия', inName: 'Индонезии', flag: '🇮🇩', births: 4500, le: [69, 73.3], u5: 21, gdp: 15000, gini: 0.38, school: 13.6, urban: 58, tertiary: 39, internet: 69, smoke: [65, 3], childMarriage: 16, region: 'se_asia', names: 'indonesian', religions: [['Ислам', 0.87], ['Христианство', 0.1], ['Индуизм', 0.017]], cities: ['Джакарта', 'Сурабая', 'Бандунг', 'Медан'] },
  { id: 'CD', name: 'ДР Конго', inName: 'ДР Конго', flag: '🇨🇩', births: 4400, le: [60.1, 63.7], u5: 76, gdp: 1550, gini: 0.42, school: 9.9, urban: 47, tertiary: 7, internet: 27, smoke: [21, 2], childMarriage: 29, region: 'africa_central', names: 'francophone', religions: [['Христианство', 0.93], ['Традиционные верования', 0.05], ['Ислам', 0.015]], cities: ['Киншаса', 'Лубумбаши', 'Мбужи-Майи'] },
  { id: 'ET', name: 'Эфиопия', inName: 'Эфиопии', flag: '🇪🇹', births: 4100, le: [63.7, 68.4], u5: 47, gdp: 3000, gini: 0.35, school: 8.8, urban: 23, tertiary: 9, internet: 19, smoke: [8, 1], childMarriage: 40, region: 'africa_east', names: 'ethiopian', religions: [['Православие', 0.43], ['Ислам', 0.34], ['Протестантизм', 0.19]], cities: ['Аддис-Абеба', 'Дыре-Дауа', 'Мэкэле'] },
  { id: 'US', name: 'США', inName: 'США', flag: '🇺🇸', births: 3600, le: [75.8, 81.1], u5: 6, gdp: 80000, gini: 0.41, school: 16.3, urban: 83, tertiary: 79, internet: 92, smoke: [15, 11], childMarriage: 0, region: 'north_america', names: 'english', religions: [['Христианство', 0.63], ['Без религии', 0.29], ['Иудаизм', 0.02], ['Ислам', 0.01]], cities: ['Нью-Йорк', 'Лос-Анджелес', 'Чикаго', 'Хьюстон'] },
  { id: 'BD', name: 'Бангладеш', inName: 'Бангладеш', flag: '🇧🇩', births: 3400, le: [72, 75.8], u5: 29, gdp: 8600, gini: 0.32, school: 12.4, urban: 40, tertiary: 23, internet: 39, smoke: [44, 24], childMarriage: 51, region: 'south_asia', names: 'bengali', religions: [['Ислам', 0.91], ['Индуизм', 0.08]], cities: ['Дакка', 'Читтагонг', 'Кхулна'] },
  { id: 'BR', name: 'Бразилия', inName: 'Бразилии', flag: '🇧🇷', births: 2500, le: [72.4, 78.9], u5: 14, gdp: 20500, gini: 0.52, school: 15.6, urban: 88, tertiary: 57, internet: 84, smoke: [15, 9], childMarriage: 26, region: 'latam', names: 'portuguese', religions: [['Католицизм', 0.5], ['Протестантизм', 0.31], ['Без религии', 0.1]], cities: ['Сан-Паулу', 'Рио-де-Жанейро', 'Белу-Оризонти', 'Салвадор'] },
  { id: 'EG', name: 'Египет', inName: 'Египте', flag: '🇪🇬', births: 2200, le: [68.5, 73.4], u5: 19, gdp: 17000, gini: 0.32, school: 13.1, urban: 43, tertiary: 38, internet: 72, smoke: [48, 1], childMarriage: 17, region: 'mena', names: 'arabic', religions: [['Ислам', 0.9], ['Христианство', 0.1]], cities: ['Каир', 'Александрия', 'Гиза'] },
  { id: 'PH', name: 'Филиппины', inName: 'Филиппинах', flag: '🇵🇭', births: 2100, le: [66.8, 73.2], u5: 26, gdp: 10500, gini: 0.41, school: 13.1, urban: 48, tertiary: 35, internet: 73, smoke: [37, 6], childMarriage: 15, region: 'se_asia', names: 'filipino', religions: [['Католицизм', 0.79], ['Протестантизм', 0.1], ['Ислам', 0.06]], cities: ['Манила', 'Кесон-Сити', 'Давао', 'Себу'] },
  { id: 'TZ', name: 'Танзания', inName: 'Танзании', flag: '🇹🇿', births: 2200, le: [65, 69.4], u5: 43, gdp: 3600, gini: 0.4, school: 8.1, urban: 37, tertiary: 8, internet: 32, smoke: [15, 2], childMarriage: 29, region: 'africa_east', names: 'swahili', religions: [['Христианство', 0.63], ['Ислам', 0.34]], cities: ['Дар-эс-Салам', 'Мванза', 'Аруша', 'Додома'] },
  { id: 'MX', name: 'Мексика', inName: 'Мексике', flag: '🇲🇽', births: 1900, le: [72.1, 78.1], u5: 13, gdp: 23800, gini: 0.44, school: 14.2, urban: 81, tertiary: 46, internet: 79, smoke: [19, 6], childMarriage: 21, region: 'latam', names: 'hispanic', religions: [['Католицизм', 0.78], ['Протестантизм', 0.11], ['Без религии', 0.08]], cities: ['Мехико', 'Гвадалахара', 'Монтеррей', 'Пуэбла'] },
  { id: 'UG', name: 'Уганда', inName: 'Уганде', flag: '🇺🇬', births: 1600, le: [65, 70], u5: 40, gdp: 2900, gini: 0.43, school: 10.1, urban: 26, tertiary: 5, internet: 27, smoke: [13, 2], childMarriage: 34, region: 'africa_east', names: 'swahili', religions: [['Католицизм', 0.39], ['Англиканство', 0.32], ['Ислам', 0.14], ['Пятидесятники', 0.11]], cities: ['Кампала', 'Гулу', 'Мбарара'] },
  { id: 'SD', name: 'Судан', inName: 'Судане', flag: '🇸🇩', births: 1500, le: [63, 69], u5: 54, gdp: 3500, gini: 0.34, school: 7.7, urban: 36, tertiary: 17, internet: 29, smoke: [22, 1], childMarriage: 34, region: 'mena', names: 'arabic', religions: [['Ислам', 0.97], ['Христианство', 0.03]], cities: ['Хартум', 'Омдурман', 'Порт-Судан'] },
  { id: 'AF', name: 'Афганистан', inName: 'Афганистане', flag: '🇦🇫', births: 1500, le: [63.7, 68], u5: 56, gdp: 2100, gini: 0.3, school: 7, urban: 27, tertiary: 5, internet: 18, smoke: [21, 3], childMarriage: 28, region: 'south_asia', names: 'afghan', religions: [['Ислам', 0.998]], cities: ['Кабул', 'Герат', 'Кандагар', 'Мазари-Шариф'] },
  { id: 'KE', name: 'Кения', inName: 'Кении', flag: '🇰🇪', births: 1500, le: [61.5, 65.5], u5: 37, gdp: 6000, gini: 0.39, school: 10.7, urban: 29, tertiary: 12, internet: 40, smoke: [20, 1], childMarriage: 23, region: 'africa_east', names: 'swahili', religions: [['Протестантизм', 0.5], ['Католицизм', 0.2], ['Ислам', 0.11]], cities: ['Найроби', 'Момбаса', 'Кисуму', 'Накуру'] },
  { id: 'AO', name: 'Ангола', inName: 'Анголе', flag: '🇦🇴', births: 1400, le: [60.6, 65.6], u5: 64, gdp: 8000, gini: 0.51, school: 12.2, urban: 68, tertiary: 10, internet: 39, smoke: [14, 2], childMarriage: 30, region: 'africa_central', names: 'lusophone_africa', religions: [['Католицизм', 0.44], ['Протестантизм', 0.38], ['Традиционные верования', 0.12]], cities: ['Луанда', 'Уамбо', 'Лобиту'] },
  { id: 'NE', name: 'Нигер', inName: 'Нигере', flag: '🇳🇪', births: 1200, le: [61, 63.6], u5: 115, gdp: 1600, gini: 0.37, school: 6.5, urban: 17, tertiary: 4, internet: 17, smoke: [13, 1], childMarriage: 76, region: 'africa_west', names: 'hausa', religions: [['Ислам', 0.99]], cities: ['Ниамей', 'Зиндер', 'Маради'] },
  { id: 'MZ', name: 'Мозамбик', inName: 'Мозамбике', flag: '🇲🇿', births: 1200, le: [57.5, 63.5], u5: 67, gdp: 1500, gini: 0.54, school: 10, urban: 38, tertiary: 7, internet: 20, smoke: [25, 4], childMarriage: 53, region: 'africa_east', names: 'lusophone_africa', religions: [['Протестантизм', 0.33], ['Католицизм', 0.27], ['Ислам', 0.19]], cities: ['Мапуту', 'Бейра', 'Нампула'] },
  { id: 'VN', name: 'Вьетнам', inName: 'Вьетнаме', flag: '🇻🇳', births: 1400, le: [70.1, 79.3], u5: 20, gdp: 14000, gini: 0.36, school: 13, urban: 39, tertiary: 42, internet: 79, smoke: [42, 2], childMarriage: 15, region: 'se_asia', names: 'vietnamese', religions: [['Без религии', 0.73], ['Буддизм', 0.15], ['Католицизм', 0.07]], cities: ['Хошимин', 'Ханой', 'Хайфон', 'Дананг'] },
  { id: 'RU', name: 'Россия', inName: 'России', flag: '🇷🇺', births: 1260, le: [65.6, 76.1], u5: 5, gdp: 39800, gini: 0.36, school: 15.8, urban: 75, tertiary: 85, internet: 90, smoke: [41, 13], childMarriage: 6, region: 'cis', names: 'russian', religions: [['Православие', 0.7], ['Без религии', 0.15], ['Ислам', 0.1]], cities: ['Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань'] },
  { id: 'IR', name: 'Иран', inName: 'Иране', flag: '🇮🇷', births: 1100, le: [72.7, 78.2], u5: 12, gdp: 17000, gini: 0.4, school: 14.9, urban: 77, tertiary: 58, internet: 79, smoke: [20, 2], childMarriage: 17, region: 'mena', names: 'persian', religions: [['Ислам', 0.99]], cities: ['Тегеран', 'Мешхед', 'Исфахан', 'Шираз'] },
  { id: 'JP', name: 'Япония', inName: 'Японии', flag: '🇯🇵', births: 730, le: [81.1, 87.1], u5: 2, gdp: 49000, gini: 0.33, school: 15.2, urban: 92, tertiary: 65, internet: 87, smoke: [27, 7], childMarriage: 0, region: 'east_asia', names: 'japanese', religions: [['Синтоизм и буддизм', 0.7], ['Без религии', 0.27], ['Христианство', 0.01]], cities: ['Токио', 'Осака', 'Нагоя', 'Саппоро'] },
  { id: 'TR', name: 'Турция', inName: 'Турции', flag: '🇹🇷', births: 960, le: [74, 79.6], u5: 9, gdp: 41000, gini: 0.44, school: 16.6, urban: 77, tertiary: 80, internet: 83, smoke: [41, 19], childMarriage: 15, region: 'mena', names: 'turkish', religions: [['Ислам', 0.98]], cities: ['Стамбул', 'Анкара', 'Измир', 'Бурса'] },
  { id: 'DE', name: 'Германия', inName: 'Германии', flag: '🇩🇪', births: 690, le: [78.6, 83.3], u5: 4, gdp: 66000, gini: 0.32, school: 17, urban: 77, tertiary: 74, internet: 92, smoke: [25, 19], childMarriage: 0, region: 'europe', names: 'german', religions: [['Христианство', 0.5], ['Без религии', 0.43], ['Ислам', 0.05]], cities: ['Берлин', 'Гамбург', 'Мюнхен', 'Кёльн'] },
  { id: 'FR', name: 'Франция', inName: 'Франции', flag: '🇫🇷', births: 680, le: [80, 85.7], u5: 4, gdp: 58000, gini: 0.32, school: 15.8, urban: 81, tertiary: 68, internet: 85, smoke: [33, 30], childMarriage: 0, region: 'europe', names: 'french', religions: [['Католицизм', 0.47], ['Без религии', 0.4], ['Ислам', 0.08]], cities: ['Париж', 'Марсель', 'Лион', 'Тулуза'] },
  { id: 'GB', name: 'Великобритания', inName: 'Великобритании', flag: '🇬🇧', births: 680, le: [79, 82.9], u5: 4, gdp: 54000, gini: 0.33, school: 17.3, urban: 84, tertiary: 69, internet: 96, smoke: [16, 13], childMarriage: 0, region: 'europe', names: 'english', religions: [['Христианство', 0.46], ['Без религии', 0.37], ['Ислам', 0.06]], cities: ['Лондон', 'Бирмингем', 'Манчестер', 'Глазго'] },
  { id: 'ML', name: 'Мали', inName: 'Мали', flag: '🇲🇱', births: 900, le: [59.5, 61.5], u5: 93, gdp: 2700, gini: 0.36, school: 7.4, urban: 46, tertiary: 5, internet: 35, smoke: [22, 2], childMarriage: 54, region: 'africa_west', names: 'sahel', religions: [['Ислам', 0.95], ['Христианство', 0.03]], cities: ['Бамако', 'Сикасо', 'Мопти'] },
  { id: 'CM', name: 'Камерун', inName: 'Камеруне', flag: '🇨🇲', births: 900, le: [61, 64.5], u5: 68, gdp: 4700, gini: 0.47, school: 12.1, urban: 59, tertiary: 15, internet: 46, smoke: [13, 1], childMarriage: 30, region: 'africa_central', names: 'francophone', religions: [['Христианство', 0.66], ['Ислам', 0.24], ['Традиционные верования', 0.07]], cities: ['Дуала', 'Яунде', 'Гаруа'] },
  { id: 'GH', name: 'Гана', inName: 'Гане', flag: '🇬🇭', births: 900, le: [62.6, 67.2], u5: 42, gdp: 6800, gini: 0.43, school: 12.5, urban: 59, tertiary: 20, internet: 70, smoke: [5, 1], childMarriage: 19, region: 'africa_west', names: 'ghanaian', religions: [['Христианство', 0.71], ['Ислам', 0.2], ['Традиционные верования', 0.03]], cities: ['Аккра', 'Кумаси', 'Тамале'] },
  { id: 'CI', name: 'Кот-д’Ивуар', inName: 'Кот-д’Ивуаре', flag: '🇨🇮', births: 900, le: [58.5, 62.5], u5: 72, gdp: 6600, gini: 0.37, school: 10.6, urban: 53, tertiary: 10, internet: 38, smoke: [18, 1], childMarriage: 27, region: 'africa_west', names: 'francophone', religions: [['Ислам', 0.42], ['Христианство', 0.39], ['Традиционные верования', 0.08]], cities: ['Абиджан', 'Буаке', 'Ямусукро'] },
  { id: 'YE', name: 'Йемен', inName: 'Йемене', flag: '🇾🇪', births: 1000, le: [61.5, 67], u5: 60, gdp: 2000, gini: 0.37, school: 9, urban: 39, tertiary: 10, internet: 27, smoke: [31, 8], childMarriage: 32, region: 'mena', names: 'arabic', religions: [['Ислам', 0.99]], cities: ['Сана', 'Аден', 'Таиз'] },
  { id: 'MM', name: 'Мьянма', inName: 'Мьянме', flag: '🇲🇲', births: 900, le: [64, 70.6], u5: 40, gdp: 5000, gini: 0.31, school: 10.7, urban: 32, tertiary: 19, internet: 44, smoke: [53, 19], childMarriage: 16, region: 'se_asia', names: 'burmese', religions: [['Буддизм', 0.88], ['Христианство', 0.06], ['Ислам', 0.04]], cities: ['Янгон', 'Мандалай', 'Нейпьидо'] },
  { id: 'ZA', name: 'ЮАР', inName: 'ЮАР', flag: '🇿🇦', births: 1100, le: [58.5, 64.6], u5: 33, gdp: 15000, gini: 0.63, school: 13.6, urban: 68, tertiary: 25, internet: 75, smoke: [33, 8], childMarriage: 4, region: 'africa_south', names: 'south_african', religions: [['Христианство', 0.86], ['Традиционные верования', 0.05], ['Без религии', 0.05]], cities: ['Йоханнесбург', 'Кейптаун', 'Дурбан', 'Претория'] },
  { id: 'CO', name: 'Колумбия', inName: 'Колумбии', flag: '🇨🇴', births: 500, le: [74.5, 80.8], u5: 13, gdp: 20000, gini: 0.55, school: 14.4, urban: 82, tertiary: 56, internet: 73, smoke: [11, 5], childMarriage: 23, region: 'latam', names: 'hispanic', religions: [['Католицизм', 0.7], ['Протестантизм', 0.17], ['Без религии', 0.1]], cities: ['Богота', 'Медельин', 'Кали'] },
  { id: 'AR', name: 'Аргентина', inName: 'Аргентине', flag: '🇦🇷', births: 460, le: [74, 80.6], u5: 8, gdp: 26000, gini: 0.42, school: 17.9, urban: 92, tertiary: 90, internet: 89, smoke: [27, 18], childMarriage: 16, region: 'latam', names: 'hispanic', religions: [['Католицизм', 0.63], ['Без религии', 0.19], ['Протестантизм', 0.15]], cities: ['Буэнос-Айрес', 'Кордова', 'Росарио'] },
  { id: 'SA', name: 'Саудовская Аравия', inName: 'Саудовской Аравии', flag: '🇸🇦', births: 550, le: [77, 80.5], u5: 7, gdp: 64000, gini: 0.45, school: 16.1, urban: 85, tertiary: 71, internet: 99, smoke: [26, 3], childMarriage: 5, region: 'mena', names: 'arabic', religions: [['Ислам', 0.95], ['Христианство', 0.04]], cities: ['Эр-Рияд', 'Джидда', 'Мекка', 'Даммам'] },
  { id: 'DZ', name: 'Алжир', inName: 'Алжире', flag: '🇩🇿', births: 800, le: [75, 78], u5: 22, gdp: 13600, gini: 0.28, school: 14.6, urban: 75, tertiary: 54, internet: 71, smoke: [36, 1], childMarriage: 4, region: 'mena', names: 'maghreb', religions: [['Ислам', 0.99]], cities: ['Алжир', 'Оран', 'Константина'] },
  { id: 'MA', name: 'Марокко', inName: 'Марокко', flag: '🇲🇦', births: 600, le: [73.4, 76.9], u5: 17, gdp: 9800, gini: 0.4, school: 14.2, urban: 65, tertiary: 46, internet: 90, smoke: [45, 2], childMarriage: 14, region: 'mena', names: 'maghreb', religions: [['Ислам', 0.99]], cities: ['Касабланка', 'Рабат', 'Марракеш', 'Фес'] },
  { id: 'TH', name: 'Таиланд', inName: 'Таиланде', flag: '🇹🇭', births: 500, le: [76, 83.4], u5: 8, gdp: 22000, gini: 0.35, school: 15, urban: 54, tertiary: 43, internet: 88, smoke: [37, 2], childMarriage: 17, region: 'se_asia', names: 'thai', religions: [['Буддизм', 0.93], ['Ислам', 0.05]], cities: ['Бангкок', 'Чиангмай', 'Пхукет'] },
  { id: 'KR', name: 'Южная Корея', inName: 'Южной Корее', flag: '🇰🇷', births: 230, le: [80.6, 86.4], u5: 3, gdp: 52000, gini: 0.31, school: 16.5, urban: 81, tertiary: 90, internet: 97, smoke: [31, 5], childMarriage: 0, region: 'east_asia', names: 'korean', religions: [['Без религии', 0.5], ['Протестантизм', 0.2], ['Буддизм', 0.16], ['Католицизм', 0.11]], cities: ['Сеул', 'Пусан', 'Инчхон', 'Тэгу'] },
  { id: 'UA', name: 'Украина', inName: 'Украине', flag: '🇺🇦', births: 200, le: [63, 74], u5: 8, gdp: 15000, gini: 0.26, school: 15, urban: 70, tertiary: 80, internet: 79, smoke: [37, 12], childMarriage: 9, region: 'cis', names: 'ukrainian', religions: [['Православие', 0.72], ['Без религии', 0.1], ['Католицизм', 0.09]], cities: ['Киев', 'Харьков', 'Одесса', 'Днепр', 'Львов'] },
  { id: 'KZ', name: 'Казахстан', inName: 'Казахстане', flag: '🇰🇿', births: 370, le: [70.5, 78.4], u5: 9, gdp: 33000, gini: 0.29, school: 15.5, urban: 58, tertiary: 75, internet: 91, smoke: [33, 5], childMarriage: 7, region: 'cis', names: 'kazakh', religions: [['Ислам', 0.7], ['Православие', 0.26]], cities: ['Алматы', 'Астана', 'Шымкент', 'Караганда'] },
  { id: 'UZ', name: 'Узбекистан', inName: 'Узбекистане', flag: '🇺🇿', births: 930, le: [70.8, 75.6], u5: 14, gdp: 9500, gini: 0.31, school: 12.5, urban: 50, tertiary: 37, internet: 77, smoke: [23, 1], childMarriage: 3, region: 'cis', names: 'uzbek', religions: [['Ислам', 0.94], ['Православие', 0.04]], cities: ['Ташкент', 'Самарканд', 'Наманган', 'Андижан'] },
  { id: 'IT', name: 'Италия', inName: 'Италии', flag: '🇮🇹', births: 380, le: [81.7, 85.6], u5: 3, gdp: 55000, gini: 0.35, school: 16.2, urban: 72, tertiary: 69, internet: 85, smoke: [26, 18], childMarriage: 0, region: 'europe', names: 'italian', religions: [['Католицизм', 0.78], ['Без религии', 0.15]], cities: ['Рим', 'Милан', 'Неаполь', 'Турин'] },
  { id: 'ES', name: 'Испания', inName: 'Испании', flag: '🇪🇸', births: 320, le: [81, 86.3], u5: 3, gdp: 49000, gini: 0.34, school: 17.9, urban: 81, tertiary: 90, internet: 95, smoke: [30, 23], childMarriage: 0, region: 'europe', names: 'hispanic', religions: [['Католицизм', 0.56], ['Без религии', 0.39]], cities: ['Мадрид', 'Барселона', 'Валенсия', 'Севилья'] },
  { id: 'CA', name: 'Канада', inName: 'Канаде', flag: '🇨🇦', births: 350, le: [79.5, 83.9], u5: 5, gdp: 60000, gini: 0.32, school: 16, urban: 82, tertiary: 75, internet: 93, smoke: [13, 10], childMarriage: 0, region: 'north_america', names: 'english', religions: [['Христианство', 0.53], ['Без религии', 0.35], ['Ислам', 0.05]], cities: ['Торонто', 'Монреаль', 'Ванкувер', 'Калгари'] },
  { id: 'PL', name: 'Польша', inName: 'Польше', flag: '🇵🇱', births: 270, le: [74.4, 82], u5: 4, gdp: 46000, gini: 0.29, school: 16.3, urban: 60, tertiary: 70, internet: 87, smoke: [27, 18], childMarriage: 0, region: 'europe', names: 'polish', religions: [['Католицизм', 0.85], ['Без религии', 0.08]], cities: ['Варшава', 'Краков', 'Лодзь', 'Вроцлав'] },
  { id: 'AU', name: 'Австралия', inName: 'Австралии', flag: '🇦🇺', births: 290, le: [81.5, 85.4], u5: 4, gdp: 64000, gini: 0.34, school: 19, urban: 86, tertiary: 90, internet: 96, smoke: [13, 10], childMarriage: 0, region: 'oceania', names: 'english', religions: [['Христианство', 0.44], ['Без религии', 0.39]], cities: ['Сидней', 'Мельбурн', 'Брисбен', 'Перт'] },
  { id: 'NP', name: 'Непал', inName: 'Непале', flag: '🇳🇵', births: 550, le: [69, 72.2], u5: 26, gdp: 4900, gini: 0.3, school: 12.9, urban: 21, tertiary: 15, internet: 51, smoke: [35, 10], childMarriage: 33, region: 'south_asia', names: 'nepali', religions: [['Индуизм', 0.81], ['Буддизм', 0.09], ['Ислам', 0.04]], cities: ['Катманду', 'Покхара', 'Биратнагар'] },
  { id: 'SO', name: 'Сомали', inName: 'Сомали', flag: '🇸🇴', births: 800, le: [54.3, 58.4], u5: 109, gdp: 1300, gini: 0.37, school: 4, urban: 47, tertiary: 3, internet: 27, smoke: [20, 2], childMarriage: 45, region: 'africa_east', names: 'somali', religions: [['Ислам', 0.99]], cities: ['Могадишо', 'Харгейса', 'Кисмайо'] },
  { id: 'IQ', name: 'Ирак', inName: 'Ираке', flag: '🇮🇶', births: 1100, le: [69.5, 73.8], u5: 24, gdp: 11000, gini: 0.3, school: 11.4, urban: 71, tertiary: 18, internet: 79, smoke: [37, 4], childMarriage: 28, region: 'mena', names: 'arabic', religions: [['Ислам', 0.97], ['Христианство', 0.01]], cities: ['Багдад', 'Басра', 'Мосул', 'Эрбиль'] },
  { id: 'MG', name: 'Мадагаскар', inName: 'Мадагаскаре', flag: '🇲🇬', births: 900, le: [63, 67], u5: 63, gdp: 1800, gini: 0.43, school: 10, urban: 40, tertiary: 6, internet: 20, smoke: [37, 8], childMarriage: 39, region: 'africa_east', names: 'malagasy', religions: [['Христианство', 0.85], ['Традиционные верования', 0.1], ['Ислам', 0.03]], cities: ['Антананариву', 'Туамасина', 'Анцирабе'] },
  { id: 'BF', name: 'Буркина-Фасо', inName: 'Буркина-Фасо', flag: '🇧🇫', births: 750, le: [59, 61.4], u5: 79, gdp: 2500, gini: 0.47, school: 9.2, urban: 32, tertiary: 8, internet: 22, smoke: [23, 3], childMarriage: 52, region: 'africa_west', names: 'sahel', religions: [['Ислам', 0.64], ['Христианство', 0.3], ['Традиционные верования', 0.06]], cities: ['Уагадугу', 'Бобо-Диуласо'] },
  { id: 'BY', name: 'Беларусь', inName: 'Беларуси', flag: '🇧🇾', births: 70, le: [68, 78.5], u5: 3, gdp: 30000, gini: 0.24, school: 15.4, urban: 80, tertiary: 87, internet: 89, smoke: [46, 11], childMarriage: 5, region: 'cis', names: 'russian', religions: [['Православие', 0.73], ['Католицизм', 0.12]], cities: ['Минск', 'Гомель', 'Брест'] },
  { id: 'IL', name: 'Израиль', inName: 'Израиле', flag: '🇮🇱', births: 180, le: [81.2, 84.9], u5: 3.5, gdp: 52000, gini: 0.38, school: 16, urban: 93, tertiary: 60, internet: 90, smoke: [26, 14], childMarriage: 2, region: 'mena', names: 'israeli', religions: [['Иудаизм', 0.74], ['Ислам', 0.18], ['Христианство', 0.02]], cities: ['Иерусалим', 'Тель-Авив', 'Хайфа'] },
]

/** Примерный центр населения страны: [широта, долгота] */
export const COORDS: Record<string, [number, number]> = { IN: [22, 79], CN: [32, 108], NG: [9, 8], PK: [30, 70], ID: [-3, 113], CD: [-3, 23], ET: [9, 39], US: [39, -97], BD: [24, 90], BR: [-12, -48], EG: [27, 30], PH: [12, 122], TZ: [-6, 35], MX: [23, -102], UG: [1.5, 32.5], SD: [15, 30], AF: [34, 66], KE: [0, 38], AO: [-12, 18], NE: [16, 8], MZ: [-18, 35], VN: [16, 107], RU: [56, 45], IR: [32, 53], JP: [36, 138], TR: [39, 35], DE: [51, 10], FR: [46, 2], GB: [53, -1.5], ML: [17, -4], CM: [6, 12], GH: [7.9, -1], CI: [7.5, -5.5], YE: [15.5, 48], MM: [21, 96], ZA: [-29, 25], CO: [4, -73], AR: [-34, -64], SA: [24, 45], DZ: [28, 3], MA: [32, -6], TH: [15, 101], KR: [36.5, 128], UA: [49, 32], KZ: [48, 67], UZ: [41, 64], IT: [42.8, 12.5], ES: [40, -4], CA: [50, -100], PL: [52, 19], AU: [-28, 140], NP: [28, 84], SO: [5, 46], IQ: [33, 44], MG: [-19, 47], BF: [12, -1.5], BY: [53.7, 28], IL: [31.5, 34.8] }

export const COUNTRY_BY_ID: Record<string, Country> = Object.fromEntries(COUNTRIES.map((c) => [c.id, c]))

export const TOTAL_BIRTHS = COUNTRIES.reduce((s, c) => s + c.births, 0)

/** Средние по миру (для сравнения) */
export const WORLD = { le: [71, 76.2] as [number, number], u5: 37, gdp: 21000 }

/** ₽ за один $ по ППС — так суммы ощущаются «по ценам России» */
export const RUB_PER_PPP = 29.6

export function birthShare(c: Country): number {
  return c.births / TOTAL_BIRTHS
}

/** Английские названия: [название, «in …», города] */
const EN: Record<string, [string, string, string[]]> = {
  IN: ['India', 'in India', ['Mumbai', 'Delhi', 'Bengaluru', 'Kolkata', 'Chennai']],
  CN: ['China', 'in China', ['Shanghai', 'Beijing', 'Chongqing', 'Guangzhou', 'Shenzhen']],
  NG: ['Nigeria', 'in Nigeria', ['Lagos', 'Kano', 'Ibadan', 'Abuja']],
  PK: ['Pakistan', 'in Pakistan', ['Karachi', 'Lahore', 'Faisalabad', 'Rawalpindi']],
  ID: ['Indonesia', 'in Indonesia', ['Jakarta', 'Surabaya', 'Bandung', 'Medan']],
  CD: ['DR Congo', 'in the DR Congo', ['Kinshasa', 'Lubumbashi', 'Mbuji-Mayi']],
  ET: ['Ethiopia', 'in Ethiopia', ['Addis Ababa', 'Dire Dawa', 'Mekelle']],
  US: ['USA', 'in the USA', ['New York', 'Los Angeles', 'Chicago', 'Houston']],
  BD: ['Bangladesh', 'in Bangladesh', ['Dhaka', 'Chittagong', 'Khulna']],
  BR: ['Brazil', 'in Brazil', ['São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Salvador']],
  EG: ['Egypt', 'in Egypt', ['Cairo', 'Alexandria', 'Giza']],
  PH: ['Philippines', 'in the Philippines', ['Manila', 'Quezon City', 'Davao', 'Cebu']],
  TZ: ['Tanzania', 'in Tanzania', ['Dar es Salaam', 'Mwanza', 'Arusha', 'Dodoma']],
  MX: ['Mexico', 'in Mexico', ['Mexico City', 'Guadalajara', 'Monterrey', 'Puebla']],
  UG: ['Uganda', 'in Uganda', ['Kampala', 'Gulu', 'Mbarara']],
  SD: ['Sudan', 'in Sudan', ['Khartoum', 'Omdurman', 'Port Sudan']],
  AF: ['Afghanistan', 'in Afghanistan', ['Kabul', 'Herat', 'Kandahar', 'Mazar-i-Sharif']],
  KE: ['Kenya', 'in Kenya', ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru']],
  AO: ['Angola', 'in Angola', ['Luanda', 'Huambo', 'Lobito']],
  NE: ['Niger', 'in Niger', ['Niamey', 'Zinder', 'Maradi']],
  MZ: ['Mozambique', 'in Mozambique', ['Maputo', 'Beira', 'Nampula']],
  VN: ['Vietnam', 'in Vietnam', ['Ho Chi Minh City', 'Hanoi', 'Haiphong', 'Da Nang']],
  RU: ['Russia', 'in Russia', ['Moscow', 'Saint Petersburg', 'Novosibirsk', 'Yekaterinburg', 'Kazan']],
  IR: ['Iran', 'in Iran', ['Tehran', 'Mashhad', 'Isfahan', 'Shiraz']],
  JP: ['Japan', 'in Japan', ['Tokyo', 'Osaka', 'Nagoya', 'Sapporo']],
  TR: ['Türkiye', 'in Türkiye', ['Istanbul', 'Ankara', 'Izmir', 'Bursa']],
  DE: ['Germany', 'in Germany', ['Berlin', 'Hamburg', 'Munich', 'Cologne']],
  FR: ['France', 'in France', ['Paris', 'Marseille', 'Lyon', 'Toulouse']],
  GB: ['United Kingdom', 'in the UK', ['London', 'Birmingham', 'Manchester', 'Glasgow']],
  ML: ['Mali', 'in Mali', ['Bamako', 'Sikasso', 'Mopti']],
  CM: ['Cameroon', 'in Cameroon', ['Douala', 'Yaoundé', 'Garoua']],
  GH: ['Ghana', 'in Ghana', ['Accra', 'Kumasi', 'Tamale']],
  CI: ['Côte d’Ivoire', 'in Côte d’Ivoire', ['Abidjan', 'Bouaké', 'Yamoussoukro']],
  YE: ['Yemen', 'in Yemen', ['Sanaa', 'Aden', 'Taiz']],
  MM: ['Myanmar', 'in Myanmar', ['Yangon', 'Mandalay', 'Naypyidaw']],
  ZA: ['South Africa', 'in South Africa', ['Johannesburg', 'Cape Town', 'Durban', 'Pretoria']],
  CO: ['Colombia', 'in Colombia', ['Bogotá', 'Medellín', 'Cali']],
  AR: ['Argentina', 'in Argentina', ['Buenos Aires', 'Córdoba', 'Rosario']],
  SA: ['Saudi Arabia', 'in Saudi Arabia', ['Riyadh', 'Jeddah', 'Mecca', 'Dammam']],
  DZ: ['Algeria', 'in Algeria', ['Algiers', 'Oran', 'Constantine']],
  MA: ['Morocco', 'in Morocco', ['Casablanca', 'Rabat', 'Marrakesh', 'Fez']],
  TH: ['Thailand', 'in Thailand', ['Bangkok', 'Chiang Mai', 'Phuket']],
  KR: ['South Korea', 'in South Korea', ['Seoul', 'Busan', 'Incheon', 'Daegu']],
  UA: ['Ukraine', 'in Ukraine', ['Kyiv', 'Kharkiv', 'Odesa', 'Dnipro', 'Lviv']],
  KZ: ['Kazakhstan', 'in Kazakhstan', ['Almaty', 'Astana', 'Shymkent', 'Karaganda']],
  UZ: ['Uzbekistan', 'in Uzbekistan', ['Tashkent', 'Samarkand', 'Namangan', 'Andijan']],
  IT: ['Italy', 'in Italy', ['Rome', 'Milan', 'Naples', 'Turin']],
  ES: ['Spain', 'in Spain', ['Madrid', 'Barcelona', 'Valencia', 'Seville']],
  CA: ['Canada', 'in Canada', ['Toronto', 'Montreal', 'Vancouver', 'Calgary']],
  PL: ['Poland', 'in Poland', ['Warsaw', 'Kraków', 'Łódź', 'Wrocław']],
  AU: ['Australia', 'in Australia', ['Sydney', 'Melbourne', 'Brisbane', 'Perth']],
  NP: ['Nepal', 'in Nepal', ['Kathmandu', 'Pokhara', 'Biratnagar']],
  SO: ['Somalia', 'in Somalia', ['Mogadishu', 'Hargeisa', 'Kismayo']],
  IQ: ['Iraq', 'in Iraq', ['Baghdad', 'Basra', 'Mosul', 'Erbil']],
  MG: ['Madagascar', 'in Madagascar', ['Antananarivo', 'Toamasina', 'Antsirabe']],
  BF: ['Burkina Faso', 'in Burkina Faso', ['Ouagadougou', 'Bobo-Dioulasso']],
  BY: ['Belarus', 'in Belarus', ['Minsk', 'Gomel', 'Brest']],
  IL: ['Israel', 'in Israel', ['Jerusalem', 'Tel Aviv', 'Haifa']],
}

/** Название страны на текущем языке */
export function cName(c: Country) {
  const l = getLang()
  if (l === 'ru') return c.name
  if (l === 'en') return EN[c.id]?.[0] ?? c.name
  return regionName(c.id)
}

/** «в России» / «in Russia» / «dans le pays …» */
export function cIn(c: Country) {
  const l = getLang()
  if (l === 'ru') return 'в ' + c.inName
  if (l === 'en') return EN[c.id]?.[1] ?? 'in ' + c.name
  return t('geo.in', { country: cName(c) })
}

/** Город на текущем языке */
export const cCity = (c: Country, i: number) => (getLang() === 'ru' ? c.cities[i] : EN[c.id]?.[2][i] ?? c.cities[i])

const RELIGION_KEY: Record<string, string> = {
  'Индуизм': 'hinduism', 'Ислам': 'islam', 'Христианство': 'christianity', 'Сикхизм': 'sikhism', 'Без религии': 'none',
  'Буддизм': 'buddhism', 'Традиционные верования': 'traditional', 'Православие': 'orthodox',
  'Протестантизм': 'protestant', 'Иудаизм': 'judaism', 'Католицизм': 'catholic', 'Англиканство': 'anglican',
  'Пятидесятники': 'pentecostal', 'Синтоизм и буддизм': 'shinto',
}

export const religionKey = (r: string) => RELIGION_KEY[r] ?? 'none'
export const religionName = (r: string) => t('rel.' + religionKey(r))

// Kazakh forms of the texts geo.js builds (geo.js stays free of UI code: the checks run it in Node).
// "51,1° с. ш." → "51,1° с. е.", "12 ч 30 мин" → "12 сағ 30 мин", "21 июня" → "21 маусым"
import { getLang } from '../../i18n/lang';

const WORDS = [
    [/с\. ш\./g, 'с. е.'], [/ю\. ш\./g, 'о. е.'], [/в\. д\./g, 'ш. б.'], [/з\. д\./g, 'б. б.'],
    [/ ч /g, ' сағ '],
    [/января/g, 'қаңтар'], [/февраля/g, 'ақпан'], [/марта/g, 'наурыз'], [/апреля/g, 'сәуір'], [/мая/g, 'мамыр'], [/июня/g, 'маусым'],
    [/июля/g, 'шілде'], [/августа/g, 'тамыз'], [/сентября/g, 'қыркүйек'], [/октября/g, 'қазан'], [/ноября/g, 'қараша'], [/декабря/g, 'желтоқсан'],
    [/сент\./g, 'қырк.'], [/дек\./g, 'желт.'],
];

export function geoKk(text, lang = getLang()) {
    if (lang !== 'kk' || typeof text !== 'string') return text;
    return WORDS.reduce((t, [re, kk]) => t.replace(re, kk), text);
}

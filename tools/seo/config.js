// Настройки страниц для поиска. Адрес сайта — одна строка: при переезде менять только её
// (canonical, Open Graph, sitemap.xml, robots.txt). Ссылки между страницами относительные,
// поэтому всё работает и по старому адресу alexschwarz3.github.io/sechenia/.
module.exports={
  BASE:'https://sechenia.ru/',
  SITE:'Сечения',
  ASSET_V:7,           // ?v= у seo/seo.css и seo/*.js — поднять при их правке
  LASTMOD:'2026-12-17', // дата для sitemap.xml
  // Тарифы, оферта, контакты (tools/seo/legal.js) и подвал всех страниц.
  // EMAIL — единственное место, где задана почта для связи. Пока стоит заглушка,
  // node tools/seo/check.js выдаёт ошибку: с ней страницы не выкладывать.
  EMAIL:'sechenia.help@yandex.ru',
  TG_SUPPORT:'sechenia_vhod_bot', // поддержка в Telegram — бот входа отвечает и на вопросы
  SELLER:{name:'Афиногенов Александр Андреевич',short:'Афиногенов А. А.',inn:'771990644502'},
  PRICES:{month:249,exam:590},
  // Цена запуска: до 23:59 по Москве дня until (как LAUNCH_END в access.js и server/pb_hooks/lib/sech.js).
  // После этой даты check.js выдаёт ошибку — убрать LAUNCH и пересобрать (на /tarify/ seo.js и так покажет обычные цены).
  LAUNCH:{month:149,exam:390,until:'2027-01-31',text:'31 января 2027 года'},
  // «До экзамена» — до 30 июня этого года (конец учебного года), когда бы ни купили. Каждое лето поднимать
  // на 1 и пересобирать: после 30 июня check.js выдаёт ошибку, пока год не обновлён.
  EXAM_YEAR:2027,
  OFERTA_DATE:'20 декабря 2026 года'
};

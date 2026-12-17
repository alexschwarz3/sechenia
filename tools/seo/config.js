// Настройки страниц для поиска. Адрес сайта — одна строка: при переезде менять только её
// (canonical, Open Graph, sitemap.xml, robots.txt). Ссылки между страницами относительные,
// поэтому всё работает и по старому адресу alexschwarz3.github.io/sechenia/.
module.exports={
  BASE:'https://sechenia.ru/',
  SITE:'Сечения',
  ASSET_V:2,           // ?v= у seo/seo.css и seo/*.js — поднять при их правке
  LASTMOD:'2026-12-17', // дата для sitemap.xml
  // Тарифы, оферта, контакты (tools/seo/legal.js) и подвал всех страниц.
  // EMAIL — единственное место, где задана почта для связи. Пока стоит заглушка,
  // node tools/seo/check.js выдаёт ошибку: с ней страницы не выкладывать.
  EMAIL:'sechenia.help@yandex.ru',
  SELLER:{name:'Афиногенов Александр Андреевич',short:'Афиногенов А. А.',inn:'771990644502'},
  PRICES:{month:249,exam:590},
  OFERTA_DATE:'17 декабря 2026 года'
};

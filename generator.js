const fs = require('fs');
const path = require('path');
const sharp = require('sharp');
const translate = require('google-translate-api-x');

// Paths
const templatesDir = path.join(__dirname, 'templates');
const translationsDir = path.join(__dirname, 'translations');
const outputDir = path.join(__dirname, 'docs');
const defaultLang = 'nl';



// Read translations
const translations = fs.readdirSync(translationsDir).reduce((acc, file) => {
  const lang = path.basename(file, '.json');
  acc[lang] = require(path.join(translationsDir, file));
  return acc;
}, {});



async function rewriteTranslations(baseLang = 'uk') {
  const source = translations[baseLang];

  async function translateNode(node, lang) {
    if (typeof node === 'string') {
      if (!node.trim()) return node;
      const res = await translate(node, { from: baseLang, to: lang });
      return res.text;
    }
    if (Array.isArray(node)) {
      return Promise.all(node.map(item => translateNode(item, lang)));
    }
    if (node && typeof node === 'object') {
      const copy = {};
      for (const [k, v] of Object.entries(node)) {
        copy[k] = await translateNode(v, lang);
      }
      return copy;
    }
    return node;
  }

  for (const lang of Object.keys(translations)) {
    if (lang === baseLang) continue;
    translations[lang] = await translateNode(source, lang);
    fs.writeFileSync(
      path.join(translationsDir, `${lang}.json`),
      JSON.stringify(translations[lang], null, 2),
      'utf-8'
    );
  }
}
//rewriteTranslations();

var formatXml = function (xml) {
  // https://stackoverflow.com/questions/376373/pretty-printing-xml-with-javascript
  // Note: /.<\/\w[^>]*>$ is faster than /.+<\/\w[^>]*>$
  var formatted = '';
  var padding = '';
  var nodes = xml.replace(/></g, '>\n<').split('\n');
  for (var i = 0; i < nodes.length; i += 1) {
    var node = nodes[i];
    var indent = '';
    if (!/.<\/\w[^>]*>$/.test(node)) {
      if (/^<\/\w/.test(node)) {
        padding = padding.slice(0, 0 - '  '.length);
      } else {
        if (/^<\w[^>]*[^\/]>.*$/.test(node)) {
          indent = '  ';
        }
      }
    }
    formatted += padding + node + '\n';
    padding += indent;
  }
  return formatted;
};



function generateArticles(values) {
  if (!values.blog) {
    return '';
  }
  function generateArticle(article) {
    var s = '';
    s += '<article>';
    s += '<h2>' + article.title + '</h2>';
    s += '<p>' + article.content + '</p>';
    for (let section of article.sections) {
      s += '<h3>' + section.heading + '</h3>';
      s += '<ul>';
      for (let point of section.points) {
        s += '<li>' + point + '</li>';
      }
      s += '</ul>';
    }
    s += '<p>' + article.closing + '</p>';
    s += '</article>';
    return s;
  }
  var s = '';
  for (let article of values.blog.articles) {
    s += generateArticle(article);
  }
  return formatXml(s).replace(/\n/g, '\n  ');
}

// Helper function to replace placeholders in a template
function substitutePlaceholders(template, values, lang) {
  return template.replace(/\{\{(.*?)\}\}/g, function (_, key) {
    if (key === 'articles') {
      return generateArticles(values);
    }
    let o = values;
    for (let k of key.trim().split('.')) {
      o = o || {};
      o = o[k];
    }
    let value = o || '';
    if (value === '') {
      console.warn('missing key: ' + key + ' ' + lang);
    }
    return value;
  });
}

// Generate files
(function generateSite() {
  for (const [lang, strings] of Object.entries(translations)) {
    const langOutputDir = lang === defaultLang ? outputDir : path.join(outputDir, lang);

    // Create output directory for the language
    fs.mkdirSync(langOutputDir, { recursive: true });

    // Process each template
    const templates = fs.readdirSync(templatesDir);
    for (const templateFile of templates) {
      if (templateFile.endsWith('.html')) {
        const templatePath = path.join(templatesDir, templateFile);
        const outputFilePath = path.join(langOutputDir, templateFile);

        // Render template
        const templateContent = fs.readFileSync(templatePath, 'utf-8');
        const renderedContent = substitutePlaceholders(templateContent, strings, lang);
        fs.writeFileSync(outputFilePath, renderedContent);
        console.log(`Generated: ${outputFilePath}`);
      }
    }
  }

  console.log('Site generation complete!');
})();


const sizes = [480, 768, 1200];
sizes.forEach(size => {
    sharp('./docs/images/pexels-anete-lusina-5240637.jpg')
        .resize(size)
        .toFile(`./docs/images/pexels-anete-lusina-5240637-${size}.jpg`);
    sharp('./docs/images/pexels-elly-fairytale-3865802.jpg')
        .resize(size)
        .toFile(`./docs/images/pexels-elly-fairytale-3865802-${size}.jpg`);
});

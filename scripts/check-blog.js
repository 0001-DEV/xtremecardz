const fs = require('fs');
const content = fs.readFileSync('src/data/blogArticles.js', 'utf8');
const lines = content.split('\n');
let id = '', title = '';
lines.forEach(line => {
  const mId = line.match(/"id":\s*"?([^",\n]+)/);
  if (mId) id = mId[1];
  const mTitle = line.match(/"title":\s*"([^"]+)/);
  if (mTitle) title = mTitle[1];
  const mImg = line.match(/"image":\s*([^\n,]+)/);
  if (mImg) {
    console.log(id.padEnd(8) + ' | ' + title.padEnd(45).substring(0, 45) + ' | ' + mImg[1]);
  }
});

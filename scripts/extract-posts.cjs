const fs = require('fs');
const path = require('path');

const file = path.join(process.env.USERPROFILE, '.gemini', 'antigravity', 'brain', '9f49594f-5127-4a1c-b70c-9f76a8dbf8c5', '.system_generated', 'logs', 'transcript_full.jsonl');

const content = fs.readFileSync(file, 'utf8');
const lines = content.split('\n');
let lastUser = '';
for (let i = lines.length - 1; i >= 0; i--) {
  if (lines[i].includes('"type":"USER_INPUT"')) {
    lastUser = lines[i];
    break;
  }
}

const parsedObj = JSON.parse(lastUser);
const raw = parsedObj.content;
const jsonStart = raw.indexOf('[{');
const marker = '}}]';
const markerPos = raw.lastIndexOf(marker);
if (jsonStart !== -1 && markerPos !== -1) {
  const jsonStr = raw.substring(jsonStart, markerPos + marker.length);
  const posts = JSON.parse(jsonStr);
  console.log('Successfully extracted', posts.length, 'posts!');
  if (!fs.existsSync('src/data')) {
    fs.mkdirSync('src/data', { recursive: true });
  }
  fs.writeFileSync('src/data/wpPostsRaw.json', JSON.stringify(posts, null, 2));
} else {
  console.log('Could not find json in user input');
}

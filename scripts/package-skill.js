const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = path.join(root, 'skills', 'relationship-adviser');
const output = path.join(root, 'dist', 'relationship-adviser');

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.cpSync(source, output, {
  recursive: true,
  filter(item) {
    const name = path.basename(item);
    return name !== '__pycache__' && !name.endsWith('.pyc');
  }
});

console.log(`Skill release directory: ${output}`);

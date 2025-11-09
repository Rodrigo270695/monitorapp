const fs = require('fs');
const path = require('path');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const baseDir = process.argv[2] || '.';
const files = [];
const ignoreDirs = new Set(['node_modules', '.expo', '.git']);

function collectFiles(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (ignoreDirs.has(entry.name)) continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectFiles(fullPath);
    } else if (/\.(tsx|ts|jsx|js)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
}

collectFiles(baseDir);

const offenders = [];

for (const file of files) {
  const code = fs.readFileSync(file, 'utf8');
  let ast;
  try {
    ast = parser.parse(code, {
      sourceType: 'module',
      plugins: ['typescript', 'jsx'],
    });
  } catch (err) {
    continue;
  }

  traverse(ast, {
    JSXElement(path) {
      const opening = path.node.openingElement;
      const nameNode = opening.name;
      if (!nameNode) return;
      let name = '';

      if (nameNode.type === 'JSXIdentifier') {
        name = nameNode.name;
      } else if (nameNode.type === 'JSXMemberExpression') {
        const objectName = nameNode.object && nameNode.object.name ? nameNode.object.name : '';
        const propertyName = nameNode.property && nameNode.property.name ? nameNode.property.name : '';
        name = `${objectName}.${propertyName}`;
      }

      const isTextLike = name === 'Text' || name.endsWith('.Text');
      if (isTextLike) {
        return;
      }

      path.node.children.forEach((child) => {
        if (child.type === 'JSXText') {
          const value = child.value;
          if (value && value.trim() !== '') {
            const loc = child.loc || path.node.loc;
            offenders.push({
              file,
              parent: name,
              text: value.trim().slice(0, 80),
              line: loc ? loc.start.line : null,
            });
          }
        } else if (child.type === 'JSXExpressionContainer') {
          const expression = child.expression;
          if (expression.type === 'StringLiteral') {
            const value = expression.value;
            if (value && value.trim() !== '') {
              const loc = child.loc || path.node.loc;
              offenders.push({
                file,
                parent: name,
                text: value.trim().slice(0, 80),
                line: loc ? loc.start.line : null,
              });
            }
          }
        }
      });
    },
  });
}

if (offenders.length === 0) {
  console.log(`No raw text nodes found under ${baseDir}.`);
} else {
  console.log('Raw text nodes found:');
  offenders.forEach((o) => {
    console.log(`${o.file}:${o.line} (parent: ${o.parent}) -> ${JSON.stringify(o.text)}`);
  });
}

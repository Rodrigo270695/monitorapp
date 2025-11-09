const fs = require('fs');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const file = 'app/(tabs)/visitas.tsx';
const code = fs.readFileSync(file, 'utf8');
const ast = parser.parse(code, {
  sourceType: 'module',
  plugins: ['typescript', 'jsx'],
});

const results = [];
traverse(ast, {
  JSXElement(path) {
    const opening = path.node.openingElement;
    const nameNode = opening.name;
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
          results.push({
            parent: name,
            text: value.trim().slice(0, 80),
            line: loc ? loc.start.line : null,
          });
        }
      } else if (child.type === 'JSXExpressionContainer') {
        const expression = child.expression;
        if (expression.type === 'StringLiteral' || expression.type === 'TemplateLiteral') {
          const value = expression.type === 'StringLiteral' ? expression.value : expression.quasis.map(q => q.value.raw).join('${}');
          if (value && value.trim() !== '') {
            const loc = child.loc || path.node.loc;
            results.push({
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

if (results.length === 0) {
  console.log('No raw text nodes found.');
} else {
  console.log('Raw text found:');
  results.forEach((r) => {
    console.log(`Parent: ${r.parent}, line ${r.line}, text: ${JSON.stringify(r.text)}`);
  });
}

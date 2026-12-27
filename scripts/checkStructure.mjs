import ts from 'typescript'
import { globSync, readFileSync } from 'node:fs'
const files = globSync('src/**/*.{ts,tsx}')
for (const path of files) {
  const ast = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  const nodes = [ast]
  let definitions = 0
  for (const n of nodes) {
    n.forEachChild((child) => {
      nodes.push(child)
    })
    if (n.kind === ts.SyntaxKind.AnyKeyword) throw Error(path + ' — any запрещён')
    if (
      ts.isFunctionDeclaration(n) ||
      ts.isMethodDeclaration(n) ||
      ((ts.isArrowFunction(n) || ts.isFunctionExpression(n)) && ts.isVariableDeclaration(n.parent))
    )
      definitions++
  }
  if (definitions > 1) throw Error(path + ' — вынесите вторую функцию в отдельный модуль')
}
console.log('Проверено модулей:', files.length)

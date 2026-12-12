// Bundle acyclic local ESM as inline modules for file:// (no server or install).
import { Script } from 'node:vm'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,dirname} from 'node:path'
const ids=new Map(), sources=[]
async function pack(file){
  if(ids.has(file)) return ids.get(file)
  const id='mod'+ids.size
  ids.set(file,id)
  let code=await readFile(file,'utf8')
  for(const [statement,imports,name] of code.matchAll(/^import\s*\{([^}]+)\}\s*from\s*['"](.+?)['"];?/gm)){
    const key=await pack(resolve(dirname(file),name))
    code=code.replace(statement,'const {'+imports+'}='+key+';')
  }
  const exports=[...code.matchAll(/^export (?:class|function|const|let) (\w+)/gm)].map(m=>m[1])
  code=code.replace(/^export /gm,'')
  sources.push('const '+id+'=(()=>{\n'+code+'\nreturn {'+exports.join(',')+'}\n})();')
  return id
}
await pack(resolve('src/main.js'))
// Parse the complete generated script before replacing a working offline build.
new Script(sources.join('\n'),{filename:'Port-Azure.html'})
const css=await readFile('style.css','utf8')
const html=(await readFile('index.html','utf8'))
  .replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="src/main.js"></script>',()=>'<script type="module">\n'+sources.join('\n')+'\n</script>')
await writeFile('Port-Azure.html',html)


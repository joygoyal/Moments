import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {renderToStaticMarkup} from 'react-dom/server'
import React from 'react'
import {collection,unlocked} from '../collection.js'
const result=await build({entryPoints:['src/Decor.jsx'],bundle:true,write:false,format:'esm',platform:'node',external:['react'],define:{'import.meta.env.DEV':'false'}})
const code=result.outputFiles[0].text.replaceAll('"react"',JSON.stringify(import.meta.resolve('react')))
const {Tray}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
for(let count=0;count<=26;count++){
 const html=renderToStaticMarkup(React.createElement(Tray,{count,d:{rows:[],kind:0}}))
 const expected=8+[1,3,5,8,12,16,20,25].filter(x=>count>=x).length
 assert.equal(unlocked(count),expected)
 assert.equal((html.match(/aria-pressed=/g)||[]).length,expected)
 collection.forEach(([name],i)=>assert.equal(html.includes('title="'+name+'"'),i<expected))
}
console.log('PASS: rendered decoration tray at every milestone')

// Snack's remote Babel build currently fails on react-native-svg for SDK 58.
// Keep Expo's recommended package in the native project. Only the standalone
// Snack uses rasterized Lucide glyphs and a progress ring made from RN Views.
import { build } from 'esbuild'
import { readFileSync, readdirSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'

const toData = (svg) => 'data:image/png;base64,' + new Resvg(svg).render().asPng().toString('base64')
const attrs = (props) =>
  Object.entries(props)
    .filter(([k]) => k !== 'key')
    .map(([k, v]) => k + '="' + v + '"')
    .join(' ')
function draw(node) {
  const children = node.map(([tag, props]) => '<' + tag + ' ' + attrs(props) + '/>').join('')
  return toData(
    '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" stroke="white" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" fill="none">' +
      children +
      '</svg>',
  )
}
async function icons() {
  const inputs = [
    'App.tsx',
    ...readdirSync('src')
      .filter((x) => x.endsWith('.tsx'))
      .map((x) => 'src/' + x),
  ]
  const names = new Set()
  for (const file of inputs) {
    for (const [, list] of readFileSync(file, 'utf8').matchAll(
      /import\s*\{([^}]+)\}\s*from\s*'lucide-react-native'/g,
    )) {
      for (const name of list.split(',').map((x) => x.trim()))
        if (name && !name.startsWith('type ')) names.add(name)
    }
  }
  const data = await build({
    stdin: {
      contents: 'export {' + [...names].join(',') + "} from 'lucide-react-native'",
      resolveDir: process.cwd(),
    },
    format: 'esm',
    platform: 'neutral',
    external: ['react', 'react-native-svg'],
    conditions: ['import', 'react-native'],
    bundle: true,
    write: false,
    plugins: [
      {
        name: 'icon-data',
        setup(b) {
          b.onLoad({ filter: /createLucideIcon\.mjs$/ }, () => ({ contents: 'export default data=>data' }))
        },
      },
    ],
  })
  const glyphs = await import(
    'data:text/javascript;base64,' + Buffer.from(data.outputFiles[0].contents).toString('base64')
  )
  const output = [
    'import React from "react";import { Image } from "react-native";',
    'const glyph=uri=>({color,size=24,style})=>React.createElement(Image,{source:{uri},style:[{width:size,height:size,tintColor:color},style]})',
  ]
  for (const name of names) output.push('export const ' + name + '=glyph("' + draw(glyphs[name].node) + '")')
  return output.join('\n')
}
function geometry() {
  const logo = readFileSync('App.tsx', 'utf8').match(/<Path\s+d="([^"]+)"/)[1]
  const data = toData(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 46 28" width="108" height="72"><path d="' +
      logo +
      '" fill="#c1fa49"/></svg>',
  )
  return `
 import React from 'react'
 import {View,Image} from 'react-native'
 export const Path=()=>null,Circle=()=>null
 export default function Graphic({width,height,children,style,viewBox}){
   if(viewBox)return <Image source={{uri:"${data}"}} style={{width,height}}/>
   const [track,arc]=React.Children.toArray(children)
   const progress=arc?Math.min(100,Math.round(arc.props.strokeDasharray[0]/1.7593)):0
   const circleStyle={position:'absolute',top:1.5,left:1.5,width:61,height:61,borderRadius:30.5,borderWidth:5}
   return <View style={[{width,height},style]}>
    <View style={[circleStyle,{borderColor:track.props.stroke}]}/>
    {progress===100?<View style={[circleStyle,{borderColor:arc.props.stroke}]}/>:
     Array.from({length:progress},(_,i)=><View key={i} style={{position:'absolute',height:64,width:2.2,left:30.9,top:0,transform:[{rotate:(i+.5)*3.6+'deg'}]}}>
       <View style={{height:5,width:2.2,marginTop:1.5,backgroundColor:arc.props.stroke}}/>
     </View>)}
   </View>
 }`
}
export async function snackIcons() {
  const lucide = await icons()
  return {
    name: 'snack-icons',
    setup(b) {
      b.onResolve({ filter: /^(lucide-react-native|react-native-svg)$/ }, (args) => ({
        path: args.path,
        namespace: 'preview-icons',
      }))
      b.onLoad({ filter: /.*/, namespace: 'preview-icons' }, ({ path }) => ({
        contents: path === 'react-native-svg' ? geometry() : lucide,
        loader: 'jsx',
        resolveDir: process.cwd(),
      }))
    },
  }
}

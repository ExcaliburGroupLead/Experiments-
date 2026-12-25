const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync('Summit-Challenge-Finale.html','utf8').split('<script>')[1].split('</script>')[0]
function scene(reduce=false,stored=''){
 const elements={};let calls=0,store=stored;const el=(id)=>elements[id]??=( {id,hidden:!['start','skip'].includes(id),focus(){},pause(){},play(){calls++;return Promise.resolve()}} );
 vm.runInNewContext(src,{document:{getElementById:el,addEventListener(){}},matchMedia:()=>({matches:reduce,addEventListener(){}}),sessionStorage:{getItem:()=>store,setItem:(_,v)=>store=v,removeItem:()=>store=''}});
 return {el,calls:()=>calls,store:()=>store}
}
let a=scene();a.el('finish').onclick();assert.equal(a.calls(),1);assert.equal(a.store(),'won');a.el('movie').onended();assert.equal(a.el('poster').hidden,false);a.el('recap').onclick();assert.equal(a.el('detail').hidden,false);a.el('back').onclick();assert.equal(a.el('stage').hidden,false);a.el('history').onclick();assert.equal(a.calls(),1);
let b=scene(false,a.store());assert.equal(b.el('poster').hidden,false);assert.equal(b.calls(),0);b.el('notwon').onclick();assert.equal(b.el('partial').hidden,false);assert.equal(b.el('stage').hidden,true);assert.equal(b.calls(),0);
let c=scene(true);c.el('finish').onclick();assert.equal(c.calls(),0);assert.equal(c.el('poster').hidden,false);
let d=scene();d.el('finish').onclick();d.el('skip').onclick();assert.equal(d.el('movie').hidden,true);assert.equal(d.el('recap').hidden,false);d.el('reset').onclick();assert.equal(d.store(),'');assert.equal(d.el('start').hidden,false);console.log('PASS: synthetic win, single presentation, finish→recap, reopen, reload, historical non-win, reduced motion, skip, demo reset.')


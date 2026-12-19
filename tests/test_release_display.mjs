import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {test} from 'node:test';

const source=fs.readFileSync(new URL('../viewer/web/app.js',import.meta.url),'utf8').split("window.addEventListener('hashchange',render);")[0];
function viewer(releases, tracks={}) {
  const app={innerHTML:''}, search={value:''},reading={innerHTML:'',replaceChildren(){this.innerHTML='';}};
  const storage=new Map();
  const context=vm.createContext({document:{documentElement:{dataset:{mode:'public'}},querySelector:s=>s==='#app'?app:s==='#search'?search:s==='#reading'?reading:null,querySelectorAll:()=>[]},location:{hash:'#/',origin:'https://example.com'},URL,URLSearchParams,sessionStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},fetch:async()=>({ok:true,json:async()=>tracks})});
  vm.runInContext(source,context);
  context.fixture={artists:[{id:'artist',name:'Artist',images:[]}],releases,brand:{}};
  vm.runInContext('catalog=fixture',context);
  return {context,app,reading,run:code=>vm.runInContext(code,context)};
}
const release=(id,state,date='',tracks=[{number:1,key:`${id}:1`,title:'Track',status:'no_lyrics',candidate_count:0}])=>({id,title:id,artist_id:'artist',release_status:state,release_date:date,tracks,metadata:{},links:[]});

test('planned and upcoming are labeled; dates do not silently release them',()=>{
  const v=viewer([]);
  for(const state of ['planned','upcoming'])for(const date of ['', '2020-01-01','2099-01-01']){
    v.context.sample=release('draft',state,date);
    assert.match(v.run('releaseBadge(sample)'),/リリース前/);
    assert.equal(v.run('releaseDateLabel(sample)'),date?`${date} 予定`:'リリース日未定');
  }
  for(const state of ['released',null]){
    v.context.sample=release('ordinary',state,'2026-01-01');
    assert.equal(v.run('releaseBadge(sample)'),'');
    assert.equal(v.run('releaseDateLabel(sample)'),'2026-01-01');
  }
});
test('catalog cards show prereleases first and preserve search',()=>{
  const v=viewer([release('released','released','2026-11-01'),release('draft','planned')]);
  v.run('listView(new URLSearchParams())');
  assert.ok(v.app.innerHTML.indexOf('data-release="draft"')<v.app.innerHTML.indexOf('data-release="released"'));
  assert.match(v.app.innerHTML,/class="badge prerelease">リリース前/);
  assert.match(v.app.innerHTML,/リリース日未定/);
  v.run('listView(new URLSearchParams("q=draft"))');
  assert.match(v.app.innerHTML,/data-release="draft"/);
  assert.doesNotMatch(v.app.innerHTML,/data-release="released"/);
  v.run('listView(new URLSearchParams())');
  assert.match(v.app.innerHTML,/data-release="released"/);
});
test('empty planned releases can be listed, searched and opened repeatedly',async()=>{
  const v=viewer([release('empty','planned','',[])]);
  v.run('listView(new URLSearchParams())');
  assert.match(v.app.innerHTML,/href="#\/release\/empty"/);
  v.run('listView(new URLSearchParams("q=empty"))');
  assert.match(v.app.innerHTML,/data-release="empty"/);
  v.run('listView(new URLSearchParams("status=pending_selection"))');
  assert.doesNotMatch(v.app.innerHTML,/data-release="empty"/);
  for(let i=0;i<2;i++){
    await v.run('detailView("empty",new URLSearchParams(),0)');
    assert.match(v.app.innerHTML,/リリース前/);
    assert.match(v.app.innerHTML,/曲目はまだ登録されていません/);
  }
});
test('detail displays scheduled date and prerelease status with existing tracks',async()=>{
  const v=viewer([release('scheduled','upcoming','2027-01-02')]);
  await v.run('detailView("scheduled",new URLSearchParams("track=1"),0)');
  assert.match(v.app.innerHTML,/class="badge prerelease">リリース前/);
  assert.match(v.app.innerHTML,/2027-01-02 予定/);
  assert.match(v.app.innerHTML,/Track/);
});

test('pitch escapes markup and preserves paragraphs without shortening',()=>{
  const v=viewer([]);
  v.context.sample={pitch:[{language:'en',label:'English',body:'First <script>alert(1)</script> & "quote".\n\nSecond paragraph.'},{language:'ja',label:'日本語訳',body:'日本語の全文。'}]};
  const html=v.run('releasePitch(sample)');
  assert.match(html,/ピッチを読む/);
  assert.match(html,/&lt;script&gt;alert\(1\)&lt;\/script&gt; &amp; &quot;quote&quot;/);
  assert.match(html,/\n\nSecond paragraph\./);
  assert.match(html,/lang="ja">日本語の全文。/);
  assert.ok(html.indexOf('lang="en"')<html.indexOf('lang="ja"'));
  assert.doesNotMatch(html,/<script>/);
});
test('empty pitches create no heading or gap',()=>{
  const v=viewer([]);
  for(const pitch of [undefined,[],[{body:null}],[{body:' \n'}]]){
    v.context.sample={pitch};
    assert.equal(v.run('releasePitch(sample)'),'');
  }
});
test('pitch is between work information and gallery and survives repeated navigation',async()=>{
  const withPitch=release('with','planned');
  withPitch.metadata={label:'Test Label'};
  withPitch.pitch=[{language:'en',label:'English',body:'Approved pitch body.'}];
  const v=viewer([withPitch,release('without','released')]);
  v.run('catalog.artists[0].images=[{id:"image",url:"assets/example.png",kind:"アー写",title:"Portrait",status:"selected"}]');
  for(let i=0;i<2;i++){
    await v.run('detailView("with",new URLSearchParams("track=1"),0)');
    const html=v.app.innerHTML;
    assert.ok(html.indexOf('class="catalog-info"')<html.indexOf('class="pitch-section"'));
    assert.ok(html.indexOf('class="pitch-section"')<html.indexOf('class="image-section"'));
    assert.equal((html.match(/Approved pitch body\./g)||[]).length,1);
    assert.match(html,/Track/);
    await v.run('detailView("without",new URLSearchParams("track=1"),0)');
    assert.doesNotMatch(v.app.innerHTML,/ピッチを読む|Approved pitch body/);
    assert.match(v.app.innerHTML,/画像を確認/);
  }
});

test('pre-release detail renders approved MV lyrics with no fabricated ISRC',async()=>{
  const song=release('mv','planned');
  song.tracks[0].status='adopted';
  const v=viewer([song],{'mv:1':{adopted:{id:'adopted',label:'歌詞（MV版）',body:'一行目 <\n\n二行目'}}});
  await v.run('detailView("mv",new URLSearchParams("track=1"),0)');
  assert.match(v.app.innerHTML,/リリース前/);
  assert.match(v.app.innerHTML,/ISRC: 未登録/);
  assert.match(v.reading.innerHTML,/歌詞（MV版）/);
  assert.match(v.reading.innerHTML,/一行目 &lt;\n\n二行目/);
});

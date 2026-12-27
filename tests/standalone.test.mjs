import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const read=name=>readFileSync(new URL(name,root),'utf8');

test('HTML local assets, page anchors and outbound profiles are valid',()=>{
    const html=read('index.html');
    const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
    assert.equal(new Set(ids).size,ids.length);
    for(const [,src] of html.matchAll(/\bsrc="([^"]+)"/g)) {
        assert.doesNotMatch(src,/^(?:https?:|\/)/);
        assert.ok(existsSync(fileURLToPath(new URL(src,root))),src);
    }
    for(const [,href] of html.matchAll(/\bhref="([^"]+)"/g)) {
        if(href.startsWith('#')) assert.ok(ids.includes(href.slice(1)),href);
        else if(!href.startsWith('https://')) assert.ok(existsSync(fileURLToPath(new URL(href,root))),href);
    }
    for(const url of ['https://mycoinstarter.com/','https://mycoinstarter.com/compound-interest-calculator','https://x.com/MyCoinStarter','https://www.youtube.com/@MyCoinStarter','https://www.tiktok.com/@my.coin.starter','https://substack.com/@mycoinstarter']) assert.ok(html.includes('href="'+url+'"'),url);
    assert.doesNotMatch(html,/favicon-christmas|launchigniter|launchit\.fast|type="module"|googletagmanager|analytics\.js/);
    const css=read('css/site.css');
    assert.match(css,/\.social-links img[^}]*width:20px;[^}]*height:20px/);
    assert.doesNotMatch(css,/substack-icon|substack\.png/);
    assert.doesNotMatch(html,/substack-icon|substack\.png/);
    assert.match(html,/src="assets\/social\/substack\.svg" width="20" height="20"/);
    for(const name of ['x','youtube','tiktok','substack']) {
        const svg=read('assets/social/'+name+'.svg');
        assert.match(svg,/viewBox="0 0 24 24"/);
        assert.match(svg,/fill="#116b56"/);
        assert.doesNotMatch(svg,/<script|<image|<foreignObject|\bon\w+\s*=/i);
    }
    assert.equal(existsSync(fileURLToPath(new URL('assets/social/substack.png',root))),false);
    const ui=read('js/compound.js');
    assert.doesNotMatch(ui,/\bfetch\(|\bXMLHttpRequest\b|\bgtag\(/);
    assert.equal(decodeURIComponent(ui.match(/const brandAsset = 'data:image\/svg\+xml;charset=utf-8,([^']+)'/)[1]),read('assets/favicon.svg'));
});

test('UI script initializes, updates, handles invalid inputs, shares and exports CSV in a minimal DOM simulation', async()=>{
    const html=read('index.html');
    const elements=new Map();
    const calls=[];
    // The test intentionally uses a minimal canvas stub rather than a browser engine.
    const ctx=new Proxy({}, {get(t,k){if(k==='createLinearGradient')return ()=>({addColorStop(){}});return t[k]||(()=>{});},set(t,k,v){t[k]=v;return true;}});
    function make(tag='div'){
        return {tag,style:{},hidden:false,children:[],listeners:{},clientWidth:600,clientHeight:210,value:'0',
            addEventListener(type,fn){this.listeners[type]=fn},
            replaceChildren(...children){this.children=children},
            append(...children){this.children.push(...children)},
            insertCell(){const cell=make('td');this.children.push(cell);return cell},
            getContext(){return ctx},contains(){return false},
            click(){calls.push(['download',this.download])},remove(){},scrollIntoView(){},
        };
    }
    for(const [,id] of html.matchAll(/\bid="(ci-[^"]+)"/g))elements.set(id,make());
    const inputs=[...html.matchAll(/<input type="number" name="([^"]+)"[^>]*value="([^"]+)"/g)].map(m=>({name:m[1],value:m[2],validity:{valid:true},labels:[{firstChild:{textContent:m[1]}}],validationMessage:'Invalid value'}));
    inputs.push({name:'frequency',value:'12',validity:{valid:true},selectedOptions:[{text:'Monthly'}]},{name:'currency',value:'USD',validity:{valid:true}});
    const form=elements.get('ci-form');
    form.querySelectorAll=()=>inputs;
    form.elements=Object.fromEntries(inputs.map(x=>[x.name,x]));
    const context=vm.createContext({
       document:{getElementById:id=>elements.get(id),createElement:tag=>make(tag),body:make('body')},
       window:{devicePixelRatio:1,addEventListener(){},prompt(){throw Error('unexpected clipboard fallback')}},
       location:{protocol:'file:',hash:'',href:'file:///private/local/index.html'},
       history:{replaceState(){}},navigator:{clipboard:{writeText:async value=>calls.push(['share',value])}},
       URL:class extends URL{static createObjectURL(blob){calls.push(['blob',blob]);return 'blob:local'}static revokeObjectURL(){}},
       URLSearchParams,Blob,setTimeout:()=>0,ResizeObserver:class{observe(){}}
    });
    vm.runInContext(read('js/compound-math.js'),context);
    vm.runInContext(read('js/compound.js'),context);
    assert.equal(elements.get('ci-total').textContent,'$854,537.02');
    assert.equal(elements.get('ci-rows').children.length,31);
    form.elements.rate.value='0';
    form.listeners.input();
    assert.equal(elements.get('ci-total').textContent,'$190,000');
    form.elements.initial.validity.valid=false;
    form.listeners.input();
    assert.equal(elements.get('ci-result').hidden,true);
    form.elements.initial.validity.valid=true;
    form.listeners.input();
    assert.equal(elements.get('ci-result').hidden,false);
    await elements.get('ci-link').listeners.click();
    assert.match(calls.find(c=>c[0]==='share')[1],/^https:\/\/mycoinstarter\.com\/compound-interest-calculator#plan=/);
    assert.doesNotMatch(calls.find(c=>c[0]==='share')[1],/private\/local/);
    elements.get('ci-csv').listeners.click();
    const csv=await calls.find(c=>c[0]==='blob')[1].text();
    assert.equal(csv.split('\r\n').length,32);
    assert.match(csv,/30,190000\.00,0\.00,190000\.00,/);
    assert.ok(calls.some(c=>c[0]==='download'&&c[1]==='MyCoinStarter-annual.csv'));
});

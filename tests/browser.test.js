'use strict';
// Uses the genuine Ext JS bundled with a local MODX 2.8.5 source checkout.
// MODX_SOURCE=/path/to/revolution node tests/browser.test.js
const {chromium}=require('playwright'),http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert/strict');
const source=process.env.MODX_SOURCE;if(!source)throw Error('Set MODX_SOURCE to MODX 2.8.5 source directory');
const project=path.resolve(__dirname,'..');
const output=process.env.PLAYWRIGHT_OUTPUT_DIR||path.join(project,'.artifacts');fs.mkdirSync(output,{recursive:true});
const initialSvg='<svg class="plan-svg__svg" viewBox="0 0 800 500" xmlns="http://www.w3.org/2000/svg"></svg>';
let schemes=[],calls=[];
const server=http.createServer((req,res)=>{
    const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/pe/api'){
        let body='';req.on('data',c=>body+=c);req.on('end',()=>{const p=new URLSearchParams(body);calls.push(Object.fromEntries(p));let data;
            switch(p.get('op')){
                case 'check':data={matches:{'x-07':100},names:{100:'Квартира 100'},missing:[],duplicates:{},empty:[],extra:{}};break;
                case 'list':
                    data=schemes.map(({svg_code,...row})=>({...row,path_count:(svg_code.match(/<path\b/g)||[]).length}));
                    break;
                case 'get':data=schemes[0];break;
                case 'toggle':data={...schemes[0],revision:schemes[0].revision+1,options:{...schemes[0].options,active:p.get('active')==='1'}};break;
                case 'save':{let s={id:1,revision:schemes.length?schemes[0].revision+1:1,title:p.get('title'),section:p.get('section')||'',svg_code:p.get('svg_code'),show_pins:Number(p.get('show_pins')),image:{path:'plans/test.png',url:'/image.png',width:800,height:500},assignments:[]};schemes=[s];data=s;break;}
                case 'image':data={path:p.get('path'),url:'/image.png',width:1200,height:700};break;
                case 'validate':data={svg:p.get('code'),viewbox:p.get('code').match(/viewBox="([^"]+)"/)?.[1]||p.get('viewbox')};break;
                case 'houses':data=[{id:1,title:'Дом 1'},{id:2,title:'Дом 2'}];break;
                case 'floors':data=Array.from({length:25},(_,i)=>({id:i+1,title:'Этаж '+(i+1),number:String(i+1),section:'Секция '+(1+Math.floor(i/6)),assignment:i===2?{scheme_id:2}:null}));break;
                case 'assign':data={assigned:1};break;
                default:data={};
            }
            res.setHeader('Content-Type','application/json');res.end(JSON.stringify({success:true,object:{data}}));});return;
    }
    if(url.pathname==='/connectors/system/phpthumb.php'&&process.env.PP_DEMO){res.setHeader('Content-Type','image/png');res.end(fs.readFileSync(path.join(process.env.PP_DEMO,'thumb.png')));return;}
    if(url.pathname==='/image.png'){res.setHeader('Content-Type','image/png');res.end(fs.readFileSync(path.join(__dirname,'fixtures/plan.png')));return;}
    if(url.pathname==='/canvas'){
        res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html><meta charset="utf-8"><link rel="stylesheet" href="/pe/css/jr-ui.css"><link rel="stylesheet" href="/pe/css/manager.css"><div id="canvas" style="width:900px;height:600px"></div><script src="/pe/js/geometry.js"></script><script src="/pe/js/editor.js"></script><script>window.changes=0;window.editor=new PlanPointCanvas(document.getElementById('canvas'),{section:'',show_pins:1,image:{url:'/image.png'},svg_code:${JSON.stringify(initialSvg)}},()=>changes++);</script></html>`);return;
    }
    if(url.pathname==='/'){
        res.setHeader('Content-Type','text/html');res.end(`<!doctype html><html><meta charset="utf-8"><link rel="stylesheet" href="/ext/resources/css/ext-all-notheme-min.css"><link rel="stylesheet" href="/modx/templates/default/css/index.css"><link rel="stylesheet" href="/pe/css/jr-ui.css"><link rel="stylesheet" href="/pe/css/manager.css"><script src="/ext/adapter/ext/ext-base.js"></script><script src="/ext/ext-all.js"></script><body id="modx-body-tag"><script>window._=function(k){return k;};window.resourceChanges=0;window.browserCreations=0;window.MODx={siteId:'test-token',config:{assets_url:'/assets/',connectors_url:'/connectors/'},fireResourceFormChange:function(){resourceChanges++;},load:function(c){if(c.xtype==='modx-browser'){browserCreations++;window.testBrowser={show:function(){},hide:function(){},select:c.listeners.select};return testBrowser;}return Ext.ComponentMgr.create(c);}};window.PlanPointConfig={houseId:1,floorId:0,sourceId:1,connector:'/pe/api',remoteImage:true};Ext.onReady(function(){new Ext.TabPanel({id:'modx-resource-tabs',renderTo:document.body,width:1100,height:700,activeTab:0,items:[{title:'Ресурс'}]});});</script><script src="/modx/assets/modext/widgets/core/modx.window.js"></script><script src="/pe/vendor/ace/ace.js"></script><script src="/pe/vendor/ace/mode-html.js"></script><script src="/pe/vendor/ace/theme-textmate.js"></script><script src="/pe/js/planpoint-0.5.8.js"></script><script>window.PlanPointCanvas=function OlderCanvas(){};</script></html>`);return;
    }
    if(url.pathname==='/pe/js/planpoint-0.5.8.js'){
        res.setHeader('Content-Type','text/javascript');
        res.end(process.env.PP_BUNDLE?fs.readFileSync(process.env.PP_BUNDLE):['jr-ui','geometry','editor','manager'].map(name=>fs.readFileSync(path.join(project,'assets/components/planpoint/js',name+'.js'),'utf8')).join('\n'));return;
    }
    let file;if(url.pathname.startsWith('/ext/'))file=path.join(source,'manager/assets/ext3',url.pathname.slice(5));
    else if(url.pathname.startsWith('/modx/'))file=path.join(source,'manager',url.pathname.slice(6));
    else if(url.pathname.startsWith('/pe/'))file=path.join(project,'assets/components/planpoint',url.pathname.slice(4));
    if(!file||!fs.existsSync(file)){res.statusCode=404;res.end();return;}res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.svg')?'image/svg+xml':file.endsWith('.css')?'text/css':'application/octet-stream');res.end(fs.readFileSync(file));
});
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_EXECUTABLE||undefined,args:['--no-sandbox']});const page=await browser.newPage({hasTouch:true,viewport:{width:1440,height:1000}});const errors=[];page.setDefaultTimeout(10000);page.on('pageerror',e=>{errors.push(e.message);console.error('PAGE',e.stack);});page.on('dialog',d=>d.accept());
try{
    await page.goto(base+'/canvas');await page.waitForFunction(()=>editor.unit>0);
    await page.evaluate(()=>editor.start());
    await page.evaluate(()=>{editor.draft=[[100,100]];});
    const originalDraft=await page.evaluate(()=>JSON.stringify(editor.draft));
    await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>editor.draft.length),0);
    await page.keyboard.press('Control+z');assert.equal(await page.evaluate(()=>JSON.stringify(editor.draft)),originalDraft);
    await page.keyboard.press('Control+Shift+z');assert.equal(await page.evaluate(()=>editor.draft.length),0);
    await page.evaluate(()=>{editor.draft=[];editor.history=[];editor.future=[];});
    // Coordinates on actual SVG are mapped using its screen matrix.
    const click=async(x,y)=>{const p=await page.evaluate(([x,y])=>{const p=editor.svg.createSVGPoint();p.x=x;p.y=y;const q=p.matrixTransform(editor.svg.getScreenCTM());return{x:q.x,y:q.y};},[x,y]);await page.mouse.click(p.x,p.y);};
    await click(100,100);await page.keyboard.down('Shift');await click(270,130);await page.keyboard.up('Shift');assert(await page.evaluate(()=>editor.draft[1][1]===editor.draft[0][1]&&Math.abs(editor.draft[1][1]-100)<0.001));await page.keyboard.press('Control+z');assert.equal(await page.evaluate(()=>editor.draft.length),1);await page.keyboard.press('Control+Shift+z');assert.equal(await page.evaluate(()=>editor.draft.length),2);await page.keyboard.press('Control+z');await page.mouse.move(450,240);assert(await page.locator('.pe-draft-preview').getAttribute('points'));await click(300,100);await click(300,300);await click(100,300);await page.keyboard.press('Enter');assert.equal(await page.evaluate(()=>editor.areas.length),0);await click(100,100);
    assert.equal(await page.evaluate(()=>editor.areas.length),1);assert.equal(await page.evaluate(()=>editor.selected),0);assert.equal(await page.evaluate(()=>editor.pins.length),1);
    await page.evaluate(()=>editor.rename('x-06'));assert.equal(await page.evaluate(()=>editor.pins[0].key),'x-06');
    assert.equal(await page.evaluate(()=>editor.drawMode),true);assert.equal(await page.evaluate(()=>editor.draft.length),0);await click(400,100);await click(500,100);await click(500,200);await click(400,100);
    assert.equal(await page.evaluate(()=>editor.areas.length),2);await page.evaluate(()=>editor.rename('x-06'));assert.equal(await page.evaluate(()=>editor.pins.length),1);
    await page.evaluate(()=>editor.zoom(2));
    const box=await page.locator('.pe-canvas').boundingBox();await page.mouse.move(box.x+400,box.y+200);await page.mouse.down({button:'middle'});await page.mouse.move(box.x+250,box.y+200);await page.mouse.up({button:'middle'});assert(await page.evaluate(()=>editor.panX)<0);await page.evaluate(()=>editor.fit());
    const serialized=await page.evaluate(()=>editor.serialize());assert(serialized.includes('r="0.4"'));assert.equal((serialized.match(/data-i="x-06"/g)||[]).length,2);
    await page.screenshot({path:path.join(output,'editor-check.png')});
    assert(await page.evaluate(()=>{
        editor.scheme.options={prefix:'x-',pad:0,targets:{park:{type:'info',title:'Парк'}}};
        editor.pins.push({key:'park',cx:30,cy:40,r:1});
        editor.selectPin(editor.pins.length-1);editor.rename('garden');
        if(editor.scheme.options.targets.garden.title!=='Парк')return false;
        editor.deleteArea();editor.undo();editor.undo();
        return editor.selection().key==='park'&&editor.scheme.options.targets.park.title==='Парк';
    }));
    await page.evaluate(()=>{editor.start();editor.ortho=true;});
    await click(550,330);await click(700,350);await click(680,440);await click(550,330);
    assert(await page.evaluate(()=>{var pts=editor.areas[editor.areas.length-1].points;return pts.every((p,i)=>{var q=pts[(i+1)%pts.length];return Math.abs(p[0]-q[0])<.001||Math.abs(p[1]-q[1])<.001;});}));
    await page.keyboard.press('Control+z');assert.equal(await page.evaluate(()=>editor.areas.length),2);assert.equal(await page.evaluate(()=>editor.draft.length),0);await page.keyboard.press("Control+y");assert.equal(await page.evaluate(()=>editor.areas.length),3);
        schemes=[{id:1,title:'Типовая',section:'',image:{url:'/image.png',path:'plans/test.png',width:800,height:500},assignments:[],floor_labels:Array.from({length:30},(_,i)=>({section:'Секция '+(1+Math.floor(i/5)),number:i%5+1})),revision:1,show_pins:1,svg_code:serialized}];
    await page.goto(base+'/');
    if(process.env.PP_STYLES)for(const css of process.env.PP_STYLES.split(':'))await page.addStyleTag({path:css});
    assert.equal(await page.evaluate(()=>Ext.getCmp('modx-resource-tabs').getActiveTab().title),'Ресурс');assert.equal(await page.locator('.pe-scheme-grid').count(),0);await page.getByText('Планировки',{exact:true}).click();
    // Reproduce the category page's miniShop3 box model on a clean MODX checkout.
    await page.addStyleTag({content:'.x-panel *, .x-window *, .x-grid3 * {box-sizing:content-box!important}'});
    await page.locator('.pp-actions').first().waitFor();
    assert(await page.locator('.pp-actions').first().evaluate(n=>{
        const cell=n.parentElement.getBoundingClientRect();
        return Array.from(n.children).every(b=>b.getBoundingClientRect().left>=cell.left&&b.getBoundingClientRect().right<=cell.right&&b.offsetWidth===32);
    }));
    assert.equal(await page.locator('[role=switch]').first().evaluate(n=>n.offsetHeight),20);
    await page.screenshot({path:path.join(output,'category.png')});
    await page.getByText('Инструкция',{exact:true}).click();
    const codes=page.locator('.pp-guide pre');
    assert.equal(await codes.first().innerText(),'[[!PlanPointRender]]');
    await page.context().grantPermissions(['clipboard-read','clipboard-write'],{origin:base});
    await page.locator('.pp-guide button').nth(1).click();
    await page.getByText('Код скопирован.',{exact:true}).waitFor();
    assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await codes.nth(1).innerText());
    await page.getByText('Закрыть',{exact:true}).click();
    await page.getByText('Добавить схему',{exact:true}).click();
    const titleHelp=page.locator('.x-window:visible input[aria-describedby]').first();
    assert.match(await titleHelp.evaluate(el=>document.getElementById(el.getAttribute('aria-describedby')).textContent),/По названию/);
    await page.getByText('Отмена',{exact:true}).click();
    await page.locator('[data-act=toggle]').click();await page.waitForTimeout(150);assert(calls.some(c=>c.op==='toggle'&&c.active==='0'));
    assert.equal(await page.locator('[data-act=toggle]').getAttribute('aria-checked'),'false');
    assert.match(await page.locator('.pe-thumb').first().getAttribute('src'),/phpthumb/);
    await page.getByText('Типовая',{exact:true}).click();
    await page.waitForSelector('.pe-editor-window.zoom-in');await page.waitForTimeout(300);await page.getByText('Редактор',{exact:true}).click();await page.waitForSelector('.pe-canvas svg');
    async function checkFields(){
        assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('.pp-main label>input:not([type=checkbox]),.pp-main select,.pp-config label>input,.pp-config select,.pp-range input,.pp-range select')).filter(n=>n.offsetWidth&&n.getBoundingClientRect().right>n.parentElement.getBoundingClientRect().right+1).map(n=>n.outerHTML.slice(0,100))),[]);
    }
    await page.locator('.pp-light select').selectOption('60');
    assert.match(await page.locator('.pe-canvas image').getAttribute('opacity'),/0.6/);
    await page.locator('[data-marker]').first().click();
    assert.equal(await page.locator('.pe-selected').count(),1);
    assert.equal(await page.locator('[data-name]').inputValue(),'x-06');
    await checkFields();
    await page.locator('[data-layer=area]').first().click();
    const area=page.locator('.pe-selected'),marker=page.locator('.pe-pin-active');
    const beforeDrag=await area.getAttribute('d'),pinX=await marker.getAttribute('cx');
    const rect=await area.boundingBox();
    await page.mouse.move(rect.x+35,rect.y+35);await page.mouse.down();
    await page.mouse.move(rect.x+65,rect.y+55,{steps:5});await page.mouse.up();
    assert.notEqual(await area.getAttribute('d'),beforeDrag);
    assert.equal(await marker.getAttribute('cx'),pinX); // Shared pin stays with both contours.
    await page.keyboard.press('Control+z');
    assert.equal(await area.getAttribute('d'),beforeDrag);
    assert.equal(await marker.getAttribute('cx'),pinX);
    await page.locator('[data-tool=arc]').click();
    const edge=await page.locator('circle[data-edge="0"]').boundingBox();
    await page.mouse.move(edge.x+edge.width/2,edge.y+edge.height/2);
    await page.mouse.down();await page.mouse.move(edge.x+edge.width/2+20,edge.y-52,{steps:5});await page.mouse.up();
    const curved=await area.getAttribute('d');
    const handle=await page.locator('circle[data-edge="0"][data-size="24"]').boundingBox();
    await page.mouse.move(handle.x+handle.width/2,handle.y+handle.height/2);
    await page.mouse.down();await page.mouse.move(handle.x-30,handle.y+15,{steps:4});await page.mouse.up();
    assert.notEqual(await area.getAttribute('d'),curved);
    assert.equal((await area.getAttribute('d')).split('L').length,27);
    await page.keyboard.press('Control+z');
    assert.equal(await area.getAttribute('d'),curved);
    await page.keyboard.press('Control+z');
    assert.equal((await page.locator('.pe-selected').getAttribute('d')).split('L').length,4);
    await page.locator('[data-tool=arc]').click();
    const side=page.locator('line[data-owner="0"][data-edge="0"]');
    const line=await side.boundingBox();
    await page.mouse.move(line.x+line.width*.28,line.y);await page.mouse.down();
    await page.mouse.move(line.x+line.width*.28,line.y-28,{steps:5});await page.mouse.up();
    assert.notEqual(await area.getAttribute('d'),beforeDrag);
    await page.keyboard.press('Control+z');
    await page.locator('[data-op=trash]').click();await page.keyboard.press('Control+z');assert.equal(await page.locator('.pe-area').count(),2);
    await page.locator('.pe-area').first().click({position:{x:35,y:35}});await page.locator('[data-name]').fill('x-07');await page.locator('[data-name]').press('Tab');
    assert(await page.locator('.pp-coordinates select').first().isHidden());
    await page.locator('.pp-tabs').getByText('Назначение',{exact:true}).click();
    await page.locator('[name=floor] option').first().waitFor({state:'attached'});
    await page.locator('[data-assign]').click();
    await page.locator('[data-floor="3"]').check();
    assert(await page.locator('.pp-replace').isVisible());
    await page.locator('[data-floor="3"]').uncheck();
    await page.locator('[data-floor="1"]').check();
    await page.getByText('Применить к схеме',{exact:true}).click();
    assert(!calls.some(c=>c.op==='assign'));
    await page.locator('[name=preset]').selectOption('smk');
    assert.equal(await page.locator("[name=preset]").inputValue(),"smk");
    await page.locator(".pp-key summary").click();
    await checkFields();
    assert.equal(await page.locator("[name=group]").inputValue(),"section");
    await page.locator(".pp-key summary").click();
    await page.getByText('Проверить связи',{exact:true}).click();
    await page.locator('[data-area-key="x-07"]').click();
    await page.locator('.pe-selected').waitFor();
    await page.locator('.pp-tools .pp-tool').last().click();
    await page.screenshot({path:path.join(output,'planpoint-editor.png')});
    await page.keyboard.press('n');await page.locator('.pe-canvas svg').click({position:{x:70,y:70}});await page.locator('.pe-canvas svg').click({position:{x:170,y:70}});assert.equal(await page.locator('.pe-draft').count(),1);await page.keyboard.press('Escape');assert.equal(await page.locator('.pe-draft').count(),0);assert.equal(await page.locator('.pe-area').count(),2);await page.keyboard.press('Escape');
    // Draft cancellation must retain the two saved areas; save shortcut avoids the browser Save dialog.
    await page.keyboard.press('Control+s');await page.waitForTimeout(200);assert(calls.some(c=>c.op==='save'&&JSON.parse(c.floor_changes).selected.includes(1)));
    assert(await page.getByText(/Сохранено в/).count());
    await page.getByText('Основное',{exact:true}).click();
    await page.locator('.pp-main select').selectOption('map');
    assert(await page.locator('.pp-main [name=section]').isHidden());
    await page.locator('.pp-main select').selectOption('floor');
    await page.locator('.pp-file .pp-clear button').click();
    assert(await page.locator('.pp-file-info img').isHidden());
    for(let repeat=0;repeat<2;repeat++){
        await page.locator('.pp-file').waitFor();

        await page.locator('.pp-file:visible').getByText('Из файлов MODX',{exact:true}).first().click();
        await page.evaluate(()=>testBrowser.select({relativeUrl:'plans/replaced.png'}));
        await page.waitForTimeout(100);assert.equal(await page.locator('.pp-dialog:visible').count(),0);
    }
    assert.equal(await page.evaluate(()=>browserCreations),1);assert.equal(await page.evaluate(()=>resourceChanges),0);
    await page.getByText('Дополнительно',{exact:true}).click();await page.getByText('Изменить контуры · SVG',{exact:true}).click();await page.waitForSelector('.ace_editor');assert(await page.evaluate(()=>ace.edit(document.querySelector('.ace_editor')).getValue().includes('x-07')));await page.getByText('Применить',{exact:true}).click();await page.waitForTimeout(150);assert(calls.some(c=>c.op==='validate'));await page.getByText('Заменить контуры и точки',{exact:true}).click();await page.getByText('Редактор',{exact:true}).click();await page.keyboard.press('Control+s');await page.waitForTimeout(150);await page.getByText('Закрыть',{exact:true}).click();
    assert.ok(calls.some(c=>c.op==='list' && c.summary==='1'));
    await page.screenshot({path:path.join(output,'planpoint-list.png')});
    const search=page.locator('.jr-filters input.x-form-text').first();await search.fill('Нет совпадений');await search.press('Enter');await page.getByText('Схемы не найдены',{exact:true}).waitFor();await search.fill('');await search.press('Enter');await page.getByText('Типовая',{exact:true}).waitFor();
    await page.locator('.pe-scheme-grid button[data-act=assign]').first().click();await page.locator('.pp-levels').waitFor();
    await checkFields();
    await page.locator('.pp-range input').first().fill('1');
    await page.locator('.pp-range input').last().fill('2');
    await page.getByText('Добавить диапазон',{exact:true}).click();
    assert.equal(await page.locator('[data-floor]:checked').count(),2);
    const collapse=page.locator('.pp-section button').first();
    await collapse.click();
    assert.equal(await page.locator('[data-floor]:checked:visible').count(),0);
    assert.equal(await page.locator('[data-floor]:checked').count(),2);
    await collapse.click();
    assert(await page.locator('.pp-levels').evaluate(n=>n.scrollHeight>n.clientHeight&&n.scrollWidth===n.clientWidth));
    await page.waitForTimeout(320);
    await page.screenshot({path:path.join(output,'floors.png')});
    await page.getByText('Сохранить назначения',{exact:true}).click();await page.waitForTimeout(200);assert(calls.some(c=>c.op==='assign'));
    await page.locator('.pe-scheme-grid [data-act=more]').first().click();
    await page.locator('.x-menu:visible').getByText('Копировать',{exact:true}).click();await page.getByText('Копировать схему',{exact:true}).waitFor();await page.getByText('Отмена',{exact:true}).click();
    await page.locator('.pe-scheme-grid [data-act=more]').first().click();
    await page.locator('.x-menu:visible').getByText('Просмотр',{exact:true}).click();await page.waitForSelector('.x-window.zoom-in .pe-preview');await page.evaluate(()=>Ext.WindowMgr.getActive().close());
    await page.locator('[data-act=canvas]').first().click();
    await page.waitForSelector('.pe-editor-window .pe-canvas svg');
    const schemeWindow=page.locator('.pe-editor-window');
    const drawingWidth=(await schemeWindow.boundingBox()).width;
    await page.getByText('Основное',{exact:true}).click();
    assert((await schemeWindow.boundingBox()).width < drawingWidth);
    const name=page.locator('.pp-main [name=title]');
    const initialName=await name.inputValue();
    await name.fill('Проверка черновика');
    await page.getByText('Редактор',{exact:true}).click();
    await page.getByText('Основное',{exact:true}).click();
    assert.equal(await name.inputValue(),'Проверка черновика');
    await name.fill(initialName);
    await page.getByText('Закрыть',{exact:true}).click();
    await schemeWindow.waitFor({state:'hidden'});
    if(process.env.PP_DEMO){
        const dir=process.env.PP_DEMO;
        schemes[0].svg_code=fs.readFileSync(path.join(dir,'old.svg'),'utf8');
        schemes[0].image.url='data:image/png;base64,'+fs.readFileSync(path.join(dir,'old.png')).toString('base64');
        schemes[0].section='1';schemes[0].image.width=1266;schemes[0].image.height=1100;
        for(const [width,height] of [[1439,799],[1100,700]]){
            await page.setViewportSize({width,height});
            await page.locator('[data-act=edit]').first().click();await page.waitForTimeout(420);
            if(width===1439)await page.locator('.pe-editor-window .x-tool-maximize').click();
            await page.getByText('Основное',{exact:true}).click();
            await page.waitForTimeout(300);
            await checkFields();
            assert((await page.locator('.pp-main select').boundingBox()).width>300);
            assert.equal(await page.locator('.pp-tabs .x-tab-panel-bwrap').first().evaluate(n=>getComputedStyle(n).boxShadow),'none');
            assert(await page.locator('.pp-file .pp-clear button:visible').first().evaluate(n=>n.offsetHeight)>0);
            await page.screenshot({path:path.join(output,'main'+width+'.png')});
            if(width===1100){
                await page.evaluate(()=>Ext.WindowMgr.getActive().setHeight(440));
                await page.waitForTimeout(100);
                assert(await page.locator('.pp-main').evaluate(n=>{const el=n.parentElement;el.scrollTop=500;return el.scrollTop>0&&el.clientWidth===el.scrollWidth;}));
                await page.evaluate(()=>Ext.WindowMgr.getActive().setHeight(650));
            }
            await page.getByText('Справка',{exact:true}).click();
            await page.getByText('Редактор',{exact:true}).click();
            await page.locator('.pe-area').first().click({position:{x:40,y:40}});
            await page.waitForTimeout(200);
            await page.screenshot({path:path.join(output,'demo'+width+'.png')});
            const view=page.locator('.pe-editor-window .pe-canvas');
            await view.hover();const before=await view.locator('svg').getAttribute('viewBox');
            await page.mouse.wheel(0,-200);await page.waitForTimeout(100);
            assert.notEqual(await view.locator('svg').getAttribute('viewBox'),before);
            assert.equal(await page.evaluate(()=>window.scrollY),0);
            assert.deepEqual(await page.evaluate(()=>Array.from(document.querySelectorAll('.pe-editor-window *')).filter(n=>!n.matches('.pp-layers,.pp-inspector')&&n.clientHeight&&/auto|scroll/.test(getComputedStyle(n).overflow)&& (n.scrollHeight>n.clientHeight+1||n.scrollWidth>n.clientWidth+1)).map(n=>[n.className,n.scrollWidth-n.clientWidth,n.scrollHeight-n.clientHeight])),[]);
            await page.locator('.pp-tabs').getByText('Назначение',{exact:true}).click();await page.waitForTimeout(180);
            await page.screenshot({path:path.join(output,'links'+width+'.png')});
            await page.getByText('Закрыть',{exact:true}).click();
        }
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('[data-act=edit]').first().click();await page.waitForTimeout(420);
    await page.getByText('Редактор',{exact:true}).click();
    await page.waitForTimeout(300);
    await page.screenshot({path:path.join(output,'mobile.png')});
    assert(await page.locator('.pp-rail').evaluate(n=>{n.scrollLeft=500;return n.scrollLeft>0;}));
    assert((await page.locator('.pe-canvas').boundingBox()).height>250);
    await page.locator('[data-tool=fit]').click();
    const cdp=await page.context().newCDPSession(page);
    const touch=async(type,x,y)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y}]});
    const pos=await page.locator('.pe-area').first().evaluate(path=>{
        const r=path.getBoundingClientRect();
        for(let x=r.left+8;x<r.right-8;x+=4)for(let y=r.top+8;y<r.bottom-8;y+=4)
            if(document.elementFromPoint(x,y)===path)return {x,y};
    });
    const touchPath=page.locator('.pe-area').first(),original=await touchPath.getAttribute('d');
    await touch('touchStart',pos.x,pos.y);
    await touch('touchMove',pos.x+18,pos.y+14);await touch('touchEnd');
    assert.notEqual(await touchPath.getAttribute('d'),original);
    await page.keyboard.press('Control+z');
    assert.equal(await touchPath.getAttribute('d'),original);
    await page.getByText('Закрыть',{exact:true}).click();
    await page.locator('.pe-editor-window').waitFor({state:'hidden'});
    await page.setViewportSize({width:1100,height:700});
    await page.locator('[data-act=edit]').first().click();await page.waitForTimeout(420);
    await page.locator('.pp-main [name=title]').fill('Проверка закрытия');
    await page.getByText('Закрыть',{exact:true}).click();
    await page.getByText('Не сохранять',{exact:true}).click();
    await page.locator('.pe-editor-window').waitFor({state:'hidden'});
    if(process.env.PP_DEMO&&fs.existsSync(path.join(process.env.PP_DEMO,'map.json'))){
        const demo=JSON.parse(fs.readFileSync(path.join(process.env.PP_DEMO,'map.json')));
        schemes[0]={...schemes[0],title:'Генплан района',options:JSON.parse(demo.options_json),names:{8855:'Дом ТХ-4'},svg_code:demo.svg_code,image:{...JSON.parse(demo.image_json),url:'data:image/jpeg;base64,'+fs.readFileSync(path.join(process.env.PP_DEMO,'map.jpg')).toString('base64')}};
        await page.locator('[data-act=edit]').first().click();await page.waitForTimeout(420);
        assert(await page.locator('.pp-tabs').getByText('Назначение',{exact:true}).isHidden());
        await page.getByText('Редактор',{exact:true}).click();
        await page.locator('.pp-layers').getByText('gorizont-3',{exact:true}).click();
        assert.equal(await page.locator('.pp-layer:has([aria-pressed=true]) [aria-pressed=true]').count(),2);
        assert.equal(await page.locator('.pe-tag-active + text').textContent(),'gorizont-3');
        await page.waitForTimeout(300);
        await page.screenshot({path:path.join(output,'map.png')});
        assert.equal(await page.locator('.pp-tabs .x-tab-strip-wrap').evaluate(n=>n.scrollLeft),0);
        const mapPin=page.locator('.pe-pin-active'),oldPin=await mapPin.getAttribute('cx');
        assert.equal(await page.locator('.pe-halo').count(),0);
        assert.equal(await mapPin.evaluate(n=>getComputedStyle(n).stroke),'none');
        const origin=await page.locator('.pe-selected').evaluate(path=>{
            const r=path.getBoundingClientRect();
            for(let x=r.left+10;x<r.right-10;x+=3)for(let y=r.top+10;y<r.bottom-10;y+=3)
                if(document.elementFromPoint(x,y)===path)return {x,y};
        });
        await page.mouse.move(origin.x,origin.y);await page.mouse.down();await page.mouse.move(origin.x+25,origin.y);await page.mouse.up();
        assert.notEqual(await mapPin.getAttribute('cx'),oldPin);
        await page.keyboard.press('Control+z');
        assert.equal(await mapPin.getAttribute('cx'),oldPin);
        await page.locator('[data-name]').fill('8857');await page.locator('[data-name]').press('Tab');
        assert.equal(await page.locator('.pe-tag-active + text').textContent(),'8857');
        await page.locator('[data-tool=point]').click();
        await page.locator('.pe-canvas svg').click({position:{x:120,y:150}});
        assert.equal(await page.locator('[data-name]').inputValue(),'1');
        await page.locator('[data-name]').fill('park');await page.locator('[data-name]').press('Tab');
        await page.keyboard.press('Control+s');await page.waitForTimeout(250);
        assert.equal(JSON.parse(calls.filter(c=>c.op==='save').at(-1).options).root,0);
        const savedSvg=calls.filter(c=>c.op==='save').at(-1).svg_code;
        assert(savedSvg.includes('data-i="8857"')&&savedSvg.includes('data-pin="8857"')&&savedSvg.includes('data-pin="park"'));
        assert.equal(JSON.parse(calls.filter(c=>c.op==='save').at(-1).options).targets['gorizont-1'].id,8855);
        await page.getByText('Дополнительно',{exact:true}).click();
        await page.getByText('Изменить контуры · SVG',{exact:true}).click();
        const replacement='<svg xmlns="http://www.w3.org/2000/svg" class="plan-svg__svg" viewBox="5 6 400 300"><path class="path-item" data-i="007" d="M10 10L50 10L50 50Z"/><circle data-pin="007" cx="30" cy="15" r="1"/></svg>';
        await page.locator('.ace_editor').evaluate((node,raw)=>ace.edit(node).setValue(raw),replacement);
        await page.getByText('Применить',{exact:true}).click();
        await page.getByText('Заменить контуры и точки',{exact:true}).click();
        await page.keyboard.press('Control+s');
        await page.waitForFunction(()=>document.querySelector('.pe-editor-window .pe-saved'));
        assert.equal(calls.filter(c=>c.op==='save').at(-1).svg_code,replacement);
    }
    assert.deepEqual(errors,[]);console.log('Browser: continuous drawing, Enter ignored, shared pin, pan/fit, native MODX tab, direct key, actions/search/Ctrl+S/assign/copy/preview, Ace import, native picker isolation and repeated browser OK');
}finally{await browser.close();await new Promise(r=>server.close(r));}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});

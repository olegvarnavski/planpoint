(function(){
'use strict';
var knownSchemeTitles={},C=window.PlanPointConfig, E=Ext.util.Format.htmlEncode, G=window.PlanPointGeometry;
if(!C)return;
// Capture the constructor from this build before other manager scripts run.
var Canvas=window.PlanPointCanvas, UI=window.JRUIv1;
function fail(message){Ext.Msg.alert('PlanPoint',E(String(message)));}
function api(op,params,done,onFailure){
    Ext.Ajax.request({url:C.connector,method:'POST',params:Ext.apply({action:'api',op:op,HTTP_MODAUTH:MODx.siteId},params||{}),
        success:function(r){try{var a=Ext.decode(r.responseText);if(!a.success){if(onFailure)onFailure();fail(a.message||'Ошибка запроса');return;}done(a.object.data);}catch(e){if(onFailure)onFailure();fail(e.message);}},
        failure:function(){if(onFailure)onFailure();fail('Сервер недоступен. Изменения на экране сохранены.');}});
}
function explain(control, text) {
    control.on('afterrender', function () {
        var input = control.getEl().dom;
        var field = input.closest('.x-form-item');
        var label = field && (field.querySelector('.x-form-cb-label') || field.querySelector('label'));
        if (!label) { input.title = text; return; }
        var note = document.createElement('span');
        note.textContent = 'i';
        label.append(' ',note);
        UI.hint(note,text);
        var desc=document.createElement('span');
        desc.hidden=true; desc.id=Ext.id(); desc.textContent=text;
        field.appendChild(desc);
        input.setAttribute('aria-describedby',desc.id);
    });
    return control;
}
function field(label,value){
    var hints={
        'Название':'Например, «Типовой этаж, корпус А». По названию схему находят в списке.',
        'Подъезд/Секция':'Для ключа x2-03 введите 2. Для x-03 оставьте поле пустым. Изменение секции влияет на новые контуры.',
        'Изображение':'Путь и размеры появятся после выбора файла PNG или JPG.',
        'Номер':'Введите номер квартиры, сохраняя начальные нули. Например, 03.',
        'data-i':'Точный ключ карточки на сайте, например x2-03. Правка применяется при выходе из поля.'
    };
    return explain(new Ext.form.TextField({fieldLabel:label,value:value||'',anchor:'100%'}), hints[label]);
}
function guide() {
    var examples = [
        ['Шаблон или чанк MODX', 'Вставьте в место для плана на странице этажа. Сниппет возьмёт ID текущего ресурса и выведет схему в стандартной обёртке.', '[[!PlanPointRender]]'],
        ['Файловый шаблон Fenom', 'В chunks/catalog/plan/svg.tpl замените вывод изображения и SVG из старого TV. Внутри существующего блока .plan-svg оставьте подписи улиц и HTML-метки квартир.', [
            "{set $scheme = $_modx->runSnippet('PlanPointRender', [",
            "    'floorId' => $_modx->resource.id,",
            "    'inner' => 1",
            "])}",
            "{if $scheme | trim}",
            "    {$scheme}",
            "{else}",
            "    <p>Планировка этого этажа пока не добавлена.</p>",
            "{/if}"
        ].join('\n')]
    ];
    var content = '<h3>Создать и показать схему</h3><ol>' +
        '<li>Откройте сохранённый ресурс дома и вкладку «Планировки». Нажмите «Добавить схему», введите название и выберите PNG или JPG.</li>' +
        '<li>В редакторе выберите многоугольник. Обведите квартиру щелчками и замкните контур нажатием на первую вершину. Shift выравнивает сторону, Esc отменяет незаконченный контур.</li>' +
        '<li>Выберите контур стрелкой. Проверьте номер и ключ data-i. Если на сайте используются метки квартир, включите SVG-точки и проверьте положение точки.</li>' +
        '<li>Нажмите «Сохранить» или Ctrl+S. Закройте редактор, нажмите «Назначение» у схемы, отметьте этажи и нажмите «Сохранить назначения».</li></ol>' +
        '<h3>Подключить к сайту</h3><p>Выберите пример для своего шаблона. Код добавляют один раз в шаблон этажа.</p>';
    examples.forEach(function(example, index) {
        content += '<h4>'+E(example[0])+'</h4><p>'+E(example[1])+'</p><div class="pp-code"><pre><code>'+E(example[2])+'</code></pre>' +
            '<button type="button" class="jr-icon" aria-label="Копировать код" title="Копировать код" data-copy="'+index+'"><img alt="" src="'+toolIcon('copy')+'"></button></div>';
    });
    content += '<p role="status" aria-live="polite"></p><h3>Проверить результат</h3><p>Откройте назначенный этаж. Для каждой видимой метки ключи контура data-i, точки data-pin и карточки квартиры должны совпасть, включая дефисы и нули. Переходы и статусы брони обрабатывает JavaScript сайта.</p>';
    var win = UI.dialog({cls:'pp-dialog',title:'Инструкция PlanPoint',modal:true,layout:'fit',
        width:Math.min(window.innerWidth-24,720),height:Math.min(window.innerHeight-32,680),
        items:[{xtype:'panel',border:false,autoScroll:true,html:'<div class="pp-guide">'+content+'</div>'}],
        buttons:[{text:'Закрыть',handler:function(){win.close();}}]});
    win.show();
    win.getEl().on('click',function(event){
        var button=event.getTarget('button[data-copy]');
        if (!button) return;
        var status=win.getEl().dom.querySelector('[role="status"]');
        function selectCode(){
            var selection=window.getSelection(),range=document.createRange();
            range.selectNodeContents(button.previousElementSibling);
            selection.removeAllRanges();selection.addRange(range);
            status.textContent='Код выделен. Нажмите Ctrl+C или ⌘C.';
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(examples[Number(button.dataset.copy)][2]).then(function(){
                status.textContent='Код скопирован.';
                button.classList.add('pp-copied');
                setTimeout(function(){button.classList.remove('pp-copied');},1400);
            },selectCode);
        } else selectCode();
    });
}
var imageBrowser=null,imageCallback=null;
function chooseImage(form,callback){
    imageCallback=callback;
    if(!imageBrowser)imageBrowser=MODx.load({xtype:'modx-browser',source:C.sourceId,multiple:false,allowedFileTypes:'png,jpg,jpeg',listeners:{select:function(data){
        if(!data)return;var path=data.pathRelative||data.relativeUrl||data.url;
        if(imageCallback)imageCallback(path);imageBrowser.hide();
    }}});
    if(imageBrowser&&imageBrowser.show)imageBrowser.show();
}
function upload(callback){
    var input=document.createElement('input');input.type='file';input.accept='image/png,image/jpeg';
    input.addEventListener('change',function(){if(!input.files[0])return;var f=new FormData();f.append('image',input.files[0]);f.append('action','api');f.append('op','upload');f.append('house_id',C.houseId);f.append('HTTP_MODAUTH',MODx.siteId);
        fetch(C.connector,{method:'POST',body:f,credentials:'same-origin',headers:{modAuth:MODx.siteId}}).then(function(r){return r.json();}).then(function(a){if(!a.success)throw Error(a.message);callback(a.object.data);}).catch(function(e){fail(e.message);});
    });input.click();
}
function thumb(image){
    return MODx.config.connectors_url+'system/phpthumb.php?w=144&h=96&f=png&source='+(Number(image.source)||C.sourceId)+'&src='+encodeURIComponent(image.path);
}
function imagePicker(host,current,callback){
    var uid=host.id||(host.id=Ext.id()),picker,request=0,dead=false,valid=true;
    function set(image){
        if(dead)return;
        valid=!!image;
        if(callback(image)===false)image=current;
        current=image;valid=!!image;
    }
    function accept(value){
        var id=++request;valid=false;
        if(!value)return set(null);
        api('image',{house_id:C.houseId,path:value},function(image){if(id===request)set(image);},function(){if(id===request)set(current);});
    }
    function browse(){chooseImage(null,function(path){if(!dead)accept(path);});}
    var actions=[
        {xtype:'button',cls:'jr-button',text:'Из файлов MODX',handler:browse},
        {xtype:'button',cls:'jr-button',text:'С компьютера',handler:function(){upload(function(image){accept(image.path);});}}
    ];
    if(C.remoteImage)actions.push({xtype:'button',cls:'jr-button',text:'По ссылке',handler:function(){
        Ext.Msg.prompt('Загрузка через MultiPic','Ссылка на PNG или JPEG',function(button,url){
            if(button!=='ok'||!url.trim()||dead)return;
            var id=++request;valid=false;
            api('remote-image',{house_id:C.houseId,url:url.trim()},function(image){if(id===request)set(image);},function(){if(id===request)set(current);});
        });
    }});
    actions.push({xtype:'button',cls:'jr-button pp-clear',text:'Очистить',handler:function(){accept('');}});
    picker=new Ext.Container({renderTo:uid,layout:'auto',cls:'jr-inline',items:actions});
    return {ready:function(){return valid&&!!current;},destroy:function(){
        dead=true;request++;picker.destroy();
    }};
}
function creation(refresh){
    var control,title=field('Название'),section=field('Подъезд/Секция'),image=null,pins=new Ext.form.Checkbox({hideLabel:true,boxLabel:'Показывать метки объектов',checked:true});
    explain(pins,'Добавляет в SVG точки привязки для меток квартир на сайте.');
    title.emptyText='Например, типовой этаж';section.emptyText='Необязательно. Например: 2';
    var setImage=function(i){image=i;previewBox.update('<div class="pe-create-preview">'+(i?'<img src="'+E(thumb(i))+'" alt="">'+i.width+' × '+i.height:'Выберите PNG или JPG')+'</div>');};
    var previewBox=new Ext.Panel({border:false,html:'<div class="pe-create-preview">Готовое изображение PNG или JPG<br><small>Без обрезки и изменения размеров</small></div>'});
    var form=new Ext.form.FormPanel({cls:'jr-form',bodyStyle:'padding:0',labelAlign:'top',items:[title,section,
        {xtype:'box',autoEl:{tag:'div',cls:'pp-file'},listeners:{afterrender:function(c){control=imagePicker(c.getEl().dom,null,setImage);}}},previewBox,pins]});
    var win=UI.dialog({cls:'pp-dialog pp-auto',title:'Добавить схему',listeners:{beforedestroy:function(){control?.destroy();}},modal:true,width:Math.min(window.innerWidth-24,560),autoHeight:true,items:[form],buttons:[{text:'Создать и открыть',cls:'primary-button',handler:function(){
        if(!title.getValue().trim()||!control.ready()){fail('Укажите название и изображение.');return;}
        api('save',{house_id:C.houseId,title:title.getValue(),section:section.getValue(),image_path:image.path,show_pins:pins.getValue()?1:0,svg_code:'<svg class="plan-svg__svg" viewBox="0 0 '+image.width+' '+image.height+'" xmlns="http://www.w3.org/2000/svg"></svg>'},function(s){win.close();refresh();edit(s,refresh);});
    }},{text:'Отмена',handler:function(){win.close();}}]});win.show();
}
function assignments(s,refresh,stage,pending){
    api('floors',{house_id:C.houseId},function(floors){
        var snapshot={},groups=new Map(),id=Ext.id();
        floors.forEach(function(f){
            snapshot[f.id]=f.assignment;
            var name=f.section||'Без секции';
            if(!groups.has(name))groups.set(name,[]);
            groups.get(name).push(f);
        });
        var names=Array.from(groups.keys());
        var html='<div class="pp-floors jr-form" id="'+id+'"><div class="pp-range">'+
            '<label>Секция <span data-jr-hint="Секция задаёт, где отметить диапазон. Введите этажи и нажмите «Добавить диапазон». Галочка у секции выбирает её целиком.">i</span><select><option value="">Все секции</option>'+names.map(function(n,i){return '<option value="'+i+'">'+E(n)+'</option>';}).join('')+'</select></label>'+
            '<label>С этажа<input type="number" step="1" placeholder="1"></label><label>По этаж<input type="number" step="1" placeholder="5"></label>'+
            '<button type="button">Добавить диапазон</button></div><div role="status"></div><div class="pp-levels">'+
            names.map(function(name){
                return '<section><div class="pp-section"><input type="checkbox" aria-label="Выбрать все этажи · '+E(name).replace(/"/g,'&quot;')+'"><button type="button" aria-expanded="true">'+E(name)+'</button></div><div>'+groups.get(name).map(function(f){
                    var assigned=Number(f.assignment&&f.assignment.scheme_id),own=assigned===Number(s.id),checked=pending?pending.selected.includes(Number(f.id)):own;
                    var other=assigned&&!own?(knownSchemeTitles[assigned]||'Схема #'+assigned):'';
                    return '<label class="pp-level"><input data-floor="'+Number(f.id)+'" type="checkbox" '+(checked?'checked':'')+'><span>'+E(String(f.number==null||f.number===''?f.title:f.number))+'</span>'+
                        (other?'<small>'+E(other)+'</small>':'')+'</label>';
                }) .join('')+'</div></section>';
            }).join('')+(floors.length?'':'Нет доступных этажей.')+'</div></div>';
        var panel=new Ext.Panel({border:false,html:html});
        var win=UI.dialog({title:'Назначение этажам · '+E(s.title),modal:true,cls:'pp-floor-window',width:Math.min(innerWidth-32,680),height:Math.min(innerHeight-48,Math.max(innerWidth<780?530:396,(innerWidth<780?530:320)+38*(names.length+floors.length))),layout:'fit',items:[panel],buttons:[
            {text:stage?'Применить к схеме':'Сохранить назначения',cls:'primary-button',handler:save},{text:'Отмена',handler:function(){win.close();}}
        ]});
        win.show();
        var box=document.getElementById(id),status=box.querySelector('[role=status]');
        var checks=Array.from(box.querySelectorAll('[data-floor]'));
        var approval=document.createElement('label');
        approval.className='pp-replace';
        approval.innerHTML='<input type="checkbox"> Заменить текущие схемы на отмеченных этажах';
        status.after(approval);
        function chosen(){return checks.filter(function(c){return c.checked;}).map(function(c){return Number(c.dataset.floor);});}
        function conflict(fid){var a=snapshot[fid];return a&&Number(a.scheme_id)>0&&Number(a.scheme_id)!==Number(s.id);}
        function update(){
            box.querySelectorAll('section').forEach(function(section){
                var master=section.querySelector('input'),n=section.querySelectorAll('[data-floor]:checked').length;
                master.checked=n===section.querySelectorAll('[data-floor]').length;
                master.indeterminate=n>0&&!master.checked;
            });
            var ids=chosen(),count=ids.filter(conflict).length;
            status.textContent='Выбрано этажей · '+ids.length+(count?'    Требуют замены · '+count:'');
            status.classList.toggle('pp-warning',!!count);approval.hidden=!count;approval.firstChild.checked=false;
        }
        box.onchange=function(e){
            if(e.target===approval.firstChild)return;
            if(e.target.closest('.pp-section'))e.target.closest('section').querySelectorAll('[data-floor]').forEach(function(c){c.checked=e.target.checked;});
            update();
        };
        box.querySelectorAll('.pp-section button').forEach(function(btn){
            btn.onclick=function(){
                var rows=btn.parentNode.nextElementSibling;
                rows.hidden=!rows.hidden;
                btn.setAttribute('aria-expanded',String(!rows.hidden));
            };
        });
        box.querySelector('.pp-range button').onclick=function(){
            var range=box.querySelectorAll('[type=number]'),a=range[0].valueAsNumber,b=range[1].valueAsNumber,index=box.querySelector('select').value;
            if(!Number.isInteger(a)||!Number.isInteger(b)||a>b){status.textContent='Укажите целые этажи от меньшего к большему.';return;}
            var hits=0;
            floors.forEach(function(f){
                if(index!==''&&names[index]!== (f.section||'Без секции'))return;
                if(f.number!=null&&String(f.number).trim()!==''&&Number(f.number)>=a&&Number(f.number)<=b){
                    box.querySelector('[data-floor="'+Number(f.id)+'"]').checked=true;hits++;
                }
            });
            update();if(!hits)status.textContent='В выбранном диапазоне нет этажей.';
        };
        update();
        function save(){
            var selected=chosen(),conflicts=selected.filter(conflict);
            if(conflicts.length&&!approval.firstChild.checked){approval.firstChild.focus();status.textContent='Подтвердите замену или снимите отметки у занятых этажей.';return;}
            if(stage){
                stage({selected:selected,snapshot:snapshot,confirm_replace:conflicts.length?1:0},floors.filter(function(f){return selected.includes(Number(f.id));}));
                win.close();return;
            }
            api('assign',{id:s.id,selected:Ext.encode(selected),snapshot:Ext.encode(snapshot),confirm_replace:conflicts.length?1:0},function(){win.close();refresh();});
        }
    });
}

function preview(s){
    var w=UI.dialog({cls:'pp-dialog',title:'Просмотр: '+E(s.title),width:Math.min(window.innerWidth-30,960),height:Math.min(window.innerHeight-40,700),modal:true,maximizable:true,layout:'fit',items:[{xtype:'panel',autoScroll:true,html:'<div class="pe-preview"><img alt="'+E(s.title)+'" src="'+E(s.image.url)+'">'+s.svg_code+'</div>'}]});w.show();
}
function changeFloor(refresh){
    api('floor-info',{floor_id:C.floorId},function(info){api('list',{house_id:C.houseId,summary:1},function(items){
        var store=new Ext.data.ArrayStore({fields:['id','title'],data:[[0,'Схема не выбрана']].concat(items.map(function(s){return[s.id,s.title];}))});
        var select=new Ext.form.ComboBox({fieldLabel:'Схема',store:store,valueField:'id',displayField:'title',tpl:'<tpl for="."><div class="x-combo-list-item">{title:htmlEncode}</div></tpl>',mode:'local',triggerAction:'all',editable:false,value:info.scheme?info.scheme.id:0,anchor:'100%'});
        explain(select,'Выберите схему дома или снимите назначение у этого этажа.');
        var w=UI.dialog({cls:'pp-dialog pp-auto',title:'Планировка этажа #'+C.floorId,width:Math.min(window.innerWidth-24,440),autoHeight:true,modal:true,items:[{xtype:'form',labelAlign:'top',bodyStyle:'padding:0',items:[select]}],buttons:[{text:'Применить',cls:'primary-button',handler:function(){

            api('set-floor',{floor_id:C.floorId,scheme_id:select.getValue()||0,snapshot:Ext.encode(info.assignment)},function(){w.close();refresh();});
        }},{text:'Отмена',handler:function(){w.close();}}]});w.show();
    });});
}
function acePanel(initial){
    var editor=null,id=Ext.id(),panel=new Ext.Panel({border:false,layout:'fit',html:'<div id="'+id+'" style="width:100%;height:100%;min-height:0"></div>',listeners:{afterrender:function(){
        editor=ace.edit(id);editor.setOptions({fontSize:14,showPrintMargin:false,useWorker:false,tabSize:2,wrap:true});editor.session.setMode('ace/mode/html');editor.setTheme('ace/theme/textmate');editor.setValue(initial,-1);editor.resize();
    },destroy:function(){if(editor)editor.destroy();}}});
    panel.getValue=function(){return editor?editor.getValue():initial;};panel.selectText=function(){if(editor)editor.selectAll();};panel.focus=function(){if(editor)editor.focus();};panel.resizeAce=function(){if(editor)editor.resize();};return panel;
}
function toolIcon(name){return C.connector.replace(/[^/]+$/,'')+'icons/'+name+'.svg?v='+C.version;}

function edit(s,refresh,openLinks,openCanvas){
    var dirty=false,saving=false,canvas=null,pending=null,pendingLabels=null,discard=false;
    var title,section,pins,number,keyField,imageControl;
    var statusText=new Ext.Toolbar.TextItem(''),saveText='Все изменения сохранены';
    var opt=Object.assign({active:true,mode:'floor',prefix:'x',group:'section',separator:'-',field:'position',fallback:'layout_code',pad:0,root:0,targets:{}},s.options||{});
    s.options=opt;
    opt.targets=Object.assign(Object.create(null),opt.targets);
    var linkId=Ext.id(),coordId=Ext.id(),treeData={},levels=[],coordIndex=0;
    function coordinates(){
        var box=document.getElementById(coordId);if(!box||!canvas)return;
        var a=canvas.areas[canvas.selected],items=[];
        if(!canvas.selection()){box.textContent='Нажмите на помещение, чтобы изменить номер, ключ или координаты.';return;}
        if(a)a.points.forEach(function(p,i){items.push({label:'Вершина '+(i+1),xy:p,index:i});});
        canvas.pins.forEach(function(p){if(p.key===canvas.selection().key)items.push({label:'Точка '+p.key,xy:[p.cx,p.cy],pin:p});});
        if(!items.length){box.textContent='Выберите «Контур» и отметьте углы помещения. Чтобы замкнуть контур, нажмите на первую точку.';return;}
        if(coordIndex===-1)coordIndex=items.findIndex(function(i){return i.pin;});if(!items[coordIndex])coordIndex=0;
        var item=items[coordIndex];
        box.innerHTML='<select aria-label="Что переместить">'+items.map(function(t,i){return '<option value="'+i+'">'+E(t.label)+'</option>';}).join('')+'</select><div class="pp-xy">'+['X','Y'].map(function(k,i){return '<label>'+k+'<input type="number" step="any" value="'+item.xy[i]+'"></label>';}).join('')+'</div><button type="button">Переместить</button>';
        var select=box.querySelector('select');select.value=coordIndex;select.onchange=function(){coordIndex=Number(this.value);coordinates();};

        box.querySelector('button').onclick=function(){
            var xy=Array.from(box.querySelectorAll('input[type=number]'),function(i){return i.valueAsNumber;});
            if(!xy.every(Number.isFinite))return fail('Введите две координаты.');
            canvas.remember();
            if(item.pin){item.pin.cx=xy[0];item.pin.cy=xy[1];}
            else{a.points[item.index]=xy;a.d=G.path(a.points);}
            canvas.touch();canvas.render();coordinates();
        };
    }
    // The rule name is derived from the stored fields, never saved separately.
    function ruleFor(v){
        return {prefix:'x',separator:'-',group:v==='smk'?'section':'',field:v==='parking'?'number':v==='layout'?'layout_code_custom':'position',fallback:v==='layout'?'layout_code':'',pad:v==='parking'?0:2};
    }
    function currentPreset(){
        return ['smk','simple','parking','layout'].find(function(id){
            var rule=ruleFor(id);
            return Object.keys(rule).every(function(k){return String(rule[k])===String(opt[k]);});
        })||'';
    }
    var roots={},keyOpen=false;
    function links(){
        var box=document.getElementById(linkId);if(!box||!canvas)return;
        if(opt.mode==='map')return;
        function select(name,label,values,current){
            return '<label>'+label+'<select name="'+name+'">'+values.map(function(pair){return '<option value="'+E(String(pair[0]))+'" '+(String(pair[0])===String(current)?'selected':'')+'>'+E(pair[1])+'</option>';}).join('')+'</select></label>';
        }
        function input(name,label,value){return '<label>'+label+'<input name="'+name+'" value="'+E(String(value||'')).replace(/"/g,'&quot;')+'"></label>';}
        var fields=[['position','Позиция'],['number','Номер'],['layout_code','Код планировки'],['layout_code_custom','Ручной код'],['section','Секция']];
        var choices=Object.values(treeData).map(function(r){return [r.id,r.title+' #'+r.id];});
        var html='';
        if(opt.mode==='floor'){
            html+='<div class="pp-assignment"><div><h3>Этажи и секции</h3><p>'+E(G.floorSummary(pendingLabels||s.floor_labels))+(pending?' · Сохраните схему, чтобы применить':'')+'</p></div>'+
                '<button type="button" data-assign>Выбрать этажи и секции</button></div>'+
                '<h3>Проверка связей</h3><p>Ключ связывает слой с объектом каталога. Выберите этаж для пробной сверки. Проверка не меняет назначения и не учитывает фильтры сайта.</p><div class="pp-fields">'+
            select('floor','Этаж для проверки',levels.map(function(f){return [f.id,(f.section||'')+' / '+f.title];}),currentFloor)+
            select('preset','Как найти объект по ключу',[['','Свои настройки'],['smk','Секция и позиция · x1-03'],['simple','Позиция · x03'],['parking','Номер · x50'],['layout','Код планировки · x01']],currentPreset())+'</div>'+
            '<p data-example></p><details class="pp-key" '+(keyOpen?'open':'')+'><summary>Своё правило связи</summary><p>Например, в x2-03 префикс x, секция 2, разделитель — дефис, позиция 3 дополнена нулём до двух цифр. Запасное поле используется, только если основное пустое. Правило не переименовывает существующие слои.</p><div class="pp-fields">'+
            input('prefix','Префикс',opt.prefix)+select('group','Группа перед номером',[['','Без первой части']].concat(fields),opt.group)+input('separator','Разделитель',opt.separator)+select('field','Основное поле',fields,opt.field)+select('fallback','Запасное поле',[['','Не заменять']].concat(fields),opt.fallback)+select('pad','Минимум цифр',[[0,'Как есть'],[2,'02'],[3,'002'],[4,'0002']],opt.pad)+'</div></details><button type="button" data-check>Проверить связи</button><div role="status" class="pp-report"></div>';
        }else{
            html+='<h3>Объекты и точки</h3><div class="pp-fields">'+select('root','Корень схемы',[[0,'Текущий владелец']].concat(choices),opt.root)+'</div><p>Свяжите контур с ресурсом или укажите ссылку. Для инфраструктуры выберите «Подсказка». Новую точку можно переместить из центра схемы в редакторе.</p><button type="button" data-point>Добавить точку</button>';
            Array.from(new Set(canvas.areas.concat(canvas.pins).map(function(a){return a.key;}))).forEach(function(k){
                var t=opt.targets[k]||{};
                html+='<fieldset data-key="'+E(k)+'"><legend>'+E(k)+'</legend><div class="pp-fields">'+select('type','Действие',[['','Без действия'],['resource','Открыть ресурс'],['info','Подсказка'],['url','Ссылка']],t.type)+
                (t.type==='resource'?select('id','Ресурс',[[0,'Выберите ресурс']].concat(choices),t.id):t.type==='info'?input('title','Название',t.title)+input('icon','Значок',t.icon)+input('description','Описание',t.description):t.type==='url'?input('url','Адрес или #якорь',t.url):'')+'</div></fieldset>';
            });
        }
        box.innerHTML=html;
        var details=box.querySelector('.pp-key');
        function example(){
            var values={section:s.section||'2',position:'3',number:'50',layout_code:'1',layout_code_custom:'1'};
            var key=opt.prefix+(opt.group?values[opt.group]+opt.separator:'')+String(values[opt.field]||'').padStart(opt.pad,'0');
            box.querySelector('[data-example]').textContent='Пример ключа по этому правилу · '+key;
        }
        if(details)example();
        if(details)details.ontoggle=function(){keyOpen=details.open;};
        box.onchange=function(e){
            if(!e.target.name)return;var n=e.target.name,v=e.target.value,group=e.target.closest('fieldset');
            if(n==='floor'){currentFloor=v;box.querySelector('.pp-report').textContent='';return;}
            if(group){canvas.remember();var k=group.dataset.key;if(n==='type'){if(v)opt.targets[k]={type:v};else delete opt.targets[k];links();}else opt.targets[k][n]=v;}
            else if(n==='preset'){
                if(!v){details.open=true;return;}
                Object.assign(opt,ruleFor(v));links();
            }else {
                opt[n]=v;
                if(details){example();box.querySelector('[name=preset]').value=currentPreset();}
            }
            changed();var report=box.querySelector('.pp-report');if(report)report.textContent='';
        };
        box.onclick=function(e){
            var b=e.target;if(b.hasAttribute('data-point')){
                var i=1;while(canvas.pins.concat(canvas.areas).some(function(a){return a.key==='point'+i;}))i++;
                canvas.remember();canvas.pins.push({key:'point'+i,cx:canvas.view[0]+canvas.view[2]/2,cy:canvas.view[1]+canvas.view[3]/2,r:0.4});pins.checked=true;s.show_pins=1;canvas.touch();canvas.selectPin(canvas.pins.length-1);links();tabs.setActiveTab(editorPanel);
            }
            if(b.hasAttribute('data-assign'))assignments(s,refresh,function(changes,labels){
                var initial=s.assignments.map(function(a){return Number(a.floor_id);});
                pending=initial.length===changes.selected.length&&initial.every(function(id){return changes.selected.includes(id);})?null:changes;
                pendingLabels=pending?labels:null;changed();links();
            },pending);
            if(b.hasAttribute('data-check')){
                currentFloor=box.querySelector('[name=floor]').value;if(!currentFloor)return fail('У владельца нет доступных этажей.');
                var report=box.querySelector('.pp-report');report.textContent='Проверяем…';
                api('check',{house_id:C.houseId,floor_id:currentFloor,options:JSON.stringify(opt),svg_code:canvas.serialize()},function(d){
                    report.innerHTML='<h3>Совпадений · '+Object.keys(d.matches).length+'</h3>'+Object.entries(d.matches).map(function(pair){return '<button type="button" data-area-key="'+E(pair[0])+'">'+E(pair[0]+' → '+d.names[pair[1]]+' #'+pair[1])+'</button>';}).join('');
                    [['missing','Нет объекта'],['duplicates','Несколько объектов'],['empty','Пустое поле'],['extra','Нет контура']].forEach(function(pair){
                        var obj=d[pair[0]],values=Array.isArray(obj)?obj:Object.entries(obj).map(function(v){return v[0]+' → #'+v[1].join(', #');});
                        if(values.length)report.innerHTML+='<p class="pp-warning">'+pair[1]+' · '+E(values.join(', '))+'</p>';
                    });
                },function(){report.textContent='Не удалось проверить связи.';});
            }
            if(b.dataset.areaKey){
                tabs.setActiveTab(editorPanel);
                var index=canvas.areas.findIndex(function(a){return a.key===b.dataset.areaKey;});
                if(index>=0)canvas.selectArea(index);else canvas.selectPin(canvas.pins.findIndex(function(p){return p.key===b.dataset.areaKey;}));
            }
        };
    }
    var currentFloor=C.floorId||(s.assignments[0]||{}).floor_id;
    var linkPanel=new Ext.Panel({title:'Назначение',cls:'pp-scroll',autoScroll:true,html:'<div class="pp-config jr-form" id="'+linkId+'"></div>',listeners:{activate:function(){
        links();if(opt.mode==='map')return;var floorMode=opt.mode==='floor';
        api(floorMode?'floors':'tree',{house_id:C.houseId},function(data){if(floorMode)levels=data;else treeData=data;links();});
    }}});

    var panelId=Ext.id();
    var sideHtml=
        '<div class="pp-side">'+
        '<details open class="pp-stack"><summary>Слои</summary><div class="pp-layers"></div></details>'+
        '<div class="pp-inspector pp-config"><div data-empty>Выберите слой или нарисуйте контур.</div>'+
        '<div data-item hidden><label>Ключ слоя <span data-key-tip>i</span><input maxlength="100" data-name></label><label>Номер<input data-number></label>'+
        '<div class="pp-operations"><button type="button" data-op="pin">Точку в центр</button><button type="button" data-op="copy" title="Копировать контур" aria-label="Копировать контур"><img src="'+toolIcon('copy')+'" alt=""></button>'+
        '<button type="button" data-op="trash"><img src="'+toolIcon('trash')+'" alt=""></button></div>'+
        '<details class="pp-position"><summary>Точные координаты <span data-jr-hint="Вершина — угол контура. X задаёт положение по горизонтали, Y по вертикали. Углы и метку можно просто перетащить мышью.">i</span></summary><div class="pp-coordinates" id="'+coordId+'"></div></details></div></div></div>';
    function setupSide(box){
            number=box.querySelector('[data-number]');keyField=box.querySelector('[data-name]');
            number.onchange=function(){rename(false);};keyField.onchange=function(){rename(true);};

            box.onclick=function(e){
                var b=e.target.closest('button');if(!b||!canvas)return;
                if(b.dataset.layer){
                    if(canvas.draft?.length)return fail('Замкните контур или отмените его клавишей Esc.');
                    if(b.dataset.layer==='pin')canvas.selectPin(+b.dataset.i);else canvas.selectArea(+b.dataset.i);
                    return;
                }
                if(b.dataset.op==='trash')canvas.deleteArea();
                if(canvas.selected<0)return;
                if(b.dataset.op==='pin')canvas.movePinToCenter();
                if(b.dataset.op==='copy'){
                    var a=canvas.areas[canvas.selected];canvas.remember();
                    canvas.areas.push({key:a.key,d:a.d,points:a.points.map(function(p){return p.slice();})});
                    canvas.selectArea(canvas.areas.length-1);canvas.touch();
                }
            };
    }
    function layers(box){
        var rows=new Map(),list=box.querySelector('.pp-layers');
        function row(key){if(!rows.has(key))rows.set(key,{areas:[],pin:-1});return rows.get(key);}
        canvas.areas.forEach(function(a,i){row(a.key).areas.push(i);});
        canvas.pins.forEach(function(p,i){row(p.key).pin=i;});
        function button(kind,i,label){
            var active=kind==='pin'?canvas.pins[i].key===canvas.selection()?.key:canvas.selected===i;
            return '<button type="button" data-layer="'+kind+'" data-i="'+i+'" aria-pressed="'+active+'">'+E(label)+'</button>';
        }
        var html='';
        rows.forEach(function(r,key){
            var first=r.areas[0],parts=first===undefined?button('pin',r.pin,key):button('area',first,key);
            r.areas.slice(1).forEach(function(i,n){parts+=button('area',i,'№'+(n+2));});
            if(r.pin>=0&&first!==undefined)parts+=button('pin',r.pin,'Точка');
            html+='<div class="pp-layer">'+parts+'</div>';
        });
        if(list.dataset.state===html)return;
        list.dataset.state=html;list.innerHTML=html||'Пока нет слоёв';
        var active=list.querySelector('[aria-pressed=true]');
        if(active){
            var bounds=list.getBoundingClientRect(),item=active.getBoundingClientRect();
            if(item.top<bounds.top)list.scrollTop+=item.top-bounds.top;
            else if(item.bottom>bounds.bottom)list.scrollTop+=item.bottom-bounds.bottom;
        }
    }
    function updateStatus(){if(!canvas)return;statusText.setText('<span class="'+(dirty?'pe-unsaved':'pe-saved')+'">'+E(dirty?(s.assignments.length?'Изменения для всех назначенных этажей':'Есть изменения'):saveText)+'</span>');if(win&&title)win.setTitle('PlanPoint · '+E(title.value)+(dirty?' *':''));if(selectButton){selectButton.toggle(!canvas.drawMode&&!canvas.panMode&&!canvas.arcMode&&!canvas.pointMode,true);drawButton.toggle(canvas.drawMode,true);handButton.toggle(canvas.panMode,true);toolState('arc').toggle(canvas.arcMode);toolState('point').toggle(canvas.pointMode);
        var note=editorPanel.body.dom.querySelector('.pp-arc-note');
        note.hidden=!canvas.arcMode&&!canvas.pointMode;
        note.textContent=canvas.pointMode?'Нажмите на схему, чтобы поставить точку':'Тяните точку в любую сторону · Shift — круговая дуга';if(angleButton)angleButton.toggle(canvas.ortho,true);}}
    var baseline=null;
    function state(){
        return JSON.stringify([title.value,section.value,pins.checked,opt,s.image.path,canvas.serialize()]);
    }
    function changed(){
        dirty=!!(pending||canvas?.draft?.length||canvas?.drag||!imageControl?.ready()||!baseline||baseline!==state());
        updateStatus();
    }
    function selected(a){
        updateStatus();if(!keyField||!canvas)return;
        var box=editorPanel.body.dom;
        box.querySelector('[data-tool=point]').hidden=opt.mode!=='map';
        UI.hint(box.querySelector('[data-key-tip]'),opt.mode==='map'?'Укажите ID объекта в MODX без x или ключ, который использует сайт. У контура и его точки ключ общий. Для отдельной точки задайте свой уникальный ключ.':'Ключ связывает контур и метку с объектом по правилу на вкладке «Назначение».');
        layers(box);box.querySelector('[data-empty]').hidden=!!a;box.querySelector('[data-item]').hidden=!a;
        if(!a)return;
        var prefix=opt.prefix+(opt.group?(s.section||'')+opt.separator:'');
        keyField.value=a.key;number.value=a.key.startsWith(prefix)?a.key.slice(prefix.length):'';
        number.parentNode.hidden=opt.mode!=='floor'||!a.points;
        box.querySelectorAll('[data-op=pin],[data-op=copy]').forEach(function(b){b.hidden=!a.points;});
        var trash=box.querySelector('[data-op=trash]');trash.title=a.points?'Удалить контур':'Удалить точку';trash.setAttribute('aria-label',trash.title);
        coordIndex=canvas.pinIndex>=0?-1:0;coordinates();

    }
    function loadCanvas(){s.options=opt;if(canvas)canvas.destroy();canvas=new Canvas(document.getElementById(panelId),s,changed,selected);
        canvas.onPoint=function(){pins.checked=true;s.show_pins=1;};
        if(editorPanel?.rendered){canvas.opacity=Number(editorPanel.body.dom.querySelector('.pp-light select').value);canvas.render();}canvas.onZoom=function(percent){var node=editorPanel.getEl().dom.querySelector('.pp-zoom');if(node)node.textContent=percent+'%';};
        canvas.isActive=function(){return Ext.WindowMgr.getActive()===win&&tabs.getActiveTab()===editorPanel;};selected(null);updateStatus();}
    function rename(fromKey){
        if(!canvas.selection())return;
        try{canvas.rename(fromKey?keyField.value.trim():canvas.buildKey(number.value.trim()));}
        catch(e){selected(canvas.selection());fail(e.message);}
    }

    function codeWindow(initial,svgOnly){
        var text=acePanel(initial),w=UI.dialog({cls:'pp-dialog',title:svgOnly?'Импорт SVG — замена контуров и точек':'Код схемы: изображение, контуры, SVG-точки',modal:true,width:Math.min(window.innerWidth-24,850),height:Math.min(innerHeight-24,550),layout:'fit',items:[text],buttons:[{text:'Скачать',handler:function(){var blob=new Blob([text.getValue()],{type:svgOnly?'image/svg+xml;charset=utf-8':'text/html;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=svgOnly?'planpoint.svg':'planpoint.html';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url);},1000);}},{text:'Копировать',handler:function(){text.focus();text.selectText();if(navigator.clipboard)navigator.clipboard.writeText(text.getValue()).catch(function(){document.execCommand('copy');});else document.execCommand('copy');}},{text:'Применить',cls:'primary-button',handler:function(){
            var code=text.getValue(),imagePath=s.image.path;
            try{
                if(!svgOnly){
                    var template=document.createElement('template');template.innerHTML=code;
                    var d={head:{children:[]},body:template.content},children=Array.from(d.body.children);
                    if(d.head.children.length || Array.from(d.body.childNodes).some(function(n){return n.nodeType===3&&n.textContent.trim();}))throw Error('Лишние узлы полного кода не поддерживаются.');
                    if(children.length!==1||children[0].tagName!=='DIV'||children[0].getAttribute('class')!=='plan-svg')throw Error('Ожидается одна обёртка div.plan-svg.');
                    var wrapper=children[0],parts=Array.from(wrapper.children);
                    if(Array.from(wrapper.childNodes).some(function(n){return n.nodeType===3&&n.textContent.trim();}))throw Error('Лишний текст в коде схемы.');
                    if(parts.length!==2||parts[0].tagName!=='PICTURE'||parts[1].tagName.toLowerCase()!=='svg')throw Error('Внутри нужны только picture и svg.');
                    var picture=parts[0],img=picture.children[0];if(picture.children.length!==1||!img||img.tagName!=='IMG')throw Error('Нужен один img внутри picture.');
                    [wrapper,picture,img].forEach(function(n){Array.from(n.attributes).forEach(function(a){var allowed=n===wrapper?['class']:n===picture?[]:['src','alt','class'];if(allowed.indexOf(a.name)<0)throw Error('Неподдержанный атрибут '+a.name);});});
                    if(img.getAttribute('src')!==s.image.url)throw Error('Меняйте изображение на вкладке «Основное». Ссылка в HTML должна совпадать с текущей.');
                    code=new XMLSerializer().serializeToString(parts[1]);
                }
            }catch(e){fail(e.message);return;}
            api('validate',{house_id:C.houseId,code:code,viewbox:canvas.view.join(" ")},function(doc){
                var v=doc.viewbox.split(' ').map(Number),mismatch=Math.abs(v[2]/v[3]-s.image.width/s.image.height)>0.001;
                var previewId=Ext.id(),previewCanvas;
                var checkWin=UI.dialog({cls:'pp-dialog',title:'Проверка наложения',modal:true,width:Math.min(800,innerWidth-32),height:Math.min(680,innerHeight-32),layout:'fit',
                    items:[{html:'<div id="'+previewId+'" style="height:100%"></div>'}],
                    tbar:[{xtype:'tbtext',text:E('viewBox '+doc.viewbox+' · Эллипсов в точки: '+(doc.converted||0)+(mismatch?' · Пропорции отличаются, проверьте поля':'') )}],
                    buttons:[{text:'Заменить контуры и точки',cls:'primary-button',handler:function(){s.svg_code=doc.svg;loadCanvas();changed();checkWin.close();w.close();tabs.setActiveTab(editorPanel);}},
                        {text:'Вернуться к коду',handler:function(){checkWin.close();}}],
                    listeners:{destroy:function(){if(previewCanvas)previewCanvas.destroy();}}});
                checkWin.show();previewCanvas=new Canvas(document.getElementById(previewId),{image:s.image,svg_code:doc.svg,show_pins:1},function(){});
                previewCanvas.isActive=function(){return false;};previewCanvas.svg.style.pointerEvents='none';
            });
        }},{text:'Отмена',handler:function(){w.close();}}]});w.on('resize',function(){text.resizeAce();});w.show();
    }
    function fullCode(){var div=document.createElement('div');div.className='plan-svg';var picture=document.createElement('picture'),img=document.createElement('img');img.setAttribute('src',s.image.url);img.setAttribute('alt',title.value);img.className='plan-svg__img';picture.appendChild(img);div.appendChild(picture);var svg=new DOMParser().parseFromString(canvas.serialize(),'image/svg+xml').documentElement;div.appendChild(document.importNode(svg,true));return div.outerHTML;}
    function replaceImage(image){
        if(canvas.areas.length||canvas.pins.length){
            settingsPanel.body.dom.querySelector('[data-image-warning]').hidden=false;
        }
        s.image=image;
        if(!canvas.areas.length&&!canvas.pins.length){canvas.view=[0,0,image.width,image.height];canvas.svg.setAttribute('viewBox',canvas.view.join(' '));canvas.svg.style.aspectRatio=image.width+'/'+image.height;}
        canvas.touch();canvas.fit();
    }
    function saveScheme(closeAfter){
        if(saving||!canvas)return;if(!imageControl.ready()){tabs.setActiveTab(settingsPanel);return fail('Выберите изображение и дождитесь проверки файла.');}
        if(canvas.draft?.length){tabs.setActiveTab(editorPanel);statusText.setText('Замкните контур или нажмите Esc перед сохранением.');return;}
        if(pending&&opt.mode!=='floor'){statusText.setText('Сначала сохраните назначения в режиме плана этажа.');return;}
        var used=!!(s.assignments&&s.assignments.length);
        function submit(){
            saving=true;saveButton.setDisabled(true);win.getEl().mask('Сохранение…');
            api('save',{id:s.id,...(pending?{floor_changes:JSON.stringify(pending)}:{}),options:JSON.stringify(opt),house_id:C.houseId,title:title.value,section:section.value,image_path:s.image.path,svg_code:canvas.serialize(),show_pins:pins.checked?1:0,revision:s.revision,confirm_used:used?1:0},function(updated){
                var offset=[canvas.panX,canvas.panY],selectedIndex=canvas.selected,zoom=canvas.scale,draw=canvas.drawMode;updated.names=s.names;s=updated;pending=pendingLabels=null;dirty=false;saving=false;saveText='Сохранено в '+new Date().toLocaleTimeString();win.getEl().unmask();saveButton.setDisabled(false);loadCanvas();canvas.zoom(zoom);canvas.panX=offset[0];canvas.panY=offset[1];canvas.viewport();if(selectedIndex>=0&&selectedIndex<canvas.areas.length)canvas.selectArea(selectedIndex);if(draw)canvas.start();baseline=state();if(tabs.getActiveTab()===linkPanel)links();settingsPanel.body.dom.querySelector('[data-image-warning]').hidden=true;updateStatus();refresh();if(closeAfter===true)win.close();
            },function(){saving=false;saveButton.setDisabled(false);win.getEl().unmask();updateStatus();});
        }
        submit();
    }
    var saveButton=new Ext.Button({text:'Сохранить',cls:'primary-button',handler:saveScheme});
    function tool(mode){if(canvas.tool(mode)){canvas.render();changed();}}
    function toolState(name){return {toggle:function(pressed){if(!editorPanel||!editorPanel.rendered)return;var node=editorPanel.getEl().dom.querySelector('button[data-tool="'+name+'"]');if(node){node.classList.toggle('pp-active',!!pressed);node.setAttribute('aria-pressed',pressed?'true':'false');}}};}
    var selectButton=toolState('select'),drawButton=toolState('draw'),handButton=toolState('pan'),angleButton=toolState('angle');
    var toolList=[['select','select','Выделить и переместить контур'],['pan','pan','Перемещать обзор · Пробел + мышь'],['draw','draw','Непрерывное рисование · N'],['angle','angle','Прямые углы · Shift временно'],['arc','arc','Дуга · потяните за сторону контура'],['point','pin','Добавить отдельную точку на генплан'],['undo','undo','Отменить · Ctrl+Z'],['redo','redo','Повторить · Ctrl+Shift+Z'],['minus','minus','Уменьшить'],['plus','plus','Увеличить'],['fit','fit','Вписать схему']];
    function toolHtml(a){
        return (a[0]==='plus'?'<span class="pp-zoom">100%</span>':'')+
            '<button type="button" class="pp-tool" data-tool="'+a[0]+'" title="'+E(a[2])+'" aria-label="'+E(a[2])+'"><img alt="" src="'+toolIcon(a[1])+'"></button>';
    }
    var editorPanel=new Ext.Panel({title:'Редактор',border:false,cls:'pp-workspace',html:
        '<div class="pp-layout jr-form"><div class="pp-tools pp-rail">'+toolList.slice(0,-3).map(toolHtml).join('')+'</div>'+
        '<div class="pp-stage"><div id="'+panelId+'"></div><div hidden class="pp-arc-note">Тяните точку в любую сторону · Shift — круговая дуга</div>'+
        '<div class="pp-tools pp-scale">'+toolList.slice(-3).map(toolHtml).join('')+
        '<label class="pp-light" title="Непрозрачность фона">Фон<select aria-label="Непрозрачность фона">'+[100,80,60,40,20].map(function(v){return '<option value="'+v+'">'+v+'%</option>';}).join('')+'</select></label></div></div>'+
        '<div class="pe-properties">'+sideHtml+'</div></div>',
        listeners:{activate:function(){if(canvas)selected(canvas.selection());},afterrender:function(panel){
            setupSide(panel.body.dom.querySelector('.pp-side'));
            panel.body.dom.querySelector('.pp-light select').onchange=function(){canvas.opacity=Number(this.value);canvas.render();};
            loadCanvas();
            panel.getEl().on('click',function(e){
                var b=e.getTarget('button[data-tool]');if(!b||!canvas)return;
                var name=b.dataset.tool;
                if(name==='point'){
                    if(canvas.draft?.length)return fail('Замкните контур или нажмите Esc.');
                    tool(canvas.pointMode?'select':'point');
                }else if(['select','pan','draw','arc'].includes(name))tool(name);
                else if(name==='angle'){canvas.ortho=!canvas.ortho;canvas.preview();}
                else if(name==='undo')canvas.undo();
                else if(name==='redo')canvas.redo();
                else if(name==='fit')canvas.fit();
                else canvas.zoom(name==='plus'?1.2:1/1.2);
                updateStatus();
            });
        }}});
    var settingsPanel=new Ext.Panel({title:'Основное',border:false,cls:'pp-scroll',autoScroll:true,
        html:'<div class="pp-main jr-form"><div class="pp-details">'+
        '<label>Название <span data-jr-hint="По этому названию схему находят в списке. Например, Типовой этаж корпуса А.">i</span><input name="title" maxlength="255" required></label>'+
        '<label>Режим <span data-description>i</span><select name="mode"><option value="floor">План этажа</option><option value="map">Генплан</option><option value="level">Отдельный уровень или весь объект</option></select></label>'+
        '<label data-section>Секция для новых контуров <span data-jr-hint="Если в двух секциях есть позиция 03, номер секции отличит x1-03 от x2-03. Готовые ключи не изменятся.">i</span><input name="section" maxlength="64" placeholder="Например, 2"></label>'+
        '<div class="pp-background"><b>Изображение схемы</b><div class="pp-file"></div><div class="pp-file-info"><img alt=""><small></small></div></div>'+
        '<small data-image-warning hidden>Координаты сохранены. Проверьте совпадение контуров с новым фоном перед сохранением.</small>'+
        '<label class="pp-check"><input type="checkbox" name="pins">Показывать метки объектов <span data-jr-hint="Точка задаёт место подписи квартиры или объекта. У новых контуров она появится автоматически. При отключении координаты сохранятся.">i</span></label>'+
        '<label class="pp-check"><input type="checkbox" name="active">Схема включена</label></div></div>',
        listeners:{afterrender:function(panel){
            var box=panel.body.dom,mode=box.querySelector('[name=mode]'),active=box.querySelector('[name=active]');
            title=box.querySelector('[name=title]');section=box.querySelector('[name=section]');pins=box.querySelector('[name=pins]');
            title.value=s.title;section.value=s.section||'';pins.checked=!!Number(s.show_pins);mode.value=opt.mode;active.checked=opt.active;
            function describe(){
                box.querySelector('[data-section]').hidden=opt.mode!=='floor'||opt.group!=='section';
                UI.hint(box.querySelector('[data-description]'),{floor:'Одну схему можно назначить нескольким этажам.',map:'Укажите ключи в редакторе. Названия, ссылки и подсказки выводит сайт.',level:'Для паркинга или объекта без деления на этажи.'}[opt.mode]);
            }
            function picture(image){
                var img=box.querySelector('.pp-file-info img');
                img.hidden=!image;
                if(image)img.src=thumb(image);else img.removeAttribute('src');
                box.querySelector('.pp-file-info small').textContent=image?image.width+' × '+image.height+' пикселей':'Файл остался в загрузках. Выберите фон для сохранения.';
            }
            describe();picture(s.image);
            panel.on('activate',describe);
            imageControl=imagePicker(box.querySelector('.pp-file'),s.image,function(image){
                if(image&&image.path!==s.image.path&&replaceImage(image)===false)return false;
                picture(image);changed();
            });
            title.oninput=changed;
            section.oninput=function(){s.section=section.value.trim();changed();};
            mode.onchange=function(){
                roots[opt.mode]=opt.root;opt.mode=mode.value;opt.root=roots[opt.mode]||0;syncMap();describe();changed();
            };
            active.onchange=function(){opt.active=active.checked;changed();};
            pins.onchange=function(){s.show_pins=pins.checked?1:0;canvas.render();changed();};

        }}
    });

    var codePanel=new Ext.Panel({title:'Дополнительно',autoScroll:true,cls:'pp-extra pp-scroll',bodyStyle:'padding:0',items:[
        {xtype:'box',autoEl:{tag:'div',html:'<h3>Код схемы</h3><p>Для правки контуров и точек откройте SVG. Для переноса на сайт скопируйте HTML с изображением и SVG. Фон меняется на вкладке «Основное».</p>'}},
        {xtype:'button',cls:'jr-button',text:'Изменить контуры · SVG',handler:function(){codeWindow(canvas.serialize(),true);}},{xtype:'button',cls:'jr-button',text:'Код для сайта · HTML',handler:function(){codeWindow(fullCode(),false);}},
        {xtype:'box',autoEl:{tag:'div',html:'<h3>Импорт из файла</h3><p>SVG до 1 МБ. Импорт заменит все контуры и точки. Целый SVG задаёт новый viewBox, отдельные элементы сохраняют текущий. Фон останется прежним. Изменения файла после импорта не отслеживаются.</p>'}},
        {xtype:'button',cls:'jr-button',text:'Импортировать SVG-файл',handler:function(){var i=document.createElement('input');i.type='file';i.accept='.svg';i.onchange=function(){if(i.files[0]){if(i.files[0].size>1048576){fail('SVG больше 1 МБ.');return;}i.files[0].text().then(function(t){codeWindow(t,true);});}};i.click();}}]});
    var helpPanel=new Ext.Panel({title:'Справка',autoScroll:true,cls:'pp-help-tab pp-scroll',html:'<h3>Как работать со схемой</h3><p><b>Обводка:</b> выберите перо на панели и ставьте точки по границе помещения. Линия до курсора показывает следующую сторону. Для замыкания щёлкните первую точку (минимум три вершины). Следующий щелчок начнёт новую область с очередным номером.</p><p><b>Прямые углы:</b> удерживайте Shift для горизонтальной или вертикальной стороны. Кнопка линейки включает этот режим постоянно. При замыкании недостающий прямоугольный угол добавляется автоматически.</p><p><b>Исправления:</b> Ctrl+Z отменяет вершину, а после замыкания — весь контур. Delete удаляет выделенный контур или отдельную точку. Ctrl+Shift+Z / Ctrl+Y возвращает её. Esc отменяет текущий незавершённый контур; повторный Esc включает выделение. В режиме выбора тяните за заливку, чтобы сдвинуть контур вместе с меткой. Отдельно метку можно передвинуть за кружок. На генплане инструмент с булавкой ставит отдельную точку. Общий ключ контура и точки передаётся сайту как data-i и data-pin. Выберите «Дуга» и тяните за сторону вверх, вниз или вбок. Чтобы изменить изгиб, потяните за точку ещё раз. Для круговой дуги удерживайте Shift. После сохранения дуга состоит из коротких отрезков. Готовый контур выберите стрелкой: вершины можно двигать, двойной щелчок возле ребра добавляет вершину, правая кнопка по вершине удаляет её.</p><p><b>Номера:</b> в списке «Слои» выберите ключ или точку. Меняйте номер либо весь ключ. Уменьшите непрозрачность, чтобы осветлить фон. На сайте картинка останется прежней. Секция задаётся для всей схемы на вкладке «Основное». Повторные ключи допускаются; SVG-точка у них общая.</p><p><b>Обзор и сохранение:</b> Пробел + мышь, средняя кнопка или кнопка перемещения — перемещение; + / − — масштаб; рамка — вписать. Ctrl+S сохраняет. История отмены действует до сохранения/импорта; текстовые поля и Ace используют свою отмену.</p>'});
    var tabs=new Ext.TabPanel({cls:'pp-tabs',enableTabScroll:false,activeTab:0,deferredRender:false,items:[settingsPanel,editorPanel,linkPanel,codePanel,helpPanel]});
    var win=UI.dialog({title:'PlanPoint · '+E(s.title),modal:true,onEsc:Ext.emptyFn,cls:'pe-editor-window',width:Math.min(innerWidth-16,820),height:Math.min(innerHeight-24,610),maximizable:true,resizable:true,layout:'fit',items:[tabs],buttonAlign:'left',fbar:[statusText,'->',{cls:'jr-cancel',text:'Закрыть',handler:function(){win.close();}},saveButton],listeners:{show:function(w){w.center();document.documentElement.classList.add('pp-editing');},beforedestroy:function(){
        document.documentElement.classList.remove('pp-editing');

    },beforeclose:function(){if(saving)return false;changed();if(!dirty||discard)return true;
        var prompt=UI.dialog({cls:'pp-dialog',title:'Сохранить изменения?',modal:true,width:Math.min(innerWidth-16,470),autoHeight:true,
            html:'<p style="padding:4px 0">Изменения схемы и выбора этажей ещё не сохранены.</p>',
            buttons:[{text:'Сохранить',cls:'primary-button',handler:function(){prompt.close();saveScheme(true);}},
                {text:'Не сохранять',handler:function(){discard=true;prompt.close();win.close();}},
                {text:'Отмена',handler:function(){prompt.close();}}]});
        prompt.show();return false;},destroy:function(){document.removeEventListener('keydown',saveKeys);window.removeEventListener('beforeunload',beforeUnload);if(imageControl)imageControl.destroy();if(canvas)canvas.destroy();}}});
    function syncMap(){
        if(opt.mode==='map')tabs.hideTabStripItem(linkPanel);else tabs.unhideTabStripItem(linkPanel);
        if(canvas.pointMode)canvas.tool('select');
        canvas.render();selected(canvas.selection());tabs.doLayout();
    }
    function saveKeys(e){if((e.ctrlKey||e.metaKey)&&(e.code==='KeyS'||e.key.toLowerCase()==='s')&&Ext.WindowMgr.getActive()===win){e.preventDefault();if(document.activeElement)document.activeElement.blur();saveScheme();}}
    function beforeUnload(e){if(dirty){e.preventDefault();e.returnValue='';}}
    // Keep a single canvas and undo stack when switching between settings and drawing.
    var lastTab=settingsPanel;
    tabs.on('tabchange',function(panel,active){
        var previous=lastTab;
        lastTab=active;
        if(!previous||!win.isVisible()||win.maximized)return;
        if(active!==editorPanel&&previous!==editorPanel)return;
        var drawing=active===editorPanel;
        win.setSize(Math.min(innerWidth-16,drawing?1440:820),Math.min(innerHeight-24,drawing?980:610));
        win.center();
        win.doLayout();
    });
    document.addEventListener('keydown',saveKeys);window.addEventListener('beforeunload',beforeUnload);win.show();syncMap();baseline=state();if(openCanvas)tabs.setActiveTab(editorPanel);if(openLinks&&opt.mode!=='map')tabs.setActiveTab(linkPanel);updateStatus();
}
function copySchemes(schemes,refresh){
    if(!schemes.length){fail('Выберите хотя бы одну схему.');return;}
    api('houses',{},function(houses){
        var store=new Ext.data.ArrayStore({fields:['id','caption'],data:houses.map(function(h){return[h.id,h.title+' (#'+h.id+')'];})});
        var choice=new Ext.form.ComboBox({fieldLabel:'Дом назначения',store:store,valueField:'id',displayField:'caption',tpl:'<tpl for="."><div class="x-combo-list-item">{caption:htmlEncode}</div></tpl>',mode:'local',triggerAction:'all',editable:false,value:C.houseId,anchor:'100%'});
        var w=UI.dialog({cls:'pp-dialog pp-auto',title:schemes.length===1?'Копировать схему':'Копировать схемы · '+schemes.length,modal:true,width:Math.min(window.innerWidth-24,480),autoHeight:true,items:[{xtype:'form',bodyStyle:'padding:0',labelAlign:'top',items:[choice,{xtype:'box',cls:'pp-copy-note',html:'Создадутся копии без назначений этажам. Изображения останутся общими, номера и секция сохранятся.'}]}],buttons:[{text:'Копировать',cls:'primary-button',handler:function(){if(!choice.getValue()){fail('Выберите дом.');return;}api('copy',{ids:Ext.encode(schemes.map(function(s){return s.id;})),target:choice.getValue()},function(){w.close();refresh();});}},{text:'Отмена',handler:function(){w.close();}}]});w.show();
    });
}
function removeScheme(s,refresh){
    var summary=G.floorSummary(s.floor_labels);
    Ext.Msg.confirm('Удалить схему «'+E(s.title)+'»?',E(summary)+'. Удалятся схема и её назначения. Продолжить?',function(answer){
        if(answer!=='yes')return;
        Ext.Msg.show({title:'Изображение схемы',msg:'Удалить также изображение? Общий файл или файл вне папки модуля будет сохранён. Внешние ссылки в коде сайта не проверяются.',buttons:Ext.Msg.YESNOCANCEL,fn:function(answer){if(answer==='cancel')return;api('remove',{id:s.id,revision:s.revision,confirm:1,delete_file:answer==='yes'?1:0},function(data){refresh();});}});
    });
}

function makePanel(){
    var store=new Ext.data.JsonStore({fields:['id','title','image','assignments','floor_labels','revision','section','show_pins','path_count','options'],data:[]});
    var sm=new Ext.grid.CheckboxSelectionModel({width:36,fixed:true}),search=new Ext.form.TextField({emptyText:'Найти схему по названию…',width:220,listeners:{render:function(f){f.getEl().dom.setAttribute('aria-label','Поиск схем');}}});
    var copyButton=new Ext.Button({cls:'jr-button',text:'Копировать выбранные',disabled:true,handler:function(){copySchemes(sm.getSelections().map(function(r){return r.data;}),refresh);}});
    var actions=UI.rowActions([
        {key:'preview',secondary:true,title:'Просмотр',icon:'eye'},
        {key:'edit',title:'Изменить',icon:'edit'},
        {key:'canvas',title:'Открыть редактор',icon:'draw'},
        {key:'assign',title:'Назначение',icon:'layer',when:function(s){return s.options?.mode!=='map';}},
        {key:'copy',secondary:true,title:'Копировать',icon:'copy'},
        {key:'delete',secondary:true,title:'Удалить',icon:'trash',danger:true}
    ],toolIcon);
    var grid=new Ext.grid.GridPanel({store:store,sm:sm,cls:'pe-scheme-grid',autoHeight:true,stripeRows:true,viewConfig:{forceFit:true,emptyText:'<div class="pe-empty"><b>Добавьте первую схему</b><br>Выберите готовое изображение, обведите помещения и назначьте схему этажам.</div>',deferEmptyText:false},columns:[sm,{header:'Схема',dataIndex:'image',width:94,sortable:false,fixed:true,renderer:function(image){return image?'<button type="button" class="pp-open" data-act="edit" aria-label="Открыть схему"><img class="pe-thumb" loading="lazy" src="'+E(thumb(image))+'" alt=""></button>':'';}},{header:'Название',dataIndex:'title',width:235,sortable:true,renderer:function(v,meta,r){return '<button type="button" data-act="edit" class="pp-open pe-row-title">'+E(v)+'</button><div class="pe-row-meta">'+r.data.image.width+' × '+r.data.image.height +(r.data.options&&!r.data.options.active?' · Выключена':'')+'</div>';}},
        {header:'Тип',dataIndex:'options',width:94,fixed:true,renderer:function(o){return ({map:'Генплан',level:'Уровень',floor:'Этаж'})[(o||{}).mode]||'Этаж';}},
        {header:'Области',dataIndex:'path_count',width:90,fixed:true,align:'center'},
        {header:'Назначение',dataIndex:'floor_labels',width:240,renderer:function(f,meta,r){if(r.data.options?.mode==='map')return '—';return '<div class="pe-floor-summary">'+E(G.floorSummary(f))+'</div>';}},
        {header:'Активность',width:105,fixed:true,dataIndex:'options',renderer:function(o){
            var active=o?.active!==false;
            return '<button type="button" role="switch" aria-checked="'+active+'" data-act="toggle" title="'+(active?'Выключить':'Включить')+' схему" aria-label="Активность схемы"></button>';
        }},
        {id:'pp-actions',header:'Действия',width:192,fixed:true,menuDisabled:true,sortable:false,renderer:function(v,meta,r){
            return '<div class="pp-actions">'+actions.render(r)+'</div>';}}
    ]});
    function dispatch(action,record){var s=record.data;
        if(action==='toggle'){
            var used=!!s.assignments.length;
            if(record.ppSaving)return;
            record.ppSaving=true;
            var row=grid.getView().getRow(store.indexOf(record));
            var btn=row.querySelector('[data-act=toggle]');
            btn.setAttribute('aria-busy','true');
            api('toggle',{id:s.id,revision:s.revision,active:s.options?.active===false?1:0,confirm_used:used?1:0},function(saved){
                record.ppSaving=false;
                if(store.indexOf(record)<0)return refresh();
                Ext.apply(record.data,saved);
                grid.getView().refreshRow(record);
                if(MODx.msg && MODx.msg.status)MODx.msg.status({title:'PlanPoint',message:saved.options.active?'Схема включена':'Схема выключена'});
            },function(){record.ppSaving=false;btn.removeAttribute('aria-busy');});
        }
        if(action==='preview')api('get',{id:s.id},preview);if(action==='edit'||action==='canvas')api('get',{id:s.id},function(data){edit(data,refresh,false,action==='canvas');});if(action==='assign'){if(s.options&&s.options.mode!=='floor')api('get',{id:s.id},function(data){edit(data,refresh,true);});else assignments(s,refresh);}if(action==='copy')copySchemes([s],refresh);if(action==='delete')removeScheme(s,refresh);}
    actions.bind(grid,dispatch);
    sm.on('selectionchange',function(){copyButton.setDisabled(!sm.getCount());});
    grid.on('rowdblclick',function(g,index,e){if(e.getTarget('button'))return;api('get',{id:store.getAt(index).data.id},function(s){edit(s,refresh);});});
    search.on('render',function(){search.getEl().on('keyup',applyFilter);});search.on('change',applyFilter);search.on('specialkey',function(f,e){if(e.getKey()===e.ENTER)applyFilter();});
    function applyFilter(){var q=search.getValue().trim().toLowerCase();var view=grid.getView();view.emptyText=q?'<div class="pe-empty"><b>Схемы не найдены</b><br>Попробуйте другое название.</div>':grid.initialConfig.viewConfig.emptyText;store.clearFilter();if(q)store.filterBy(function(r){return String(r.data.title).toLowerCase().indexOf(q)>=0;});list.setCount(store.getCount());}
    var info=C.floorId && new Ext.Panel({border:false,cls:'pe-house-info',autoHeight:true});
    var links=[UI.button('Инструкция',guide)];
    if(C.floorId)links.unshift(UI.button('Изменить назначение этого этажа',function(){changeFloor(refresh);}));
    var list=UI.list({
        id:'pp-content', cls:'jr-module jr-module--planpoint', title:'Схемы дома', links:links, summary:C.floorId?[info]:[],
        actions:[UI.button('Добавить схему',function(){creation(refresh);},true),copyButton],
        filters:[search,UI.button('Обновить',refresh)],grid:grid,load:refresh
    });
    function refresh(){grid.getEl()&&grid.getEl().mask('Загрузка схем…');api('list',{house_id:C.houseId,summary:1},function(items){items.forEach(function(s){knownSchemeTitles[s.id]=s.title;});store.loadData(items);applyFilter();grid.getEl()&&grid.getEl().unmask();
        if(C.floorId){var found=items.find(function(s){return s.assignments.some(function(a){return Number(a.floor_id)===C.floorId;});});info.update('<div class="pe-floor-card">'+(found?'<img class="pe-thumb" src="'+E(thumb(found.image))+'" alt="">':'')+'<div><b>Планировка этого этажа</b><br>'+(found?E(found.title):'Схема не выбрана')+'<p>Изменения назначения затронут только этот этаж.</p></div></div>');}
    },function(){grid.getEl()&&grid.getEl().unmask();});}
    return list;
}
Ext.onReady(function(){
    var attempts=0;function attach(){var tabs=Ext.getCmp('modx-resource-tabs');if(!tabs){if(++attempts<30)setTimeout(attach,200);return;}if(Ext.getCmp('pp-resource-tab'))return;var original=tabs.getActiveTab();
    var holder=new Ext.Panel({id:'pp-resource-tab',title:'Планировки',layout:'auto',border:false,autoHeight:true,listeners:{activate:function(p){if(!p.ppLoaded){p.ppLoaded=true;p.add(makePanel());p.doLayout();}}}});
    tabs.add(holder);
    if(original&&tabs.getActiveTab()!==original)tabs.setActiveTab(original);
}attach();
});
}());

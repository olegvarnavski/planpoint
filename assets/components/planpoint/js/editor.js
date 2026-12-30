(function (root) {
    'use strict';
    var G=root.PlanPointGeometry, NS='http://www.w3.org/2000/svg';
    function el(tag, attrs, parent) { var e=document.createElementNS(NS,tag); Object.keys(attrs||{}).forEach(function(k){e.setAttribute(k,attrs[k]);}); if(parent)parent.appendChild(e); return e; }
    function Editor(container, scheme, onChange, onSelect) {
        this.container=container; this.scheme=scheme; this.onChange=onChange||function(){}; this.onSelect=onSelect||function(){};
        this.pinIndex=-1;this.opacity=100;this.pointMode=false;this.arcMode=false;this.history=[];this.future=[];this.drawMode=false;this.ortho=false;this.shiftPressed=false;this.rawCursor=null;this.areas=[]; this.pins=[]; this.selected=-1; this.draft=null; this.drag=null; this.scale=1; this.original=scheme.svg_code; this.changed=false; this.panMode=false; this.spacePressed=false; this.isActive=function(){return true;};
        var doc=new DOMParser().parseFromString(scheme.svg_code,'image/svg+xml');
        if(doc.querySelector('parsererror'))throw Error('Некорректный SVG.');
        this.view=doc.documentElement.getAttribute('viewBox').trim().split(/[\s,]+/).map(Number);
        var self=this;
        doc.querySelectorAll('path').forEach(function(p){self.areas.push({key:p.getAttribute('data-i'),d:p.getAttribute('d'),points:G.points(p.getAttribute('d'))});});
        doc.querySelectorAll('circle[data-pin]').forEach(function(p){self.pins.push({key:p.getAttribute('data-pin'),cx:Number(p.getAttribute('cx')),cy:Number(p.getAttribute('cy')),r:Number(p.getAttribute('r'))});});
        container.innerHTML=''; container.classList.add('pe-canvas');
        this.svg=el('svg',{viewBox:this.view.join(' '),tabindex:0},container);
        this.svg.style.aspectRatio=this.view[2]+'/'+this.view[3];
        this.svg.addEventListener('pointerdown',function(e){self.down(e);});
        this.svg.addEventListener('pointermove',function(e){self.move(e);});
        this.svg.addEventListener('pointerup',function(e){if(self.drag?.type==='arc'){self.drag=null;self.render();}self.drag=null;self.onSelect(self.selection());});
        this.svg.addEventListener('pointercancel',function(){if(self.drag?.recorded)self.undo();else{self.drag=null;self.render();self.onSelect(self.selection());}});
        this.svg.addEventListener('dblclick',function(e){self.addVertex(e);});
        this.panX=0;this.panY=0;
        this.svg.addEventListener('wheel',function(e){
            e.preventDefault();e.stopPropagation();
            if(!self.drag)self.zoom(Math.exp(-Math.max(-180,Math.min(180,e.deltaY*(e.deltaMode?16:1)))*0.002),e);
        },{passive:false});
        this.observer=new ResizeObserver(function(){if(container.clientWidth&&container.clientHeight){self.viewport();self.render();}});
        this.observer.observe(container);
        this.keyHandler=function(e){
            if(!self.isActive())return;
            var input=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
            if(e.key==='Escape'&&(self.pointMode||self.arcMode||self.drawMode||self.draft||self.drag)){
                e.preventDefault();e.stopImmediatePropagation();self.cancel();return;
            }
            if(input)return;
            if(e.key==='Delete' && self.selection() && !self.draft?.length){e.preventDefault();self.deleteArea();return;}
            if(e.target===self.svg && self.selection() && /^Arrow(Left|Right|Up|Down)$/.test(e.key)){
                e.preventDefault();self.remember();
                var a=self.areas[self.selected],step=e.shiftKey?10:1;
                var dx=e.key==='ArrowRight'?step:e.key==='ArrowLeft'?-step:0;
                var dy=e.key==='ArrowDown'?step:e.key==='ArrowUp'?-step:0;
                if(self.pinIndex>=0){var pin=self.pins[self.pinIndex];pin.cx+=dx;pin.cy+=dy;}
                else self.translate(a,dx,dy);
                self.touch();self.render();self.onSelect(self.selection());return;
            }
            if((e.ctrlKey||e.metaKey)&&(e.code==='KeyZ'||e.key.toLowerCase()==='z')){e.preventDefault();e.stopImmediatePropagation();if(e.shiftKey)self.redo();else self.undo();return;}
            if((e.ctrlKey||e.metaKey)&&(e.code==='KeyY'||e.key.toLowerCase()==='y')){e.preventDefault();e.stopImmediatePropagation();self.redo();return;}
            if(e.key==='Shift'){self.shiftPressed=true;self.preview();return;}
            if(e.key===' '){e.preventDefault();self.spacePressed=true;return;}
            if(e.key.toLowerCase()==='n'){e.preventDefault();self.start();}
        };
        this.keyUpHandler=function(e){if(e.key===' ')self.spacePressed=false;if(e.key==='Shift'){self.shiftPressed=false;self.preview();}};
        this.blurHandler=function(){self.spacePressed=false;};
        document.addEventListener('keydown',this.keyHandler,true);document.addEventListener('keyup',this.keyUpHandler);window.addEventListener('blur',this.blurHandler); this.render();
    }
    Editor.prototype.destroy=function(){this.observer.disconnect();document.removeEventListener('keydown',this.keyHandler,true);document.removeEventListener('keyup',this.keyUpHandler);window.removeEventListener('blur',this.blurHandler);};
    Editor.prototype.selection=function(){return this.areas[this.selected]||this.pins[this.pinIndex]||null;};
    Editor.prototype.selectPin=function(i){
        var pin=this.pins[i];if(!pin||this.draft?.length)return;
        this.tool('select');this.pinIndex=i;this.selected=this.areas.findIndex(function(a){return a.key===pin.key;});
        this.render();this.onSelect(this.selection());
    };
    Editor.prototype.snapshot=function(){return JSON.stringify({pinIndex:this.pinIndex,targets:this.scheme.options?.targets,areas:this.areas,pins:this.pins,selected:this.selected,draft:this.draft,changed:this.changed,drawMode:this.drawMode});};
    Editor.prototype.remember=function(){this.history.push(this.snapshot());if(this.history.length>100)this.history.shift();this.future=[];};
    Editor.prototype.restore=function(raw){var state=JSON.parse(raw),self=this;if(state.targets){this.scheme.options.targets=Object.assign(Object.create(null),state.targets);delete state.targets;}Object.keys(state).forEach(function(k){self[k]=state[k];});this.drag=null;this.pointMode=false;this.arcMode=false;this.cursorPoint=null;this.rawCursor=null;this.render();this.onSelect(this.selection());this.onChange();};
    Editor.prototype.undo=function(){if(!this.history.length)return;this.future.push(this.snapshot());this.restore(this.history.pop());};
    Editor.prototype.redo=function(){if(!this.future.length)return;this.history.push(this.snapshot());this.restore(this.future.pop());};
    Editor.prototype.cancel=function(){this.pointMode=false;this.arcMode=false;if(this.drag?.recorded){this.undo();return;}this.drag=null;this.cursorPoint=null;this.rawCursor=null;if(this.draft&&this.draft.length){this.remember();this.draft=[];}else{this.drawMode=false;this.draft=null;this.panMode=false;}this.render();this.onSelect(this.selection());this.onChange();};
    Editor.prototype.constrain=function(p,shift){if(!(this.ortho||shift)||!this.draft||!this.draft.length)return p;var last=this.draft[this.draft.length-1];return Math.abs(p[0]-last[0])>=Math.abs(p[1]-last[1])?[p[0],last[1]]:[last[0],p[1]];};
    Editor.prototype.preview=function(){if(!this.draft||!this.draft.length||!this.rawCursor)return;var snap=this.draft.length>=3&&Math.hypot(this.rawCursor[0]-this.draft[0][0],this.rawCursor[1]-this.draft[0][1])<=this.radius()*2;
        this.cursorPoint=snap?this.draft[0]:this.constrain(this.rawCursor,this.shiftPressed);var preview=this.svg.querySelector('.pe-draft-preview');if(preview)preview.setAttribute('points',this.draft.concat([this.cursorPoint]).map(function(p){return p.join(',');}).join(' '));var first=this.svg.querySelector('[data-first]');if(first){first.classList.toggle('pe-snap',snap);first.setAttribute('r',this.radius()*(snap?1.8:1));}};
    Editor.prototype.touch=function(){this.changed=true;this.onChange();};
    Editor.prototype.xy=function(e){var p=this.svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;var m=this.svg.getScreenCTM();if(!m)throw Error('Холст не виден.');p=p.matrixTransform(m.inverse());return[p.x,p.y];};
    Editor.prototype.radius=function(){var m=this.svg.getScreenCTM();return m?6/Math.max(Math.abs(m.a),0.0001):4;};
    Editor.prototype.viewport=function(){
        var v=this.view,w=this.svg.clientWidth,h=this.svg.clientHeight;
        if(!w||!h)return;
        var bottom=this.container.closest('.pp-stage')?48:0;
        var unit=Math.min(Math.max(1,w-24)/v[2],Math.max(1,h-24-bottom)/v[3])*this.scale;
        this.unit=unit;
        this.svg.setAttribute('viewBox',[v[0]+v[2]/2-(w/2+this.panX)/unit,v[1]+v[3]/2-((h-bottom)/2+this.panY)/unit,w/unit,h/unit].join(' '));
        if(this.onZoom)this.onZoom(Math.round(this.scale*100));
    };
    Editor.prototype.zoom=function(f,event){
        var box=this.svg.getBoundingClientRect(),next=Math.min(8,Math.max(0.25,this.scale*f)),ratio=next/this.scale;
        var x=event?event.clientX-box.left-box.width/2:0,y=event?event.clientY-box.top-box.height/2+(this.container.closest('.pp-stage')?24:0):0;
        this.panX=x+(this.panX-x)*ratio;this.panY=y+(this.panY-y)*ratio;
        this.scale=next;this.viewport();this.render();
    };
    Editor.prototype.fit=function(){this.scale=1;this.panX=this.panY=0;this.viewport();this.render();};
    Editor.prototype.selectArea=function(i){if(this.draft&&this.draft.length)return;this.drawMode=false;this.draft=null;this.pinIndex=-1;this.panMode=false;this.selected=i;this.render();this.onSelect(this.areas[i]||null);};
    Editor.prototype.start=function(){if(this.draft&&this.draft.length)this.remember();this.pointMode=false;this.arcMode=false;this.panMode=false;this.drawMode=true;this.cursorPoint=null;this.draft=[];this.pinIndex=-1;this.selected=-1;this.svg.focus({preventScroll:true});this.render();this.onSelect(null);};
    Editor.prototype.tool=function(mode){if(this.draft&&this.draft.length)this.remember();this.draft=null;this.drawMode=false;this.cursorPoint=null;this.pointMode=mode==='point';this.arcMode=mode==='arc';this.panMode=mode==='pan';if(mode==='draw')this.start();else{this.render();this.onSelect(this.selection());}return true;};
    Editor.prototype.buildKey=function(number){
        var o=this.scheme.options,section=this.scheme.section||'';
        if(o?.mode==='map')return String(number);
        if(!o)return G.key(section,number);
        var key=o.prefix+(o.group?section+o.separator:'')+String(number).padStart(o.pad,'0');
        if(!/^[\p{L}\p{N}_-]{1,100}$/u.test(key))throw Error('Проверьте части ключа.');
        return key;
    };
    Editor.prototype.close=function(orthogonal){
        if(!this.draft || this.draft.length<3){root.alert('Для замыкания нужны минимум три вершины.');return;}
        if(orthogonal){var first=this.draft[0],last=this.draft[this.draft.length-1],prev=this.draft[this.draft.length-2];if(Math.abs(first[0]-last[0])>0.00001&&Math.abs(first[1]-last[1])>0.00001)this.draft.push(Math.abs(prev[0]-last[0])>Math.abs(prev[1]-last[1])?[last[0],first[1]]:[first[0],last[1]]);}
        var points=this.draft,number=1,used=new Set(this.areas.concat(this.pins).map(function(a){return a.key;}));
        while(used.has(this.buildKey(number)))number++;
        var key=this.buildKey(number);
        // Collapse the vertex steps into a single undo entry for the finished shape.
        while(this.history.length&&JSON.parse(this.history[this.history.length-1]).draft?.length)this.history.pop();
        this.draft=[];
        if(!this.history.length||!JSON.parse(this.history[this.history.length-1]).drawMode)this.remember();
        this.future=[];this.areas.push({key:key,points:points,d:G.path(points)});this.selected=this.areas.length-1;this.draft=this.drawMode?[]:null;this.cursorPoint=null;
        if(Number(this.scheme.show_pins) && !this.pins.some(function(p){return p.key===key;})){var c=G.center(points);this.pins.push({key:key,cx:c[0],cy:c[1],r:0.4});}
        this.touch();this.render();this.onSelect(this.areas[this.selected]);
    };
    Editor.prototype.translate=function(a,dx,dy){
        a.points.forEach(function(p){p[0]+=dx;p[1]+=dy;});
        a.d=G.path(a.points);
        // A shared marker has no single owner and stays in place.
        if(!this.areas.some(function(b){return b!==a&&b.key===a.key;})){
            var pin=this.pins.find(function(p){return p.key===a.key;});
            if(pin){pin.cx+=dx;pin.cy+=dy;}
        }
    };
    Editor.prototype.down=function(e){
        if(this.drag)return;
        if(e.button===0&&this.pointMode&&!this.spacePressed){
            var pos=this.xy(e),used=new Set(this.pins.concat(this.areas).map(function(a){return a.key;})),id=1;
            while(used.has(String(id))||this.scheme.options.targets?.[id])id++;
            this.remember();if(this.onPoint)this.onPoint();this.pins.push({key:String(id),cx:pos[0],cy:pos[1],r:0.4});
            this.selectPin(this.pins.length-1);this.touch();this.svg.focus({preventScroll:true});return;
        }
        if(e.button===1 || (e.button===0&&(this.panMode||this.spacePressed||(!this.drawMode&&(e.target===this.svg||e.target.localName==="image"))))){e.preventDefault();this.drag={type:'pan',x:e.clientX,y:e.clientY,left:this.panX,top:this.panY};this.svg.setPointerCapture(e.pointerId);return;}
        if(e.button!==0)return;this.svg.focus({preventScroll:true}); var xy=this.xy(e), t=e.target, self=this;
        if(this.draft&&!this.draft.length&&t.hasAttribute('data-marker'))this.tool('select');
        if(this.draft){
            if(!this.draft.length){
                this.pinIndex=-1;this.selected=-1;this.onSelect(null);
            }
            if(this.draft.length>=3 && Math.hypot(xy[0]-this.draft[0][0],xy[1]-this.draft[0][1])<=this.radius()*2){this.close(this.ortho||e.shiftKey);return;}
            this.remember();xy=this.constrain(xy,e.shiftKey);this.draft.push(xy);this.cursorPoint=xy;this.onChange();this.render();return;
        }
        if(t.hasAttribute('data-edge')){
            this.pinIndex=-1;this.selected=Number(t.dataset.owner);
            var index=Number(t.dataset.edge),base=this.selection().points.slice();
            var size=Number(t.dataset.size)||1;
            if(size>1)base.splice(index+1,size-1);
            this.drag={type:'arc',existing:size>1,index:index,points:base,start:xy};
            this.onSelect(this.selection());
            this.svg.setPointerCapture(e.pointerId);return;
        }
        if(t.hasAttribute('data-vertex')){this.drag={type:'vertex',index:Number(t.getAttribute('data-vertex'))};this.svg.setPointerCapture(e.pointerId);return;}
        if(t.hasAttribute('data-marker')){this.selectPin(Number(t.dataset.marker));this.drag={type:'pin',index:this.pinIndex};this.svg.setPointerCapture(e.pointerId);return;}
        if(t.hasAttribute('data-area')){
            this.pinIndex=-1;this.selected=Number(t.dataset.area);
            if(!this.arcMode){
                this.drag={type:'area',start:xy};
                this.svg.setPointerCapture(e.pointerId);
            }
            this.render();this.onSelect(this.selection());
        }
    };
    Editor.prototype.move=function(e){
        if(this.draft && this.draft.length){this.rawCursor=this.xy(e);this.shiftPressed=e.shiftKey;this.preview();}
        if(!this.drag)return;
        if(this.drag.type==='pan'){this.panX=this.drag.left+e.clientX-this.drag.x;this.panY=this.drag.top+e.clientY-this.drag.y;this.viewport();return;}
        if(this.drag.start&&!this.drag.recorded){
            var cursor=this.xy(e),start=this.drag.start;
            if(Math.hypot(cursor[0]-start[0],cursor[1]-start[1])<this.radius()/2)return;
        }
        if(this.drag.type==='area'){
            var current=this.xy(e),last=this.drag.start;
            if(!this.drag.recorded){this.remember();this.drag.recorded=true;}
            this.translate(this.selection(),current[0]-last[0],current[1]-last[1]);
            this.drag.start=current;this.touch();this.render();return;
        }
        if(this.drag.type==='arc'){
            var points=this.drag.points,i=this.drag.index,a=this.areas[this.selected];
            var cursor=this.xy(e),end=points[(i+1)%points.length];
            var curve=e.shiftKey?G.arc(points[i],end,cursor):G.bend(points[i],end,cursor);
            this.drag.mid=curve.length?curve[(curve.length-1)/2]:null;
            if(!this.drag.recorded){if(!curve.length&&!this.drag.existing)return;this.remember();this.drag.recorded=true;}
            a.points=points.slice(0,i+1).concat(curve,points.slice(i+1));a.d=G.path(a.points);
            this.touch();this.render();return;
        }
        var p=this.xy(e),old=this.drag.type==='vertex'?this.areas[this.selected].points[this.drag.index]:[this.pins[this.drag.index].cx,this.pins[this.drag.index].cy];
        if(Math.hypot(p[0]-old[0],p[1]-old[1])<0.00001)return;if(!this.drag.recorded){this.remember();this.drag.recorded=true;}
        if(this.drag.type==='vertex'){var a=this.areas[this.selected];a.points[this.drag.index]=p;a.d=G.path(a.points);}
        else {var pin=this.pins[this.drag.index];pin.cx=p[0];pin.cy=p[1];}
        this.touch();this.render();
    };
    Editor.prototype.addVertex=function(e){
        if(this.arcMode || this.draft || this.selected<0 || e.target.hasAttribute('data-vertex') || e.target.hasAttribute('data-marker'))return;
        var a=this.areas[this.selected],p=this.xy(e),best=Infinity,index=0;
        for(var i=0;i<a.points.length;i++){
            var u=a.points[i],v=a.points[(i+1)%a.points.length],dx=v[0]-u[0],dy=v[1]-u[1],len=dx*dx+dy*dy;
            var t=len?Math.max(0,Math.min(1,((p[0]-u[0])*dx+(p[1]-u[1])*dy)/len)):0;
            var distance=Math.hypot(p[0]-u[0]-t*dx,p[1]-u[1]-t*dy);
            if(distance<best){best=distance;index=i+1;}
        }
        if(best>this.radius()*3)return;this.remember();a.points.splice(index,0,p);a.d=G.path(a.points);this.touch();this.render();
    };
    Editor.prototype.removeVertex=function(index){var a=this.areas[this.selected];if(!a || a.points.length<=3)return;this.remember();a.points.splice(index,1);a.d=G.path(a.points);this.touch();this.render();};
    Editor.prototype.rename=function(key){
        var a=this.selection();if(!a||a.key===key)return;
        if(!/^[\p{L}\p{N}_-]{1,100}$/u.test(key))throw Error('Недопустимый ключ.');
        var old=a.key,targets=this.scheme.options?.targets;
        var shared=this.areas.some(function(row){return row!==a&&row.key===old;});
        var existing=this.pins.some(function(p){return p.key===key;});
        if((targets?.[old]&&targets[key])||(this.selected<0&&existing))throw Error('Этот ключ уже занят. Выберите другой.');
        this.remember();
        if(targets?.[old]){
            targets[key]=Object.assign({},targets[old]);
            if(!shared)delete targets[old];
        }
        a.key=key;
        var pin=this.pins.find(function(p){return p.key===old;});
        if(pin&&!shared){
            if(existing)this.pins.splice(this.pins.indexOf(pin),1);
            else pin.key=key;
        }else if(!existing&&Number(this.scheme.show_pins)&&a.points){
            var c=G.center(a.points);this.pins.push({key:key,cx:c[0],cy:c[1],r:0.4});
        }
        if(this.pinIndex>=0)this.pinIndex=this.pins.findIndex(function(p){return p.key===key;});
        this.touch();this.render();this.onSelect(this.selection());
    };
    Editor.prototype.deleteArea=function(){
        var item=this.selection();if(!item)return;
        this.remember();var key=item.key;
        if(this.selected>=0)this.areas.splice(this.selected,1);
        if(!this.areas.some(function(a){return a.key===key;})){
            this.pins=this.pins.filter(function(p){return p.key!==key;});
            if(this.scheme.options?.targets)delete this.scheme.options.targets[key];
        }
        this.pinIndex=this.selected=-1;this.touch();this.render();this.onSelect(null);
    };
    Editor.prototype.movePinToCenter=function(){if(this.selected<0)return;this.remember();var a=this.areas[this.selected],c=G.center(a.points),p=this.pins.find(function(p){return p.key===a.key;});if(!p){p={key:a.key,r:0.4};this.pins.push(p);}p.cx=c[0];p.cy=c[1];this.pinIndex=this.pins.indexOf(p);this.touch();this.render();this.onSelect(a);};
    Editor.prototype.render=function(){
        var self=this;this.svg.innerHTML='';
        this.svg.style.cursor=this.panMode?'grab':(this.drawMode||this.pointMode)?'crosshair':'default';
        el('rect',{x:this.view[0],y:this.view[1],width:this.view[2],height:this.view[3],fill:'white','pointer-events':'none'},this.svg);
        el('image',{opacity:this.opacity/100,href:this.scheme.image?.url||'',x:this.view[0],y:this.view[1],width:this.view[2],height:this.view[3],preserveAspectRatio:'xMidYMid meet'},this.svg);
        this.areas.forEach(function(a,i){el('path',{d:a.d,'data-area':i,'class':'pe-area'+(i===self.selected?' pe-selected':''),'vector-effect':'non-scaling-stroke'},self.svg);});
        var handles=[];
        if(this.arcMode&&this.drag?.type!=='arc'){
            this.areas.forEach(function(area,owner){
                var points=area.points,curves=G.bends(points),n=points.length;
                for(var i=0;i<n;){
                    var u=points[i],curve=curves.get(i),size=curve?curve.size:1,v=points[(i+size)%n];
                    if(curve||Math.hypot(v[0]-u[0],v[1]-u[1])>=self.radius()){
                        var edge=curve?el('polyline',{points:points.slice(i,i+size).concat([v]).map(function(p){return p.join(',');}).join(' '),fill:'none'},self.svg):
                            el('line',{x1:u[0],y1:u[1],x2:v[0],y2:v[1]},self.svg);
                        edge.setAttribute('class','pe-edge');edge.setAttribute('vector-effect','non-scaling-stroke');
                        edge.dataset.edge=i;edge.dataset.owner=owner;edge.dataset.size=size;
                        if(owner===self.selected&&(curve||Math.hypot(v[0]-u[0],v[1]-u[1])>=self.radius()*2)){
                            handles.push({i:i,size:size,p:curve?curve.mid:[(u[0]+v[0])/2,(u[1]+v[1])/2]});
                        }
                    }
                    i+=size;
                }
            });
        }
        if(Number(this.scheme.show_pins))this.pins.forEach(function(p,i){
            var active=self.selection()?.key===p.key,r=self.radius(), x=p.cx+r*2, y=p.cy-r;
            el('circle',{cx:p.cx,cy:p.cy,r:r*1.2,'data-marker':i,'class':'pe-marker'+(self.selection()?.key===p.key?' pe-pin-active':'')},self.svg);
            var bg=el('rect',{x:x-r*.6,y:y-2*r,rx:r*.6,height:r*2.7,'class':'pe-tag'+(active?' pe-tag-active':'')},self.svg);
            var label=el('text',{x:x,y:y,'class':'pe-label','font-size':r*2},self.svg);
            var legacy=self.scheme.options?.targets?.[p.key];
            var name=self.scheme.options?.mode==='map'&&(legacy?.type==='info'?legacy.title:Object.prototype.hasOwnProperty.call(self.scheme.names||{},legacy?.id||p.key)&&self.scheme.names[legacy?.id||p.key]);
            label.textContent=p.key+(active&&name?' · '+name:'');bg.setAttribute('width',label.getComputedTextLength()+r*1.2);
        });
        if(this.drag?.mid)handles.push({p:this.drag.mid,i:this.drag.index,size:1});
        handles.forEach(function(h){
            el('circle',{cx:h.p[0],cy:h.p[1],r:self.radius()*1.35,'data-owner':self.selected,'data-edge':h.i,'data-size':h.size,'class':'pe-arc'},self.svg);
        });
        if(!this.arcMode&&this.selected>=0)this.areas[this.selected].points.forEach(function(p,i){var c=el('circle',{cx:p[0],cy:p[1],r:self.radius(),'data-vertex':i,'class':'pe-vertex'},self.svg);c.addEventListener('contextmenu',function(e){e.preventDefault();self.removeVertex(i);});});
        var activePin=this.svg.querySelector('.pe-pin-active');
        if(activePin&&!this.arcMode){
            var tag=activePin.nextElementSibling,text=tag.nextElementSibling;
            this.svg.append(activePin,tag,text);
        }
        if(this.pointMode)this.svg.classList.add('pe-place');else this.svg.classList.remove('pe-place');
        if(this.draft){if(this.draft.length)el('polyline',{points:this.draft.concat(this.cursorPoint?[this.cursorPoint]:[]).map(function(p){return p.join(',');}).join(' '),'class':'pe-draft-preview','vector-effect':'non-scaling-stroke'},this.svg);if(this.draft.length)el('polyline',{points:this.draft.map(function(p){return p.join(',');}).join(' '),'class':'pe-draft','vector-effect':'non-scaling-stroke'},this.svg);this.draft.forEach(function(p,i){el('circle',{cx:p[0],cy:p[1],r:self.radius(),'class':'pe-vertex',...(i===0?{'data-first':'1'}:{})},self.svg);});}
    };
    Editor.prototype.serialize=function(){
        if(!this.changed)return this.original;
        var doc=new DOMParser().parseFromString(this.original,'image/svg+xml'),svg=doc.documentElement;
        Array.from(svg.children).forEach(function(n){if(n.localName==='path'||n.localName==='circle')svg.removeChild(n);});
        svg.setAttribute('class','plan-svg__svg');svg.setAttribute('viewBox',this.view.join(' '));
        this.areas.forEach(function(a){var p=doc.createElementNS(NS,'path');p.setAttribute('class','path-item');p.setAttribute('data-i',a.key);p.setAttribute('d',a.d);svg.appendChild(p);});
        this.pins.forEach(function(a){var p=doc.createElementNS(NS,'circle');p.setAttribute('data-pin',a.key);p.setAttribute('cx',a.cx);p.setAttribute('cy',a.cy);p.setAttribute('r',a.r);svg.appendChild(p);});
        return new XMLSerializer().serializeToString(svg);
    };
    root.PlanPointCanvas=Editor;
}(window));

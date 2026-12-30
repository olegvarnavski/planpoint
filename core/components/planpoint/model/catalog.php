<?php
trait PlanPointCatalog
{
    private function number($r)
    {
        $n=trim((string)$r->get($this->modx->getOption('planpoint.floor_number_field',null,'menutitle')));
        return $n==='' && preg_match('/^(?:этаж\s*)?(-?\d+)$/iu',$r->get('pagetitle'),$m)?$m[1]:$n;
    }

    public function tree($owner,$public=false)
    {
        $house=$this->house($owner);
        $templates=array_unique(array_merge($this->ids('house'),$this->ids('section'),$this->ids('floor'),$this->ids('target')));
        $out=[];$paths=[(int)$owner=>$house->get('pagetitle')];$parents=[(int)$owner];
        for($depth=0;$depth<6 && $parents;$depth++){
            $filter=['parent:IN'=>$parents,'context_key'=>$house->get('context_key'),'deleted'=>0,'template:IN'=>$templates];
            if($public)$filter['published']=1;
            $parents=[];
            foreach($this->modx->getCollection($this->modelClass('modResource'),$filter) as $r){
                if(!$r->checkPolicy('view'))continue;
                $id=(int)$r->get('id');$parents[]=$id;
                $paths[$id]=$paths[$r->get('parent')].' / '.$r->get('pagetitle');
                $out[$id]=['id'=>$id,'title'=>$paths[$id],'name'=>$r->get('pagetitle'),'uri'=>$r->get('uri')];
            }
        }
        return $out;
    }

    private function publicMap($owner)
    {
        $resource=$this->house($owner);
        if (!$resource->get('published') || $resource->get('context_key')!==$this->modx->context->key) return null;
        $q=$this->query("SELECT * FROM {$this->s} WHERE house_id=?",[(int)$owner]);
        while ($row=$q->fetch(PDO::FETCH_ASSOC)) {
            $o=PlanPointLinks::settings($row['options_json']);
            if ($o['mode']==='map' && $o['active']) return $row;
        }
        return null;
    }

    private function checkScope($owner,$id,$options)
    {
        if($options['mode']!=='floor' && $this->query("SELECT floor_id FROM {$this->a} WHERE scheme_id=?",[$id])->fetchColumn())
            throw new InvalidArgumentException('Сначала снимите назначения этажам.');
        if($options['mode']!=='floor' && $options['active']){
            foreach($this->query("SELECT options_json FROM {$this->s} WHERE house_id=? AND id<>?",[$owner,$id])->fetchAll(PDO::FETCH_COLUMN) as $raw){
                $other=PlanPointLinks::settings($raw);
                if($other['active'] && $other['mode']===$options['mode'] && ($other['root']?:$owner)===($options['root']?:$owner))
                    throw new InvalidArgumentException('У этого ресурса уже есть активная схема в выбранном режиме. Выключите её перед заменой.');
            }
        }
        $tree=null;
        foreach($options['targets'] as $target){
            if($target['type']!=='resource')continue;
            $tree=$tree??$this->tree($owner);
            if(!isset($tree[(int)$target['id']]))throw new InvalidArgumentException('Цель недоступна в этой ветке.');
        }
        if($options['mode']!=='map' && $options['root'] && $options['root']!==$owner && !isset(($tree??$this->tree($owner))[$options['root']]))throw new InvalidArgumentException('Выберите корень из дерева владельца.');
    }

    public function check($data)
    {
        $owner=(int)$data['house_id'];$this->house($owner);
        $floor=(int)$data['floor_id'];
        if((int)$this->houseForFloor($floor)->get('id')!==$owner)throw new InvalidArgumentException('Выберите этаж владельца.');
        $adapter=$this->modx->getOption('planpoint.catalog_adapter',null,'');
        if(!preg_match('/^[a-zA-Z0-9_-]+$/D',$adapter)||!is_file(__DIR__.'/adapters/'.$adapter.'.php'))throw new InvalidArgumentException('Для проверки подключите адаптер каталога.');
        $load=require __DIR__.'/adapters/'.$adapter.'.php';
        $rows=$load($this->modx,$floor);
        $result=PlanPointLinks::match(PlanPointDocument::parse($data['svg_code']),$data['options'],$rows);
        $result['names']=array_column($rows,'title','id');
        return $result;
    }

    // Public callers supply only objects visible in their context, before applying UI filters.
    public function data($owner,$level,$mode='floor',array $rows=[])
    {
        $owner=(int)$owner;$level=(int)$level;
        if ($mode==='map') {
            if ($level && $level!==$owner) return null;
            $map=$this->publicMap($owner);
            if (!$map) return null;
            $level=$owner;
        }
        $house=$this->house($owner);
        if(!$house->get('published'))return null;
        // Reuse the published, access-filtered tree for links in the same response.
        $tree=null;
        if($mode==='level' && $level && $level!==$owner){
            $tree=$this->tree($owner,true);
            if(!isset($tree[$level]))return null;
        }
        if($mode==='floor'){
            if((int)$this->houseForFloor($level)->get('id')!==$owner || !$this->resource($level)->get('published'))return null;
            $q=$this->query("SELECT s.* FROM {$this->s} s JOIN {$this->a} a ON a.scheme_id=s.id WHERE a.floor_id=? AND s.house_id=?",[$level,$owner]);
        }elseif($mode!=='map'){
            $q=$this->query("SELECT * FROM {$this->s} WHERE house_id=?",[$owner]);
        }
        foreach(($mode==='map'?[$map]:$q->fetchAll(PDO::FETCH_ASSOC)) as $row){
            $o=PlanPointLinks::settings($row['options_json']);
            if(!$o['active']||$o['mode']!==$mode||($mode!=='floor'&&($o['root']?:$owner)!==($level?:$owner)))continue;
            $doc=PlanPointDocument::parse($row['svg_code']);
            $targets=[];
            foreach($o['targets'] as $key=>$target){
                if($target['type']==='resource'){
                    $tree=$tree??$this->tree($owner,true);
                    $r=$tree[(int)$target['id']]??null;
                    if(!$r)continue;
                    $target=['type'=>'resource','id'=>$r['id'],'title'=>$r['name'],'url'=>'/'.ltrim($r['uri'],'/')];
                }
                $targets[$key]=$target;
            }
            return ['owner'=>$owner,'level'=>$level,'id'=>(int)$row['id'],'title'=>$row['title'],'image'=>json_decode($row['image_json'],true),
                'document'=>$doc,'show_pins'=>(bool)$row['show_pins'],'targets'=>$targets,'links'=>PlanPointLinks::match($doc,$o,$rows)];
        }
        return null;
    }
}

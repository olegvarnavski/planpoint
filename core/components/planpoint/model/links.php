<?php
final class PlanPointLinks
{
    public static function settings($raw)
    {
        $o=is_array($raw)?$raw:json_decode($raw??'{}',true);
        if (!is_array($o)) throw new InvalidArgumentException('Проверьте параметры схемы.');
        $o+=['active'=>true,'mode'=>'floor','prefix'=>'x','separator'=>'-','field'=>'position','fallback'=>'layout_code','group'=>'section','pad'=>0,'targets'=>[],'root'=>0];
        if (!in_array($o['mode'],['floor','map','level'],true) || !is_array($o['targets'])) throw new InvalidArgumentException('Неизвестный режим.');
        foreach(['prefix','separator','field','fallback','group'] as $name)
            if(!is_string($o[$name])||!preg_match('/^[\pL\pN_-]{0,64}$/uD',$o[$name])) throw new InvalidArgumentException('Проверьте правило ключа.');
        if ($o['mode']==='map') $o['root']=0;
        $o['active']=(bool)$o['active']; $o['pad']=max(0,min(12,(int)$o['pad']));$o['root']=(int)$o['root'];
        foreach($o['targets'] as $key=>$target){
            if(in_array($key,['__proto__','constructor','prototype'],true))throw new InvalidArgumentException('Зарезервированный ключ.');
            PlanPointDocument::key((string)$key);
            if(!in_array($target['type']??'',['info','resource','url'],true)) throw new InvalidArgumentException('Выберите тип связи.');
            if($target['type']==='url'&&!preg_match('~^(?:https://[a-z0-9.-]+(?:/|$)|/(?!/)|\#)[^\s<>"\\\\{}]*$~iD',$target['url']??'')) throw new InvalidArgumentException('Нужен HTTPS, путь от корня или якорь.');
            if($target['type']==='resource' && empty($target['id']))throw new InvalidArgumentException('Выберите ресурс.');
            foreach($target as $value)if(!is_scalar($value)||mb_strlen((string)$value)>500||preg_match('/[<>{}]|\[\[/u',(string)$value))throw new InvalidArgumentException('В подсказках разрешён только текст до 500 знаков.');
        }
        return $o;
    }

    public static function match($doc,$options,$rows)
    {
        $o=self::settings($options);
        $keys=array_unique(array_merge(array_column($doc['areas'],'key'),array_column($doc['pins'],'key')));
        $result=['matches'=>[],'missing'=>[],'duplicates'=>[],'empty'=>[],'extra'=>[]];
        $byKey=[];
        foreach($rows as $row){
            $value=trim((string)($row[$o['field']]??''));
            if($value==='')$value=trim((string)($row[$o['fallback']]??''));
            $group=trim((string)($row[$o['group']]??''));
            if($value===''||($o['group']!==''&&$group==='')){$result['empty'][]=$row['id'];continue;}
            $key=$o['prefix'].($o['group']!==''?$group.$o['separator']:'').str_pad($value,$o['pad'],'0',STR_PAD_LEFT);
            $byKey[$key][]=$row['id'];
        }
        foreach($byKey as $key=>$ids){
            if(count($ids)>1)$result['duplicates'][$key]=$ids;
            if(!in_array((string)$key,$keys,true))$result['extra'][$key]=$ids;
            elseif(count($ids)===1)$result['matches'][$key]=$ids[0];
        }
        $result['missing']=array_values(array_diff($keys,array_keys($byKey),array_keys($o['targets'])));
        return $result;
    }
}

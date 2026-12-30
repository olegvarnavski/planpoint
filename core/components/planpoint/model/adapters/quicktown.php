<?php
// Manager diagnostics only. Public output must use the site's availability rules.
return static function($modx,$floor){
    $p=$modx->getOption('table_prefix');
    $query=$modx->prepare("SELECT id,number,section,layout_code FROM {$p}ms3_products WHERE id IN (SELECT id FROM {$p}site_content WHERE parent=? AND deleted=0)");
    if(!$query||!$query->execute([$floor]))throw new RuntimeException('Проверьте поля MiniShop3.');
    $rows=$query->fetchAll(PDO::FETCH_UNIQUE|PDO::FETCH_ASSOC);
    $positions=json_decode($modx->getOption('planpoint.demo_positions',null,'{}'),true);
    $out=[];
    foreach($modx->getCollection(\MODX\Revolution\modResource::class,['parent'=>$floor,'deleted'=>0]) as $r){
        $id=(int)$r->get('id');
        if(!isset($rows[$id])||!$r->checkPolicy('view'))continue;
        $row=$rows[$id];$row['id']=$id;
        $row['title']=$r->get('pagetitle').($r->get('published')?'':' · скрыто');
        $row['position']=$positions[$floor][$row['number']]??'';
        $out[]=$row;
    }
    return $out;
};

<?php
require_once MODX_CORE_PATH.'components/planpoint/model/planpoint.php';
$pe=new PlanPoint($modx);
if ($modx->event->name==='OnResourceSort') {
    $ids=array();
    foreach (($nodesAffected ?? $modifiedNodes ?? array()) as $node) {
        $ids[]=is_object($node) ? $node->get('id') : (is_array($node) ? $node['id'] : $node);
    }
    $pe->reconcileResources($ids);
    return;
}
if (in_array($modx->event->name,array('OnDocFormSave','OnResourceDelete'),true)) {
    $pe->reconcileResources(array(isset($resource) ? $resource->get('id') : ($id ?? 0)));
    return;
}
if ($modx->event->name==='OnDocFormPrerender') {
    if (!isset($resource) || !$resource || !$resource->get('id') || !$resource->checkPolicy('view')) return;
    $template=(int)$resource->get('template');
    $isHouse=in_array($template,$pe->ids('house'),true); $isFloor=in_array($template,$pe->ids('floor'),true);
    if (!$isHouse && !$isFloor) return;
    try { $houseId=$isHouse?(int)$resource->get('id'):(int)$pe->houseForFloor($resource->get('id'))->get('id'); }
    catch(Throwable $e) { return; }
    $url=$modx->getOption('assets_url').'components/planpoint/';
    $config=array('houseId'=>$houseId,'floorId'=>$isFloor?(int)$resource->get('id'):0,'sourceId'=>$pe->sourceId(),'connector'=>$url.'connector.php','version'=>'0.5.8-alpha');
    $config['remoteImage']=is_file(MODX_CORE_PATH.'components/multipic/model/RemoteFile.php') && $modx->hasPermission('file_upload');
    $modx->regClientStartupScript($url.'vendor/ace/ace.js');
    $modx->regClientStartupScript($url.'vendor/ace/mode-html.js');
    $modx->regClientStartupScript($url.'vendor/ace/theme-textmate.js');
    $modx->regClientCSS($url.'css/jr-ui.css?v=0.5.8');
    $modx->regClientCSS($url.'css/manager.css?v=0.5.8');
    $modx->regClientStartupHTMLBlock('<script>window.PlanPointConfig='.json_encode($config,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT).';</script>');
    $modx->regClientStartupScript($url.'js/planpoint-0.5.8.js');
}

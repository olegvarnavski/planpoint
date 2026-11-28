<?php
$transportClass = class_exists(\xPDO\Transport\xPDOTransport::class) ? \xPDO\Transport\xPDOTransport::class : 'xPDOTransport';
if ($options[$transportClass::PACKAGE_ACTION]===$transportClass::ACTION_UNINSTALL) return true;
$modx=$object->xpdo;
if (version_compare(PHP_VERSION,'7.4.0','<') || !class_exists('DOMDocument') || !extension_loaded('mbstring')) {
    $modx->log($modx::LOG_LEVEL_ERROR,'PlanPoint: PHP 7.4+, DOM, mbstring обязательны.'); return false;
}
$v=$modx->getVersionData();
if (!preg_match('/^(2\.8|3\.\d+)\./', $v['full_version'])) { $modx->log($modx::LOG_LEVEL_ERROR,'PlanPoint alpha предназначен для MODX 2.8.x и 3.x.'); return false; }
return true;

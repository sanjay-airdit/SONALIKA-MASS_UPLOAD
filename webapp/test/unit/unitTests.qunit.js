/* global QUnit */
QUnit.config.autostart = false;

sap.ui.getCore().attachInit(function () {
	"use strict";

	sap.ui.require([
		"qudgmaterialmassupload/AllTests"
	], function () {
		QUnit.start();
	});
});

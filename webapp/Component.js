/**
 * eslint-disable @sap/ui5-jsdocs/no-jsdoc
 */

sap.ui.define(
  [
    "sap/ui/core/UIComponent",
    "sap/ui/Device",
    "qudgmaterialmassupload/model/models",
  ],
  function (UIComponent, Device, models) {
    "use strict";

    return UIComponent.extend("qudgmaterialmassupload.Component", {
      metadata: {
        manifest: "json",
      },

      /**
       * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
       * @public
       * @override
       */
      init: function () {
        // call the base component's init function
        UIComponent.prototype.init.apply(this, arguments);

        // enable routing
        this.getRouter().initialize();
        this.setModel(models.createDeviceModel(), "device");
        sap.ui.loader.config({
          paths: {
            "com/list/masslist": "/sap/bc/ui5_ui5/sap/zaidgmatall",
          }
        });
        
        //jQuery.sap.registerModulePath("zmassmatproc", "/sap/bc/ui5_ui5/sap/zmassmatproc");

        //ADDING EXTERNAL LIBRARIES FOR PDF EXPORT
        jQuery.sap.includeScript("https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.3.0/exceljs.min.js");
        jQuery.sap.includeScript("https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.extendscript.min.js");
        //jQuery.sap.includeScript("https://cdn.jsdelivr.net/npm/xlsx-style@0.8.13/dist/ExcelJS-style.min.js");
        // sap.ui.loader.config({
        //   paths: {
        //     "libs": "./libs"
        //   }
        // });

        // // Include locally hosted xlsx-style
        // jQuery.sap.includeScript("libs/xlsx.js");
      },
      onStartUpParams: function (data) {
        debugger;
        const oParams = data.params
        //HANDLING STARTUP PARAMETERS (NAVIGATING FROM MYTASK/NOTIFICATION/DASHBOARD)
        if (oParams) {
            const oRouter = this.getRouter();
            const sRouteName = "StatusPage";
            // this.pRootControlLoaded.then((oRootView) => {
            //     let retries = 0;
            //     const maxRetries = 20;
            //     const intervalMs = 500;

            //     const intervalId = setInterval(() => {
            //         retries++;
            //         const oRoutes = oRouter && oRouter._oRoutes;
            //         debugger;
            //         if (oRoutes && oRoutes[sRouteName]) {
            //             clearInterval(intervalId);
            //             oRouter.navTo(sRouteName, {Reqid:oParams.REQID}, true);
            //         } else if (retries >= maxRetries) {
            //             clearInterval(intervalId);
            //             console.error("Route not available after waiting. Navigation aborted.");
            //         }
            //     }, intervalMs);

            // })
            oRouter.navTo(sRouteName, {Reqid:oParams.REQID}, true);

        } else {
            this._NavigatingFromExternal = false;
            this._StartUpParams = null
        }
    },

           
    });
  }
);

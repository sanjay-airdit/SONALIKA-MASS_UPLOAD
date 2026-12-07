sap.ui.define([
    "sap/ui/core/mvc/Controller"
], function (Controller) {
    "use strict";

    return Controller.extend("qudgmaterialmassupload.controller.DetailsPage", {

        onInit: function () {
            
            







            
            this.getOwnerComponent().getRouter().getRoute("RouteDetailsPage").attachPatternMatched(this._onPatternMatched, this);
        },

        _onPatternMatched: function (oEvent) {
            this.key = oEvent.getParameter("arguments").id;
            this._setIframeContent();
        },

        _setIframeContent: function () {
            const oHtmlControl = this.getView().byId("iframeObjectPage");

            if (oHtmlControl && this.key) {
                const baseUrl = new URL(window.location.href).origin;
                const sIframe = `<iframe src="${baseUrl}/sap/bc/ui5_ui5/sap/zaidgmatall/index.html#/${this.key}" 
                                    class="iFrameClass" loading="eager" allowfullscreen></iframe>`;
                oHtmlControl.setContent(sIframe);
            }
        },

        onBeforeRendering: function () {
            const oHtmlControl = this.getView().byId("iframeObjectPage");
            if (oHtmlControl) {
                oHtmlControl.setContent("");
            }
        },

        onAfterRendering: function () {
            this._setIframeContent();
        }

    });
});

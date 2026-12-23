sap.ui.define(
  ["sap/ui/core/mvc/Controller", "sap/ui/core/UIComponent", "sap/m/MessageToast"],
  function (Controller, UIComponent, MessageToast) {
    "use strict";

    return Controller.extend("com.sap.powermap.controller.BaseController", {
      getRouter: function () {
        return UIComponent.getRouterFor(this);
      },

      getModel: function (sName) {
        return this.getView().getModel(sName);
      },

      setModel: function (oModel, sName) {
        return this.getView().setModel(oModel, sName);
      },

      getResourceBundle: function () {
        return this.getOwnerComponent().getModel("i18n").getResourceBundle();
      },

      // atalho i18n com params
      i18n: function (sKey, aArgs) {
        return this.getResourceBundle().getText(sKey, aArgs);
      },

      navTo: function (sName, oParams, bReplace) {
        this.getRouter().navTo(sName, oParams, undefined, bReplace);
      },

      onNavBack: function () {
        var oHistory = sap.ui.core.routing.History.getInstance();
        var sPrevHash = oHistory.getPreviousHash();
        if (sPrevHash !== undefined) {
          window.history.go(-1);
        } else {
          this.navTo("home", {}, true);
        }
      },

      toast: function (sText) {
        MessageToast.show(sText);
      },

      onToggleDarkMode: function () {
        var oCore = sap.ui.getCore();
        var current = oCore.getConfiguration().getTheme();
        var next = current === "sap_horizon_dark" ? "sap_horizon" : "sap_horizon_dark";
        oCore.applyTheme(next);
        localStorage.setItem("pm-theme", next);
      },
    });
  }
);

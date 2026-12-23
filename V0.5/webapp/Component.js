sap.ui.define(
  ["sap/ui/core/UIComponent", "com/sap/powermap/model/models"],
  function (UIComponent, models) {
    "use strict";

    return UIComponent.extend("com.sap.powermap.Component", {
      metadata: {
        manifest: "json",
        interfaces: ["sap.ui.core.IAsyncContentCreation"],
      },

      init: function () {
        // chama init do pai (cria models do manifest, roteador, etc.)
        UIComponent.prototype.init.apply(this, arguments);

        // model de device (responsividade)
        this.setModel(models.createDeviceModel(), "device");

        // inicializa o roteador
        this.getRouter().initialize();
      },
    });
  }
);

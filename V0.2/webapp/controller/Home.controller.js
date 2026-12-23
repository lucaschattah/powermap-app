sap.ui.define(
  [
    "com/sap/powermap/controller/BaseController",
    "com/sap/powermap/model/models",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/ui/core/format/DateFormat",
  ],
  function (BaseController, models, Fragment, MessageBox, DateFormat) {
    "use strict";

    return BaseController.extend("com.sap.powermap.controller.Home", {
      onInit: function () {
        this.setModel(
          models.createJSONModel({ maps: [], busy: false }),
          "mapList"
        );
        this._dateFmt = DateFormat.getDateInstance({ style: "medium" });

        // recarrega a lista sempre que a rota home for atingida
        this.getRouter()
          .getRoute("home")
          .attachPatternMatched(this._loadMaps, this);
      },

      _loadMaps: function () {
        var oModel = this.getModel("mapList");
        oModel.setProperty("/busy", true);
        models
          .fetchMaps()
          .then(
            function (maps) {
              oModel.setProperty("/maps", maps || []);
            }.bind(this)
          )
          .catch(
            function (err) {
              this.toast(this.i18n("msgError", [err.message]));
            }.bind(this)
          )
          .finally(function () {
            oModel.setProperty("/busy", false);
          });
      },

      // formatter usado no XML para a data
      formatDate: function (sDate) {
        if (!sDate) return "";
        return this._dateFmt.format(new Date(sDate));
      },

      // formatter: "N pessoa(s)"
      formatPeople: function (iCount) {
        return this.i18n("peopleCount", [iCount || 0]);
      },

      // ---- Novo mapa ----
      onOpenNewMapDialog: function () {
        var oView = this.getView();
        this.setModel(
          models.createJSONModel({ name: "", companyName: "", description: "" }),
          "newMap"
        );

        if (!this._pNewMapDialog) {
          this._pNewMapDialog = Fragment.load({
            id: oView.getId(),
            name: "com.sap.powermap.fragment.NewMapDialog",
            controller: this,
          }).then(function (oDialog) {
            oView.addDependent(oDialog);
            return oDialog;
          });
        }
        this._pNewMapDialog.then(function (oDialog) {
          oDialog.open();
        });
      },

      onCreateMap: function () {
        var oData = this.getModel("newMap").getData();
        if (!oData.name || !oData.companyName) {
          this.toast(this.i18n("errNameRequired"));
          return;
        }
        models
          .createMap(oData)
          .then(
            function (map) {
              this._closeNewMapDialog();
              this.toast(this.i18n("msgMapCreated"));
              this.navTo("mapView", { id: map.id });
            }.bind(this)
          )
          .catch(
            function (err) {
              this.toast(this.i18n("msgError", [err.message]));
            }.bind(this)
          );
      },

      onCloseNewMapDialog: function () {
        this._closeNewMapDialog();
      },

      _closeNewMapDialog: function () {
        if (this._pNewMapDialog) {
          this._pNewMapDialog.then(function (oDialog) {
            oDialog.close();
          });
        }
      },

      // ---- Abrir mapa ----
      onPressMapCard: function (oEvent) {
        var oCtx = oEvent
          .getSource()
          .getBindingContext("mapList");
        var sId = oCtx.getProperty("id");
        this.navTo("mapView", { id: sId });
      },

      // ---- Excluir mapa ----
      onDeleteMap: function (oEvent) {
        var oCtx = oEvent.getSource().getBindingContext("mapList");
        var sId = oCtx.getProperty("id");
        var sName = oCtx.getProperty("name");

        MessageBox.warning(this.i18n("confirmDeleteMapText", [sName]), {
          title: this.i18n("confirmDeleteMapTitle"),
          actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
          emphasizedAction: MessageBox.Action.DELETE,
          onClose: function (sAction) {
            if (sAction !== MessageBox.Action.DELETE) return;
            models
              .deleteMap(sId)
              .then(
                function () {
                  this._loadMaps();
                }.bind(this)
              )
              .catch(
                function (err) {
                  this.toast(this.i18n("msgError", [err.message]));
                }.bind(this)
              );
          }.bind(this),
        });
      },
    });
  }
);

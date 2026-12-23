sap.ui.define(
  [
    "com/sap/powermap/controller/BaseController",
    "com/sap/powermap/model/models",
    "com/sap/powermap/control/OrgChart",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
  ],
  function (BaseController, models, OrgChart, Fragment, MessageBox) {
    "use strict";

    var EMPTY_PERSON = {
      name: "",
      role: "",
      company: "",
      email: "",
      phone: "",
      linkedinUrl: "",
      photoUrl: "",
      notes: "",
      status: "neutral",
      profileType: "facts",
      contactQuality: "no_contact",
    };

    return BaseController.extend("com.sap.powermap.controller.Map", {
      onInit: function () {
        this.setModel(
          models.createJSONModel({ id: null, name: "", people: [], busy: false }),
          "mapModel"
        );
        this._orgChart = null;
        this._pendingParentId = null;
        this._addParentChildId = null;
        this._dialogMode = "add";
        this._allPeople = [];

        this.getRouter()
          .getRoute("mapView")
          .attachPatternMatched(this._onRouteMatched, this);
      },

      _onRouteMatched: function (oEvent) {
        var sId = oEvent.getParameter("arguments").id;
        this._mapId = sId;
        this._loadMap();
      },

      _loadMap: function () {
        var oModel = this.getModel("mapModel");
        oModel.setProperty("/busy", true);
        models
          .fetchMap(this._mapId)
          .then(
            function (map) {
              this._allPeople = map.people || [];
              oModel.setData(Object.assign({ busy: false }, map));
              // limpa busca ao recarregar
              var oSearch = this.byId("mapSearch");
              if (oSearch) oSearch.setValue("");
              this._renderChart();
            }.bind(this)
          )
          .catch(
            function (err) {
              oModel.setProperty("/busy", false);
              this.toast(this.i18n("msgError", [err.message]));
            }.bind(this)
          );
      },

      onAfterRendering: function () {
        this._renderChart();
      },

      _renderChart: function () {
        var oData = this.getModel("mapModel").getData();
        var oDom = document.getElementById("powermap-canvas");
        if (!oDom) return;

        if (!this._orgChart) {
          this._orgChart = new OrgChart();
          this._orgChart.setEmptyTexts({
            title: this.i18n("emptyMapTitle"),
            text: this.i18n("emptyMapText"),
            button: this.i18n("addFirstPerson"),
          });
          this._orgChart.attachNodeClick(this.onEditPerson, this);
          this._orgChart.attachAddChild(this.onAddChild, this);
          this._orgChart.attachAddParent(this.onAddParent, this);
          this._orgChart.attachRemoveNode(this.onRemovePerson, this);
          this._orgChart.attachAttributeChange(this.onAttributeChange, this);
          this._orgChart.placeAt("powermap-canvas");
        }
        this._orgChart.setPeople(oData.people || []);
      },

      // ========== Export PNG ==========

      onExportPng: function () {
        var canvas = document.querySelector(".powermap-canvas");
        if (!canvas || !window.html2canvas) {
          this.toast("html2canvas não disponível");
          return;
        }
        window.html2canvas(canvas, { useCORS: true, scale: 2 }).then(function (c) {
          var a = document.createElement("a");
          a.download = "powermap.png";
          a.href = c.toDataURL("image/png");
          a.click();
        });
      },

      // ========== Busca / Filtro ==========

      onSearch: function (oEvent) {
        var q = (
          oEvent.getParameter("query") ||
          oEvent.getParameter("newValue") ||
          ""
        )
          .toLowerCase()
          .trim();
        var source = this._allPeople || [];
        var filtered = q
          ? source.filter(function (p) {
              return (p.name + " " + p.role + " " + p.company)
                .toLowerCase()
                .includes(q);
            })
          : source;
        if (this._orgChart) this._orgChart.setPeople(filtered);
      },

      // ========== Ações de pessoas ==========

      onEditPerson: function (oEvent) {
        var sId = oEvent.getParameter("personId");
        var person = (this.getModel("mapModel").getProperty("/people") || []).find(
          function (p) {
            return p.id === sId;
          }
        );
        if (!person) return;
        this._dialogMode = "edit";
        this._editingId = sId;
        this._pendingParentId = null;
        this._addParentChildId = null;
        this._openPersonDialog(Object.assign({}, EMPTY_PERSON, person));
      },

      onAddChild: function (oEvent) {
        this._dialogMode = "add";
        this._editingId = null;
        this._pendingParentId = oEvent.getParameter("parentId") || null;
        this._addParentChildId = null;
        this._openPersonDialog(Object.assign({}, EMPTY_PERSON));
      },

      onAddParent: function (oEvent) {
        var sChildId = oEvent.getParameter("childId");
        var child = (this.getModel("mapModel").getProperty("/people") || []).find(
          function (p) {
            return p.id === sChildId;
          }
        );
        this._dialogMode = "add";
        this._editingId = null;
        this._pendingParentId = child ? child.parentId : null;
        this._addParentChildId = sChildId;
        this._openPersonDialog(Object.assign({}, EMPTY_PERSON));
      },

      _openPersonDialog: function (oPersonData) {
        var oView = this.getView();
        this.setModel(models.createJSONModel(oPersonData), "dialogModel");

        if (!this._pPersonDialog) {
          this._pPersonDialog = Fragment.load({
            id: oView.getId(),
            name: "com.sap.powermap.fragment.PersonDialog",
            controller: this,
          }).then(function (oDialog) {
            oView.addDependent(oDialog);
            return oDialog;
          });
        }
        this._pPersonDialog.then(
          function (oDialog) {
            var sTitleKey =
              this._dialogMode === "edit" ? "editPerson" : "addPerson";
            oDialog.setTitle(this.i18n(sTitleKey));
            // reset foto toggle para URL
            var sViewId = oView.getId();
            var oUrlInput = sap.ui.core.Fragment.byId(sViewId, "photoUrlInput");
            var oFileUploader = sap.ui.core.Fragment.byId(sViewId, "photoFileUploader");
            var oModeBtn = sap.ui.core.Fragment.byId(sViewId, "photoModeBtn");
            if (oModeBtn) oModeBtn.setSelectedKey("url");
            if (oUrlInput) oUrlInput.setVisible(true);
            if (oFileUploader) oFileUploader.setVisible(false);
            oDialog.open();
          }.bind(this)
        );
      },

      // ========== Toggle foto URL / Upload ==========

      onPhotoModeChange: function (oEvent) {
        var sMode = oEvent.getParameter("item").getKey();
        var sViewId = this.getView().getId();
        var oUrlInput = sap.ui.core.Fragment.byId(sViewId, "photoUrlInput");
        var oFileUploader = sap.ui.core.Fragment.byId(sViewId, "photoFileUploader");
        if (oUrlInput) oUrlInput.setVisible(sMode === "url");
        if (oFileUploader) oFileUploader.setVisible(sMode === "upload");
        // limpa campo de foto ao trocar modo
        this.getModel("dialogModel").setProperty("/photoUrl", "");
      },

      onPhotoFileChange: function (oEvent) {
        var files = oEvent.getParameter("files");
        if (!files || !files[0]) return;
        var reader = new FileReader();
        reader.onload = function (e) {
          this.getModel("dialogModel").setProperty("/photoUrl", e.target.result);
        }.bind(this);
        reader.readAsDataURL(files[0]);
      },

      onPhotoTypeError: function () {
        this.toast("Tipo de arquivo não suportado. Use JPG, PNG, GIF ou WEBP.");
      },

      // ========== Save / Remove ==========

      onSavePerson: function () {
        var oData = this.getModel("dialogModel").getData();
        if (!oData.name || !oData.role) {
          this.toast(this.i18n("errNameRequired"));
          return;
        }

        var pSave;
        if (this._dialogMode === "edit") {
          pSave = models.updatePerson(this._editingId, oData);
        } else {
          var payload = Object.assign({}, oData, {
            parentId: this._pendingParentId,
          });
          pSave = models.createPerson(this._mapId, payload).then(
            function (newPerson) {
              if (this._addParentChildId) {
                return models
                  .updatePerson(this._addParentChildId, {
                    parentId: newPerson.id,
                  })
                  .then(function () {
                    return newPerson;
                  });
              }
              return newPerson;
            }.bind(this)
          );
        }

        pSave
          .then(
            function () {
              this._closePersonDialog();
              this.toast(this.i18n("msgPersonSaved"));
              this._loadMap();
            }.bind(this)
          )
          .catch(
            function (err) {
              this.toast(this.i18n("msgError", [err.message]));
            }.bind(this)
          );
      },

      onRemovePerson: function (oEvent) {
        var sId = oEvent.getParameter("personId");
        MessageBox.warning(this.i18n("confirmDeletePersonText"), {
          title: this.i18n("confirmDeletePersonTitle"),
          actions: [MessageBox.Action.DELETE, MessageBox.Action.CANCEL],
          emphasizedAction: MessageBox.Action.DELETE,
          onClose: function (sAction) {
            if (sAction !== MessageBox.Action.DELETE) return;
            models
              .deletePerson(sId)
              .then(
                function () {
                  this.toast(this.i18n("msgPersonRemoved"));
                  this._loadMap();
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

      onAttributeChange: function (oEvent) {
        var sId = oEvent.getParameter("personId");
        var sAttr = oEvent.getParameter("attribute");
        var sValue = oEvent.getParameter("value");

        var aPeople = this.getModel("mapModel").getProperty("/people") || [];
        var person = aPeople.find(function (p) {
          return p.id === sId;
        });
        if (person) person[sAttr] = sValue;

        models.patchAttribute(sId, sAttr, sValue).catch(
          function (err) {
            this.toast(this.i18n("msgError", [err.message]));
            this._loadMap();
          }.bind(this)
        );
      },

      onClosePersonDialog: function () {
        this._closePersonDialog();
      },

      _closePersonDialog: function () {
        if (this._pPersonDialog) {
          this._pPersonDialog.then(function (oDialog) {
            oDialog.close();
          });
        }
      },

      onNavBackHome: function () {
        this.navTo("home");
      },

      onExit: function () {
        if (this._orgChart) {
          this._orgChart.destroy();
          this._orgChart = null;
        }
      },
    });
  }
);

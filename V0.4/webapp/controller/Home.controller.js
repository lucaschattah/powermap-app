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

      // formatter: mini thumbnail HTML (avatar cluster + status bar)
      formatMapThumbnail: function (topPeople, statusCounts) {
        var STATUS_COLORS = {
          mentor: "#107e3e", friend: "#0a6ed1", neutral: "#5f738c",
          opponent: "#e9730c", enemy: "#bb0000",
        };
        var STATUS_ORDER = ["mentor", "friend", "neutral", "opponent", "enemy"];

        function esc(s) {
          return String(s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;")
            .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        }

        // Avatar cluster (up to 5)
        var avatarHtml = "";
        var people = Array.isArray(topPeople) ? topPeople : [];
        if (people.length) {
          people.slice(0, 5).forEach(function (p, i) {
            var parts = (p.name || "").trim().split(/\s+/);
            var initials = parts.length >= 2
              ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
              : ((parts[0] || "?")[0] || "?").toUpperCase();
            var color = STATUS_COLORS[p.status] || STATUS_COLORS.neutral;
            var left = i * 24;
            if (p.photoUrl) {
              avatarHtml +=
                '<img class="pm-home-av" src="' + esc(p.photoUrl) + '"' +
                ' alt="' + esc(initials) + '"' +
                ' style="left:' + left + "px;border-color:" + color + '">';
            } else {
              avatarHtml +=
                '<div class="pm-home-av" style="left:' + left + "px;background:" + color + '">' +
                esc(initials) + "</div>";
            }
          });
        } else {
          // Single "+" empty-state avatar — intentional, not broken
          avatarHtml =
            '<div class="pm-home-av pm-home-av--empty" style="left:48px">+</div>';
        }

        // Status bar
        var counts = (statusCounts && typeof statusCounts === "object") ? statusCounts : {};
        var total = STATUS_ORDER.reduce(function (s, k) { return s + (counts[k] || 0); }, 0);
        var barHtml = "";
        if (total > 0) {
          STATUS_ORDER.forEach(function (status) {
            var n = counts[status] || 0;
            if (!n) return;
            var pct = (n / total * 100).toFixed(1);
            barHtml +=
              '<div class="pm-home-bar-seg pm-home-bar-seg--' + status +
              '" style="width:' + pct + '%"></div>';
          });
        }

        return (
          '<div class="pm-home-thumb">' +
          '<div class="pm-home-av-cluster">' + avatarHtml + "</div>" +
          '<div class="pm-home-bar">' +
            (barHtml || '<div class="pm-home-bar-seg pm-home-bar-seg--empty" style="width:100%"></div>') +
          "</div>" +
          "</div>"
        );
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

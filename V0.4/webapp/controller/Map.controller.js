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
      contactQuality2: null,
    };

    function esc(s) {
      return String(s == null ? "" : s)
        .replace(/&/g, "&amp;").replace(/</g, "&lt;")
        .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    }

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
        this._zoom = 1;
        this._panX = 0;
        this._panY = 0;
        this._sidebarPersonId = null;

        // Escape closes sidebar
        this._onKeyDown = function (ev) {
          if (ev.key === "Escape") this._closeSidebar();
        }.bind(this);
        document.addEventListener("keydown", this._onKeyDown);

        this.getRouter()
          .getRoute("mapView")
          .attachPatternMatched(this._onRouteMatched, this);
      },

      _onRouteMatched: function (oEvent) {
        var sId = oEvent.getParameter("arguments").id;
        this._mapId = sId;
        this._zoom = 1;
        this._panX = 0;
        this._panY = 0;
        this._closeSidebar();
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
        var oDom = document.getElementById("pm-orgchart-container");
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
          this._orgChart.placeAt("pm-orgchart-container");
        }
        this._orgChart.setPeople(oData.people || []);
        this._initCanvas();
        // Auto-center the tree if it fits in the canvas (only on initial load)
        if (this._zoom === 1 && this._panX === 0 && this._panY === 0) {
          var that = this;
          setTimeout(function () { that._centerTree(); }, 50);
        }
      },

      _centerTree: function () {
        var oCanvas = document.getElementById("powermap-canvas");
        var oScroll = document.querySelector(".powermap-scroll");
        if (!oCanvas || !oScroll) return;
        var contentW = parseFloat(oScroll.style.width)  || 0;
        var contentH = parseFloat(oScroll.style.height) || 0;
        var canvasW  = oCanvas.clientWidth;
        var canvasH  = oCanvas.clientHeight;
        if (!contentW || !contentH) return;

        // Auto-fit: scale so entire tree is visible on load, never zoom in beyond 100%
        var pad    = 48;
        var scaleW = (canvasW - pad * 2) / contentW;
        var scaleH = (canvasH - pad * 2) / contentH;
        var scale  = Math.min(scaleW, scaleH, 1);
        scale = Math.max(0.2, scale);

        this._zoom = scale;
        this._panX = Math.round((canvasW - contentW * scale) / 2);
        this._panY = (contentH * scale < canvasH)
          ? Math.round((canvasH - contentH * scale) / 2)
          : pad;
        this._applyTransform();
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
        this._showSidebar(person);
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

      // ========== Sidebar de detalhes ==========

      _showSidebar: function (person) {
        var oCanvas = document.getElementById("powermap-canvas");
        if (!oCanvas) return;
        this._sidebarPersonId = person.id;
        var sidebar = oCanvas.querySelector(".pm-sidebar");
        if (!sidebar) {
          sidebar = document.createElement("div");
          sidebar.className = "pm-sidebar";
          sidebar.setAttribute("role", "complementary");
          sidebar.setAttribute("aria-label", "Detalhes da pessoa");
          oCanvas.appendChild(sidebar);
        }
        sidebar.innerHTML = this._buildSidebarHtml(person);
        var that = this;
        sidebar.querySelector(".pm-sidebar__close").addEventListener("click", function () {
          that._closeSidebar();
        });
        sidebar.querySelector(".pm-sidebar__edit-btn").addEventListener("click", function () {
          that._closeSidebar();
          that._dialogMode = "edit";
          that._editingId = person.id;
          that._pendingParentId = null;
          that._addParentChildId = null;
          that._openPersonDialog(Object.assign({}, EMPTY_PERSON, person));
        });
        requestAnimationFrame(function () {
          sidebar.classList.add("is-open");
          // Move focus into sidebar for keyboard accessibility
          var closeBtn = sidebar.querySelector(".pm-sidebar__close");
          if (closeBtn) closeBtn.focus();
        });
      },

      _closeSidebar: function () {
        var sidebar = document.querySelector(".pm-sidebar");
        if (!sidebar || !sidebar.classList.contains("is-open")) return;
        sidebar.classList.remove("is-open");
        // Return focus to the card that triggered the sidebar
        if (this._sidebarPersonId) {
          var card = document.querySelector('.person-card[data-id="' + this._sidebarPersonId + '"]');
          if (card) card.focus();
          this._sidebarPersonId = null;
        }
      },

      _buildSidebarHtml: function (person) {
        var status   = person.status          || "neutral";
        var profile  = person.profileType     || "facts";
        var contact  = person.contactQuality  || "no_contact";
        var contact2 = person.contactQuality2 || null;

        var STATUS_COLORS = {
          mentor: "#107e3e", friend: "#0070f2", neutral: "#5f738c",
          opponent: "#e9730c", enemy: "#bb0000",
        };
        var color = STATUS_COLORS[status] || STATUS_COLORS.neutral;

        var avatarHtml;
        if (person.photoUrl) {
          avatarHtml =
            '<img class="pm-sidebar__avatar" src="' + esc(person.photoUrl) + '"' +
            ' alt="' + esc(person.name) + '">';
        } else {
          var parts = (person.name || "").trim().split(/\s+/);
          var initials = parts.length >= 2
            ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
            : ((parts[0] || "?")[0] || "?").toUpperCase();
          avatarHtml =
            '<div class="pm-sidebar__avatar-initials" style="background:' + color + '">' +
            esc(initials) + "</div>";
        }

        var chipStatus =
          '<span class="pm-sidebar__chip" style="color:' + color + ';border-color:' + color + '">' +
          esc(models.STATUS_ICONS[status] || "→") + " " +
          esc(models.STATUS_LABELS[status] || status) + "</span>";
        var chipProfile =
          '<span class="pm-sidebar__chip" style="color:var(--sapTextColor,#1d2d3e);border-color:var(--sapGroup_ContentBorderColor,#d9d9d9)">' +
          esc(models.PROFILE_ICONS[profile] || "+") + " " +
          esc(models.PROFILE_LABELS[profile] || profile) + "</span>";
        var chipContact =
          '<span class="pm-sidebar__chip" style="color:var(--sapTextColor,#1d2d3e);border-color:var(--sapGroup_ContentBorderColor,#d9d9d9)">' +
          esc(models.CONTACT_ICONS[contact] || "0") + " " +
          esc(models.CONTACT_LABELS[contact] || contact) + "</span>";
        var chipContact2 = contact2
          ? '<span class="pm-sidebar__chip" style="color:var(--sapTextColor,#1d2d3e);border-color:var(--sapGroup_ContentBorderColor,#d9d9d9)">' +
            esc(models.CONTACT_ICONS[contact2] || "0") + " " +
            esc(models.CONTACT_LABELS[contact2] || contact2) + "</span>"
          : "";

        var contactRows = "";
        if (person.email) {
          contactRows +=
            '<div class="pm-sidebar__contact-row">' +
            '<span class="pm-sidebar__contact-icon">✉</span>' +
            "<span>" + esc(person.email) + "</span></div>";
        }
        if (person.phone) {
          contactRows +=
            '<div class="pm-sidebar__contact-row">' +
            '<span class="pm-sidebar__contact-icon">☏</span>' +
            "<span>" + esc(person.phone) + "</span></div>";
        }
        if (person.linkedinUrl) {
          contactRows +=
            '<div class="pm-sidebar__contact-row">' +
            '<span class="pm-sidebar__contact-icon">in</span>' +
            "<span>" + esc(person.linkedinUrl) + "</span></div>";
        }

        var notesHtml = person.notes
          ? "<div>" +
              '<div class="pm-sidebar__section-label">Notas</div>' +
              '<div class="pm-sidebar__notes">' + esc(person.notes) + "</div>" +
            "</div>"
          : "";

        return (
          '<div class="pm-sidebar__header" style="border-top:3px solid ' + color + '">' +
            avatarHtml +
            '<div class="pm-sidebar__name-block">' +
              '<div class="pm-sidebar__name">' + esc(person.name) + "</div>" +
              '<div class="pm-sidebar__role">' + esc(person.role) +
                (person.company ? " · " + esc(person.company) : "") +
              "</div>" +
            "</div>" +
            '<button class="pm-sidebar__close" aria-label="Fechar painel">✕</button>' +
          "</div>" +
          '<div class="pm-sidebar__body">' +
            '<div class="pm-sidebar__chips">' + chipStatus + chipProfile + chipContact + chipContact2 + "</div>" +
            (contactRows ? "<div>" + contactRows + "</div>" : "") +
            notesHtml +
          "</div>" +
          '<div class="pm-sidebar__footer">' +
            '<button class="pm-sidebar__edit-btn">Editar</button>' +
          "</div>"
        );
      },

      onNavBackHome: function () {
        this.navTo("home");
      },

      onExit: function () {
        if (this._orgChart) {
          this._orgChart.destroy();
          this._orgChart = null;
        }
        if (this._onKeyDown) {
          document.removeEventListener("keydown", this._onKeyDown);
        }
      },

      // ========== Zoom / Pan ==========

      _applyTransform: function () {
        var oScroll = document.querySelector(".powermap-scroll");
        if (!oScroll) return;
        oScroll.style.transform =
          "translate(" + this._panX + "px," + this._panY + "px) scale(" + this._zoom + ")";
        oScroll.style.transformOrigin = "0 0";
        var label = document.querySelector(".pm-zoom-label");
        if (label) label.textContent = Math.round(this._zoom * 100) + "%";
      },

      _zoomAt: function (cx, cy, factor) {
        var newZoom = Math.max(0.2, Math.min(3, this._zoom * factor));
        var wx = (cx - this._panX) / this._zoom;
        var wy = (cy - this._panY) / this._zoom;
        this._panX = cx - wx * newZoom;
        this._panY = cy - wy * newZoom;
        this._zoom = newZoom;
        this._applyTransform();
      },

      _initCanvas: function () {
        var oCanvas = document.getElementById("powermap-canvas");
        if (!oCanvas) return;
        if (oCanvas.querySelector(".pm-zoom-controls")) return;  // already initialized for this canvas
        var that = this;

        // Floating zoom controls
        var zc = document.createElement("div");
        zc.className = "pm-zoom-controls";
        zc.innerHTML =
          '<button class="pm-zoom-btn" data-action="zoom-in" title="Ampliar (Ctrl+roda)" aria-label="Ampliar">+</button>' +
          '<span class="pm-zoom-label">100%</span>' +
          '<button class="pm-zoom-btn" data-action="zoom-out" title="Reduzir" aria-label="Reduzir">−</button>' +
          '<button class="pm-zoom-btn" data-action="zoom-reset" title="Resetar" aria-label="Resetar zoom">⊙</button>';
        oCanvas.appendChild(zc);

        // Legend — bottom-right corner
        var legend = document.createElement('div');
        legend.className = 'pm-legend';
        legend.setAttribute('aria-label', 'Legenda');
        legend.innerHTML =
          '<div class="pm-legend__box">' +
            '<div class="pm-legend__title">STATUS</div>' +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">↑</span><span>Mentor</span></div>'    +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">↗</span><span>Aliado</span></div>'    +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">→</span><span>Neutro</span></div>'    +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">↘</span><span>Opõe</span></div>'      +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">↓</span><span>Inimigo</span></div>'   +
          '</div>' +
          '<div class="pm-legend__box">' +
            '<div class="pm-legend__title">PERFIL</div>' +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">+</span><span>Fatos</span></div>'     +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">@</span><span>Emoção</span></div>'    +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">=</span><span>Resultados</span></div>'+
            '<div class="pm-legend__row"><span class="pm-legend__symbol">!</span><span>Ação</span></div>'      +
          '</div>' +
          '<div class="pm-legend__box">' +
            '<div class="pm-legend__title">CONTATO</div>' +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">✕</span><span>Ótimo</span></div>'     +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">%</span><span>Melhorar</span></div>'  +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">#</span><span>Algum</span></div>'     +
            '<div class="pm-legend__row"><span class="pm-legend__symbol">0</span><span>Nenhum</span></div>'    +
          '</div>';
        oCanvas.appendChild(legend);

        zc.addEventListener("click", function (ev) {
          var btn = ev.target.closest("[data-action]");
          if (!btn) return;
          ev.stopPropagation();
          var action = btn.getAttribute("data-action");
          var cx = oCanvas.clientWidth / 2;
          var cy = oCanvas.clientHeight / 2;
          if (action === "zoom-in")    that._zoomAt(cx, cy, 1.25);
          if (action === "zoom-out")   that._zoomAt(cx, cy, 0.8);
          if (action === "zoom-reset") { that._zoom = 1; that._panX = 0; that._panY = 0; that._applyTransform(); }
        });

        // Ctrl+Wheel → zoom toward cursor
        oCanvas.addEventListener("wheel", function (ev) {
          if (!ev.ctrlKey) return;
          ev.preventDefault();
          var rect = oCanvas.getBoundingClientRect();
          that._zoomAt(
            ev.clientX - rect.left,
            ev.clientY - rect.top,
            ev.deltaY > 0 ? 0.9 : 1.1
          );
        }, { passive: false });

        // Drag to pan
        oCanvas.addEventListener("mousedown", function (ev) {
          if (ev.target.closest(".person-card") || ev.target.closest(".pm-zoom-controls") || ev.target.closest(".pm-sidebar")) return;
          if (ev.button !== 0) return;
          ev.preventDefault();
          var startX    = ev.clientX, startY    = ev.clientY;
          var startPanX = that._panX, startPanY = that._panY;
          oCanvas.classList.add("is-panning");

          function onMove(ev) {
            that._panX = startPanX + (ev.clientX - startX);
            that._panY = startPanY + (ev.clientY - startY);
            that._applyTransform();
          }
          function onUp() {
            oCanvas.classList.remove("is-panning");
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", onUp);
          }
          document.addEventListener("mousemove", onMove);
          document.addEventListener("mouseup", onUp);
        });
      },
    });
  }
);

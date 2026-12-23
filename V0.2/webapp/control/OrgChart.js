sap.ui.define(
  ["sap/ui/core/Control", "com/sap/powermap/model/models"],
  function (Control, models) {
    "use strict";

    // Layout
    var NODE_WIDTH = 240;
    var NODE_HEIGHT = 170; // altura aproximada do card
    var H_GAP = 40;
    var LEVEL_HEIGHT = 220;
    var MARGIN_TOP = 50;
    var MARGIN_LEFT = 40;

    function esc(s) {
      if (s === null || s === undefined) return "";
      return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    var PLACEHOLDER =
      "data:image/svg+xml," +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56'>" +
          "<rect width='56' height='56' rx='28' fill='#cdd5e0'/>" +
          "<circle cx='28' cy='22' r='10' fill='#ffffff'/>" +
          "<path d='M10 50c0-10 8-16 18-16s18 6 18 16' fill='#ffffff'/></svg>"
      ).replace(/'/g, "%27"); // garante que ' não quebre o onerror inline

    return Control.extend("com.sap.powermap.control.OrgChart", {
      metadata: {
        properties: {
          people: { type: "object", defaultValue: [] },
        },
        events: {
          nodeClick: { parameters: { personId: { type: "string" } } },
          addChild: { parameters: { parentId: { type: "string" } } },
          addParent: { parameters: { childId: { type: "string" } } },
          removeNode: { parameters: { personId: { type: "string" } } },
          attributeChange: {
            parameters: {
              personId: { type: "string" },
              attribute: { type: "string" },
              value: { type: "string" },
            },
          },
        },
      },

      init: function () {
        this._emptyTexts = {
          title: "Mapa vazio",
          text: "Adicione a primeira pessoa.",
          button: "Adicionar pessoa",
        };
      },

      setEmptyTexts: function (o) {
        this._emptyTexts = Object.assign(this._emptyTexts || {}, o);
        return this;
      },

      // setter manual para forçar re-render (property type object não dispara invalidate confiável)
      setPeople: function (aPeople) {
        this.setProperty("people", aPeople || [], true);
        if (this.getDomRef()) this._render();
        return this;
      },

      renderer: {
        apiVersion: 2,
        render: function (oRM, oControl) {
          oRM.openStart("div", oControl);
          oRM.class("powermap-scroll");
          oRM.openEnd();
          oRM.close("div");
        },
      },

      onAfterRendering: function () {
        this._render();
        if (!this._bEventsAttached) {
          this._attachEvents(this.getDomRef());
          this._bEventsAttached = true;
        }
      },

      // ========= Árvore =========
      _buildForest: function (aPeople) {
        var mById = {};
        aPeople.forEach(function (p) {
          mById[p.id] = Object.assign({}, p, { children: [] });
        });
        var roots = [];
        aPeople.forEach(function (p) {
          var node = mById[p.id];
          if (p.parentId && mById[p.parentId]) {
            mById[p.parentId].children.push(node);
          } else {
            roots.push(node);
          }
        });
        // ordena filhos por sortOrder
        Object.keys(mById).forEach(function (id) {
          mById[id].children.sort(function (a, b) {
            return (a.sortOrder || 0) - (b.sortOrder || 0);
          });
        });
        roots.sort(function (a, b) {
          return (a.sortOrder || 0) - (b.sortOrder || 0);
        });
        return roots;
      },

      // Layout tipo Reingold-Tilford simplificado:
      // 1ª passada atribui x às folhas sequencialmente; pais centralizam sobre filhos.
      _calculateLayout: function (roots) {
        var positions = {};
        var slot = { x: 0 };

        function place(node, depth) {
          var y = MARGIN_TOP + depth * LEVEL_HEIGHT;
          if (!node.children || node.children.length === 0) {
            var x = MARGIN_LEFT + slot.x * (NODE_WIDTH + H_GAP);
            positions[node.id] = { x: x, y: y };
            slot.x += 1;
            return x;
          }
          var childXs = node.children.map(function (c) {
            return place(c, depth + 1);
          });
          var minX = childXs[0];
          var maxX = childXs[childXs.length - 1];
          var cx = (minX + maxX) / 2;
          positions[node.id] = { x: cx, y: y };
          return cx;
        }

        // múltiplas raízes lado a lado
        roots.forEach(function (r) {
          place(r, 0);
          slot.x += 1; // espaço entre árvores
        });

        return positions;
      },

      // ========= Render =========
      _render: function () {
        var oDom = this.getDomRef();
        if (!oDom) return;
        var aPeople = this.getProperty("people") || [];

        if (!aPeople.length) {
          oDom.innerHTML = this._renderEmpty();
          return;
        }

        var roots = this._buildForest(aPeople);
        var positions = this._calculateLayout(roots);

        // dimensões do scroll
        var maxX = 0;
        var maxY = 0;
        Object.keys(positions).forEach(function (id) {
          maxX = Math.max(maxX, positions[id].x + NODE_WIDTH);
          maxY = Math.max(maxY, positions[id].y + NODE_HEIGHT);
        });
        var W = maxX + MARGIN_LEFT;
        var H = maxY + MARGIN_TOP;

        var html = this._renderSvg(aPeople, positions, W, H);
        aPeople.forEach(
          function (p) {
            html += this._renderCard(p, positions[p.id]);
          }.bind(this)
        );

        oDom.style.width = W + "px";
        oDom.style.height = H + "px";
        oDom.innerHTML = html;
      },

      _renderEmpty: function () {
        var t = this._emptyTexts;
        return (
          '<div class="powermap-empty">' +
          '<div class="powermap-empty__title">' +
          esc(t.title) +
          "</div>" +
          '<div class="powermap-empty__text">' +
          esc(t.text) +
          "</div>" +
          '<button class="action-btn add-child" data-parent="" ' +
          'style="width:auto;height:auto;border-radius:18px;padding:8px 16px;font-size:13px;font-weight:bold;">+ ' +
          esc(t.button) +
          "</button>" +
          "</div>"
        );
      },

      _renderSvg: function (aPeople, positions, W, H) {
        var lines = "";
        aPeople.forEach(function (p) {
          if (!p.parentId || !positions[p.parentId]) return;
          var pp = positions[p.parentId];
          var cp = positions[p.id];
          var x1 = pp.x + NODE_WIDTH / 2;
          var y1 = pp.y + NODE_HEIGHT - 20;
          var x2 = cp.x + NODE_WIDTH / 2;
          var y2 = cp.y;
          var midY = (y1 + y2) / 2;
          // curva "S" — control points horizontais garantem curvatura mesmo em cadeias verticais
          var cpOffset = Math.max(Math.abs(x2 - x1) * 0.5, 30);
          lines +=
            '<path d="M' +
            x1 +
            "," +
            y1 +
            " C" +
            x1 +
            "," +
            (y1 + cpOffset) +
            " " +
            x2 +
            "," +
            (y2 - cpOffset) +
            " " +
            x2 +
            "," +
            y2 +
            '"/>';
        });
        return (
          '<svg class="powermap-svg" width="' +
          W +
          '" height="' +
          H +
          '">' +
          lines +
          "</svg>"
        );
      },

      _renderCard: function (person, pos) {
        if (!pos) return "";
        var photo = person.photoUrl ? esc(person.photoUrl) : PLACEHOLDER;
        // se o card está nos primeiros 50px, ações ficam abaixo
        var actionsClass = pos.y < 50 ? " actions-below" : "";

        var email = person.email
          ? '<div class="person-card__contact-row">' +
            '<span class="person-card__contact-icon">✉</span>' +
            esc(person.email) +
            "</div>"
          : "";
        var linkedin = person.linkedinUrl
          ? '<div class="person-card__contact-row">' +
            '<span class="person-card__contact-icon">in</span>' +
            esc(person.linkedinUrl) +
            "</div>"
          : "";
        var contactsBlock =
          email || linkedin
            ? '<div class="person-card__contacts">' + email + linkedin + "</div>"
            : "";

        var noteIndicator = person.notes
          ? '<div class="person-card__note-indicator" title="' +
            esc(person.notes) +
            '">📝</div>'
          : "";

        var status = person.status || "neutral";
        var profile = person.profileType || "facts";
        var contact = person.contactQuality || "no_contact";

        return (
          '<div class="person-card' + actionsClass + '" data-id="' +
          esc(person.id) +
          '" style="left:' +
          pos.x +
          "px;top:" +
          pos.y +
          'px">' +
          '<div class="person-card__actions">' +
          '<button class="action-btn add-parent" title="Adicionar acima">↑</button>' +
          '<button class="action-btn add-child" title="Adicionar abaixo">+</button>' +
          '<button class="action-btn remove" title="Remover">×</button>' +
          "</div>" +
          '<div class="person-card__header">' +
          '<img class="person-card__photo" src="' +
          photo +
          '" onerror="this.src=\'' +
          PLACEHOLDER +
          "'\" />" +
          '<div class="person-card__info">' +
          '<div class="person-card__name">' +
          esc(person.name) +
          "</div>" +
          '<div class="person-card__role">' +
          esc(person.role) +
          "</div>" +
          '<div class="person-card__company">' +
          esc(person.company) +
          "</div>" +
          "</div>" +
          "</div>" +
          contactsBlock +
          noteIndicator +
          '<div class="person-card__attribute-bar">' +
          '<button class="attr-btn attr-status attr-status-' +
          esc(status) +
          '" data-attr="status" data-val="' +
          esc(status) +
          '" title="Status">' +
          models.STATUS_ICONS[status] +
          "</button>" +
          '<button class="attr-btn attr-profile" data-attr="profileType" data-val="' +
          esc(profile) +
          '" title="Perfil">' +
          models.PROFILE_ICONS[profile] +
          "</button>" +
          '<button class="attr-btn attr-contact" data-attr="contactQuality" data-val="' +
          esc(contact) +
          '" title="Contato">' +
          models.CONTACT_ICONS[contact] +
          "</button>" +
          "</div>" +
          "</div>"
        );
      },

      // ========= Eventos (delegação) =========
      _attachEvents: function (oDom) {
        if (!oDom) return;
        oDom.addEventListener(
          "click",
          function (ev) {
            var t = ev.target;

            // botões de ação (overlay)
            var addChild = t.closest(".add-child");
            if (addChild) {
              ev.stopPropagation();
              var card0 = t.closest(".person-card");
              var parentId = card0
                ? card0.getAttribute("data-id")
                : addChild.getAttribute("data-parent") || "";
              this.fireAddChild({ parentId: parentId || "" });
              return;
            }
            var addParent = t.closest(".add-parent");
            if (addParent) {
              ev.stopPropagation();
              var cardP = t.closest(".person-card");
              this.fireAddParent({
                childId: cardP ? cardP.getAttribute("data-id") : "",
              });
              return;
            }
            var remove = t.closest(".remove");
            if (remove) {
              ev.stopPropagation();
              var cardR = t.closest(".person-card");
              this.fireRemoveNode({
                personId: cardR ? cardR.getAttribute("data-id") : "",
              });
              return;
            }

            // botão de atributo → cicla enum
            var attrBtn = t.closest(".attr-btn");
            if (attrBtn) {
              ev.stopPropagation();
              var cardA = t.closest(".person-card");
              if (!cardA) return;
              var personId = cardA.getAttribute("data-id");
              var attribute = attrBtn.getAttribute("data-attr");
              var current = attrBtn.getAttribute("data-val");
              var next = models.nextEnumValue(attribute, current);
              this._updateAttrButtonDom(attrBtn, attribute, next);
              this.fireAttributeChange({
                personId: personId,
                attribute: attribute,
                value: next,
              });
              return;
            }

            // clique no card (fora de botões) → nodeClick
            var card = t.closest(".person-card");
            if (card) {
              this.fireNodeClick({ personId: card.getAttribute("data-id") });
            }
          }.bind(this)
        );
      },

      // atualiza DOM do botão de atributo sem re-render total
      _updateAttrButtonDom: function (btn, attribute, value) {
        btn.setAttribute("data-val", value);
        if (attribute === "status") {
          btn.className = "attr-btn attr-status attr-status-" + value;
          btn.textContent = models.STATUS_ICONS[value];
        } else if (attribute === "profileType") {
          btn.textContent = models.PROFILE_ICONS[value];
        } else if (attribute === "contactQuality") {
          btn.textContent = models.CONTACT_ICONS[value];
        }
      },
    });
  }
);

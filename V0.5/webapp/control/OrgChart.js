sap.ui.define(
  [
    "sap/ui/core/Control",
    "com/sap/powermap/model/models",
    "sap/ui/core/IconPool",
  ],
  function (Control, models, IconPool) {
    "use strict";

    // ===== Layout constants ==========================================
    var NODE_WIDTH   = 240;
    var NODE_HEIGHT  = 170;
    var H_GAP        = 40;
    var LEVEL_HEIGHT = 220;
    var MARGIN_TOP   = 50;
    var MARGIN_LEFT  = 40;

    // ===== Helpers ===================================================

    function esc(s) {
      if (s === null || s === undefined) return "";
      return String(s)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
    }

    function sapIconHtml(iconName, extraClass) {
      try {
        var info = IconPool.getIconInfo(iconName);
        if (info) {
          return (
            '<span class="pm-icon' + (extraClass ? " " + extraClass : "") + '"' +
            ' style="font-family:\'' + info.fontFamily + '\';"' +
            ' aria-hidden="true">' +
            info.content +
            "</span>"
          );
        }
      } catch (e) { /* fallback below */ }
      return '<span class="pm-icon" aria-hidden="true">' + (iconName || "").replace("sap-icon://", "") + "</span>";
    }

    function getInitials(name) {
      if (!name) return "?";
      var parts = String(name).trim().split(/\s+/);
      if (parts.length === 1) return parts[0][0].toUpperCase();
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }

    var INITIALS_PALETTE = [
      "#0070f2", "#107e3e", "#e9730c", "#bb0000", "#5f738c",
      "#5a1c86", "#0a6ed1", "#216869", "#c44e00", "#3d4a5c",
    ];
    function getInitialsColor(name) {
      var hash = 0;
      for (var i = 0; i < (name || "").length; i++) {
        hash = ((hash << 5) - hash + name.charCodeAt(i)) | 0;
      }
      return INITIALS_PALETTE[Math.abs(hash) % INITIALS_PALETTE.length];
    }

    var PLACEHOLDER =
      "data:image/svg+xml," +
      encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48'>" +
          "<rect width='48' height='48' rx='24' fill='#cdd5e0'/>" +
          "<circle cx='24' cy='18' r='9'  fill='#ffffff'/>" +
          "<path d='M8 44c0-9 7-14 16-14s16 5 16 14' fill='#ffffff'/></svg>"
      ).replace(/'/g, "%27");

    // xyflow Bézier algorithm — uses vertical distance for vertical handles
    // Source: github.com/xyflow/xyflow bezier-edge.ts
    function bezierOffset(distance) {
      if (distance >= 0) { return 0.5 * distance; }
      return 0.25 * 25 * Math.sqrt(-distance);
    }

    // ===== Control ==================================================
    return Control.extend("com.sap.powermap.control.OrgChart", {
      metadata: {
        properties: {
          people: { type: "object", defaultValue: [] },
        },
        events: {
          nodeClick:       { parameters: { personId:  { type: "string" } } },
          addChild:        { parameters: { parentId:  { type: "string" } } },
          addParent:       { parameters: { childId:   { type: "string" } } },
          removeNode:      { parameters: { personId:  { type: "string" } } },
          attributeChange: {
            parameters: {
              personId:  { type: "string" },
              attribute: { type: "string" },
              value:     { type: "string" },
            },
          },
          moveNode: {
            parameters: {
              personId:    { type: "string" },
              newParentId: { type: "string" },
              newIndex:    { type: "int" },
            },
          },
          moveDirection: {
            parameters: {
              personId:  { type: "string" },
              direction: { type: "string" }, // "left" | "right" (sibling order) · "up" | "down" (hierarchy level)
            },
          },
        },
      },

      init: function () {
        this._emptyTexts = {
          title: "Mapa vazio",
          text: "Adicione a primeira pessoa para começar.",
          button: "Adicionar pessoa",
        };
      },

      setEmptyTexts: function (o) {
        this._emptyTexts = Object.assign(this._emptyTexts || {}, o);
        return this;
      },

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

      // ===== Tree layout ============================================
      _buildForest: function (aPeople) {
        var mById = {};
        aPeople.forEach(function (p) {
          mById[p.id] = Object.assign({}, p, { children: [], _depth: 0 });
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
        Object.keys(mById).forEach(function (id) {
          mById[id].children.sort(function (a, b) {
            return (a.sortOrder || 0) - (b.sortOrder || 0);
          });
        });
        roots.sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });

        function setDepth(node, d) {
          node._depth = d;
          node.children.forEach(function (c) { setDepth(c, d + 1); });
        }
        roots.forEach(function (r) { setDepth(r, 0); });

        return { roots: roots, byId: mById };
      },

      _calculateLayout: function (roots) {
        var positions = {};
        var slot = { x: 0 };

        function place(node, depth) {
          var y = MARGIN_TOP + depth * LEVEL_HEIGHT;
          if (!node.children || !node.children.length) {
            var x = MARGIN_LEFT + slot.x * (NODE_WIDTH + H_GAP);
            positions[node.id] = { x: x, y: y, depth: depth };
            slot.x++;
            return x;
          }
          var childXs = node.children.map(function (c) { return place(c, depth + 1); });
          var cx = (childXs[0] + childXs[childXs.length - 1]) / 2;
          positions[node.id] = { x: cx, y: y, depth: depth };
          return cx;
        }

        roots.forEach(function (r) {
          place(r, 0);
          slot.x++; // gap between root trees
        });

        return positions;
      },

      // ===== Render =================================================
      _render: function () {
        var oDom = this.getDomRef();
        if (!oDom) return;
        var aPeople = this.getProperty("people") || [];

        // FLIP — First: capture existing card positions before teardown
        var oldPos = {};
        oDom.querySelectorAll(".person-card[data-id]").forEach(function (card) {
          oldPos[card.getAttribute("data-id")] = {
            x: parseFloat(card.style.left) || 0,
            y: parseFloat(card.style.top)  || 0,
          };
        });
        var hadCards = Object.keys(oldPos).length > 0;

        if (!aPeople.length) {
          oDom.innerHTML = this._renderEmpty();
          return;
        }

        var forest = this._buildForest(aPeople);
        var positions = this._calculateLayout(forest.roots);

        var maxX = 0, maxY = 0;
        Object.keys(positions).forEach(function (id) {
          maxX = Math.max(maxX, positions[id].x + NODE_WIDTH);
          maxY = Math.max(maxY, positions[id].y + NODE_HEIGHT);
        });
        var W = maxX + MARGIN_LEFT;
        var H = maxY + MARGIN_TOP;

        var html = this._renderSvg(aPeople, positions, W, H);
        aPeople.forEach(function (p) {
          var pos = positions[p.id];
          if (pos) html += this._renderCard(p, pos, this._getSiblingInfo(p, aPeople));
        }.bind(this));

        oDom.style.width  = W + "px";
        oDom.style.height = H + "px";
        oDom.innerHTML = html;

        // Two-pass: measure real card heights, redraw SVG with exact exit points
        var that = this;
        requestAnimationFrame(function () {
          var actualHeights = {};
          oDom.querySelectorAll(".person-card[data-id]").forEach(function (card) {
            actualHeights[card.getAttribute("data-id")] = card.offsetHeight;
          });
          that._redrawSvg(aPeople, positions, actualHeights);
        });

        // FLIP — Invert + Play: animate existing cards from old to new position
        if (!hadCards) return;
        oDom.querySelectorAll(".person-card[data-id]").forEach(function (card) {
          var id   = card.getAttribute("data-id");
          var old  = oldPos[id];
          var newP = positions[id];
          if (!old || !newP) return; // new card — keep pm-entering animation

          card.classList.remove("pm-entering");

          var dx = old.x - newP.x;
          var dy = old.y - newP.y;
          if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;

          card.style.transition = "none";
          card.style.transform  = "translate(" + dx + "px," + dy + "px)";

          requestAnimationFrame(function () {
            requestAnimationFrame(function () {
              card.style.transition = "transform 250ms cubic-bezier(0.4,0,0.2,1)";
              card.style.transform  = "";
              card.addEventListener("transitionend", function cleanup(e) {
                if (e.propertyName !== "transform") return;
                card.removeEventListener("transitionend", cleanup);
                card.style.transition = "";
              });
            });
          });
        });
      },

      _renderEmpty: function () {
        var t = this._emptyTexts;
        return (
          '<div class="powermap-empty">' +
            '<div class="powermap-empty__title">' + esc(t.title) + "</div>" +
            '<div class="powermap-empty__text">'  + esc(t.text)  + "</div>" +
            '<button class="action-btn add-child" data-parent="" ' +
              'style="width:auto;min-width:260px;height:auto;border-radius:18px;padding:8px 24px;' +
              'font-size:13px;font-weight:700;white-space:nowrap;font-family:\'72\',Arial,sans-serif;">' +
              "+ " + esc(t.button) +
            "</button>" +
          "</div>"
        );
      },

      _renderSvg: function (aPeople, positions, W, H) {
        var statusById = {};
        aPeople.forEach(function (p) { statusById[p.id] = p.status || "neutral"; });

        var lines = "";
        aPeople.forEach(function (p) {
          if (!p.parentId || !positions[p.parentId]) return;
          var parentStatus = statusById[p.parentId] || "neutral";
          var depth        = positions[p.id] ? (positions[p.id].depth || 0) : 0;
          var strokeWidth  = depth <= 1 ? 2 : 1.5;

          var pp = positions[p.parentId];
          var cp = positions[p.id];
          var x1 = pp.x + NODE_WIDTH / 2;
          var y1 = pp.y + NODE_HEIGHT;        // bottom edge of parent card
          var x2 = cp.x + NODE_WIDTH / 2;
          var y2 = cp.y;                       // top edge of child card
          var offset = bezierOffset(y2 - y1);

          lines +=
            '<path' +
            ' class="pm-edge pm-edge-' + parentStatus + '"' +
            ' data-parent-id="' + p.parentId + '"' +
            ' data-child-id="'  + p.id       + '"' +
            ' stroke-width="'   + strokeWidth + '"' +
            ' d="M' + x1 + ',' + y1 +
            ' C'    + x1 + ',' + (y1 + offset) +
            ' '     + x2 + ',' + (y2 - offset) +
            ' '     + x2 + ',' + y2 + '"/>';
        });
        return (
          '<svg class="powermap-svg" width="' + W + '" height="' + H + '">' +
          lines + "</svg>"
        );
      },

      // Second-pass SVG redraw using measured card heights — fixes the gap
      _redrawSvg: function (aPeople, positions, actualHeights) {
        var oDom = this.getDomRef();
        if (!oDom) return;
        var svg = oDom.querySelector(".powermap-svg");
        if (!svg) return;

        var statusById = {};
        aPeople.forEach(function (p) { statusById[p.id] = p.status || "neutral"; });

        var lines = "";
        aPeople.forEach(function (p) {
          if (!p.parentId || !positions[p.parentId] || !positions[p.id]) return;

          var pp           = positions[p.parentId];
          var cp           = positions[p.id];
          var parentStatus = statusById[p.parentId] || "neutral";
          var depth        = positions[p.id].depth || 0;
          var strokeWidth  = depth <= 1 ? 2 : 1.5;

          var parentHeight = actualHeights[p.parentId] || NODE_HEIGHT;

          var x1     = pp.x + NODE_WIDTH / 2;
          var y1     = pp.y + parentHeight;   // real bottom of parent card
          var x2     = cp.x + NODE_WIDTH / 2;
          var y2     = cp.y;
          var offset = bezierOffset(y2 - y1);

          lines +=
            '<path' +
            ' class="pm-edge pm-edge-' + parentStatus + '"' +
            ' data-parent-id="' + p.parentId + '"' +
            ' data-child-id="'  + p.id       + '"' +
            ' stroke-width="'   + strokeWidth + '"' +
            ' d="M' + x1 + ',' + y1 +
            ' C'    + x1 + ',' + (y1 + offset) +
            ' '     + x2 + ',' + (y2 - offset) +
            ' '     + x2 + ',' + y2 + '"/>';
        });

        svg.innerHTML = lines;
      },

      _getSiblingInfo: function (person, aPeople) {
        var parentId = person.parentId || null;
        var siblings = aPeople
          .filter(function (p) { return (p.parentId || null) === parentId; })
          .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
        var idx = siblings.findIndex(function (p) { return p.id === person.id; });
        var hasParent = !!parentId && aPeople.some(function (p) { return p.id === parentId; });
        return { isFirst: idx === 0, isLast: idx === siblings.length - 1, hasParent: hasParent };
      },

      _renderCard: function (person, pos, siblingInfo) {
        if (!pos) return "";
        siblingInfo = siblingInfo || { isFirst: true, isLast: true, hasParent: false };

        var status   = person.status          || "neutral";
        var profile  = person.profileType     || "facts";
        var contact  = person.contactQuality  || "no_contact";
        var contact2 = person.contactQuality2 || null;

        // Avatar: photo or colored initials
        var avatarHtml;
        if (person.photoUrl) {
          avatarHtml =
            '<img class="person-card__photo" src="' + esc(person.photoUrl) + '"' +
            ' onerror="this.onerror=null;this.src=\'' + PLACEHOLDER + "'\"" +
            ' alt="' + esc(person.name) + '"' +
            "/>";
        } else {
          var initials = getInitials(person.name);
          var bgColor  = getInitialsColor(person.name);
          avatarHtml =
            '<div class="person-card__initials" style="background:' + bgColor + ';"' +
            ' aria-label="' + esc(person.name) + '">' +
            esc(initials) +
            "</div>";
        }

        var emailRow = person.email
          ? '<div class="person-card__contact-row">' +
              '<span class="person-card__contact-icon">' + sapIconHtml("sap-icon://email") + "</span>" +
              '<span>' + esc(person.email) + "</span>" +
            "</div>"
          : "";
        var linkedinRow = person.linkedinUrl
          ? '<div class="person-card__contact-row">' +
              '<span class="person-card__contact-icon">in</span>' +
              '<span>' + esc(person.linkedinUrl) + "</span>" +
            "</div>"
          : "";
        var contactsBlock = (emailRow || linkedinRow)
          ? '<div class="person-card__contacts">' + emailRow + linkedinRow + "</div>"
          : "";

        var noteIndicator = person.notes
          ? '<div class="person-card__note-indicator"' +
              ' title="' + esc(person.notes) + '">' +
              sapIconHtml("sap-icon://notes") +
            "</div>"
          : "";

        return (
          '<div class="person-card status-' + esc(status) + ' pm-entering"' +
          ' data-id="' + esc(person.id) + '"' +
          ' data-name="' + esc(person.name) + '"' +
          ' style="left:' + pos.x + "px;top:" + pos.y + "px;animation-delay:" + (pos.depth * 80) + 'ms"' +
          ' role="article"' +
          ' aria-label="' + esc(person.name) + ", " + esc(person.role) + ", status: " + esc(status) + '">' +

          '<div class="person-card__actions person-card__actions--top">' +
            (siblingInfo.hasParent
              ? '<button class="action-btn move-up" title="Subir um nível" aria-label="Subir ' + esc(person.name) + ' um nível">' +
                  sapIconHtml("sap-icon://arrow-top") + "</button>"
              : "") +
            '<button class="action-btn add-parent" title="Adicionar pessoa acima" aria-label="Adicionar acima de ' + esc(person.name) + '">' +
              sapIconHtml("sap-icon://add") + "</button>" +
            '<button class="action-btn remove" title="Excluir" aria-label="Remover ' + esc(person.name) + '">' +
              sapIconHtml("sap-icon://decline") + "</button>" +
          "</div>" +

          '<div class="person-card__actions person-card__actions--bottom">' +
            (siblingInfo.isFirst ? "" :
              '<button class="action-btn move-down" title="Descer um nível (reportar ao vizinho à esquerda)" aria-label="Descer ' + esc(person.name) + ' um nível">' +
                sapIconHtml("sap-icon://arrow-bottom") + "</button>") +
            '<button class="action-btn add-child" title="Adicionar pessoa abaixo" aria-label="Adicionar abaixo de ' + esc(person.name) + '">' +
              sapIconHtml("sap-icon://add") + "</button>" +
          "</div>" +

          (siblingInfo.isFirst ? "" :
            '<div class="person-card__actions person-card__actions--left">' +
              '<button class="action-btn move-left" title="Mover para a esquerda" aria-label="Mover ' + esc(person.name) + ' para a esquerda">' +
                sapIconHtml("sap-icon://arrow-left") + "</button>" +
            "</div>") +
          (siblingInfo.isLast ? "" :
            '<div class="person-card__actions person-card__actions--right">' +
              '<button class="action-btn move-right" title="Mover para a direita" aria-label="Mover ' + esc(person.name) + ' para a direita">' +
                sapIconHtml("sap-icon://arrow-right") + "</button>" +
            "</div>") +

          // Header
          '<div class="person-card__header">' +
            avatarHtml +
            '<div class="person-card__info">' +
              '<div class="person-card__name">'    + esc(person.name)    + "</div>" +
              '<div class="person-card__role">'    + esc(person.role)    + "</div>" +
            "</div>" +
          "</div>" +

          contactsBlock +
          noteIndicator +

          // Attribute bar — symbol chips only (no text labels)
          '<div class="person-card__attribute-bar">' +
            '<button class="attr-btn attr-status attr-status-' + esc(status) + '"' +
            ' data-attr="status" data-val="' + esc(status) + '"' +
            ' title="Status: ' + esc(models.STATUS_LABELS[status] || status) + '"' +
            ' aria-label="Status: ' + esc(models.STATUS_LABELS[status] || status) + '">' +
              '<span class="attr-btn__symbol">' + esc(models.STATUS_ICONS[status] || status) + '</span>' +
            "</button>" +

            '<button class="attr-btn attr-profile"' +
            ' data-attr="profileType" data-val="' + esc(profile) + '"' +
            ' title="Perfil: ' + esc(models.PROFILE_LABELS[profile] || profile) + '"' +
            ' aria-label="Perfil: ' + esc(models.PROFILE_LABELS[profile] || profile) + '">' +
              '<span class="attr-btn__symbol">' + esc(models.PROFILE_ICONS[profile] || profile) + '</span>' +
            "</button>" +

            '<button class="attr-btn attr-contact"' +
            ' data-attr="contactQuality" data-val="' + esc(contact) + '"' +
            ' title="Contato: ' + esc(models.CONTACT_LABELS[contact] || contact) + '"' +
            ' aria-label="Contato: ' + esc(models.CONTACT_LABELS[contact] || contact) + '">' +
              '<span class="attr-btn__symbol">' + esc(models.CONTACT_ICONS[contact] || contact) + '</span>' +
            "</button>" +

            (contact2
              ? '<button class="attr-btn attr-contact attr-contact2"' +
                ' data-attr="contactQuality2" data-val="' + esc(contact2) + '"' +
                ' title="Contato 2: ' + esc(models.CONTACT_LABELS[contact2] || contact2) + '"' +
                ' aria-label="Contato 2: ' + esc(models.CONTACT_LABELS[contact2] || contact2) + '">' +
                  '<span class="attr-btn__symbol">' + esc(models.CONTACT_ICONS[contact2] || contact2) + '</span>' +
                "</button>"
              : '<button class="pm-add-contact2" title="Adicionar segundo contato" aria-label="Adicionar contato 2">+</button>') +
          "</div>" +

          "</div>" // .person-card
        );
      },

      // ===== Events (delegation) ====================================
      _attachEvents: function (oDom) {
        if (!oDom) return;
        this._initDrag(oDom);

        // Hover chain: dim all edges, highlight those connected to hovered card
        oDom.addEventListener("mouseover", function (ev) {
          var card = ev.target.closest && ev.target.closest(".person-card");
          if (!card) return;
          var id = card.getAttribute("data-id");
          oDom.setAttribute("data-hover", id);
          oDom.querySelectorAll(".pm-edge").forEach(function (path) {
            var active =
              path.getAttribute("data-parent-id") === id ||
              path.getAttribute("data-child-id") === id;
            path.classList.toggle("pm-edge-active", active);
          });
        });

        oDom.addEventListener("mouseout", function (ev) {
          var card = ev.target.closest && ev.target.closest(".person-card");
          if (!card || card.contains(ev.relatedTarget)) return;
          var nextCard =
            ev.relatedTarget && ev.relatedTarget.closest &&
            ev.relatedTarget.closest(".person-card");
          if (!nextCard) {
            oDom.removeAttribute("data-hover");
            oDom.querySelectorAll(".pm-edge-active").forEach(function (p) {
              p.classList.remove("pm-edge-active");
            });
          }
        });

        oDom.addEventListener("click", function (ev) {
          var t = ev.target;

          var moveBtn = t.closest(".move-up, .move-down, .move-left, .move-right");
          if (moveBtn) {
            ev.stopPropagation();
            var cardM = t.closest(".person-card");
            if (cardM) {
              this.fireMoveDirection({
                personId: cardM.getAttribute("data-id"),
                direction: moveBtn.className.match(/move-(up|down|left|right)/)[1],
              });
            }
            return;
          }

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
            this.fireAddParent({ childId: cardP ? cardP.getAttribute("data-id") : "" });
            return;
          }

          var remove = t.closest(".remove");
          if (remove) {
            ev.stopPropagation();
            var cardR = t.closest(".person-card");
            this.fireRemoveNode({ personId: cardR ? cardR.getAttribute("data-id") : "" });
            return;
          }

          var addC2 = t.closest(".pm-add-contact2");
          if (addC2) {
            ev.stopPropagation();
            var cardC2 = t.closest(".person-card");
            if (!cardC2) return;
            // Turn the ⊕ into a real Contato 2 chip in place (no re-render)
            addC2.className = "attr-btn attr-contact attr-contact2";
            addC2.setAttribute("data-attr", "contactQuality2");
            this._updateAttrButtonDom(addC2, "contactQuality2", "no_contact");
            addC2.setAttribute("title", "Contato 2: " + (models.CONTACT_LABELS.no_contact || "no_contact"));
            addC2.setAttribute("aria-label", addC2.getAttribute("title"));
            this.fireAttributeChange({
              personId: cardC2.getAttribute("data-id"),
              attribute: "contactQuality2",
              value: "no_contact",
            });
            return;
          }

          var attrBtn = t.closest(".attr-btn");
          if (attrBtn) {
            ev.stopPropagation();
            var cardA = t.closest(".person-card");
            if (!cardA) return;
            var personId  = cardA.getAttribute("data-id");
            var attribute = attrBtn.getAttribute("data-attr");
            var current   = attrBtn.getAttribute("data-val");
            var next      = models.nextEnumValue(attribute, current);
            this._updateAttrButtonDom(attrBtn, attribute, next);
            this.fireAttributeChange({ personId: personId, attribute: attribute, value: next });
            return;
          }

          var card = t.closest(".person-card");
          if (card) {
            this.fireNodeClick({ personId: card.getAttribute("data-id") });
          }
        }.bind(this));
      },

      // ===== Drag & Drop ============================================
      _initDrag: function (oDom) {
        var that = this;
        var dragState = null; // { personId, card, clone, startX, startY, moved }
        var DRAG_THRESHOLD = 10;
        var INTERACTIVE = ".attr-btn,.action-btn,.pm-add-contact2,button,input,textarea,a";

        oDom.addEventListener("mousedown", function (ev) {
          if (ev.button !== 0) return;
          var card = ev.target.closest && ev.target.closest(".person-card");
          if (!card) return;
          if (ev.target.closest(INTERACTIVE)) return;
          ev.preventDefault();
          dragState = {
            personId: card.getAttribute("data-id"),
            card: card,
            clone: null,
            startX: ev.clientX,
            startY: ev.clientY,
            moved: false,
            dropTarget: null,
            dropZone: null, // "top"|"center"|"bottom"
            ghost: null,
          };
        });

        document.addEventListener("mousemove", function (ev) {
          if (!dragState) return;
          var dx = ev.clientX - dragState.startX;
          var dy = ev.clientY - dragState.startY;

          if (!dragState.moved) {
            if (Math.abs(dx) < DRAG_THRESHOLD && Math.abs(dy) < DRAG_THRESHOLD) return;
            dragState.moved = true;
            // Clone visual
            var rect = dragState.card.getBoundingClientRect();
            var clone = dragState.card.cloneNode(true);
            clone.className = "pm-drag-clone";
            clone.style.width  = dragState.card.offsetWidth + "px";
            clone.style.left   = rect.left + "px";
            clone.style.top    = rect.top + "px";
            document.body.appendChild(clone);
            dragState.clone = clone;
            dragState.card.classList.add("is-dragging");
            var canvas = oDom.closest(".powermap-canvas");
            if (canvas) canvas.classList.add("is-dragging");
          }

          // Move clone
          if (dragState.clone) {
            dragState.clone.style.left = (ev.clientX - (dragState.clone.offsetWidth / 2)) + "px";
            dragState.clone.style.top  = (ev.clientY - 20) + "px";
          }

          // Detect drop target
          dragState.clone && (dragState.clone.style.pointerEvents = "none");
          var el = document.elementFromPoint(ev.clientX, ev.clientY);
          dragState.clone && (dragState.clone.style.pointerEvents = "");
          var targetCard = el && el.closest && el.closest(".person-card");

          // Source card has pointer-events:none while dragging, so hit-test its own rect
          var srcRect = dragState.card.getBoundingClientRect();
          if (ev.clientX >= srcRect.left && ev.clientX <= srcRect.right &&
              ev.clientY >= srcRect.top  && ev.clientY <= srcRect.bottom) {
            targetCard = dragState.card;
          }

          // Clear previous indicators
          that._clearDropIndicators(oDom);

          if (targetCard && targetCard !== dragState.card) {
            var targetId = targetCard.getAttribute("data-id");
            // Check not dropping on own descendant
            var aPeople = that.getProperty("people") || [];
            if (!that._isDescendant(targetId, dragState.personId, aPeople)) {
              var rect2 = targetCard.getBoundingClientRect();
              var relY = (ev.clientY - rect2.top) / rect2.height;
              var zone;
              if (relY < 0.3)      zone = "top";
              else if (relY > 0.7) zone = "bottom";
              else                 zone = "center";

              dragState.dropTarget = targetId;
              dragState.dropZone   = zone;
              that._showDropIndicator(targetCard, zone);
            } else {
              dragState.dropTarget = null;
              dragState.dropZone   = null;
            }
          } else if (!targetCard) {
            // Over empty canvas = drop as root
            dragState.dropTarget = "__canvas__";
            dragState.dropZone   = "root";
          } else {
            dragState.dropTarget = null;
            dragState.dropZone   = null;
          }
        });

        document.addEventListener("mouseup", function (ev) {
          if (!dragState) return;
          var state = dragState;
          dragState = null;

          // Cleanup
          if (state.clone) state.clone.remove();
          if (state.card) state.card.classList.remove("is-dragging");
          var canvas = oDom.closest(".powermap-canvas");
          if (canvas) canvas.classList.remove("is-dragging");
          that._clearDropIndicators(oDom);

          if (!state.moved || !state.dropTarget) return;

          // Fire moveNode
          var aPeople = that.getProperty("people") || [];
          var newParentId = null;
          var newIndex = 0;

          if (state.dropTarget === "__canvas__") {
            newParentId = null;
            newIndex = aPeople.filter(function (p) { return !p.parentId; }).length;
          } else if (state.dropZone === "center") {
            newParentId = state.dropTarget;
            newIndex = aPeople.filter(function (p) { return p.parentId === state.dropTarget; }).length;
          } else {
            // Sibling insert: find parent and index of target
            var targetPerson = aPeople.find(function (p) { return p.id === state.dropTarget; });
            newParentId = targetPerson ? (targetPerson.parentId || null) : null;
            var siblings = aPeople.filter(function (p) { return p.parentId === newParentId; })
              .sort(function (a, b) { return (a.sortOrder || 0) - (b.sortOrder || 0); });
            var targetIdx = siblings.findIndex(function (p) { return p.id === state.dropTarget; });
            newIndex = state.dropZone === "top" ? targetIdx : targetIdx + 1;
          }

          that.fireMoveNode({ personId: state.personId, newParentId: newParentId || "", newIndex: newIndex });
        });

        document.addEventListener("keydown", function (ev) {
          if (ev.key === "Escape" && dragState && dragState.moved) {
            if (dragState.clone) dragState.clone.remove();
            if (dragState.card) dragState.card.classList.remove("is-dragging");
            that._clearDropIndicators(oDom);
            dragState = null;
          }
        });
      },

      _isDescendant: function (candidateId, ancestorId, aPeople) {
        var byId = {};
        aPeople.forEach(function (p) { byId[p.id] = p; });
        var cur = byId[candidateId];
        while (cur) {
          if (cur.id === ancestorId) return true;
          cur = cur.parentId ? byId[cur.parentId] : null;
        }
        return false;
      },

      _showDropIndicator: function (targetCard, zone) {
        targetCard.classList.remove("drop-target-center");
        var existing = targetCard.querySelectorAll(".pm-drop-line");
        existing.forEach(function (el) { el.remove(); });

        if (zone === "center") {
          targetCard.classList.add("drop-target-center");
        } else {
          var line = document.createElement("div");
          line.className = "pm-drop-line pm-drop-line--" + zone;
          targetCard.appendChild(line);
        }
      },

      _clearDropIndicators: function (oDom) {
        oDom.querySelectorAll(".drop-target-center").forEach(function (el) {
          el.classList.remove("drop-target-center");
        });
        oDom.querySelectorAll(".pm-drop-line").forEach(function (el) { el.remove(); });
      },

      // Optimistic DOM update for attribute cycling
      _updateAttrButtonDom: function (btn, attribute, value) {
        btn.setAttribute("data-val", value);

        var iconName, label;
        if (attribute === "status") {
          iconName = models.STATUS_ICONS[value];
          label    = models.STATUS_LABELS[value] || value;
          btn.className = "attr-btn attr-status attr-status-" + value;
        } else if (attribute === "profileType") {
          iconName = models.PROFILE_ICONS[value];
          label    = models.PROFILE_LABELS[value] || value;
        } else {
          // contactQuality or contactQuality2
          iconName = models.CONTACT_ICONS[value];
          label    = models.CONTACT_LABELS[value] || value;
        }

        var prefix = attribute === "status" ? "Status: " : attribute === "profileType" ? "Perfil: " : "Contato: ";
        btn.setAttribute("title",      prefix + label);
        btn.setAttribute("aria-label", prefix + label);

        btn.innerHTML = '<span class="attr-btn__symbol">' + esc(iconName || '') + '</span>';

        // Update card accent color when status changes
        if (attribute === "status") {
          var card = btn.closest(".person-card");
          if (card) {
            card.className = card.className.replace(/\bstatus-\w+\b/g, "").trim() + " status-" + value;
          }
        }

        // Micro-animation: scale down → up
        btn.animate(
          [{ transform: "scale(0.75)", opacity: 0.5 }, { transform: "scale(1)", opacity: 1 }],
          { duration: 140, easing: "cubic-bezier(0.34, 1.56, 0.64, 1)" }
        );
      },
    });
  }
);

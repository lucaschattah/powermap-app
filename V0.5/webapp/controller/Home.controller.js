sap.ui.define(
  [
    "com/sap/powermap/controller/BaseController",
    "com/sap/powermap/model/models",
    "sap/ui/core/Fragment",
    "sap/m/MessageBox",
    "sap/ui/core/format/DateFormat",
    "sap/ui/core/IconPool",
  ],
  function (BaseController, models, Fragment, MessageBox, DateFormat, IconPool) {
    "use strict";

    return BaseController.extend("com.sap.powermap.controller.Home", {
      // Tag color palette — 8 cores que ciclam por hash
      _tagColors: [
        { bg: "#e8f4fd", fg: "#0a6ed1" },
        { bg: "#e8f8ed", fg: "#107e3e" },
        { bg: "#fef4e8", fg: "#c95403" },
        { bg: "#fce8f0", fg: "#a30044" },
        { bg: "#f0e8fc", fg: "#6800a8" },
        { bg: "#e8fcfc", fg: "#0f5a5a" },
        { bg: "#fcf0e8", fg: "#8c4a00" },
        { bg: "#e8ecfc", fg: "#2240b4" },
      ],

      _tagColor: function (tag) {
        var hash = 0;
        for (var i = 0; i < tag.length; i++) {
          hash = ((hash << 5) - hash + tag.charCodeAt(i)) | 0;
        }
        return this._tagColors[Math.abs(hash) % this._tagColors.length];
      },

      // Formatter: array de tags → HTML chips (usado no NewMapDialog e nos cards)
      formatTagChips: function (tags, withRemove) {
        if (!Array.isArray(tags) || !tags.length) return '<div style="min-height:4px"></div>';
        var that = this;
        return '<div class="pm-tag-chips">' +
          tags.map(function (t, i) {
            var c = that._tagColor(t);
            var removeBtn = withRemove
              ? '<button class="pm-tag-remove" data-idx="' + i + '" ' +
                'style="background:none;border:none;cursor:pointer;padding:0 0 0 4px;color:' + c.fg + ';font-size:11px;line-height:1" ' +
                'aria-label="Remover tag">✕</button>'
              : "";
            return '<span class="pm-tag-chip" style="background:' + c.bg + ';color:' + c.fg + '">' +
              that._escTag(t) + removeBtn + "</span>";
          }).join("") +
          "</div>";
      },

      _escTag: function (s) {
        return String(s || "")
          .replace(/&/g, "&amp;").replace(/</g, "&lt;")
          .replace(/>/g, "&gt;").replace(/"/g, "&quot;");
      },
      onInit: function () {
        this.setModel(
          models.createJSONModel({ maps: [], busy: false, tagFilter: "" }),
          "mapList"
        );
        this.byId("howItWorksHtml").setContent(this._buildHowItWorksHtml());
        this._dateFmt = DateFormat.getDateInstance({ style: "medium" });

        this._fnTagRemoveClick = this._onDocTagRemoveClick.bind(this);
        document.addEventListener("click", this._fnTagRemoveClick);

        this._fnImportDnD = this._onDocImportDnD.bind(this);
        ["dragover", "dragleave", "drop", "click", "change", "keydown"].forEach(function (t) {
          document.addEventListener(t, this._fnImportDnD);
        }, this);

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
          models.createJSONModel({ name: "", companyName: "", description: "", tags: [] }),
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

      // ---- Tags no dialog ----
      onTagInputSubmit: function (oEvent) {
        var oInput = oEvent.getSource();
        var sVal = oInput.getValue().trim();
        if (!sVal) return;
        var oModel = this.getModel("newMap");
        var aTags = oModel.getProperty("/tags") || [];
        if (!aTags.includes(sVal)) {
          aTags = aTags.concat([sVal]);
          oModel.setProperty("/tags", aTags);
        }
        oInput.setValue("");
      },

      // core:HTML swaps its DOM on content change without re-firing events, so delegate from document
      _onDocTagRemoveClick: function (e) {
        var btn = e.target.closest && e.target.closest(".pm-tag-remove");
        if (!btn) return;
        var idx = parseInt(btn.getAttribute("data-idx"), 10);
        var oModel = this.getModel("newMap");
        if (isNaN(idx) || !oModel) return;
        var aTags = (oModel.getProperty("/tags") || []).filter(function (_, i) { return i !== idx; });
        oModel.setProperty("/tags", aTags);
      },

      onExit: function () {
        document.removeEventListener("click", this._fnTagRemoveClick);
        ["dragover", "dragleave", "drop", "click", "change", "keydown"].forEach(function (t) {
          document.removeEventListener(t, this._fnImportDnD);
        }, this);
      },

      // ---- Importar Powermap: drop zone do arquivo .md ----
      formatImportDropzone: function (sFileName) {
        var esc = function (s) {
          return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        };
        var icon = IconPool.getIconInfo("sap-icon://upload");
        var text = sFileName
          ? "Arquivo carregado: <strong>" + esc(sFileName) + "</strong> — arraste outro ou clique para trocar"
          : "Arraste o arquivo <strong>.md</strong> aqui ou <u>clique para escolher</u>";
        return (
          '<div class="pm-import-dropzone' + (sFileName ? " has-file" : "") + '" role="button" tabindex="0"' +
          ' aria-label="Arraste o arquivo .md aqui ou clique para escolher">' +
            '<input type="file" class="pm-import-file" accept=".md,.markdown,.txt,text/markdown,text/plain" hidden>' +
            (icon ? '<span class="pm-import-dropzone__icon" aria-hidden="true" style="font-family:\'' + icon.fontFamily + '\'">' + icon.content + "</span>" : "") +
            '<span class="pm-import-dropzone__text">' + text + "</span>" +
          "</div>"
        );
      },

      _isImportDialogOpen: function () {
        return !!(this._oImportDialog && this._oImportDialog.isOpen());
      },

      _onDocImportDnD: function (e) {
        if (!this._isImportDialogOpen()) return;
        var zone = e.target.closest && e.target.closest(".pm-import-dropzone");
        var isFileDrag = e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") !== -1;

        switch (e.type) {
          case "dragover":
            // Prevent the browser from opening a file dropped anywhere while the dialog is open
            if (isFileDrag) e.preventDefault();
            if (zone && isFileDrag) { e.dataTransfer.dropEffect = "copy"; zone.classList.add("is-over"); }
            break;
          case "dragleave":
            if (zone && !zone.contains(e.relatedTarget)) zone.classList.remove("is-over");
            break;
          case "drop":
            if (!isFileDrag) return;
            e.preventDefault();
            if (zone) {
              zone.classList.remove("is-over");
              this._readImportFile(e.dataTransfer.files && e.dataTransfer.files[0]);
            }
            break;
          case "click":
            if (zone && !e.target.classList.contains("pm-import-file")) zone.querySelector(".pm-import-file").click();
            break;
          case "keydown":
            if (zone && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); zone.querySelector(".pm-import-file").click(); }
            break;
          case "change":
            if (e.target.classList && e.target.classList.contains("pm-import-file")) {
              this._readImportFile(e.target.files && e.target.files[0]);
              e.target.value = "";
            }
            break;
        }
      },

      _readImportFile: function (oFile) {
        var oModel = this.getModel("importModel");
        if (!oFile || !oModel) return;
        var fail = function (msg) {
          oModel.setProperty("/parsed", null);
          oModel.setProperty("/previewHtml", "");
          oModel.setProperty("/parseError", msg);
        };
        if (!/\.(md|markdown|txt)$/i.test(oFile.name)) return fail(this.i18n("importErrorFileType", [oFile.name]));
        if (oFile.size > 2 * 1024 * 1024) return fail(this.i18n("importErrorFileSize"));

        var reader = new FileReader();
        reader.onload = function () {
          clearTimeout(this._importParseTimer);
          oModel.setProperty("/fileName", oFile.name);
          oModel.setProperty("/rawMarkdown", String(reader.result || ""));
          this._parseImportMarkdown();
        }.bind(this);
        reader.onerror = function () { fail(this.i18n("importErrorFileRead")); }.bind(this);
        reader.readAsText(oFile, "UTF-8");
      },

      // ---- Importar Powermap (output da skill account-powermap) ----
      onOpenImportDialog: function () {
        var oView = this.getView();
        this.setModel(
          models.createJSONModel({ rawMarkdown: "", fileName: "", parsed: null, previewHtml: "", parseError: "", busy: false }),
          "importModel"
        );
        if (!this._pImportDialog) {
          this._pImportDialog = Fragment.load({
            id: oView.getId(),
            name: "com.sap.powermap.fragment.ImportDialog",
            controller: this,
          }).then(function (oDialog) {
            oView.addDependent(oDialog);
            this._oImportDialog = oDialog;
            return oDialog;
          }.bind(this));
        }
        this._pImportDialog.then(function (oDialog) { oDialog.open(); });
      },

      onCloseImportDialog: function () {
        clearTimeout(this._importParseTimer);
        if (this._pImportDialog) {
          this._pImportDialog.then(function (oDialog) { oDialog.close(); });
        }
      },

      onImportTextChange: function (oEvent) {
        if (!String(oEvent.getParameter("value") || "").trim()) {
          this.getModel("importModel").setProperty("/fileName", "");
        }
        clearTimeout(this._importParseTimer);
        this._importParseTimer = setTimeout(this._parseImportMarkdown.bind(this), 500);
      },

      _parseImportMarkdown: function () {
        var oModel = this.getModel("importModel");
        var raw = oModel.getProperty("/rawMarkdown") || "";
        var result = null, error = "";
        if (raw.trim()) {
          try {
            result = this._parseMarkdownTable(raw);
          } catch (e) {
            error = e.message || String(e);
          }
        }
        oModel.setProperty("/parsed", result);
        oModel.setProperty("/parseError", error);
        oModel.setProperty("/previewHtml", result ? this._buildPreviewHtml(result) : "");
      },

      _parseMarkdownTable: function (raw) {
        var that = this;
        // Split a markdown table row keeping empty cells (they must not shift columns)
        function splitRow(line) {
          return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(function (c) { return c.trim(); });
        }
        function clean(val) {
          var v = (val || "").trim();
          return /^(n\/?a|-|—|–)$/i.test(v) ? "" : v;
        }
        // Only http(s) URLs reach the DB — they end up in <img src> / links
        function cleanUrl(val) {
          var v = clean(val);
          return /^https?:\/\/\S+$/i.test(v) ? v : "";
        }

        var companyMatch = raw.match(/\*\*Empresa:\*\*\s*([^|\n]+)/);
        var companyName = companyMatch ? companyMatch[1].trim() : "Empresa Importada";
        var titleMatch = raw.match(/^#\s+Powermap\s+(.+)$/m);
        var mapName = titleMatch ? "Powermap " + titleMatch[1].trim() : "Powermap " + companyName;

        var lines = raw.split(/\r?\n/);
        var headerIdx = lines.findIndex(function (l) { return /^\s*\|\s*id\s*\|\s*parent_id\s*\|/i.test(l); });
        if (headerIdx === -1) throw new Error(that.i18n("importErrorNoTable"));

        var headers = splitRow(lines[headerIdx]).map(function (h) { return h.toLowerCase(); });
        var missing = ["id", "parent_id", "nome"].filter(function (h) { return headers.indexOf(h) === -1; });
        if (missing.length) throw new Error(that.i18n("importErrorMissingColumns", [missing.join(", ")]));

        var people = [], areas = {}, seenIds = {};
        for (var j = headerIdx + 1; j < lines.length; j++) {
          var line = lines[j].trim();
          if (!line.startsWith("|")) break;               // end of table
          if (/^\|[\s:|-]+\|$/.test(line)) continue;      // separator |---|---|
          var cells = splitRow(line);
          var row = {};
          headers.forEach(function (h, idx) { row[h] = cells[idx] || ""; });

          var name = clean(row.nome);
          var importId = parseInt(row.id, 10);
          if (!name || isNaN(importId) || seenIds[importId]) continue;
          seenIds[importId] = true;

          var area = clean(row.area);
          people.push({
            _importId: importId,
            _importParentId: parseInt(row.parent_id, 10) || 0,
            name: name,
            role: clean(row.cargo_curto) || clean(row.cargo_completo) || "—",
            cargoCompleto: clean(row.cargo_completo),
            email: clean(row.email),
            phone: clean(row.telefone),
            linkedinUrl: cleanUrl(row.linkedin_url),
            photoUrl: cleanUrl(row.foto_url),
            area: area,
            nivel: parseInt(row.nivel, 10) || 0,
            confianca: clean(row.confianca).toUpperCase(),
          });
          if (area) areas[area] = true;
        }
        if (!people.length) throw new Error(that.i18n("importErrorNoPeople"));

        var levels = {};
        people.forEach(function (p) {
          var k = "L" + (p.nivel || "?");
          levels[k] = (levels[k] || 0) + 1;
        });

        return {
          companyName: companyName,
          mapName: mapName,
          people: people,
          tags: Object.keys(areas),
          levels: levels,
          totalPeople: people.length,
        };
      },

      _buildPreviewHtml: function (result) {
        function esc(s) {
          return String(s == null ? "" : s)
            .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        }
        var levelStr = Object.keys(result.levels)
          .sort(function (a, b) { return (parseInt(a.slice(1), 10) || 99) - (parseInt(b.slice(1), 10) || 99); })
          .map(function (k) { return k + ": " + result.levels[k]; })
          .join(" · ");
        var tagsHtml = result.tags.map(function (t) { return '<span class="pm-import-tag">' + esc(t) + "</span>"; }).join("");

        // Tree order (depth-first) so each person appears under their real manager
        var byId = {}, kids = {}, roots = [];
        result.people.forEach(function (p) { byId[p._importId] = p; });
        result.people.forEach(function (p) {
          var pid = p._importParentId;
          if (pid && pid !== p._importId && byId[pid]) (kids[pid] = kids[pid] || []).push(p);
          else roots.push(p);
        });
        var ordered = [], seen = {};
        (function walk(list, depth) {
          list.forEach(function (p) {
            if (seen[p._importId]) return;
            seen[p._importId] = true;
            ordered.push({ p: p, depth: depth });
            walk(kids[p._importId] || [], depth + 1);
          });
        })(roots, 0);
        result.people.forEach(function (p) { if (!seen[p._importId]) ordered.push({ p: p, depth: 0 }); });

        var rows = ordered.map(function (o) {
          var p = o.p;
          var confClass = { HIGH: "pm-conf-high", MED: "pm-conf-med", LOW: "pm-conf-low" }[p.confianca] || "";
          return (
            '<div class="pm-import-person" style="padding-left:' + (12 + o.depth * 20) + 'px">' +
              (p.photoUrl
                ? '<img class="pm-import-avatar" src="' + esc(p.photoUrl) + '" alt="" ' +
                  'onerror="this.style.visibility=\'hidden\'" />'
                : '<div class="pm-import-avatar-placeholder">' + esc(p.name.charAt(0).toUpperCase()) + "</div>") +
              '<div class="pm-import-person-info">' +
                "<strong>" + esc(p.name) + "</strong>" +
                '<span class="pm-import-role">' + esc(p.role) + "</span>" +
                (p.area ? '<span class="pm-import-area">' + esc(p.area) + "</span>" : "") +
              "</div>" +
              (p.confianca ? '<span class="pm-import-conf ' + confClass + '">' + esc(p.confianca) + "</span>" : "") +
            "</div>"
          );
        }).join("");

        function item(label, valueHtml) {
          return '<div class="pm-import-summary-item"><span class="pm-import-label">' + label + "</span>" + valueHtml + "</div>";
        }
        return (
          '<div class="pm-import-preview">' +
            '<div class="pm-import-summary">' +
              item("Empresa", '<span class="pm-import-value">' + esc(result.companyName) + "</span>") +
              item("Mapa", '<span class="pm-import-value">' + esc(result.mapName) + "</span>") +
              item("Pessoas", '<span class="pm-import-value">' + result.totalPeople + "</span>") +
              item("Níveis", '<span class="pm-import-value">' + esc(levelStr) + "</span>") +
              (tagsHtml ? item("Áreas (tags)", "<div>" + tagsHtml + "</div>") : "") +
            "</div>" +
            '<div class="pm-import-people-list">' + rows + "</div>" +
          "</div>"
        );
      },

      onConfirmImport: function () {
        var oModel = this.getModel("importModel");
        var result = oModel.getProperty("/parsed");
        if (!result || oModel.getProperty("/busy")) return;
        oModel.setProperty("/busy", true);

        var that = this;
        var createdMap = null;
        models
          .createMap({
            name: result.mapName,
            companyName: result.companyName,
            description: "Importado da skill account-powermap",
            tags: result.tags,
          })
          .then(function (map) {
            createdMap = map;
            return that._createPeopleInTreeOrder(map.id, result.people);
          })
          .then(function () {
            oModel.setProperty("/busy", false);
            that.onCloseImportDialog();
            that.toast(that.i18n("importSuccess", [result.totalPeople]));
            that.navTo("mapView", { id: createdMap.id });
          })
          .catch(function (err) {
            // Roll back a half-imported map so the user can simply retry
            var cleanup = createdMap ? models.deleteMap(createdMap.id).catch(function () {}) : Promise.resolve();
            cleanup.then(function () {
              oModel.setProperty("/busy", false);
              that.toast(that.i18n("msgError", [err.message]), "E");
            });
          });
      },

      // Breadth-first from the roots so every parent exists before its children.
      // parent_id 0, unknown, self or cyclic → person becomes a root.
      // Skill fields with no dedicated column are kept in the person's notes
      _importNotes: function (p) {
        var lines = [];
        if (p.cargoCompleto && p.cargoCompleto !== p.role) lines.push("Cargo completo: " + p.cargoCompleto);
        if (p.area) lines.push("Área: " + p.area);
        if (p.confianca) lines.push("Confiança (account-powermap): " + p.confianca);
        return lines.join("\n");
      },

      _createPeopleInTreeOrder: function (mapId, people) {
        var that = this;
        var byImportId = {};
        people.forEach(function (p) { byImportId[p._importId] = p; });
        var childrenOf = {};
        var roots = [];
        people.forEach(function (p) {
          var pid = p._importParentId;
          if (pid && pid !== p._importId && byImportId[pid]) {
            (childrenOf[pid] = childrenOf[pid] || []).push(p);
          } else {
            roots.push(p);
          }
        });

        var ordered = [], visited = {}, queue = roots.slice();
        while (queue.length) {
          var p = queue.shift();
          if (visited[p._importId]) continue;
          visited[p._importId] = true;
          ordered.push(p);
          queue = queue.concat(childrenOf[p._importId] || []);
        }
        // People only reachable through a cycle: import them as roots
        people.forEach(function (p) {
          if (!visited[p._importId]) { p._importParentId = 0; ordered.push(p); }
        });

        var realId = {};
        var siblingCount = {};
        return ordered.reduce(function (chain, p) {
          return chain.then(function () {
            var parentReal = realId[p._importParentId] || null;
            var key = parentReal || "__root__";
            siblingCount[key] = siblingCount[key] || 0;
            return models.createPerson(mapId, {
              name: p.name,
              role: p.role,
              email: p.email,
              phone: p.phone,
              linkedinUrl: p.linkedinUrl,
              photoUrl: p.photoUrl,
              notes: that._importNotes(p),
              parentId: parentReal,
              sortOrder: siblingCount[key]++,
            }).then(function (created) { realId[p._importId] = created.id; });
          });
        }, Promise.resolve());
      },

      // ---- Filtro por tag ----
      onDownloadSkill: function () {
        var a = document.createElement("a");
        a.href = "assets/account-powermap.zip";
        a.download = "account-powermap-skill.zip";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      },

      _buildHowItWorksHtml: function () {
        return (
          '<div class="pm-hiw">' +
            '<div class="pm-hiw-steps">' +
              '<div class="pm-hiw-step">' +
                '<span class="pm-hiw-step__num">1</span>' +
                '<div class="pm-hiw-step__body">' +
                  '<span class="pm-hiw-step__title">Crie um Mapa</span>' +
                  '<span class="pm-hiw-step__desc">Clique em "Novo Mapa", informe a empresa-alvo e um nome.<br>Um mapa por conta.</span>' +
                '</div>' +
              '</div>' +
              '<div class="pm-hiw-sep" aria-hidden="true">›</div>' +
              '<div class="pm-hiw-step">' +
                '<span class="pm-hiw-step__num">2</span>' +
                '<div class="pm-hiw-step__body">' +
                  '<span class="pm-hiw-step__title">Adicione os Stakeholders</span>' +
                  '<span class="pm-hiw-step__desc">Use o botão "+" no mapa para adicionar manualmente, ou importe um organograma completo gerado pela skill de IA.</span>' +
                '</div>' +
              '</div>' +
              '<div class="pm-hiw-sep" aria-hidden="true">›</div>' +
              '<div class="pm-hiw-step">' +
                '<span class="pm-hiw-step__num">3</span>' +
                '<div class="pm-hiw-step__body">' +
                  '<span class="pm-hiw-step__title">Classifique e Estrategize</span>' +
                  '<span class="pm-hiw-step__desc">Clique nos chips de cada pessoa para definir relacionamento<br>(Mentor → Inimigo), perfil de comunicação e qualidade do contato.</span>' +
                '</div>' +
              '</div>' +
            '</div>' +
            '<div class="pm-hiw-skill-tip">' +
              '<strong>Importação automática com IA:</strong> Use a skill <code>account-powermap</code> no seu assistente de IA para ' +
              'gerar o organograma completo de qualquer empresa com pesquisa automática e QA. ' +
              'Cole o output no botão "Importar Powermap" que criará um mapa automaticamente.' +
            '</div>' +
          '</div>'
        );
      },

      onTagFilterChange: function (oEvent) {
        var sFilter = oEvent.getSource().getValue().toLowerCase().trim();
        this.getModel("mapList").setProperty("/tagFilter", sFilter);
      },

      // Formatter: visibilidade do card baseado no filtro de tag
      formatCardVisible: function (tags, tagFilter) {
        if (!tagFilter) return true;
        if (!Array.isArray(tags)) return false;
        return tags.some(function (t) {
          return t.toLowerCase().includes(tagFilter);
        });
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

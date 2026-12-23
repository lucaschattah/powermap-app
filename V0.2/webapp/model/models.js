sap.ui.define(
  ["sap/ui/model/json/JSONModel", "sap/ui/Device"],
  function (JSONModel, Device) {
    "use strict";

    // Em dev (ui5 serve na 8080) a API roda noutra porta (3001).
    // Em produção o Express serve tudo na mesma origem → base relativa.
    var API_BASE =
      window.location.port === "8080"
        ? "http://localhost:3001/api"
        : "/api";

    // ===== Constantes de domínio (espelham CLAUDE.md) =====
    var STATUS_OPTIONS = ["mentor", "friend", "neutral", "opponent", "enemy"];
    var PROFILE_OPTIONS = ["facts", "emotions", "results", "action"];
    var CONTACT_OPTIONS = ["optimal", "to_improve", "some", "no_contact"];

    var STATUS_ICONS = {
      mentor: "↑", // ↑
      friend: "↗", // ↗
      neutral: "→", // →
      opponent: "↘", // ↘
      enemy: "↓", // ↓
    };
    var PROFILE_ICONS = { facts: "+", emotions: "@", results: "=", action: "!" };
    var CONTACT_ICONS = { optimal: "✕", to_improve: "%", some: "#", no_contact: "0" };

    var STATUS_COLORS = {
      mentor: "#107E3E",
      friend: "#0A6ED1",
      neutral: "#5F738C",
      opponent: "#E9730C",
      enemy: "#BB0000",
    };

    // ===== Helper de fetch — sempre resolve { data } ou lança Error =====
    function request(method, url, body) {
      var opts = {
        method: method,
        headers: { "Content-Type": "application/json" },
      };
      if (body !== undefined) opts.body = JSON.stringify(body);

      return fetch(API_BASE + url, opts).then(function (res) {
        return res
          .json()
          .catch(function () {
            return {};
          })
          .then(function (json) {
            if (!res.ok || json.error) {
              throw new Error(json.error || "HTTP " + res.status);
            }
            return json.data;
          });
      });
    }

    return {
      // ---- constantes expostas ----
      STATUS_OPTIONS: STATUS_OPTIONS,
      PROFILE_OPTIONS: PROFILE_OPTIONS,
      CONTACT_OPTIONS: CONTACT_OPTIONS,
      STATUS_ICONS: STATUS_ICONS,
      PROFILE_ICONS: PROFILE_ICONS,
      CONTACT_ICONS: CONTACT_ICONS,
      STATUS_COLORS: STATUS_COLORS,

      // Próximo valor no ciclo do enum (para o clique no attr-btn)
      nextEnumValue: function (attribute, current) {
        var list =
          attribute === "status"
            ? STATUS_OPTIONS
            : attribute === "profileType"
            ? PROFILE_OPTIONS
            : CONTACT_OPTIONS;
        var idx = list.indexOf(current);
        return list[(idx + 1) % list.length];
      },

      // ---- device model ----
      createDeviceModel: function () {
        var oModel = new JSONModel(Device);
        oModel.setDefaultBindingMode("OneWay");
        return oModel;
      },

      // ---- JSONModel vazio (factory genérico) ----
      createJSONModel: function (data) {
        return new JSONModel(data || {});
      },

      // ===== API: Maps =====
      fetchMaps: function () {
        return request("GET", "/maps");
      },
      createMap: function (payload) {
        return request("POST", "/maps", payload);
      },
      fetchMap: function (id) {
        return request("GET", "/maps/" + id);
      },
      updateMap: function (id, payload) {
        return request("PUT", "/maps/" + id, payload);
      },
      deleteMap: function (id) {
        return request("DELETE", "/maps/" + id);
      },

      // ===== API: People =====
      createPerson: function (mapId, payload) {
        return request("POST", "/maps/" + mapId + "/people", payload);
      },
      updatePerson: function (id, payload) {
        return request("PUT", "/people/" + id, payload);
      },
      patchAttribute: function (id, attribute, value) {
        return request("PATCH", "/people/" + id + "/attribute", {
          attribute: attribute,
          value: value,
        });
      },
      deletePerson: function (id) {
        return request("DELETE", "/people/" + id);
      },
    };
  }
);

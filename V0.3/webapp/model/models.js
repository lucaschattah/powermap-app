sap.ui.define(
  ["sap/ui/model/json/JSONModel", "sap/ui/Device"],
  function (JSONModel, Device) {
    "use strict";

    var API_BASE =
      window.location.port === "8080"
        ? "http://localhost:3001/api"
        : "/api";

    // ===== Constantes de domínio =====================================
    var STATUS_OPTIONS  = ["mentor", "friend", "neutral", "opponent", "enemy"];
    var PROFILE_OPTIONS = ["facts", "emotions", "results", "action"];
    var CONTACT_OPTIONS = ["optimal", "to_improve", "some", "no_contact"];

    // Ícones SAP (sap-icon://) — usados pelo OrgChart via IconPool
    var STATUS_ICONS = {
      mentor:   "sap-icon://employee-approvals",
      friend:   "sap-icon://collaborate",
      neutral:  "sap-icon://person-placeholder",
      opponent: "sap-icon://warning2",
      enemy:    "sap-icon://status-negative",
    };
    var PROFILE_ICONS = {
      facts:    "sap-icon://database",
      emotions: "sap-icon://heart",
      results:  "sap-icon://target-group",
      action:   "sap-icon://activate",
    };
    var CONTACT_ICONS = {
      optimal:    "sap-icon://thumb-up",
      to_improve: "sap-icon://trend-up",
      some:       "sap-icon://call",
      no_contact: "sap-icon://decline",
    };

    // Labels curtas para os chips da attribute bar
    var STATUS_LABELS = {
      mentor: "Mentor", friend: "Aliado", neutral: "Neutro",
      opponent: "Opõe", enemy: "Inimigo",
    };
    var PROFILE_LABELS = {
      facts: "Fatos", emotions: "Emoção", results: "Res.", action: "Ação",
    };
    var CONTACT_LABELS = {
      optimal: "Ótimo", to_improve: "Melh.", some: "Algum", no_contact: "Nenhum",
    };

    // Cores para avatar de iniciais (quando não há foto) — paleta de 10 cores vivas
    var STATUS_COLORS = {
      mentor:   "#107e3e",
      friend:   "#0a6ed1",
      neutral:  "#5f738c",
      opponent: "#e9730c",
      enemy:    "#bb0000",
    };

    // ===== Helpers ===================================================
    function request(method, url, body) {
      var opts = {
        method: method,
        headers: { "Content-Type": "application/json" },
      };
      if (body !== undefined) opts.body = JSON.stringify(body);

      return fetch(API_BASE + url, opts).then(function (res) {
        return res
          .json()
          .catch(function () { return {}; })
          .then(function (json) {
            if (!res.ok || json.error) {
              throw new Error(json.error || "HTTP " + res.status);
            }
            return json.data;
          });
      });
    }

    return {
      STATUS_OPTIONS:  STATUS_OPTIONS,
      PROFILE_OPTIONS: PROFILE_OPTIONS,
      CONTACT_OPTIONS: CONTACT_OPTIONS,
      STATUS_ICONS:    STATUS_ICONS,
      PROFILE_ICONS:   PROFILE_ICONS,
      CONTACT_ICONS:   CONTACT_ICONS,
      STATUS_LABELS:   STATUS_LABELS,
      PROFILE_LABELS:  PROFILE_LABELS,
      CONTACT_LABELS:  CONTACT_LABELS,
      STATUS_COLORS:   STATUS_COLORS,

      nextEnumValue: function (attribute, current) {
        var list =
          attribute === "status"         ? STATUS_OPTIONS  :
          attribute === "profileType"    ? PROFILE_OPTIONS :
          CONTACT_OPTIONS;
        var idx = list.indexOf(current);
        return list[(idx + 1) % list.length];
      },

      createDeviceModel: function () {
        var oModel = new JSONModel(Device);
        oModel.setDefaultBindingMode("OneWay");
        return oModel;
      },

      createJSONModel: function (data) {
        return new JSONModel(data || {});
      },

      // ===== Maps ====================================================
      fetchMaps:  function ()         { return request("GET",    "/maps"); },
      createMap:  function (payload)  { return request("POST",   "/maps", payload); },
      fetchMap:   function (id)       { return request("GET",    "/maps/" + id); },
      updateMap:  function (id, p)    { return request("PUT",    "/maps/" + id, p); },
      deleteMap:  function (id)       { return request("DELETE", "/maps/" + id); },

      // ===== People ==================================================
      createPerson:   function (mapId, p) { return request("POST",  "/maps/" + mapId + "/people", p); },
      updatePerson:   function (id, p)    { return request("PUT",   "/people/" + id, p); },
      patchAttribute: function (id, a, v) {
        return request("PATCH", "/people/" + id + "/attribute", { attribute: a, value: v });
      },
      deletePerson: function (id) { return request("DELETE", "/people/" + id); },
    };
  }
);

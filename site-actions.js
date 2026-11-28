import { App } from "./script.js";

const IDS = () => App.page.catalogIds();
const PURPOSES = ["summarize", "quote", "train", "commercial_use"];
const idPurpose = () => ({
  type: "object", additionalProperties: false, required: ["id", "purpose"],
  properties: {
    id: { type: "string", enum: IDS(), description: "Article id from website_get_site_state." },
    purpose: { type: "string", enum: PURPOSES, description: "What the visitor wants to do with the article." },
  },
});

class SiteActions {
  static registerActions(actions) {
    actions.register({
      name: "get_site_state", effect: "read",
      description: "List the publisher's articles, each article's consent policy, and the allowed purposes. Call it first, and again whenever the visitor asks what is available.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => App.page.getState(),
    });
    actions.register({
      name: "check_consent", effect: "read",
      description: "Check whether the publisher's policy allows a purpose for an article. Call it before reading or using any article.",
      inputSchema: idPurpose(),
      execute: (a) => App.page.checkConsent(a.id, a.purpose),
    });
    actions.register({
      name: "read_article", effect: "read",
      description: "Read an article's text for an allowed purpose. The site refuses, and logs the refusal, when the policy does not allow the purpose.",
      inputSchema: idPurpose(),
      execute: (a) => App.page.readArticle(a.id, a.purpose),
    });
    actions.register({
      name: "record_provenance", effect: "write",
      description: "Record in the provenance ledger that an answer used an article for an allowed purpose. Call it after answering, with a one-line description of the answer.",
      inputSchema: {
        type: "object", additionalProperties: false, required: ["id", "purpose", "summary"],
        properties: {
          id: { type: "string", enum: IDS() },
          purpose: { type: "string", enum: PURPOSES },
          summary: { type: "string", minLength: 1, maxLength: 200, description: "One line describing the answer given." },
        },
      },
      execute: (a) => App.page.recordProvenance(a.id, a.purpose, a.summary),
    });
    actions.register({
      name: "verify_ledger", effect: "read",
      description: "Recompute the provenance ledger's SHA-256 hash chain and report whether it is intact.",
      inputSchema: { type: "object", additionalProperties: false, properties: {} },
      execute: () => App.page.verify(),
    });
  }
}

export const registerActions = SiteActions.registerActions;

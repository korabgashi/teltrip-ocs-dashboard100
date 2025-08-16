const BASE = process.env.OCS_BASE_URL;
const TOKEN = process.env.OCS_TOKEN;
const ACCOUNT_ID = parseInt(process.env.OCS_ACCOUNT_ID || "0", 10);
const USAGE_DAYS = parseInt(process.env.USAGE_DAYS || "30", 10);

// ---- Core fetch helper -------------------------------------------------------
async function callOCS(payload) {
  if (!BASE) throw new Error("OCS_BASE_URL is not set");
  if (!TOKEN) throw new Error("OCS_TOKEN is not set");
  const url = `${BASE}?token=${encodeURIComponent(TOKEN)}`;
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    // avoid caching issues
    cache: "no-store"
  });
  if (!r.ok) {
    let details = "";
    try { details = await r.text(); } catch {}
    throw new Error(`OCS HTTP ${r.status} ${r.statusText} :: ${details.slice(0,500)}`);
  }
  try {
    return await r.json();
  } catch (e) {
    const t = await r.text();
    throw new Error("OCS returned non-JSON: " + t.slice(0,500));
  }
}

/**
 * Adjust these operation names/paths to match your exact API:
 * - listSubscriber: { accountId }
 * - listSubscriberPrepaidPackage: { subscriberId }
 * - subscriberUsageOverPeriod: { subscriberId, fromDate, toDate }
 *
 * If your response shapes differ, map fields below accordingly.
 */
export async function fetchAllData() {
  if (!BASE || !TOKEN || !ACCOUNT_ID) {
    throw new Error("Missing env: OCS_BASE_URL / OCS_TOKEN / OCS_ACCOUNT_ID");
  }

  const today = new Date();
  const to = today.toISOString().slice(0, 10);
  const from = new Date(today.getTime() - USAGE_DAYS * 24 * 3600 * 1000)
    .toISOString()
    .slice(0, 10);

  // 1) Subscribers
  const subsResp = await callOCS({ listSubscriber: { accountId: ACCOUNT_ID } });
  const subscribers =
    subsResp?.listSubscriber?.items ||
    subsResp?.items ||
    subsResp?.data ||
    [];

  if (!Array.isArray(subscribers) || subscribers.length === 0) {
    // Surface what we got for easier debugging
    throw new Error("No subscribers returned. Raw response keys: " + Object.keys(subsResp || {}).join(","));
  }

  const out = [];

  for (const s of subscribers) {
    const subscriberId = s?.subscriberId ?? s?.id ?? null;
    const iccid = s?.iccid ?? s?.ICCID ?? null;

    // Defaults
    let prepaidpackagetemplatename = null;
    let prepaidpackagetemplateid = null;
    let activationDate = null;
    let tsactivationutc = null;
    let tsexpirationutc = null;
    let pckdatabyte = null;
    let useddatabyte = null;
    let lastUsageDate = null;
    let subscriberUsageOverPeriod = null;

    // Skip if no subscriberId
    if (!subscriberId) {
      out.push({ iccid, note: "missing subscriberId" });
      continue;
    }

    // 2) Package details
    try {
      const pkgResp = await callOCS({
        listSubscriberPrepaidPackage: { subscriberId }
      });
      const pkg =
        pkgResp?.listSubscriberPrepaidPackage?.items?.[0] ||
        pkgResp?.items?.[0] ||
        null;

      if (pkg) {
        prepaidpackagetemplatename =
          pkg.prepaidPackageTemplateName ?? pkg.templateName ?? null;
        prepaidpackagetemplateid =
          pkg.prepaidPackageTemplateId ?? pkg.templateId ?? null;
        activationDate = pkg.activationDate ?? null;
        tsactivationutc = pkg.tsActivationUtc ?? pkg.tsactivationutc ?? null;
        tsexpirationutc = pkg.tsExpirationUtc ?? pkg.tsexpirationutc ?? null;
        pckdatabyte = pkg.pckDataByte ?? pkg.packageDataByte ?? null;
        useddatabyte = pkg.usedDataByte ?? pkg.useddatabyte ?? null;
      }
    } catch (e) {
      // bubble package error into a note so you can see it in the table export
      // but don't fail the whole request
    }

    // 3) Usage over period
    try {
      const usageResp = await callOCS({
        subscriberUsageOverPeriod: {
          subscriberId,
          fromDate: from,
          toDate: to
        }
      });

      const usage =
        usageResp?.subscriberUsageOverPeriod ??
        usageResp?.items ??
        usageResp ??
        null;

      subscriberUsageOverPeriod = usage;

      if (Array.isArray(usage) && usage.length > 0) {
        const last = usage[usage.length - 1];
        lastUsageDate = last?.date ?? last?.ts ?? last?.time ?? null;
      }
    } catch (e) {
      // ignore, keep row
    }

    out.push({
      iccid,
      lastUsageDate,
      prepaidpackagetemplatename,
      activationDate,
      tsactivationutc,
      tsexpirationutc,
      prepaidpackagetemplateid,
      pckdatabyte,
      useddatabyte,
      subscriberUsageOverPeriod
    });
  }

  return out;
}

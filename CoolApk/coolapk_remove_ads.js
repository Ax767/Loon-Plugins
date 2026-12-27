/**
 * CoolApk Ad Blocker (Pure JS for Loon)
 *
 * Replaces `response.json.jq` rewrites on api.coolapk.com with pure JS
 * to avoid Loon MITM HTTP/2 -> HTTP/1.1 large-body deadlocks (e.g. /v6/page/dataList),
 * while consolidating rules from Kelee / RuCu6 / ddgksf2013 and adding coverage for
 * CoolApk 16.x endpoints.
 */

const url = ($request && $request.url) || "";
const rawBody = ($response && $response.body) || "";

function parseArgs(raw) {
  const defaults = {
    hide_kupin: true,
    filter_related: true,
    filter_search_ads: true,
  };
  if (!raw) return defaults;
  if (typeof raw === "object") {
    for (const k of Object.keys(defaults)) {
      if (raw[k] !== undefined) {
        defaults[k] = raw[k] === true || raw[k] === "true" || raw[k] === "1" || raw[k] === 1;
      }
    }
    return defaults;
  }
  if (typeof raw === "string") {
    const cleaned = raw.trim().replace(/^["']|["']$/g, "");
    for (const part of cleaned.split("&")) {
      const idx = part.indexOf("=");
      if (idx === -1) continue;
      const k = decodeURIComponent(part.slice(0, idx).trim());
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      if (k in defaults) {
        defaults[k] = v === "true" || v === "1";
      }
    }
  }
  return defaults;
}

const args = parseArgs(typeof $argument !== "undefined" ? $argument : null);

function isAdTemplate(tpl) {
  return tpl === "sponsorCard" || tpl === "adCard" || tpl === "sponsorFeedCard";
}

function isAdItem(item) {
  if (!item || typeof item !== "object") return false;
  if (isAdTemplate(item.entityTemplate)) return true;
  if (item.is_ad === 1 || item.is_ad === true) return true;
  if (item.ad_id) return true;
  if (item.extra_type === "ad") return true;
  return false;
}

function stripNestedSponsorCards(item) {
  if (!item || typeof item !== "object") return item;
  if (Array.isArray(item.entities) && item.entities.length > 0) {
    const filtered = item.entities.filter((sub) => !isAdItem(sub));
    if (filtered.length !== item.entities.length) {
      item.entities = filtered;
    }
  }
  return item;
}

function cleanSplashExtraData(item) {
  if (!item || typeof item.extraData !== "string" || !item.extraData.includes("SplashAd")) {
    return;
  }
  try {
    const extra = JSON.parse(item.extraData);
    let touched = false;
    for (const key of Object.keys(extra)) {
      if (!key.startsWith("SplashAd.")) continue;
      if (key === "SplashAd.timeout" || key === "SplashAd.adFlag" || key === "SplashAd.enable") {
        if (extra[key] !== "0" && extra[key] !== 0) {
          extra[key] = typeof extra[key] === "number" ? 0 : "0";
          touched = true;
        }
      } else if (key === "SplashAd.type" || key === "SplashAd.Expires") {
        if (extra[key] !== "") {
          extra[key] = "";
          touched = true;
        }
      }
    }
    if (touched) {
      item.extraData = JSON.stringify(extra);
    }
  } catch (_) {
    // Ignore non-JSON extraData
  }
}

function handleInit(obj) {
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  const blockedIds = new Set([944, 945, 6390, 24455, 36839]);
  const next = [];
  for (const item of obj.data) {
    if (!item || typeof item !== "object") continue;
    if (blockedIds.has(item.entityId) || isAdItem(item)) continue;
    cleanSplashExtraData(item);
    if (args.hide_kupin && item.entityId === 20131 && Array.isArray(item.entities)) {
      item.entities = item.entities.filter((sub) => sub && sub.title !== "酷品");
    }
    next.push(stripNestedSponsorCards(item));
  }
  obj.data = next;
  return true;
}

function handleIndexV8(obj) {
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  const blockedIds = new Set([8639, 29349, 33006, 32557]);
  obj.data = obj.data
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (isAdItem(item)) return false;
      if (blockedIds.has(item.entityId)) return false;
      if (typeof item.title === "string" && /值得买|红包/.test(item.title)) return false;
      return true;
    })
    .map(stripNestedSponsorCards);
  return true;
}

function handleMainDataList(obj) {
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  obj.data = obj.data
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (isAdItem(item)) return false;
      if (typeof item.title === "string" && /流量|精选配件/.test(item.title)) return false;
      return true;
    })
    .map(stripNestedSponsorCards);
  return true;
}

function handlePageDataList(obj) {
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  obj.data = obj.data
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (isAdItem(item)) return false;
      if (item.entityTemplate === "imageScaleCard") return false;
      if (item.title === "酷安热搜") return false;
      if (typeof item.title === "string" && /流量|精选配件/.test(item.title)) return false;
      return true;
    })
    .map(stripNestedSponsorCards);
  return true;
}

function handleFeedDetail(obj) {
  if (!obj.data || typeof obj.data !== "object") return false;
  const replyKeys = ["hotReplyRows", "topReplyRows", "replyRows"];
  for (const k of replyKeys) {
    if (Array.isArray(obj.data[k]) && obj.data[k].length > 0) {
      obj.data[k] = obj.data[k].filter((item) => item && item.id && !isAdItem(item));
    }
  }
  const clearArrayKeys = ["detailSponsorCard", "include_goods", "include_goods_ids", "sponsorCard"];
  for (const k of clearArrayKeys) {
    if (obj.data[k] !== undefined && obj.data[k] !== null) {
      obj.data[k] = Array.isArray(obj.data[k]) ? [] : null;
    }
  }
  return true;
}

function handleReplyList(obj) {
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  obj.data = obj.data.filter((item) => item && item.id && !isAdItem(item));
  return true;
}

function handleRelatedRecommend(obj) {
  if (!args.filter_related) return false;
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  obj.data = obj.data
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (isAdItem(item)) return false;
      if (!item.id && !item.entityId) return false;
      if (typeof item.title === "string" && /值得买|红包|精选配件/.test(item.title)) return false;
      return true;
    })
    .map(stripNestedSponsorCards);
  return true;
}

function handleSearch(obj) {
  if (!args.filter_search_ads) return false;
  if (!Array.isArray(obj.data) || obj.data.length === 0) return false;
  obj.data = obj.data
    .filter((item) => {
      if (!item || typeof item !== "object") return false;
      if (isAdItem(item)) return false;
      if (item.entityTemplate === "imageScaleCard") return false;
      return true;
    })
    .map(stripNestedSponsorCards);
  return true;
}

if (!rawBody) {
  $done({});
} else {
  try {
    const obj = JSON.parse(rawBody);
    let modified = false;

    if (url.includes("/v6/main/init")) {
      modified = handleInit(obj);
    } else if (url.includes("/v6/main/indexV8")) {
      modified = handleIndexV8(obj);
    } else if (url.includes("/v6/page/dataList")) {
      modified = handlePageDataList(obj);
    } else if (url.includes("/v6/main/dataList") || url.includes("/v6/dataList")) {
      modified = handleMainDataList(obj);
    } else if (url.includes("/v6/feed/detail")) {
      modified = handleFeedDetail(obj);
    } else if (url.includes("/v6/feed/replyList")) {
      modified = handleReplyList(obj);
    } else if (url.includes("/v6/feed/relatedRecommendList")) {
      modified = handleRelatedRecommend(obj);
    } else if (url.includes("/v6/search")) {
      modified = handleSearch(obj);
    }

    if (modified) {
      $done({ body: JSON.stringify(obj) });
    } else {
      $done({});
    }
  } catch (_) {
    $done({});
  }
}

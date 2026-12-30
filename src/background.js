/**
 * Yangnex open-source background (local only).
 * - Forwards read-only seller-analytics requests to the user's own logged-in
 *   seller-backend tab (what_to_sell / search copy flag).
 * - Free RU->ZH translate via Google gtx endpoint.
 * - Favorite shops stored locally (chrome.storage.local).
 * No listing/publish, no cookie export, no cloud reporting, no candidate pool.
 */
const SELLER_PATTERNS = [
  'https://seller.ozon.ru/*',
  'https://seller.ozonru.cn/*',
  'https://seller.lotmi-market.com/*',
  'https://seller.lotmi.cn/*',
];
const NO_SELLER = '请先打开并登录卖家后台（seller.lotmi-market.com / seller.lotmi.cn / seller.ozon.ru / seller.ozonru.cn），保持该标签页开着';
const NO_1688 = '搜货源/匹配规格为完整版功能，请到 yangnex.com 购买完整版插件即可使用。开源版可自动获取商品数据、营销维度与重量尺寸并计算运费利润，采购成本请手动填写。';

async function sellerTabs() {
  try { return await chrome.tabs.query({ url: SELLER_PATTERNS }); } catch { return []; }
}
function sendToTab(tabId, msg) {
  return new Promise((resolve) => {
    try {
      chrome.tabs.sendMessage(tabId, msg, (resp) => {
        if (chrome.runtime.lastError) resolve(null);
        else resolve(resp || null);
      });
    } catch { resolve(null); }
  });
}
async function callSellerApi(sku, apiType, extra = {}) {
  const tabs = await sellerTabs();
  if (!tabs.length) return { success: false, error: 'NO_SELLER_TAB', message: NO_SELLER };
  let last = null;
  for (const tab of tabs) {
    const resp = await sendToTab(tab.id, { type: 'ZL_OZON_SELLER_API', sku: String(sku || ''), apiType, ...extra });
    if (resp && resp.success) return resp;
    if (resp) last = resp;
  }
  return last || { success: false, error: 'SELLER_TAB_DISCONNECTED', message: '卖家后台连接未就绪，请刷新卖家后台标签页后重试' };
}
async function loginStatus() {
  const tabs = await sellerTabs();
  if (!tabs.length) return { ok: true, ozon: 'invalid', '1688': 'unknown', ozonDetail: { note: NO_SELLER } };
  for (const tab of tabs) {
    const resp = await sendToTab(tab.id, { type: 'ZL_OZON_PING_SELLER' });
    if (resp && resp.ok && resp.companyId) {
      return { ok: true, ozon: 'valid', '1688': 'unknown', ozonDetail: { note: resp.origin || '' } };
    }
  }
  return { ok: true, ozon: 'unknown', '1688': 'unknown', ozonDetail: { note: '已打开卖家后台但未识别公司 ID，请确认已登录并刷新' } };
}
async function translateBatch(texts) {
  const uniq = [...new Set((Array.isArray(texts) ? texts : []).map((t) => String(t || '').replace(/\s+/g, ' ').trim()).filter((s) => s && s.length <= 400 && /[а-яё]/i.test(s)))].slice(0, 30);
  const map = {};
  for (const s of uniq) {
    try {
      const url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=ru&tl=zh-CN&dt=t&q=' + encodeURIComponent(s);
      const r = await fetch(url);
      if (!r.ok) continue;
      const j = await r.json();
      const zh = Array.isArray(j && j[0]) ? j[0].map((x) => (x && x[0]) || '').join('').trim() : '';
      if (zh) map[s] = zh;
    } catch { /* ignore */ }
  }
  return { ok: true, map, source: 'google' };
}
const FAV_SHOP_KEY = 'yangnex_open_favorite_shops';
async function favShops() {
  const o = await chrome.storage.local.get([FAV_SHOP_KEY]);
  return (o && o[FAV_SHOP_KEY]) || {};
}


// ---- read-only packaging parser (方案B) ----
// Shapes: [{key,value}] [{id,values:[{value}]}] {9454:300} {9454:{value:300}}
// grouped/nested characteristics; values may carry units ("300 мм", "30 см", "0,45 кг").
function attrTexts(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) return raw.flatMap(attrTexts);
  if (typeof raw === 'object') {
    const inner = raw.value ?? raw.text ?? raw.name ?? raw.title ?? raw.dictionaryValue ?? raw.content;
    return inner == null ? [] : attrTexts(inner);
  }
  const t = String(raw).trim();
  return t ? [t] : [];
}
function flattenAttrs(attrs) {
  let a = attrs;
  if (typeof a === 'string') { try { a = JSON.parse(a); } catch { return []; } }
  const out = [];
  const pushOne = (it) => {
    if (!it || typeof it !== 'object') return;
    const groups = [it.characteristics, it.attributes, it.items, it.list, it.short];
    let grouped = false;
    for (const g of groups) if (Array.isArray(g) && g.length && typeof g[0] === 'object') { grouped = true; g.forEach(pushOne); }
    if (grouped && !('key' in it || 'id' in it || 'value' in it || 'values' in it)) return;
    out.push(it);
  };
  if (Array.isArray(a)) a.forEach(pushOne);
  else if (a && typeof a === 'object') {
    for (const [k, v] of Object.entries(a)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && ('characteristics' in v || 'attributes' in v)) { pushOne(v); continue; }
      out.push({ key: k, name: (v && typeof v === 'object' && !Array.isArray(v)) ? (v.name || v.title || '') : '',
        values: attrTexts(v && typeof v === 'object' && !Array.isArray(v) ? (v.values ?? v.value ?? v.content ?? v.text ?? v) : v) });
    }
  }
  return out;
}
function numOf(text) {
  const m = String(text ?? '').replace(/\s/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/);
  const n = m ? Number(m[0]) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
}
function parsePackagingAttrs(item) {
  const raw = { lengthCm: null, widthCm: null, heightCm: null };
  let gross = null, net = null;
  const sources = [item && item.attributes, item && item.characteristics, item && item.productAttributes];
  const entries = sources.flatMap(flattenAttrs);
  const sideById = { '9454': 'lengthCm', '9455': 'widthCm', '9456': 'heightCm' };
  const sideByName = [
    ['lengthCm', /^(length|длина|长度|长|глубина|depth|package[_\s-]?length|упаковк.*длин)/i],
    ['widthCm', /^(width|ширина|宽度|宽|package[_\s-]?width|упаковк.*ширин)/i],
    ['heightCm', /^(height|высота|高度|高|package[_\s-]?height|упаковк.*высот)/i],
  ];
  const toCm = (n, text, idUnitMm) => {
    const cmUnit = /см|cm|厘米/i.test(text) && !/мм|mm|毫米/i.test(text);
    const mmUnit = /мм|mm|毫米/i.test(text);
    const v = mmUnit || (idUnitMm && !cmUnit) ? n / 10 : n;
    return Math.round(v * 10) / 10;
  };
  for (const it of entries) {
    const key = String(it.key ?? it.id ?? it.attributeId ?? it.attribute_id ?? '');
    const name = String(it.name || it.title || it.attributeName || '');
    const values = attrTexts(it.values ?? it.value ?? it.content ?? it.text ?? it.dictionaryValue);
    const first = values[0] || '';
    const triple = String(first).replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*[xх×*]\s*(\d+(?:\.\d+)?)\s*[xх×*]\s*(\d+(?:\.\d+)?)/i);
    if (triple && (/габарит|размер|尺寸|长宽高|упаковк/i.test(name) || sideByName.some(([, re]) => re.test(name)))) {
      ['lengthCm', 'widthCm', 'heightCm'].forEach((f, i) => {
        if (raw[f] == null) raw[f] = toCm(Number(triple[i + 1]), name + ' ' + first, false);
      });
      continue;
    }
    const n = numOf(first);
    if (n == null) continue;
    if (sideById[key]) { raw[sideById[key]] = toCm(n, first, true); continue; }
    if (key === '4497') { if (gross == null) gross = n; continue; }
    if (key === '4383') { if (net == null) net = n; continue; }
    if (/^(weight|вес|масса|重量|毛重|净重|package[_\s-]?weight|упаковк.*вес)/i.test(name)) {
      const hint = name + ' ' + first;
      const g = /кг|kg|公斤/i.test(hint) && !/грамм|\bg\b|克/i.test(hint) ? Math.round(n * 1000)
        : /грамм|\bg\b|克/i.test(hint) ? Math.round(n)
        : n <= 20 ? Math.round(n * 1000) : Math.round(n);
      if (/нетто|净重/i.test(name)) { if (net == null) net = g; }
      else if (gross == null) gross = g;
      continue;
    }
    for (const [f, re] of sideByName) {
      if (re.test(name) && raw[f] == null) raw[f] = toCm(n, name + ' ' + first, false);
    }
  }
  // direct fields fallback (units unknown: >50 treated as mm)
  const direct = [
    ['lengthCm', item && (item.packageLength ?? item.length)],
    ['widthCm', item && (item.packageWidth ?? item.width)],
    ['heightCm', item && (item.packageHeight ?? item.height)],
  ];
  for (const [f, v] of direct) {
    if (raw[f] == null) { const n = numOf(v); if (n != null) raw[f] = toCm(n, '', n > 50); }
  }
  if (gross == null && net == null) { const n = numOf(item && (item.packageWeight ?? item.weight)); if (n != null) gross = n <= 20 ? Math.round(n * 1000) : Math.round(n); }
  const weight = gross ?? net;
  return {
    ok: !!(weight || raw.lengthCm || raw.widthCm || raw.heightCm),
    weightG: weight ? Math.round(weight) : null,
    netWeightG: net ? Math.round(net) : null,
    lengthCm: raw.lengthCm, widthCm: raw.widthCm, heightCm: raw.heightCm,
  };
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const type = msg && msg.type;
  const done = (v) => sendResponse(v);
  (async () => {
    try {
      switch (type) {
        case 'ZL_OZON_SELLER_ANALYTICS':
        case 'CROSS_TAB_OZON_REQUEST': {
          const sku = String(msg.sku || '').trim();
          if (!sku) return done({ ok: false, error: '缺少 SKU' });
          const resp = await callSellerApi(sku, msg.apiType || 'sales');
          if (!resp.success) return done({ ok: false, error: resp.error || 'NO_SELLER_TAB', message: resp.message || NO_SELLER, sku });
          const items = (resp.data && (resp.data.items || (resp.data.data && resp.data.data.items))) || [];
          return done({ ok: true, data: resp.data, item: Array.isArray(items) && items.length ? items[0] : null, sku, via: 'seller-tab' });
        }
        case 'ZL_OZON_SEARCH_COPY_FLAG': {
          const sku = String(msg.sku || '').trim();
          if (!sku) return done({ ok: false, error: '缺少 SKU' });
          const resp = await callSellerApi(sku, 'search-sku-base');
          if (!resp.success) return done({ ok: false, error: resp.error || 'SEARCH_FAILED', message: resp.message, sku });
          const raw = JSON.stringify(resp.data || {});
          const m = raw.match(/"is_copy_allowed"\s*:\s*(true|false)/);
          return done({ ok: true, sku, isCopyAllowed: m ? m[1] === 'true' : null, via: 'seller-tab' });
        }
        case 'ZL_OZON_READONLY_PACKAGING': {
          // Read-only weight/dims auto-fetch (方案B：不截流、不建草稿/不上架):
          // parse what_to_sell packaging attributes in any shape; partial
          // sides are returned as-is instead of being dropped.
          const sku = String(msg.sku || '').trim();
          if (!sku) return done({ ok: false, error: '缺少 SKU' });
          const resp = await callSellerApi(sku, 'sales');
          if (!resp.success) return done({ ok: false, error: resp.error || 'NO_SELLER_TAB', message: resp.message || NO_SELLER, sku });
          const items = (resp.data && (resp.data.items || (resp.data.data && resp.data.data.items))) || [];
          const item = (Array.isArray(items) && items.find((x) => String(x && x.sku) === sku)) || (Array.isArray(items) ? items[0] : null) || {};
          const pack = parsePackagingAttrs(item);
          pack.sku = sku;
          pack.via = 'what_to_sell-attributes';
          if (!pack.ok) pack.error = '该商品营销数据未返回包装重量/尺寸';
          return done(pack);
        }
        case 'ZL_OZON_LOGIN_STATUS':
          return done(await loginStatus());
        case 'ZL_OZON_FREE_TRANSLATE':
          return done(await translateBatch(msg.payload && msg.payload.texts));
        case 'ZL_OZON_OPEN_1688_LOGIN':
          await chrome.tabs.create({ url: 'https://www.1688.com/' });
          return done({ ok: true });
        case 'ZL_OZON_AUTO_SOURCE':
        case 'ZL_SOURCE_DETAIL':
        case 'ZL_OZON_SOURCE_DETAIL':
        case 'ZL_OZON_SOURCE_FREIGHT':
        case 'ZL_OZON_DIMS':
          return done({ ok: false, error: NO_1688 });
        case 'ZL_FAVORITE_SHOP_CHECK': {
          const all = await favShops();
          return done({ ok: true, favorited: !!all[String(msg.sellerKey || '')] });
        }
        case 'ZL_FAVORITE_SHOP_ADD': {
          const p = msg.payload || {};
          const key = String(p.sellerKey || '');
          if (!key) return done({ ok: false, error: '缺少店铺标识' });
          const all = await favShops();
          all[key] = { ...p, savedAt: Date.now() };
          await chrome.storage.local.set({ [FAV_SHOP_KEY]: all });
          return done({ ok: true, shop: all[key] });
        }
        case 'ZL_OZON_CANDIDATE_ONLY': {
          // Local-only pool (open-source): stored in chrome.storage.local, never uploaded.
          const raw = (msg.payload && msg.payload.raw) || {};
          const sku = String(raw.sku || raw.sourceId || '');
          if (!sku) return done({ ok: false, error: '缺少 SKU' });
          const key = 'yangnex_open_local_pool';
          const o = await chrome.storage.local.get([key]);
          const pool = (o && o[key]) || {};
          pool[sku] = { ...raw, sourceUrl: msg.payload.sourceUrl || raw.url || '', savedAt: Date.now() };
          await chrome.storage.local.set({ [key]: pool });
          return done({ ok: true, local: true, sku });
        }
        case 'ZL_FEEDBACK_STATS':
          return done({ ok: true, stats: null });
        case 'ZL_RECORD_FEEDBACK':
          return done({ ok: true });
        default:
          return done({ ok: false, error: '开源版不支持该操作（无上架/云端/候选池）' });
      }
    } catch (e) {
      return done({ ok: false, error: String((e && e.message) || e) });
    }
  })();
  return true;
});

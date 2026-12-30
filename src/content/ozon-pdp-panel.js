(() => {
  // src/content/ozon-pdp-panel.js
  (function() {
    "use strict";
    if (window.__zlJinhePdpPanel) return;
    window.__zlJinhePdpPanel = true;
    var ROOT_ID = "__zl-jinhe-pdp";
    var POPUP_ID = "__zl-jinhe-rank-popup";
    var DIALOG_ID = "__zl-jinhe-margin-dialog";
    var SHELVE_ID = "__zl-open-unused";
    var TIP_ID = "__zl-jinhe-tip";
    var VERSION = "0.2.55";
    var YN_LOGO_SVG = '<svg width="100%" height="100%" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block"><rect width="120" height="120" rx="28" fill="#0d1b36"/><rect x="2" y="2" width="116" height="116" rx="26" stroke="#7dd3fc" stroke-width="3" opacity="0.8"/><polygon points="16,32 30,22 60,41 60,57" fill="#e0f2fe"/><polygon points="16,32 60,57 47,66 23,49" fill="#2563eb"/><polygon points="104,32 90,22 60,41 60,57" fill="#60a5fa"/><polygon points="104,32 97,49 73,66 60,57" fill="#bae6fd"/><polygon points="47,66 60,57 60,102 50,94" fill="#2563eb"/><polygon points="73,66 60,57 60,102 70,94" fill="#bae6fd"/><path d="M16 32 L30 22 L60 41 L90 22 L104 32 L97 49 L73 66 L70 94 L60 102 L50 94 L47 66 L23 49 Z" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/><path d="M60 41 V102 M16 32 L60 57 L104 32" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="57" r="4" fill="#fff"/></svg>';
    var YN_FAB_SVG = '<svg width="36" height="36" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block"><polygon points="16,32 30,22 60,41 60,57" fill="#e0f2fe"/><polygon points="16,32 60,57 47,66 23,49" fill="#2563eb"/><polygon points="104,32 90,22 60,41 60,57" fill="#60a5fa"/><polygon points="104,32 97,49 73,66 60,57" fill="#bae6fd"/><polygon points="47,66 60,57 60,102 50,94" fill="#2563eb"/><polygon points="73,66 60,57 60,102 70,94" fill="#bae6fd"/><path d="M16 32 L30 22 L60 41 L90 22 L104 32 L97 49 L73 66 L70 94 L60 102 L50 94 L47 66 L23 49 Z" stroke="#e0f2fe" stroke-width="2.1" stroke-linejoin="round"/><path d="M60 41 V102 M16 32 L60 57 L104 32" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="57" r="4" fill="#fff"/></svg>';
    var C = function() {
      return window.__zlOzonCore;
    };
    var PANEL_W = 420;
    var DOCK_CLS = "__zl-jinhe-docked";
    var LAYOUT_KEY = "zl_jinhe_panel_layout";
    var SNAPSHOT_KEY_PREFIX = "zl_jinhe_pdp_snapshot_v1:";
    var SNAPSHOT_VERSION = 1;
    var SOURCE_SORT_OPTIONS = [
      { key: "match_desc", label: "\u7EFC\u5408\u5339\u914D\u5206\uFF08\u63A8\u8350\uFF09" },
      { key: "visual_desc", label: "\u89C6\u89C9\u5339\u914D\u5EA6\u6700\u9AD8" },
      { key: "price_asc", label: "\u91C7\u8D2D\u4EF7\u4ECE\u4F4E\u5230\u9AD8" },
      { key: "orig_rank", label: "1688 \u539F\u59CB\u987A\u4F4D" }
    ];
    var autoSrc = { sku: "", inFlight: false, done: false };
    var AUTO_SRC_TIMEOUT_MS = 75e3;
    var SRC_CAND_MAX = 6;
    var srcVerify = { key: "", inFlight: false, done: false };
    var DETAIL_PROBE_TIMEOUT_MS = 95e3;
    var zlComposing = false;
    var LOGISTICS_PLANS = [
      { id: "land", name: "\u9646\u8FD0", duration: "10-15\u5929", available: true },
      { id: "land-air", name: "\u9646\u7A7A", duration: "7-10\u5929", available: false, reason: "\u5F53\u524D\u91CD\u91CF/\u5C3A\u5BF8\u4E0B\u8BE5\u7EBF\u8DEF\u4E0D\u53EF\u7528" },
      { id: "air", name: "\u7A7A\u8FD0", duration: "3-7\u5929", available: false, reason: "\u5F53\u524D\u91CD\u91CF/\u5C3A\u5BF8\u4E0B\u8BE5\u7EBF\u8DEF\u4E0D\u53EF\u7528" }
    ];
    var state = {
      item: null,
      analytics: null,
      analyticsStatus: "idle",
      analyticsMessage: "",
      follow: null,
      tab: "calc",
      rate: 11,
      form: defaultForm(),
      lastProfit: null,
      lastSuggest: null,
      submitting: false,
      banner: null,
      calcCollapsed: false,
      otherOpen: false,
      insightOpen: false,
      priceMode: "sale",
      quickMode: "",
      // favorable | medium | ''；默认不选中，点击后才高亮，避免误以为已自动调价
      gainMode: "",
      // floor | mid | target | ''；毛利快捷键选中态（底线/中目标/高目标）
      purQuick: "",
      // floor | mid | target | ''；采购利润率快捷键选中态（底线/中目标/高目标）
      rankQuick: "",
      // floor | mid | target | ''；排名快捷定价选中态（前/中/高排名）
      ceilingBase: "sale",
      // sale | cost | purchase；T2.1 采购上限反推分母显式切换
      refreshing: false,
      // 重新采集商品数据中（顶部刷新按钮转圈）
      capturing: false,
      // 正在截流（件重尺+营销+属性）
      captureSec: 0,
      // 截流已耗时（秒）
      capturedAt: 0,
      // 最近一次截流完成时间戳
      copyCapture: null,
      // 完整截流包（标题/类目/标签/简介/属性）
      dockMode: "dock",
      // dock | float
      floatPos: { left: null, top: 16 },
      dimsSource: "",
      // page | official | manual
      layoutReady: false,
      sourceSort: "match_desc",
      // 与终端同一套：综合匹配分 / 视觉匹配度 / 价格 / 原始顺位
      sourceCandidates: [],
      sourceVerify: null,
      // { state:'loading'|'ok'|'fail', specName, specImage, price, freight, skus, error }
      serverScore: null,
      // 2026-12-05：费用明细默认收起（核心数字在标题行右侧外显，点开才看逐项金额）
      feesOpen: false,
      // 2026-12-05：采购成本回填追踪。运费核到后把「货价+国内运费」写回输入框；
      // 用户手动改过采购成本就置空，后续运费到达不再覆盖。
      purchaseCostAuto: null,
      // 2026-12-05：规格缩略图网格是否展开全部（规格很多时默认只显示前 12 个）
      specsExpanded: false,
      prefs: { targetProfitRate: 50, midProfitRate: 20, floorProfitRate: 15, purFloorRate: 33, purMidRate: 50, purTargetRate: 80, rankFloorNo: 1, rankMidNo: 5, rankTargetNo: 10, skuPrefix: "JH", autoSourceSearch: false, marketingExpanded: true, sourceSort: "match_desc" }
    };
    function defaultForm() {
      return {
        sellPriceCny: "",
        sellPriceRub: "",
        purchasePriceCny: "",
        purchaseUrl: "",
        shipFrom: "",
        shipFromManual: false,
        warehouseTarget: "",
        warehouseManual: false,
        weightG: "",
        lengthCm: "",
        widthCm: "",
        heightCm: "",
        freightCny: "",
        freightManual: false,
        domesticFreightCny: "1.5",
        vatRatePct: "22",
        // 2026-12-27：2027 俄罗斯进口 VAT 默认自动加 22%（价内税 22÷122=18.03%），独立于广告费
        adRate: "5",
        // 2026-12-27：纯广告费占比默认 5%（已与 VAT 22% 拆分，避免重复计税）
        miscRate: "5",
        commissionRate: "",
        commissionManual: false,
        sellPriceManual: false,
        volumeMode: "actual",
        // 不计抛
        logisticsId: "land"
      };
    }
    function esc(s) {
      return C() ? C().esc(s) : String(s == null ? "" : s);
    }
    function n(v) {
      return C() ? C().num(v) : parseFloat(v) || null;
    }
    function r2(v) {
      return C() && C().round2 ? C().round2(v) : Math.round(Number(v) * 100) / 100;
    }
    function fmtSell1(v) {
      var num = n(v);
      return num == null || !isFinite(num) ? String(v == null ? "" : v) : num.toFixed(1);
    }
    function digitCls(v) {
      var s = String(v == null ? "" : v);
      var intPart = s.split(".")[0].replace(/[^0-9]/g, "");
      var digits = intPart.length;
      if (digits >= 6) return " dig6";
      if (digits === 5) return " dig5";
      if (digits === 4) return " dig4";
      return "";
    }
    function currentTiers() {
      var a = state.analytics;
      var api = a && a._commissionFromApi ? {
        lte1500: a.rfbs_leq_1500,
        lte5000: a.rfbs_leq_5000,
        gt5000: a.rfbs_gt_5000
      } : null;
      var cat = a && a.category || state.item && state.item.category || "";
      if (C() && C().lookupCommissionTiers) {
        var looked = C().lookupCommissionTiers(cat, api);
        state.commissionMeta = looked;
        return looked;
      }
      return C() && C().DEFAULT_TIERS || typeof globalThis !== "undefined" && globalThis.ZLFeeModel && globalThis.ZLFeeModel.DEFAULT_COMMISSION_TIERS || { lte1500: 12, lte5000: 14, gt5000: 20 };
    }
    function visibleLogisticsPlans() {
      return LOGISTICS_PLANS.filter(function(plan) {
        return !!plan.available;
      });
    }
    function applyPrefDefaults(prefs) {
      prefs = prefs && prefs.prefs ? prefs.prefs : prefs || {};
      if (prefs.domesticFreightCny != null && prefs.domesticFreightCny !== "") state.form.domesticFreightCny = String(prefs.domesticFreightCny);
      if (prefs.vatSplitV1 !== true) {
        var migratedAd = "5";
        if (prefs.adRate != null && prefs.adRate !== "") {
          var oldAd = Number(prefs.adRate);
          if (isFinite(oldAd)) {
            migratedAd = oldAd === 22 ? "5" : oldAd > 22 ? String(r2(oldAd - 22)) : String(prefs.adRate);
          }
        }
        state.form.adRate = migratedAd;
        state.form.vatRatePct = "22";
        if (C() && C().savePrefs) C().savePrefs({ prefs: { adRate: migratedAd, vatRatePct: "22", adRateV2: true, vatSplitV1: true } });
      } else {
        state.form.adRate = prefs.adRate != null && prefs.adRate !== "" ? String(prefs.adRate) : "5";
        state.form.vatRatePct = prefs.vatRatePct != null && prefs.vatRatePct !== "" ? String(prefs.vatRatePct) : "22";
      }
      if (prefs.miscRate != null && prefs.miscRate !== "") state.form.miscRate = String(prefs.miscRate);
      if (prefs.shipFrom && !state.form.shipFrom) state.form.shipFrom = String(prefs.shipFrom);
      if (prefs.targetRateV2 !== true) {
        state.prefs.targetProfitRate = 50;
        if (C() && C().savePrefs) C().savePrefs({ prefs: { targetProfitRate: 50, targetRateV2: true } });
      } else if (prefs.targetProfitRate != null && prefs.targetProfitRate !== "") {
        state.prefs.targetProfitRate = Number(prefs.targetProfitRate);
      }
      if (prefs.floorRateV2 !== true) {
        var migratedFloor = prefs.floorProfitRate != null && prefs.floorProfitRate !== "" && Number(prefs.floorProfitRate) !== 10 ? Number(prefs.floorProfitRate) : 15;
        state.prefs.floorProfitRate = migratedFloor;
        if (C() && C().savePrefs) C().savePrefs({ prefs: { floorProfitRate: migratedFloor, floorRateV2: true } });
      } else if (prefs.floorProfitRate != null && prefs.floorProfitRate !== "") {
        state.prefs.floorProfitRate = Number(prefs.floorProfitRate);
      }
      state.prefs.midProfitRate = prefs.midProfitRate != null && prefs.midProfitRate !== "" ? Number(prefs.midProfitRate) : 20;
      if (prefs.skuPrefix != null) state.prefs.skuPrefix = String(prefs.skuPrefix);
      if (prefs.purRateV2 !== true) {
        var migratedPurFloor = prefs.purFloorRate != null && prefs.purFloorRate !== "" && Number(prefs.purFloorRate) !== 50 ? Number(prefs.purFloorRate) : 33;
        var migratedPurTarget = prefs.purTargetRate != null && prefs.purTargetRate !== "" && Number(prefs.purTargetRate) !== 100 ? Number(prefs.purTargetRate) : 80;
        state.prefs.purFloorRate = migratedPurFloor;
        state.prefs.purTargetRate = migratedPurTarget;
        if (C() && C().savePrefs) C().savePrefs({ prefs: { purFloorRate: migratedPurFloor, purTargetRate: migratedPurTarget, purRateV2: true } });
      } else {
        if (prefs.purFloorRate != null && prefs.purFloorRate !== "") state.prefs.purFloorRate = Number(prefs.purFloorRate);
        if (prefs.purTargetRate != null && prefs.purTargetRate !== "") state.prefs.purTargetRate = Number(prefs.purTargetRate);
      }
      state.prefs.purMidRate = prefs.purMidRate != null && prefs.purMidRate !== "" ? Number(prefs.purMidRate) : 50;
      state.prefs.rankFloorNo = prefs.rankFloorNo != null && prefs.rankFloorNo !== "" ? Math.floor(Number(prefs.rankFloorNo)) : 1;
      state.prefs.rankMidNo = prefs.rankMidNo != null && prefs.rankMidNo !== "" ? Math.floor(Number(prefs.rankMidNo)) : 5;
      state.prefs.rankTargetNo = prefs.rankTargetNo != null && prefs.rankTargetNo !== "" ? Math.floor(Number(prefs.rankTargetNo)) : 10;
      state.prefs.autoSourceSearch = prefs.autoSourceSearch === true;
      state.prefs.marketingExpanded = prefs.marketingExpanded !== false;
      if (prefs.sourceSort && SOURCE_SORT_OPTIONS.some(function(o) {
        return o.key === prefs.sourceSort;
      })) {
        state.prefs.sourceSort = prefs.sourceSort;
        state.sourceSort = prefs.sourceSort;
      }
    }
    function autoSourceEnabled() {
      return !!(state.prefs && state.prefs.autoSourceSearch === true);
    }
    function marketingExpanded() {
      return !(state.prefs && state.prefs.marketingExpanded === false);
    }
    function purFloorRate() {
      var v = n(state.prefs && state.prefs.purFloorRate);
      return v != null && v > 0 ? v : 33;
    }
    function purMidRate() {
      var v = n(state.prefs && state.prefs.purMidRate);
      return v != null && v > 0 ? v : 50;
    }
    function purTargetRate() {
      var v = n(state.prefs && state.prefs.purTargetRate);
      return v != null && v > 0 ? v : 80;
    }
    function targetProfitRate() {
      var v = state.prefs && state.prefs.targetProfitRate;
      v = n(v);
      return v != null && v > 0 ? v : 50;
    }
    function floorProfitRate() {
      var v = state.prefs && state.prefs.floorProfitRate;
      v = n(v);
      return v != null && v > 0 ? v : 15;
    }
    function midProfitRate() {
      var v = n(state.prefs && state.prefs.midProfitRate);
      return v != null && v > 0 ? v : 20;
    }
    function rankFloorNo() {
      var v = Math.floor(n(state.prefs && state.prefs.rankFloorNo) || 0);
      return v >= 1 ? v : 1;
    }
    function rankMidNo() {
      var v = Math.floor(n(state.prefs && state.prefs.rankMidNo) || 0);
      return v >= 1 ? v : 5;
    }
    function rankTargetNo() {
      var v = Math.floor(n(state.prefs && state.prefs.rankTargetNo) || 0);
      return v >= 1 ? v : 10;
    }
    function rankNoOf(mode) {
      return mode === "floor" ? rankFloorNo() : mode === "mid" ? rankMidNo() : rankTargetNo();
    }
    function rankBackendPriceOf(mode) {
      var rankNo = rankNoOf(mode);
      return C() && C().backendPriceAtRank ? C().backendPriceAtRank(state.follow && state.follow.sellers, rankNo) : null;
    }
    function skuPrefix() {
      var pfx = state.prefs && state.prefs.skuPrefix;
      return pfx == null ? "JH" : String(pfx);
    }
    function currentVatRatePct() {
      var f = state.form || {};
      if (f.vatRatePct != null && f.vatRatePct !== "") {
        var v = Number(f.vatRatePct);
        return isFinite(v) && v >= 0 ? v : 0;
      }
      if (state.cloudRates && state.cloudRates.vatRatePct != null && isFinite(Number(state.cloudRates.vatRatePct))) {
        return Math.max(0, Number(state.cloudRates.vatRatePct));
      }
      return 22;
    }
    function vatShareFromRate(ratePct) {
      var r = Number(ratePct || 0);
      if (!isFinite(r) || r <= 0) return 0;
      return C() && C().vatRateToShare ? C().vatRateToShare(r) : r2(r / (100 + r) * 100);
    }
    function fetchCloudFeeRates() { /* open-source: no cloud fee sync; VAT default 22%, editable in settings */ }
    function offerSkuFloorInfo() {
      var purchase = n(state.form && state.form.purchasePriceCny);
      if (!(purchase > 0) || !C() || !C().invertSellForMargin) return null;
      var input = formNums();
      var minVatShare = C() && C().VAT22_SHARE_PCT || 18.03;
      if ((Number(input.vatSharePct) || 0) < minVatShare) {
        input = Object.assign({}, input, { vatSharePct: minVatShare });
      }
      var inv = C().invertSellForMargin(input, floorProfitRate());
      return inv && inv.ok && inv.sellCny > 0 ? inv : null;
    }
    function offerSkuBaseCode() {
      var sku = String(state.item && (state.item.sku || state.item.sourceId) || "").replace(/[^0-9]/g, "");
      if (!sku) return "";
      var inv = offerSkuFloorInfo();
      var floorCny = inv ? inv.sellCny : null;
      if (C() && C().buildOfferBase) {
        return C().buildOfferBase({
          prefix: skuPrefix(),
          sourcePlatform: "ozon",
          sourceId: sku,
          floorCny
        });
      }
      var pfx = String(skuPrefix() || "JH").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8) || "JH";
      return pfx + "-O" + sku + (floorCny != null && floorCny > 0 ? "-P" + Math.max(1, Math.ceil(floorCny)) : "");
    }
    function storeOfferIdOf(baseCode, shopCode, mode) {
      var base = baseCode || offerSkuBaseCode();
      if (!base) return "";
      if (C() && C().deriveStoreOfferId) {
        return C().deriveStoreOfferId(base, shopCode || "store1", mode || "follow", 1);
      }
      var sc = String(shopCode || "store1").trim().toLowerCase();
      var m = sc.match(/^store(\d+)$/);
      var short = m ? "S" + m[1] : sc.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "S0";
      return (base + "-" + short + "F").slice(0, 50);
    }
    function offerSkuCode() {
      return offerSkuBaseCode();
    }
    function sellCny() {
      return n(state.form.sellPriceCny);
    }
    function hasExplicitPricing() {
      var f = state.form || {};
      return !!f.sellPriceManual || !!(state.gainMode || state.purQuick || state.rankQuick || state.quickMode);
    }
    function sellRubOf(cny) {
      var c = n(cny);
      if (c == null) return null;
      return r2(c * (state.rate || (C() && C().DEFAULT_RATE || 12.3651)));
    }
    function freightOpts() {
      return { name: "OGL", volumeMode: state.form.volumeMode, priceRub: sellRubOf(state.form.sellPriceCny) };
    }
    function formNums() {
      var f = state.form;
      var cny = n(f.sellPriceCny);
      var rub = sellRubOf(cny);
      var w = n(f.weightG);
      var L = n(f.lengthCm), W = n(f.widthCm), H = n(f.heightCm);
      var freight;
      if (f.freightManual && f.freightCny !== "") freight = n(f.freightCny) || 0;
      else {
        var est = C().estimateFreightCny(w, L, W, H, freightOpts());
        freight = est.freightCny;
        if (!f.freightManual) f.freightCny = freight != null ? String(freight) : "";
      }
      var tiers = currentTiers();
      var comm = f.commissionManual && f.commissionRate !== "" ? n(f.commissionRate) : C().pickCommissionRate(rub, tiers);
      if (!f.commissionManual) f.commissionRate = comm != null ? String(comm) : "";
      var cr = state.cloudRates || null;
      var vatRate = currentVatRatePct();
      var vatShare = vatShareFromRate(vatRate);
      return {
        sellPriceCny: cny,
        sellPriceRub: rub,
        purchasePriceCny: n(f.purchasePriceCny) || 0,
        freightCny: freight,
        domesticFreightCny: n(f.domesticFreightCny) || 0,
        labelingFeeCny: cr && cr.labelFeeCny != null ? n(cr.labelFeeCny) : 0,
        orderFeePct: 0,
        withdrawPct: cr && cr.withdrawPct != null ? n(cr.withdrawPct) : void 0,
        vatSharePct: vatShare,
        adRate: n(f.adRate) || 0,
        miscRate: n(f.miscRate) || 0,
        commissionRate: comm,
        cnyToRubRate: state.rate,
        weightG: w,
        lengthCm: L,
        widthCm: W,
        heightCm: H,
        tiers
      };
    }
    function recompute() {
      if (!C()) return;
      var input = formNums();
      state.lastProfit = C().calculateProfit(input);
      state.lastSuggest = C().suggestSellPrice(input);
    }
    function sellerPriceList() {
      var follow = state.follow || {};
      var fromSellers = (follow.sellers || []).map(function(s) {
        if (typeof s !== "object") return n(s);
        if (C() && C().sortPriceCny) return C().sortPriceCny(s);
        return s.greenCny != null ? s.greenCny : s.blackCny != null ? s.blackCny : null;
      }).filter(function(x) {
        return x != null && x > 0;
      });
      if (fromSellers.length) return fromSellers;
      if (follow.sellerPrices && follow.sellerPrices.length) return follow.sellerPrices;
      return [];
    }
    function rankInfo() {
      if (!C() || !C().rankAmongSellers) return { rank: 0, total: 0, previousPrice: null, lowestPrice: null, rankCapped: false };
      return C().rankAmongSellers(
        sellCny(),
        sellerPriceList(),
        state.follow && state.follow.count,
        state.follow && state.follow.minPrice
      );
    }
    function blackPriceCny() {
      var item = state.item || {};
      if (item.blackPriceCny != null) return n(item.blackPriceCny);
      if (item.originalPriceCny != null) return n(item.originalPriceCny);
      if (item.originalPrice != null && item.price != null && Number(item.originalPrice) !== Number(item.price)) {
        return r2(Number(item.originalPrice) / (state.rate || (C() && C().DEFAULT_RATE || 12.3651)));
      }
      var follow = state.follow || {};
      var sku = String(item.sku || item.sourceId || "");
      var hit = (follow.sellers || []).find(function(s) {
        return s && String(s.sku) === sku && s.blackCny;
      });
      if (hit) return hit.blackCny;
      return null;
    }
    var CSS = "#" + ROOT_ID + "{position:fixed;top:0;right:0;width:" + PANEL_W + 'px;height:100vh;z-index:2147483646;font:13px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#001a34;background:#f3f5f7;box-shadow:-6px 0 24px rgba(0,30,85,.08);transform:translateX(100%);transition:transform .2s ease,box-shadow .2s ease}#' + ROOT_ID + ".zl-open{transform:translateX(0)}#" + ROOT_ID + ".zl-float{right:auto;height:auto;max-height:calc(100vh - 16px);border-radius:12px;box-shadow:0 12px 40px rgba(0,30,85,.22);transform:none}#" + ROOT_ID + ".zl-float.zl-open{transform:none}#" + ROOT_ID + ".zl-dragging{transition:none;user-select:none}#" + ROOT_ID + ".zl-float .mz-bd{height:auto;max-height:calc(100vh - 102px)}html." + DOCK_CLS + "{margin-right:var(--zl-jinhe-panel-w," + PANEL_W + "px)!important;overflow-x:hidden!important}html." + DOCK_CLS + " body{width:auto!important;max-width:100%!important}#" + ROOT_ID + " *{box-sizing:border-box}#" + ROOT_ID + " .mz-hd{display:flex;align-items:center;gap:8px;padding:10px 12px;background:#fff;border-bottom:1px solid #f1f5f9;min-height:46px}#" + ROOT_ID + " .mz-logo{width:28px;height:28px;border-radius:8px;background:transparent;display:flex;align-items:center;justify-content:center;flex:none;overflow:hidden}#" + ROOT_ID + ' .mz-hd-title{flex:1;font-family:"Inter","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:17px;font-weight:900;letter-spacing:-.035em;color:#0f172a;min-width:0;white-space:nowrap}#' + ROOT_ID + " .mz-hd-title .yn-nex{background:linear-gradient(135deg,#2563eb 0%,#06b6d4 100%);-webkit-background-clip:text;background-clip:text;color:transparent}#" + ROOT_ID + " a.mz-hd-title{text-decoration:none;cursor:pointer}#" + ROOT_ID + " .mz-hd-title .yn-com{font-size:.95em;font-weight:800;letter-spacing:0;color:#64748b;margin-left:1px;vertical-align:baseline}#" + ROOT_ID + " a.mz-hd-title:hover .yn-com{color:#005bff}#" + ROOT_ID + " .mz-tools{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;padding:6px 12px;background:#f8fafc;border-bottom:1px solid #eef1f5}#" + ROOT_ID + " .mz-tools .mz-dockbtn{width:100%;height:26px;padding:0 4px;font-size:11.5px;font-weight:600;border-radius:7px;justify-content:center;min-width:0}#" + ROOT_ID + " .mz-drag{cursor:grab;color:#8a94a0;font-size:14px;letter-spacing:-2px;padding:4px 2px 4px 0;flex:none;user-select:none;line-height:1}#" + ROOT_ID + " .mz-drag:active{cursor:grabbing}#" + ROOT_ID + " .mz-hd{cursor:grab;user-select:none}#" + ROOT_ID + " .mz-dockbtn,#" + ROOT_ID + " .mz-close{display:flex;align-items:center;justify-content:center;border:1px solid #e5eaf0;background:#fff;color:#5c6773;cursor:pointer;font-size:11.5px;padding:3px 6px;border-radius:8px;flex:none;white-space:nowrap}#" + ROOT_ID + " .mz-close{width:26px;height:26px;padding:0;font-size:16px;line-height:1}#" + ROOT_ID + " .mz-dockbtn:hover,#" + ROOT_ID + " .mz-close:hover{border-color:#005bff;color:#005bff}@keyframes mzSpin{from{transform:rotate(0deg)}to{transform:rotate(360deg)}}#" + ROOT_ID + " .mz-spin{display:inline-block;animation:mzSpin 1s linear infinite}#" + ROOT_ID + " .mz-capture{min-width:54px;justify-content:center;padding:3px 6px}#" + ROOT_ID + " .mz-capture:hover:not([disabled]){border-color:#059669;color:#059669}#" + ROOT_ID + " .mz-capture[disabled]{opacity:.72;cursor:default}#" + ROOT_ID + " .mz-capture.on{border-color:#059669;color:#059669;background:#ecfdf5}#" + ROOT_ID + " .mz-refresh{min-width:50px;justify-content:center;padding:3px 6px}#" + ROOT_ID + " .mz-refresh:hover:not([disabled]){border-color:#1668ff;color:#1668ff}#" + ROOT_ID + " .mz-refresh[disabled]{opacity:.65;cursor:default}#" + ROOT_ID + " .mz-refresh.on{border-color:#1668ff;color:#1668ff;background:#f5f9ff}#" + ROOT_ID + " .mz-tr-btn{min-width:28px;padding:3px 6px;font-weight:700}#" + ROOT_ID + " .mz-tr-btn.on{border-color:#2563eb;color:#1d4ed8;background:#eff6ff}#" + ROOT_ID + " .mz-authchip{display:flex;align-items:center;justify-content:center;gap:4px;border:1px solid #e5eaf0;background:#fff;color:#64748b;cursor:pointer;font-size:11px;font-weight:700;padding:4px 8px;border-radius:999px;flex:none;white-space:nowrap;user-select:none}#" + ROOT_ID + ' .mz-authchip::before{content:"";width:6px;height:6px;border-radius:50%;background:currentColor;flex:none;opacity:.85}#' + ROOT_ID + " .mz-authchip.ok{background:#f0fdf4;border-color:#bbf7d0;color:#16a34a}#" + ROOT_ID + " .mz-authchip.bad{background:#fef2f2;border-color:#fecaca;color:#dc2626}#" + ROOT_ID + " .mz-authchip.warn{background:#fffbeb;border-color:#fde68a;color:#b45309}#" + ROOT_ID + " .mz-authchip.loading{color:#64748b}#" + ROOT_ID + " .mz-authchip.loading::before{background:#94a3b8;animation:zlAuthBlink 1s infinite}@keyframes zlAuthBlink{0%,100%{opacity:.25}50%{opacity:1}}#" + ROOT_ID + " .mz-authchip:hover{filter:brightness(.97)}#" + ROOT_ID + " .mz-tabs{display:flex;background:#fff;border-bottom:1px solid #eef1f5;padding:0 10px}#" + ROOT_ID + " .mz-tab{flex:none;padding:8px 14px 9px;font-size:13px;color:#8a94a0;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}#" + ROOT_ID + " .mz-tab.on{color:#005bff;font-weight:700;border-bottom-color:#005bff}#" + ROOT_ID + " .mz-top-banner{position:sticky;top:-10px;z-index:20;display:flex;align-items:center;gap:8px;margin:-10px 0 10px;padding:7px 10px;border-radius:9px;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;font-size:11.5px;font-weight:700;line-height:1.4;box-shadow:0 4px 14px rgba(30,64,175,.10)}#" + ROOT_ID + " .mz-top-banner .bn-tx{flex:1;min-width:0}#" + ROOT_ID + " .mz-top-banner .bn-x{flex:none;border:none;background:transparent;color:inherit;opacity:.65;font-size:15px;line-height:1;padding:0 2px;cursor:pointer}#" + ROOT_ID + " .mz-top-banner .bn-x:hover{opacity:1}#" + ROOT_ID + " .mz-top-banner.err{background:#fef2f2;border-color:#fecaca;color:#b91c1c}#" + ROOT_ID + " .mz-top-banner.cache{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}#" + ROOT_ID + " .mz-spin{width:13px;height:13px;flex:none;border:2px solid #93c5fd;border-top-color:#1d4ed8;border-radius:50%;animation:zl-spin .8s linear infinite}@keyframes zl-spin{to{transform:rotate(360deg)}}#" + ROOT_ID + " .zl-src-sortrow{grid-column:1 / -1;display:flex;align-items:center;gap:6px;margin:7px 0 6px;flex-wrap:nowrap;min-width:0}#" + ROOT_ID + " .zl-src-sortrow .lbl{font-size:11px;color:#64748b;font-weight:700;white-space:nowrap;flex:none}#" + ROOT_ID + ' .zl-src-sort{flex:1 1 90px;min-width:70px;max-width:150px;height:28px;border:1px solid #dbe4ef;border-radius:7px;padding:0 6px;font:600 11px/1 "Microsoft YaHei",sans-serif;color:#0f172a;background:#fff;cursor:pointer}#' + ROOT_ID + " .zl-resource-btn{flex:none;height:28px;padding:0 9px;border:1px solid #bfdbfe;border-radius:7px;background:#f8fbff;color:#1d4ed8;font-size:11px;font-weight:800;cursor:pointer;white-space:nowrap}#" + ROOT_ID + " .zl-resource-btn:hover{border-color:#1d4ed8;background:#eff6ff}#" + ROOT_ID + " .zl-resource-btn[disabled]{opacity:.6;cursor:default}#" + ROOT_ID + " .zl-resource-btn.zl-search-btn{border-color:#a7f3d0;background:#f0fdf6;color:#0b8a4b}#" + ROOT_ID + " .zl-resource-btn.zl-search-btn:hover{border-color:#0b8a4b;background:#e6f9ef}#" + ROOT_ID + " .zl-src-actbar{grid-column:1 / -1;display:grid;grid-template-columns:1.25fr 1fr 1fr;gap:6px;margin:4px 0 4px;min-width:0}#" + ROOT_ID + " .zl-src-actbar button{height:30px;padding:0 6px;border-radius:8px;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap;display:inline-flex;align-items:center;justify-content:center;gap:4px;min-width:0;overflow:hidden;text-overflow:ellipsis}#" + ROOT_ID + " .zl-src-actbar .zl-fs-mini-btn{border:none;background:linear-gradient(135deg,#005bff,#2563eb);color:#fff;box-shadow:0 2px 8px rgba(0,91,255,.18)}#" + ROOT_ID + " .zl-src-actbar .zl-fs-mini-btn:hover{filter:brightness(1.06)}#" + ROOT_ID + " .zl-spec-id-tag{font-size:10px;font-weight:600;color:#475569;background:#f1f5f9;border:1px solid #e2e8f0;border-radius:4px;padding:0 4px;margin-left:4px;font-family:Consolas,monospace}#" + ROOT_ID + " .mz-abn-tag{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:800;line-height:18px;background:#dc2626;color:#fff}#" + ROOT_ID + " .mz-st-tag{display:inline-block;padding:1px 7px;border-radius:10px;font-size:10px;font-weight:800;line-height:18px;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}#" + ROOT_ID + " .mz-insight{margin-top:6px;padding:8px;background:linear-gradient(180deg,#f8fbff,#f1f6ff);border:1px solid #e2ecfc;border-radius:12px;box-shadow:0 2px 8px rgba(15,23,42,.04)}#" + ROOT_ID + " .mz-insight-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px}#" + ROOT_ID + " .mz-insight-title{font-size:13px;font-weight:800;color:#0f172a}#" + ROOT_ID + " .mz-tags-row{display:flex;align-items:center;gap:6px;flex-wrap:wrap}#" + ROOT_ID + " .mz-itag{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;font-weight:800;line-height:18px}#" + ROOT_ID + " .mz-itag.brand-yes{background:#7c3aed;color:#fff}#" + ROOT_ID + " .mz-itag.brand-no{background:#e2e8f0;color:#334155}#" + ROOT_ID + " .mz-itag.new30,#" + ROOT_ID + " .mz-itag.age-new30{background:#16a34a;color:#fff}#" + ROOT_ID + " .mz-itag.new90,#" + ROOT_ID + " .mz-itag.age-new90{background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd}#" + ROOT_ID + " .mz-itag.new120,#" + ROOT_ID + " .mz-itag.age-mid{background:#f1f5f9;color:#475569;border:1px solid #e2e8f0}#" + ROOT_ID + " .mz-itag.old,#" + ROOT_ID + " .mz-itag.age-old{background:#f3f4f6;color:#64748b;border:1px solid #e5e7eb}#" + ROOT_ID + " .mz-itag.risk{background:#dc2626;color:#fff}#" + ROOT_ID + " .mz-can-tag{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11.5px;font-weight:800;line-height:18px}#" + ROOT_ID + " .mz-can-tag.ok{background:#dcfce7;color:#15803d}#" + ROOT_ID + " .mz-can-tag.no{background:#fee2e2;color:#b91c1c}#" + ROOT_ID + " .mz-can-tag.wait{background:#e2e8f0;color:#475569}#" + ROOT_ID + " .mz-worth.good{color:#15803d}#" + ROOT_ID + " .mz-worth.mid{color:#b45309}#" + ROOT_ID + " .mz-worth.low{color:#b91c1c}#" + ROOT_ID + " .mz-bt-hero{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}#" + ROOT_ID + " .mz-bt-card{display:flex;flex-direction:column;justify-content:space-between;min-width:0;padding:7px 9px;border-radius:9px;background:#fff;border:1px solid rgba(15,23,42,.08);box-shadow:0 1px 2px rgba(15,23,42,.03);cursor:help}#" + ROOT_ID + " .mz-bt-card.click{background:linear-gradient(135deg,#f5f9ff 0%,#e8f1ff 100%);border-color:#bfd6ff;cursor:pointer;transition:border-color .15s,box-shadow .15s,transform .15s}#" + ROOT_ID + " .mz-bt-card.click:hover{border-color:#005bff;box-shadow:0 3px 10px rgba(0,91,255,.14);transform:translateY(-1px)}#" + ROOT_ID + " .mz-bt-lbl{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;color:#64748b;font-weight:600;line-height:1.2}#" + ROOT_ID + " .mz-bt-lbl .go{color:#005bff;font-size:9.5px;font-weight:700;white-space:nowrap}#" + ROOT_ID + " .mz-bt-val{font-size:16px;font-weight:900;color:#0f172a;line-height:1.2;letter-spacing:-.02em;margin:3px 0 2px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:baseline;gap:4px}#" + ROOT_ID + " .mz-bt-val.blue{color:#005bff}#" + ROOT_ID + " .mz-bt-val small{font-size:10.5px;font-weight:700;color:#64748b}#" + ROOT_ID + " .mz-bt-val.blue small{color:#3b82f6}#" + ROOT_ID + " .mz-bt-val.sm{font-size:13px;font-weight:800}#" + ROOT_ID + " .mz-bt-sub{font-size:10.5px;font-weight:700;color:#005bff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}#" + ROOT_ID + " .mz-bt-sub.muted{color:#64748b;font-weight:600}#" + ROOT_ID + " .mz-bt-funnel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:6px 2px;border-radius:9px;background:#fff;border:1px solid rgba(15,23,42,.08);text-align:center}#" + ROOT_ID + " .mz-bt-funnel>div{min-width:0;padding:0 2px;border-left:1px solid rgba(15,23,42,.07);cursor:help}#" + ROOT_ID + " .mz-bt-funnel>div:first-child{border-left:none}#" + ROOT_ID + " .mz-bt-funnel .ck{font-size:9.5px;color:#64748b;display:block;line-height:1.2;margin-bottom:2px}#" + ROOT_ID + " .mz-bt-funnel .cv{font-size:11.5px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;white-space:nowrap}#" + ROOT_ID + " .mz-bt-funnel .cv.ctr{color:#ea580c}#" + ROOT_ID + " .mz-bt-funnel .cv.atc{color:#2563eb}#" + ROOT_ID + " .mz-bt-funnel .cv.good{color:#16a34a}#" + ROOT_ID + " .mz-bt-funnel .cv.warn{color:#d97706}#" + ROOT_ID + " .mz-bt-funnel .cv.bad{color:#dc2626}#" + ROOT_ID + " .mz-bt-funnel .cv.miss{color:#94a3b8;font-weight:600}#" + ROOT_ID + " .mz-ship{display:flex;flex-wrap:wrap;gap:6px;align-items:center;padding:8px 0 4px;font-size:12px;color:#334155}#" + ROOT_ID + " .mz-ship b{font-size:13px}#" + ROOT_ID + " .mz-stag{font-size:10px;padding:1px 6px;border-radius:8px;font-weight:700}#" + ROOT_ID + " .mz-stag.on{background:#fef2f2;color:#ef4444}#" + ROOT_ID + " .mz-stag.off{background:#f5f5f5;color:#64748b}#" + ROOT_ID + " .mz-set{padding:12px 14px 88px}#" + ROOT_ID + " .mz-set .row{margin:0 0 12px}#" + ROOT_ID + " .mz-set .row.mz-row-sw{display:flex;align-items:center;justify-content:space-between;gap:10px}#" + ROOT_ID + " .mz-set .mz-row-sw label{margin:0}#" + ROOT_ID + " .mz-switch{position:relative;display:inline-flex;flex:none;width:42px;height:24px}#" + ROOT_ID + " .mz-switch input{position:absolute;left:0;top:0;width:100%;height:100%;margin:0;opacity:0;cursor:pointer;z-index:2}#" + ROOT_ID + " .mz-switch i{position:absolute;left:0;top:0;width:42px;height:24px;border-radius:999px;background:#cbd5e1;transition:background .15s}#" + ROOT_ID + ' .mz-switch i:after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(15,23,42,.25);transition:transform .15s}#' + ROOT_ID + " .mz-switch.on i{background:#1668ff}#" + ROOT_ID + " .mz-switch.on i:after{transform:translateX(18px)}#" + ROOT_ID + " .mz-set label{display:block;font-size:12px;color:#334155;margin-bottom:4px}#" + ROOT_ID + " .mz-set .note{font-size:11px;color:#64748b;line-height:1.5;background:#f8fafc;border-radius:8px;padding:8px 10px}#" + ROOT_ID + " .mz-logi.solo{margin-bottom:8px}#" + ROOT_ID + " .mz-bd{height:calc(100vh - 86px);overflow-y:auto;padding:10px 10px 28px;background:#f3f5f7}#" + ROOT_ID + " .mz-card{background:#fff;border-radius:12px;padding:12px 12px 14px;box-shadow:0 8px 24px 18px rgba(0,30,85,.05)}#" + ROOT_ID + " .mz-sec-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px}#" + ROOT_ID + " .mz-sec-hd-hero{align-items:flex-start;gap:8px}#" + ROOT_ID + " .mz-hero-tags{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0;flex:1;padding-right:4px}#" + ROOT_ID + " .mz-hero-tags .mz-worth{font-size:13px;font-weight:800;white-space:nowrap}#" + ROOT_ID + " .mz-sec-title{font-size:16px;font-weight:700;color:#001a34}#" + ROOT_ID + " .mz-set-sub{font-size:13px;font-weight:700;color:#001a34;margin:14px 0 8px}#" + ROOT_ID + " .mz-space{color:#8a94a0;font-size:12px;font-weight:600;display:flex;align-items:center;gap:4px;cursor:pointer;user-select:none}#" + ROOT_ID + " .mz-logi-metrics .v.profit-lg{font-size:25px;line-height:1.18;font-weight:800;color:#001a34}#" + ROOT_ID + " .mz-sku-code{margin:8px 0 0;padding:8px 11px;background:#f8fafc;border:1px dashed #dbe3ee;border-radius:12px;font-size:12px;color:#334155}#" + ROOT_ID + " .mz-sku-code b{font-size:13px;color:#001a34;font-weight:700;letter-spacing:.02em}#" + ROOT_ID + " .mz-idx{font-size:10px;font-weight:700;margin-left:2px}#" + ROOT_ID + " .mz-logi{border:1px solid #e7eefb;border-radius:14px;padding:10px 12px;margin-bottom:8px;background:linear-gradient(315deg,#eaf2ff,#f5f9ff);box-shadow:0 2px 10px rgba(15,23,42,.04);cursor:pointer}#" + ROOT_ID + " .mz-logi.on{border-color:#1668ff;background:linear-gradient(315deg,#eaf2ff,#f5f9ff)}#" + ROOT_ID + " .mz-logi.off{opacity:.7;cursor:default;background:#fafbfc}#" + ROOT_ID + " .mz-logi-top{display:flex;align-items:center;gap:8px;margin-bottom:6px}#" + ROOT_ID + " .mz-check{width:18px;height:18px;border-radius:6px;border:1.5px solid #c5d0dc;display:flex;align-items:center;justify-content:center;background:#fff;color:#fff;font-size:12px;flex:none}#" + ROOT_ID + " .mz-logi.on .mz-check{background:#1668ff;border-color:#1668ff}#" + ROOT_ID + " .mz-logi-name{font-size:14px;font-weight:700;color:#0f172a}#" + ROOT_ID + " .mz-logi-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;text-align:center}#" + ROOT_ID + " .mz-logi-metrics .mz-metric{display:flex;flex-direction:column;align-items:center;min-width:0}#" + ROOT_ID + " .mz-logi-metrics .k{font-size:11px;color:#8a94a0;white-space:nowrap}#" + ROOT_ID + " .mz-logi-metrics .v{font-size:23px;font-weight:800;color:#0f172a;margin-top:1px;line-height:1.2;font-variant-numeric:tabular-nums}#" + ROOT_ID + " .mz-cur{font-size:11px;font-weight:600;color:#94a3b8;margin-left:1px}#" + ROOT_ID + " .mz-logi-reason{font-size:11px;color:#e65100;margin-top:6px}#" + ROOT_ID + " .mz-size{display:flex;align-items:center;justify-content:space-between;padding:8px 2px 10px;font-size:12px;color:#5c6773}#" + ROOT_ID + " .mz-size b{color:#001a34;font-weight:700}#" + ROOT_ID + " .mz-size .tog{color:#005bff;cursor:pointer;font-weight:600}#" + ROOT_ID + " .mz-tiles{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}#" + ROOT_ID + " .mz-tile{position:relative;min-width:0;display:flex;align-items:center;gap:6px;border:1px solid #e7eefb;border-radius:10px;background:#fff;padding:4px 9px;overflow:visible}#" + ROOT_ID + " .mz-bar{display:none}#" + ROOT_ID + " .mz-tile.req{border-color:#f59e0b;background:#fffaf3}#" + ROOT_ID + " .mz-tile:focus-within{border-color:#1668ff;box-shadow:0 0 0 3px rgba(22,104,255,.08)}#" + ROOT_ID + " .mz-lab{flex:none;font-size:10.5px;line-height:1.2;color:#8a94a0;font-weight:600;white-space:nowrap}#" + ROOT_ID + " .mz-in{flex:1 1 auto;min-width:0;border:none;outline:none;background:transparent;padding:0;margin:0;width:auto;font-size:15px;line-height:1.45;font-weight:700;color:#0f172a;font-family:inherit;font-variant-numeric:tabular-nums;text-align:left}#" + ROOT_ID + " .mz-sel{flex:1 1 auto;min-width:0;border:none;outline:none;background:transparent;width:auto;font-size:14px;font-weight:700;color:#0f172a;font-family:inherit;margin:0;text-align:left;text-align-last:left}#" + ROOT_ID + " .mz-dims{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:6px}#" + ROOT_ID + " .mz-dims .mz-in{font-size:15px}#" + ROOT_ID + " .mz-rank{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:9px 12px;border:1px solid #e7eefb;border-radius:14px;background:linear-gradient(180deg,#f9fbff,#f4f8ff);box-shadow:0 2px 10px rgba(15,23,42,.04);cursor:pointer;margin-bottom:8px;font-size:12px;color:#5c6773}#" + ROOT_ID + " .mz-rank:hover{border-color:#1668ff;background:linear-gradient(180deg,#f5f9ff,#eaf2ff)}#" + ROOT_ID + " .mz-rank b{font-weight:700}#" + ROOT_ID + " .mz-tags{display:flex;align-items:center;gap:4px;flex-wrap:wrap;min-height:17px}#" + ROOT_ID + " .mz-tag{font-size:9px;line-height:1.4;font-weight:600}#" + ROOT_ID + " .mz-price-tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px}#" + ROOT_ID + " .mz-price-card{min-width:0;padding:10px 10px 10px;border:1px solid #1668ff;border-radius:14px;background:linear-gradient(315deg,#eaf2ff,#f5f9ff);box-shadow:0 2px 10px rgba(15,23,42,.04)}#" + ROOT_ID + " .mz-price-cap{display:flex;align-items:center;justify-content:space-between;gap:6px;min-height:16px;margin-bottom:8px;font-size:12px;font-weight:600;color:#8a94a0}#" + ROOT_ID + " .mz-price-tag{font-size:10px;font-weight:700;white-space:nowrap}#" + ROOT_ID + " .mz-price-seg{display:grid;grid-template-columns:1fr 1fr;gap:2px;padding:4px;border-radius:12px;background:#e9eef6}#" + ROOT_ID + " .mz-price-seg.three{grid-template-columns:repeat(3,1fr)}#" + ROOT_ID + " .mz-price-seg.with-label{grid-template-columns:auto repeat(3,1fr);align-items:center}#" + ROOT_ID + " .mz-price-seg.three button{font-size:11px;padding:0 2px;letter-spacing:-.2px}#" + ROOT_ID + " .mz-seg-label{padding-left:4px;font-size:11px;font-weight:700;color:#64748b;white-space:nowrap}#" + ROOT_ID + " .mz-price-seg button{box-sizing:border-box;height:32px;border:0;border-radius:9px;background:transparent;color:#64748b;font-size:12px;font-weight:700;font-family:inherit;cursor:pointer;white-space:nowrap;transition:background .18s ease,color .18s ease,box-shadow .18s ease,transform .18s ease}#" + ROOT_ID + " .mz-price-seg button:hover:not(.on):not(:disabled){background:rgba(255,255,255,.62);color:#334155}#" + ROOT_ID + " .mz-price-seg button.on{color:#fff;box-shadow:0 4px 12px rgba(15,23,42,.18)}#" + ROOT_ID + " .mz-price-seg button.on.mz-seg-green{background:linear-gradient(180deg,#34d47a,#159447);box-shadow:0 4px 12px rgba(21,148,71,.3)}#" + ROOT_ID + " .mz-price-seg button.on.mz-seg-yellow{background:linear-gradient(180deg,#fcd34d,#eab308);color:#7c4a03;box-shadow:0 4px 12px rgba(234,179,8,.32)}#" + ROOT_ID + " .mz-price-seg button.on.mz-seg-red{background:linear-gradient(180deg,#fb7185,#e11d48);box-shadow:0 4px 12px rgba(225,29,72,.3)}#" + ROOT_ID + " .mz-price-seg button:active:not(:disabled){transform:translateY(1px)}#" + ROOT_ID + " .mz-price-seg button:disabled{opacity:.48;cursor:not-allowed}#" + ROOT_ID + " .mz-price-seg button:focus-visible{outline:2px solid #0a52e8;outline-offset:2px}#" + ROOT_ID + " .mz-pur-seg{grid-template-columns:auto repeat(3,1fr);gap:2px;padding:4px;margin-top:6px;background:#e9eef6;border-radius:12px}#" + ROOT_ID + " .mz-pur-seg .mz-seg-label{font-size:11px}#" + ROOT_ID + " .mz-pur-seg button{height:22px;border:1px solid transparent;border-radius:7px;background:transparent;color:#64748b;font-size:11px;font-weight:700;box-shadow:none}#" + ROOT_ID + " .mz-pur-seg button:hover:not(.on){background:#f8fafc;color:#1668ff;border-color:#dbe3ef}#" + ROOT_ID + " .mz-pur-seg button.on{background:#1668ff;color:#fff;border-color:#1668ff;box-shadow:none}#" + ROOT_ID + " .mz-price-stats{display:grid;grid-template-columns:minmax(0,2fr) 1px minmax(0,1fr);gap:8px;margin-top:8px;align-items:start}#" + ROOT_ID + " .mz-price-dv{width:1px;height:64px;background:#dfe6f2;margin-top:2px}#" + ROOT_ID + " .mz-price-k{display:flex;align-items:center;justify-content:center;gap:3px;height:16px;font-size:12px;color:#8a94a0;font-weight:600;white-space:nowrap}#" + ROOT_ID + " .mz-price-k.sub{font-size:9px;font-weight:400;line-height:1.35}#" + ROOT_ID + ' .mz-price-stat[data-act="edit-margin"]{cursor:pointer}#' + ROOT_ID + ' .mz-price-stat[data-act="edit-margin"] .mz-price-k{text-decoration:underline dotted;text-underline-offset:2px}#' + ROOT_ID + ' .mz-price-stat[data-act="edit-margin"]:hover .mz-price-k{color:#1668ff}#' + ROOT_ID + " .mz-price-k .mz-price-tag{font-size:11px}#" + ROOT_ID + " .mz-price-v{position:relative;display:flex;align-items:baseline;justify-content:center;gap:0;min-width:0;height:48px;margin-top:2px}#" + ROOT_ID + " .mz-price-in{flex:0 1 auto;width:100%;min-width:0;border:0;padding:0;background:transparent;outline:none;text-align:center;color:#0f172a;font-family:inherit;font-size:30px;font-weight:800;line-height:1.1;letter-spacing:-.03em;font-variant-numeric:tabular-nums}#" + ROOT_ID + " .mz-price-in.dig4{font-size:25px}#" + ROOT_ID + " .mz-price-in.dig5{font-size:21px}#" + ROOT_ID + " .mz-price-in.dig6{font-size:18px}#" + ROOT_ID + " .mz-price-num{font-size:23px;font-weight:800;line-height:1.1;letter-spacing:-.02em;color:#1668ff;font-variant-numeric:tabular-nums;white-space:nowrap}#" + ROOT_ID + " .mz-price-num.dig4{font-size:19px}#" + ROOT_ID + " .mz-price-num.dig5{font-size:16px}#" + ROOT_ID + " .mz-price-num.dig6{font-size:14px}#" + ROOT_ID + " .mz-price-unit{position:absolute;right:3px;bottom:5px;font-size:10px;font-weight:600;color:#94a3b8;line-height:1;pointer-events:none}#" + ROOT_ID + " .mz-price-unit.big{font-size:15px;line-height:1;bottom:6px}#" + ROOT_ID + " .mz-price-foot{display:flex;align-items:center;justify-content:center;gap:4px;min-height:14px;margin-top:4px;font-size:9px;line-height:1.35;color:#8a94a0;text-align:center;white-space:nowrap}#" + ROOT_ID + " .mz-pur-quick{appearance:none;-webkit-appearance:none;display:inline-block;border:0;background:transparent;padding:0 1px;margin:0;font-family:inherit;font-size:9px;line-height:1.35;font-weight:400;color:#8a94a0;cursor:pointer}#" + ROOT_ID + " .mz-pur-quick:hover{color:#1668ff;text-decoration:underline dotted;text-underline-offset:2px}#" + ROOT_ID + " .mz-pur-quick.on{color:#1668ff;font-weight:700;text-decoration:underline dotted;text-underline-offset:2px}#" + ROOT_ID + " .mz-pur-dv{color:#cbd5e1;font-size:9px;line-height:1.35;user-select:none}#" + ROOT_ID + " .mz-floor-alert{margin-top:8px;padding:7px 10px;border-radius:8px;font-size:11.5px;font-weight:700;line-height:1.45;border:1px solid}#" + ROOT_ID + " .mz-floor-alert.err{background:#fef2f2;border-color:#fca5a5;color:#b91c1c}#" + ROOT_ID + " .mz-floor-alert.warn{background:#fffbeb;border-color:#fcd34d;color:#b45309}#" + ROOT_ID + " .mz-floor-alert.ok{background:#f0fdf4;border-color:#86efac;color:#15803d}#" + ROOT_ID + " .mz-ceil{margin:6px 0 8px;padding:7px 9px;border-radius:10px;border:1px solid #dbeafe;background:#f8fbff;font-size:11.5px}#" + ROOT_ID + " .mz-ceil-hd{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}#" + ROOT_ID + " .mz-ceil-t{font-weight:800;color:#1e3a8a;font-size:11.5px}#" + ROOT_ID + " .mz-ceil-tabs{display:inline-flex;gap:2px;background:#e2e8f0;padding:2px;border-radius:6px}#" + ROOT_ID + " .mz-ceil-tabs button{border:0;background:transparent;padding:2px 6px;border-radius:4px;font-size:10px;font-weight:700;color:#475569;cursor:pointer;line-height:1.3}#" + ROOT_ID + " .mz-ceil-tabs button.on{background:#2563eb;color:#fff}#" + ROOT_ID + " .mz-ceil-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:6px}#" + ROOT_ID + " .mz-ceil-tile{border:1px solid #e2e8f0;background:#fff;border-radius:8px;padding:5px 6px;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}#" + ROOT_ID + " .mz-ceil-tile:hover{border-color:#93c5fd;background:#eff6ff}#" + ROOT_ID + " .mz-ceil-tile.ok{border-color:#86efac;background:#f0fdf4}#" + ROOT_ID + " .mz-ceil-tile.over{border-color:#fca5a5;background:#fef2f2}#" + ROOT_ID + " .mz-ceil-tile.bad{border-color:#fecaca;background:#fef2f2;cursor:not-allowed}#" + ROOT_ID + " .mz-ceil-k{font-size:10px;color:#64748b;font-weight:600;line-height:1.25}#" + ROOT_ID + " .mz-ceil-v{font-size:12.5px;font-weight:900;color:#0f172a;line-height:1.3;margin-top:1px}#" + ROOT_ID + " .mz-ceil-tile.ok .mz-ceil-v{color:#059669}#" + ROOT_ID + " .mz-ceil-tile.over .mz-ceil-v,#" + ROOT_ID + " .mz-ceil-tile.bad .mz-ceil-v{color:#dc2626}#" + ROOT_ID + " .mz-ceil-foot{margin-top:5px;font-size:10.5px;color:#64748b;display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;line-height:1.35}#" + ROOT_ID + " .mz-ceil-cmp{font-weight:700}#" + ROOT_ID + " .mz-ceil-cmp.ok{color:#059669}#" + ROOT_ID + " .mz-ceil-cmp.over{color:#dc2626}#" + ROOT_ID + " .mz-sub{margin-top:8px}#" + ROOT_ID + " .mz-sub-title{font-size:13px;font-weight:700;color:#0f172a;margin:10px 0 8px}#" + ROOT_ID + " .mz-mini{display:grid;grid-template-columns:1fr 1fr;gap:6px}#" + ROOT_ID + " .mz-mini .mz-tile{padding:4px 9px}#" + ROOT_ID + " .mz-mini .mz-lab{font-size:10px;white-space:nowrap}#" + ROOT_ID + " .mz-mini .mz-in{font-size:14px;margin:0}#" + ROOT_ID + " .mz-mini .mz-tile.span2{grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 10px}#" + ROOT_ID + " .mz-mini .mz-tile.span2 .mz-in{width:76px;text-align:right;flex:none}#" + ROOT_ID + " .mz-vat-pill{display:inline-flex;align-items:center;padding:1px 6px;margin-left:4px;border-radius:999px;font-size:10px;font-weight:700;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;white-space:nowrap}#" + ROOT_ID + " .mz-extra{display:grid;grid-template-columns:68px 1fr;gap:6px 8px;align-items:center;margin-top:8px}#" + ROOT_ID + " .mz-extra label{font-size:12px;color:#5c6773}#" + ROOT_ID + " .mz-plain{width:100%;padding:11px 10px;border:1px solid #e7eefb;border-radius:10px;font:12px/1.4 inherit;background:#fff}#" + ROOT_ID + " .mz-plain:focus{outline:none;border-color:#1668ff;box-shadow:0 0 0 3px rgba(22,104,255,.08)}#" + ROOT_ID + " .mz-break{display:grid;grid-template-columns:1fr 1fr;gap:2px 16px;margin:0}#" + ROOT_ID + " .mz-fees{margin-top:12px;padding-top:8px;border-top:1px solid #f0f3f6}#" + ROOT_ID + " .mz-fees-hd{display:flex;align-items:center;gap:6px;width:100%;padding:1px 0;border:none;background:transparent;cursor:pointer;font-family:inherit;text-align:left}#" + ROOT_ID + " .mz-fees-hd:hover .tx{color:#005bff}#" + ROOT_ID + " .mz-fees-hd .arw{flex:none;width:10px;font-style:normal;font-size:9px;color:#9aa4b0;transform-origin:50% 50%;transition:transform .16s ease}#" + ROOT_ID + " .mz-fees.on .mz-fees-hd .arw{transform:rotate(90deg);color:#005bff}#" + ROOT_ID + " .mz-fees.on .mz-fees-hd .sum{display:none}#" + ROOT_ID + " .mz-fees-hd .tx{flex:none;font-size:12px;font-weight:700;color:#5c6773;letter-spacing:.2px}#" + ROOT_ID + " .mz-fees-hd .sum{margin-left:auto;display:flex;align-items:center;gap:9px;font-size:11px;font-weight:600;color:#9aa4b0;white-space:nowrap;font-variant-numeric:tabular-nums}#" + ROOT_ID + " .mz-fees-hd .sum b{margin-left:2px;font-weight:800;color:#001a34}#" + ROOT_ID + " .mz-fees-hd .sum .pf b{color:#005bff}#" + ROOT_ID + " .mz-fees-bd{display:none;padding-top:4px}#" + ROOT_ID + " .mz-fees.on .mz-fees-bd{display:block}#" + ROOT_ID + " .mz-quick-kpi{display:flex;align-items:center;gap:4px;padding:6px 8px;margin:0 0 8px;border:1px solid #e7eefb;border-radius:10px;background:#f8fbff}#" + ROOT_ID + " .mz-qk-grid{flex:1;min-width:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px;text-align:center}#" + ROOT_ID + " .mz-qk{display:flex;flex-direction:column;min-width:0}#" + ROOT_ID + " .mz-qk .k{font-size:9.5px;color:#64748b;white-space:nowrap}#" + ROOT_ID + " .mz-qk .v{font-size:12px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;white-space:nowrap}#" + ROOT_ID + " .mz-qk .v.warn{color:#dc2626}#" + ROOT_ID + " .mz-qk-tog{flex:none;border:1px solid #dbe4f0;background:#fff;color:#475569;border-radius:7px;padding:3px 6px;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap}#" + ROOT_ID + " .mz-qk-tog:hover{border-color:#1668ff;color:#1668ff}#" + ROOT_ID + " .mz-insight-box{display:none;margin:0 0 8px}#" + ROOT_ID + " .mz-insight-box.on{display:block}#" + ROOT_ID + " .mz-other-box{margin-top:8px;padding-top:7px;border-top:1px solid #f0f3f6}#" + ROOT_ID + " .mz-other-hd{display:flex;align-items:center;gap:6px;width:100%;padding:2px 0;border:none;background:transparent;cursor:pointer;font-family:inherit;text-align:left}#" + ROOT_ID + " .mz-other-hd:hover .tx{color:#005bff}#" + ROOT_ID + " .mz-other-hd .arw{flex:none;width:10px;font-style:normal;font-size:9px;color:#9aa4b0;transform-origin:50% 50%;transition:transform .16s ease}#" + ROOT_ID + " .mz-other-box.on .mz-other-hd .arw{transform:rotate(90deg);color:#005bff}#" + ROOT_ID + " .mz-other-hd .tx{flex:none;font-size:12px;font-weight:700;color:#5c6773}#" + ROOT_ID + " .mz-other-hd .sum{margin-left:auto;font-size:10.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-width:0}#" + ROOT_ID + " .mz-other-box.on .mz-other-hd .sum{display:none}#" + ROOT_ID + " .mz-other-bd{display:none;padding-top:6px}#" + ROOT_ID + " .mz-other-box.on .mz-other-bd{display:block}#" + ROOT_ID + " .mz-sticky-ft{position:sticky;bottom:0;z-index:8;background:#fff;border-top:1px solid #e5eaf0;margin:10px -12px -14px;padding:7px 12px 10px;box-shadow:0 -4px 14px rgba(15,23,42,.06);border-radius:0 0 12px 12px}#" + ROOT_ID + " .mz-sticky-ft .mz-sku-code{margin:0 0 2px;padding:4px 8px;border-radius:8px;font-size:11.5px}#" + ROOT_ID + " .mz-sticky-ft .mz-sku-sub{margin:0 0 4px;font-size:10px}#" + ROOT_ID + " .mz-acts-sub{display:flex;align-items:center;justify-content:flex-end;gap:8px;margin-top:4px}#" + ROOT_ID + " .mz-act-lnk{border:none;background:transparent;padding:2px 4px;font-size:11px;font-weight:600;color:#64748b;cursor:pointer}#" + ROOT_ID + " .mz-act-lnk:hover{color:#005bff;text-decoration:underline}#" + ROOT_ID + " .mz-dgrp{border:1px solid #e6edf8;border-radius:11px;padding:8px;margin-bottom:8px;background:linear-gradient(180deg,#fafcff,#f4f8ff)}#" + ROOT_ID + " .mz-dgrp-hd{font-size:11px;font-weight:800;color:#334155;margin:0 0 6px;padding:0 2px;display:flex;align-items:center;justify-content:space-between}#" + ROOT_ID + " .mz-bgrid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:5px}#" + ROOT_ID + " .mz-bcell{grid-column:span 2;display:flex;flex-direction:column;justify-content:center;min-width:0;padding:6px 7px;border-radius:8px;background:#fff;border:1px solid rgba(15,23,42,.075);box-shadow:0 1px 2px rgba(15,23,42,.025);cursor:help;transition:border-color .15s}#" + ROOT_ID + " .mz-bcell:hover{border-color:#bfd6ff}#" + ROOT_ID + " .mz-bcell.span3{grid-column:span 3}#" + ROOT_ID + " .mz-bcell.span6{grid-column:span 6}#" + ROOT_ID + " .mz-bcell.click{background:linear-gradient(135deg,#f5f9ff 0%,#e8f1ff 100%);border-color:#bfd6ff;cursor:pointer}#" + ROOT_ID + " .mz-bcell.click:hover{border-color:#005bff}#" + ROOT_ID + " .mz-bcell .bk{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:9.5px;color:#64748b;font-weight:600;line-height:1.2;margin-bottom:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#" + ROOT_ID + " .mz-bcell .bk .go{color:#005bff;font-weight:700}#" + ROOT_ID + " .mz-bcell .bv{display:flex;align-items:center;gap:3px;min-width:0;font-size:12px;font-weight:800;color:#0f172a;line-height:1.25;font-variant-numeric:tabular-nums;word-break:break-word}#" + ROOT_ID + " .mz-bcell .bv .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}#" + ROOT_ID + " .mz-bcell .bv a{color:#005bff;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}#" + ROOT_ID + " .mz-bcell .bv a:hover{text-decoration:underline}#" + ROOT_ID + " .mz-bcell .bv.blue{color:#005bff}#" + ROOT_ID + " .mz-bcell .bv.orange{color:#ea580c}#" + ROOT_ID + " .mz-bcell .bv.green{color:#16a34a}#" + ROOT_ID + " .mz-bcell .bv.red{color:#dc2626}#" + ROOT_ID + " .mz-set-grid3{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:6px}#" + ROOT_ID + " .mz-set-grid3 .row{margin:0}#" + ROOT_ID + " .mz-set-grid3 .mz-plain{padding:7px 8px;text-align:center;font-weight:700}#" + ROOT_ID + " .mz-kv{display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:12px;color:#5c6773;gap:8px}#" + ROOT_ID + " .mz-kv .v{color:#001a34;font-weight:600;white-space:nowrap}#" + ROOT_ID + " .mz-kv.profit .v{color:#005bff}#" + ROOT_ID + " .mz-hint{background:#fff8c5;border-radius:6px;padding:7px 9px;font-size:11px;color:#7d4e00;margin:8px 0;line-height:1.5}#" + ROOT_ID + " .mz-ok{background:#dff6e7;color:#0d5c2e}#" + ROOT_ID + " .mz-err{background:#fdecea;color:#8a1f17}#" + ROOT_ID + " .mz-data{background:#fff;border-radius:12px;padding:8px 12px 14px;box-shadow:0 8px 24px 18px rgba(0,30,85,.05)}#" + ROOT_ID + ' .mz-dr[data-key="custom_weight"],#' + ROOT_ID + ' .mz-dr[data-key="custom_volume"],#' + ROOT_ID + " .mz-dr.emph{background:#fff;margin:0 -6px;padding:8px 6px;border-radius:8px;border-bottom:none}#" + ROOT_ID + " .mz-score{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:2px 0 10px}#" + ROOT_ID + " .mz-score-card{border-radius:14px;padding:9px 11px;border:1px solid #e7eefb;background:#fff;box-shadow:0 2px 10px rgba(15,23,42,.04)}#" + ROOT_ID + " .mz-score-card.ok{background:#e8f8ee;border-color:#b7e4c7}#" + ROOT_ID + " .mz-score-card.no{background:#fdecea;border-color:#f5c2c0}#" + ROOT_ID + " .mz-score-card.wait{background:#f4f6f8;border-color:#e5e7eb}#" + ROOT_ID + " .mz-score-card.good{background:#e8f1ff;border-color:#b6d0ff}#" + ROOT_ID + " .mz-score-card.mid{background:#fff8e6;border-color:#ffe08a}#" + ROOT_ID + " .mz-score-card.low{background:#f7f7f8;border-color:#e5e7eb}#" + ROOT_ID + " .mz-score-k{font-size:11px;color:#64748b}#" + ROOT_ID + " .mz-score-v{font-size:15px;font-weight:800;margin:3px 0 2px;line-height:1.25;color:#0f172a}#" + ROOT_ID + " .mz-score-v em{font-style:normal;font-size:22px;margin-right:4px}#" + ROOT_ID + " .mz-score-s{font-size:11px;color:#334155;line-height:1.45}#" + ROOT_ID + " .mz-advice{background:#eef6ff;border-radius:8px;padding:8px 10px;font-size:11px;color:#1e3a5f;margin:0 0 10px;line-height:1.55}#" + ROOT_ID + " .mz-parts{font-size:10px;color:#64748b;margin-top:4px;line-height:1.45}#" + ROOT_ID + " .mz-grid{display:grid;grid-template-columns:1fr 1fr;column-gap:10px}#" + ROOT_ID + " .mz-dump{font-size:10px;color:#5b6570;background:#f4f6f8;margin:10px 0 0;grid-column:1 / -1}#" + ROOT_ID + " .mz-dump button{margin-left:8px;font-size:10px;padding:1px 6px;border:1px solid #c5ccd3;border-radius:4px;background:#fff;cursor:pointer}#" + ROOT_ID + " .mz-dr{display:flex;flex-direction:column;gap:2px;padding:8px 0;border-bottom:1px solid #eef2f6;font-size:13px;min-width:0}#" + ROOT_ID + " .mz-dr.full{grid-column:1 / -1;flex-direction:row;align-items:center;justify-content:flex-start;gap:12px}#" + ROOT_ID + " .mz-dr.full .mz-dk{min-width:72px}#" + ROOT_ID + ' .mz-dr[data-key="rfbs"]{flex-direction:column;align-items:stretch;gap:8px}#' + ROOT_ID + " .mz-dr.emph .mz-dv{font-size:15px;font-weight:800;color:#0f172a}#" + ROOT_ID + " .mz-dk{color:#64748b;font-size:11px;flex:none}#" + ROOT_ID + " .mz-dr.full .mz-dk{color:#333;font-size:13px}#" + ROOT_ID + " .mz-dv{color:#001a34;word-break:break-all;font-weight:600;font-size:13px}#" + ROOT_ID + " .mz-dr.full .mz-dv{text-align:left;flex:1;min-width:0}#" + ROOT_ID + " .mz-miss{color:#b0b7c0;font-weight:400}#" + ROOT_ID + " .mz-pills{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;width:100%;min-width:0;box-sizing:border-box;align-items:stretch}#" + ROOT_ID + " .mz-pill{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;width:100%;min-height:42px;height:auto;max-height:none;margin:0;padding:5px 4px;border-radius:10px;font-size:12px;font-weight:700;line-height:1.2;box-sizing:border-box}#" + ROOT_ID + " .mz-pill .pt{font-size:9.5px;font-weight:600;opacity:.78;line-height:1.1;white-space:nowrap}#" + ROOT_ID + " .mz-pill .pv{font-size:12.5px;font-weight:800;line-height:1.15}#" + ROOT_ID + " .mz-pill.a{background:#f2f3f5;color:#4b5563}#" + ROOT_ID + " .mz-pill.b{background:#fff3cd;color:#c47a00}#" + ROOT_ID + " .mz-pill.c{background:#ffe4e0;color:#e11d2e}#" + ROOT_ID + " .mz-new{display:inline-block;margin-left:6px;padding:0 5px;border-radius:3px;background:#ff4d4f;color:#fff;font-size:10px;line-height:16px;font-weight:700;vertical-align:middle}#" + ROOT_ID + " .mz-copy{margin-left:4px;cursor:pointer;color:#8a94a0;font-size:12px}#" + ROOT_ID + " .mz-link{color:#005bff;cursor:pointer}#" + ROOT_ID + " .mz-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px;padding:4px 0 8px}#" + ROOT_ID + " .mz-btn{padding:9px 8px;border-radius:12px;cursor:pointer;font-size:13px;font-weight:700;font-family:inherit;text-align:center}#" + ROOT_ID + " .mz-btn-red{background:#ff4d4f;color:#fff;border:none}#" + ROOT_ID + " .mz-btn-blue{background:#fff;color:#005bff;border:1px solid #005bff}#" + ROOT_ID + " .mz-btn-ghost{background:#fff;color:#334155;border:1px solid #d5dde5}#" + ROOT_ID + " .mz-btn:disabled{opacity:.6;cursor:default}#" + ROOT_ID + "-fab{position:fixed;top:16px;right:16px;width:50px;height:50px;z-index:2147483645;background:linear-gradient(145deg,#132447,#060b18);color:#fff;border:1.5px solid rgba(125,211,252,.65);border-radius:15px;padding:0;display:flex;align-items:center;justify-content:center;cursor:pointer;box-shadow:0 8px 22px rgba(15,23,42,.38),0 0 0 4px rgba(56,189,248,.16);transition:transform .15s ease,box-shadow .15s ease}#" + ROOT_ID + "-fab:hover{transform:scale(1.06);box-shadow:0 10px 26px rgba(37,99,235,.42),0 0 0 5px rgba(56,189,248,.22)}#" + ROOT_ID + " .zl-src-urlrow{display:flex;align-items:center;gap:6px;min-width:0}#" + ROOT_ID + " .zl-src-urlrow .mz-plain{flex:1;min-width:0}#" + ROOT_ID + " .zl-src-btn{flex:none;height:38px;border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:10px;padding:0 11px;font-size:11.5px;font-weight:800;cursor:pointer;white-space:nowrap}#" + ROOT_ID + " .zl-src-btn:hover{background:#dbeafe}#" + ROOT_ID + " .zl-src-btn[disabled]{opacity:.6;cursor:default}#" + ROOT_ID + " .zl-wh-sel{flex:none;height:38px;min-width:82px;border-radius:10px;padding:0 24px 0 10px;font-size:11.5px;font-weight:800;font-family:inherit;cursor:pointer;white-space:nowrap;appearance:none;-webkit-appearance:none;background-repeat:no-repeat;background-position:right 8px center;background-size:10px 6px;outline:none;transition:background-color .15s ease,border-color .15s ease}#" + ROOT_ID + ` .zl-wh-sel.jx{border:1px solid #bfdbfe;background-color:#eff6ff;color:#1d4ed8;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%231d4ed8' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}#` + ROOT_ID + " .zl-wh-sel.jx:hover{background-color:#dbeafe}#" + ROOT_ID + ` .zl-wh-sel.gz{border:1px solid #fed7aa;background-color:#fff7ed;color:#c2410c;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='10' height='6' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23c2410c' stroke-width='1.6' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E")}#` + ROOT_ID + " .zl-wh-sel.gz:hover{background-color:#ffedd5}#" + ROOT_ID + " .zl-wh-sel.manual{box-shadow:inset 0 0 0 1px currentColor}#" + ROOT_ID + " .zl-src-cands{grid-column:1 / -1;display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}#" + ROOT_ID + " .zl-src-cand{position:relative;display:flex;align-items:center;gap:8px;padding:7px 8px;border:1px solid #e2e8f0;border-radius:10px;background:#f8fafc;cursor:pointer;text-align:left;min-width:0;transition:border-color .15s ease,background .15s ease}#" + ROOT_ID + " .zl-src-cand:hover{border-color:#c7d7ee;background:#f5f9ff}#" + ROOT_ID + " .zl-src-cand.on{border-color:#005bff;background:#eff6ff;box-shadow:inset 0 0 0 1px #005bff}#" + ROOT_ID + " .zl-src-cand .zl-dot{position:absolute;top:-5px;right:-5px;width:15px;height:15px;border-radius:50%;border:1.5px solid #cbd5e1;background:#fff;display:flex;align-items:center;justify-content:center;font-style:normal;font-size:9px;line-height:1;font-weight:800;color:transparent;box-shadow:0 1px 4px rgba(15,23,42,.18);opacity:0;transition:opacity .12s ease}#" + ROOT_ID + " .zl-src-cand.on .zl-dot{background:#005bff;border-color:#fff;color:#fff;opacity:1}#" + ROOT_ID + " .zl-src-cand img{width:42px;height:42px;border-radius:6px;object-fit:cover;flex:none;background:#e2e8f0;cursor:zoom-in;position:relative;z-index:1;transform-origin:center center;transition:transform .16s cubic-bezier(.2,.8,.3,1),box-shadow .16s ease}#" + ROOT_ID + " .zl-src-cand img:hover{transform:scale(1.12);z-index:2;box-shadow:0 2px 8px rgba(15,23,42,.24)}#" + ROOT_ID + " .zl-src-cand-m{min-width:0;flex:1;font-size:11px;line-height:1.35}#" + ROOT_ID + " .zl-src-cand-p{display:flex;align-items:center;gap:5px;font-weight:800;color:#dc2626;min-width:0}#" + ROOT_ID + " .zl-src-price{font-size:14px;font-weight:900;letter-spacing:.2px;white-space:nowrap}#" + ROOT_ID + " .zl-src-sc{display:inline-flex;align-items:baseline;gap:1px;flex:none;padding:0 4px;border-radius:4px;font-size:10px;font-weight:800;line-height:15px;letter-spacing:.2px}#" + ROOT_ID + " .zl-src-sc i{font-style:normal;font-size:9px;font-weight:700;opacity:.85;margin-left:1px}#" + ROOT_ID + " .zl-src-sc.mh{background:#e6f9ef;color:#0b8a4b;box-shadow:inset 0 0 0 1px #c9ecda}#" + ROOT_ID + " .zl-src-sc.md{background:#eaf1ff;color:#1d4ed8;box-shadow:inset 0 0 0 1px #d2e0fb}#" + ROOT_ID + " .zl-src-sc.lo{background:#f1f5f9;color:#64748b;box-shadow:inset 0 0 0 1px #e2e8f0}#" + ROOT_ID + " .zl-src-cand-s{display:flex;align-items:center;gap:5px;color:#475569;font-size:11px;min-width:0}#" + ROOT_ID + " .zl-src-ship{flex:1 1 auto;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#" + ROOT_ID + " .zl-src-frt{flex:none;font-size:10px;font-weight:700;line-height:14px;padding:0 3px;border-radius:3px;white-space:nowrap}#" + ROOT_ID + " .zl-src-frt.free{background:#e6f9ef;color:#0b8a4b;box-shadow:inset 0 0 0 1px #c9ecda}#" + ROOT_ID + " .zl-src-frt.paid{background:#fff4e5;color:#b45309;box-shadow:inset 0 0 0 1px #f7ddb8}#" + ROOT_ID + " .zl-src-frt.unknown{background:#f1f5f9;color:#64748b;box-shadow:inset 0 0 0 1px #e2e8f0}#" + ROOT_ID + " .zl-src-frt-q{flex:none;font-style:normal;font-size:10px;font-weight:700;line-height:14px;padding:0 3px;border-radius:3px;border:1px dashed #b9d2fa;background:#eff6ff;color:#1d4ed8;cursor:pointer;white-space:nowrap}#" + ROOT_ID + " .zl-src-frt-q:hover{background:#dbeafe;border-color:#93c5fd}#" + ROOT_ID + " .zl-src-frt-q.loading{background:#f1f5f9;border-color:#e2e8f0;color:#8a94a0;cursor:default}#" + ROOT_ID + " .zl-src-veri{grid-column:1 / -1;display:flex;align-items:flex-start;gap:8px;padding:6px 8px;border:1px solid #c9ecda;border-radius:10px;background:linear-gradient(180deg,#f6fdf9,#eefaf3);min-width:0}#" + ROOT_ID + " .zl-src-veri .zl-spec-main{position:relative;flex:none;cursor:zoom-in}#" + ROOT_ID + " .zl-src-veri .zl-spec-main img{width:48px;height:48px;border-radius:6px;object-fit:cover;background:#e2e8f0;display:block;transition:transform .16s ease,box-shadow .16s ease}#" + ROOT_ID + " .zl-src-veri .zl-spec-main:hover img{transform:scale(1.08);box-shadow:0 2px 8px rgba(15,23,42,.24)}#" + ROOT_ID + " .zl-src-veri .bd{min-width:0;flex:1;line-height:1.4}#" + ROOT_ID + " .zl-src-veri .k{font-size:10px;font-weight:800;color:#0b8a4b;letter-spacing:.2px}#" + ROOT_ID + " .zl-src-veri .n{font-size:12px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#" + ROOT_ID + " .zl-src-veri .r{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:2px;font-size:11px;color:#475569}#" + ROOT_ID + " .zl-src-veri .r b{color:#dc2626;font-size:13px;font-weight:900}#" + ROOT_ID + " .zl-dims-cmp{display:flex;flex-direction:column;gap:2px;margin-top:4px;padding:4px 6px;border:1px dashed #a7f3d0;border-radius:6px;background:#f0fdf6;min-width:0}#" + ROOT_ID + " .zl-dims-cmp .row{display:flex;align-items:center;gap:5px;font-size:11px;line-height:1.45;min-width:0}#" + ROOT_ID + " .zl-dims-cmp .tag{flex:none;font-size:9px;font-weight:800;color:#0b8a4b;letter-spacing:.2px}#" + ROOT_ID + " .zl-dims-cmp .row.oz .tag{color:#64748b}#" + ROOT_ID + " .zl-dims-cmp .val{min-width:0;color:#0f172a;font-weight:700;font-variant-numeric:tabular-nums;word-break:break-all}#" + ROOT_ID + " .zl-dims-cmp .miss{color:#b0b7c0;font-weight:400}#" + ROOT_ID + " .zl-dims-cmp .dsrc{flex:none;margin-left:auto;font-size:9px;color:#94a3b8;white-space:nowrap}#" + ROOT_ID + " .zl-dims-fill{flex:none;margin-left:auto;height:18px;padding:0 7px;border:1px solid #10b981;border-radius:5px;background:#ecfdf5;color:#047857;font:800 10px/16px inherit;cursor:pointer}#" + ROOT_ID + " .zl-dims-fill:hover{background:#d1fae5}#" + ROOT_ID + " .zl-src-veri .shs{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:5px;margin-top:5px}#" + ROOT_ID + " .zl-src-veri .spec-cell{display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 3px;border:1px solid #d7e3f5;border-radius:7px;background:#fff;cursor:pointer;min-width:0;transition:border-color .14s ease,background .14s ease}#" + ROOT_ID + " .zl-src-veri .spec-cell:hover{border-color:#93c5fd;background:#f8fbff}#" + ROOT_ID + " .zl-src-veri .spec-cell.on{border-color:#005bff;background:#eff6ff;box-shadow:inset 0 0 0 1px #005bff}#" + ROOT_ID + " .zl-src-veri .spec-cell img{width:100%;height:52px;border-radius:5px;object-fit:cover;background:#e2e8f0;display:block}#" + ROOT_ID + " .zl-src-veri .spec-cell .nm{width:100%;font-size:10px;line-height:1.25;color:#334155;font-weight:700;text-align:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;word-break:break-all}#" + ROOT_ID + " .zl-src-veri .spec-cell .pr{font-size:10px;font-weight:900;color:#dc2626}#" + ROOT_ID + " .zl-src-veri .spec-more{grid-column:1 / -1;height:24px;border:1px dashed #93c5fd;border-radius:6px;background:#f8fbff;color:#1d4ed8;font:700 11px/22px inherit;cursor:pointer}#" + ROOT_ID + " .zl-src-veri .spec-more:hover{background:#eff6ff;border-color:#1d4ed8}#" + ROOT_ID + "-spec-lightbox{position:fixed;inset:0;z-index:2147483646;display:flex;align-items:center;justify-content:center;background:rgba(15,23,42,.72);backdrop-filter:blur(2px);cursor:zoom-out}#" + ROOT_ID + "-spec-lightbox img{max-width:min(88vw,900px);max-height:86vh;object-fit:contain;border-radius:12px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.45);cursor:default}#" + ROOT_ID + '-spec-lightbox .zl-lb-close{position:absolute;top:18px;right:22px;width:36px;height:36px;border-radius:50%;border:1px solid rgba(255,255,255,.5);background:rgba(15,23,42,.5);color:#fff;font:700 22px/34px "Microsoft YaHei",sans-serif;text-align:center;cursor:pointer}#' + ROOT_ID + " .zl-src-note{grid-column:1 / -1;font-size:10px;line-height:1.5;color:#8a94a0;margin-top:1px}#" + ROOT_ID + " .zl-src-note b{color:#b45309;font-weight:700}#" + POPUP_ID + "{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.45);display:flex;align-items:center;justify-content:center;padding:16px}#" + POPUP_ID + ' .box{background:#fff;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.18);width:min(1680px,calc(100vw - 32px));max-width:calc(100vw - 32px);max-height:82vh;display:flex;flex-direction:column;overflow:hidden;font:13px/1.4 -apple-system,"Microsoft YaHei",sans-serif;color:#001a34}#' + POPUP_ID + " .hd{padding:12px 16px;border-bottom:1px solid #eee;display:flex;align-items:center;justify-content:space-between}#" + POPUP_ID + " .hd-l{display:flex;align-items:center;gap:12px;flex-wrap:wrap}#" + POPUP_ID + " .hd-l .t{font-size:14px;font-weight:700}#" + POPUP_ID + " .hd-l .m{font-size:11px;color:#8a94a0}#" + POPUP_ID + " .x{cursor:pointer;font-size:20px;color:#8a94a0;line-height:1;padding:0 4px}#" + POPUP_ID + " .tbwrap{overflow:auto;flex:1;padding:0 4px}#" + POPUP_ID + " table{width:100%;border-collapse:collapse;table-layout:auto}#" + POPUP_ID + " th.sku,#" + POPUP_ID + " td.skucell{min-width:118px;padding-right:18px;white-space:nowrap}#" + POPUP_ID + " th.g,#" + POPUP_ID + " td.g{min-width:76px;padding-left:16px}#" + POPUP_ID + " th.gray,#" + POPUP_ID + " td.gray,#" + POPUP_ID + " th.b,#" + POPUP_ID + " td.b{min-width:72px}#" + POPUP_ID + " th.nm,#" + POPUP_ID + " td.nmcell{width:120px;max-width:120px}#" + POPUP_ID + " a.nm,#" + POPUP_ID + " .nm{display:block;max-width:118px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#" + POPUP_ID + " .gray{color:#64748b;font-weight:600;white-space:nowrap;text-align:right}#" + POPUP_ID + " .bkend,#" + POPUP_ID + " .eprofit{white-space:nowrap;text-align:right;font-weight:600}#" + POPUP_ID + " td.stat{text-align:center;white-space:nowrap;font-size:11px;color:#8a94a0}#" + POPUP_ID + " td.stat.has{color:#001a34;font-weight:600}#" + POPUP_ID + " th{font-size:11px;color:#8a94a0;font-weight:600;text-align:left;padding:8px 6px;border-bottom:1px solid #eee;white-space:nowrap;position:sticky;top:0;background:#fff}#" + POPUP_ID + " th.g,#" + POPUP_ID + " th.gray,#" + POPUP_ID + " th.b,#" + POPUP_ID + " th.bkend,#" + POPUP_ID + " th.eprofit,#" + POPUP_ID + " th.erate{text-align:right}#" + POPUP_ID + " th.stat,#" + POPUP_ID + " th.sales,#" + POPUP_ID + " th.shelf{text-align:center}#" + POPUP_ID + " th.deliv,#" + POPUP_ID + " td.deliv{white-space:nowrap;min-width:148px}#" + POPUP_ID + " td{font-size:12px;padding:8px 6px;border-bottom:1px solid #f3f4f6;vertical-align:middle}#" + POPUP_ID + " .av{width:32px;height:32px;border-radius:50%;object-fit:cover;background:#f1f5f9}#" + POPUP_ID + " .cover{width:36px;height:36px;border-radius:6px;object-fit:cover;background:#f1f5f9}#" + POPUP_ID + " .me{background:#fffbeb}#" + ROOT_ID + " .mz-dv.clip{display:flex;align-items:center;gap:6px;min-width:0}#" + ROOT_ID + " .mz-dv.clip .txt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}#" + ROOT_ID + " .mz-dk.bold{font-weight:800;color:#0f172a}#" + ROOT_ID + " .mz-acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 0}#" + ROOT_ID + " .mz-acts .mz-btn{height:34px;border-radius:10px;font-size:12.5px;font-weight:700;padding:0 10px}#" + ROOT_ID + " .mz-sku-code{display:flex;align-items:center;gap:6px;margin:8px 0 2px;font-size:13px}#" + ROOT_ID + " .mz-sku-code b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#" + ROOT_ID + " .mz-sku-sfx{flex:none;padding:1px 6px;border-radius:6px;font-size:11px;font-weight:700;background:#eff6ff;border:1px solid #bfdbfe;color:#1d4ed8;white-space:nowrap}#" + ROOT_ID + " .mz-sku-sub{font-size:10.5px;color:#64748b;margin:0 0 6px;line-height:1.35}#" + ROOT_ID + " .mz-copy-sm{flex:none;border:1px solid #d5dde5;background:#fff;border-radius:8px;padding:1px 8px;font-size:11px;cursor:pointer;color:#334155}#" + POPUP_ID + " .hd-r{display:flex;align-items:center;gap:8px}#" + POPUP_ID + " .spy{border:1px solid #005bff;color:#005bff;background:#fff;border-radius:14px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap}#" + POPUP_ID + " .spy:hover{background:#eff6ff}#" + POPUP_ID + " .spy[disabled]{opacity:.5;cursor:default}#" + POPUP_ID + " .rush{display:inline-block;background:#ef4444;color:#fff;border-radius:4px;padding:0 5px;font-weight:800;line-height:1.6}#" + POPUP_ID + " .loc-tag{display:inline-flex;align-items:center;padding:1px 5px;margin-right:5px;border-radius:4px;font-size:11px;font-weight:800;line-height:1.45;background:#fff1f2;color:#dc2626;border:1px solid #fca5a5;vertical-align:middle}#" + POPUP_ID + " .loc-tag.hot{background:#dc2626;color:#fff;border-color:#dc2626}#" + POPUP_ID + " .deliv-days{margin-left:4px;font-size:11px;color:#64748b;font-weight:500}#" + POPUP_ID + " .deliv-days.fast{color:#dc2626;font-weight:700}#" + POPUP_ID + " .hd-loc{display:inline-flex;align-items:center;gap:3px;padding:2px 8px;border-radius:999px;background:#fff1f2;border:1px solid #fecaca;color:#dc2626;font-size:11px;font-weight:700}#" + POPUP_ID + " .erate{white-space:nowrap;text-align:right;font-weight:600}#" + POPUP_ID + " td.tint-red{background:#fee2e2;color:#b91c1c}#" + POPUP_ID + " td.tint-yellow{background:#fef3c7;color:#b45309}#" + POPUP_ID + " td.tint-green{background:#dcfce7;color:#15803d}#" + POPUP_ID + " td.tint-blue{background:#dbeafe;color:#1d4ed8}#" + POPUP_ID + " td.tint-gray{background:#f3f4f6;color:#4b5563}#" + POPUP_ID + " .prog{display:none;padding:6px 16px 8px;font-size:11px;color:#64748b}#" + POPUP_ID + " .empty{color:#c0c4cc}#" + ROOT_ID + " .mz-metric{cursor:pointer}#" + ROOT_ID + " .mz-metric .k{text-decoration:underline dotted;text-underline-offset:2px}#" + TIP_ID + '{position:fixed;z-index:2147483647;max-width:300px;background:#0f172a;color:#fff;border-radius:10px;padding:10px 12px;font:12px/1.55 -apple-system,"Microsoft YaHei",sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25)}#' + TIP_ID + " .tt{font-weight:800;margin-bottom:4px}#" + TIP_ID + " .tf{white-space:pre-wrap;color:#e2e8f0}#" + DIALOG_ID + "{position:fixed;inset:auto;z-index:2147483647;background:transparent;padding:0;display:block;max-width:calc(100vw - 16px)}#" + DIALOG_ID + ' .box{background:#fff;border-radius:14px;width:min(400px,calc(100vw - 16px));box-shadow:0 12px 36px rgba(15,23,42,.18),0 0 0 1px rgba(15,23,42,.06);padding:16px 16px 14px;font:13px/1.45 -apple-system,"Microsoft YaHei",sans-serif;color:#0f172a}#' + DIALOG_ID + " h3{margin:0 0 14px;font-size:18px;font-weight:800}#" + DIALOG_ID + " .x{float:right;cursor:pointer;font-size:20px;color:#94a3b8;line-height:1}#" + DIALOG_ID + " .radios{display:flex;flex-wrap:wrap;gap:12px 16px;margin:0 0 12px;font-size:13px}#" + DIALOG_ID + " .radios label{display:flex;align-items:center;gap:6px;cursor:pointer}#" + DIALOG_ID + " .row{display:flex;align-items:center;gap:8px;margin:0 0 12px}#" + DIALOG_ID + " .row input[type=number]{flex:1;height:36px;border:1px solid #d5dde5;border-radius:8px;padding:0 10px;font-size:16px;font-weight:700}#" + DIALOG_ID + " .row .pct{color:#64748b}#" + DIALOG_ID + " .calc-btn{height:36px;padding:0 16px;border-radius:10px;border:1px solid #005bff;background:#fff;color:#005bff;font-weight:700;cursor:pointer}#" + DIALOG_ID + " .formula{background:#f8fafc;border:1px solid #e5eaf0;border-radius:10px;padding:10px 12px;margin:0 0 8px}#" + DIALOG_ID + " .formula.on{background:#fff;border-color:#005bff;box-shadow:0 0 0 1px #005bff}#" + DIALOG_ID + " .formula .fk{font-size:12px;color:#64748b;margin-bottom:4px}#" + DIALOG_ID + " .formula .fv{font-size:15px;font-weight:800;color:#005bff}#" + DIALOG_ID + " .formula .fd{font-size:12px;color:#334155;margin-top:2px}#" + DIALOG_ID + " .err{color:#b91c1c;font-size:12px;margin:0 0 8px;min-height:16px}#" + DIALOG_ID + " .actions{display:flex;gap:10px;margin-top:12px}#" + DIALOG_ID + " .actions button{flex:1;height:42px;border-radius:10px;font-size:15px;font-weight:700;cursor:pointer;border:none}#" + DIALOG_ID + " .actions .ok{background:#005bff;color:#fff}#" + DIALOG_ID + " .actions .cancel{background:#f1f5f9;color:#334155}#" + POPUP_ID + " .av,#" + POPUP_ID + " .cover{cursor:zoom-in}#" + POPUP_ID + " a.nm,#" + POPUP_ID + " a.sku{color:#001a34;text-decoration:none;font-weight:500}#" + POPUP_ID + " a.sku{color:#005bff}#" + POPUP_ID + " a.nm:hover,#" + POPUP_ID + " a.sku:hover{text-decoration:underline}#" + POPUP_ID + " .stars{display:flex;align-items:center;justify-content:center;gap:3px;margin-top:3px}#" + POPUP_ID + " .stars .sc{font-size:10px;color:#666;font-weight:600}#" + POPUP_ID + " .rc{font-size:9px;color:#999;margin-top:1px;text-align:center}#" + POPUP_ID + " .prod{text-align:center;vertical-align:top}#" + POPUP_ID + " .g{color:#22c55e;font-weight:600;white-space:nowrap;text-align:right}#" + POPUP_ID + " .b{font-weight:600;white-space:nowrap;text-align:right}#" + POPUP_ID + " .club{white-space:nowrap;text-align:right;color:#94a3b8}#" + POPUP_ID + " .prog{display:none;padding:6px 16px;font-size:11px;color:#64748b}#" + POPUP_ID + " .bar{height:4px;background:#eef2f6;border-radius:4px;overflow:hidden;margin-top:4px}#" + POPUP_ID + " .bar > i{display:block;height:100%;width:0;background:#005bff;border-radius:4px}#" + POPUP_ID + " td.sales,#" + POPUP_ID + " td.shelf{text-align:center;white-space:nowrap;font-size:11px;color:#8a94a0}#" + POPUP_ID + " td.sales.has,#" + POPUP_ID + " td.shelf.has{color:#001a34;font-weight:600}#" + SHELVE_ID + '{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.54);display:flex;align-items:center;justify-content:center;padding:12px;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"PingFang SC","Microsoft YaHei",sans-serif;font-size:12.5px;color:#0f172a}#' + SHELVE_ID + " .sh-box{width:1240px;max-width:97vw;max-height:94vh;background:#fff;border-radius:14px;box-shadow:0 24px 64px rgba(15,23,42,.32);display:flex;flex-direction:column;overflow:hidden;border:1px solid #e2e8f0}#" + SHELVE_ID + " .sh-hd{display:flex;align-items:center;gap:10px;padding:9px 16px;border-bottom:1px solid #e5eaf0;background:linear-gradient(180deg,#f8fafc,#fff);flex-shrink:0}#" + SHELVE_ID + " .sh-logo{width:25px;height:25px;border-radius:7px;background:transparent;display:inline-flex;align-items:center;justify-content:center;overflow:hidden}#" + SHELVE_ID + ' .sh-title{font-family:"Inter","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-size:15px;font-weight:800;color:#0f172a;letter-spacing:-.02em}#' + SHELVE_ID + " .sh-title .yn-nex{background:linear-gradient(135deg,#2563eb 0%,#06b6d4 100%);-webkit-background-clip:text;background-clip:text;color:transparent}#" + SHELVE_ID + " .sh-badge{font-size:11px;padding:2px 8px;border-radius:999px;background:#eef4ff;color:#005bff;font-weight:600}#" + SHELVE_ID + " .sh-badge.off{background:#fef3c7;color:#92400e}#" + SHELVE_ID + " .sh-node-sel{height:24px;padding:0 7px;border:1px solid #bfdbfe;border-radius:7px;background:#eff6ff;color:#1d4ed8;font-size:11px;font-weight:700;cursor:pointer;outline:none}#" + SHELVE_ID + " .sh-auth-dot{font-size:10.5px;padding:2px 7px;border-radius:999px;background:#f0fdf4;border:1px solid #bbf7d0;color:#15803d;font-weight:600;white-space:nowrap}#" + SHELVE_ID + " .sh-auth-dot.warn{background:#fef2f2;border-color:#fecaca;color:#b91c1c}#" + SHELVE_ID + " .sh-adv-box{border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;overflow:hidden}#" + SHELVE_ID + " .sh-adv-hd{width:100%;display:flex;align-items:center;gap:6px;padding:5px 8px;border:none;background:transparent;font-size:10.5px;font-weight:600;color:#475569;cursor:pointer;text-align:left;font-family:inherit}#" + SHELVE_ID + " .sh-adv-hd:hover{color:#005bff;background:#eff6ff}#" + SHELVE_ID + " .sh-adv-hd .sum{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#" + SHELVE_ID + " .sh-adv-hd .tog{flex:none;color:#005bff;font-weight:700}#" + SHELVE_ID + " .sh-adv-bd{padding:7px 8px;border-top:1px solid #e2e8f0;background:#fff;display:flex;flex-direction:column;gap:6px}#" + SHELVE_ID + " .sh-close{margin-left:auto;border:none;background:#f1f5f9;width:26px;height:26px;border-radius:8px;font-size:17px;line-height:1;cursor:pointer;color:#475569}#" + SHELVE_ID + " .sh-close:hover{background:#e2e8f0;color:#0f172a}#" + SHELVE_ID + " .sh-prod{display:flex;align-items:center;gap:10px;padding:7px 16px;background:#f8fafc;border-bottom:1px solid #eef2f6;flex-shrink:0}#" + SHELVE_ID + " .sh-thumb{width:40px;height:40px;border-radius:7px;object-fit:cover;background:#e2e8f0;border:1px solid #e2e8f0;flex-shrink:0}#" + SHELVE_ID + " .sh-pinfo{flex:1;min-width:0}#" + SHELVE_ID + " .sh-ptitle{font-weight:700;font-size:12.5px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#" + SHELVE_ID + " .sh-pmeta{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin-top:2px;font-size:11.5px;color:#475569}#" + SHELVE_ID + " .sh-offer-in{width:170px;height:24px;padding:0 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-weight:700;color:#001a34;background:#fff}#" + SHELVE_ID + " .sh-body{flex:1;min-height:0;overflow-y:auto;padding:10px 14px;display:grid;grid-template-columns:minmax(310px,1.04fr) minmax(295px,.98fr) minmax(320px,1.08fr);grid-template-rows:auto 1fr;gap:10px 12px;align-items:stretch}#" + SHELVE_ID + " .sh-sec.sh-col-stores{grid-column:1;grid-row:1 / 3}#" + SHELVE_ID + " .sh-sec.sh-col-calc{grid-column:2;grid-row:1}#" + SHELVE_ID + " .sh-sec.sh-col-plan{grid-column:3;grid-row:1}#" + SHELVE_ID + " .sh-sec.sh-col-video{grid-column:2 / 4;grid-row:2;justify-content:center}@media (max-width:1120px){#" + SHELVE_ID + " .sh-body{grid-template-columns:1fr 1fr;grid-template-rows:auto}#" + SHELVE_ID + " .sh-sec.sh-col-stores{grid-column:1;grid-row:auto}#" + SHELVE_ID + " .sh-sec.sh-col-calc{grid-column:2;grid-row:auto}#" + SHELVE_ID + " .sh-sec.sh-col-plan{grid-column:1;grid-row:auto}#" + SHELVE_ID + " .sh-sec.sh-col-video{grid-column:1 / -1;grid-row:auto}}@media (max-width:780px){#" + SHELVE_ID + " .sh-body{grid-template-columns:1fr}#" + SHELVE_ID + " .sh-sec.sh-col-stores,#" + SHELVE_ID + " .sh-sec.sh-col-calc,#" + SHELVE_ID + " .sh-sec.sh-col-plan,#" + SHELVE_ID + " .sh-sec.sh-col-video{grid-column:1;grid-row:auto}}#" + SHELVE_ID + " .sh-vid-pill{font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;white-space:nowrap}#" + SHELVE_ID + " .sh-vid-pill.ok{background:#dcfce7;color:#15803d;border:1px solid #86efac}#" + SHELVE_ID + " .sh-vid-pill.warn{background:#fef3c7;color:#b45309;border:1px solid #fcd34d}#" + SHELVE_ID + " .sh-vid-pill.info{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}#" + SHELVE_ID + " .sh-vid-pill.muted{background:#f1f5f9;color:#475569;border:1px solid #cbd5e1}#" + SHELVE_ID + " .sh-vid-card{display:flex;flex-direction:column;gap:6px;padding:8px 10px;border-radius:9px;font-size:11.5px}#" + SHELVE_ID + " .sh-vid-row{display:flex;gap:6px;align-items:center}#" + SHELVE_ID + ' .sh-vid-row input[type="text"]{flex:1;min-width:0;height:30px;padding:0 9px;border:1px solid #cbd5e1;border-radius:7px;font-size:11.5px;background:#fff;color:#0f172a}#' + SHELVE_ID + " .sh-vid-row .sh-smbtn{height:30px;padding:0 11px;font-size:11.5px}#" + SHELVE_ID + " .sh-vid-row .sh-smbtn.accent{background:#2563eb;border-color:#2563eb;color:#fff}#" + SHELVE_ID + " .sh-vid-row .sh-smbtn.accent:hover{background:#1d4ed8}#" + SHELVE_ID + " .sh-sec{border:1px solid #e5eaf0;border-radius:11px;padding:9px 11px;background:#fff;display:flex;flex-direction:column;gap:6px;min-width:0;box-sizing:border-box}#" + SHELVE_ID + " .sh-shd{display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:800;font-size:12.5px;color:#001a34;padding-bottom:4px;border-bottom:1px solid #f1f5f9}#" + SHELVE_ID + " .sh-subhd{font-size:11px;font-weight:700;color:#334155;display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:1px}#" + SHELVE_ID + " .sh-toolbar{display:flex;flex-wrap:wrap;align-items:center;gap:5px;padding:5px 7px;background:#f8fafc;border-radius:7px;border:1px solid #eef2f6;font-size:11.5px}#" + SHELVE_ID + " .sh-smbtn{border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:2px 7px;font-size:11px;font-weight:600;cursor:pointer;color:#1e293b;white-space:nowrap}#" + SHELVE_ID + " .sh-smbtn:hover{border-color:#005bff;color:#005bff}#" + SHELVE_ID + " .sh-smbtn.pri{border-color:#bfdbfe;background:#eff6ff;color:#005bff}#" + SHELVE_ID + " .sh-batch-in{width:52px;height:22px;border:1px solid #cbd5e1;border-radius:5px;padding:0 5px;font-size:11.5px;font-weight:700;text-align:center}#" + SHELVE_ID + " .sh-stores{display:flex;flex-direction:column;gap:5px;flex:1;min-height:220px;max-height:460px;overflow-y:auto;padding-right:1px}#" + SHELVE_ID + " .sh-store{border:1px solid #e2e8f0;border-radius:9px;padding:6px 8px;background:#fcfdff;transition:border-color .15s}#" + SHELVE_ID + " .sh-store.on{border-color:#005bff;background:#f5f9ff}#" + SHELVE_ID + " .sh-store-top{display:flex;align-items:center;gap:6px;cursor:pointer}#" + SHELVE_ID + " .sh-store-name{font-weight:700;font-size:12.5px;color:#0f172a}#" + SHELVE_ID + " .sh-store-code{font-size:11px;color:#64748b}#" + SHELVE_ID + " .sh-store-tag{font-size:10px;padding:1px 6px;border-radius:4px;background:#e2e8f0;color:#475569;margin-left:auto;white-space:nowrap}#" + SHELVE_ID + " .sh-store-tag.warn{background:#fef3c7;color:#92400e}#" + SHELVE_ID + " .sh-store-cfg{display:grid;grid-template-columns:1fr 88px;gap:6px;margin-top:4px;padding-top:4px;border-top:1px dashed #dbe3ee;align-items:center}#" + SHELVE_ID + " .sh-store-offer{margin-top:4px;font-size:10.5px;color:#475569;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;word-break:break-all}#" + SHELVE_ID + " .sh-store-offer b{color:#1d4ed8;font-weight:700}#" + SHELVE_ID + " .sh-wh-sel,#" + SHELVE_ID + " .sh-stk-in{height:27px;border:1px solid #cbd5e1;border-radius:6px;padding:0 7px;font-size:11.5px;font-weight:600;background:#fff;width:100%;box-sizing:border-box}#" + SHELVE_ID + " .sh-stk-wrap{display:flex;align-items:center;gap:4px}#" + SHELVE_ID + " .sh-stk-wrap span{font-size:11px;color:#64748b;white-space:nowrap}#" + SHELVE_ID + " .sh-verify{background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:6px 9px;font-size:11px;color:#1e3a8a;line-height:1.45}#" + SHELVE_ID + " .sh-verify b{color:#005bff}#" + SHELVE_ID + " .sh-warn{background:#fffbeb;border:1px solid #fde68a;border-radius:7px;padding:5px 8px;font-size:11px;color:#92400e;line-height:1.35}#" + SHELVE_ID + " .sh-auth{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:5px 16px;background:#fef2f2;border-bottom:1px solid #fecaca;font-size:11px;color:#991b1b;line-height:1.4;flex-shrink:0}#" + SHELVE_ID + " .sh-auth.ok{background:#f0fdf4;border-bottom-color:#bbf7d0;color:#166534}#" + SHELVE_ID + " .sh-auth.loading{background:#f8fafc;border-bottom-color:#e2e8f0;color:#475569}#" + SHELVE_ID + " .sh-auth b{font-weight:800}#" + SHELVE_ID + " .sh-auth .txt{flex:1;min-width:220px}#" + SHELVE_ID + " .sh-auth .acts{display:flex;gap:6px;margin-left:auto}#" + SHELVE_ID + " .sh-auth-btn{height:23px;padding:0 9px;border-radius:6px;border:1px solid #fca5a5;background:#fff;color:#b91c1c;font-size:11px;font-weight:700;cursor:pointer;white-space:nowrap}#" + SHELVE_ID + " .sh-auth-btn:hover{background:#fef2f2;border-color:#ef4444}#" + SHELVE_ID + " .sh-auth-btn.pri{background:#b91c1c;border-color:#b91c1c;color:#fff}#" + SHELVE_ID + " .sh-auth-btn.pri:hover{background:#991b1b}#" + SHELVE_ID + " .sh-auth-btn.ok{border-color:#86efac;color:#15803d}#" + SHELVE_ID + " .sh-auth-btn.ok:hover{background:#f0fdf4;border-color:#22c55e}#" + SHELVE_ID + " .sh-auth-btn:disabled{opacity:.55;cursor:default}#" + SHELVE_ID + " .sh-profit{display:inline-flex;align-items:baseline;gap:6px;margin-left:auto;padding:4px 11px;border-radius:9px;background:#f0fdf4;border:1px solid #bbf7d0;color:#15803d;font-size:11.5px;font-weight:700;white-space:nowrap;line-height:1.15}#" + SHELVE_ID + " .sh-profit .k{font-size:11.5px;font-weight:700;opacity:.85}#" + SHELVE_ID + " .sh-profit .v{font-size:18px;font-weight:800;letter-spacing:.2px;font-variant-numeric:tabular-nums}#" + SHELVE_ID + " .sh-profit .r{font-size:12px;font-weight:700;opacity:.9}#" + SHELVE_ID + " .sh-profit.neg{background:#fef2f2;border-color:#fecaca;color:#b91c1c}#" + SHELVE_ID + " .sh-profit.zero{background:#f8fafc;border-color:#e2e8f0;color:#475569}#" + SHELVE_ID + " .sh-kpi-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;padding:6px 7px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;text-align:center}#" + SHELVE_ID + " .sh-kpi{display:flex;flex-direction:column;gap:1px;min-width:0}#" + SHELVE_ID + " .sh-kpi .k{font-size:10px;color:#64748b;font-weight:600;white-space:nowrap}#" + SHELVE_ID + " .sh-kpi .v{font-size:12.5px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;white-space:nowrap}#" + SHELVE_ID + " .sh-kpi .v.pos{color:#15803d}#" + SHELVE_ID + " .sh-kpi .v.neg{color:#b91c1c}#" + SHELVE_ID + " .sh-fgrid{display:grid;grid-template-columns:1fr 1fr;gap:7px;align-items:end}#" + SHELVE_ID + " .sh-fgrid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;align-items:end}#" + SHELVE_ID + " .sh-fld{display:flex;flex-direction:column;gap:2px;min-width:0}#" + SHELVE_ID + " .sh-fld label{font-size:11px;color:#64748b;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#" + SHELVE_ID + " .sh-fld input{height:28px;border:1px solid #cbd5e1;border-radius:6px;padding:0 7px;font-size:12px;font-weight:700;width:100%;box-sizing:border-box}#" + SHELVE_ID + " .sh-fld input.err{border-color:#ef4444;background:#fef2f2}#" + SHELVE_ID + " .sh-profit-bar{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 9px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;font-size:12px}#" + SHELVE_ID + " .sh-hero-grid{display:grid;grid-template-columns:1fr 1fr;gap:6px}#" + SHELVE_ID + " .sh-hero-opt{display:flex;gap:6px;align-items:flex-start;cursor:pointer;padding:5px 7px;border:1px solid #e2e8f0;background:#fff;border-radius:8px;font-size:11px;line-height:1.25;box-sizing:border-box}#" + SHELVE_ID + " .sh-hero-opt.on{border-color:#2563eb;background:#eff6ff}#" + SHELVE_ID + " .sh-hero-opt input{margin:2px 0 0;flex-shrink:0}#" + SHELVE_ID + " .sh-hero-opt .d{color:#64748b;font-size:10px;display:block;margin-top:1px}#" + SHELVE_ID + " .sh-ck-list{display:flex;flex-direction:column;gap:4px;padding:5px 8px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;font-size:11px;line-height:1.28;box-sizing:border-box}#" + SHELVE_ID + " .sh-ck-item{display:flex;align-items:flex-start;gap:6px;cursor:pointer;color:#1e293b}#" + SHELVE_ID + " .sh-ck-item input{margin:2px 0 0;flex-shrink:0}#" + SHELVE_ID + " .sh-ck-item span{min-width:0;flex:1}#" + SHELVE_ID + " .sh-ck-item.wm{padding:4px 7px;border:1px solid #e2e8f0;border-radius:7px;background:#f8fafc;font-size:11px;line-height:1.28;box-sizing:border-box}#" + SHELVE_ID + " .sh-modes{display:flex;flex-direction:column;gap:4px}#" + SHELVE_ID + " .sh-mode{display:flex;align-items:flex-start;gap:7px;padding:5px 8px;border:1px solid #e2e8f0;border-radius:8px;cursor:pointer;background:#fff;box-sizing:border-box}#" + SHELVE_ID + " .sh-mode.on{border-color:#005bff;background:#f5f9ff}#" + SHELVE_ID + " .sh-mode.real.on{border-color:#dc2626;background:#fef2f2}#" + SHELVE_ID + " .sh-mode input{margin:2px 0 0;flex-shrink:0}#" + SHELVE_ID + " .sh-mode-t{font-weight:700;font-size:11.5px;color:#0f172a;line-height:1.25}#" + SHELVE_ID + " .sh-mode-d{font-size:10px;color:#64748b;margin-top:1px;line-height:1.25}#" + SHELVE_ID + " .sh-node-grid{display:grid;grid-template-columns:1fr 1fr;gap:4px 8px;padding:5px 8px;border:1px solid #e2e8f0;border-radius:8px;background:#f8fafc;font-size:11px;box-sizing:border-box}#" + SHELVE_ID + " .sh-node-opt{display:flex;align-items:center;gap:5px;cursor:pointer;color:#475569;white-space:nowrap}#" + SHELVE_ID + " .sh-node-opt.on{color:#2563eb;font-weight:700}#" + SHELVE_ID + " .sh-node-opt input{margin:0;flex-shrink:0}#" + SHELVE_ID + " .sh-ft{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 16px;border-top:1px solid #e5eaf0;background:#f8fafc;flex-shrink:0;position:relative;z-index:2}#" + SHELVE_ID + " .sh-ft-info{font-size:11.5px;color:#334155}#" + SHELVE_ID + " .sh-ft-acts{display:flex;align-items:center;gap:8px}#" + SHELVE_ID + " .sh-btn{height:34px;padding:0 15px;border-radius:8px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid transparent}#" + SHELVE_ID + " .sh-btn-cancel{background:#fff;border-color:#cbd5e1;color:#334155}#" + SHELVE_ID + " .sh-btn-ok{background:#005bff;color:#fff}#" + SHELVE_ID + " .sh-btn-ok.real{background:#dc2626}#" + SHELVE_ID + " .sh-btn-ok:disabled{opacity:.5;cursor:not-allowed}#" + SHELVE_ID + " .sh-prog{border-top:1px solid #e5eaf0;padding:10px 16px;background:#f8fafc;max-height:190px;overflow-y:auto;flex-shrink:0}#" + SHELVE_ID + " .sh-prog-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;border:1px solid #e2e8f0;border-radius:8px;background:#fff;margin-top:6px;font-size:12px}#" + SHELVE_ID + " .sh-pill{padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700}#" + SHELVE_ID + " .sh-pill.queued{background:#f1f5f9;color:#475569}#" + SHELVE_ID + " .sh-pill.running{background:#dbeafe;color:#1d4ed8}#" + SHELVE_ID + " .sh-pill.succeeded{background:#dcfce7;color:#15803d}#" + SHELVE_ID + " .sh-pill.failed{background:#fee2e2;color:#b91c1c}#" + SHELVE_ID + " .sh-pill.skipped{background:#fef3c7;color:#92400e}#" + SHELVE_ID + " .sh-bg-note{display:flex;flex-direction:column;gap:3px;padding:9px 11px;border-radius:9px;background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;font-size:12px;line-height:1.5;margin-bottom:4px}#" + SHELVE_ID + " .sh-bg-note b{color:#1d4ed8}#" + SHELVE_ID + " .sh-bg-note .sub{font-size:11px;color:#3b5b9a}#" + SHELVE_ID + " .sh-bg-note.done{background:#f0fdf4;border-color:#bbf7d0;color:#166534}#" + SHELVE_ID + " .sh-bg-note.done b{color:#15803d}#" + SHELVE_ID + " .sh-bg-note.err{background:#fef2f2;border-color:#fecaca;color:#991b1b}#" + SHELVE_ID + " .sh-bg-note.err b{color:#b91c1c}#" + SHELVE_ID + " .sh-step{display:flex;gap:6px;align-items:flex-start;padding:6px 9px;border-radius:8px;background:#fff;border:1px dashed #dbe3ee;font-size:11px;color:#475569;line-height:1.45;margin-top:2px}#" + SHELVE_ID + " .sh-step .k{flex:none;font-weight:700;color:#64748b}#" + SHELVE_ID + " .sh-step .v{flex:1;min-width:0;word-break:break-all;color:#0f172a}";
    var ZOOM_ID = "__zl-jinhe-rank-zoom";
    function money(v, suffix) {
      if (v == null || v === "" || isNaN(Number(v))) return "--";
      return r2(v).toFixed(2) + (suffix == null ? "\xA5" : suffix);
    }
    function money1(v) {
      if (v == null || v === "" || isNaN(Number(v))) return "-";
      return Number(v).toFixed(1) + "\xA5";
    }
    function headerHtml() {
      var dockLabel = state.dockMode === "dock" ? "\u60AC\u6D6E" : "\u505C\u9760\u53F3\u4FA7";
      var dockTitle = state.dockMode === "dock" ? "\u53D6\u6D88\u53F3\u4FA7\u62FC\u63A5\uFF0C\u6539\u4E3A\u53EF\u62D6\u62FD\u60AC\u6D6E\u7A97" : "\u8D34\u56DE\u9875\u9762\u53F3\u4FA7\u5E76\u4E3A\u539F\u9875\u9762\u9884\u7559\u7A7A\u95F4";
      return '<div class="mz-hd" data-drag-handle="1"><span class="mz-drag" data-drag-handle="1" title="\u62D6\u62FD\u79FB\u52A8\u9762\u677F">\u22EE\u22EE</span><span class="mz-logo">' + YN_LOGO_SVG + '</span><a class="mz-hd-title" href="https://yangnex.com" target="_blank" rel="noopener noreferrer" title="yangnex.com \u5B98\u7F51">Yang<span class="yn-nex">Nex</span><span class="yn-com">.com</span></a><button type="button" class="mz-authchip loading" data-act="auth-check" title="OZON / 1688 \u767B\u5F55\u6001\uFF08\u70B9\u51FB\u7ACB\u5373\u590D\u68C0\uFF09">\u68C0\u6D4B\u4E2D</button><button type="button" class="mz-close" data-act="close" title="\u6536\u8D77\u9762\u677F">\xD7</button></div><div class="mz-tools"><button type="button" class="mz-dockbtn mz-tr-btn" data-act="toggle-tr" title="\u9875\u9762\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF08\xA50 \u514D\u8D39 \xB7 \u4E0D\u6C61\u67D3\u91C7\u96C6\uFF09\uFF0C\u70B9\u51FB\u5F00\u5173">\u8BD1\u2713 \u65C1\u6CE8</button><button type="button" class="mz-dockbtn" data-act="toggle-dock" title="' + esc(dockTitle) + '">' + esc(dockLabel) + '</button><button type="button" class="mz-dockbtn mz-capture' + (state.capturing ? " on" : "") + '" data-act="capture"' + (state.capturing ? " disabled" : "") + ' title="\u91CD\u65B0\u91C7\u96C6\uFF08\u4EF6\u91CD\u5C3A / \u8425\u9500\u6570\u636E / \u7C7B\u76EE\u5C5E\u6027\uFF09">' + (state.capturing ? '<span class="mz-spin">\u27F3</span> ' + state.captureSec + "s" : state.capturedAt ? "\u2713\u6570\u636E" : "\u91C7\u6570\u636E") + '</button><button type="button" class="mz-dockbtn mz-refresh' + (state.refreshing ? " on" : "") + '" data-act="refresh"' + (state.refreshing ? " disabled" : "") + ' title="\u91CD\u65B0\u91C7\u96C6\u9875\u9762\u4EF7\u683C\u5E76\u63A8\u7B97\u540E\u53F0\u552E\u4EF7">' + (state.refreshing ? '<span class="mz-spin">\u27F3</span> \u5237\u65B0\u4E2D' : "\u5237\u65B0") + '</button></div><div class="mz-tabs"><div class="mz-tab' + (state.tab === "calc" ? " on" : "") + '" data-tab="calc">\u8BA1\u7B97\u5229\u6DA6</div><div class="mz-tab' + (state.tab === "data" ? " on" : "") + '" data-tab="data">\u5546\u54C1\u6570\u636E</div><div class="mz-tab' + (state.tab === "settings" ? " on" : "") + '" data-tab="settings">\u8BBE\u7F6E</div></div>';
    }
    function calcHtml() {
      recompute();
      var p = state.lastProfit || {};
      var f = state.form;
      var profit = p.profit;
      var ratePct = p.saleProfitRate;
      var spaceTxt = profit == null ? "--" : (profit >= 0 ? "+" : "") + r2(profit).toFixed(2) + "\xA5";
      var est = C().estimateFreightCny(n(f.weightG), n(f.lengthCm), n(f.widthCm), n(f.heightCm), freightOpts());
      var size = C().sizeClassOf(n(f.weightG), n(f.lengthCm), n(f.widthCm), n(f.heightCm), sellRubOf(f.sellPriceCny));
      var volMode = f.volumeMode === "volumetric" ? "\u8BA1\u629B" : "\u4E0D\u8BA1\u629B";
      var billLabel = f.volumeMode === "volumetric" ? "\u8BA1\u629B" : "\u4E0D\u8BA1\u629B";
      var rank = rankInfo();
      var tag = C().salePriceTag(rank, sellCny());
      var hasPurchase = n(f.purchasePriceCny) != null && n(f.purchasePriceCny) > 0;
      var marginColor = ratePct == null ? "#001a34" : ratePct < 0 ? "#ef4444" : "#22c55e";
      var html = '<div class="mz-card">';
      html += '<div class="mz-sec-hd mz-sec-hd-hero"><div class="mz-hero-tags">' + statusTagsHtml(true) + "</div>";
      html += '<div class="mz-space" data-act="toggle-calc"><span>' + (state.calcCollapsed ? "\u5C55\u5F00" : "\u6536\u8D77") + "</span><span>" + (state.calcCollapsed ? "\u25BE" : "\u25B4") + "</span></div></div>";
      // 营销数据整体（红框 Bento）：默认展开，可在设置里改为默认隐藏；不显示摘要行
      if (marketingExpanded()) html += '<div class="mz-insight-box on">' + insightHtml() + "</div>";
      if (state.calcCollapsed) {
        html += "</div>";
        return html;
      }
      var plans = visibleLogisticsPlans();
      plans.forEach(function(plan) {
        var on = f.logisticsId === plan.id && plan.available;
        var cls = "mz-logi" + (on ? " on" : "") + (!plan.available ? " off" : "") + (plans.length === 1 ? " solo" : "");
        html += '<div class="' + cls + '" data-act="logi" data-logi="' + plan.id + '">';
        html += '<div class="mz-logi-top"><span class="mz-check">' + (on ? "\u2713" : "") + "</span>";
        html += '<span class="mz-logi-name">' + esc(plan.name + " " + plan.duration) + "</span></div>";
        if (plan.available) {
          var profitDisp = !hasPurchase ? "--" : profit == null ? "--" : r2(profit).toFixed(2) + '<span class="mz-cur">\xA5</span>';
          var marginDisp = !hasPurchase ? "--" : ratePct == null ? "--" : r2(ratePct).toFixed(1) + "%";
          var profitStyle = !hasPurchase ? ' style="color:#94a3b8"' : "";
          var marginStyle = !hasPurchase ? ' style="color:#94a3b8"' : ' style="color:' + marginColor + '"';
          var profitTip = !hasPurchase ? "\u586B\u91C7\u8D2D\u6210\u672C\u540E\u81EA\u52A8\u6838\u7B97\u542BVAT22%\u51C0\u5229" : "\u67E5\u770B\u5229\u6DA6\u600E\u4E48\u7B97";
          html += '<div class="mz-logi-metrics">';
          html += '<div class="mz-metric" data-act="tip-profit" title="' + profitTip + '"><div class="k">\u9884\u4F30\u5229\u6DA6\u989D</div><div class="v profit-lg"' + profitStyle + ">" + profitDisp + "</div></div>";
          html += '<div class="mz-metric" data-act="edit-margin" data-mk="sale" title="\u70B9\u51FB\u6309\u552E\u4EF7\u5229\u6DA6\u7387\u53CD\u63A8\u5B9A\u4EF7"><div class="k">\u9884\u4F30\u6BDB\u5229\u7387</div><div class="v"' + marginStyle + ">" + marginDisp + "</div></div>";
          html += '<div class="mz-metric" data-act="tip-freight" title="\u67E5\u770B\u8FD0\u8D39\u600E\u4E48\u7B97"><div class="k">\u9884\u4F30\u8FD0\u8D39</div><div class="v freight-lg">' + (est.freightCny != null ? r2(est.freightCny).toFixed(2) + '<span class="mz-cur">\xA5</span>' : "--") + "</div></div>";
          html += "</div>";
        } else {
          html += '<div class="mz-logi-reason">' + esc(plan.reason || "\u8BE5\u7EBF\u8DEF\u4E0D\u53EF\u7528") + "</div>";
        }
        html += "</div>";
      });
      var volOn = est.volumeMode === "volumetric";
      var over = !!est.oversized;
      var dimsLabel = state.dimsSource === "official" ? "\u5B98\u65B9\u5305\u88C5\u6570\u636E" : state.dimsSource === "manual" ? "\u4EBA\u5DE5\u5DF2\u6838\u5B9E" : state.dimsSource === "page" ? "\u524D\u53F0\u53C2\u8003(\u5EFA\u8BAE\u6838\u5B9E)" : "\u5F85\u8865\u91CD\u5C3A";
      var dimsColor = state.dimsSource === "official" ? "#15803d" : state.dimsSource === "manual" ? "#005bff" : state.dimsSource === "page" ? "#b45309" : "#dc2626";
      html += '<div class="mz-ship">';
      html += "<span><b>" + esc(size && size.code || "--") + "</b> " + esc(size && size.name || "") + "</span>";
      html += "<span>\u8BA1\u8D39\u91CD " + (est.chargeableWeightG ? est.chargeableWeightG + "g" : n(f.weightG) != null ? r2(n(f.weightG)) + "g" : "--") + "</span>";
      html += '<span class="mz-stag ' + (volOn ? "on" : "off") + '">' + (volOn ? "\u8BA1\u629B" : "\u4E0D\u8BA1\u629B") + "</span>";
      html += '<span class="mz-stag ' + (over ? "on" : "off") + '">' + (over ? "\u8D85\u957F" : "\u4E0D\u8D85\u957F") + "</span>";
      html += '<span style="font-size:10px;font-weight:700;color:' + dimsColor + '">' + esc(dimsLabel) + "</span>";
      html += "</div>";
      var tierName = est.tier && est.tier.name || size && size.code || "";
      var needVol = !!est.billable && (tierName === "Big" || tierName === "Premium Big" || est.tier && est.tier.volumetric);
      if (needVol || !est.shippable && est.reason) {
        html += '<div class="mz-size" style="color:#64748b;font-size:11px">';
        if (needVol) {
          html += "<span>\u8BA1\u629B\uFF1A\u8BA1\u8D39\u91CD " + (est.chargeableWeightG ? est.chargeableWeightG + "g" : "--");
          html += " = max(\u5B9E\u9645\u91CD " + (n(f.weightG) != null ? r2(n(f.weightG)) + "g" : "--");
          html += "\uFF0C\u4F53\u79EF\u91CD " + (est.volumetricWeightG ? est.volumetricWeightG + "g" : "--");
          html += "\uFF1D\u957F\xD7\u5BBD\xD7\u9AD8\xF712000\xD71000g)</span>";
        }
        if (!est.shippable && est.reason) html += '<span style="color:#ef4444">' + esc(est.reason) + "</span>";
        html += "</div>";
      }
      html += '<div style="font-size:11px;line-height:1.5;color:#64748b;margin:2px 0 6px"><a href="https://yangnex.com" target="_blank" rel="noopener noreferrer" style="color:#005bff;text-decoration:none;font-weight:600">开源版请手动填写重量和尺寸，官方完整版自动填写</a></div>';
      html += '<div class="mz-tiles">';
      html += tile("\u91CD\u91CF/\u514B", "weightG", f.weightG, "number", "0.1");
      html += '<div class="mz-tile"><span class="mz-bar"></span><div class="mz-lab">\u7269\u6D41</div>';
      html += '<select class="mz-sel" data-f="logisticsName"><option value="OGL" selected>OGL</option></select></div>';
      html += "</div>";
      html += '<div class="mz-dims">';
      html += tile("\u957F/cm", "lengthCm", f.lengthCm, "number", "0.1");
      html += tile("\u5BBD/cm", "widthCm", f.widthCm, "number", "0.1");
      html += tile("\u9AD8/cm", "heightCm", f.heightCm, "number", "0.1");
      html += "</div>";
      var rankColor = !rank.rank ? "#333" : rank.rank === 1 ? "#22c55e" : rank.rank <= 3 ? "#f59e0b" : "#ef4444";
      var rankText = rank.rank ? rank.rankCapped ? rank.rank - 1 + "+" : String(rank.rank) : "--";
      html += '<div class="mz-rank" data-act="open-rank" title="\u67E5\u770B\u8DDF\u5356\u7ADE\u4E89\u5217\u8868">';
      html += '<span>\u67E5\u770B\u6392\u540D\uFF1A<b style="color:' + rankColor + '">' + rankText + "</b> / " + (rank.total || "--") + "</span>";
      html += "<span>\u524D\u4E00\u540D\uFF1A" + (rank.previousPrice != null ? r2(rank.previousPrice).toFixed(2) + "\xA5" : "--") + "</span>";
      html += "<span>\u6700\u4F4E\u4EF7\uFF1A" + (rank.lowestPrice != null ? r2(rank.lowestPrice).toFixed(2) + "\xA5" : "--") + "</span>";
      html += "</div>";
      var low = rank.lowestPrice;
      var noLow = low == null;
      var floorPct = floorProfitRate();
      var midPct = midProfitRate();
      var tgt = targetProfitRate();
      var sellRubPreview = sellRubOf(f.sellPriceCny);
      var purchaseCny = n(p.purchasePriceCny) || 0;
      var purRate = hasPurchase && purchaseCny > 0 && p.profit != null ? p.profit / purchaseCny * 100 : null;
      html += '<div class="mz-price-tiles">';
      html += '<div class="mz-price-card sale">';
      html += '<div class="mz-price-seg" role="group" aria-label="\u552E\u4EF7\u6A21\u5F0F">';
      html += '<button type="button" class="mz-seg-green ' + (state.quickMode === "favorable" ? "on" : "") + '" data-act="set-favorable"' + (noLow ? " disabled" : "") + ' title="\u552E\u4EF7\u8BBE\u4E3A\u6700\u4F4E\u4EF7 \xD7 1.05">\u6709\u5229</button>';
      html += '<button type="button" class="mz-seg-yellow ' + (state.quickMode === "medium" ? "on" : "") + '" data-act="set-medium"' + (noLow ? " disabled" : "") + ' title="\u552E\u4EF7\u8BBE\u4E3A\u6700\u4F4E\u4EF7 \xD7 1.15">\u4E2D\u7B49</button>';
      html += "</div>";
      html += '<div class="mz-price-stats">';
      var idxTxt = tag.indexText ? (function() {
        var v = Number(tag.indexText);
        return isFinite(v) ? v.toFixed(1) : String(tag.indexText);
      })() : "";
      html += '<div class="mz-price-stat"><div class="mz-price-k">\u552E\u4EF7';
      html += '<span class="mz-price-tag" style="color:' + tag.color + '">' + esc(tag.label) + idxTxt + "</span></div>";
      var sellDisp = fmtSell1(f.sellPriceCny);
      html += '<div class="mz-price-v"><input class="mz-price-in' + digitCls(sellDisp) + '" data-f="sellPriceCny" type="text" inputmode="decimal" autocomplete="off" title="\u9ED8\u8BA4\u663E\u793A\u5BF9\u65B9\u540E\u53F0\u4EF7\uFF0C\u53EF\u76F4\u63A5\u4FEE\u6539" value="' + esc(sellDisp) + '"><span class="mz-price-unit">\xA5</span></div>';
      html += "</div>";
      html += '<div class="mz-price-dv"></div>';
      var rubTxt = sellRubPreview != null ? String(Math.round(sellRubPreview)) : "--";
      html += '<div class="mz-price-stat"><div class="mz-price-k sub">\u5362\u5E03\u552E\u4EF7\u7EA6</div>';
      html += '<div class="mz-price-v"><span class="mz-price-num' + digitCls(rubTxt) + '">' + rubTxt + "</span></div>";
      html += "</div>";
      html += "</div>";
      var rankModes = [
        { mode: "floor", no: rankFloorNo(), label: "\u524D\u6392\u540D" },
        { mode: "mid", no: rankMidNo(), label: "\u4E2D\u6392\u540D" },
        { mode: "target", no: rankTargetNo(), label: "\u9AD8\u6392\u540D" }
      ];
      html += '<div class="mz-price-seg three with-label mz-pur-seg mz-rank-seg" role="group" aria-label="\u6392\u540D\u5FEB\u6377\u5B9A\u4EF7">';
      html += '<span class="mz-seg-label" title="\u6309\u5BF9\u5E94\u6392\u540D\u7ADE\u4E89\u8005\u540E\u53F0\u4EF7\u51CF 0.1 \u5143\u5B9A\u4EF7\uFF0C\u6392\u540D\u53EF\u5728\u8BBE\u7F6E\u91CC\u6539">\u6392\u540D</span>';
      rankModes.forEach(function(b) {
        html += '<button type="button" class="' + (state.rankQuick === b.mode ? "on" : "") + '" data-act="rank-quick" data-mode="' + b.mode + '" title="\u6309\u7B2C ' + b.no + " \u540D\u7ADE\u4E89\u8005\u540E\u53F0\u4EF7\u51CF 0.1\xA5 \u5B9A\u4EF7\uFF08" + b.label + '\uFF0C\u53EF\u5728\u8BBE\u7F6E\u91CC\u6539\uFF09">' + esc(String(b.no)) + "</button>";
      });
      html += "</div></div>";
      html += '<div class="mz-price-card">';
      html += '<div class="mz-price-seg three with-label" role="group" aria-label="\u6BDB\u5229\u76EE\u6807">';
      html += '<span class="mz-seg-label">\u6BDB\u5229</span>';
      var gainButtons = [
        { mode: "floor", pct: floorPct, cls: "mz-seg-red", label: "\u5E95\u7EBF\u76EE\u6807" },
        { mode: "mid", pct: midPct, cls: "mz-seg-yellow", label: "\u4E2D\u76EE\u6807" },
        { mode: "target", pct: tgt, cls: "mz-seg-green", label: "\u9AD8\u76EE\u6807" }
      ];
      gainButtons.forEach(function(b) {
        html += '<button type="button" class="' + b.cls + " " + (state.gainMode === b.mode ? "on" : "") + '" data-act="gain-' + b.mode + '" title="\u6309' + b.label + " " + esc(String(b.pct)) + '% \u552E\u4EF7\u5229\u6DA6\u7387\u53CD\u63A8\u5B9A\u4EF7">' + esc(String(b.pct)) + "%</button>";
      });
      html += "</div>";
      html += '<div class="mz-price-stats">';
      html += '<div class="mz-price-stat"><div class="mz-price-k">\u91C7\u8D2D\u6210\u672C<span style="color:#ef4444"> *</span></div>';
      html += '<div class="mz-price-v"><input class="mz-price-in' + digitCls(f.purchasePriceCny) + '" data-f="purchasePriceCny" type="text" inputmode="decimal" autocomplete="off" title="1688 \u8D27\u4EF7 + \u56FD\u5185\u8FD0\u8D39\uFF0C\u53EF\u76F4\u63A5\u4FEE\u6539" value="' + esc(f.purchasePriceCny) + '"><span class="mz-price-unit big">\xA5</span></div></div>';
      html += '<div class="mz-price-dv"></div>';
      var purTxt = purRate != null ? String(Math.round(purRate)) : "--";
      html += '<div class="mz-price-stat" data-act="edit-margin" data-mk="purchase" title="\u70B9\u51FB\u6309\u91C7\u8D2D\u5229\u6DA6\u7387\u53CD\u63A8\u5B9A\u4EF7\uFF08\u5229\u6DA6\u989D \xF7 \u91C7\u8D2D\u6210\u672C\uFF0C\u91C7\u8D2D\u6210\u672C=\u8D27\u4EF7+\u56FD\u5185\u8FD0\u8D39\uFF09"><div class="mz-price-k sub">\u91C7\u8D2D\u5229\u6DA6\u7387</div>';
      html += '<div class="mz-price-v"><span class="mz-price-num' + digitCls(purTxt) + '">' + purTxt + '</span><span class="mz-price-unit big">%</span></div></div>';
      html += "</div>";
      var purFloorPct = purFloorRate();
      var purMidPct = purMidRate();
      var purTargetPct = purTargetRate();
      var purButtons = [
        { mode: "floor", pct: purFloorPct, label: "\u5E95\u7EBF\u76EE\u6807" },
        { mode: "mid", pct: purMidPct, label: "\u4E2D\u76EE\u6807" },
        { mode: "target", pct: purTargetPct, label: "\u9AD8\u76EE\u6807" }
      ];
      html += '<div class="mz-price-seg three with-label mz-pur-seg" role="group" aria-label="\u91C7\u8D2D\u5229\u6DA6\u7387\u76EE\u6807">';
      html += '<span class="mz-seg-label" title="\u91C7\u8D2D\u5229\u6DA6\u7387\u5FEB\u6377\u952E\uFF0C\u70B9\u51FB\u6309\u5BF9\u5E94\u76EE\u6807\u53CD\u63A8\u552E\u4EF7">\u91C7\u5229</span>';
      purButtons.forEach(function(b) {
        html += '<button type="button" class="' + (state.purQuick === b.mode ? "on" : "") + '" data-act="pur-quick" data-mode="' + b.mode + '" title="\u6309\u91C7\u8D2D\u5229\u6DA6\u7387 ' + esc(String(b.pct)) + "% \u53CD\u63A8\u5B9A\u4EF7\uFF08" + b.label + '\uFF0C\u53EF\u5728\u8BBE\u7F6E\u91CC\u6539\uFF09">' + esc(String(b.pct)) + "%</button>";
      });
      html += "</div>";
      html += "</div></div>";
      if (sellCny() > 0 && C() && C().computePurchaseCeiling) {
        var cb = state.ceilingBase === "cost" || state.ceilingBase === "purchase" ? state.ceilingBase : "sale";
        var cbTiers = cb === "purchase" ? [
          { label: "\u5E95\u7EBF " + purFloorPct + "%", rate: purFloorPct },
          { label: "\u4E2D\u6863 " + purMidPct + "%", rate: purMidPct },
          { label: "\u9AD8\u6863 " + purTargetPct + "%", rate: purTargetPct }
        ] : [
          { label: "\u5E95\u7EBF " + floorPct + "%", rate: floorPct },
          { label: "\u4E2D\u6863 " + midPct + "%", rate: midPct },
          { label: "\u9AD8\u6863 " + tgt + "%", rate: tgt }
        ];
        var cInput = formNums();
        var cRes = cbTiers.map(function(t) {
          return {
            label: t.label,
            rate: t.rate,
            r: C().computePurchaseCeiling(Object.assign({}, cInput, {
              marginBase: cb,
              targetRatePct: t.rate,
              domesticFreightIncluded: true
            }))
          };
        });
        var curPur = n(f.purchasePriceCny) || 0;
        var formulaHint = cb === "sale" ? "\u6BDB\u5229\xF7\u552E\u4EF7" : cb === "cost" ? "\u5229\u6DA6\xF7\u603B\u6210\u672C" : "\u5229\u6DA6\xF7\u91C7\u8D2D\u6210\u672C";
        html += '<div class="mz-ceil">';
        html += '<div class="mz-ceil-hd"><span class="mz-ceil-t">\u{1F3AF} \u6700\u9AD8\u53EF\u91C7\u8D2D\u4E0A\u9650</span>';
        html += '<div class="mz-ceil-tabs" role="group" aria-label="\u4E0A\u9650\u53CD\u63A8\u5206\u6BCD">';
        html += '<button type="button" class="' + (cb === "sale" ? "on" : "") + '" data-act="ceil-base" data-base="sale">\u6BDB\u5229\xF7\u552E\u4EF7</button>';
        html += '<button type="button" class="' + (cb === "cost" ? "on" : "") + '" data-act="ceil-base" data-base="cost">\u6210\u672C\xF7\u603B\u672C</button>';
        html += '<button type="button" class="' + (cb === "purchase" ? "on" : "") + '" data-act="ceil-base" data-base="purchase">\u91C7\u5229\xF7\u91C7\u8D2D</button>';
        html += "</div></div>";
        html += '<div class="mz-ceil-grid">';
        cRes.forEach(function(it) {
          var maxV = it.r && it.r.ok ? it.r.maxTotalPurchaseCny : null;
          var canBuy = maxV != null && maxV > 0;
          var tCls = !canBuy ? "bad" : curPur > 0 ? curPur <= maxV + 1e-6 ? "ok" : "over" : "";
          var valTxt = canBuy ? "\u2264 \xA5" + maxV.toFixed(1) : "\u4E0D\u53EF\u505A";
          var tTip = canBuy ? "\u70B9\u51FB\u586B\u5165\u91C7\u8D2D\u6210\u672C \xA5" + maxV.toFixed(2) + "\uFF08\u5DF2\u542B\u56FD\u5185\u8FD0\u8D39\u53E3\u5F84 \xB7 " + formulaHint + " = " + it.rate + "%\uFF09" : "\u5F53\u524D\u552E\u4EF7\u6263\u9664\u975E\u91C7\u8D2D\u6210\u672C\u540E\u65E0\u91C7\u8D2D\u7A7A\u95F4";
          html += '<button type="button" class="mz-ceil-tile ' + tCls + '" data-act="apply-ceil" data-val="' + (canBuy ? esc(String(maxV)) : "") + '"' + (canBuy ? "" : " disabled") + ' title="' + esc(tTip) + '">';
          html += '<div class="mz-ceil-k">' + esc(it.label) + "</div>";
          html += '<div class="mz-ceil-v">' + esc(valTxt) + "</div>";
          html += "</button>";
        });
        html += "</div>";
        var floorCeil = cRes[0] && cRes[0].r && cRes[0].r.ok ? cRes[0].r.maxTotalPurchaseCny : null;
        var cmpHtml = "";
        if (curPur > 0 && floorCeil != null) {
          if (curPur <= floorCeil + 1e-6) {
            cmpHtml = '<span class="mz-ceil-cmp ok">\u2713 \u5F53\u524D\xA5' + curPur.toFixed(1) + " \u4F4E\u4E8E\u5E95\u7EBF\u4E0A\u9650</span>";
          } else {
            cmpHtml = '<span class="mz-ceil-cmp over">\u26A0 \u8D85\u51FA\u5E95\u7EBF\u4E0A\u9650 \xA5' + (curPur - floorCeil).toFixed(1) + "</span>";
          }
        }
        var vatTxt = currentVatRatePct() > 0 ? "\u542BVAT" + currentVatRatePct() + "%" : "\u4E0D\u542BVAT";
        html += '<div class="mz-ceil-foot"><span>\u4E0A\u9650=1688\u8D27\u4EF7+\u56FD\u5185\u8FD0\u8D39 \xB7 ' + esc(formulaHint) + " \xB7 " + esc(vatTxt) + "</span>" + cmpHtml + "</div>";
        html += "</div>";
      }
      if (hasPurchase && ratePct != null && purRate != null) {
        var saleDispPct = r2(ratePct).toFixed(1);
        var purDispPct = r2(purRate).toFixed(1);
        if (ratePct < floorPct - 1e-9 || purRate < purFloorPct - 1e-9) {
          html += '<div class="mz-floor-alert err">\u26A0 \u7834\u5E95\u7EBF\u63D0\u9192\uFF1A\u9500\u552E\u5229\u6DA6\u7387 ' + esc(saleDispPct) + "%\uFF08\u5E95\u7EBF " + esc(String(floorPct)) + "%\uFF09\xB7 \u91C7\u8D2D\u6210\u672C\u5229\u6DA6\u7387 " + esc(purDispPct) + "%\uFF08\u5E95\u7EBF " + esc(String(purFloorPct)) + "% / \u4E2D " + esc(String(purMidPct)) + "% / \u9AD8 " + esc(String(purTargetPct)) + "%\uFF09</div>";
        } else if (purRate < purTargetPct - 1e-9) {
          html += '<div class="mz-floor-alert warn">\u91C7\u8D2D\u6210\u672C\u5229\u6DA6\u7387 ' + esc(purDispPct) + "%\uFF08\u5DF2\u8FC7 " + esc(String(purFloorPct)) + "% \u5E95\u7EBF\uFF0C\u8DDD\u4E2D\u76EE\u6807 " + esc(String(purMidPct)) + "% / \u9AD8\u76EE\u6807 " + esc(String(purTargetPct)) + "% \u4ECD\u6709\u7A7A\u95F4\uFF09</div>";
        } else {
          html += '<div class="mz-floor-alert ok">\u2713 \u53CC\u5229\u6DA6\u7387\u8FBE\u6807</div>';
        }
      }
      html += '<div class="mz-extra">';
      var manualParsing = !!(srcVerify.inFlight && state.sourceVerify && state.sourceVerify.manualUrl);
      html += '<label style="white-space:nowrap">\u91C7\u8D2D\u94FE\u63A5</label>';
      html += '<div class="zl-src-urlrow"><input class="mz-plain" data-f="purchaseUrl" type="text" inputmode="url" placeholder="\u7C98\u8D34 1688 \u94FE\u63A5\uFF0C\u70B9\u53F3\u4FA7\u300C\u89E3\u6790\u300D\u9009\u89C4\u683C" value="' + esc(f.purchaseUrl) + '"><button type="button" class="zl-src-btn" data-act="parse-source-url"' + (manualParsing ? " disabled" : "") + ' title="\u91C7\u96C6\u5F53\u524D 1688 \u94FE\u63A5\u7684\u89C4\u683C\u3001\u4EF7\u683C\u3001\u8FD0\u8D39\u4E0E\u4EF6\u91CD\uFF0C\u624B\u52A8\u9009\u62E9\u5177\u4F53\u89C4\u683C\u5E76\u767B\u8BB0">' + (manualParsing ? "\u89E3\u6790\u4E2D\u2026" : "\u89E3\u6790") + "</button></div>";
      var whMeta = warehouseMeta(f);
      html += '<label style="white-space:nowrap">\u8D27\u6E90\u53D1\u8D27\u5730</label>';
      html += '<div class="zl-src-urlrow"><input class="mz-plain" data-f="shipFrom" placeholder="\u5982\uFF1A\u6D59\u6C5F\u91D1\u534E / \u5E7F\u4E1C\u5E7F\u5DDE\uFF08\u9ED8\u8BA4\u5609\u5174\u4ED3\uFF09" value="' + esc(f.shipFrom) + '"><select class="' + whMeta.cls + '" data-f="warehouseTarget" title="' + esc(whMeta.title) + '" aria-label="\u5339\u914D\u4ED3\u5E93"><option value="jiaxing"' + (whMeta.target === "jiaxing" ? " selected" : "") + '>\u5609\u5174\u4ED3</option><option value="guangzhou"' + (whMeta.target === "guangzhou" ? " selected" : "") + ">\u5E7F\u5DDE\u4ED3</option></select></div>";
      var hasMatched = !!(autoSrc.done || state.sourceCandidates && state.sourceCandidates.length > 0);
      var matchBtnText = autoSrc.inFlight ? "\u5339\u914D\u4E2D\u2026" : hasMatched ? "\u21BB \u91CD\u65B0\u5339\u914D\u8D27\u6E90" : "\u5339\u914D\u8D27\u6E90";
      html += '<div class="zl-src-actbar">';
      html += '<button type="button" class="zl-fs-mini-btn" data-act="open-img-modal" title="\u5728\u5F53\u524D\u9875\u5168\u5C4F\u5BF9\u7167 OZON \u539F\u54C1\u4E0E 1688 \u5019\u9009\uFF0C\u5C55\u5F00\u5168\u90E8\u89C4\u683C\u5E76\u56DE\u586B/\u5165\u4E2D\u53F0">\u{1F50D} \u5168\u5C4F\u641C\u54C1/\u9009\u89C4\u683C</button>';
      html += '<button type="button" class="zl-resource-btn" data-act="res-source"' + (autoSrc.inFlight ? " disabled" : "") + ' title="\u4E0D\u91CD\u91C7\u4EF6\u91CD\u5C3A/\u8425\u9500\u6570\u636E\uFF0C\u6309\u300C\u8BBE\u7F6E\u300D\u4E2D\u7684\u9ED8\u8BA4\u6392\u5E8F\u65B9\u6848\u5339\u914D 1688 \u8D27\u6E90">' + matchBtnText + "</button>";
      html += '<button type="button" class="zl-resource-btn zl-search-btn" data-act="re-source" title="\u7528 OZON \u4E3B\u56FE\u6253\u5F00 1688 \u56FE\u641C\u9875\uFF0C\u5E76\u540C\u6B65\u56DE\u586B\u540C\u6B3E\u5019\u9009">\u641C\u7D22\u8D27\u6E90</button>';
      html += "</div>";
      var sortedCands = sortedSourceCandidates();
      if (!sortedCands.length && !autoSourceEnabled() && !state.sourceVerify) {
        html += '<div class="zl-src-note">\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1\u5DF2\u5173\u95ED\uFF08\u53EF\u5728\u300C\u8BBE\u7F6E\u300D\u91CC\u5F00\u542F\uFF09\u2014\u2014\u53EF\u70B9\u4E0A\u65B9\u300C\u5339\u914D\u8D27\u6E90 / \u5168\u5C4F\u641C\u54C1\u300D\uFF0C\u6216\u7C98\u8D34 1688 \u94FE\u63A5\u70B9\u300C\u89E3\u6790\u300D\u3002</div>';
      }
      if (sortedCands.length) {
        var cands = sortedCands.slice(0, SRC_CAND_MAX);
        var pickedIdx = -1;
        if (f.purchaseUrl) {
          for (var pi = 0; pi < cands.length; pi++) {
            var pc = cands[pi];
            if (!pc) continue;
            if (pc.url && String(f.purchaseUrl).indexOf(pc.url) !== -1 || pc.offerId && String(f.purchaseUrl).indexOf(String(pc.offerId)) !== -1) {
              pickedIdx = pi;
              break;
            }
          }
        }
        if (pickedIdx < 0) pickedIdx = 0;
        html += '<div class="zl-src-cands">';
        cands.forEach(function(cand, cIdx) {
          var isPicked = cIdx === pickedIdx;
          var candLink = cand.url || (cand.offerId ? "https://detail.1688.com/offer/" + cand.offerId + ".html" : "");
          var sc = cand.matchScore;
          var scCls = sc == null ? "" : sc >= 90 ? " mh" : sc >= 75 ? " md" : " lo";
          var hoverTxt = cand.spec && cand.spec.name ? "\u89C4\u683C\uFF1A" + cand.spec.name : cand.title || "";
          html += '<button type="button" class="zl-src-cand' + (isPicked ? " on" : "") + '" data-act="pick-source" data-cidx="' + cIdx + '" title="' + esc(hoverTxt) + '">';
          html += '<i class="zl-dot">\u2713</i>';
          if (cand.imageUrl) html += '<img src="' + esc(cand.imageUrl) + '" alt="" referrerpolicy="no-referrer" data-act="open-source" data-cidx="' + cIdx + '" title="' + (candLink ? "\u70B9\u51FB\u6253\u5F00\u539F\u94FE\u63A5\u8BE6\u60C5\u9875" : "\u8BE5\u5019\u9009\u672A\u8FD4\u56DE\u539F\u94FE\u63A5") + '">';
          html += '<div class="zl-src-cand-m"><div class="zl-src-cand-p"><span class="zl-src-price">\xA5' + esc(String(cand.price)) + "</span>";
          if (sc != null) html += '<span class="zl-src-sc' + scCls + '" title="\u56FE\u6587\u5339\u914D\u5EA6 ' + esc(String(sc)) + ' \u5206">' + esc(String(sc)) + "<i>\u5206</i></span>";
          html += "</div>";
          html += '<div class="zl-src-cand-s"><span class="zl-src-ship">' + esc(cand.shipFrom || cand.shopName || cand.source || "1688") + "</span>";
          var frt = candFreightInfo(cand);
          if (frt) html += '<span class="zl-src-frt ' + frt.cls + '" title="' + esc(frt.title) + '">' + esc(frt.text) + "</span>";
          if (cand.specMatching) html += '<i class="zl-src-frt-q loading">\u5339\u914D\u4E2D\u2026</i>';
          else html += '<i class="zl-src-frt-q" data-act="match-spec" data-cidx="' + cIdx + '" title="\u6253\u5F00\u8BE5 1688 \u5546\u54C1\u9875\uFF0C\u6309\u89C4\u683C\u56FE\u5339\u914D\u672C\u6B3E\uFF0C\u5E76\u8BFB\u53D6\u8BE5\u8D27\u6E90\u8FD0\u8D39">\u5339\u914D\u89C4\u683C</i>';
          html += "</div></div></button>";
        });
        html += "</div>";
        html += '<div class="zl-src-note">\u62A5\u4EF7\u4E3A <b>1688 \u5546\u54C1\u5355\u4EF7\uFF0C\u4E0D\u542B\u56FD\u5185\u8FD0\u8D39</b>\uFF1B\u6700\u9AD8\u5206\u8D27\u6E90\u4F1A\u81EA\u52A8\u6838\u5BF9\u89C4\u683C\uFF1B\u6362\u5230\u5176\u4ED6\u8D27\u6E90\u65F6\uFF0C\u70B9\u8BE5\u8D27\u6E90\u4E0A\u7684\u300C\u5339\u914D\u89C4\u683C\u300D\uFF0C\u8BFB\u53D6\u5B83\u7684\u89C4\u683C\u56FE\u5E76\u663E\u793A\u8BE5\u8D27\u6E90\u8FD0\u8D39\uFF08\u9700\u5DF2\u767B\u5F55 1688\uFF09\u3002</div>';
      }
      html += srcVerifyHtml(pickedIdx);
      html += "</div>";
      var th = C().commissionThresholdCny ? C().commissionThresholdCny(state.rate) : { t1500: "", t5000: "" };
      var commNow = n(f.commissionRate);
      var commNote = "\u5F53\u524D\u6863 " + (commNow != null ? commNow + "%" : "--") + "\uFF08\u6309\u552E\u4EF7\u20BD\u6863\uFF1A\u22641500\u20BD\u7EA6\xA5" + th.t1500 + " / \u22645000\u20BD\u7EA6\xA5" + th.t5000 + "\uFF09";
      var meta = state.commissionMeta;
      if (meta && meta.matched && meta.category) commNote += " \xB7 " + meta.category;
      else if (meta && meta.source) commNote += " \xB7 \u9ED8\u8BA4 12/14/20";
      var vatRateNow = currentVatRatePct();
      var vatShareNow = vatShareFromRate(vatRateNow);
      var otherSum = "\u4F63\u91D1 " + (commNow != null ? commNow + "%" : "--") + " \xB7 VAT " + vatRateNow + "% \xB7 \u5E7F\u544A " + (f.adRate || 0) + "% \xB7 \u6742\u8D39 " + (f.miscRate || 0) + "% \xB7 \u8D34\u5355 \xA5" + (f.domesticFreightCny || 0);
      html += '<div class="mz-other-box' + (state.otherOpen ? " on" : "") + '">';
      html += '<button type="button" class="mz-other-hd" data-act="toggle-other" title="\u5C55\u5F00/\u6536\u8D77\u4F63\u91D1\u3001VAT\u3001\u5E7F\u544A\u3001\u6742\u8D39\u3001\u8D34\u5355\u53C2\u6570">';
      html += '<i class="arw">\u25B8</i><span class="tx">\u5176\u5B83\u8BBE\u7F6E</span><span class="sum">' + esc(otherSum) + "</span></button>";
      html += '<div class="mz-other-bd"><div class="mz-mini">';
      html += tile("\u5E73\u53F0\u4F63\u91D1 %", "commissionRate", f.commissionRate, "number", "0.1", commNote + "\u3002\u4F63\u91D1\u968F\u552E\u4EF7\u81EA\u52A8\u6362\u6863\uFF0C\u9ED8\u8BA4\u503C\u8BF7\u5230\u300C\u8BBE\u7F6E\u300D\u4FEE\u6539\u3002");
      html += tile("\u56FD\u5185\u8FD0\u8D39+\u4EE3\u8D34\u5355 \xA5", "domesticFreightCny", f.domesticFreightCny, "number", "0.01");
      html += tile("\u5E7F\u544A\u8D39\u5360\u6BD4 %", "adRate", f.adRate, "number", "0.1", "\u7EAF\u5E7F\u544A\u8D39\u5360\u6BD4\uFF0C\u9ED8\u8BA4 5%\uFF08VAT 22% \u5DF2\u72EC\u7ACB\u81EA\u52A8\u8BA1\u5165\uFF0C\u65E0\u9700\u91CD\u590D\u53E0\u52A0\uFF09");
      html += tile("\u8D27\u635F/\u9000\u8D27\u6742\u8D39 %", "miscRate", f.miscRate, "number", "0.1", "\u65E7\u300C\u5176\u4ED6(\u63D0\u73B0\u3001\u8D27\u635F\u7B49)\u300D\uFF1A\u63D0\u73B0 1.2% \u4E0E\u4FE1\u7528\u5361 2% \u5DF2\u6309\u7EDF\u4E00\u53E3\u5F84\u5355\u5217\uFF0C\u6B64\u5904\u53EA\u586B\u8D27\u635F/\u9000\u8D27");
      html += '<div class="mz-tile span2"><span class="mz-bar"></span><div class="mz-lab" title="2027 \u4FC4\u7F57\u65AF\u8FDB\u53E3 VAT \u9ED8\u8BA4\u81EA\u52A8\u52A0 22%\uFF08\u4EF7\u5185 22\xF7122=18.03%\uFF09\uFF0C\u4E0A\u67B6\u7B97\u4EF7\u3001\u6BDB\u5229\u53CD\u63A8\u4E0E\u8D27\u53F7 15% \u5E95\u7EBF\u4EF7\u81EA\u52A8\u8BA1\u5165">VAT \u7A0E\u7387 %\uFF08\u81EA\u52A8\u8BA1\u5165 \xB7 \u4EF7\u5185 ' + esc(String(vatShareNow)) + '%\uFF09</div><input class="mz-in" data-f="vatRatePct" type="text" inputmode="decimal" step="0.1" autocomplete="off" value="' + esc(f.vatRatePct != null ? f.vatRatePct : "22") + '"></div>';
      html += "</div></div></div>";
      var freightLabel = "\u8DE8\u5883\u7269\u6D41\u8D39(" + billLabel + ")";
      var rows = [
        ["\u5229\u6DA6(\u6BDB\u5229)", money(p.profit), "profit"],
        ["\u91C7\u8D2D\u6210\u672C", money(p.purchasePriceCny)],
        ["\u56FD\u5185\u8FD0\u8D39+\u4EE3\u8D34\u5355", money(p.domesticFreightCny)],
        [freightLabel, money(p.freightCny)],
        ["\u5E73\u53F0\u4F63\u91D1", money(p.commissionFee)],
        ["OGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39", money(p.serviceFee)],
        ["\u4FE1\u7528\u5361/\u6536\u5355\u624B\u7EED\u8D39", money(p.creditCardFeeCny)],
        ["\u63D0\u73B0\u624B\u7EED\u8D39", money(p.withdrawFeeCny)],
        ["\u5E7F\u544A\u8D39", money(p.adFee)],
        ["\u8D27\u635F/\u9000\u8D27\u6742\u8D39", money(p.miscFee)]
      ];
      if (p.vatCny > 0) {
        var vatLbl = "VAT \u4EF7\u5185\u7A0E (" + vatRateNow + "% \u2192 " + vatShareNow + "%)";
        rows.push([vatLbl, money(p.vatCny)]);
      }
      html += '<div class="mz-fees' + (state.feesOpen ? " on" : "") + '">';
      html += '<button type="button" class="mz-fees-hd" data-act="toggle-fees" title="' + (state.feesOpen ? "\u6536\u8D77\u660E\u7EC6" : "\u5C55\u5F00\u67E5\u770B\u9010\u9879\u91D1\u989D") + '">';
      html += '<i class="arw">\u25B8</i><span class="tx">\u8D39\u7528\u660E\u7EC6' + (vatRateNow > 0 ? '<span class="mz-vat-pill">\u542BVAT' + esc(String(vatRateNow)) + "%</span>" : "") + "</span>";
      html += '<span class="sum">';
      html += '<span class="pf">\u5229\u6DA6<b>' + esc(money(p.profit)) + "</b></span>";
      html += "<span>\u8FD0\u8D39<b>" + esc(money(p.freightCny)) + "</b></span>";
      html += "<span>\u4F63\u91D1<b>" + esc(money(p.commissionFee)) + "</b></span>";
      html += "</span></button>";
      html += '<div class="mz-fees-bd"><div class="mz-break">';
      rows.forEach(function(row) {
        html += '<div class="mz-kv' + (row[2] ? " " + row[2] : "") + '"><span>' + esc(row[0]) + '</span><span class="v">' + esc(row[1]) + "</span></div>";
      });
      html += "</div></div></div>";
      var skuCode = offerSkuBaseCode() || "\u2014";
      var skuFloor = offerSkuFloorInfo();
      html += '<div class="mz-sticky-ft">';
      html += '<div class="mz-sku-code" title="\u65B0\u56DB\u6BB5\u5F0F\u8D27\u53F7\uFF1A\u524D\u7F00-O<\u6E90SKU>-P<\u542BVAT22%\u768415%\u5E95\u7EBF\u4EF7>-<\u5E97\u94FA\u77ED\u7801>F\uFF0C\u4E0A\u67B6\u65F6\u6309\u5E97\u94FA\u81EA\u52A8\u52A0\u540E\u7F00">';
      html += '\u8D27\u53F7 <b title="\u524D\u7F00\u5728\u300C\u8BBE\u7F6E\u300D\u4E2D\u53EF\u6539\uFF1B\u591A\u5E97\u4E0A\u67B6\u81EA\u52A8\u8FFD\u52A0 -S1F / -S2F / -S3F">' + esc(skuCode) + "</b>";
      if (skuCode && skuCode !== "\u2014") {
        html += '<span class="mz-sku-sfx" title="\u4E0A\u67B6\u65F6\u6309\u5E97\u94FA\u81EA\u52A8\u8FFD\u52A0\u540E\u7F00\uFF1A\u5E97\u94FA1\u2192-S1F\uFF0C\u5E97\u94FA2\u2192-S2F\uFF0C\u5E97\u94FA3\u2192-S3F">-S*F</span>';
        html += '<button type="button" class="mz-copy-sm" data-act="copy-offer-sku" title="\u590D\u5236\u57FA\u7840\u8D27\u53F7">\u590D\u5236</button>';
      }
      html += "</div>";
      if (skuCode && skuCode !== "\u2014" && !skuFloor) {
        html += '<div class="mz-sku-sub">\u586B\u91C7\u8D2D\u4EF7\u540E\u81EA\u52A8\u8865\u9F50 P&lt;\u542BVAT22%\u768415%\u5E95\u7EBF\u4EF7&gt; \u53CA\u5404\u5E97\u540E\u7F00\uFF08-S1F / -S2F\uFF09</div>';
      }
      html += actionButtonsHtml();
      html += "</div>";
      html += "</div>";
      return html;
    }
    function verifyStripHtml() {
      var f = state.form || {};
      var it = state.item || {};
      var hasW = Number(f.weightG || 0) > 0;
      var hasD = Number(f.lengthCm || 0) > 0 && Number(f.widthCm || 0) > 0 && Number(f.heightCm || 0) > 0;
      var hasCost = Number(f.purchasePriceCny || 0) > 0;
      var hasSrc = !!(f.purchaseUrl && String(f.purchaseUrl).trim());
      var hasVid = !!(it.hasVideo || Array.isArray(it.videoUrls) && it.videoUrls.length);
      var hasSample = !!(it.mainImage || Array.isArray(it.images) && it.images[0]);
      var pill = function(lbl, ok, cls) {
        return '<span style="font-size:10px;padding:1px 6px;border-radius:999px;border:1px solid ' + (ok ? "#6ee7b7;background:#ecfdf5;color:#047857" : cls === "err" ? "#fda4af;background:#fff1f2;color:#be123c" : "#fcd34d;background:#fffbeb;color:#b45309") + ';white-space:nowrap">' + (ok ? "\u2713 " : cls === "err" ? "\u2717 " : "\u25CB ") + lbl + "</span>";
      };
      return '<div style="display:flex;flex-wrap:wrap;gap:4px;margin:6px 0 4px">' + pill("\u6BDB\u91CD", hasW, "err") + pill("\u4E09\u8FB9", hasD, "warn") + pill("\u91C7\u8D2D\u4EF7", hasCost, "err") + pill("\u8D27\u6E90\u94FE", hasSrc, "warn") + pill("\u89C6\u9891", hasVid, "warn") + pill("\u6837\u54C1\u56FE", hasSample, "warn") + "</div>";
    }
    function showFullVersionPrompt(feature) {
      var old = document.getElementById("__zl-full-version-prompt");
      if (old) old.remove();
      var mask = document.createElement("div");
      mask.id = "__zl-full-version-prompt";
      mask.setAttribute("role", "dialog");
      mask.setAttribute("aria-modal", "true");
      mask.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:rgba(2,12,27,.55);display:flex;align-items:center;justify-content:center;padding:16px;font:14px/1.6 -apple-system,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif";
      mask.innerHTML = '<div style="width:min(380px,100%);background:#fff;border-radius:16px;box-shadow:0 24px 64px rgba(0,20,60,.35);padding:22px 22px 18px;color:#0f172a;position:relative">'
        + '<button type="button" data-fv-close="1" aria-label="\u5173\u95ED" style="position:absolute;top:8px;right:12px;border:none;background:none;font-size:20px;line-height:1;color:#94a3b8;cursor:pointer">&times;</button>'
        + '<div style="display:flex;align-items:center;gap:10px;margin-bottom:10px"><span style="width:34px;height:34px;border-radius:9px;overflow:hidden;flex:none">' + YN_LOGO_SVG + '</span><b style="font-size:16px">YangNex \u5B8C\u6574\u7248\u529F\u80FD</b></div>'
        + '<p style="margin:0 0 8px">\u300C' + esc(feature || "\u8BE5\u529F\u80FD") + '\u300D\u5728\u5F00\u6E90\u7248\u4E2D\u4E0D\u6267\u884C\u3002</p>'
        + '<p style="margin:0 0 16px;color:#475569">\u5F00\u6E90\u7248\u53EF\u81EA\u52A8\u83B7\u53D6\u5546\u54C1\u6570\u636E\u3001\u8425\u9500\u7EF4\u5EA6\u4E0E\u91CD\u91CF\u5C3A\u5BF8\uFF0C\u5E76\u81EA\u52A8\u586B\u5165\u8FD0\u8D39\u5229\u6DA6\u8BA1\u7B97\uFF1B\u4E0A\u67B6\u3001\u641C\u8D27\u6E90\u3001\u5339\u914D\u89C4\u683C\u7B49\u8BF7\u5230 <b>yangnex.com</b> \u8D2D\u4E70\u5B8C\u6574\u7248\u63D2\u4EF6\u5373\u53EF\u4F7F\u7528\u3002</p>'
        + '<div style="display:flex;gap:8px"><a href="https://yangnex.com" target="_blank" rel="noopener noreferrer" style="flex:1;text-align:center;background:#005bff;color:#fff;text-decoration:none;font-weight:700;border-radius:10px;padding:10px 8px">\u53BB yangnex.com \u8D2D\u4E70\u5B8C\u6574\u7248</a>'
        + '<button type="button" data-fv-close="1" style="flex:none;background:#fff;color:#334155;border:1px solid #cbd5e1;font-weight:600;border-radius:10px;padding:10px 16px;cursor:pointer">\u77E5\u9053\u4E86</button></div></div>';
      mask.addEventListener("click", function(ev) {
        if (ev.target === mask || (ev.target.closest && ev.target.closest("[data-fv-close]"))) mask.remove();
      });
      document.documentElement.appendChild(mask);
    }
    function actionButtonsHtml() {
      return verifyStripHtml() + '<div class="mz-acts"><button type="button" data-act="submit" class="mz-btn mz-btn-red" title="\u5B8C\u6574\u7248\u529F\u80FD\uFF1A\u8BF7\u5230 yangnex.com \u8D2D\u4E70\u5B8C\u6574\u7248\u63D2\u4EF6\u5373\u53EF\u4E0A\u67B6">\u63D0\u4EA4\u7CBE\u94FA\u4E0A\u67B6</button><button type="button" data-act="edit" class="mz-btn mz-btn-blue" title="\u5B8C\u6574\u7248\u529F\u80FD\uFF1A\u8BF7\u5230 yangnex.com \u8D2D\u4E70\u5B8C\u6574\u7248\u63D2\u4EF6\u5373\u53EF\u4F7F\u7528">\u5B58\u5165\u9884\u4E0A\u67B6</button></div><div class="mz-acts-sub"><button type="button" class="mz-act-lnk" data-act="copy-images">\u590D\u5236\u56FE\u7247</button><button type="button" class="mz-act-lnk" data-act="collect" title="\u5B8C\u6574\u7248\u529F\u80FD\uFF1A\u8BF7\u5230 yangnex.com \u8D2D\u4E70\u5B8C\u6574\u7248\u63D2\u4EF6\u5373\u53EF\u4F7F\u7528">\u91C7\u96C6\u5546\u54C1</button><a class="mz-act-lnk" href="https://yangnex.com" target="_blank" rel="noopener noreferrer">Yangnex \u5B98\u7F51</a></div>';
    }
    function cancelRateOfCard(card) {
      if (!card) return null;
      if (card.nullableRedemptionRate != null && card.nullableRedemptionRate !== "" && isFinite(Number(card.nullableRedemptionRate))) {
        return Number(card.nullableRedemptionRate);
      }
      var redRaw = n(card.redemptionShare != null ? card.redemptionShare : card.redemptionRate);
      if (redRaw == null) return null;
      var redeem = redRaw > 1 ? redRaw : redRaw * 100;
      return Math.max(0, Math.round((100 - redeem) * 10) / 10);
    }
    function statusTagsHtml(withCan) {
      var card = state.analytics || {};
      var item = state.item || {};
      var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy, reason: card.copyReason || "" };
      var worth = computeUnifiedWorth(card);
      var ageBadge = C().productAgeBadge ? C().productAgeBadge(card.createDays) : null;
      var branded = C().isBranded ? C().isBranded(card.brand || item.brand) : !!(card.brand && card.brand !== "\u65E0\u54C1\u724C");
      var cancelPct = cancelRateOfCard(card);
      var highReturn = cancelPct != null && cancelPct >= 20;
      var hasRuLocal = !!(state.follow && state.follow.hasRussianLocalSeller === true);
      var html = "";
      var isAbn = !!(worth && worth.abnormalPrice);
      var hasScore = !!(worth && worth.score != null && (card.soldCount != null || card._hasSales || worth.fromServer || isAbn));
      var adv = hasScore && C().followAdviceLabel ? C().followAdviceLabel(worth.score, {
        abnormalPrice: isAbn,
        canCopy: can && can.canCopy,
        hasRussianLocalSeller: hasRuLocal,
        highReturn,
        isBranded: branded
      }) : null;
      var worthCls = "mid";
      if (hasScore) {
        if (isAbn || adv && adv.key === "no") worthCls = "low";
        else if (adv && adv.key === "mid") worthCls = "mid";
        else if (worth.score >= 75) worthCls = "good";
        else if (worth.score >= 55) worthCls = "mid";
        else worthCls = "low";
      }
      var worthTxt = hasScore ? worth.score + "\u5206 \xB7 " + (adv ? adv.label : worth.grade) : "\u6682\u7F13\u6253\u5206";
      var worthTip = [worth && worth.grade, worth && worth.advice, worth && worth.parts && worth.parts.length ? worth.parts.join("\uFF1B") : ""].filter(Boolean).join("\uFF5C");
      html += '<span class="mz-worth ' + (hasScore ? worthCls : "") + '" title="' + esc(worthTip || "\u7EFC\u5408\u4E94\u7EF4\u9009\u54C1\u8BC4\u5206") + '">' + esc(worthTxt) + "</span>";
      if (isAbn) html += '<span class="mz-abn-tag" title="\u5546\u54C1\u552E\u4EF7\u4F4E\u4E8E\u5F02\u5E38\u9608\u503C\uFF0C\u5DF2\u5F3A\u5236\u5C01\u9876\u89C2\u671B">\u26A0 \u5F02\u5E38\u4F4E\u4EF7</span>';
      if (highReturn) html += '<span class="mz-itag risk" title="' + esc("\u9000\u8D27/\u53D6\u6D88\u7387 " + cancelPct.toFixed(1) + "%\uFF08\u226520% \u9AD8\u9000\u8D27\u98CE\u9669\uFF09") + '">\u9AD8\u9000\u8D27\u7387</span>';
      if (branded) html += '<span class="mz-itag brand-yes" title="\u8BE5\u5546\u54C1\u6709\u54C1\u724C\u5F52\u5C5E\uFF0C\u8DDF\u5356\u9700\u9632\u8303\u4FB5\u6743\u98CE\u9669">\u6709\u54C1\u724C</span>';
      if (ageBadge) {
        html += '<span class="mz-itag ' + esc(ageBadge.cls) + '" title="' + esc(ageBadge.tip || "") + '">' + esc(ageBadge.label) + "</span>";
      }
      if (withCan) {
        var canCls = can.canCopy === true ? "ok" : can.canCopy === false ? "no" : "wait";
        var canTxt = can.canCopy === true ? "\u53EF\u8DDF\u5356" : can.canCopy === false ? "\u4E0D\u53EF\u8DDF\u5356" : "\u5F85\u786E\u8BA4";
        html += '<span class="mz-can-tag ' + canCls + '" title="' + esc(can.reason || "\u5B98\u65B9\u540E\u53F0\u590D\u5236\u6743\u9650\u5224\u5B9A") + '">' + esc(canTxt) + "</span>";
      }
      return html;
    }
    function insightHtml() {
      var card = state.analytics || {};
      var item = state.item || {};
      var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy, reason: card.copyReason || "" };
      var worth = computeUnifiedWorth(card);
      var ageBadge = C().productAgeBadge ? C().productAgeBadge(card.createDays) : null;
      var isAbn = !!(worth && worth.abnormalPrice);
      var hasScore = !!(worth && worth.score != null && (card.soldCount != null || card._hasSales || worth.fromServer || isAbn));
      var soldNum = card.soldCount != null ? "<span>" + esc(String(card.soldCount)) + "</span><small>\u4EF6</small>" : "--";
      var soldCnyTxt = "--";
      if (card.soldSumCny != null && isFinite(Number(card.soldSumCny))) {
        var sc = Number(card.soldSumCny);
        soldCnyTxt = sc >= 1e4 ? "\xA5" + (sc / 1e4).toFixed(2) + "\u4E07" : "\xA5" + Math.round(sc);
      } else if (card.soldSum != null && isFinite(Number(card.soldSum))) {
        var sc2 = Number(card.soldSum) / (state.rate || 12.3651);
        soldCnyTxt = sc2 >= 1e4 ? "\xA5" + (sc2 / 1e4).toFixed(2) + "\u4E07" : "\xA5" + Math.round(sc2);
      }
      var soldFull = C().displayField ? C().displayField(card, "soldSum", state.rate) || soldCnyTxt : soldCnyTxt;
      var follow = state.follow || {};
      var fCount = follow.count != null ? Math.round(Number(follow.count)) : Array.isArray(follow.sellers) ? follow.sellers.length : null;
      var fNumHtml = fCount != null ? "<span>" + esc(String(fCount)) + "</span><small>\u5BB6</small>" : "--";
      var fMin = follow.minPrice != null ? Number(follow.minPrice) : card.follow_min_price != null ? Number(card.follow_min_price) : null;
      var fSub = fMin != null && isFinite(fMin) ? "\u6700\u4F4E \xA5" + fMin.toFixed(1) : "\u70B9\u51FB\u67E5\u770B\u8BE6\u60C5";
      var daysVal = card.createDays != null && isFinite(Number(card.createDays)) ? Math.round(Number(card.createDays)) : null;
      var rawDate = String(card.nullableCreateDate || "");
      var dm = rawDate.match(/(\d{4})-(\d{2}-\d{2})/);
      var shortDate = dm ? dm[1].slice(2) + "-" + dm[2] : "";
      var ageValHtml = daysVal != null ? "<span>" + esc(String(daysVal)) + "\u5929</span>" + (shortDate ? "<small>" + esc(shortDate) + "</small>" : "") : rawDate ? '<span class="sm">' + esc(rawDate.slice(0, 10)) + "</span>" : "--";
      var ageSubTxt = ageBadge ? ageBadge.label : "\u4E0A\u67B6\u5468\u671F";
      var ageTip = "\u5546\u54C1\u5361\u521B\u5EFA\u65E5\u671F\uFF1A" + (rawDate || "--") + (ageBadge ? "\uFF5C" + ageBadge.tip : "");
      var canCls = can.canCopy === true ? "ok" : can.canCopy === false ? "no" : "wait";
      var canTxt = can.canCopy === true ? "\u53EF\u8DDF\u5356" : can.canCopy === false ? "\u4E0D\u53EF\u8DDF\u5356" : "\u5F85\u786E\u8BA4";
      var worthTip = [can.reason || "", worth && worth.advice ? worth.advice : "", worth && worth.parts && worth.parts.length ? worth.parts.join("\uFF1B") : ""].filter(Boolean).join("\uFF5C");
      var worthSub = hasScore ? worth.score + "\u5206 \xB7 " + (worth.grade || "") : "\u6682\u7F13\u6253\u5206";
      var ctr = card.custom_click_rate != null ? C().fmtPct ? C().fmtPct(card.custom_click_rate, 2) : card.custom_click_rate + "%" : "--";
      var atc = card.convToCartPdp != null ? C().fmtPct ? C().fmtPct(card.convToCartPdp, 2) : card.convToCartPdp + "%" : "--";
      var cvo = card.convViewToOrder != null ? C().fmtPct ? C().fmtPct(card.convViewToOrder, 2) : card.convViewToOrder + "%" : "--";
      var cancelPct = cancelRateOfCard(card);
      var retTxt = cancelPct != null ? cancelPct.toFixed(1) + "%" : "--";
      var retCls = cancelPct == null ? "miss" : cancelPct < 10 ? "good" : cancelPct < 20 ? "warn" : "bad";
      var redeemTip = card.redemptionShare != null ? "\u9000\u8D27/\u53D6\u6D88\u7387 = 100% \u2212 \u7B7E\u6536\u7387(" + card.redemptionShare + "%)\uFF1B<10% \u4F18\u826F\uFF0C\u226520% \u9AD8\u9000\u8D27\u98CE\u9669" : "\u9000\u8D27/\u53D6\u6D88\u7387\uFF08\u542B\u4E0B\u5355\u540E\u53D6\u6D88\u4E0E\u9000\u8D27\u5360\u6BD4\uFF09";
      var html = '<div class="mz-insight">';
      html += '<div class="mz-bt-hero"><div class="mz-bt-card" title="' + esc("\u8FD128\u5929\u8BA2\u8D2D\u91CF\u4E0E\u9500\u552E\u989D\uFF1A" + soldFull) + '"><div class="mz-bt-lbl"><span>28\u5929\u9500\u91CF</span></div><div class="mz-bt-val">' + soldNum + '</div><div class="mz-bt-sub' + (soldCnyTxt === "--" ? " muted" : "") + '">\u9500\u989D ' + esc(soldCnyTxt) + '</div></div><div class="mz-bt-card click" data-act="open-rank" title="' + esc("\u70B9\u51FB\u7ACB\u5373\u67E5\u770B\u5168\u90E8\u8DDF\u5356\u5356\u5BB6\u5217\u8868\u4E0E\u4EF7\u683C\u5206\u5E03" + (fMin != null ? "\uFF5C\u6700\u4F4E \xA5" + fMin.toFixed(1) : "")) + '"><div class="mz-bt-lbl"><span>\u8DDF\u5356\u4EBA\u6570</span><span class="go">\u5217\u8868 \u25B8</span></div><div class="mz-bt-val blue">' + fNumHtml + '</div><div class="mz-bt-sub' + (fMin == null ? " muted" : "") + '">' + esc(fSub) + "</div></div></div>";
      html += '<div class="mz-bt-hero"><div class="mz-bt-card" title="' + esc(ageTip) + '"><div class="mz-bt-lbl"><span>\u4E0A\u67B6\u65F6\u957F</span></div><div class="mz-bt-val sm">' + ageValHtml + '</div><div class="mz-bt-sub muted">' + esc(ageSubTxt) + '</div></div><div class="mz-bt-card" title="' + esc(worthTip || "\u590D\u5236\u6743\u9650\u4E0E\u7EFC\u5408\u4E94\u7EF4\u8BC4\u4F30") + '"><div class="mz-bt-lbl"><span>\u8DDF\u5356\u8D44\u683C</span></div><div class="mz-bt-val sm"><span class="mz-can-tag ' + canCls + '">' + esc(canTxt) + '</span></div><div class="mz-bt-sub muted">' + esc(worthSub) + "</div></div></div>";
      html += '<div class="mz-bt-funnel"><div title="\u5546\u54C1\u70B9\u51FB\u7387\uFF08\u66DD\u5149\u5C55\u793A \u2192 \u70B9\u51FB\u8BBF\u95EE\u5546\u5361\uFF09"><span class="ck">\u70B9\u51FB\u7387</span><span class="cv ' + (ctr !== "--" ? "ctr" : "miss") + '">' + esc(ctr) + '</span></div><div title="\u5546\u5361\u52A0\u8D2D\u7387\uFF08\u8BBF\u95EE\u5546\u5361 \u2192 \u52A0\u5165\u8D2D\u7269\u8F66\uFF09"><span class="ck">\u52A0\u8D2D\u7387</span><span class="cv ' + (atc !== "--" ? "atc" : "miss") + '">' + esc(atc) + '</span></div><div title="\u5C55\u793A\u81F3\u4E0B\u5355\u8F6C\u5316\u7387\uFF08\u66DD\u5149\u5C55\u793A \u2192 \u6210\u4EA4\u4E0B\u5355\uFF09"><span class="ck">\u8F6C\u5316\u7387</span><span class="cv' + (cvo === "--" ? " miss" : "") + '">' + esc(cvo) + '</span></div><div title="' + esc(redeemTip) + '"><span class="ck">\u9000\u8D27\u7387</span><span class="cv ' + retCls + '">' + esc(retTxt) + "</span></div></div>";
      html += "</div>";
      return html;
    }
    function settingsHtml() {
      var f = state.form;
      var th = C().commissionThresholdCny ? C().commissionThresholdCny(state.rate) : { t1500: "", t5000: "" };
      var meta = state.commissionMeta || {};
      var html = '<div class="mz-set">';
      var autoOn = autoSourceEnabled();
      var mktOn = marketingExpanded();
      html += '<div class="mz-sec-title" style="margin-bottom:10px">面板显示设置</div>';
      html += '<div class="row mz-row-sw"><label>营销数据默认展开</label><span class="mz-switch' + (mktOn ? " on" : "") + '"><input type="checkbox" data-pref="marketingExpanded"' + (mktOn ? " checked" : "") + ' aria-label="营销数据默认展开"><i></i></span></div>';
      html += '<div class="note">开启（默认）：计算利润页直接展开28天销量、跟卖人数、点击率、加购率、转化率、退货率等营销数据；关闭：默认隐藏这一整块，面板更短。切换后立即生效并保存，下次打开仍按此显示。</div>';
      html += '<div class="mz-sec-title" style="margin:14px 0 10px">\u8D27\u6E90\u91C7\u96C6\u8BBE\u7F6E</div>';
      html += '<div class="row mz-row-sw"><label>\u6253\u5F00\u5546\u54C1\u9875\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1</label><span class="mz-switch' + (autoOn ? " on" : "") + '"><input type="checkbox" data-pref="autoSourceSearch"' + (autoOn ? " checked" : "") + ' aria-label="\u6253\u5F00\u5546\u54C1\u9875\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1"><i></i></span></div>';
      html += '<div class="row"><label>\u9ED8\u8BA4\u91C7\u96C6\u6392\u5E8F\u65B9\u6848</label><select class="mz-plain" data-pref="sourceSort" data-source-sort title="\u4E0E YangNex \u4E2D\u53F0\u540C\u4E00\u5957\u8BC4\u5206\u6807\u51C6\uFF1A\u89C6\u89C9 55% + \u6210\u672C 25% + \u987A\u4F4D 10% + \u98CE\u63A7 10%">';
      SOURCE_SORT_OPTIONS.forEach(function(opt) {
        html += '<option value="' + opt.key + '"' + (state.sourceSort === opt.key ? " selected" : "") + ">" + esc(opt.label) + "</option>";
      });
      html += "</select></div>";
      html += '<div class="note">\u5173\u95ED\uFF08\u9ED8\u8BA4\uFF09\uFF1A\u8FDB\u5165 OZON \u5546\u54C1\u9875\u53EA\u81EA\u52A8\u622A\u6D41\u4EF6\u91CD\u5C3A\u3001\u540E\u53F0\u552E\u4EF7\u3001\u8425\u9500\u6570\u636E\u4E0E\u7C7B\u76EE\u5C5E\u6027\uFF0C\u4E0D\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1\uFF1B\u9762\u677F\u4E0A\u7684\u300C\u5339\u914D\u8D27\u6E90 / \u5168\u5C4F\u641C\u54C1\u300D\u6309\u94AE\u4ECD\u53EF\u968F\u65F6\u624B\u52A8\u627E\u8D27\u6E90\uFF0C\u7C98\u8D34 1688 \u94FE\u63A5\u70B9\u300C\u89E3\u6790\u300D\u4E5F\u53EF\u76F4\u63A5\u9009\u89C4\u683C\u767B\u8BB0\u3002<br>\u5F00\u542F\uFF1A\u8FDB\u5165\u5546\u54C1\u9875\u81EA\u52A8\u4EE5\u56FE\u641C 1688 \u8D27\u6E90\u5E76\u56DE\u586B\u3002</div>';
      var trPrefs = window.__zlOzonTranslate && window.__zlOzonTranslate.getPrefs ? window.__zlOzonTranslate.getPrefs() : { enabled: true, l1Auto: true, l2Auto: true };
      html += '<div class="mz-sec-title" style="margin:14px 0 8px">\u9875\u9762\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF08\xA50 \u514D\u8D39 \xB7 \u4E0D\u6C61\u67D3\u91C7\u96C6\uFF09</div>';
      html += '<div class="row mz-row-sw"><label>\u81EA\u52A8\u6807\u53D1\u8D27\u5730\uFF08\u672C\u571F/\u8DE8\u5883\uFF09\u4E0E\u9001\u8FBE\u5929\u6570</label><span class="mz-switch' + (trPrefs.l1Auto ? " on" : "") + '"><input type="checkbox" data-pref="trL1Auto"' + (trPrefs.l1Auto ? " checked" : "") + ' aria-label="\u81EA\u52A8\u6807\u53D1\u8D27\u5730\u4E0E\u9001\u8FBE\u5929\u6570"><i></i></span></div>';
      html += '<div class="row mz-row-sw"><label>\u81EA\u52A8\u8BD1\u7C7B\u76EE / \u6807\u9898 / \u6838\u5FC3\u53C2\u6570\uFF08\u514D\u8D39\u673A\u7FFB\uFF09</label><span class="mz-switch' + (trPrefs.l2Auto ? " on" : "") + '"><input type="checkbox" data-pref="trL2Auto"' + (trPrefs.l2Auto ? " checked" : "") + ' aria-label="\u81EA\u52A8\u8BD1\u7C7B\u76EE\u3001\u6807\u9898\u3001\u6838\u5FC3\u53C2\u6570"><i></i></span></div>';
      html += '<div class="note">\u4EC5\u5728\u539F\u4FC4\u6587\u65C1\u63D2\u5165\u5E26\u6807\u8BB0\u7684\u4E2D\u6587\u526F\u884C\uFF0C\u4E0D\u7BE1\u6539\u539F\u7F51\u9875\u6587\u5B57\uFF0C<b>\u91C7\u96C6 100% \u7EAF\u4FC4\u6587</b>\u3002\u9876\u680F\u300C\u8BD1\u300D\u53EF\u4E00\u952E\u603B\u5F00\u5173\uFF1B\u957F\u63CF\u8FF0\u7CBE\u7FFB / \u56FE\u7247 OCR \u7FFB\u8BD1\u7B49\u5927\u6A21\u578B\u80FD\u529B\u672A\u6765\u6309\u79EF\u5206\u8BA1\u8D39\u3002</div>';
      html += '<div class="mz-sec-title" style="margin:14px 0 10px">\u9ED8\u8BA4\u8BA1\u7B97\u53C2\u6570</div>';
      html += '<div class="note">\u4FDD\u5B58\u540E\u5199\u5165\u6D4F\u89C8\u5668\u672C\u5730\uFF08chrome.storage\uFF09\uFF0C\u4E4B\u540E\u6253\u5F00\u9762\u677F\u5373\u751F\u6548\u3002\u5E73\u53F0\u4F63\u91D1\u4E0D\u662F\u56FA\u5B9A\u767E\u5206\u6BD4\uFF0C\u6309\u5B98\u65B9/\u5C0F\u718A\u7C7B\u76EE\u8868\u968F\u552E\u4EF7\u20BD\u6362\u6863\u3002</div>';
      html += '<div class="row"><label>\u56FD\u5185\u8FD0\u8D39\u548C\u8D34\u5355\u8D39\uFF08\xA5\uFF09</label><input class="mz-plain" data-pref="domesticFreightCny" type="number" min="0" step="0.01" value="' + esc(f.domesticFreightCny) + '"></div>';
      html += '<div class="row"><label>\u5E7F\u544A\u8D39\u5360\u6BD4\uFF08%\uFF09</label><input class="mz-plain" data-pref="adRate" type="number" min="0" step="0.1" value="' + esc(f.adRate) + '"></div>';
      html += '<div class="row"><label>VAT \u7A0E\u7387\uFF08%\uFF0C\u9ED8\u8BA4\u81EA\u52A8 22%\uFF09</label><input class="mz-plain" data-pref="vatRatePct" type="number" min="0" max="100" step="0.1" value="' + esc(f.vatRatePct != null ? f.vatRatePct : "22") + '"></div>';
      html += '<div class="row"><label>\u5176\u4ED6\u6742\u8D39\uFF08\u63D0\u73B0\u624B\u7EED\u8D39\u3001\u8D27\u635F\u7B49\uFF0C%\uFF09</label><input class="mz-plain" data-pref="miscRate" type="number" min="0" step="0.1" value="' + esc(f.miscRate) + '"></div>';
      html += '<div class="mz-set-sub">\u6BDB\u5229\u5FEB\u6377\u952E\uFF08\u552E\u4EF7\u5229\u6DA6\u7387 %\uFF09</div>';
      html += '<div class="mz-set-grid3">';
      html += '<div class="row"><label>\u5E95\u7EBF\u76EE\u6807</label><input class="mz-plain" data-pref="floorProfitRate" type="number" min="1" max="80" step="1" value="' + esc(String(floorProfitRate())) + '"></div>';
      html += '<div class="row"><label>\u4E2D\u76EE\u6807</label><input class="mz-plain" data-pref="midProfitRate" type="number" min="1" max="80" step="1" value="' + esc(String(midProfitRate())) + '"></div>';
      html += '<div class="row"><label>\u9AD8\u76EE\u6807</label><input class="mz-plain" data-pref="targetProfitRate" type="number" min="1" max="80" step="1" value="' + esc(String(targetProfitRate())) + '"></div>';
      html += "</div>";
      html += '<div class="note">\u5BF9\u5E94\u8BA1\u7B97\u9875\u300C\u6BDB\u5229\u300D\u540E\u7684\u4E09\u6309\u94AE\uFF08\u9ED8\u8BA4 15% / 20% / 50%\uFF09\uFF0C\u6309\u542B VAT \u7EDF\u4E00\u53E3\u5F84\u53CD\u63A8\u5B9A\u4EF7\u3002</div>';
      html += '<div class="mz-set-sub">\u91C7\u8D2D\u5229\u6DA6\u7387\u5FEB\u6377\u952E\uFF08\u5229\u6DA6\u989D \xF7 \u91C7\u8D2D\u6210\u672C %\uFF09</div>';
      html += '<div class="mz-set-grid3">';
      html += '<div class="row"><label>\u5E95\u7EBF\u76EE\u6807</label><input class="mz-plain" data-pref="purFloorRate" type="number" min="1" max="2000" step="1" value="' + esc(String(purFloorRate())) + '"></div>';
      html += '<div class="row"><label>\u4E2D\u76EE\u6807</label><input class="mz-plain" data-pref="purMidRate" type="number" min="1" max="2000" step="1" value="' + esc(String(purMidRate())) + '"></div>';
      html += '<div class="row"><label>\u9AD8\u76EE\u6807</label><input class="mz-plain" data-pref="purTargetRate" type="number" min="1" max="2000" step="1" value="' + esc(String(purTargetRate())) + '"></div>';
      html += "</div>";
      html += '<div class="note">\u5BF9\u5E94\u53F3\u5361\u5E95\u90E8\u300C\u91C7\u5229\u300D\u4E09\u6309\u94AE\uFF08\u9ED8\u8BA4 33% / 50% / 80%\uFF09\u3002</div>';
      html += '<div class="mz-set-sub">\u6392\u540D\u5FEB\u6377\u5B9A\u4EF7\uFF08\u7ADE\u4E89\u8005\u540E\u53F0\u4EF7 - 0.1\xA5\uFF09</div>';
      html += '<div class="mz-set-grid3">';
      html += '<div class="row"><label>\u524D\u6392\u540D</label><input class="mz-plain" data-pref="rankFloorNo" type="number" min="1" max="1000" step="1" value="' + esc(String(rankFloorNo())) + '"></div>';
      html += '<div class="row"><label>\u4E2D\u6392\u540D</label><input class="mz-plain" data-pref="rankMidNo" type="number" min="1" max="1000" step="1" value="' + esc(String(rankMidNo())) + '"></div>';
      html += '<div class="row"><label>\u9AD8\u6392\u540D</label><input class="mz-plain" data-pref="rankTargetNo" type="number" min="1" max="1000" step="1" value="' + esc(String(rankTargetNo())) + '"></div>';
      html += "</div>";
      html += '<div class="note">\u5BF9\u5E94\u5DE6\u5361\u5E95\u90E8\u300C\u6392\u540D\u300D\u4E09\u6309\u94AE\uFF08\u9ED8\u8BA4 1 / 5 / 10 \u540D\uFF09\u3002</div>';
      html += '<div class="row"><label>\u8D27\u53F7\u524D\u7F00</label><input class="mz-plain" data-pref="skuPrefix" type="text" maxlength="12" value="' + esc(skuPrefix()) + '"></div>';
      html += '<div class="note">\u65B0\u56DB\u6BB5\u5F0F\u8D27\u53F7\u683C\u5F0F\uFF1A<b>\u524D\u7F00-O&lt;\u6E90SKU&gt;-P&lt;\u542BVAT22%\u768415%\u5E95\u7EBF\u4EF7&gt;-&lt;\u5E97\u94FA\u77ED\u7801&gt;F</b>\uFF08\u5982\u57FA\u7840 <code>JH-O6775961927-P349</code>\uFF0C\u4E0A\u67B6\u65F6\u6309\u5E97\u94FA\u81EA\u52A8\u52A0\u540E\u7F00 <code>-S1F</code> / <code>-S2F</code> / <code>-S3F</code>\uFF09\u3002\u9ED8\u8BA4\u524D\u7F00\u4E3A JH\uFF0C\u53EF\u6539\u6210\u4F60\u5E38\u7528\u7684\u7F29\u5199\u3002</div>';
      html += '<div class="note">\u5F53\u524D\u6C47\u7387 1\xA5 \u2248 ' + esc(String(r2(state.rate))) + "\u20BD\u3002\u4F63\u91D1\u5207\u6863\u6309\u5362\u5E03\uFF1A\u22641500\u20BD\uFF08\u7EA6 \xA5" + th.t1500 + "\uFF09\u4E3A\u7B2C\u4E00\u6863\uFF0C\u901A\u5E38 12%\uFF1B\u8D85\u8FC7\u540E\u8FDB\u5165 14%/17%/18% \u7B49\u7C7B\u76EE\u6863\u3002\u7528\u6237\u63D0\u5230\u7684\u300C135 \u5143\u300D\u7EA6\u7B49\u4E8E\u65E7\u6C47\u7387 11.1 \u4E0B\u7684 1500\u20BD\uFF0C\u672C\u7248\u6309\u5B98\u65B9 1500/5000\u20BD \u5207\u6863\uFF0C\u5F53\u524D\u7EA6 \xA5" + th.t1500 + " / \xA5" + th.t5000 + "\u3002</div>";
      html += '<div class="note">\u672C\u54C1\u4F63\u91D1\u6765\u6E90\uFF1A' + esc(meta.source || "\u5C1A\u672A\u5339\u914D") + (meta.category ? "\uFF08" + meta.category + "\uFF09" : "") + "\uFF0C\u6863\u4F4D " + esc([meta.lte1500, meta.lte5000, meta.gt5000].filter(function(x) {
        return x != null;
      }).join(" / ") || "12 / 14 / 18") + "%\u3002</div>";
      html += '<div class="mz-btns"><button type="button" class="mz-btn mz-btn-ghost" data-act="reset" title="\u6E05\u7A7A\u672C\u6B21\u624B\u6539\u7684\u552E\u4EF7/\u5C3A\u5BF8\uFF0C\u56DE\u5230\u9875\u9762\u91C7\u96C6\u7684\u6570\u636E\uFF08\u91C7\u8D2D\u94FE\u63A5\u4E0E\u53D1\u8D27\u5730\u4FDD\u7559\uFF09">\u91CD\u7F6E\u672C\u6B21\u586B\u5199</button><button type="button" class="mz-btn mz-btn-blue" data-act="save-prefs">\u4FDD\u5B58\u4E3A\u9ED8\u8BA4</button></div>';
      html += "</div>";
      return html;
    }
    function tile(label, name, value, type, step) {
      var title = arguments.length > 5 ? arguments[5] : "";
      var typ = type === "number" ? "text" : type || "text";
      var mode = type === "number" ? ' inputmode="decimal"' : "";
      return '<div class="mz-tile"><span class="mz-bar"></span><div class="mz-lab"' + (title ? ' title="' + esc(title) + '"' : "") + ">" + esc(label) + '</div><input class="mz-in" data-f="' + name + '" type="' + typ + '"' + mode + (step ? ' step="' + step + '"' : "") + ' autocomplete="off" value="' + esc(value) + '"></div>';
    }
    function bannerHtml() {
      if (!state.banner || !state.banner.text) return "";
      var kind = state.banner.kind || (state.banner.ok ? "info" : "err");
      var cls = kind === "err" ? " err" : kind === "cache" ? " cache" : "";
      var spin = kind === "source-loading" ? '<i class="mz-spin"></i>' : "";
      return '<div class="mz-top-banner' + cls + '" data-kind="' + esc(kind) + '">' + spin + '<span class="bn-tx">' + esc(state.banner.text) + '</span><button type="button" class="bn-x" data-act="dismiss-banner" title="\u5173\u95ED\u63D0\u793A">\xD7</button></div>';
    }
    function sortedSourceCandidates() {
      var arr = (state.sourceCandidates || []).slice();
      var num = function(v) {
        return v != null && isFinite(Number(v)) ? Number(v) : null;
      };
      var policy = state.sourceSort;
      if (policy === "visual_desc") {
        arr.sort(function(a, b) {
          return (num(b && b.visualScore) != null ? num(b.visualScore) : -1) - (num(a && a.visualScore) != null ? num(a.visualScore) : -1) || (num(b && b.matchScore) != null ? num(b.matchScore) : -1) - (num(a && a.matchScore) != null ? num(a.matchScore) : -1) || (num(a && a.origRank) != null ? num(a.origRank) : 999) - (num(b && b.origRank) != null ? num(b.origRank) : 999);
        });
      } else if (policy === "price_asc") {
        arr.sort(function(a, b) {
          return (num(a && a.price) != null ? num(a.price) : 999999) - (num(b && b.price) != null ? num(b.price) : 999999) || (num(b && b.matchScore) != null ? num(b.matchScore) : -1) - (num(a && a.matchScore) != null ? num(a.matchScore) : -1);
        });
      } else if (policy === "orig_rank") {
        arr.sort(function(a, b) {
          return (num(a && a.origRank) != null ? num(a.origRank) : 999) - (num(b && b.origRank) != null ? num(b.origRank) : 999);
        });
      } else {
        arr.sort(function(a, b) {
          return (num(b && b.matchScore) != null ? num(b.matchScore) : -1) - (num(a && a.matchScore) != null ? num(a.matchScore) : -1) || (num(b && b.visualScore) != null ? num(b.visualScore) : -1) - (num(a && a.visualScore) != null ? num(a.visualScore) : -1) || (num(a && a.origRank) != null ? num(a.origRank) : 999) - (num(b && b.origRank) != null ? num(b.origRank) : 999);
        });
      }
      return arr;
    }
    function valOrMiss(v, color) {
      var miss = !v || v === "\u6682\u65E0\u6570\u636E";
      var style = !miss && color ? ' style="color:' + color + '"' : "";
      return '<div class="mz-dv' + (miss ? " mz-miss" : "") + '"' + style + ">" + esc(miss ? "\u6682\u65E0\u6570\u636E" : v) + "</div>";
    }
    function volumeTextOf() {
      var f = state.form;
      var L = f.lengthCm, W = f.widthCm, H = f.heightCm;
      if (!L && !W && !H) return "";
      return (L || "\u2014") + " \xD7 " + (W || "\u2014") + " \xD7 " + (H || "\u2014") + " cm";
    }
    function weightTextOf() {
      return state.form.weightG ? state.form.weightG + " g" : "";
    }
    function dimsSourceLabel() {
      if (state.dimsSource === "official") return "\u5B98\u65B9\u5305\u88C5\u6570\u636E";
      if (state.dimsSource === "manual") return "\u624B\u5DE5\u586B\u5199";
      if (state.dimsSource === "page") return "\u524D\u53F0\u5546\u54C1\u7279\u6027";
      return "";
    }
    function applyCopyFlag(flag) {
      if (!state.analytics || !C()) return;
      var info = C().inferCanCopy ? C().inferCanCopy(state.analytics, flag) : {
        canCopy: flag == null ? state.analytics.canCopy : flag,
        source: flag == null ? state.analytics.copySource || "" : "search.is_copy_allowed",
        reason: state.analytics.copyReason || ""
      };
      state.analytics.canCopy = info.canCopy;
      state.analytics.copySource = info.source;
      state.analytics.copyReason = info.reason;
    }
    function fieldValueOf(def, card, sku, item) {
      if (def.key === "sku") return sku || "";
      if (def.key === "custom_volume") {
        if (card && card.custom_volume && !C().isAbsentValue(card.custom_volume)) return card.custom_volume;
        return volumeTextOf() || "";
      }
      if (def.key === "custom_weight") {
        if (card && card.custom_weight && !C().isAbsentValue(card.custom_weight)) return card.custom_weight;
        return weightTextOf() || "";
      }
      if (def.key === "category") {
        var cat = card ? C().displayField(card, "category", state.rate) : "";
        if (C().isAbsentValue(cat) && item && item.category) cat = item.category;
        if (C().categoryChineseName) cat = C().categoryChineseName(cat);
        return cat || "";
      }
      if (def.key === "brand") {
        var b = card ? C().displayField(card, "brand", state.rate) : "";
        if (C().isAbsentValue(b) && item && item.brand) b = C().normalizeBrandName(item.brand);
        if (C().isAbsentValue(b)) b = "\u65E0\u54C1\u724C";
        return b;
      }
      if (def.key === "sellerName" || def.key === "article" || def.key === "name" || def.key === "events") {
        var raw = card && card[def.key];
        if (C().isAbsentValue(raw) && item && item[def.key]) raw = item[def.key];
        return C().isAbsentValue(raw) ? "" : String(raw);
      }
      if (def.key === "rfbs") {
        var a = card && card.rfbs_leq_1500, b = card && card.rfbs_leq_5000, c = card && card.rfbs_gt_5000;
        if (a == null && b == null && c == null) {
          var looked = currentTiers();
          a = looked && looked.lte1500;
          b = looked && looked.lte5000;
          c = looked && looked.gt5000;
          if (card) {
            card.rfbs_leq_1500 = a;
            card.rfbs_leq_5000 = b;
            card.rfbs_gt_5000 = c;
          }
        }
        if (a == null && b == null && c == null) return "";
        return "__pills__";
      }
      if (def.key === "category") {
        if (C().categoryZhPath) {
          var it = Object.assign({}, item || state.item || {});
          if (C().extractBreadcrumbsFromDom) {
            var domCrumbs = C().extractBreadcrumbsFromDom();
            if (domCrumbs && domCrumbs.length) {
              it.breadcrumbs = (it.breadcrumbs || []).concat(domCrumbs);
            }
          }
          var path = C().categoryZhPath(card || {}, it);
          if (path && path.text) return path.text;
        }
      }
      if (!card) return "";
      return C().displayField(card, def.key, state.rate);
    }
    var DATA_LABEL_SHORT = {
      name: "\u5546\u54C1\u540D\u79F0",
      sellerName: "\u5356\u5BB6",
      brand: "\u54C1\u724C",
      article: "\u8D27\u53F7",
      sku: "SKU",
      category: "\u7C7B\u76EE",
      events: "\u52A8\u6001\u4E8B\u4EF6",
      soldSum: "28\u5929\u9500\u989D",
      avgOrdersOnAccDays: "\u65E5\u5747\u9500\u91CF",
      avgGmvOnAccDays: "\u65E5\u5747\u9500\u989D",
      salesDynamics: "\u9500\u552E\u52A8\u6001",
      views: "\u603B\u5C55\u793A",
      sessionCountSearch: "\u641C\u7D22\u5C55\u793A",
      qtyViewPdp: "\u5546\u5361\u8BBF\u95EE",
      convToCartSearch: "\u641C\u7D22\u52A0\u8D2D\u7387",
      localIndex: "\u641C\u7D22\u6392\u540D",
      sumMissedGmv: "\u9519\u5931\u9500\u552E",
      avgPrice: "\u5E73\u5747\u4EF7\u683C",
      minSellerPrice: "\u6700\u4F4E\u4EF7\u683C",
      meanPriceDiscount: "\u4EF7\u683C\u6298\u6263",
      promoRevenueShare: "\u4FC3\u9500\u5360\u6BD4",
      daysInPromoLabel: "\u4FC3\u9500\u5929\u6570",
      daysWithTrafaretsLabel: "\u63A8\u5E7F\u5929\u6570",
      drr: "\u5E7F\u544A\u8D39\u6BD4",
      salesSchema: "\u53D1\u8D27\u6A21\u5F0F",
      outOfStockText: "\u65AD\u8D27\u5929\u6570",
      sumItemsInStock: "\u671F\u672B\u5E93\u5B58",
      volumeL: "\u5546\u54C1\u4F53\u79EF",
      follow_info: "\u8DDF\u5356\u7ADE\u4E89",
      follow_min_price: "\u8DDF\u5356\u6700\u4F4E\u4EF7",
      follow_max_price: "\u8DDF\u5356\u6700\u9AD8\u4EF7",
      rfbs: "rFBS \u9636\u68AF\u4F63\u91D1"
    };
    var DATA_FIELD_TIPS = {
      name: "Ozon \u5546\u54C1\u5B8C\u6574\u6807\u9898\uFF08\u70B9\u51FB\u53F3\u4FA7\u56FE\u6807\u590D\u5236\uFF09",
      sellerName: "\u5F53\u524D\u5546\u54C1\u6240\u5C5E\u5356\u5BB6\u5E97\u94FA\uFF08\u70B9\u51FB\u8DF3\u8F6C\u5E97\u94FA\u4E3B\u9875\uFF09",
      brand: "\u5546\u54C1\u54C1\u724C\u5F52\u5C5E\uFF0C\u6709\u54C1\u724C\u5546\u54C1\u8DDF\u5356\u524D\u9700\u786E\u8BA4\u6388\u6743\u4E0E\u4FB5\u6743\u98CE\u9669",
      article: "\u5356\u5BB6\u540E\u53F0\u8D27\u53F7\uFF08\u70B9\u51FB\u53F3\u4FA7\u56FE\u6807\u590D\u5236\uFF09",
      sku: "Ozon \u5E73\u53F0\u552F\u4E00\u5546\u54C1 SKU\uFF08\u70B9\u51FB\u53F3\u4FA7\u56FE\u6807\u590D\u5236\uFF09",
      category: "\u6240\u5C5E Ozon \u5B98\u65B9\u7C7B\u76EE\u8DEF\u5F84",
      soldSum: "\u8FD1 28 \u5929\u7D2F\u8BA1\u8BA2\u8D2D\u91D1\u989D\uFF08\u5362\u5E03 / \u4EBA\u6C11\u5E01\u6298\u7B97\uFF09",
      avgOrdersOnAccDays: "\u8FD1 28 \u5929\u6709\u5E93\u5B58\u9500\u552E\u65E5\u7684\u65E5\u5747\u8BA2\u8D2D\u4EF6\u6570",
      avgGmvOnAccDays: "\u8FD1 28 \u5929\u6709\u5E93\u5B58\u9500\u552E\u65E5\u7684\u65E5\u5747\u9500\u552E\u989D",
      salesDynamics: "\u8FD1 28 \u5929\u9500\u91CF\u8F83\u4E0A\u4E00\u5468\u671F\u7684\u73AF\u6BD4\u589E\u51CF\u5E45\u5EA6",
      views: "\u8FD1 28 \u5929\u5168\u7AD9\u641C\u7D22\u3001\u63A8\u8350\u4E0E\u7C7B\u76EE\u9875\u603B\u66DD\u5149\u6B21\u6570",
      sessionCountSearch: "\u8FD1 28 \u5929\u5728\u641C\u7D22\u7ED3\u679C\u9875\u4E2D\u7684\u66DD\u5149\u5C55\u793A\u6B21\u6570",
      qtyViewPdp: "\u8FD1 28 \u5929\u8FDB\u5165\u5546\u54C1\u8BE6\u60C5\u9875\uFF08\u5546\u5361\uFF09\u7684\u8BBF\u95EE\u6B21\u6570",
      convToCartSearch: "\u4ECE\u641C\u7D22\u7ED3\u679C\u9875\u76F4\u63A5\u52A0\u5165\u8D2D\u7269\u8F66\u7684\u8F6C\u5316\u6BD4\u4F8B",
      localIndex: "\u5546\u54C1\u5728 Ozon \u641C\u7D22\u7ED3\u679C\u4E2D\u7684\u5E73\u5747\u5C55\u793A\u4F4D\u7F6E",
      sumMissedGmv: "\u56E0\u7F3A\u8D27/\u65AD\u8D27\u5BFC\u81F4\u7684\u9884\u4F30\u635F\u5931\u9500\u552E\u989D",
      avgPrice: "\u8FD1 28 \u5929\u6210\u4EA4\u5E73\u5747\u552E\u4EF7",
      minSellerPrice: "\u8FD1 28 \u5929\u5386\u53F2\u6700\u4F4E\u552E\u4EF7",
      meanPriceDiscount: "\u76F8\u5BF9\u4E8E\u5E02\u573A\u4E2D\u4F4D\u4EF7\u7684\u5E73\u5747\u6298\u6263\u5E45\u5EA6",
      promoRevenueShare: "\u53C2\u4E0E\u5E73\u53F0\u4FC3\u9500\u6D3B\u52A8\u5E26\u6765\u7684\u9500\u552E\u989D\u5360\u6BD4",
      daysInPromoLabel: "\u8FD1 28 \u5929\u5185\u53C2\u4E0E\u5E73\u53F0\u4FC3\u9500\u6D3B\u52A8\u7684\u5929\u6570",
      daysWithTrafaretsLabel: "\u8FD1 28 \u5929\u5185\u5F00\u542F\u4ED8\u8D39\u5E7F\u544A\u63A8\u5E7F\u7684\u5929\u6570",
      drr: "\u5E7F\u544A\u8D39\u7528\u5360\u603B\u9500\u552E\u989D\u7684\u6BD4\u4F8B\uFF08DRR\uFF0C\u8D8A\u4F4E\u8D8A\u7701\u5E7F\u544A\u8D39\uFF09",
      salesSchema: "\u5356\u5BB6\u5C65\u7EA6\u6A21\u5F0F\uFF08FBO \u672C\u571F\u4ED3 / FBS \u5356\u5BB6\u81EA\u53D1 / rFBS \u8DE8\u5883\u76F4\u53D1\uFF09",
      outOfStockText: "\u8FD1 28 \u5929\u5185\u65E0\u5E93\u5B58\u65AD\u8D27\u7684\u5929\u6570",
      sumItemsInStock: "\u7EDF\u8BA1\u671F\u672B\u5728\u552E\u5E93\u5B58\u4EF6\u6570",
      volumeL: "\u5546\u54C1\u5305\u88C5\u4F53\u79EF\uFF08\u5347\uFF0C\u76F4\u63A5\u5F71\u54CD\u7269\u6D41\u4F53\u79EF\u91CD\uFF09",
      follow_info: "\u70B9\u51FB\u67E5\u770B\u5168\u90E8\u540C\u6B3E\u8DDF\u5356\u5356\u5BB6\u5217\u8868\u3001\u53D1\u8D27\u5730\u4E0E\u62A5\u4EF7\u6392\u884C",
      follow_min_price: "\u540C\u6B3E\u8DDF\u5356\u5356\u5BB6\u4E2D\u5F53\u524D\u6700\u4F4E\u552E\u4EF7",
      follow_max_price: "\u540C\u6B3E\u8DDF\u5356\u5356\u5BB6\u4E2D\u5F53\u524D\u6700\u9AD8\u552E\u4EF7",
      rfbs: "Ozon \u8DE8\u5883 rFBS \u5B98\u65B9\u6309\u552E\u4EF7\u5206\u4E09\u6863\u4F63\u91D1\u7387\uFF08\u22641500\u20BD / 1501\u20135000\u20BD / >5000\u20BD\uFF09"
    };
    var DATA_SPAN6_KEYS = { name: 1, category: 1, rfbs: 1, events: 1, follow_info: 1 };
    var DATA_SPAN3_KEYS = {
      sellerName: 1,
      brand: 1,
      article: 1,
      sku: 1,
      soldSum: 1,
      avgOrdersOnAccDays: 1,
      avgGmvOnAccDays: 1,
      sumMissedGmv: 1,
      avgPrice: 1,
      minSellerPrice: 1,
      follow_min_price: 1,
      follow_max_price: 1
    };
    function dataFieldCell(def, val, sku) {
      var labelTxt = DATA_LABEL_SHORT[def.key] || def.name;
      if (def.key === "daysInPromoLabel" || def.key === "daysInPromo" || def.name === "\u5929\u5728\u4FC3\u9500\u4E2D\u5360\u6BD4") labelTxt = "\u4FC3\u9500\u5929\u6570";
      if (def.key === "daysWithTrafaretsLabel" || def.key === "daysWithTrafarets") labelTxt = "\u63A8\u5E7F\u5929\u6570";
      if (val != null && val !== "__pills__" && typeof val === "string") {
        val = val.replace(/^(\d+)中的(\d+)$/, "$2/$1\u5929").replace(/\s*\/\s*28天$/, "/28\u5929");
      }
      var spanCls = DATA_SPAN6_KEYS[def.key] ? " span6" : DATA_SPAN3_KEYS[def.key] || typeof val === "string" && val.length > 15 ? " span3" : "";
      var clickCls = def.key === "follow_info" ? " click" : "";
      var tipTxt = DATA_FIELD_TIPS[def.key] || def.name;
      if (val && val !== "__pills__" && typeof val === "string" && val.length > 12) {
        tipTxt += "\uFF1A" + val;
      }
      var html = '<div class="mz-bcell' + spanCls + clickCls + '" data-key="' + esc(def.key) + '"' + (def.key === "follow_info" ? ' data-act="open-rank"' : "") + ' title="' + esc(tipTxt) + '">';
      html += '<div class="bk"><span>' + esc(labelTxt) + "</span>" + (def.key === "follow_info" ? '<span class="go">\u5217\u8868 \u25B8</span>' : "") + "</div>";
      if (def.key === "rfbs" && val === "__pills__") {
        var card = state.analytics;
        var a = card && card.rfbs_leq_1500, b = card && card.rfbs_leq_5000, c = card && card.rfbs_gt_5000;
        html += '<div class="mz-pills">';
        html += '<div class="mz-pill a"><span class="pt">\u22641500\u20BD</span><span class="pv">' + (a != null ? a + "%" : "--") + "</span></div>";
        html += '<div class="mz-pill b"><span class="pt">1501\u20135000\u20BD</span><span class="pv">' + (b != null ? b + "%" : "--") + "</span></div>";
        html += '<div class="mz-pill c"><span class="pt">&gt;5000\u20BD</span><span class="pv">' + (c != null ? c + "%" : "--") + "</span></div></div>";
      } else if (def.key === "follow_info") {
        html += '<div class="bv blue"><span class="txt">' + esc(val) + "</span></div>";
      } else if (def.key === "sellerName") {
        var sid = state.analytics && (state.analytics.sellerId || state.analytics.seller_id) || state.item && state.item.sellerId || "";
        var slink = state.analytics && state.analytics.sellerLink || state.item && state.item.sellerLink || "";
        if (!slink && sid && /^\d+$/.test(String(sid))) slink = "https://www.ozon.ru/seller/" + sid + "/";
        if (slink) html += '<div class="bv"><a href="' + esc(slink) + '" target="_blank" rel="noopener noreferrer">' + esc(val) + "</a></div>";
        else html += '<div class="bv"><span class="txt">' + esc(val) + "</span></div>";
      } else {
        var valTone = "";
        if (def.key === "soldSum" || def.key === "brand" || def.key === "follow_min_price") valTone = " blue";
        else if (def.key === "custom_click_rate") valTone = " orange";
        else if (def.key === "salesDynamics") {
          if (String(val).indexOf("+") === 0) valTone = " green";
          else if (String(val).indexOf("-") === 0) valTone = " red";
        }
        var copyAct = def.key === "article" ? "copy-article" : def.key === "name" ? "copy-name" : "copy-sku";
        var showCopy = def.key === "sku" && sku || (def.copy || def.key === "name") && val;
        html += '<div class="bv' + valTone + '">';
        html += '<span class="txt">' + esc(val) + "</span>";
        if (showCopy) {
          html += '<span class="mz-copy" data-act="' + copyAct + '" title="\u590D\u5236\u5168\u6587">\u29C9</span>';
        }
        html += "</div>";
      }
      html += "</div>";
      return html;
    }
    function scoreHeroHtml(card) {
      if (!card || !C()) return "";
      var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy, reason: card.copyReason || "", source: card.copySource || "" };
      var worth = computeUnifiedWorth(card);
      var isAbn = !!(worth && worth.abnormalPrice);
      var canCls = can.canCopy === true ? "ok" : can.canCopy === false ? "no" : "wait";
      var canTitle = can.canCopy === true ? "\u53EF\u4E00\u952E\u590D\u5236\u8DDF\u5356" : can.canCopy === false ? "\u4E0D\u53EF\u8DDF\u5356" : "\u590D\u5236\u6743\u9650\u5F85\u786E\u8BA4";
      var canSub = can.reason || (can.canCopy === true ? "\u5B98\u65B9\u540E\u53F0\u6709\u300C\u590D\u5236\u300D\u6309\u94AE" : can.canCopy === false ? "\u5B98\u65B9\u540E\u53F0\u65E0\u300C\u590D\u5236\u300D\u6309\u94AE" : "\u5C1A\u672A\u4ECE\u63A5\u53E3\u786E\u8BA4\u662F\u5426\u53EF\u590D\u5236\uFF0C\u672A\u64C5\u81EA\u5224\u5B9A");
      var wCls = "low";
      var wTitle = "\u6570\u636E\u4E0D\u8DB3";
      var wSub = "\u5173\u952E\u9500\u91CF\u6216\u8F6C\u5316\u5C1A\u672A\u8FD4\u56DE\uFF0C\u6682\u4E0D\u6253\u5206\u3002";
      var showScore = !!(worth && (card.soldCount != null || card.convViewToOrder != null || card._hasSales || worth.fromServer || isAbn));
      if (showScore) {
        wTitle = worth.grade + " \xB7 " + worth.score + " \u5206";
        wSub = isAbn ? "\u26A0 \u5F02\u5E38\u4F4E\u4EF7\uFF08<300\u20BD\uFF09\uFF0C\u5DF2\u5F3A\u5236\u89C2\u671B\u5C01\u9876" : "";
        if (isAbn) wCls = "no";
        else if (worth.score >= 75) wCls = "good";
        else if (worth.score >= 55) wCls = "mid";
        else wCls = "low";
      }
      var html = '<div class="mz-score">';
      html += '<div class="mz-score-card ' + canCls + '"><div class="mz-score-k">\u80FD\u4E0D\u80FD\u8DDF\u5356</div>';
      html += '<div class="mz-score-v">' + esc(canTitle) + "</div>";
      html += '<div class="mz-score-s">' + esc(canSub) + "</div></div>";
      html += '<div class="mz-score-card ' + wCls + '"><div class="mz-score-k">\u503C\u4E0D\u503C\u5F97\u8DDF\u5356' + (isAbn ? ' <span class="mz-abn-tag">\u26A0 \u5F02\u5E38\u4F4E\u4EF7</span>' : "") + "</div>";
      html += '<div class="mz-score-v"><em>' + esc(worth && worth.score != null && showScore ? String(worth.score) : "--") + "</em>" + esc(worth && showScore ? worth.grade : "\u6682\u7F13") + "</div>";
      html += '<div class="mz-score-s">' + esc(wSub || worth && worth.grade || "") + "</div></div></div>";
      if (worth && worth.advice && showScore) {
        html += '<div class="mz-advice">' + esc(worth.advice);
        if (worth.parts && worth.parts.length) {
          html += '<div class="mz-parts">' + esc(worth.parts.join("\uFF1B")) + "</div>";
        }
        html += "</div>";
      }
      return html;
    }
    function dataHtml() {
      var card = state.analytics;
      var item = state.item || {};
      var sku = String(card && card.sku || item.sku || item.sourceId || "");
      var defs = C().DATA_FIELDS || [];
      var html = '<div class="mz-data">';
      if (state.analyticsStatus === "loading") html += '<div class="mz-hint">\u6B63\u5728\u62C9\u53D6\u5546\u54C1\u5361\u6570\u636E\u2026</div>';
      else if (state.analyticsStatus === "no-seller") html += '<div class="mz-hint">' + esc(state.analyticsMessage || "\u8BF7\u5728\u540C\u4E00\u4E2A Chrome \u7A97\u53E3\u6253\u5F00\u5E76\u767B\u5F55\u5356\u5BB6\u540E\u53F0 seller.lotmi-market.com\uFF08\u5206\u6790 \u2192 Ozon \u4E0A\u7684\u5546\u54C1\uFF09\uFF0C\u5373\u53EF\u62C9\u53D6\u66DD\u5149/\u70B9\u51FB/\u52A0\u8D2D\u7B49\u540E\u53F0\u6570\u636E") + ' <a href="https://seller.ozon.ru" target="_blank" rel="noopener noreferrer" style="color:#005bff;font-weight:700;text-decoration:underline">\u6253\u5F00 seller.ozon.ru \u767B\u5F55</a></div>';
      else if (state.analyticsStatus === "empty" && state.analyticsMessage) html += '<div class="mz-hint">' + esc(state.analyticsMessage) + "</div>";
      var groups = [
        { title: "\u2460 \u5546\u54C1\u4E0E\u5356\u5BB6", keys: ["name", "sellerName", "brand", "article", "sku", "category", "events"] },
        { title: "\u2461 \u52A8\u9500\u4E0E\u8F6C\u5316", keys: ["soldSum", "avgOrdersOnAccDays", "avgGmvOnAccDays", "salesDynamics", "views", "sessionCountSearch", "qtyViewPdp", "convToCartSearch", "localIndex", "sumMissedGmv"] },
        { title: "\u2462 \u4EF7\u683C\u4E0E\u4FC3\u9500", keys: ["avgPrice", "minSellerPrice", "meanPriceDiscount", "promoRevenueShare", "daysInPromoLabel", "daysWithTrafaretsLabel", "drr"] },
        { title: "\u2463 \u5C65\u7EA6\u4E0E\u4F63\u91D1", keys: ["salesSchema", "outOfStockText", "sumItemsInStock", "volumeL", "follow_info", "follow_min_price", "follow_max_price", "rfbs"] }
      ];
      var used = {};
      groups.forEach(function(g) {
        var cells = [];
        g.keys.forEach(function(k) {
          var def = defs.find(function(d) {
            return d.key === k;
          });
          if (!def || def.firstScreen) return;
          used[k] = true;
          var val = fieldValueOf(def, card, sku, item);
          if (def.key === "rfbs") {
            if (val !== "__pills__") return;
          } else if (def.key === "brand") {
            val = val || "\u65E0\u54C1\u724C";
          } else if (C().isAbsentValue(val) || val === "-" || val === "\u2014") {
            return;
          }
          cells.push(dataFieldCell(def, val, sku));
        });
        if (cells.length) {
          html += '<div class="mz-dgrp"><div class="mz-dgrp-hd">' + esc(g.title) + '</div><div class="mz-bgrid">' + cells.join("") + "</div></div>";
        }
      });
      var rest = [];
      defs.forEach(function(def) {
        if (def.firstScreen || used[def.key]) return;
        var val = fieldValueOf(def, card, sku, item);
        if (def.key === "rfbs") {
          if (val !== "__pills__") return;
        } else if (def.key === "brand") {
          val = val || "\u65E0\u54C1\u724C";
        } else if (C().isAbsentValue(val) || val === "-" || val === "\u2014") {
          return;
        }
        rest.push(dataFieldCell(def, val, sku));
      });
      if (rest.length) {
        html += '<div class="mz-dgrp"><div class="mz-dgrp-hd">\u5176\u4ED6\u6307\u6807</div><div class="mz-bgrid">' + rest.join("") + "</div></div>";
      }
      html += '<div class="mz-sticky-ft">' + actionButtonsHtml() + "</div>";
      html += "</div>";
      return html;
    }
    function cssEsc(s) {
      s = String(s == null ? "" : s);
      if (window.CSS && CSS.escape) return CSS.escape(s);
      return s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    }
    function cell(v) {
      if (v == null || v === "") return '<span class="empty">\u2014</span>';
      return esc(String(v));
    }
    function starSvg(filled) {
      var c = filled ? "#F59E0B" : "#D1D5DB";
      return '<svg width="10" height="10" viewBox="0 0 24 24" style="display:inline-block;vertical-align:middle;"><path fill="' + c + '" d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/></svg>';
    }
    function ratingHtml(score, reviews) {
      if (score == null || score === "" || isNaN(Number(score))) return "";
      var n2 = Number(score);
      var rounded = Math.round(n2);
      var stars = "";
      for (var i = 0; i < 5; i++) stars += starSvg(i < rounded);
      var rc = reviews != null && Number(reviews) > 0 ? '<div class="rc">' + esc(String(Math.round(Number(reviews)))) + "\u6761\u8BC4\u4EF7</div>" : "";
      return '<div class="stars">' + stars + '<span class="sc">' + n2.toFixed(1) + "</span></div>" + rc;
    }
    function absOzon(u, fallback) {
      if (C() && C().ozonAbsUrl) {
        var a = C().ozonAbsUrl(u);
        if (a) return a;
        if (fallback) return C().ozonAbsUrl(fallback) || "";
        return "";
      }
      return String(u || fallback || "");
    }
    function sortFollowSellers(sellers) {
      return (sellers || []).slice().sort(function(a, b) {
        var pa = a && (C() && C().sortPriceCny ? C().sortPriceCny(a) : a.greenCny != null ? a.greenCny : a.blackCny);
        var pb = b && (C() && C().sortPriceCny ? C().sortPriceCny(b) : b.greenCny != null ? b.greenCny : b.blackCny);
        if (pa == null && pb == null) return 0;
        if (pa == null) return 1;
        if (pb == null) return -1;
        if (pa !== pb) return pa - pb;
        var ba = a && a.blackCny, bb = b && b.blackCny;
        if (ba == null && bb == null) return 0;
        if (ba == null) return 1;
        if (bb == null) return -1;
        return ba - bb;
      });
    }
    function bindFollowHover(root) {
      var zoom = null;
      function place(ev) {
        if (!zoom) return;
        var x = ev.clientX + 16, y = ev.clientY - 200;
        if (x + 410 > window.innerWidth) x = ev.clientX - 416;
        if (y < 10) y = 10;
        if (y + 470 > window.innerHeight) y = Math.max(10, window.innerHeight - 470);
        zoom.style.left = x + "px";
        zoom.style.top = y + "px";
      }
      function hide() {
        if (zoom) {
          zoom.remove();
          zoom = null;
        }
      }
      root.querySelectorAll("[data-full]").forEach(function(el) {
        el.addEventListener("mouseenter", function(ev) {
          var src = el.getAttribute("data-full");
          if (!src) return;
          hide();
          zoom = document.createElement("div");
          zoom.id = ZOOM_ID;
          zoom.style.cssText = "position:fixed;z-index:2147483647;pointer-events:none;border-radius:8px;box-shadow:0 8px 32px rgba(0,0,0,.25);overflow:hidden;background:#fff;width:400px;";
          var g = el.getAttribute("data-green") || "\u2014";
          var y = el.getAttribute("data-gray") || "\u2014";
          var b = el.getAttribute("data-black") || "\u2014";
          var be = el.getAttribute("data-backend") || "\u2014";
          zoom.innerHTML = '<img src="' + esc(src) + '" style="width:400px;height:400px;object-fit:contain;display:block;background:#fff;"><div style="padding:8px 10px;font-size:12px;line-height:1.5;color:#001a34;border-top:1px solid #f1f5f9;"><div><span style="color:#22c55e;font-weight:700;">\u7EFF\u6807\u4EF7 ' + esc(g) + '</span>\u3000<span style="color:#64748b;font-weight:700;">\u7070\u6807\u4EF7 ' + esc(y) + '</span>\u3000<span style="font-weight:700;">\u9ED1\u6807\u4EF7 ' + esc(b) + '</span></div><div style="font-size:11px;margin-top:2px;">\u9884\u4F30\u540E\u53F0\u4EF7 ' + esc(be) + "</div></div>";
          document.documentElement.appendChild(zoom);
          place(ev);
        });
        el.addEventListener("mousemove", place);
        el.addEventListener("mouseleave", hide);
      });
      return hide;
    }
    function seedFollowStatsCache() {
      if (!state.followStats) state.followStats = {};
      var card = state.analytics;
      if (card && card.sku) {
        var rec = {
          sales: card.soldCount != null ? card.soldCount : null,
          dateStr: C().shelfDateOnly ? C().shelfDateOnly(card.nullableCreateDate) : String(card.nullableCreateDate || "").replace(/[（(]\s*\d+\s*天\s*[)）]/g, "").trim(),
          days: card.createDays,
          redemption: card.redemptionShare != null ? card.redemptionShare : null,
          ctr: card.custom_click_rate != null ? card.custom_click_rate : null,
          atc: card.convToCartPdp != null ? card.convToCartPdp : null,
          cvo: card.convViewToOrder != null ? card.convViewToOrder : null,
          ok: card.soldCount != null || !!card.nullableCreateDate || card.redemptionShare != null || card.custom_click_rate != null || card.convToCartPdp != null || card.convViewToOrder != null,
          source: "what_to_sell:current",
          via: state.analyticsVia || ""
        };
        if (rec.ok) state.followStats[String(card.sku)] = rec;
      }
      return state.followStats;
    }
    function applyFollowStatCell(tr, rec) {
      if (!tr) return;
      var salesTd = tr.querySelector("td.sales");
      var shelfTd = tr.querySelector("td.shelf");
      if (salesTd) {
        if (rec && rec.sales != null) {
          salesTd.textContent = String(rec.sales);
          salesTd.classList.add("has");
        } else {
          salesTd.textContent = "\u2014";
          salesTd.classList.remove("has");
        }
      }
      if (shelfTd) {
        var daysN = shelfDaysOf(rec);
        if (daysN != null) {
          shelfTd.textContent = String(daysN);
          shelfTd.classList.add("has");
        } else {
          shelfTd.textContent = "\u2014";
          shelfTd.classList.remove("has");
        }
      }
      function fillStat(cls, val, suffix) {
        var td = tr.querySelector("td." + cls);
        if (!td) return;
        if (val != null && val !== "") {
          td.textContent = suffix ? val + suffix : String(val);
          td.classList.add("has");
        } else {
          td.textContent = "\u2014";
          td.classList.remove("has");
        }
      }
      function pctOf(v) {
        if (v == null) return null;
        var numv = Number(v);
        if (!isFinite(numv)) return null;
        return Math.round(numv * 10) / 10 + "%";
      }
      fillStat("redeem", rec && rec.redemption != null ? pctOf(rec.redemption) : null, "");
      fillStat("ctr", rec && rec.ctr != null ? pctOf(rec.ctr) : null, "");
      fillStat("atc", rec && rec.atc != null ? pctOf(rec.atc) : null, "");
      fillStat("cvo", rec && rec.cvo != null ? pctOf(rec.cvo) : null, "");
      if (shelfTd) setTint(shelfTd, C().shelfColorBand && daysN != null ? C().shelfColorBand(daysN) : "");
      setTint(tr.querySelector("td.redeem"), rec && rec.redemption != null && C().redeemColorBand ? C().redeemColorBand(rec.redemption) : "");
      setTint(tr.querySelector("td.ctr"), rec && rec.ctr != null && C().ctrColorBand ? C().ctrColorBand(rec.ctr) : "");
      setTint(tr.querySelector("td.atc"), rec && rec.atc != null && C().atcColorBand ? C().atcColorBand(rec.atc) : "");
      setTint(tr.querySelector("td.cvo"), rec && rec.cvo != null && C().cvoColorBand ? C().cvoColorBand(rec.cvo) : "");
    }
    function patchOfferPriceCells(tr, offer) {
      if (!tr || !offer) return;
      function setTxt(sel, val) {
        var td = tr.querySelector(sel);
        if (td) td.textContent = val;
      }
      setTxt("td.g", offer.greenCny != null ? money1(offer.greenCny) : "\u2014");
      setTxt("td.gray", offer.grayCny != null ? money1(offer.grayCny) : "\u2014");
      setTxt("td.b", offer.blackCny != null ? money1(offer.blackCny) : "\u2014");
      setTxt("td.bkend", offer.backendCny != null ? money1(offer.backendCny) : "\u2014");
      setTxt("td.eprofit", estimatedProfitText(offer));
      setTxt("td.erate", estimatedProfitRateText(offer));
      var band = profitBandOf(offer);
      setTint(tr.querySelector("td.eprofit"), band);
      setTint(tr.querySelector("td.erate"), band);
    }
    function startGrayPriceFill(mask, sellers) {
      if (!C() || !C().enrichMissingGrayPrices) return;
      var topForGray = (sellers || []).slice(0, 20);
      var need = topForGray.filter(function(s) {
        return s && s.sku && s.greenCny != null && s.grayCny == null;
      });
      var token = Date.now();
      state.grayFillToken = token;
      var prog = mask.querySelector(".prog");
      var ptxt = mask.querySelector(".ptxt");
      if (prog) prog.style.display = need.length ? "block" : "none";
      if (!need.length) {
        if (ptxt) ptxt.textContent = "\u524D " + (sellers ? sellers.length : 0) + " \u540D\u5DF2\u6E32\u67D3\uFF08" + (state.rankFirstPaintMs || 0) + "ms\uFF09\u3002\u524D 20 \u540D\u7070\u6807\u5DF2\u9F50\u6216\u6765\u81EA\u7F13\u5B58\uFF0C\u70B9\u300C\u900F\u89C6\u7ADE\u4E89\u8005\u6570\u636E\u300D\u62C9\u53D6\u524D 20 \u540D\u52A8\u9500\u4E0E\u9500\u91CF\u3002";
        return;
      }
      if (ptxt) ptxt.textContent = "\u5217\u8868\u5DF2\u6E32\u67D3\uFF08" + (state.rankFirstPaintMs || 0) + "ms\uFF09\u3002\u6B63\u5728\u540E\u53F0\u8865\u9F50\u524D 20 \u540D\u7070\u6807\u4EF7 0/" + need.length + "\u2026";
      C().enrichMissingGrayPrices(topForGray, {
        rate: state.rate,
        concurrency: 3,
        minIntervalMs: 200,
        aborted: function() {
          return state.grayFillToken !== token || !document.getElementById(POPUP_ID);
        },
        onCachePersist: persistGrayCache,
        onEach: function(offer, rec, idx, total) {
          if (state.grayFillToken !== token) return;
          var live = document.getElementById(POPUP_ID);
          if (!live) return;
          var tr = live.querySelector('tr[data-sku="' + cssEsc(String(offer.sku)) + '"]');
          patchOfferPriceCells(tr, offer);
          var tx = live.querySelector(".ptxt");
          if (tx) tx.textContent = "\u524D 20 \u540D\u7070\u6807\u8865\u9F50 " + (idx + 1) + "/" + total + (rec && rec.ok ? "\uFF08\u5DF2\u53D6\u5230\uFF09" : "\uFF08\u6682\u65E0\u7070\u6807\uFF09");
          var b = live.querySelector(".bar > i");
          if (b) b.style.width = Math.round((idx + 1) / total * 100) + "%";
        }
      }).then(function(report) {
        if (state.grayFillToken !== token) return;
        state.grayFillReport = report;
        if (state.follow) {
          var keys = sellerPriceList();
          if (keys.length) {
            state.follow.minPrice = Math.min.apply(null, keys);
            state.follow.maxPrice = Math.max.apply(null, keys);
            state.follow.sellerPrices = keys;
          }
          if (state.analytics) {
            state.analytics.follow_min_price = state.follow.minPrice;
            state.analytics.follow_max_price = state.follow.maxPrice;
          }
        }
        var live = document.getElementById(POPUP_ID);
        if (!live) return;
        var tx = live.querySelector(".ptxt");
        if (tx) {
          tx.textContent = "\u524D 20 \u540D\u7070\u6807\u8865\u9F50\u5B8C\u6210\uFF1A\u53D6\u5230 " + (report && report.filled || 0) + " \u4E2A\uFF0C\u7F13\u5B58\u547D\u4E2D " + (report && report.cached || 0) + " \u4E2A\uFF0C\u672A\u53D6\u5230 " + (report && report.miss || 0) + " \u4E2A\uFF08\u8017\u65F6 " + (report && report.elapsedMs || 0) + "ms\uFF09\u3002\u70B9\u300C\u900F\u89C6\u7ADE\u4E89\u8005\u6570\u636E\u300D\u67E5\u770B\u524D 20 \u540D\u52A8\u9500\u4E0E\u9500\u91CF\u3002";
        }
        var minEl = live.querySelector(".hd-l .m:last-child strong");
        if (minEl && state.follow && state.follow.minPrice != null) minEl.textContent = Number(state.follow.minPrice).toFixed(1) + " \xA5";
      }).catch(function() {
      });
    }
    function startFollowStatsFill(mask, sellers) {
      if (!C() || !C().enrichFollowStats) return;
      var token = Date.now();
      state.rankStatsToken = token;
      var cache = seedFollowStatsCache();
      var top = sellers.slice(0, 20);
      var skus = top.map(function(s) {
        return s && s.sku;
      }).filter(Boolean);
      var prog = mask.querySelector(".prog");
      var ptxt = mask.querySelector(".ptxt");
      if (prog) prog.style.display = "block";
      if (ptxt) ptxt.textContent = "\u6B63\u5728\u900F\u89C6\u524D 20 \u540D\u52A8\u9500\u4E0E\u9500\u91CF\uFF08\u5171 " + skus.length + " \u4E2A SKU\uFF0C\u8F7B\u5E76\u53D1 2\uFF09\u2026";
      top.forEach(function(s) {
        if (s && s.sku && cache[s.sku]) {
          var tr = mask.querySelector('tr[data-sku="' + cssEsc(String(s.sku)) + '"]');
          applyFollowStatCell(tr, cache[s.sku]);
        }
      });
      C().enrichFollowStats(skus, {
        limit: 20,
        concurrency: 2,
        delayMs: 250,
        cache,
        aborted: function() {
          return state.rankStatsToken !== token || !document.getElementById(POPUP_ID);
        },
        onEach: function(sku, rec, idx, total) {
          if (state.rankStatsToken !== token) return;
          var live = document.getElementById(POPUP_ID);
          if (!live) return;
          var tr = live.querySelector('tr[data-sku="' + cssEsc(String(sku)) + '"]');
          applyFollowStatCell(tr, rec);
          var pct = Math.round((idx + 1) / total * 100);
          var b = live.querySelector(".bar > i");
          var tx = live.querySelector(".ptxt");
          if (b) b.style.width = pct + "%";
          if (tx) tx.textContent = "\u524D 20 \u540D\u900F\u89C6\u8FDB\u5EA6 " + (idx + 1) + "/" + total + (rec && rec.error && !rec.ok ? "\uFF08\u90E8\u5206\u672A\u53D6\u5230\uFF09" : "");
        }
      }).then(function(res) {
        if (state.rankStatsToken !== token) return;
        state.followStats = res && res.cache || cache;
        state.followStatsMeta = res;
        var live = document.getElementById(POPUP_ID);
        if (!live) return;
        var activeCount = 0, zeroSales = 0, miss = 0;
        var minActivePrice = null;
        top.forEach(function(s) {
          var id = s && s.sku;
          if (!id) return;
          var rec = state.followStats[id];
          if (rec && rec.ok) {
            if (rec.sales != null && Number(rec.sales) > 0) {
              activeCount++;
              var p = s.backendCny != null ? Number(s.backendCny) : s.greenCny != null ? Number(s.greenCny) : s.blackCny != null ? Number(s.blackCny) : null;
              if (p != null && p > 0 && (minActivePrice == null || p < minActivePrice)) minActivePrice = p;
            } else {
              zeroSales++;
            }
          } else {
            miss++;
          }
        });
        var tx = live.querySelector(".ptxt");
        if (tx) {
          tx.textContent = "\u524D 20 \u540D\u900F\u89C6\u5B8C\u6210\uFF1A\u6709\u52A8\u9500 " + activeCount + " \u5BB6" + (minActivePrice != null ? "\uFF08\u6700\u4F4E\u6709\u9500\u53C2\u8003\u4EF7 \xA5" + Number(minActivePrice).toFixed(1) + "\uFF09" : "") + "\uFF0C\u65E0\u9500\u91CF " + zeroSales + " \u5BB6\uFF0C\u672A\u53D6\u5230 " + miss + " \u5BB6\u3002";
        }
        var b = live.querySelector(".bar > i");
        if (b) b.style.width = "100%";
        setTimeout(function() {
          var live2 = document.getElementById(POPUP_ID);
          var barWrap = live2 && live2.querySelector(".bar");
          if (barWrap) barWrap.style.display = "none";
        }, 2500);
      }).catch(function() {
      });
    }
    function estimatedProfitResult(seller) {
      if (!seller || seller.backendCny == null) return null;
      if (!C() || !C().calculateProfit) return null;
      var input = formNums();
      if (!(n(input.purchasePriceCny) > 0)) input.purchasePriceCny = 0;
      input.sellPriceCny = seller.backendCny;
      input.sellPriceRub = sellRubOf(seller.backendCny);
      var p = C().calculateProfit(input);
      if (!p || p.profit == null) return null;
      return p;
    }
    function tintClass(band) {
      return band ? "tint-" + band : "";
    }
    function setTint(td, band) {
      if (!td) return;
      td.classList.remove("tint-red", "tint-yellow", "tint-green", "tint-blue", "tint-gray");
      if (band) td.classList.add("tint-" + band);
    }
    function profitBandOf(seller) {
      var p = estimatedProfitResult(seller);
      if (!p || p.profit == null || !(seller && seller.backendCny > 0)) return "";
      var rate = p.saleProfitRate != null ? p.saleProfitRate : p.profit / seller.backendCny * 100;
      return C().profitColorBand ? C().profitColorBand(rate, p.profit) : "";
    }
    function estimatedProfitText(seller) {
      var p = estimatedProfitResult(seller);
      if (!p || p.profit == null) return "\u2014";
      return r2(p.profit).toFixed(2) + "\xA5";
    }
    function estimatedProfitRateText(seller) {
      var p = estimatedProfitResult(seller);
      if (!p || p.profit == null || !(seller.backendCny > 0)) return "\u2014";
      var ratePct = p.saleProfitRate != null ? p.saleProfitRate : p.profit / seller.backendCny * 100;
      return r2(ratePct).toFixed(1) + "%";
    }
    function candFreightInfo(cand) {
      var f = cand && (cand.freight || cand.freightInfo);
      if (!f) return null;
      if (f.free || f.freeDeliverFee) {
        return { cls: "free", text: "\u5305\u90AE", title: "1688 \u5546\u54C1\u9875\u663E\u793A\u8BE5\u8D27\u6E90\u5305\u90AE" };
      }
      var c = f.cost != null ? Number(f.cost) : f.total_cost != null ? Number(f.total_cost) : null;
      if (c != null && isFinite(c) && c >= 0) {
        var to = f.receive || f.receive_address || "";
        return {
          cls: "paid",
          text: c === 0 ? "\u8FD0\u8D39 \xA50" : "\u8FD0\u8D39 \xA5" + Math.round(c * 100) / 100,
          title: "1688 \u5546\u54C1\u5355\u4EF7\u4E4B\u5916\u53E6\u52A0\u8FD0\u8D39" + (to ? "\uFF08\u53D1\u5F80 " + to + "\uFF0C\u6309 1688 \u5B9E\u65F6\u62A5\u4EF7\uFF09" : "\uFF08\u6309 1688 \u5B9E\u65F6\u62A5\u4EF7\uFF09")
        };
      }
      if (f.template) return { cls: "unknown", text: "\u6309\u6A21\u677F\u8BA1\u8D39", title: "1688 \u8FD0\u8D39\u6A21\u677F\uFF1A" + f.template + "\uFF08\u65E0\u56FA\u5B9A\u91D1\u989D\uFF0C\u9700\u4E0B\u5355\u65F6\u786E\u8BA4\uFF09" };
      return { cls: "unknown", text: "\u8FD0\u8D39\u5F85\u786E\u8BA4", title: "1688 \u672A\u8FD4\u56DE\u53EF\u8BA1\u4EF7\u8FD0\u8D39" };
    }
    function candFreightCostOf(cand) {
      var f = cand && (cand.freight || cand.freightInfo);
      if (!f) return null;
      if (f.free || f.freeDeliverFee) return 0;
      var c = f.cost != null ? Number(f.cost) : f.total_cost != null ? Number(f.total_cost) : null;
      return c != null && isFinite(c) && c >= 0 ? c : null;
    }
    function purchaseCostOf(price, cand) {
      var p = n(price) || 0;
      var fr = candFreightCostOf(cand);
      return r2(fr == null ? p : p + fr);
    }
    function fillPurchaseCost(basePrice, cand, note, force) {
      var cost = purchaseCostOf(basePrice, cand);
      if (!(cost > 0)) return false;
      var f = state.form;
      var cur = n(f.purchasePriceCny);
      if (!force && cur != null && cur > 0 && state.purchaseCostAuto == null) return false;
      f.purchasePriceCny = String(cost);
      state.purchaseCostAuto = cost;
      if (note) {
        var fr = candFreightCostOf(cand);
        state.banner = {
          ok: true,
          text: note + "\uFF1A\u91C7\u8D2D\u6210\u672C \xA5" + cost + "\uFF08\u8D27\u4EF7 \xA5" + (n(basePrice) || 0) + (fr == null ? "\uFF0C\u8FD0\u8D39\u5F85\u6838" : " + \u56FD\u5185\u8FD0\u8D39 \xA5" + fr) + "\uFF09"
        };
      }
      return true;
    }
    function detailUrlOf(cand) {
      if (!cand) return "";
      var u = cand.url || cand.purchaseUrl || cand.link || "";
      if (!u && cand.offerId) u = "https://detail.1688.com/offer/" + cand.offerId + ".html";
      u = String(u).trim();
      if (u && !/^https?:\/\//i.test(u)) u = "https://" + u.replace(/^\/+/, "");
      return /1688\.com\//i.test(u) ? u : "";
    }
    function open1688ImageSearch(imageUrl) {
      var img = String(imageUrl || "").trim();
      if (!/^https?:\/\//i.test(img)) return false;
      var u = "https://s.1688.com/youyuan/index.htm?tab=imageSearch&imageAddress=" + encodeURIComponent(img);
      try {
        var w = window.open(u, "_blank", "noopener,noreferrer");
        if (!w) {
          state.banner = { ok: false, text: "1688 \u56FE\u641C\u9875\u88AB\u6D4F\u89C8\u5668\u62E6\u4F4F\u4E86\uFF0C\u8BF7\u5141\u8BB8\u672C\u9875\u5F39\u7A97\u540E\u91CD\u8BD5" };
          return false;
        }
        return true;
      } catch (e) {
        return false;
      }
    }
    function specTokensOf(item, cand) {
      var hay = [
        item && (item.originalTitle || item.title) || "",
        cand && cand.title || "",
        volumeTextOf()
      ].join(" ");
      var nums = [];
      var m = String(hay).match(/\d+(?:[.,]\d+)?/g) || [];
      for (var i = 0; i < m.length; i++) {
        var v = String(m[i]).replace(/,/g, ".");
        if (v.length >= 2 && nums.indexOf(v) === -1) nums.push(v);
      }
      var txt = [];
      var cm = String(hay).match(/[\u4e00-\u9fa5]{2,4}/g) || [];
      for (var j = 0; j < cm.length; j++) if (txt.indexOf(cm[j]) === -1) txt.push(cm[j]);
      return { num: nums.slice(0, 12), txt: txt.slice(0, 24) };
    }
    function dimsOfSku(s) {
      s = s || {};
      return {
        weightG: s.weightG != null && isFinite(Number(s.weightG)) ? Number(s.weightG) : null,
        lengthCm: s.lengthCm != null && isFinite(Number(s.lengthCm)) ? Number(s.lengthCm) : null,
        widthCm: s.widthCm != null && isFinite(Number(s.widthCm)) ? Number(s.widthCm) : null,
        heightCm: s.heightCm != null && isFinite(Number(s.heightCm)) ? Number(s.heightCm) : null,
        dimsSource: s.dimsSource || null
      };
    }
    function extractProductPackaging(resp) {
      if (!resp || typeof resp !== "object") return null;
      var p = resp.packaging && typeof resp.packaging === "object" ? resp.packaging : null;
      var src = resp.source && typeof resp.source === "object" ? resp.source : null;
      var d = resp.dims && typeof resp.dims === "object" ? resp.dims : src && src.dims && typeof src.dims === "object" ? src.dims : null;
      var pickNum = function() {
        for (var i = 0; i < arguments.length; i++) {
          var x = arguments[i];
          if (x != null && x !== "" && isFinite(Number(x))) return Number(x);
        }
        return null;
      };
      var weightG = pickNum(p && p.weightG, resp.weightG, d && d.weightG, src && src.weightG);
      var lengthCm = pickNum(p && p.lengthCm, d && d.lengthCm, d && d.length);
      var widthCm = pickNum(p && p.widthCm, d && d.widthCm, d && d.width);
      var heightCm = pickNum(p && p.heightCm, d && d.heightCm, d && d.height);
      if (weightG == null && lengthCm == null && widthCm == null && heightCm == null) return null;
      return { weightG, lengthCm, widthCm, heightCm };
    }
    function dimsWithProductFallback(s, resp) {
      var d = dimsOfSku(s);
      var p = dimsOfSku(extractProductPackaging(resp));
      if (d.weightG == null) d.weightG = p.weightG;
      if (d.lengthCm == null) d.lengthCm = p.lengthCm;
      if (d.widthCm == null) d.widthCm = p.widthCm;
      if (d.heightCm == null) d.heightCm = p.heightCm;
      if (!d.dimsSource && (p.weightG != null || p.lengthCm != null)) d.dimsSource = "product-pack-info";
      return d;
    }
    function pickSpecOf(resp, cand) {
      var skus = resp && Array.isArray(resp.skus) ? resp.skus.filter(function(s) {
        return s && (s.name || s.price != null);
      }) : [];
      if (!skus.length) {
        return Object.assign({
          name: resp && resp.title || cand && cand.title || "",
          image: resp && resp.mainImage || cand && cand.imageUrl || "",
          price: resp && resp.price,
          auto: false,
          noSpec: true
        }, dimsWithProductFallback(null, resp));
      }
      if (skus.length === 1) {
        return Object.assign({ skuId: skus[0].skuId || null, specId: skus[0].specId || null, name: skus[0].name || "", image: skus[0].image || resp && resp.mainImage, price: skus[0].price, auto: true }, dimsWithProductFallback(skus[0], resp));
      }
      var h = specTokensOf(state.item, cand);
      var best = null;
      var bestScore = 0;
      skus.forEach(function(s) {
        var hay = String(s.name || "");
        var sc = 0;
        h.num.forEach(function(nu) {
          if (nu && hay.indexOf(nu) !== -1) sc += 3;
        });
        h.txt.forEach(function(t) {
          if (t && hay.indexOf(t) !== -1) sc += 1;
        });
        if (sc > bestScore) {
          bestScore = sc;
          best = s;
        }
      });
      var pick = best || skus[0];
      return Object.assign({
        skuId: pick.skuId || null,
        specId: pick.specId || null,
        name: pick.name || "",
        image: pick.image || resp && resp.mainImage,
        price: pick.price,
        auto: !!bestScore
      }, dimsWithProductFallback(pick, resp));
    }
    function cleanSpecName(name) {
      var s = String(name == null ? "" : name).trim();
      if (!s) return "";
      var parts = s.split(/\s+/);
      var keep = [];
      var started = false;
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        var isCode = /^[0-9A-Z\-]+$/.test(p) && /\d/.test(p);
        if (!started && isCode) continue;
        if (/[\u4e00-\u9fa5]/.test(p)) started = true;
        keep.push(p);
      }
      var out = keep.join(" ").trim();
      return out || s;
    }
    function fmtPackDims(g, l, w, ht) {
      var parts = [];
      if (g != null && Number(g) > 0) parts.push(r2(Number(g)) + "g");
      var nums = [l, w, ht].map(function(x) {
        return x != null && Number(x) > 0 ? Number(x) : null;
      });
      var hasAny = nums.some(function(x) {
        return x != null;
      });
      if (hasAny) parts.push(nums.map(function(x) {
        return x != null ? r2(x) : "--";
      }).join("\xD7") + "cm");
      return parts.join(" \xB7 ");
    }
    function srcVerifyHtml(pickedIdx) {
      var v = state.sourceVerify;
      if (!v) return "";
      if (v.state === "loading") {
        return '<div class="zl-src-veri"><div class="bd"><div class="k">' + (v.manualUrl ? "\u6B63\u5728\u89E3\u6790 1688 \u94FE\u63A5\u2026" : "\u81EA\u52A8\u6838\u5BF9\u4E2D\u2026") + '</div><div class="r">' + (v.manualUrl ? "\u6B63\u5728\u91C7\u96C6\u8BE5\u94FE\u63A5\u7684\u5168\u90E8\u89C4\u683C\u3001\u4EF7\u683C\u3001\u8FD0\u8D39\u4E0E\u4EF6\u91CD" : "\u6B63\u5728\u6253\u5F00 1688 \u5546\u54C1\u9875\uFF0C\u6838\u5BF9\u8BE5\u89C4\u683C\u7684\u89C4\u683C\u56FE\u3001\u552E\u4EF7\u4E0E\u8FD0\u8D39") + "</div></div></div>";
      }
      if (v.state === "fail") {
        return '<div class="zl-src-veri" style="border-color:#f7ddb8;background:linear-gradient(180deg,#fffaf2,#fff7ea)"><div class="bd"><div class="k" style="color:#b45309">' + (v.manualUrl ? "\u94FE\u63A5\u89E3\u6790\u672A\u5B8C\u6210" : "\u81EA\u52A8\u6838\u5BF9\u672A\u5B8C\u6210") + '</div><div class="r">' + esc(v.error || "1688 \u8BE6\u60C5\u9875\u672A\u8FD4\u56DE\u89C4\u683C\u6570\u636E") + "\uFF08\u70B9\u8D27\u6E90\u56FE\u53EF\u6253\u5F00\u539F\u9875\u4EBA\u5DE5\u6838\u5BF9\uFF09</div></div></div>";
      }
      var skus = Array.isArray(v.skus) ? v.skus : [];
      var fr = v.freight;
      var frtTxt = "";
      if (fr && (fr.free || fr.freeDeliverFee)) frtTxt = '<span class="zl-src-frt free">\u5305\u90AE</span>';
      else if (fr && fr.cost != null && isFinite(Number(fr.cost))) frtTxt = '<span class="zl-src-frt paid">\u8FD0\u8D39 \xA5' + esc(String(Math.round(Number(fr.cost) * 100) / 100)) + "</span>";
      else if (fr && fr.template) frtTxt = '<span class="zl-src-frt unknown" title="1688 \u8FD0\u8D39\u6A21\u677F\uFF1A' + esc(fr.template) + '">\u6309\u6A21\u677F\u8BA1\u8D39</span>';
      var h = '<div class="zl-src-veri">';
      if (v.specImage) {
        h += '<div class="zl-spec-main" data-act="zoom-image" data-zoom-src="' + esc(v.specImage) + '" title="\u60AC\u505C\u770B\u5927\u56FE\uFF0C\u70B9\u51FB\u653E\u5927\uFF1B\u4E0E\u4E0A\u65B9 OZON \u4E3B\u56FE\u6BD4\u5BF9"><img src="' + esc(v.specImage) + '" alt="\u89C4\u683C\u56FE" referrerpolicy="no-referrer"></div>';
      }
      var cleanName = cleanSpecName(v.specName);
      var veriHead = v.manualUrl ? "\u5DF2\u89E3\u6790\u624B\u52A8\u94FE\u63A5 \xB7 \u70B9\u4E0B\u65B9\u89C4\u683C\u81EA\u52A8\u767B\u8BB0" : v.manual ? "\u5DF2\u5339\u914D\u89C4\u683C \xB7 \u5F53\u524D\u6240\u9009\u8D27\u6E90" : v.auto ? "\u5DF2\u81EA\u52A8\u6838\u5BF9 \xB7 \u6700\u9AD8\u5206\u8D27\u6E90" : "\u5DF2\u8BFB\u53D6\u89C4\u683C \xB7 \u6700\u9AD8\u5206\u8D27\u6E90";
      var idVal = v.specId || v.skuId || "";
      var idBadge = idVal ? '<span class="zl-spec-id-tag" title="\u89C4\u683C\u552F\u4E00ID\uFF1A' + esc(idVal) + '">' + (v.specId ? "specId " : "skuId ") + esc(String(idVal).slice(0, 10)) + "</span>" : "";
      h += '<div class="bd"><div class="k">' + veriHead + idBadge + "</div>";
      h += '<div class="n" title="' + esc(v.specName || "") + '">' + esc(cleanName || "\uFF08\u8BE5\u8D27\u6E90\u53EA\u6709\u5355\u4E00\u89C4\u683C\uFF09") + "</div>";
      h += '<div class="r"><span style="font-size:10px;color:#64748b">\u8BE5\u89C4\u683C\u552E\u4EF7</span><b>\xA5' + esc(String(v.price != null ? v.price : "--")) + "</b>" + frtTxt;
      if (v.shipFrom) h += "<span>" + esc(v.shipFrom) + "</span>";
      h += "</div>";
      var srcDims = fmtPackDims(v.weightG, v.lengthCm, v.widthCm, v.heightCm);
      if (!srcDims && v.packaging) srcDims = fmtPackDims(v.packaging.weightG, v.packaging.lengthCm, v.packaging.widthCm, v.packaging.heightCm);
      var ozDims = fmtPackDims(n(state.form.weightG), n(state.form.lengthCm), n(state.form.widthCm), n(state.form.heightCm));
      if (srcDims || ozDims) {
        h += '<div class="zl-dims-cmp">';
        h += '<div class="row src"><span class="tag">\u8D27\u6E90\u5305\u88C5</span><span class="val">' + (srcDims ? esc(srcDims) : '<span class="miss">1688 \u672A\u8FD4\u56DE\u8BE5\u89C4\u683C\u7684\u4EF6\u91CD\u5C3A</span>') + "</span>" + (srcDims && v.dimsSource ? '<span class="dsrc" title="\u4EF6\u91CD\u5C3A\u6765\u6E90">' + esc(String(v.dimsSource).replace(/^dom-/, "").replace(/-/g, " ")) + "</span>" : "");
        h += "</div>";
        h += '<div class="row oz"><span class="tag">OZON \u73B0\u503C</span><span class="val">' + (ozDims ? esc(ozDims) : '<span class="miss">\u672A\u586B</span>') + "</span>";
        if (srcDims) h += '<button type="button" class="zl-dims-fill" data-act="apply-src-dims" title="\u628A\u8D27\u6E90\u5305\u88C5\u91CD\u91CF/\u5C3A\u5BF8\u586B\u8FDB\u5DE6\u4FA7\u91CD\u91CF\u4E0E\u957F\u5BBD\u9AD8\uFF08\u8FD0\u8D39\u6309\u65B0\u503C\u91CD\u7B97\uFF09">\u586B\u5165</button>';
        h += "</div></div>";
      }
      if (skus.length > 1) {
        var LIM = state.specsExpanded ? skus.length : Math.min(12, skus.length);
        h += '<div class="shs">';
        for (var si = 0; si < LIM; si++) {
          var s = skus[si] || {};
          var sName = cleanSpecName(s.name);
          var isOn = v.specId && s.specId && s.specId === v.specId || v.skuId && s.skuId && s.skuId === v.skuId || s.name === v.specName || sName && sName === cleanName;
          var sDims = fmtPackDims(s.weightG, s.lengthCm, s.widthCm, s.heightCm);
          h += '<button type="button" class="spec-cell' + (isOn ? " on" : "") + '" data-act="pick-spec" data-sidx="' + si + '" title="' + esc(s.name || "") + (s.price != null ? "\u3000\xA5" + s.price : "") + (sDims ? "\u3000\u5305\u88C5 " + sDims : "") + '\uFF08\u70B9\u51FB\u5207\u6362\u8BE5\u89C4\u683C\uFF09">';
          if (s.image) {
            h += '<img src="' + esc(s.image) + '" alt="' + esc(sName) + '" referrerpolicy="no-referrer" data-act="zoom-image" data-zoom-src="' + esc(s.image) + '" data-sidx="' + si + '" title="\u60AC\u505C\u770B\u5927\u56FE\uFF0C\u70B9\u51FB\u653E\u5927">';
          } else {
            h += '<span style="width:100%;height:52px;border-radius:5px;background:#e2e8f0;display:block"></span>';
          }
          h += '<span class="nm">' + esc(sName || "\u2014") + "</span>";
          if (s.price != null) h += '<span class="pr">\xA5' + esc(String(s.price)) + "</span>";
          h += "</button>";
        }
        if (skus.length > LIM) {
          h += '<button type="button" class="spec-more" data-act="toggle-specs">\u5C55\u5F00\u5168\u90E8 ' + skus.length + " \u4E2A\u89C4\u683C\uFF08\u5F53\u524D\u663E\u793A " + LIM + "\uFF09</button>";
        } else if (state.specsExpanded && skus.length > 12) {
          h += '<button type="button" class="spec-more" data-act="toggle-specs">\u6536\u8D77\u89C4\u683C\uFF08\u4EC5\u770B\u524D 12 \u4E2A\uFF09</button>';
        }
        h += "</div>";
      }
      h += "</div></div>";
      return h;
    }
    function verifyTopSource() {
      if (srcVerify.userPicked) return;
      var cand = sortedSourceCandidates()[0];
      if (!cand) return;
      var url = detailUrlOf(cand);
      if (!url) return;
      var key = String(cand.offerId || url);
      if (srcVerify.inFlight || srcVerify.done && srcVerify.key === key) return;
      srcVerify.key = key;
      srcVerify.inFlight = true;
      srcVerify.done = false;
      state.sourceVerify = { state: "loading" };
      render();
      var settled = false;
      var timer = setTimeout(function() {
        if (settled || srcVerify.key !== key) return;
        settled = true;
        srcVerify.inFlight = false;
        srcVerify.done = true;
        state.sourceVerify = { state: "fail", error: "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u8D85\u65F6\uFF08\u53EF\u80FD\u672A\u767B\u5F55 1688 \u6216\u9875\u9762\u98CE\u63A7\uFF09" };
        render();
      }, DETAIL_PROBE_TIMEOUT_MS);
      try {
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
          throw new Error("\u6269\u5C55\u6D88\u606F\u901A\u9053\u4E0D\u53EF\u7528");
        }
        chrome.runtime.sendMessage({ type: "ZL_OZON_SOURCE_DETAIL", payload: { url } }, function(resp) {
          if (settled || srcVerify.key !== key) return;
          settled = true;
          clearTimeout(timer);
          srcVerify.inFlight = false;
          srcVerify.done = true;
          var le = chrome.runtime && chrome.runtime.lastError;
          if (le || !resp || resp.ok === false) {
            state.sourceVerify = { state: "fail", error: le && le.message || resp && resp.error || "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u5931\u8D25" };
            render();
            return;
          }
          var pick = pickSpecOf(resp, cand);
          state.sourceVerify = {
            state: "ok",
            auto: pick.auto,
            offerKey: key,
            offerId: cand.offerId ? String(cand.offerId) : "",
            sourceUrl: url,
            title: resp.title || cand.title || "",
            specId: pick.specId || null,
            skuId: pick.skuId || null,
            specName: pick.name,
            specImage: pick.image,
            price: pick.price != null ? pick.price : cand.price,
            freight: resp.freight || null,
            skus: resp.skus || [],
            shipFrom: resp.shipFrom || cand.shipFrom || "",
            // 2026-12-12：自动匹配路径补传规格级/商品级件重尺（此前漏传导致「未返回件重尺」）
            weightG: pick.weightG,
            lengthCm: pick.lengthCm,
            widthCm: pick.widthCm,
            heightCm: pick.heightCm,
            dimsSource: pick.dimsSource || null,
            packaging: extractProductPackaging(resp),
            videoUrl: String(resp.videoUrl || resp.source && resp.source.videoUrl || "").trim(),
            hasVideo: Boolean(resp.hasVideo || resp.videoUrl || resp.source && (resp.source.hasVideo || resp.source.videoUrl))
          };
          cand.spec = { name: pick.name, image: pick.image, price: pick.price };
          if (pick.image) cand.specImage = pick.image;
          if (resp.freight) cand.freight = resp.freight;
          if (!resp.freight || resp.freight.free || resp.freight.cost != null) {
            fillPurchaseCost(pick.price != null ? pick.price : cand.price, cand, null, false);
            recompute();
          }
          render();
        });
      } catch (e) {
        clearTimeout(timer);
        srcVerify.inFlight = false;
        srcVerify.done = true;
        state.sourceVerify = { state: "fail", error: String(e && e.message || e) };
        render();
      }
    }
    function candidateOfferKey(cand) {
      if (!cand) return "";
      return String(cand.offerId || detailUrlOf(cand) || cand.url || "");
    }
    function candidateByOfferKey(key) {
      if (!key) return null;
      var list = state.sourceCandidates || [];
      for (var i = 0; i < list.length; i++) {
        if (candidateOfferKey(list[i]) === String(key)) return list[i];
      }
      return null;
    }
    function normalizeDetailSpecs(resp) {
      var raw = [];
      if (resp && Array.isArray(resp.specs)) raw = resp.specs;
      else if (resp && Array.isArray(resp.skus)) raw = resp.skus;
      return raw.filter(function(s) {
        return s && (s.name || s.price != null || s.image || s.imageUrl);
      }).map(function(s) {
        var d = s.dims && typeof s.dims === "object" ? s.dims : {};
        return {
          skuId: s.skuId != null ? String(s.skuId) : null,
          specId: s.specId != null && s.specId !== "" ? String(s.specId) : null,
          name: String(s.name || ""),
          price: s.price != null && isFinite(Number(s.price)) ? Number(s.price) : null,
          image: s.image || s.imageUrl || "",
          weightG: s.weightG != null ? s.weightG : d.weightG,
          lengthCm: s.lengthCm != null ? s.lengthCm : d.lengthCm != null ? d.lengthCm : d.length,
          widthCm: s.widthCm != null ? s.widthCm : d.widthCm != null ? d.widthCm : d.width,
          heightCm: s.heightCm != null ? s.heightCm : d.heightCm != null ? d.heightCm : d.height,
          dimsSource: s.dimsSource || null,
          specMatchScore: s.specMatchScore != null ? Number(s.specMatchScore) : null
        };
      });
    }
    function freightFromDetail(resp) {
      if (!resp) return null;
      if (resp.freight && typeof resp.freight === "object") return resp.freight;
      if (resp.freightCny != null && isFinite(Number(resp.freightCny))) {
        var c = Number(resp.freightCny);
        return { free: c === 0 && resp.freeDeliverFee === true, cost: c };
      }
      return null;
    }
    function pickVisualSpec(resp, cand, skus) {
      var rec = resp && resp.recommendedSpec;
      if (rec && rec.auto !== false) {
        var target = rec.sku != null ? rec.sku : rec;
        var tId = target && typeof target === "object" && target.skuId != null ? String(target.skuId) : "";
        var tName = target && typeof target === "object" ? String(target.name || "").trim() : String(target || "").trim();
        for (var i = 0; i < skus.length; i++) {
          var s = skus[i];
          if (tId && s.skuId === tId || tName && s.name === tName) {
            return { sku: s, auto: true, visual: s.specMatchScore };
          }
        }
      }
      var best = null;
      var bestScore = -1;
      for (var j = 0; j < skus.length; j++) {
        var sc = skus[j].specMatchScore;
        if (sc != null && isFinite(sc) && sc > bestScore) {
          bestScore = sc;
          best = skus[j];
        }
      }
      if (best) return { sku: best, auto: true, visual: bestScore };
      var fallback = pickSpecOf({ skus, title: resp && resp.title, mainImage: resp && (resp.mainImage || resp.imageUrl) }, cand);
      var hit = null;
      for (var k = 0; k < skus.length; k++) {
        if (skus[k].name === fallback.name) {
          hit = skus[k];
          break;
        }
      }
      return { sku: hit || skus[0] || fallback, auto: !!fallback.auto, visual: null };
    }
    function matchCandidateSpec(idx) {
      var cand = sortedSourceCandidates()[idx];
      if (!cand) return;
      var url = detailUrlOf(cand);
      if (!url) {
        state.banner = { ok: false, text: "\u8BE5\u5019\u9009\u6CA1\u6709 1688 \u94FE\u63A5\uFF0C\u65E0\u6CD5\u5339\u914D\u89C4\u683C" };
        render();
        return;
      }
      var key = candidateOfferKey(cand);
      srcVerify.userPicked = true;
      srcVerify.key = key;
      srcVerify.inFlight = true;
      srcVerify.done = false;
      cand.specMatching = true;
      if (cand.price > 0) {
        fillPurchaseCost(cand.price, cand, null, true);
        if (cand.url) state.form.purchaseUrl = cand.url;
        else if (cand.offerId) state.form.purchaseUrl = "https://detail.1688.com/offer/" + cand.offerId + ".html";
        if (cand.shipFrom && !state.form.shipFromManual) state.form.shipFrom = cand.shipFrom;
        applyTargetProfitPricing(true);
      }
      state.sourceVerify = { state: "loading", manual: true, offerKey: key };
      state.banner = { ok: true, text: "\u6B63\u5728\u6253\u5F00\u8BE5\u8D27\u6E90\u7684 1688 \u9875\uFF0C\u6309\u89C4\u683C\u56FE\u5339\u914D\u5E76\u8BFB\u53D6\u8FD0\u8D39\u2026" };
      render();
      var item = state.item || {};
      var targetImageUrl = autoSourceImageOf(item);
      var targetTitle = String(item.originalTitle || item.title || "");
      var settled = false;
      var timer = setTimeout(function() {
        if (settled || srcVerify.key !== key) return;
        settled = true;
        srcVerify.inFlight = false;
        srcVerify.done = true;
        cand.specMatching = false;
        state.sourceVerify = { state: "fail", manual: true, offerKey: key, error: "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u8D85\u65F6\uFF08\u53EF\u80FD\u672A\u767B\u5F55 1688 \u6216\u9875\u9762\u98CE\u63A7\uFF09" };
        render();
      }, DETAIL_PROBE_TIMEOUT_MS);
      try {
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
          throw new Error("\u6269\u5C55\u6D88\u606F\u901A\u9053\u4E0D\u53EF\u7528");
        }
        chrome.runtime.sendMessage({
          type: "ZL_SOURCE_DETAIL",
          payload: {
            url,
            offerId: cand.offerId ? String(cand.offerId) : void 0,
            sku: item.sku || item.sourceId ? String(item.sku || item.sourceId) : void 0,
            targetImageUrl: targetImageUrl || void 0,
            targetTitle: targetTitle || void 0
          }
        }, function(resp) {
          if (settled || srcVerify.key !== key) return;
          settled = true;
          clearTimeout(timer);
          srcVerify.inFlight = false;
          srcVerify.done = true;
          cand.specMatching = false;
          var le = chrome.runtime && chrome.runtime.lastError;
          if (le || !resp || resp.ok === false) {
            state.sourceVerify = {
              state: "fail",
              manual: true,
              offerKey: key,
              error: le && le.message || resp && resp.error || "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u5931\u8D25"
            };
            render();
            return;
          }
          var skus = normalizeDetailSpecs(resp);
          var picked = pickVisualSpec(resp, cand, skus);
          var sku = picked.sku || {};
          var freight = freightFromDetail(resp);
          if (freight) cand.freight = freight;
          var dims = dimsWithProductFallback(sku, resp);
          state.sourceVerify = {
            state: "ok",
            manual: true,
            auto: picked.auto,
            offerKey: key,
            offerId: cand.offerId ? String(cand.offerId) : "",
            sourceUrl: url,
            title: resp.title || cand.title || "",
            specId: sku.specId || null,
            skuId: sku.skuId || null,
            specName: sku.name || "",
            specImage: sku.image || resp.mainImage || resp.imageUrl || cand.imageUrl || "",
            price: sku.price != null ? sku.price : resp.priceCny != null ? resp.priceCny : cand.price,
            freight,
            skus,
            shipFrom: resp.shipFrom || cand.shipFrom || "",
            weightG: dims.weightG,
            lengthCm: dims.lengthCm,
            widthCm: dims.widthCm,
            heightCm: dims.heightCm,
            dimsSource: dims.dimsSource,
            packaging: extractProductPackaging(resp),
            videoUrl: String(resp.videoUrl || resp.source && resp.source.videoUrl || "").trim(),
            hasVideo: Boolean(resp.hasVideo || resp.videoUrl || resp.source && (resp.source.hasVideo || resp.source.videoUrl))
          };
          cand.spec = { name: state.sourceVerify.specName, image: state.sourceVerify.specImage, price: state.sourceVerify.price, specId: state.sourceVerify.specId, skuId: state.sourceVerify.skuId };
          if (state.sourceVerify.specImage) cand.specImage = state.sourceVerify.specImage;
          var specPrice = state.sourceVerify.price != null ? state.sourceVerify.price : cand.price;
          fillPurchaseCost(specPrice, cand, null, true);
          recompute();
          var frt = candFreightInfo(cand);
          var scoreTxt = picked.visual != null && isFinite(picked.visual) ? "\uFF0C\u89C4\u683C\u56FE\u5339\u914D " + Math.round(picked.visual) + "%" : "";
          state.banner = {
            ok: true,
            text: "\u5DF2\u5339\u914D\u8BE5\u8D27\u6E90\u89C4\u683C\u300C" + (cleanSpecName(state.sourceVerify.specName) || "\u9ED8\u8BA4") + "\u300D" + scoreTxt + (frt ? "\uFF0C" + frt.text : "\uFF0C\u8FD0\u8D39\u672A\u8FD4\u56DE")
          };
          render();
        });
      } catch (e) {
        clearTimeout(timer);
        srcVerify.inFlight = false;
        srcVerify.done = true;
        cand.specMatching = false;
        state.sourceVerify = { state: "fail", manual: true, offerKey: key, error: String(e && e.message || e) };
        render();
      }
    }
    function syncSelectedSourceToCenter(vv) { /* open-source: no candidate-pool / cloud sync */ }
    function parseManualSourceUrl() {
      var root = ensureRoot();
      var urlEl = root.querySelector('[data-f="purchaseUrl"]');
      var raw = String(urlEl && urlEl.value || state.form.purchaseUrl || "").trim();
      if (raw && C() && C().parsePurchaseInput) {
        var parsed = C().parsePurchaseInput(raw);
        if (parsed && parsed.url) {
          raw = parsed.url;
          state.form.purchaseUrl = raw;
          if (urlEl) urlEl.value = raw;
        }
      }
      if (!raw || !/^https?:\/\//i.test(raw) || !/1688\.com\//i.test(raw)) {
        state.banner = { ok: false, text: "\u8BF7\u5148\u5728\u300C\u91C7\u8D2D\u94FE\u63A5\u300D\u4E2D\u8F93\u5165\u6709\u6548\u7684 1688 \u5546\u54C1\u94FE\u63A5\uFF0C\u518D\u70B9\u51FB\u300C\u89E3\u6790\u300D" };
        render();
        var pIn = ensureRoot().querySelector('[data-f="purchaseUrl"]');
        if (pIn) pIn.focus();
        return;
      }
      var offerId = (raw.match(/offer\/(\d{6,16})/i) || [])[1] || "";
      var key = "manual:" + (offerId || raw);
      srcVerify.userPicked = true;
      srcVerify.key = key;
      srcVerify.inFlight = true;
      srcVerify.done = false;
      state.specsExpanded = false;
      state.sourceVerify = { state: "loading", manual: true, manualUrl: true, offerKey: key, offerId, sourceUrl: raw };
      state.banner = { ok: true, kind: "source-loading", text: "\u6B63\u5728\u89E3\u6790\u8BE5 1688 \u94FE\u63A5\u7684\u89C4\u683C\u3001\u4EF7\u683C\u3001\u8FD0\u8D39\u4E0E\u4EF6\u91CD\u2026" };
      render();
      var item = state.item || {};
      var targetImageUrl = autoSourceImageOf(item);
      var targetTitle = String(item.originalTitle || item.title || "");
      var settled = false;
      var timer = setTimeout(function() {
        if (settled || srcVerify.key !== key) return;
        settled = true;
        srcVerify.inFlight = false;
        srcVerify.done = true;
        state.sourceVerify = { state: "fail", manual: true, manualUrl: true, offerKey: key, offerId, sourceUrl: raw, error: "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u8D85\u65F6\uFF08\u53EF\u80FD\u672A\u767B\u5F55 1688 \u6216\u9875\u9762\u98CE\u63A7\uFF09" };
        render();
      }, DETAIL_PROBE_TIMEOUT_MS);
      try {
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
          throw new Error("\u6269\u5C55\u6D88\u606F\u901A\u9053\u4E0D\u53EF\u7528");
        }
        chrome.runtime.sendMessage({
          type: "ZL_SOURCE_DETAIL",
          payload: {
            url: raw,
            offerId: offerId || void 0,
            sku: currentSku() || void 0,
            targetImageUrl: targetImageUrl || void 0,
            targetTitle: targetTitle || void 0
          }
        }, function(resp) {
          if (settled || srcVerify.key !== key) return;
          settled = true;
          clearTimeout(timer);
          srcVerify.inFlight = false;
          srcVerify.done = true;
          var le = chrome.runtime && chrome.runtime.lastError;
          if (le || !resp || resp.ok === false) {
            state.sourceVerify = {
              state: "fail",
              manual: true,
              manualUrl: true,
              offerKey: key,
              offerId,
              sourceUrl: raw,
              error: le && le.message || resp && resp.error || "1688 \u8BE6\u60C5\u9875\u8BFB\u53D6\u5931\u8D25"
            };
            render();
            return;
          }
          var skus = normalizeDetailSpecs(resp);
          var freight = freightFromDetail(resp);
          var effUrl = resp.sourceUrl || raw;
          var effOfferId = String(resp.offerId || offerId || "").trim();
          var picked = pickVisualSpec(resp, { url: effUrl, offerId: effOfferId, price: resp.priceCny != null ? resp.priceCny : resp.price }, skus);
          var sku = picked.sku || {};
          var dims = dimsWithProductFallback(sku, resp);
          var specPrice = sku.price != null ? sku.price : resp.priceCny != null ? resp.priceCny : resp.price != null ? resp.price : resp.source && resp.source.priceCny != null ? resp.source.priceCny : null;
          state.sourceVerify = {
            state: "ok",
            manual: true,
            manualUrl: true,
            auto: false,
            offerKey: key,
            offerId: effOfferId,
            sourceUrl: effUrl,
            title: resp.title || "",
            specId: sku.specId || null,
            skuId: sku.skuId || null,
            specName: sku.name || "",
            specImage: sku.image || resp.mainImage || resp.imageUrl || "",
            price: specPrice,
            freight,
            skus,
            shipFrom: resp.shipFrom || "",
            weightG: dims.weightG,
            lengthCm: dims.lengthCm,
            widthCm: dims.widthCm,
            heightCm: dims.heightCm,
            dimsSource: dims.dimsSource,
            packaging: extractProductPackaging(resp),
            videoUrl: String(resp.videoUrl || resp.source && resp.source.videoUrl || "").trim(),
            hasVideo: Boolean(resp.hasVideo || resp.videoUrl || resp.source && (resp.source.hasVideo || resp.source.videoUrl))
          };
          state.form.purchaseUrl = effUrl;
          if (resp.shipFrom) {
            state.form.shipFrom = resp.shipFrom;
            syncWarehouseOnOriginChange(resp.shipFrom);
          }
          if (specPrice != null && specPrice > 0) {
            fillPurchaseCost(specPrice, { freight }, null, true);
            recompute();
          }
          if (skus.length <= 1) {
            syncSelectedSourceToCenter(state.sourceVerify);
          }
          scheduleSnapshotSave();
          var frtTxt = freight ? freight.free ? "\u5305\u90AE" : freight.cost != null ? "\u8FD0\u8D39 \xA5" + freight.cost : "\u6309\u6A21\u677F\u8BA1\u8D39" : "\u8FD0\u8D39\u672A\u8FD4\u56DE";
          state.banner = {
            ok: true,
            kind: "cache",
            text: skus.length > 1 ? "\u5DF2\u89E3\u6790\u8BE5 1688 \u94FE\u63A5\uFF08\u5171 " + skus.length + " \u4E2A\u89C4\u683C\uFF0C" + frtTxt + "\uFF09\uFF0C\u8BF7\u70B9\u51FB\u4E0B\u65B9\u5177\u4F53\u89C4\u683C\u5B8C\u6210\u767B\u8BB0" : "\u5DF2\u89E3\u6790\u5E76\u767B\u8BB0\u8BE5 1688 \u94FE\u63A5\u89C4\u683C\u300C" + (cleanSpecName(sku.name) || "\u9ED8\u8BA4") + "\u300D" + (specPrice != null ? " \xB7 \xA5" + specPrice : "") + " \xB7 " + frtTxt
          };
          render();
        });
      } catch (e) {
        clearTimeout(timer);
        srcVerify.inFlight = false;
        srcVerify.done = true;
        state.sourceVerify = { state: "fail", manual: true, manualUrl: true, offerKey: key, offerId, sourceUrl: raw, error: String(e && e.message || e) };
        render();
      }
    }
    function queryCandidateFreight(idx) {
      var cand = sortedSourceCandidates()[idx];
      if (!cand || cand.freightLoading) return;
      var url = cand.url || (cand.offerId ? "https://detail.1688.com/offer/" + cand.offerId + ".html" : "");
      if (!url) {
        state.banner = { ok: false, text: "\u8BE5\u5019\u9009\u6CA1\u6709 1688 \u94FE\u63A5\uFF0C\u65E0\u6CD5\u67E5\u8FD0\u8D39" };
        render();
        return;
      }
      cand.freightLoading = true;
      cand.freightError = "";
      render();
      try {
        if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
          throw new Error("\u6269\u5C55\u6D88\u606F\u901A\u9053\u4E0D\u53EF\u7528");
        }
        chrome.runtime.sendMessage({ type: "ZL_OZON_SOURCE_FREIGHT", payload: { url } }, function(resp) {
          var le = chrome.runtime && chrome.runtime.lastError;
          cand.freightLoading = false;
          if (le || !resp || resp.ok === false) {
            cand.freightError = le && le.message || resp && resp.error || "\u67E5\u8FD0\u8D39\u5931\u8D25";
          } else if (resp.freight) {
            cand.freight = resp.freight;
            fillPurchaseCost(cand.price, cand, "\u5DF2\u6838\u5BF9\u8BE5\u8D27\u6E90\u8FD0\u8D39", true);
            recompute();
          } else {
            cand.freightError = "\u67E5\u8FD0\u8D39\u5931\u8D25";
          }
          render();
          if (cand.freightError) {
            state.banner = { ok: false, text: "\u67E5\u8FD0\u8D39\u5931\u8D25\uFF1A" + cand.freightError };
            render();
          }
        });
      } catch (e) {
        cand.freightLoading = false;
        state.banner = { ok: false, text: "\u67E5\u8FD0\u8D39\u5931\u8D25\uFF1A" + String(e && e.message || e) };
        render();
      }
    }
    function inspectSellerDelivery(sellerOrText) {
      var s = sellerOrText && typeof sellerOrText === "object" ? sellerOrText : null;
      var raw = s ? String(s.deliveryRaw || s.delivery || "") : String(sellerOrText || "");
      var core = C();
      var info = core && core.parseDeliveryInfo ? core.parseDeliveryInfo(raw) : {
        label: core && core.deliveryLabel ? core.deliveryLabel(raw) : raw,
        days: null,
        shipDays: null,
        isLocalBySpeed: false,
        isLocalWarehouse: false,
        speedTier: "",
        reason: ""
      };
      var isRussianSeller = Boolean(s && (s.isRussianLocal === true || s.sellerCountry === "RU" || /俄罗斯|本土/i.test(String(s.region || ""))));
      var isLocal = Boolean(info.isLocalBySpeed || info.isLocalWarehouse || isRussianSeller);
      var isHot = Boolean(info.speedTier === "rush" || isRussianSeller || info.isLocalWarehouse);
      var reasons = [];
      if (isRussianSeller) reasons.push("\u4FC4\u7F57\u65AF\u672C\u571F\u5E97");
      if (info.isLocalWarehouse) reasons.push("\u4FC4\u7F57\u65AF\u672C\u571F\u4ED3 FBO");
      if (info.shipDays != null && info.shipDays <= 3) reasons.push(info.shipDays + "\u5929\u5185\u53D1\u8D27\uFF08\u5224\u5B9A\u672C\u571F\u53D1\u8D27\uFF09");
      else if (info.days != null && info.days <= 3) reasons.push("\u7EA6" + info.days + "\u5929\u9001\u8FBE\uFF083\u5929\u5185\u9001\u8FBE\uFF0C\u5224\u5B9A\u672C\u571F\u53D1\u8D27\uFF09");
      else if (info.days != null && info.days <= 7) reasons.push("\u7EA6" + info.days + "\u5929\u9001\u8FBE\uFF087\u5929\u5185\u9001\u8FBE\uFF0C\u5224\u5B9A\u672C\u571F\u53D1\u8D27\uFF09");
      return {
        info,
        isRussianSeller,
        isLocal,
        isHot,
        tip: reasons.join(" \xB7 ") || "\u672C\u571F\u53D1\u8D27"
      };
    }
    function highlightDelivery(sellerOrText) {
      var det = inspectSellerDelivery(sellerOrText);
      var info = det.info;
      var badge = det.isLocal ? '<span class="loc-tag' + (det.isHot ? " hot" : "") + '" title="' + esc(det.tip) + '">\u672C\u571F</span>' : "";
      if (!info.label) {
        return badge ? badge + '<span class="empty">\u2014</span>' : cell("");
      }
      var dateHtml = "";
      if (info.days != null && info.days >= 0 && info.days <= 3 && !/今天|明天|后天/.test(info.label)) {
        dateHtml = '<span class="rush">' + esc(info.label) + "</span>";
      } else if (info.shipDays != null && info.shipDays >= 0 && info.shipDays <= 3) {
        dateHtml = '<span class="rush">' + esc(info.label) + "</span>";
      } else {
        dateHtml = esc(info.label).replace(/今天|明天|后天/g, function(k) {
          return '<span class="rush">' + k + "</span>";
        });
      }
      var daysHtml = "";
      if (info.days != null && info.days >= 0 && !/今天|明天|后天|天内|天后/.test(info.label)) {
        daysHtml = '<span class="deliv-days' + (info.days <= 7 ? " fast" : "") + '">(' + info.days + "\u5929)</span>";
      }
      return badge + dateHtml + daysHtml;
    }
    function shelfDaysOf(rec) {
      if (rec && rec.days != null && isFinite(Number(rec.days))) return Math.round(Number(rec.days));
      var d = rec && rec.dateStr;
      if (!d) return null;
      var m = String(d).match(/(\d{4})-(\d{2})-(\d{2})/);
      if (!m) return null;
      var then = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      var now = /* @__PURE__ */ new Date();
      var today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
      var days = Math.floor((today - then) / 864e5);
      return days >= 0 ? days : null;
    }
    function openRankPopup() {
      var exist = document.getElementById(POPUP_ID);
      if (exist) exist.remove();
      var zold = document.getElementById(ZOOM_ID);
      if (zold) zold.remove();
      var follow = state.follow || { sellers: [], count: 0, minPrice: null, maxPrice: null };
      var sellers = (follow.sellers || []).slice();
      if (sellers.length && typeof sellers[0] === "string") {
        sellers = sellers.map(function(name) {
          return { name };
        });
      }
      var MAX_RANK_DISPLAY = 50;
      sellers = sortFollowSellers(sellers).slice(0, MAX_RANK_DISPLAY);
      if (C() && C().applyGrayCacheToSellers) C().applyGrayCacheToSellers(sellers);
      state.rankOpenAt = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
      var mySku = String(state.item && (state.item.sku || state.item.sourceId) || "");
      var count = Math.max(follow.count || 0, sellers.length);
      var greens = sellers.map(function(s) {
        return C() && C().sortPriceCny ? C().sortPriceCny(s) : s.greenCny != null ? s.greenCny : s.blackCny;
      }).filter(function(x) {
        return x != null;
      });
      var minP = greens.length ? Math.min.apply(null, greens) : follow.minPrice;
      var maxP = greens.length ? Math.max.apply(null, greens) : follow.maxPrice;
      var mask = document.createElement("div");
      mask.id = POPUP_ID;
      var rows = sellers.map(function(s, i) {
        var mine = mySku && String(s.sku) === mySku;
        var shop = absOzon(s.link, s.sellerId ? "/seller/" + s.sellerId + "/" : "");
        var pdp = absOzon(s.productLink, s.sku ? "/product/" + s.sku + "/" : "");
        var gTxt = s.greenCny != null ? money1(s.greenCny) : "\u2014";
        var yTxt = s.grayCny != null ? money1(s.grayCny) : "\u2014";
        var bTxt = s.blackCny != null ? money1(s.blackCny) : "\u2014";
        var beTxt = s.backendCny != null ? money1(s.backendCny) : "\u2014";
        var profitTxt = estimatedProfitText(s);
        var rateTxt = estimatedProfitRateText(s);
        var profitBand = profitBandOf(s);
        var priceAttr = ' data-green="' + esc(gTxt) + '" data-gray="' + esc(yTxt) + '" data-black="' + esc(bTxt) + '" data-backend="' + esc(beTxt) + '"';
        var avInner = s.logo ? '<img class="av" src="' + esc(s.logo) + '" data-full="' + esc(s.logo) + '"' + priceAttr + ">" : '<div class="av"></div>';
        if (shop && s.logo) avInner = '<a href="' + esc(shop) + '" target="_blank" rel="noopener noreferrer">' + avInner + "</a>";
        else if (shop && !s.logo) avInner = '<a href="' + esc(shop) + '" target="_blank" rel="noopener noreferrer"><div class="av"></div></a>';
        var coverImg = s.coverImage ? '<img class="cover" src="' + esc(s.coverImage) + '" data-full="' + esc(s.coverImage) + '"' + priceAttr + ">" : '<div class="cover empty"></div>';
        var rate = ratingHtml(s.rating, s.reviewsCount);
        var nameCell = s.name ? shop ? '<a class="nm" href="' + esc(shop) + '" target="_blank" rel="noopener noreferrer">' + esc(s.name) + "</a>" : esc(s.name) : cell(s.name);
        var skuCell = s.sku ? pdp ? '<a class="sku" href="' + esc(pdp) + '" target="_blank" rel="noopener noreferrer">' + esc(s.sku) + "</a>" : esc(s.sku) : cell(s.sku);
        var seeded = s.sku && state.followStats && state.followStats[s.sku] || null;
        var salesTxt = "\u2014";
        var daysN = shelfDaysOf(seeded);
        var shelfTxt = daysN != null ? String(daysN) : "\u2014";
        return '<tr class="' + (mine ? "me" : "") + '" data-sku="' + esc(s.sku || "") + '" data-idx="' + i + '"><td>' + avInner + '</td><td class="prod">' + coverImg + rate + '</td><td class="nmcell">' + nameCell + "</td><td>" + cell(s.region) + "</td><td>" + (i + 1) + '</td><td class="skucell">' + skuCell + '</td><td class="g">' + esc(gTxt) + '</td><td class="gray">' + esc(yTxt) + '</td><td class="b">' + esc(bTxt) + '</td><td class="bkend">' + esc(beTxt) + '</td><td class="eprofit' + (profitBand ? " " + tintClass(profitBand) : "") + '">' + esc(profitTxt) + '</td><td class="erate' + (profitBand ? " " + tintClass(profitBand) : "") + '">' + esc(rateTxt) + '</td><td class="deliv">' + highlightDelivery(s) + '</td><td class="sales' + (seeded && seeded.sales != null ? " has" : "") + '">' + esc(salesTxt) + '</td><td class="shelf' + (daysN != null ? " has" : "") + '">' + esc(shelfTxt) + '</td><td class="stat redeem">\u2014</td><td class="stat ctr">\u2014</td><td class="stat atc">\u2014</td><td class="stat cvo">\u2014</td></tr>';
      }).join("");
      if (!rows) {
        var emptyMsg = state.rankLoading ? "\u6B63\u5728\u62C9\u53D6\u5168\u90E8\u8DDF\u5356\u5356\u5BB6\u2026" : "\u6682\u65E0\u8DDF\u5356\u6570\u636E\u3002";
        rows = '<tr><td colspan="19" style="text-align:center;color:#8a94a0;padding:24px">' + emptyMsg + "</td></tr>";
      }
      var localCount = sellers.filter(function(s) {
        return inspectSellerDelivery(s).isLocal;
      }).length;
      mask.innerHTML = '<div class="box"><div class="hd"><div class="hd-l"><span class="t">\u8DDF\u5356\u6570\u91CF (' + count + (count > sellers.length && sellers.length > 0 ? "\uFF0C\u5DF2\u52A0\u8F7D\u524D " + sellers.length + " \u540D" : "") + ')</span><span class="m">\u6700\u9AD8\u7EFF\u6807\uFF1A<strong style="color:#001a34">' + (maxP != null ? Number(maxP).toFixed(1) + " \xA5" : "-") + '</strong></span><span class="m">\u6700\u4F4E\u7EFF\u6807\uFF1A<strong style="color:#22c55e">' + (minP != null ? Number(minP).toFixed(1) + " \xA5" : "-") + "</strong></span>" + (localCount > 0 ? '<span class="hd-loc">\u672C\u571F\u53D1\u8D27\uFF1A<strong>' + localCount + "</strong> \u5BB6</span>" : "") + '</div><div class="hd-r"><button type="button" class="spy" data-act="spy-competitors">\u900F\u89C6\u524D20\u540D\u6570\u636E</button><span class="x" data-act="close-popup">&times;</span></div></div><div class="prog"><div class="ptxt">\u5DF2\u5C55\u793A\u6309\u4EF7\u683C\u6392\u5E8F\u7684\u524D ' + sellers.length + " \u540D\uFF08\u5171 " + count + ' \u5BB6\uFF09\u3002\u70B9\u53F3\u4E0A\u89D2\u300C\u900F\u89C6\u524D20\u540D\u6570\u636E\u300D\u4EC5\u62C9\u53D6\u524D 20 \u540D\u52A8\u9500\u4E0E\u9500\u91CF\u3002</div><div class="bar"><i></i></div></div><div class="tbwrap"><table><thead><tr><th>\u5E97\u94FA\u5934\u50CF</th><th>\u5546\u54C1\u4FE1\u606F</th><th class="nm">\u5356\u5BB6\u540D\u79F0</th><th>\u5730\u533A</th><th>\u6392\u540D</th><th class="sku">SKU</th><th class="g">\u7EFF\u6807\u4EF7</th><th class="gray">\u7070\u6807\u4EF7</th><th class="b">\u9ED1\u6807\u4EF7</th><th class="bkend">\u9884\u4F30\u540E\u53F0\u4EF7</th><th class="eprofit">\u9884\u4F30\u5229\u6DA6\u7A7A\u95F4</th><th class="erate">\u9884\u4F30\u5229\u6DA6\u7387</th><th class="deliv">\u9884\u4F30\u9001\u8FBE\u65E5\u671F</th><th class="sales">\u6708\u9500\u91CF</th><th class="shelf">\u4E0A\u67B6\u5929\u6570</th><th class="stat">\u8BA4\u8D2D\u4EFD\u989D</th><th class="stat">\u70B9\u51FB\u7387</th><th class="stat">\u52A0\u8D2D\u7387</th><th class="stat">\u5C55\u793A\u4E0B\u5355\u7387</th></tr></thead><tbody>' + rows + "</tbody></table></div></div>";
      document.documentElement.appendChild(mask);
      if (state.followStats) {
        sellers.slice(0, 20).forEach(function(s) {
          if (s && s.sku && state.followStats[s.sku]) {
            var tr = mask.querySelector('tr[data-sku="' + cssEsc(String(s.sku)) + '"]');
            applyFollowStatCell(tr, state.followStats[s.sku]);
          }
        });
      }
      var tPaint = typeof performance !== "undefined" && performance.now ? performance.now() : Date.now();
      state.rankFirstPaintMs = Math.round(tPaint - (state.rankOpenAt || tPaint));
      var hideZoom = bindFollowHover(mask);
      mask.addEventListener("click", function(e) {
        var actEl = e.target && e.target.closest && e.target.closest("[data-act]");
        var act = actEl && actEl.getAttribute("data-act");
        if (act === "spy-competitors") {
          e.preventDefault();
          e.stopPropagation();
          startFollowStatsFill(mask, sellers);
          return;
        }
        if (e.target === mask || act === "close-popup") {
          state.rankStatsToken = 0;
          hideZoom();
          mask.remove();
        }
      });
      startGrayPriceFill(mask, sellers);
    }
    function ensureFab() {
      var id = ROOT_ID + "-fab";
      var fab = document.getElementById(id);
      if (!fab) {
        fab = document.createElement("button");
        fab.id = id;
        fab.type = "button";
        fab.innerHTML = YN_FAB_SVG;
        fab.title = "YangNex \xB7 \u6253\u5F00\u9009\u54C1\u5229\u6DA6\u9762\u677F";
        fab.addEventListener("click", function() {
          open();
        });
        document.documentElement.appendChild(fab);
      }
      return fab;
    }
    function ensureRoot() {
      var root = document.getElementById(ROOT_ID);
      if (!root) {
        root = document.createElement("div");
        root.id = ROOT_ID;
        var st = document.createElement("style");
        st.textContent = CSS;
        root.appendChild(st);
        var wrap = document.createElement("div");
        wrap.className = "mz-shell";
        wrap.innerHTML = headerHtml() + '<div class="mz-bd"></div>';
        root.appendChild(wrap);
        document.documentElement.appendChild(root);
        bindRoot(root);
        renderAuthChip();
        document.addEventListener("scroll", hideSourceZoom, true);
        window.addEventListener("resize", hideSourceZoom);
      }
      return root;
    }
    function bindRoot(root) {
      root.addEventListener("click", function(e) {
        var t = e.target;
        if (!t || !t.closest) return;
        var actEl = t.closest("[data-act]");
        var tabEl = t.closest("[data-tab]");
        var act = actEl && actEl.getAttribute("data-act");
        var tab = tabEl && tabEl.getAttribute("data-tab");
        var fullVersionActs = {
          "submit": "\u63D0\u4EA4\u7CBE\u94FA\u4E0A\u67B6",
          "edit": "\u5B58\u5165\u9884\u4E0A\u67B6",
          "collect": "\u91C7\u96C6\u5546\u54C1",
          "parse-source-url": "\u89E3\u6790\u91C7\u8D2D\u94FE\u63A5",
          "open-img-modal": "\u5168\u5C4F\u641C\u54C1/\u9009\u89C4\u683C",
          "res-source": "\u5339\u914D\u8D27\u6E90",
          "re-source": "\u641C\u7D22\u8D27\u6E90",
          "match-spec": "\u5339\u914D\u89C4\u683C",
          "query-freight": "\u5339\u914D\u89C4\u683C",
          "pick-source": "\u9009\u62E9\u8D27\u6E90",
          "open-source": "\u6253\u5F00\u8D27\u6E90",
          "pick-spec": "\u9009\u62E9\u89C4\u683C",
          "apply-src-dims": "\u586B\u5165\u8D27\u6E90\u4EF6\u91CD\u5C3A"
        };
        if (act && Object.prototype.hasOwnProperty.call(fullVersionActs, act)) {
          e.preventDefault();
          e.stopPropagation();
          showFullVersionPrompt(fullVersionActs[act]);
          return;
        }
        if (act === "reset") resetForm();
        else if (act === "capture") {
          captureItemData({ forceLive: true });
          return;
        } else if (act === "refresh") {
          refreshItemData();
          return;
        } else if (act === "auth-check") {
          if (authProbe.a1688 && authProbe.a1688 !== "valid") {
            try {
              chrome.runtime.sendMessage({ type: "ZL_OZON_OPEN_1688_LOGIN" });
            } catch (e2) {
            }
          }
          probeLoginStatus(true);
          return;
        } else if (act === "toggle-tr") {
          if (window.__zlOzonTranslate && window.__zlOzonTranslate.toggle) {
            var trOn = window.__zlOzonTranslate.toggle();
            syncHeaderButtons();
            state.banner = {
              ok: true,
              kind: "cache",
              text: trOn ? "\u5DF2\u5F00\u542F\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF08\xA50 \u514D\u8D39 \xB7 \u4E0D\u5F71\u54CD\u4FC4\u6587\u91C7\u96C6\uFF09" : "\u5DF2\u5173\u95ED\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF0C\u9875\u9762\u6062\u590D\u7EAF\u4FC4\u6587"
            };
            render();
          }
          return;
        } else if (act === "toggle-dock") {
          toggleDock();
          return;
        } else if (act === "close") {
          close();
          return;
        } else if (act === "dismiss-banner") {
          state.banner = null;
          render();
          return;
        } else if (act === "toggle-calc") {
          state.calcCollapsed = !state.calcCollapsed;
          render();
        } else if (act === "toggle-insight") {
          state.insightOpen = !state.insightOpen;
          var insBox = root.querySelector(".mz-insight-box");
          if (insBox) insBox.classList.toggle("on", state.insightOpen);
          var insBtn = root.querySelector('[data-act="toggle-insight"]');
          if (insBtn) insBtn.textContent = state.insightOpen ? "\u6536\u8D77 \u25B4" : "\u901F\u89C8 \u25BE";
        } else if (act === "toggle-other") {
          state.otherOpen = !state.otherOpen;
          var othBox = root.querySelector(".mz-other-box");
          if (othBox) othBox.classList.toggle("on", state.otherOpen);
        } else if (act === "toggle-fees") {
          state.feesOpen = !state.feesOpen;
          var feesBox = root.querySelector(".mz-fees");
          if (feesBox) feesBox.classList.toggle("on", state.feesOpen);
          var feesHd = feesBox && feesBox.querySelector(".mz-fees-hd");
          if (feesHd) feesHd.setAttribute("title", state.feesOpen ? "\u6536\u8D77\u660E\u7EC6" : "\u5C55\u5F00\u67E5\u770B\u9010\u9879\u91D1\u989D");
        } else if (act === "logi") {
          var id = actEl.getAttribute("data-logi");
          var plan = LOGISTICS_PLANS.find(function(p) {
            return p.id === id;
          });
          if (plan && plan.available) {
            state.form.logisticsId = id;
            render();
          }
        } else if (act === "toggle-vol") {
          state.form.volumeMode = state.form.volumeMode === "actual" ? "volumetric" : "actual";
          state.form.freightManual = false;
          render();
        } else if (act === "open-rank") {
          openRankPopup();
          refreshOffersThenPopup();
        } else if (act === "oneclick-profit" || act === "gain-floor" || act === "gain-mid" || act === "gain-target") {
          var gainMode = act === "oneclick-profit" ? "target" : act.slice(5);
          var gainPct = gainMode === "floor" ? floorProfitRate() : gainMode === "mid" ? midProfitRate() : targetProfitRate();
          if (!(n(state.form.purchasePriceCny) > 0)) {
            state.banner = { ok: false, text: "\u8BF7\u5148\u586B\u5199\u91C7\u8D2D\u6210\u672C\uFF0C\u518D\u4F7F\u7528\u300C\u6BDB\u5229 " + gainPct + "%\u300D\u5B9A\u4EF7" };
            render();
            return;
          }
          if (!C() || !C().invertSellForMargin) return;
          var inv = C().invertSellForMargin(formNums(), gainPct);
          if (!inv || !inv.ok) {
            state.banner = { ok: false, text: inv && inv.reason || "\u65E0\u6CD5\u53CD\u63A8\u552E\u4EF7" };
            render();
            return;
          }
          state.form.sellPriceCny = String(inv.sellCny);
          state.form.sellPriceRub = inv.sellRub != null ? String(inv.sellRub) : "";
          state.form.commissionManual = false;
          state.form.sellPriceManual = true;
          state.quickMode = "";
          state.gainMode = gainMode;
          state.purQuick = "";
          state.rankQuick = "";
          var gainLabel = gainMode === "floor" ? "\u5E95\u7EBF\u76EE\u6807" : gainMode === "mid" ? "\u4E2D\u76EE\u6807" : "\u9AD8\u76EE\u6807";
          state.banner = { ok: true, text: "\u5DF2\u6309" + gainLabel + "\u6BDB\u5229 " + gainPct + "% \u53CD\u63A8\u552E\u4EF7 " + inv.sellCny + "\xA5\uFF08\u7EDF\u4E00\u53E3\u5F84\uFF1A\u542B OGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39\uFF09" };
          recompute();
          render();
          return;
        } else if (act === "ceil-base") {
          e.preventDefault();
          e.stopPropagation();
          var nextBase = actEl.getAttribute("data-base");
          state.ceilingBase = nextBase === "cost" || nextBase === "purchase" ? nextBase : "sale";
          render();
          return;
        } else if (act === "apply-ceil") {
          e.preventDefault();
          e.stopPropagation();
          var cv = n(actEl.getAttribute("data-val"));
          if (!(cv > 0)) return;
          state.form.purchasePriceCny = String(cv);
          state.manualPurchase = true;
          state.banner = { ok: true, text: "\u5DF2\u586B\u5165\u91C7\u8D2D\u6210\u672C\u4E0A\u9650 \xA5" + cv.toFixed(2) + "\uFF08\u542B\u56FD\u5185\u8FD0\u8D39\u53E3\u5F84\uFF09" };
          recompute();
          render();
          return;
        } else if (act === "pur-quick") {
          e.preventDefault();
          e.stopPropagation();
          var purMode = actEl.getAttribute("data-mode");
          var purPct = purMode === "floor" ? purFloorRate() : purMode === "mid" ? purMidRate() : purTargetRate();
          if (!(n(state.form.purchasePriceCny) > 0)) {
            state.banner = { ok: false, text: "\u8BF7\u5148\u586B\u5199\u91C7\u8D2D\u6210\u672C\uFF0C\u518D\u6309\u91C7\u8D2D\u5229\u6DA6\u7387 " + purPct + "% \u5B9A\u4EF7" };
            render();
            return;
          }
          if (!C() || !C().invertSellForKind) return;
          var invPur = C().invertSellForKind(formNums(), purPct, "purchase");
          if (!invPur || !invPur.ok) {
            state.banner = { ok: false, text: invPur && invPur.reason || "\u65E0\u6CD5\u6309\u91C7\u8D2D\u5229\u6DA6\u7387\u53CD\u63A8\u552E\u4EF7" };
            render();
            return;
          }
          state.form.sellPriceCny = String(invPur.sellCny);
          state.form.sellPriceRub = invPur.sellRub != null ? String(invPur.sellRub) : "";
          state.form.commissionManual = false;
          state.form.sellPriceManual = true;
          state.quickMode = "";
          state.gainMode = "";
          state.purQuick = purMode === "floor" ? "floor" : purMode === "mid" ? "mid" : "target";
          state.rankQuick = "";
          var purLabel = purMode === "floor" ? "\u5E95\u7EBF\u76EE\u6807" : purMode === "mid" ? "\u4E2D\u76EE\u6807" : "\u9AD8\u76EE\u6807";
          state.banner = { ok: true, text: "\u5DF2\u6309\u91C7\u8D2D\u5229\u6DA6\u7387" + purLabel + " " + purPct + "% \u53CD\u63A8\u552E\u4EF7 " + invPur.sellCny + "\xA5" };
          recompute();
          render();
          return;
        } else if (act === "rank-quick") {
          e.preventDefault();
          e.stopPropagation();
          var rankMode = actEl.getAttribute("data-mode");
          var rankNo = rankNoOf(rankMode);
          var rankBase = rankBackendPriceOf(rankMode);
          if (!(rankBase > 0)) {
            state.banner = { ok: false, text: "\u6682\u65E0\u7B2C " + rankNo + " \u540D\u7ADE\u4E89\u8005\u7684\u540E\u53F0\u4EF7\uFF0C\u8BF7\u5148\u70B9\u300C\u67E5\u770B\u6392\u540D\u300D\u52A0\u8F7D\u8DDF\u5356\u5217\u8868" };
            render();
            return;
          }
          var rankNext = r2(rankBase - 0.1);
          if (!(rankNext > 0)) {
            state.banner = { ok: false, text: "\u7B2C " + rankNo + " \u540D\u7ADE\u4E89\u8005\u540E\u53F0\u4EF7\u8FC7\u4F4E\uFF0C\u51CF 0.1 \u5143\u540E\u65E0\u6CD5\u5B9A\u4EF7" };
            render();
            return;
          }
          state.form.sellPriceCny = String(rankNext);
          state.form.sellPriceRub = sellRubOf(rankNext) != null ? String(sellRubOf(rankNext)) : "";
          state.form.commissionManual = false;
          state.form.sellPriceManual = true;
          state.priceMode = "sale";
          state.quickMode = "";
          state.gainMode = "";
          state.purQuick = "";
          state.rankQuick = rankMode;
          var rankLabel = rankMode === "floor" ? "\u524D\u6392\u540D" : rankMode === "mid" ? "\u4E2D\u6392\u540D" : "\u9AD8\u6392\u540D";
          state.banner = {
            ok: true,
            text: "\u5DF2\u6309" + rankLabel + "\uFF08\u7B2C " + rankNo + " \u540D\uFF09\u540E\u53F0\u4EF7 " + r2(rankBase).toFixed(2) + "\xA5 \u51CF 0.1\xA5 \u5B9A\u4EF7 " + rankNext + "\xA5"
          };
          recompute();
          render();
          return;
        } else if (act === "set-favorable" || act === "set-medium") {
          var info2 = rankInfo();
          var low = info2 && info2.lowestPrice;
          if (low == null || !(low > 0)) {
            state.banner = { ok: false, text: "\u6682\u65E0\u8DDF\u5356\u6700\u4F4E\u4EF7\uFF0C\u65E0\u6CD5\u6309\u6709\u5229/\u4E2D\u7B49\u5B9A\u4EF7" };
            render();
            return;
          }
          var mult = act === "set-favorable" ? 1.05 : 1.15;
          var next = r2(low * mult);
          state.form.sellPriceCny = String(next);
          var rub2 = sellRubOf(next);
          state.form.sellPriceRub = rub2 != null ? String(rub2) : "";
          state.form.commissionManual = false;
          state.form.sellPriceManual = true;
          state.priceMode = "sale";
          state.gainMode = "";
          state.quickMode = act === "set-favorable" ? "favorable" : "medium";
          state.purQuick = "";
          state.rankQuick = "";
          state.banner = { ok: true, text: (act === "set-favorable" ? "\u5DF2\u6309\u6700\u4F4E\u4EF7 \xD7 1.05 \u5B9A\u4E3A\u6709\u5229\u8FB9\u754C\u4EF7 " : "\u5DF2\u6309\u6700\u4F4E\u4EF7 \xD7 1.15 \u5B9A\u4E3A\u4E2D\u7B49\u4E0A\u9650\u4EF7 ") + next + "\xA5" };
          recompute();
          render();
          return;
        } else if (act === "open-img-modal") {
          e.preventDefault();
          e.stopPropagation();
          openFullscreenImageModal();
          return;
        } else if (act === "re-source") {
          e.preventDefault();
          e.stopPropagation();
          var srcImg = state.item ? autoSourceImageOf(state.item) : "";
          var openedSearch = srcImg ? open1688ImageSearch(srcImg) : false;
          if (state.item) {
            autoSrc.inFlight = false;
            autoSrc.done = false;
            srcVerify.key = "";
            srcVerify.done = false;
            state.sourceVerify = null;
            if (openedSearch) {
              state.banner = { ok: true, text: "\u5DF2\u7528\u4E3B\u56FE\u6253\u5F00 1688 \u56FE\u641C\u7ED3\u679C\u9875\uFF0C\u540C\u65F6\u6B63\u5728\u56DE\u586B\u9AD8\u5339\u914D\u5019\u9009\u2026" };
              render();
            }
            maybeAutoSource(state.item, { force: true, manual: true });
          }
          return;
        } else if (act === "res-source") {
          e.preventDefault();
          e.stopPropagation();
          if (!state.item) return;
          autoSrc.inFlight = false;
          autoSrc.done = false;
          srcVerify.key = "";
          srcVerify.done = false;
          state.sourceVerify = null;
          state.specsExpanded = false;
          maybeAutoSource(state.item, { forceSearch: true, force: true, manual: true });
          return;
        } else if (act === "zoom-image") {
          e.preventDefault();
          e.stopPropagation();
          var zsrc = actEl.getAttribute("data-zoom-src") || actEl.querySelector && actEl.querySelector("img") && actEl.querySelector("img").getAttribute("src");
          if (zsrc) showSpecLightbox(zsrc);
          return;
        } else if (act === "toggle-specs") {
          e.preventDefault();
          e.stopPropagation();
          state.specsExpanded = !state.specsExpanded;
          render();
          return;
        } else if (act === "parse-source-url") {
          e.preventDefault();
          e.stopPropagation();
          parseManualSourceUrl();
          return;
        } else if (act === "pick-spec") {
          if (e.target && e.target.closest && e.target.closest('[data-act="zoom-image"]')) return;
          e.preventDefault();
          e.stopPropagation();
          var vv = state.sourceVerify;
          var sIdx = Number(actEl.getAttribute("data-sidx"));
          if (!vv || !Array.isArray(vv.skus)) return;
          var sk = vv.skus[sIdx];
          if (!sk) return;
          vv.specName = sk.name || vv.specName;
          vv.specId = sk.specId || null;
          vv.skuId = sk.skuId || null;
          if (sk.image) vv.specImage = sk.image;
          if (sk.price != null) vv.price = sk.price;
          vv.auto = false;
          var nd = dimsWithProductFallback(sk, vv);
          vv.weightG = nd.weightG;
          vv.lengthCm = nd.lengthCm;
          vv.widthCm = nd.widthCm;
          vv.heightCm = nd.heightCm;
          vv.dimsSource = nd.dimsSource;
          if (vv.sourceUrl) state.form.purchaseUrl = vv.sourceUrl;
          if (vv.shipFrom && !state.form.shipFromManual) state.form.shipFrom = vv.shipFrom;
          var cTop = candidateByOfferKey(vv.offerKey) || (state.sourceCandidates || [])[0];
          if (cTop) cTop.spec = { name: vv.specName, image: vv.specImage, price: vv.price, specId: vv.specId, skuId: vv.skuId };
          if (sk.price != null) {
            fillPurchaseCost(vv.price, cTop || { freight: vv.freight }, null, true);
            recompute();
          }
          scheduleSnapshotSave();
          syncSelectedSourceToCenter(vv);
          var idTag = vv.specId ? " [specId:" + String(vv.specId).slice(0, 8) + "]" : vv.skuId ? " [skuId:" + String(vv.skuId).slice(0, 8) + "]" : "";
          var frtDesc = vv.freight ? vv.freight.free ? "\u5305\u90AE" : vv.freight.cost != null ? "\u8FD0\u8D39 \xA5" + vv.freight.cost : "\u6309\u6A21\u677F\u8BA1\u8D39" : "\u8FD0\u8D39\u672A\u8FD4\u56DE";
          state.banner = {
            ok: true,
            kind: "cache",
            text: "\u5DF2\u767B\u8BB0\u89C4\u683C\u300C" + (cleanSpecName(vv.specName) || "\u9ED8\u8BA4") + "\u300D" + idTag + (vv.price != null ? " \xB7 \xA5" + vv.price : "") + " \xB7 " + frtDesc + (vv.weightG ? " \xB7 " + vv.weightG + "g" : "")
          };
          render();
          return;
        } else if (act === "apply-src-dims") {
          var dv = state.sourceVerify;
          if (!dv) return;
          var sw = dv.weightG != null ? Number(dv.weightG) : null;
          var sl = dv.lengthCm != null ? Number(dv.lengthCm) : null;
          var sd2 = dv.widthCm != null ? Number(dv.widthCm) : null;
          var sh2 = dv.heightCm != null ? Number(dv.heightCm) : null;
          if (!dv.packaging && sw == null && sl == null && sd2 == null && sh2 == null) return;
          if (sw == null && dv.packaging) sw = dv.packaging.weightG;
          if (sl == null && dv.packaging) sl = dv.packaging.lengthCm;
          if (sd2 == null && dv.packaging) sd2 = dv.packaging.widthCm;
          if (sh2 == null && dv.packaging) sh2 = dv.packaging.heightCm;
          if (sw != null && sw > 0) state.form.weightG = String(sw);
          if (sl != null && sl > 0) state.form.lengthCm = String(sl);
          if (sd2 != null && sd2 > 0) state.form.widthCm = String(sd2);
          if (sh2 != null && sh2 > 0) state.form.heightCm = String(sh2);
          state.dimsSource = "manual";
          if (!state.form.freightManual) {
            var dest = C().estimateFreightCny(n(state.form.weightG), n(state.form.lengthCm), n(state.form.widthCm), n(state.form.heightCm), freightOpts());
            state.form.freightCny = dest.freightCny != null ? String(dest.freightCny) : "";
          }
          syncDimsIntoAnalytics();
          recompute();
          refreshCalcLive();
          scheduleSnapshotSave();
          render();
          return;
        } else if (act === "query-freight" || act === "match-spec") {
          e.preventDefault();
          e.stopPropagation();
          matchCandidateSpec(Number(actEl.getAttribute("data-cidx")));
          return;
        } else if (act === "open-source") {
          e.preventDefault();
          e.stopPropagation();
          var oIdx = Number(actEl.getAttribute("data-cidx"));
          var oc = sortedSourceCandidates()[oIdx];
          if (!oc) return;
          var ourl = oc.url || oc.purchaseUrl || oc.link || "";
          if (!ourl && oc.offerId) ourl = "https://detail.1688.com/offer/" + oc.offerId + ".html";
          ourl = String(ourl).trim();
          if (!ourl) {
            state.banner = { ok: false, text: "\u8BE5\u8D27\u6E90\u5019\u9009\u6CA1\u6709\u8FD4\u56DE\u539F\u94FE\u63A5\uFF0C\u65E0\u6CD5\u8DF3\u8F6C" };
            render();
            return;
          }
          if (!/^https?:\/\//i.test(ourl)) ourl = "https://" + ourl.replace(/^\/+/, "");
          window.open(ourl, "_blank", "noopener,noreferrer");
          return;
        } else if (act === "pick-source") {
          e.preventDefault();
          e.stopPropagation();
          var cIdx = Number(actEl.getAttribute("data-cidx"));
          var cand = sortedSourceCandidates()[cIdx];
          if (cand && cand.price > 0) {
            fillPurchaseCost(cand.price, cand, null, true);
            if (cand.url) state.form.purchaseUrl = cand.url;
            if (cand.shipFrom && !state.form.shipFromManual) {
              state.form.shipFrom = cand.shipFrom;
              syncWarehouseOnOriginChange(cand.shipFrom);
            }
            applyTargetProfitPricing(true);
            var pfBanner = candFreightInfo(cand);
            state.banner = {
              ok: true,
              text: "\u5DF2\u5207\u6362\u8D27\u6E90\uFF1A\xA5" + cand.price + (cand.shipFrom ? "\uFF5C" + cand.shipFrom : "") + "\uFF08\u5339\u914D " + (cand.matchScore != null ? cand.matchScore : "--") + " \u5206\uFF0C" + (pfBanner ? pfBanner.text : "\u672A\u542B\u8FD0\u8D39") + "\uFF0C\u552E\u4EF7\u6309 " + targetProfitRate() + "% \u5229\u6DA6\u7387\u81EA\u52A8\u6D4B\u7B97\uFF09"
            };
            recompute();
            render();
          }
          return;
        } else if (act === "tip-profit") {
          e.preventDefault();
          e.stopPropagation();
          root.__zlTipPinned = true;
          showCalcTip(actEl, "profit");
          return;
        } else if (act === "tip-freight") {
          e.preventDefault();
          e.stopPropagation();
          root.__zlTipPinned = true;
          showCalcTip(actEl, "freight");
          return;
        } else if (act === "edit-margin") {
          e.preventDefault();
          e.stopPropagation();
          var mk = actEl.getAttribute("data-mk") || "sale";
          var existing = document.getElementById(DIALOG_ID);
          if (existing) {
            var curMk = existing.getAttribute("data-mk");
            existing.remove();
            if (curMk === mk) return;
          }
          openMarginDialog(actEl, mk);
          return;
        } else if (act === "toggle-black") {
          var bp = blackPriceCny();
          if (state.priceMode !== "black" && bp != null) {
            state._savedSell = state.form.sellPriceCny;
            state.form.sellPriceCny = String(bp);
            state.priceMode = "black";
          } else {
            if (state._savedSell != null) state.form.sellPriceCny = state._savedSell;
            state.priceMode = "sale";
          }
          state.form.sellPriceManual = true;
          render();
        } else if (act === "copy-dump") {
          var txt = buildDumpText();
          try {
            if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt);
          } catch (eClip) {
          }
          try {
            var ta = document.createElement("textarea");
            ta.value = txt;
            ta.style.position = "fixed";
            ta.style.left = "-9999px";
            document.body.appendChild(ta);
            ta.select();
            document.execCommand("copy");
            ta.remove();
          } catch (eExec) {
          }
          state.banner = { ok: true, text: "\u5DF2\u590D\u5236\u53D6\u6570\u65E5\u5FD7" };
          render();
          return;
        } else if (act === "copy-sku") {
          var sku = String(state.item && (state.item.sku || state.item.sourceId) || state.analytics && state.analytics.sku || "");
          if (sku) copyText(sku, "\u5DF2\u590D\u5236 SKU " + sku);
        } else if (act === "copy-article") {
          var art = String(state.analytics && state.analytics.article || "");
          if (art) copyText(art, "\u5DF2\u590D\u5236\u8D27\u53F7 " + art);
        } else if (act === "copy-name") {
          var nm = String(state.analytics && state.analytics.name || state.item && state.item.title || "");
          if (nm) copyText(nm, "\u5DF2\u590D\u5236\u5546\u54C1\u540D\u79F0");
        } else if (act === "copy-offer-sku") {
          var code = offerSkuCode();
          if (code) copyText(code, "\u5DF2\u590D\u5236\u8D27\u53F7 " + code);
        } else if (act === "save-prefs") {
          var body = ensureRoot();
          var dEl = body.querySelector('[data-pref="domesticFreightCny"]');
          var aEl = body.querySelector('[data-pref="adRate"]');
          var vEl = body.querySelector('[data-pref="vatRatePct"]');
          var mEl = body.querySelector('[data-pref="miscRate"]');
          var tEl = body.querySelector('[data-pref="targetProfitRate"]');
          var mdEl = body.querySelector('[data-pref="midProfitRate"]');
          var fEl = body.querySelector('[data-pref="floorProfitRate"]');
          var pEl = body.querySelector('[data-pref="skuPrefix"]');
          var pfEl = body.querySelector('[data-pref="purFloorRate"]');
          var pmEl = body.querySelector('[data-pref="purMidRate"]');
          var ptEl = body.querySelector('[data-pref="purTargetRate"]');
          var rfEl = body.querySelector('[data-pref="rankFloorNo"]');
          var rmEl = body.querySelector('[data-pref="rankMidNo"]');
          var rtEl = body.querySelector('[data-pref="rankTargetNo"]');
          var ssEl = body.querySelector('[data-pref="sourceSort"]');
          if (dEl && dEl.value !== "") state.form.domesticFreightCny = String(dEl.value);
          if (aEl && aEl.value !== "") state.form.adRate = String(aEl.value);
          if (vEl && vEl.value !== "") state.form.vatRatePct = String(vEl.value);
          if (mEl && mEl.value !== "") state.form.miscRate = String(mEl.value);
          if (tEl && tEl.value !== "") state.prefs.targetProfitRate = Number(tEl.value) || 50;
          if (mdEl && mdEl.value !== "") state.prefs.midProfitRate = Number(mdEl.value) || 20;
          if (fEl && fEl.value !== "") state.prefs.floorProfitRate = Number(fEl.value) || 15;
          if (pfEl && pfEl.value !== "") state.prefs.purFloorRate = Number(pfEl.value) || 33;
          if (pmEl && pmEl.value !== "") state.prefs.purMidRate = Number(pmEl.value) || 50;
          if (ptEl && ptEl.value !== "") state.prefs.purTargetRate = Number(ptEl.value) || 80;
          if (rfEl && rfEl.value !== "") state.prefs.rankFloorNo = Math.floor(Number(rfEl.value)) || 1;
          if (rmEl && rmEl.value !== "") state.prefs.rankMidNo = Math.floor(Number(rmEl.value)) || 5;
          if (rtEl && rtEl.value !== "") state.prefs.rankTargetNo = Math.floor(Number(rtEl.value)) || 10;
          if (pEl) state.prefs.skuPrefix = String(pEl.value || "");
          if (ssEl && SOURCE_SORT_OPTIONS.some(function(o) {
            return o.key === ssEl.value;
          })) {
            state.prefs.sourceSort = ssEl.value;
            state.sourceSort = ssEl.value;
          }
          if (C().savePrefs) {
            C().savePrefs({
              prefs: {
                domesticFreightCny: state.form.domesticFreightCny,
                adRate: state.form.adRate,
                vatRatePct: state.form.vatRatePct != null ? state.form.vatRatePct : "22",
                miscRate: state.form.miscRate,
                shipFrom: state.form.shipFrom,
                targetProfitRate: state.prefs.targetProfitRate,
                midProfitRate: state.prefs.midProfitRate,
                floorProfitRate: state.prefs.floorProfitRate,
                skuPrefix: state.prefs.skuPrefix,
                purFloorRate: state.prefs.purFloorRate,
                purMidRate: state.prefs.purMidRate,
                purTargetRate: state.prefs.purTargetRate,
                rankFloorNo: state.prefs.rankFloorNo,
                rankMidNo: state.prefs.rankMidNo,
                rankTargetNo: state.prefs.rankTargetNo,
                sourceSort: state.prefs.sourceSort,
                // 2026-12-08：一并落库开关状态，避免与即时保存的两个入口写出不一致
                autoSourceSearch: autoSourceEnabled(),
                marketingExpanded: marketingExpanded(),
                adRateV2: true,
                vatSplitV1: true,
                floorRateV2: true,
                purRateV2: true,
                // 2026-12-15：缺这一项会在下次打开面板触发迁移把高目标利润率强制改回 50%，用户设的 30% 丢失
                targetRateV2: true
              }
            });
          }
          state.banner = { ok: true, text: "\u9ED8\u8BA4\u53C2\u6570\u5DF2\u4FDD\u5B58\uFF0C\u8BA1\u7B97\u5229\u6DA6\u5DF2\u6309\u65B0\u9ED8\u8BA4\u5237\u65B0" };
          render();
          return;
        } else if (act === "copy-images") copyImages();
        else if (tab) {
          state.tab = tab;
          render();
        }
      });
      root.addEventListener("change", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute) return;
        if (el.getAttribute("data-pref") === "trL1Auto") {
          if (window.__zlOzonTranslate && window.__zlOzonTranslate.setPrefs) {
            window.__zlOzonTranslate.setPrefs({ l1Auto: !!el.checked });
          }
          render();
          return;
        }
        if (el.getAttribute("data-pref") === "trL2Auto") {
          if (window.__zlOzonTranslate && window.__zlOzonTranslate.setPrefs) {
            window.__zlOzonTranslate.setPrefs({ l2Auto: !!el.checked });
          }
          render();
          return;
        }
        if (el.getAttribute("data-pref") === "marketingExpanded") {
          state.prefs.marketingExpanded = !!el.checked;
          if (C() && C().savePrefs) C().savePrefs({ prefs: { marketingExpanded: !!el.checked } });
          state.banner = { ok: true, kind: "cache", text: el.checked ? "已设为营销数据默认展开" : "已设为营销数据默认隐藏" };
          render();
          return;
        }
        if (el.getAttribute("data-pref") === "autoSourceSearch") {
          state.prefs.autoSourceSearch = !!el.checked;
          if (C() && C().savePrefs) C().savePrefs({ prefs: { autoSourceSearch: !!el.checked } });
          state.banner = {
            ok: true,
            kind: "cache",
            text: el.checked ? "\u5DF2\u5F00\u542F\uFF1A\u6253\u5F00\u5546\u54C1\u9875\u4F1A\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1\u5E76\u56DE\u586B\u8D27\u6E90" : "\u5DF2\u5173\u95ED\u81EA\u52A8\u4EE5\u56FE\u641C\u54C1\uFF0C\u6539\u4E3A\u4EBA\u5DE5\u627E\u8D27\u6E90\uFF1B\u9700\u8981\u65F6\u70B9\u300C\u5168\u5C4F\u4EE5\u56FE\u641C\u54C1 / \u21BB \u91CD\u65B0\u5339\u914D\u8D27\u6E90\u300D\u4ECD\u53EF\u624B\u52A8\u641C"
          };
          render();
          return;
        }
        if (el.hasAttribute("data-source-sort") || el.getAttribute("data-pref") === "sourceSort") {
          var policy = String(el.value || "").trim();
          if (!policy || !SOURCE_SORT_OPTIONS.some(function(o) {
            return o.key === policy;
          })) return;
          state.sourceSort = policy;
          state.prefs.sourceSort = policy;
          if (C() && C().savePrefs) C().savePrefs({ prefs: { sourceSort: policy } });
          if (Array.isArray(state.sourceCandidates) && state.sourceCandidates.length) {
            state.sourceCandidates = sortedSourceCandidates();
          }
          var label = (SOURCE_SORT_OPTIONS.find(function(o) {
            return o.key === policy;
          }) || {}).label || policy;
          state.banner = { ok: true, kind: "cache", text: "\u91C7\u96C6\u6392\u5E8F\u65B9\u6848\u5DF2\u5207\u6362\u4E3A\u300C" + label + "\u300D\uFF0C\u8D27\u6E90\u5217\u8868\u5DF2\u91CD\u65B0\u6392\u5E8F\u5E76\u4FDD\u5B58\u4E3A\u9ED8\u8BA4" };
          scheduleSnapshotSave();
          render();
          return;
        }
      });
      root.addEventListener("compositionstart", function(e) {
        var el = e.target;
        if (el && el.getAttribute && el.getAttribute("data-f")) zlComposing = true;
      }, true);
      root.addEventListener("compositionend", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute || !el.getAttribute("data-f")) return;
        zlComposing = false;
        var name = el.getAttribute("data-f");
        if (name === "shipFrom" && el.value !== state.form.shipFrom) {
          state.form.shipFromManual = true;
          syncWarehouseOnOriginChange(el.value);
        }
        state.form[name] = el.value;
        if (name === "shipFrom") syncWarehouseSelectEl();
        if (name === "purchaseUrl") applyPurchaseUrlParse(el, true);
        recompute();
        setTimeout(function() {
          refreshCalcLive();
        }, 0);
      }, true);
      root.addEventListener("input", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute) return;
        if (e.isComposing || zlComposing) return;
        var pref = el.getAttribute("data-pref");
        if (pref === "domesticFreightCny" || pref === "adRate" || pref === "miscRate" || pref === "vatRatePct") {
          state.form[pref] = el.value;
          return;
        }
        if (pref === "targetProfitRate") {
          state.prefs.targetProfitRate = n(el.value) || 50;
          return;
        }
        if (pref === "midProfitRate") {
          state.prefs.midProfitRate = n(el.value) || 20;
          return;
        }
        if (pref === "floorProfitRate") {
          state.prefs.floorProfitRate = n(el.value) || 15;
          return;
        }
        if (pref === "purFloorRate") {
          state.prefs.purFloorRate = n(el.value) || 33;
          return;
        }
        if (pref === "purMidRate") {
          state.prefs.purMidRate = n(el.value) || 50;
          return;
        }
        if (pref === "purTargetRate") {
          state.prefs.purTargetRate = n(el.value) || 80;
          return;
        }
        if (pref === "rankFloorNo") {
          state.prefs.rankFloorNo = Math.floor(n(el.value) || 0) || 1;
          return;
        }
        if (pref === "rankMidNo") {
          state.prefs.rankMidNo = Math.floor(n(el.value) || 0) || 5;
          return;
        }
        if (pref === "rankTargetNo") {
          state.prefs.rankTargetNo = Math.floor(n(el.value) || 0) || 10;
          return;
        }
        if (pref === "skuPrefix") {
          state.prefs.skuPrefix = el.value;
          return;
        }
        var name = el.getAttribute("data-f");
        if (!name) return;
        if (name === "logisticsName" || name === "warehouseTarget") return;
        if (name === "shipFrom" && el.value !== state.form.shipFrom) {
          state.form.shipFromManual = true;
          syncWarehouseOnOriginChange(el.value);
        }
        state.form[name] = el.value;
        if (name === "shipFrom") syncWarehouseSelectEl();
        if (name === "purchaseUrl") applyPurchaseUrlParse(el);
        if (name === "freightCny") state.form.freightManual = true;
        if (name === "commissionRate") state.form.commissionManual = true;
        if (name === "sellPriceCny") {
          state.form.sellPriceManual = true;
          state.quickMode = "";
          state.gainMode = "";
          state.purQuick = "";
          state.rankQuick = "";
          var rub = sellRubOf(el.value);
          state.form.sellPriceRub = rub != null ? String(rub) : "";
          if (!state.form.commissionManual) {
            state.form.commissionRate = String(C().pickCommissionRate(rub, currentTiers()) || "");
          }
        }
        if (name === "purchasePriceCny") {
          state.purchaseCostAuto = null;
          if (state.form.sellPriceCny) state.form.sellPriceManual = true;
          state.gainMode = "";
          state.quickMode = "";
          state.purQuick = "";
          state.rankQuick = "";
        }
        if (name === "weightG" || name === "lengthCm" || name === "widthCm" || name === "heightCm") {
          state.dimsSource = "manual";
          if (!state.form.freightManual) {
            var est = C().estimateFreightCny(n(state.form.weightG), n(state.form.lengthCm), n(state.form.widthCm), n(state.form.heightCm), freightOpts());
            state.form.freightCny = est.freightCny != null ? String(est.freightCny) : "";
          }
          syncDimsIntoAnalytics();
        }
        recompute();
        refreshCalcLive();
        scheduleSnapshotSave();
      });
      root.addEventListener("focusin", function(e) {
        var el = e.target;
        if (!el || !el.classList || !el.classList.contains("mz-in")) return;
        if (typeof el.value !== "string" || !el.value.length) return;
        setTimeout(function() {
          if (!el.isConnected || document.activeElement !== el) return;
          if (el.selectionStart === 0 && el.selectionEnd === 0) {
            try {
              el.setSelectionRange(el.value.length, el.value.length);
            } catch (_) {
            }
          }
        }, 0);
      });
      root.addEventListener("paste", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute || el.getAttribute("data-f") !== "purchaseUrl") return;
        var txt = "";
        try {
          txt = (e.clipboardData || window.clipboardData).getData("text") || "";
        } catch (eClip) {
          txt = "";
        }
        if (!txt) return;
        var parsed = C() && C().parsePurchaseInput ? C().parsePurchaseInput(txt) : null;
        if (!parsed || !parsed.url) return;
        e.preventDefault();
        el.value = parsed.url;
        state.form.purchaseUrl = parsed.url;
        state.banner = {
          ok: true,
          text: "\u5DF2\u81EA\u52A8\u63D0\u53D6" + (parsed.platformLabel ? " " + parsed.platformLabel + " " : "") + "\u94FE\u63A5\uFF1A" + parsed.url
        };
        recompute();
        setTimeout(function() {
          refreshCalcLive(true);
        }, 0);
      }, true);
      root.addEventListener("focusout", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute) return;
        var fn = el.getAttribute("data-f");
        if (fn !== "purchaseUrl" && fn !== "shipFrom") return;
        if (zlComposing) return;
        setTimeout(function() {
          if (zlComposing) return;
          if (fn === "shipFrom" && el.value !== state.form.shipFrom) {
            state.form.shipFromManual = true;
            syncWarehouseOnOriginChange(el.value);
          }
          state.form[fn] = el.value;
          if (fn === "shipFrom") syncWarehouseSelectEl();
          if (fn === "purchaseUrl") applyPurchaseUrlParse(el, true);
          recompute();
          refreshCalcLive();
        }, 0);
      }, true);
      root.addEventListener("change", function(e) {
        var el = e.target;
        if (!el || !el.getAttribute) return;
        if (el.getAttribute("data-f") === "warehouseTarget") {
          state.form.warehouseTarget = el.value === "guangzhou" ? "guangzhou" : "jiaxing";
          state.form.warehouseManual = true;
          syncWarehouseSelectEl();
          scheduleSnapshotSave();
          return;
        }
        if (el.getAttribute("data-f") === "purchaseUrl") applyPurchaseUrlParse(el);
      });
      root.addEventListener("mouseover", function(e) {
        var el = e.target && e.target.closest && e.target.closest('[data-act="tip-profit"],[data-act="tip-freight"]');
        if (!el || el === root.__zlTipHover) return;
        root.__zlTipHover = el;
        showCalcTip(el, el.getAttribute("data-act") === "tip-freight" ? "freight" : "profit");
      });
      root.addEventListener("mouseout", function(e) {
        var el = root.__zlTipHover;
        if (!el || root.__zlTipPinned) return;
        var rel = e.relatedTarget;
        var tip = document.getElementById(TIP_ID);
        if (rel && (el.contains(rel) || tip && tip.contains(rel))) return;
        hideCalcTip();
        root.__zlTipHover = null;
      });
      root.addEventListener("mouseover", function(e) {
        var im = e.target && e.target.closest && e.target.closest(".zl-src-cand img, .zl-spec-main img, .spec-cell img");
        if (im) showSourceZoom(im);
      });
      root.addEventListener("mouseout", function(e) {
        var im = e.target && e.target.closest && e.target.closest(".zl-src-cand img, .zl-spec-main img, .spec-cell img");
        if (im) hideSourceZoom();
      });
      bindDrag(root);
    }
    var SRC_ZOOM_ID = ROOT_ID + "-srczoom";
    var srcZoomTimer = null;
    var SRC_ZOOM_SIZE = 300;
    function bigImageUrl(src) {
      var s = String(src || "");
      if (/alicdn\.com/i.test(s)) s = s.replace(/_\d+x\d+\.(jpg|jpeg|png|webp)/i, "_800x800.$1");
      return s;
    }
    function hideSourceZoom() {
      if (srcZoomTimer) {
        clearTimeout(srcZoomTimer);
        srcZoomTimer = null;
      }
      var el = document.getElementById(SRC_ZOOM_ID);
      if (!el) return;
      el.style.opacity = "0";
      el.style.transform = "scale(.94)";
      srcZoomTimer = setTimeout(function() {
        var live = document.getElementById(SRC_ZOOM_ID);
        if (live) live.remove();
        srcZoomTimer = null;
      }, 130);
    }
    function showSourceZoom(im) {
      var src = im && im.getAttribute && im.getAttribute("src");
      if (!src) return;
      var root = document.getElementById(ROOT_ID);
      if (!root) return;
      var ir = im.getBoundingClientRect();
      var rr = root.getBoundingClientRect();
      var SIZE = Math.min(SRC_ZOOM_SIZE, window.innerHeight - 24);
      var GAP = 12;
      var left = rr.left - SIZE - GAP;
      if (left < 8) left = Math.min(rr.right + GAP, window.innerWidth - SIZE - 8);
      var top = ir.top + ir.height / 2 - SIZE / 2;
      top = Math.max(8, Math.min(top, window.innerHeight - SIZE - 8));
      var el = document.getElementById(SRC_ZOOM_ID);
      if (!el) {
        el = document.createElement("div");
        el.id = SRC_ZOOM_ID;
        el.setAttribute("aria-hidden", "true");
        document.documentElement.appendChild(el);
      } else if (srcZoomTimer) {
        clearTimeout(srcZoomTimer);
        srcZoomTimer = null;
      }
      el.style.cssText = "position:fixed;z-index:2147483646;pointer-events:none;overflow:hidden;width:" + SIZE + "px;height:" + SIZE + "px;border-radius:12px;background:#fff;box-shadow:0 16px 38px rgba(15,23,42,.30),0 0 0 3px #fff,0 0 0 4px rgba(15,23,42,.06);left:" + Math.round(left) + "px;top:" + Math.round(top) + "px;opacity:0;transform:scale(.94);transition:opacity .14s ease,transform .14s ease";
      el.innerHTML = '<img src="' + esc(bigImageUrl(src)) + '" alt="" style="display:block;width:100%;height:100%;object-fit:cover">';
      requestAnimationFrame(function() {
        el.style.opacity = "1";
        el.style.transform = "scale(1)";
      });
    }
    var SPEC_LB_ID = ROOT_ID + "-spec-lightbox";
    function showSpecLightbox(src) {
      hideSourceZoom();
      var box = document.getElementById(SPEC_LB_ID);
      if (!box) {
        box = document.createElement("div");
        box.id = SPEC_LB_ID;
        box.className = "zl-spec-lightbox";
        box.innerHTML = '<button type="button" class="zl-lb-close" aria-label="\u5173\u95ED">\xD7</button><img alt="\u89C4\u683C\u5927\u56FE">';
        document.documentElement.appendChild(box);
        box.addEventListener("click", function(e) {
          if (e.target === box || e.target && e.target.classList && e.target.classList.contains("zl-lb-close")) {
            hideSpecLightbox();
          }
        });
      }
      var im = box.querySelector("img");
      if (im) im.src = bigImageUrl(src);
      document.addEventListener("keydown", onSpecLightboxKey);
    }
    function onSpecLightboxKey(e) {
      if (e && e.key === "Escape") hideSpecLightbox();
    }
    function hideSpecLightbox() {
      var box = document.getElementById(SPEC_LB_ID);
      if (box) box.remove();
      document.removeEventListener("keydown", onSpecLightboxKey);
    }
    function applyPurchaseUrlParse(el, force) {
      if (!el || !C() || !C().parsePurchaseInput) return;
      var raw = String(el.value || "");
      if (!raw.trim()) return;
      if (!force && !/[\u4e00-\u9fff\s，。；、【】「」]/.test(raw)) return;
      var parsed = C().parsePurchaseInput(raw);
      if (!parsed || !parsed.url) return;
      if (parsed.url === raw) {
        state.form.purchaseUrl = parsed.url;
        return;
      }
      el.value = parsed.url;
      state.form.purchaseUrl = parsed.url;
      try {
        var len = parsed.url.length;
        el.setSelectionRange(len, len);
      } catch (eSel) {
      }
      state.banner = {
        ok: true,
        text: "\u5DF2\u81EA\u52A8\u63D0\u53D6" + (parsed.platformLabel ? " " + parsed.platformLabel + " " : "") + "\u94FE\u63A5\uFF1A" + parsed.url
      };
    }
    async function refreshOffersThenPopup() {
      var sku = state.item && (state.item.sku || state.item.sourceId);
      if (!sku || !C()) return;
      try {
        var follow = await C().fetchOtherOffers(sku, {
          rate: state.rate,
          maxSellers: 50,
          maxPages: 6,
          timeoutMs: 6e3
        });
        if (follow && (follow.sellers || follow.count)) {
          state.follow = follow;
          if (state.analytics) {
            state.analytics.follow_info = follow.text;
            state.analytics.follow_min_price = follow.minPrice;
            state.analytics.follow_max_price = follow.maxPrice;
          }
          var rootEl = document.getElementById(ROOT_ID);
          if (rootEl && rootEl.classList.contains("zl-open")) render();
          var live = document.getElementById(POPUP_ID);
          if (live) {
            var existingRows = live.querySelectorAll("tr[data-sku]").length;
            var desiredRows = Math.min(50, (follow.sellers || []).length);
            if (!existingRows && desiredRows > 0 || existingRows < desiredRows && !state.rankStatsToken) {
              openRankPopup();
            } else {
              if (C().applyGrayCacheToSellers) C().applyGrayCacheToSellers(follow.sellers || []);
              (follow.sellers || []).forEach(function(s) {
                var tr = live.querySelector('tr[data-sku="' + cssEsc(String(s.sku || "")) + '"]');
                if (tr) patchOfferPriceCells(tr, s);
              });
            }
          }
        }
      } catch (e) {
      }
    }
    function copyText(text, okMsg) {
      var done = function() {
        state.banner = { ok: true, text: okMsg || "\u5DF2\u590D\u5236" };
        render();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(function() {
          fallbackCopy(text);
          done();
        });
      } else {
        fallbackCopy(text);
        done();
      }
    }
    function fallbackCopy(text) {
      var ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch (e) {
      }
      ta.remove();
    }
    function copyImages() {
      var item = state.item || {};
      var urls = (item.images || []).slice();
      if (!urls.length && item.mainImage) urls = [item.mainImage];
      if (!urls.length) {
        state.banner = { ok: false, text: "\u6682\u65E0\u53EF\u590D\u5236\u7684\u56FE\u7247" };
        render();
        return;
      }
      copyText(urls.join("\n"), "\u5DF2\u590D\u5236 " + urls.length + " \u5F20\u56FE\u7247\u94FE\u63A5");
    }
    function persistGrayCache(map) {
      try {
        var key = C() && C().GRAY_CACHE_KEY || "zl_jinhe_gray_price_v1";
        var payload = {};
        payload[key] = map || C().dumpGrayCacheMap && C().dumpGrayCacheMap() || {};
        chrome.storage.local.set(payload);
      } catch (e) {
      }
    }
    function loadGrayCache() {
      try {
        var key = C() && C().GRAY_CACHE_KEY || "zl_jinhe_gray_price_v1";
        chrome.storage.local.get([key], function(obj) {
          if (C() && C().loadGrayCacheMap) C().loadGrayCacheMap(obj && obj[key]);
        });
      } catch (e2) {
      }
    }
    function hideCalcTip() {
      var el = document.getElementById(TIP_ID);
      if (el) el.remove();
    }
    function profitTipText() {
      recompute();
      var p = state.lastProfit || {};
      var sell = p.sellPriceCny;
      var FM = typeof globalThis !== "undefined" && globalThis.ZLFeeModel;
      var lines = [];
      lines.push(FM && FM.PROFIT_FORMULA_TEXT || "\u5229\u6DA6 = \u552E\u4EF7 \u2212 \u91C7\u8D2D\u6210\u672C \u2212 \u56FD\u5185\u8FD0\u8D39 \u2212 \u8D34\u5355\u8D39 \u2212 \u8DE8\u5883\u8FD0\u8D39 \u2212 \u5E73\u53F0\u4F63\u91D1 \u2212 OGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39 \u2212 \u4FE1\u7528\u5361\u624B\u7EED\u8D39 \u2212 \u63D0\u73B0\u624B\u7EED\u8D39 \u2212 \u5E7F\u544A\u8D39 \u2212 \u8D27\u635F/\u9000\u8D27\u6742\u8D39 \u2212 VAT \u4EF7\u5185\u7A0E");
      var parts = (p.items || []).map(function(it) {
        return it.label.replace(/（[^）]*）/g, "") + " " + fmtN(it.valueCny);
      });
      lines.push("= " + fmtN(sell) + " \u2212 (" + parts.join(" + ") + ") = " + fmtN(p.profit) + "\xA5");
      lines.push("\u552E\u4EF7\u5229\u6DA6\u7387 = \u5229\u6DA6 / \u552E\u4EF7 = " + fmtN(p.profit) + " / " + fmtN(sell) + " = " + (p.saleProfitRate != null ? r2(p.saleProfitRate).toFixed(1) + "%" : "--"));
      if (FM && FM.PROFIT_FORMULA_NOTES) {
        FM.PROFIT_FORMULA_NOTES.forEach(function(t) {
          lines.push("\xB7 " + t);
        });
      } else {
        lines.push("OGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39\uFF08\u8D27\u503C\u20BD\xD72%\uFF0C15\u2013200\u20BD/\u5355\uFF09\u5373 Ozon \u4EE3\u7406\u8D39\uFF0C\u53EA\u6536\u4E00\u6B21\uFF1BOGL \u6E20\u9053\u65E0\u72EC\u7ACB\u5C3E\u7A0B\u6D3E\u9001\u8D39\u3002");
      }
      return lines.join("\n");
    }
    function freightTipText() {
      var f = state.form;
      var est = C().estimateFreightCny(n(f.weightG), n(f.lengthCm), n(f.widthCm), n(f.heightCm), freightOpts());
      var tier = est.tier || {};
      var lines = [];
      lines.push("\u7269\u6D41\uFF1AOGL " + (tier.name || est.sizeClass && est.sizeClass.code || "") + (tier.nameZh ? "\uFF08" + tier.nameZh + "\uFF09" : ""));
      lines.push("\u8BA1\u8D39\u91CD\uFF1A" + (est.chargeableWeightG != null ? est.chargeableWeightG + "g" : "--") + (est.billable ? "\uFF08\u672C\u6863\u8BA1\u629B\uFF0C\u53D6\u5B9E\u9645\u91CD\u4E0E\u4F53\u79EF\u91CD\u7684\u8F83\u5927\u503C\uFF09" : "\uFF08\u4E0D\u8BA1\u629B\uFF0C\u6309\u5B9E\u9645\u91CD\uFF09"));
      if (est.billable) {
        lines.push("\u4F53\u79EF\u91CD = \u957F\xD7\u5BBD\xD7\u9AD8 \xF7 12000 \xD7 1000g = " + (est.volumetricWeightG != null ? est.volumetricWeightG + "g" : "--"));
      }
      if (tier.fixed != null && tier.perGram != null && est.chargeableWeightG != null) {
        lines.push("\u516C\u5F0F\uFF1A\u8FD0\u8D39 = " + tier.fixed + " + " + tier.perGram + " \xD7 " + est.chargeableWeightG + " = " + (est.freightCny != null ? r2(est.freightCny).toFixed(2) + "\xA5" : "--"));
      } else if (est.formula) {
        lines.push("\u516C\u5F0F\uFF1A\u8FD0\u8D39 = " + est.formula + " = " + (est.freightCny != null ? r2(est.freightCny).toFixed(2) + "\xA5" : "--"));
      }
      lines.push("OGL \u5E72\u7EBF\u8FD0\u8D39\u5DF2\u542B\u4FC4\u7F57\u65AF\u5883\u5185\u6D3E\u9001\uFF0C\u65E0\u72EC\u7ACB\u5C3E\u7A0B\u6D3E\u9001\u8D39\uFF1BOGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39\uFF08\u8D27\u503C\u20BD\xD72%\uFF09\u5728\u5229\u6DA6\u516C\u5F0F\u4E2D\u5355\u5217\u3002");
      return lines.join("\n");
    }
    function fmtN(v) {
      if (v == null || v === "") return "0.00";
      var n2 = Number(v);
      return isFinite(n2) ? (Math.round(n2 * 100) / 100).toFixed(2) : "0.00";
    }
    function showCalcTip(anchor, kind) {
      hideCalcTip();
      var tip = document.createElement("div");
      tip.id = TIP_ID;
      var title = kind === "freight" ? "\u8FD0\u8D39\u600E\u4E48\u7B97" : "\u5229\u6DA6\u600E\u4E48\u7B97";
      var body = kind === "freight" ? freightTipText() : profitTipText();
      tip.innerHTML = '<div class="tt">' + esc(title) + '</div><div class="tf">' + esc(body) + "</div>";
      document.documentElement.appendChild(tip);
      var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: 24, top: 80, right: 24, bottom: 80, width: 0 };
      var tw = tip.offsetWidth || 280;
      var th = tip.offsetHeight || 120;
      var left = Math.min(Math.max(8, r.left + r.width / 2 - tw / 2), window.innerWidth - tw - 8);
      var top = r.bottom + 8;
      if (top + th > window.innerHeight - 8) top = Math.max(8, r.top - th - 8);
      tip.style.left = left + "px";
      tip.style.top = top + "px";
      setTimeout(function() {
        var close2 = function(ev) {
          if (tip.contains(ev.target)) return;
          if (ev.target && ev.target.closest && ev.target.closest('[data-act="tip-profit"],[data-act="tip-freight"]')) return;
          hideCalcTip();
          var r3 = document.getElementById(ROOT_ID);
          if (r3) {
            r3.__zlTipPinned = false;
            r3.__zlTipHover = null;
          }
          document.removeEventListener("mousedown", close2, true);
        };
        document.addEventListener("mousedown", close2, true);
      }, 0);
    }
    function marginPreview(kind, target) {
      var input = formNums();
      var inv = C().invertSellForKind ? C().invertSellForKind(input, target, kind) : C().invertSellForMargin(input, target);
      if (!inv || !inv.ok) return { inv, profit: null };
      var profit = C().calculateProfit(Object.assign({}, input, { sellPriceCny: inv.sellCny, sellPriceRub: inv.sellRub }));
      return { inv, profit };
    }
    function formulaBlock(kind, p, currentKind) {
      p = p || state.lastProfit || {};
      var purchase = p.purchasePriceCny != null ? p.purchasePriceCny : 0;
      var freight = p.freightCny != null ? p.freightCny : 0;
      var misc = p.miscFee != null ? p.miscFee : 0;
      var sticker = (p.domesticFreightCny != null ? p.domesticFreightCny : 0) + (p.labelingFeeCny != null ? p.labelingFeeCny : 0);
      var profit = p.profit;
      var sell = p.sellPriceCny;
      var head, formula, detail, rate;
      if (kind === "cost") {
        var dCost = purchase + freight + misc + sticker;
        rate = dCost > 0 && profit != null ? r2(profit / dCost * 100) : null;
        formula = "\u6210\u672C\u5229\u6DA6\u7387 = \u6BDB\u5229\u989D / (\u91C7\u8D2D+\u8FD0\u8D39+\u6742\u8D39+\u8D34\u5355)";
        detail = (rate != null ? r2(rate).toFixed(1) + "%" : "--") + "  \u5229\u6DA6 " + fmtN(profit) + " / (" + fmtN(purchase) + "+" + fmtN(freight) + "+" + fmtN(misc) + "+" + fmtN(sticker) + ")";
      } else if (kind === "purchase") {
        rate = purchase > 0 && profit != null ? r2(profit / purchase * 100) : null;
        formula = "\u91C7\u8D2D\u5229\u6DA6\u7387 = \u6BDB\u5229\u989D / \u91C7\u8D2D\u6210\u672C\uFF08\u8D27\u4EF7+\u56FD\u5185\u8FD0\u8D39\uFF09";
        detail = (rate != null ? r2(rate).toFixed(1) + "%" : "--") + "  \u5229\u6DA6 " + fmtN(profit) + " / \u91C7\u8D2D\u6210\u672C " + fmtN(purchase);
      } else {
        rate = p.saleProfitRate;
        formula = "\u552E\u4EF7\u5229\u6DA6\u7387 = \u6BDB\u5229\u989D / \u552E\u4EF7";
        detail = (rate != null ? r2(rate).toFixed(1) + "%" : "--") + "  \u5229\u6DA6 " + fmtN(profit) + " / \u552E\u4EF7 " + fmtN(sell);
      }
      return '<div class="formula' + (kind === currentKind ? " on" : "") + '"><div class="fk">' + esc(formula) + '</div><div class="fv">' + esc(detail) + "</div></div>";
    }
    function placeMarginPopover(pop, anchor) {
      var box = pop && pop.querySelector && pop.querySelector(".box") || pop;
      var r = anchor && anchor.getBoundingClientRect ? anchor.getBoundingClientRect() : { left: Math.max(8, window.innerWidth - PANEL_W), top: 120, right: window.innerWidth, bottom: 180, width: 80, height: 48 };
      var tw = box && box.offsetWidth || 400;
      var th = box && box.offsetHeight || 460;
      var gap = 8;
      var left = r.left - tw - gap;
      var top = r.top;
      if (left < 8) left = 8;
      if (top + th > window.innerHeight - 8) top = Math.max(8, window.innerHeight - th - 8);
      if (top < 8) top = 8;
      if (left + tw > window.innerWidth - 8) left = Math.max(8, window.innerWidth - tw - 8);
      pop.style.left = left + "px";
      pop.style.top = top + "px";
    }
    function openMarginDialog(anchor, defaultKind) {
      var old = document.getElementById(DIALOG_ID);
      if (old) old.remove();
      hideCalcTip();
      recompute();
      var current = state.lastProfit || {};
      var kind = defaultKind === "purchase" || defaultKind === "cost" ? defaultKind : "sale";
      function rateFor(k) {
        if (k === "purchase") {
          var pc = n(current.purchasePriceCny) || 0;
          return pc > 0 && current.profit != null ? String(Math.round(current.profit / pc * 100)) : "";
        }
        if (k === "cost") {
          var dc = (n(current.purchasePriceCny) || 0) + (n(current.freightCny) || 0) + (n(current.miscFee) || 0) + (n(current.domesticFreightCny) || 0) + (n(current.labelingFeeCny) || 0);
          return dc > 0 && current.profit != null ? String(Math.round(current.profit / dc * 100)) : "";
        }
        return current.saleProfitRate != null ? String(r2(current.saleProfitRate)) : String(targetProfitRate());
      }
      var target = rateFor(kind);
      var pop = document.createElement("div");
      pop.id = DIALOG_ID;
      pop.setAttribute("data-mk", kind);
      function renderDialog(preview, err) {
        var p = preview && preview.profit || current;
        pop.innerHTML = '<div class="box"><span class="x" data-act="close-margin">&times;</span><h3>\u8BBE\u5B9A\u5229\u6DA6\u7387</h3><div class="radios"><label><input type="radio" name="mk" value="cost"' + (kind === "cost" ? " checked" : "") + '> \u6210\u672C\u5229\u6DA6\u7387</label><label><input type="radio" name="mk" value="sale"' + (kind === "sale" ? " checked" : "") + '> \u552E\u4EF7\u5229\u6DA6\u7387</label><label><input type="radio" name="mk" value="purchase"' + (kind === "purchase" ? " checked" : "") + '> \u91C7\u8D2D\u5229\u6DA6\u7387</label></div><div class="row"><span>\u76EE\u6807\u503C</span><input type="number" step="0.1" min="-50" max="95" value="' + esc(target) + '"><span class="pct">%</span><button type="button" class="calc-btn" data-act="run-margin">\u8BA1\u7B97</button></div>' + formulaBlock("cost", p, kind) + formulaBlock("sale", p, kind) + formulaBlock("purchase", p, kind) + '<div class="err">' + esc(err || "") + '</div><div class="actions"><button type="button" class="ok" data-act="apply-margin">\u5E94\u7528</button><button type="button" class="cancel" data-act="close-margin">\u53D6\u6D88</button></div></div>';
        placeMarginPopover(pop, anchor);
      }
      function readTarget() {
        var inp = pop.querySelector("input[type=number]");
        target = inp ? inp.value : target;
        var rad = pop.querySelector('input[name="mk"]:checked');
        kind = rad && rad.value || "sale";
        return Number(target);
      }
      function dismiss() {
        if (pop && pop.parentNode) pop.remove();
        document.removeEventListener("mousedown", onDocDown, true);
        window.removeEventListener("resize", onWin, true);
      }
      function onDocDown(ev) {
        if (pop.contains(ev.target)) return;
        if (ev.target && ev.target.closest && ev.target.closest('[data-act="edit-margin"]')) return;
        dismiss();
      }
      function onWin() {
        placeMarginPopover(pop, anchor);
      }
      renderDialog(null, "");
      document.documentElement.appendChild(pop);
      placeMarginPopover(pop, anchor);
      pop.addEventListener("click", function(e) {
        var actEl = e.target && e.target.closest && e.target.closest("[data-act]");
        var act = actEl && actEl.getAttribute("data-act");
        if (act === "close-margin") {
          dismiss();
          return;
        }
        if (act === "run-margin" || act === "apply-margin") {
          var t = readTarget();
          if (!isFinite(t)) {
            renderDialog(null, "\u8BF7\u8F93\u5165\u6709\u6548\u7684\u76EE\u6807\u5229\u6DA6\u7387");
            return;
          }
          var preview = marginPreview(kind, t);
          if (!preview.inv || !preview.inv.ok) {
            renderDialog(null, preview.inv && preview.inv.reason || "\u65E0\u6CD5\u8BA1\u7B97");
            return;
          }
          if (act === "apply-margin") {
            state.form.sellPriceCny = String(preview.inv.sellCny);
            state.form.sellPriceRub = preview.inv.sellRub != null ? String(preview.inv.sellRub) : "";
            state.form.commissionManual = false;
            state.form.sellPriceManual = true;
            state.priceMode = "sale";
            var labels = { sale: "\u552E\u4EF7\u5229\u6DA6\u7387", cost: "\u6210\u672C\u5229\u6DA6\u7387", purchase: "\u91C7\u8D2D\u5229\u6DA6\u7387" };
            state.banner = { ok: true, text: "\u5DF2\u6309 " + t + "% " + (labels[kind] || "") + " \u53CD\u63A8\u552E\u4EF7 " + preview.inv.sellCny + "\xA5\uFF08\u7EDF\u4E00\u53E3\u5F84\uFF1A\u542B OGL \u7535\u5B50\u63A5\u5165\u670D\u52A1\u8D39\uFF09" };
            dismiss();
            recompute();
            render();
            return;
          }
          renderDialog(preview, "");
          var inp = pop.querySelector("input[type=number]");
          if (inp) inp.value = String(t);
        }
      });
      pop.addEventListener("change", function(e) {
        if (e.target && e.target.name === "mk") {
          readTarget();
          target = rateFor(kind);
          renderDialog(null, "");
        }
      });
      setTimeout(function() {
        document.addEventListener("mousedown", onDocDown, true);
        window.addEventListener("resize", onWin, true);
      }, 0);
    }
    function refreshCalcLive(force) {
      var root = document.getElementById(ROOT_ID);
      if (!root || state.tab !== "calc") return;
      if (zlComposing) return;
      var bd = root.querySelector(".mz-bd");
      if (!bd) return;
      var active = document.activeElement;
      var name = active && active.getAttribute && active.getAttribute("data-f");
      if (!force && (name === "purchaseUrl" || name === "shipFrom")) return;
      var pos = null, end = null, typed = null;
      if (active && name) {
        typed = active.value;
        try {
          pos = active.selectionStart;
          end = active.selectionEnd;
        } catch (ePos) {
          pos = (typed || "").length;
          end = pos;
        }
      }
      var html = bannerHtml() + calcHtml();
      bd.innerHTML = html;
      if (name) {
        var el = bd.querySelector('[data-f="' + name + '"]');
        if (el) {
          if (typed != null) el.value = typed;
          el.focus();
          var caret = typeof pos === "number" && pos >= 0 ? pos : (el.value || "").length;
          var caretEnd = typeof end === "number" && end >= 0 ? end : caret;
          try {
            el.setSelectionRange(caret, caretEnd);
          } catch (eSet) {
            try {
              el.setSelectionRange((el.value || "").length, (el.value || "").length);
            } catch (eEnd) {
            }
          }
        }
      }
    }
    function snapshotKey(sku) {
      return SNAPSHOT_KEY_PREFIX + String(sku || "");
    }
    function currentSku() {
      return String(state.item && (state.item.sku || state.item.sourceId) || "");
    }
    function snapshotPayload() {
      return {
        version: SNAPSHOT_VERSION,
        savedAt: Date.now(),
        form: state.form,
        analytics: state.analytics,
        analyticsStatus: state.analyticsStatus,
        analyticsMessage: state.analyticsMessage,
        analyticsVia: state.analyticsVia,
        follow: state.follow,
        dimsSource: state.dimsSource,
        lastProfit: state.lastProfit,
        lastSuggest: state.lastSuggest,
        purchaseCostAuto: state.purchaseCostAuto,
        sourceSort: state.sourceSort,
        copyCapture: state.copyCapture,
        capturedAt: state.capturedAt
      };
    }
    function saveSnapshot(sku) {
      sku = sku || currentSku();
      if (!sku || typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
      var key = snapshotKey(sku);
      var payload = {};
      payload[key] = snapshotPayload();
      try {
        chrome.storage.local.set(payload);
      } catch (e) {
      }
    }
    function applySnapshot(snap) {
      if (!snap || snap.version !== SNAPSHOT_VERSION) return false;
      state.form = Object.assign(defaultForm(), snap.form || {});
      if (!snap.form || snap.form.vatRatePct == null || snap.form.vatRatePct === "") {
        state.form.vatRatePct = "22";
        if (String(state.form.adRate) === "22") state.form.adRate = "5";
      }
      state.analytics = snap.analytics || null;
      state.analyticsStatus = snap.analyticsStatus || "ok";
      state.analyticsMessage = snap.analyticsMessage || "";
      state.analyticsVia = snap.analyticsVia || "";
      state.follow = snap.follow || null;
      state.dimsSource = snap.dimsSource || "";
      state.lastProfit = snap.lastProfit || null;
      state.lastSuggest = snap.lastSuggest || null;
      state.purchaseCostAuto = snap.purchaseCostAuto || null;
      state.copyCapture = snap.copyCapture || null;
      state.capturedAt = snap.capturedAt || 0;
      if (SOURCE_SORT_OPTIONS.some(function(o) {
        return o.key === snap.sourceSort;
      })) state.sourceSort = snap.sourceSort;
      return true;
    }
    function clearSnapshot(sku) {
      sku = sku || currentSku();
      if (!sku || typeof chrome === "undefined" || !chrome.storage || !chrome.storage.local) return;
      try {
        chrome.storage.local.remove(snapshotKey(sku));
      } catch (e) {
      }
    }
    var snapshotTimer = null;
    function scheduleSnapshotSave() {
      clearTimeout(snapshotTimer);
      snapshotTimer = setTimeout(function() {
        saveSnapshot();
      }, 450);
    }
    function render() {
      var root = ensureRoot();
      hideSourceZoom();
      var bd = root.querySelector(".mz-bd");
      root.querySelectorAll(".mz-tab").forEach(function(t) {
        t.classList.toggle("on", t.getAttribute("data-tab") === state.tab);
      });
      syncHeader();
      if (bd) bd.innerHTML = bannerHtml() + (state.tab === "data" ? dataHtml() : state.tab === "settings" ? settingsHtml() : calcHtml());
    }
    function resetForm() {
      var item = state.item;
      var keepUrl = state.form.purchaseUrl;
      var keepShip = state.form.shipFrom;
      var keepShipManual = state.form.shipFromManual;
      var keepWhTarget = state.form.warehouseTarget;
      var keepWhManual = state.form.warehouseManual;
      state.form = defaultForm();
      state.form.purchaseUrl = keepUrl;
      state.form.shipFrom = keepShip;
      state.form.shipFromManual = keepShipManual;
      state.form.warehouseTarget = keepWhTarget;
      state.form.warehouseManual = keepWhManual;
      if (C().loadPrefs) {
        C().loadPrefs().then(function(prefs) {
          applyPrefDefaults(prefs);
          render();
        });
      }
      fetchCloudFeeRates();
      state.priceMode = "sale";
      state.quickMode = "";
      state.gainMode = "";
      state.purQuick = "";
      state.rankQuick = "";
      state.banner = { ok: true, text: "\u5DF2\u91CD\u7F6E\u672C\u6B21\u586B\u5199\uFF0C\u56DE\u5230\u9875\u9762\u91C7\u96C6\u7684\u6570\u636E\uFF08\u91C7\u8D2D\u94FE\u63A5\u4E0E\u53D1\u8D27\u5730\u4FDD\u7559\uFF09" };
      state.dimsSource = "";
      state.sourceCandidates = [];
      clearSnapshot(currentSku());
      if (item) prefillFromItem(item, { resetSell: true, resetDims: true, keepPurchase: false });
      syncDimsIntoAnalytics();
      render();
    }
    var captureTimerId = null;
    function startCaptureTimer() {
      stopCaptureTimer();
      state.captureSec = 0;
      captureTimerId = setInterval(function() {
        state.captureSec += 1;
        var root = document.getElementById(ROOT_ID);
        var capBtn = root && root.querySelector('[data-act="capture"]');
        if (capBtn && state.capturing) {
          capBtn.innerHTML = '<span class="mz-spin">\u27F3</span> \u91C7\u96C6\u4E2D ' + state.captureSec + "s";
        }
      }, 1e3);
    }
    function stopCaptureTimer() {
      if (captureTimerId) {
        clearInterval(captureTimerId);
        captureTimerId = null;
      }
    }
    async function captureItemData(opts) {
      opts = opts || {};
      var sku = currentSku();
      if (!sku) {
        state.banner = { ok: false, text: "\u672A\u8BC6\u522B\u5230\u5546\u54C1 SKU\uFF0C\u65E0\u6CD5\u622A\u6D41" };
        render();
        return;
      }
      if (state.capturing) return;
      state.lastPackError = "";
      state.lastPackVia = "";
      state.banner = { ok: true, text: "\u6B63\u5728\u622A\u6D41\u4EF6\u91CD\u5C3A\u3001\u8425\u9500\u4E0E\u7C7B\u76EE\u5C5E\u6027\u2026" };
      render();
      var capT0 = Date.now();
      var timeout = new Promise(function(resolve) {
        setTimeout(function() {
          resolve({ timeout: true });
        }, 3e4);
      });
      try {
        var res = await Promise.race([loadAnalytics(sku, { forceLive: opts.forceLive !== false }), timeout]);
        if (res && res.timeout) {
          state.capturing = false;
          stopCaptureTimer();
          state.banner = { ok: false, text: "\u622A\u6D41\u8D85\u65F6\uFF0830 \u79D2\uFF09\uFF0C\u53EF\u7A0D\u540E\u70B9\u51FB\u300C\u622A\u6D41\u300D\u91CD\u8BD5" };
        } else {
          saveSnapshot(sku);
          var sec = ((Date.now() - capT0) / 1e3).toFixed(1);
          var viaTxt = state.lastPackVia ? " \xB7 " + state.lastPackVia : "";
          var ccCount = state.copyCapture && state.copyCapture.attributesCount ? state.copyCapture.attributesCount : 0;
          if (!state.form.weightG && state.lastPackError) {
            state.banner = {
              ok: false,
              text: "\u622A\u6D41\u672A\u62FF\u5230\u4EF6\u91CD\u5C3A\uFF08" + sec + "s\uFF09\uFF1A" + state.lastPackError
            };
          } else {
            state.banner = {
              ok: true,
              text: "\u622A\u6D41\u5B8C\u6210\uFF08" + sec + "s" + viaTxt + "\uFF09\uFF1A" + (state.form.weightG ? state.form.weightG + "g" : "\u91CD\u91CF\u5F85\u8865") + (ccCount ? " \xB7 \u5C5E\u6027 " + ccCount + " \u9879" : "")
            };
          }
        }
      } catch (e) {
        state.capturing = false;
        stopCaptureTimer();
        state.banner = { ok: false, text: "\u622A\u6D41\u5931\u8D25\uFF1A" + String(e && e.message || e) };
      }
      render();
    }
    function refreshItemData(opts) {
      opts = opts || {};
      var forceSell = opts.forceSell !== false;
      var api = window.__zlJinheCollectApi;
      if (!api || !api.refresh) {
        state.banner = { ok: false, text: "\u5237\u65B0\u901A\u9053\u672A\u5C31\u7EEA\uFF0C\u8BF7\u5148\u5237\u65B0\u672C\u9875\uFF08F5\uFF09\u518D\u8BD5" };
        render();
        return;
      }
      if (api.isReady && !api.isReady()) {
        state.banner = { ok: false, text: "\u5F53\u524D\u9875\u9762\u6CA1\u8BC6\u522B\u5230\u5546\u54C1 SKU\uFF0C\u8BF7\u786E\u8BA4\u6253\u5F00\u7684\u662F\u5546\u54C1\u8BE6\u60C5\u9875" };
        render();
        return;
      }
      if (state.refreshing) return;
      state.refreshing = true;
      state.banner = { ok: true, text: "\u6B63\u5728\u8BFB\u53D6\u524D\u53F0\u4EF7\u683C\u5E76\u63A8\u7B97\u540E\u53F0\u552E\u4EF7\u2026" };
      render();
      var timeout = new Promise(function(resolve) {
        setTimeout(function() {
          resolve({ ok: false, reason: "\u8BFB\u53D6\u4EF7\u683C\u8D85\u65F6\uFF0810 \u79D2\uFF09\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5" });
        }, 1e4);
      });
      Promise.resolve().then(function() {
        return Promise.race([api.refresh({ priceOnly: true, forceSell }), timeout]);
      }).then(function(res) {
        state.refreshing = false;
        if (res && res.ok === false) {
          state.banner = { ok: false, text: "\u5237\u65B0\u552E\u4EF7\u5931\u8D25\uFF1A" + (res.reason || "\u672A\u8BFB\u5230\u4EF7\u683C\u5B57\u6BB5") };
        } else {
          var api2 = window.__zlJinhePdpApi;
          var st2 = api2 && api2.getState && api2.getState();
          var sell = st2 && st2.form && st2.form.sellPriceCny;
          var it = res && res.item || st2 && st2.item || {};
          if (!sell) {
            var branch = it.backendBranch;
            var why = branch === "INSUFFICIENT" ? "\u9875\u9762\u672A\u540C\u65F6\u7ED9\u51FA\u53EF\u7528\u7684\u7EFF\u6807/\u7070\u6807\u6216\u9ED1\u6807\u4EF7\u683C" : "\u672C\u6B21\u672A\u8BFB\u5230\u4EF7\u683C\u5B57\u6BB5";
            state.banner = { ok: false, text: "\u672A\u63A8\u7B97\u51FA\u540E\u53F0\u552E\u4EF7\uFF1A" + why + "\uFF1B\u8BF7\u786E\u8BA4\u5546\u54C1\u9875\u4EF7\u683C\u5DF2\u52A0\u8F7D\u540E\u518D\u70B9\u5237\u65B0" };
          } else {
            saveSnapshot(currentSku());
            if (it.greenCny != null && it.grayCny != null) {
              state.banner = {
                ok: true,
                text: "\u5DF2\u6309\u7EFF\u6807 \xA5" + it.greenCny + " / \u7070\u6807 \xA5" + it.grayCny + " \u63A8\u7B97\u540E\u53F0\u552E\u4EF7 \xA5" + sell
              };
            } else if (it.blackCny != null) {
              state.banner = {
                ok: true,
                text: "\u5DF2\u6309\u9ED1\u6807 \xA5" + it.blackCny + " \u63A8\u7B97\u540E\u53F0\u552E\u4EF7 \xA5" + sell
              };
            } else {
              state.banner = {
                ok: true,
                text: "\u5DF2\u5237\u65B0\u5E76\u63A8\u7B97\u540E\u53F0\u552E\u4EF7 \xA5" + sell
              };
            }
          }
        }
        render();
      }).catch(function(e) {
        state.refreshing = false;
        state.banner = { ok: false, text: "\u5237\u65B0\u552E\u4EF7\u5931\u8D25\uFF1A" + String(e && e.message || e) };
        render();
      });
    }
    function firstPrefillCny(item) {
      if (!item) return null;
      var cands = [item.backendCny, item.priceCny, item.greenCny, item.grayCny, item.blackCny];
      for (var i = 0; i < cands.length; i++) {
        var v = n(cands[i]);
        if (v != null && v > 0) return v;
      }
      var raw = n(item.price);
      if (raw == null || raw <= 0) return null;
      var rate = state.rate || (C() && C().DEFAULT_RATE || 12.3651);
      var txt = String(item.priceText || item.price || "");
      if (/¥|￥|CNY|人民币/i.test(txt)) return raw;
      if (/₽|RUB|руб/i.test(txt)) return r2(raw / rate);
      if (raw >= 8 && raw / rate < 8) return raw;
      if (raw >= 8) return raw;
      return r2(raw / rate);
    }
    function prefillFromItem(item, opts) {
      opts = opts || {};
      state.item = item;
      var f = state.form;
      var shouldFillSell = !!opts.resetSell || !!opts.forceSell || !f.sellPriceCny || !!opts.recalcSell && !hasExplicitPricing();
      if (shouldFillSell) {
        var prefillCny = firstPrefillCny(item);
        if (prefillCny != null) {
          f.sellPriceCny = String(r2(prefillCny));
          if (opts.forceSell) f.sellPriceManual = false;
          if (!f.commissionManual) {
            f.commissionRate = String(C().pickCommissionRate(sellRubOf(f.sellPriceCny), currentTiers()) || "");
          }
          state.quickMode = "";
          state.gainMode = "";
          state.purQuick = "";
          state.rankQuick = "";
        }
        var rub = item.priceRub != null ? n(item.priceRub) : sellRubOf(f.sellPriceCny);
        f.sellPriceRub = rub != null ? String(rub) : "";
      }
      if (item.purchasePriceCny && !f.purchasePriceCny) f.purchasePriceCny = String(item.purchasePriceCny);
      if (item.purchaseUrl && !f.purchaseUrl) f.purchaseUrl = item.purchaseUrl;
      if (item.shipFrom && !f.shipFromManual) f.shipFrom = item.shipFrom;
      if (opts.resetDims) state.dimsSource = "";
      if ((opts.resetDims || !n(f.weightG)) && item.weightG != null) {
        f.weightG = String(item.weightG);
        if (state.dimsSource !== "manual" && state.dimsSource !== "official") state.dimsSource = "page";
      }
      if (opts.resetDims || !n(f.lengthCm) || !n(f.widthCm) || !n(f.heightCm)) {
        // 前台特性兜底：缺一边也填已有边，不覆盖已填字段
        if (item.lengthCm != null && (opts.resetDims || !n(f.lengthCm))) f.lengthCm = String(item.lengthCm);
        if (item.widthCm != null && (opts.resetDims || !n(f.widthCm))) f.widthCm = String(item.widthCm);
        if (item.heightCm != null && (opts.resetDims || !n(f.heightCm))) f.heightCm = String(item.heightCm);
        if ((item.lengthCm || item.widthCm || item.heightCm) && state.dimsSource !== "manual" && state.dimsSource !== "official") {
          state.dimsSource = "page";
        }
      }
      if (!f.commissionManual) f.commissionRate = String(C().pickCommissionRate(sellRubOf(f.sellPriceCny), currentTiers()) || "");
      recompute();
    }
    function autoSourceImageOf(item) {
      if (item && Array.isArray(item.images)) {
        for (var i = 0; i < item.images.length; i++) {
          var u = String(item.images[i] || "");
          if (/^https?:\/\//i.test(u)) return u;
        }
      }
      try {
        var og = document.querySelector('meta[property="og:image"]');
        if (og && og.content && /^https?:\/\//i.test(og.content)) return String(og.content);
      } catch (e) {
      }
      return "";
    }
    function pickSourcePrice(records) {
      var list = [];
      for (var i = 0; i < (records || []).length; i++) {
        var r = records[i] || {};
        var p = n(r.pricing && r.pricing.price);
        if (p != null && p > 0) {
          list.push({ price: p, url: String(r.sourceUrl || ""), title: String(r.title || "") });
        }
      }
      if (!list.length) return null;
      list.sort(function(a, b) {
        return a.price - b.price;
      });
      var len = list.length;
      var med = len % 2 === 1 ? list[(len - 1) / 2].price : (list[len / 2 - 1].price + list[len / 2].price) / 2;
      var chosen = list[0];
      var bestD = Math.abs(list[0].price - med);
      var bestHasUrl = !!list[0].url;
      for (var j = 1; j < len; j++) {
        var d = Math.abs(list[j].price - med);
        var hasUrl = !!list[j].url;
        if (d < bestD - 1e-9 || Math.abs(d - bestD) <= 1e-9 && hasUrl && !bestHasUrl) {
          chosen = list[j];
          bestD = d;
          bestHasUrl = hasUrl;
        }
      }
      return {
        price: r2(chosen.price),
        url: chosen.url,
        count: len,
        min: list[0].price,
        max: list[len - 1].price,
        median: r2(med)
      };
    }
    function applyTargetProfitPricing(forceApply) {
      var f = state.form;
      if (!forceApply && hasExplicitPricing()) return null;
      if (!(n(f.purchasePriceCny) > 0) || !C() || !C().invertSellForMargin) return null;
      var tgt = targetProfitRate();
      var inv = C().invertSellForMargin(formNums(), tgt);
      if (inv && inv.ok && inv.sellCny > 0) {
        f.sellPriceCny = String(inv.sellCny);
        f.sellPriceRub = inv.sellRub != null ? String(inv.sellRub) : "";
        f.commissionManual = false;
        state.priceMode = "sale";
        state.quickMode = "";
        state.gainMode = "target";
        state.purQuick = "";
        state.rankQuick = "";
        return inv;
      }
      return null;
    }
    function runImageSearchTask(payload, timeoutMs) {
      return new Promise(function(resolve) {
        var settled = false;
        var timer = setTimeout(function() {
          if (settled) return;
          settled = true;
          resolve({ ok: false, error: "\u56FE\u641C\u7B49\u5F85\u8D85\u65F6\uFF08" + Math.round(timeoutMs / 1e3) + "s\uFF09" });
        }, timeoutMs);
        function done(v) {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          resolve(v);
        }
        try {
          if (typeof chrome === "undefined" || !chrome.runtime || !chrome.runtime.sendMessage) {
            done({ ok: false, error: "\u6269\u5C55\u6D88\u606F\u901A\u9053\u4E0D\u53EF\u7528" });
            return;
          }
          chrome.runtime.sendMessage(
            { type: "ZL_OZON_AUTO_SOURCE", payload },
            function(resp) {
              var le = chrome.runtime && chrome.runtime.lastError;
              if (le) {
                done({ ok: false, error: le.message || "\u6D88\u606F\u901A\u9053\u9519\u8BEF" });
                return;
              }
              done(resp || { ok: false, error: "\u540E\u53F0\u65E0\u54CD\u5E94" });
            }
          );
        } catch (e) {
          done({ ok: false, error: String(e && e.message || e) });
        }
      });
    }
    function finishAutoSource(sku, resp, opts) {
      opts = opts || {};
      if (autoSrc.sku !== sku) return;
      if (!opts.manual && !autoSourceEnabled()) return;
      var curSku = String(state.item && (state.item.sku || state.item.sourceId) || "");
      if (curSku && curSku !== sku) return;
      autoSrc.inFlight = false;
      autoSrc.done = true;
      try {
        if (!resp || resp.ok === false) {
          state.banner = { ok: false, text: "\u56FE\u641C\u8D27\u6E90\u5931\u8D25\uFF1A" + String(resp && resp.error || "\u672A\u77E5\u9519\u8BEF") };
          render();
          return;
        }
        if (resp.best || Array.isArray(resp.candidates) && resp.candidates.length) {
          var rawCands = Array.isArray(resp.candidates) ? resp.candidates : resp.best ? [resp.best] : [];
          state.sourceCandidates = rawCands;
          var cands = sortedSourceCandidates();
          state.sourceCandidates = cands;
          verifyTopSource();
          var best = cands[0] || resp.best;
          if (!best || !(Number(best.price) > 0)) {
            state.banner = { ok: false, text: "\u4EE5\u56FE\u641C\u54C1\u672A\u627E\u5230\u6709\u6548\u62A5\u4EF7\u7684 1688 \u8D27\u6E90" };
            render();
            return;
          }
          var f = state.form;
          var existing = n(f.purchasePriceCny);
          var policyLabel = (SOURCE_SORT_OPTIONS.find(function(o) {
            return o.key === state.sourceSort;
          }) || {}).label || state.sourceSort;
          if (!opts.force && existing != null && existing > 0) {
            state.banner = {
              ok: true,
              kind: "cache",
              text: "\u91C7\u8D2D\u6210\u672C\u5DF2\u6709 \xA5" + existing + "\uFF0C" + policyLabel + " \u5907\u9009\u8D27\u4EF7 \xA5" + best.price + (best.shipFrom ? "\uFF08" + best.shipFrom + "\uFF09" : "") + (best.matchScore != null ? " \xB7 \u7EFC\u5408\u5339\u914D " + best.matchScore + " \u5206" : "") + "\uFF0C\u53EF\u5728\u4E0B\u65B9\u5207\u6362"
            };
            render();
            return;
          }
          fillPurchaseCost(best.price, best, null, !!opts.force);
          if (best.url) f.purchaseUrl = best.url;
          if (best.shipFrom && !f.shipFromManual && (!f.shipFrom || f.shipFrom === "\u4E2D\u56FD" || opts.force)) {
            f.shipFrom = best.shipFrom;
            if (opts.force) syncWarehouseOnOriginChange(best.shipFrom);
          }
          recompute();
          var autoPriced = applyTargetProfitPricing(!!opts.force);
          recompute();
          var invTxt = autoPriced && autoPriced.sellCny ? "\uFF0C\u5DF2\u6309 " + targetProfitRate() + "% \u552E\u4EF7\u5229\u6DA6\u7387\u5B9A\u4EF7 \xA5" + autoPriced.sellCny : "";
          var bFr = candFreightCostOf(best);
          state.banner = {
            ok: true,
            kind: "cache",
            text: "\u4EE5\u56FE\u641C\u54C1\u5B8C\u6210\uFF08" + (resp.channel || best.source || "aiprice/1688") + "\uFF09\xB7 " + policyLabel + "\uFF1A\u8D27\u4EF7 \xA5" + best.price + (bFr == null ? "\uFF0C\u8FD0\u8D39\u5F85\u6838\u5BF9" : " + \u8FD0\u8D39 \xA5" + bFr) + (best.shipFrom ? " \xB7 " + best.shipFrom : "") + (best.matchScore != null ? " \xB7 \u7EFC\u5408\u5339\u914D " + best.matchScore + " \u5206" : "") + (best.visualScore != null ? " \xB7 \u89C6\u89C9 " + best.visualScore : "") + invTxt
          };
          render();
          return;
        }
        var result = resp.result;
        if (result == null) {
          autoSrc.done = false;
          state.banner = { ok: false, text: "\u540E\u53F0\u5DF2\u6709\u4EFB\u52A1\u5728\u6267\u884C\uFF0C\u672C\u6B21\u672A\u56FE\u641C\uFF1B\u7A0D\u540E\u53EF\u518D\u6253\u5F00\u9762\u677F\u6216\u70B9\u300C\u4EE5\u56FE\u641C\u8D27\u300D\u91CD\u8BD5" };
          render();
          return;
        }
        var records = result.records || [];
        var picked = pickSourcePrice(records);
        var warns = result.warnings || [];
        var why = "";
        for (var wi = warns.length - 1; wi >= 0; wi--) {
          var w = String(warns[wi] || "");
          if (!w) continue;
          if (/已走 URL 快通道|该平台无 URL 快通道|尚未实盘校准/.test(w)) continue;
          why = w;
          break;
        }
        if (!why && warns.length) why = String(warns[warns.length - 1] || "");
        if (!picked) {
          state.banner = {
            ok: false,
            text: "\u56FE\u641C\u65E0\u53EF\u7528\u8D27\u6E90\u4EF7\uFF08" + records.length + " \u6761\u5019\u9009\uFF09" + (why ? "\uFF1A" + why : "")
          };
          render();
          return;
        }
        var f2 = state.form;
        var existing2 = n(f2.purchasePriceCny);
        if (!opts.force && existing2 != null && existing2 > 0) {
          state.banner = {
            ok: true,
            text: "\u91C7\u8D2D\u6210\u672C\u5DF2\u6709 \xA5" + existing2 + "\uFF0C\u672A\u8986\u76D6\u56FE\u641C\u7ED3\u679C\u8D27\u4EF7 \xA5" + picked.price + "\uFF08" + picked.count + " \u6761\u5019\u9009\uFF09"
          };
          render();
          return;
        }
        fillPurchaseCost(picked.price, null, null, !!opts.force);
        if (picked.url && (!f2.purchaseUrl || opts.force)) f2.purchaseUrl = picked.url;
        recompute();
        applyTargetProfitPricing(!!opts.force);
        recompute();
        state.banner = {
          ok: true,
          text: "\u56FE\u641C\u5DF2\u81EA\u52A8\u586B\u91C7\u8D2D\u6210\u672C \xA5" + state.form.purchasePriceCny + "\uFF08" + picked.count + " \u6761\u5019\u9009\uFF0C\u4E2D\u4F4D \xA5" + picked.median + "\uFF0C\u533A\u95F4 \xA5" + r2(picked.min) + "\u2013\xA5" + r2(picked.max) + "\uFF09"
        };
        render();
      } catch (e) {
        state.banner = { ok: false, text: "\u56FE\u641C\u56DE\u586B\u5F02\u5E38\uFF1A" + String(e && e.message || e) };
        render();
      }
    }
    function maybeAutoSource(item, opts) {
      return; // open-source: source search is a full-version feature (button shows prompt)
      opts = opts || {};
      try {
        var forceSearch = !!opts.forceSearch || !!opts.force;
        if (!opts.manual && !autoSourceEnabled()) return;
        if (!forceSearch && (autoSrc.inFlight || autoSrc.done)) return;
        var sku = String(item && (item.sku || item.sourceId) || "");
        if (!sku) return;
        if (!forceSearch && sku !== autoSrc.sku) return;
        autoSrc.sku = sku;
        var f = state.form;
        var have = n(f.purchasePriceCny);
        if (!forceSearch && have != null && have > 0) {
          autoSrc.done = true;
          return;
        }
        var img = autoSourceImageOf(item);
        if (!img) return;
        autoSrc.inFlight = true;
        state.banner = {
          ok: true,
          kind: "source-loading",
          text: "\u6B63\u5728\u4EE5\u56FE\u641C\u54C1\uFF0C\u6B63\u5728\u5C1D\u8BD5\u5E2E\u4F60\u627E\u5230\u5339\u914D\u5EA6\u8F83\u9AD8\u7684\u8D27\u6E90\uFF08AiPrice / 1688\uFF09\u2026\u65E0\u9700\u5237\u65B0\u9875\u9762"
        };
        render();
        runImageSearchTask({
          platform: "aiprice",
          imageUrl: img,
          title: String(item && (item.originalTitle || item.title) || ""),
          ozonPriceCny: firstPrefillCny(item) || n(f.sellPriceCny) || 0,
          sortPolicy: state.sourceSort,
          limit: 20
        }, AUTO_SRC_TIMEOUT_MS).then(function(resp) {
          finishAutoSource(sku, resp, opts);
        }).catch(function(e) {
          if (autoSrc.sku !== sku) return;
          autoSrc.inFlight = false;
          autoSrc.done = true;
          state.banner = { ok: false, text: "\u56FE\u641C\u8D27\u6E90\u5931\u8D25\uFF1A" + String(e && e.message || e) };
          render();
        });
      } catch (e) {
        autoSrc.inFlight = false;
      }
    }
    function baseAnalyticsCard() {
      var item = state.item || {};
      var follow = state.follow || {};
      return {
        sku: String(item.sku || item.sourceId || ""),
        category: item.category || "",
        brand: item.brand || "",
        custom_volume: volumeTextOf(),
        custom_weight: weightTextOf(),
        lengthCm: n(state.form.lengthCm),
        widthCm: n(state.form.widthCm),
        heightCm: n(state.form.heightCm),
        weightG: n(state.form.weightG),
        follow_info: follow.text || "",
        follow_min_price: follow.minPrice,
        follow_max_price: follow.maxPrice,
        follow_count: follow.count || 0
      };
    }
    function dumpHintHtml() {
      var card = state.analytics;
      var presence = card && card._rawPresence || {};
      var fields = presence.fields || {};
      var follow = state.follow || {};
      function yn(v) {
        return v == null || v === "" || v === "--" ? "\u65E0" : "\u6709";
      }
      var dyn = yn(fields.salesDynamics != null ? fields.salesDynamics : card && card.salesDynamics);
      var created = yn(fields.nullableCreateDate || fields.createDate || fields.createdAt || (card && card.nullableCreateDate !== "\u6682\u65E0\u6570\u636E" ? card && card.nullableCreateDate : null));
      var searchC = yn(fields.searchConv || fields.searchConversion || fields.searchConversionRate || card && card.searchConv);
      var nFollow = follow.count || follow.sellers && follow.sellers.length || 0;
      var nLog = state.intercept && state.intercept.log && state.intercept.log.length || 0;
      var html = '<div class="mz-hint mz-dump" data-key="dump">';
      html += "\u63A5\u53E3\u6838\u9A8C\uFF1A\u6708\u5468\u8F6C=" + dyn + " \u4E0A\u67B6\u65F6\u95F4=" + created + " \u641C\u7D22\u8F6C\u5316=" + searchC + " \u8DDF\u5356=" + nFollow + " \u622A\u6D41=" + nLog + "\u6761";
      html += '<button type="button" data-act="copy-dump">\u590D\u5236\u53D6\u6570\u65E5\u5FD7</button></div>';
      return html;
    }
    function buildDumpText() {
      var card = state.analytics || {};
      var item = state.item || {};
      var pack = {
        version: VERSION,
        sku: item.sku || card.sku || "",
        url: typeof location !== "undefined" ? location.href : "",
        via: state.analyticsVia || "",
        dimsSource: state.dimsSource || "",
        form: {
          weightG: state.form && state.form.weightG,
          lengthCm: state.form && state.form.lengthCm,
          widthCm: state.form && state.form.widthCm,
          heightCm: state.form && state.form.heightCm
        },
        display: {
          salesDynamics: card.salesDynamics,
          nullableCreateDate: card.nullableCreateDate,
          searchConv: card.searchConv,
          follow_info: card.follow_info,
          follow_min_price: card.follow_min_price,
          follow_max_price: card.follow_max_price,
          custom_volume: card.custom_volume,
          custom_weight: card.custom_weight,
          qtyViewPdp: card.qtyViewPdp,
          soldCount: card.soldCount,
          sellerName: card.sellerName,
          brand: card.brand,
          article: card.article,
          canCopy: card.canCopy,
          copySource: card.copySource,
          copyReason: card.copyReason,
          redemptionShare: card.redemptionShare,
          convViewToOrder: card.convViewToOrder,
          score: C() && C().scoreFollowWorth ? C().scoreFollowWorth(card, { follow: state.follow }) : null
        },
        rawPresence: card._rawPresence || null,
        follow: state.follow ? {
          count: state.follow.count,
          minPrice: state.follow.minPrice,
          maxPrice: state.follow.maxPrice,
          text: state.follow.text,
          pagesFetched: state.follow.pagesFetched,
          sellerNames: (state.follow.sellers || []).slice(0, 8).map(function(s) {
            return s && (s.name || s.sellerName || s.sku);
          })
        } : null,
        intercept: state.intercept || null
      };
      try {
        return JSON.stringify(pack, null, 2);
      } catch (e) {
        return String(e);
      }
    }
    function syncDimsIntoAnalytics() {
      var base = baseAnalyticsCard();
      if (!state.analytics) {
        state.analytics = base;
        return;
      }
      var a = state.analytics;
      if (base.custom_volume) a.custom_volume = base.custom_volume;
      if (base.custom_weight) a.custom_weight = base.custom_weight;
      if (base.lengthCm != null) a.lengthCm = base.lengthCm;
      if (base.widthCm != null) a.widthCm = base.widthCm;
      if (base.heightCm != null) a.heightCm = base.heightCm;
      if (base.weightG != null) a.weightG = base.weightG;
      if (base.category && (!a.category || a.category === "\u6682\u65E0\u6570\u636E")) a.category = base.category;
      if (base.brand && (!a.brand || a.brand === "\u6682\u65E0\u6570\u636E")) a.brand = base.brand;
      if (base.sku && !a.sku) a.sku = base.sku;
      if (base.follow_info && (!a.follow_info || a.follow_info === "\u6682\u65E0\u6570\u636E")) a.follow_info = base.follow_info;
      if (base.follow_min_price != null) a.follow_min_price = base.follow_min_price;
      if (base.follow_max_price != null) a.follow_max_price = base.follow_max_price;
    }
    function applyOfficialDims(pack) {
      if (!pack || state.dimsSource === "manual") return false;
      var changed = false;
      if (pack.weightG) {
        state.form.weightG = String(pack.weightG);
        changed = true;
      }
      if (pack.lengthCm) {
        state.form.lengthCm = String(pack.lengthCm);
        changed = true;
      }
      if (pack.widthCm) {
        state.form.widthCm = String(pack.widthCm);
        changed = true;
      }
      if (pack.heightCm) {
        state.form.heightCm = String(pack.heightCm);
        changed = true;
      }
      if (changed) {
        state.dimsSource = "official";
        state.form.freightManual = false;
        recompute();
        syncDimsIntoAnalytics();
      }
      return changed;
    }
    var analyticsRun = { sku: "", seq: 0, promise: null, completedAt: 0 };
    async function loadAnalytics(sku, opts) {
      opts = opts || {};
      sku = String(sku || "");
      if (!sku || !C()) return;
      if (!opts.forceLive && analyticsRun.sku === sku && analyticsRun.promise) {
        return analyticsRun.promise;
      }
      var mySeq = ++analyticsRun.seq;
      analyticsRun.sku = sku;
      var isStale = function() {
        return mySeq !== analyticsRun.seq || currentSku() !== sku;
      };
      var renderNow = function() {
        if (isStale()) return;
        var rootEl = document.getElementById(ROOT_ID);
        if (rootEl && rootEl.classList.contains("zl-open")) render();
      };
      state.capturing = true;
      startCaptureTimer();
      syncHeader();
      state.analyticsStatus = "loading";
      state.analyticsMessage = "";
      syncDimsIntoAnalytics();
      var runPromise = (async function() {
        if (C().fetchOtherOffers) {
          C().fetchOtherOffers(sku, {
            rate: state.rate,
            productId: state.item && (state.item.productId || state.item.sourceId) || sku,
            maxPages: 4,
            maxSellers: 50,
            timeoutMs: 6e3
          }).then(function(follow) {
            if (isStale() || !follow) return;
            if (follow.sellers && follow.sellers.length || follow.count) state.follow = follow;
            else if (!state.follow) state.follow = follow;
            if (state.analytics) {
              state.analytics.follow_info = follow.text || state.analytics.follow_info || "";
              if (follow.minPrice != null) state.analytics.follow_min_price = follow.minPrice;
              if (follow.maxPrice != null) state.analytics.follow_max_price = follow.maxPrice;
            }
            recompute();
            syncDimsIntoAnalytics();
            saveSnapshot(sku);
            renderNow();
          }).catch(function() {
          });
        }
        var needOfficial = !!opts.forceLive || state.dimsSource !== "official" && state.dimsSource !== "manual" || !state.copyCapture;
        var taskPack = (async function() {
          if (!needOfficial || !C().requestOfficialPackaging) return;
          try {
            var pack = await C().requestOfficialPackaging(sku, { forceLive: !!opts.forceLive });
            if (isStale()) return;
            var copyFlag = null;
            if (pack && pack.via) state.lastPackVia = String(pack.via);
            if (pack && pack.ok) {
              state.lastPackError = "";
              if (state.dimsSource !== "manual") applyOfficialDims(pack);
              if (pack.netWeightG && state.analytics) state.analytics.netWeightG = pack.netWeightG;
              if (pack.copyCapture) state.copyCapture = pack.copyCapture;
              state.capturedAt = Date.now();
              if (pack.isCopyAllowed === true || pack.isCopyAllowed === false) copyFlag = pack.isCopyAllowed;
              saveSnapshot(sku);
              syncHeader();
              renderNow();
            } else {
              state.lastPackError = pack && (pack.message || pack.error) || "\u5356\u5BB6\u901A\u9053\u65E0\u8FD4\u56DE";
              if (pack && (pack.error === "NO_SELLER_TAB" || pack.error === "NO_COMPANY_ID") && !n(state.form.weightG)) {
                if (!state.analyticsMessage) state.analyticsMessage = pack.message || "\u5B98\u65B9\u5305\u88C5\u4EF6\u91CD\u5C3A\u9700\u5728\u540C\u4E00 Chrome \u767B\u5F55\u5356\u5BB6\u540E\u53F0";
              }
            }
            if (copyFlag == null && C().requestSearchCopyFlag) {
              C().requestSearchCopyFlag(sku).then(function(sf) {
                if (isStale()) return;
                if (sf && (sf.isCopyAllowed === true || sf.isCopyAllowed === false)) {
                  applyCopyFlag(sf.isCopyAllowed);
                  renderNow();
                }
              }).catch(function() {
              });
            } else if (copyFlag != null) {
              applyCopyFlag(copyFlag);
              renderNow();
            }
          } catch (ePack) {
          }
        })();
        var taskSales = (async function() {
          try {
            var resp = await C().requestSellerAnalytics(sku, { forceLive: !!opts.forceLive });
            if (isStale()) return;
            if (resp && resp.via) state.analyticsVia = resp.via;
            if (!resp || !resp.ok) {
              var err = resp && (resp.error || resp.message) || "";
              if ((resp && resp.error) === "NO_SELLER_TAB" || /NO_SELLER_TAB|NO_COMPANY_ID|卖家后台/.test(String(err))) {
                state.analyticsStatus = "no-seller";
                state.analyticsMessage = resp && resp.message || "\u8BF7\u5728\u540C\u4E00\u4E2A Chrome \u7A97\u53E3\u6253\u5F00\u5E76\u767B\u5F55\u5356\u5BB6\u540E\u53F0 seller.lotmi-market.com\uFF08\u5206\u6790 \u2192 Ozon \u4E0A\u7684\u5546\u54C1\uFF09\u540E\u67E5\u770B\u66DD\u5149/\u70B9\u51FB/\u52A0\u8D2D\u7B49\u6570\u636E";
              } else {
                state.analyticsStatus = "empty";
                state.analyticsMessage = err || "\u6682\u65E0\u6570\u636E";
              }
              state.analytics = Object.assign(baseAnalyticsCard(), state.analytics || {}, {
                sku,
                follow_info: state.follow && state.follow.text || "",
                follow_min_price: state.follow && state.follow.minPrice,
                follow_max_price: state.follow && state.follow.maxPrice
              });
              syncDimsIntoAnalytics();
            } else {
              var raw = resp.item || resp.data && resp.data.items && resp.data.items[0] || null;
              if (!raw) {
                state.analyticsStatus = "empty";
                state.analyticsMessage = "\u5356\u5BB6\u540E\u53F0\u672A\u8FD4\u56DE\u8BE5 SKU \u7684\u5206\u6790\u6570\u636E\uFF08\u53EF\u5728\u300COzon \u4E0A\u7684\u5546\u54C1\u300D\u4E2D\u641C\u7D22\u8BE5\u8D27\u53F7\u6838\u5BF9\uFF09";
                state.analytics = Object.assign(baseAnalyticsCard(), state.analytics || {}, { sku });
                syncDimsIntoAnalytics();
              } else {
                var mapped = C().mapWhatToSellItem(raw, {
                  sku,
                  follow: state.follow,
                  category_commission: resp.category_commission,
                  cnyToRubRate: state.rate,
                  category: state.item && state.item.category,
                  brand: state.item && state.item.brand,
                  weightG: n(state.form.weightG),
                  lengthCm: n(state.form.lengthCm),
                  widthCm: n(state.form.widthCm),
                  heightCm: n(state.form.heightCm),
                  weightText: weightTextOf(),
                  volumeText: volumeTextOf()
                });
                state.analytics = mapped;
                state.analyticsStatus = mapped && mapped._hasSales ? "ok" : "empty";
                if (mapped && mapped._hasSales) state.analyticsMessage = "";
                else state.analyticsMessage = state.analyticsMessage || "\u5DF2\u8FDE\u63A5\u5356\u5BB6\u540E\u53F0\uFF0C\u4F46\u8BE5 SKU \u6682\u65E0\u66DD\u5149/\u9500\u91CF\u6307\u6807";
                var attrDims = C().dimsFromWhatToSellAttributes && raw.attributes ? C().dimsFromWhatToSellAttributes(raw.attributes) : null;
                if (attrDims && (attrDims.weightG || attrDims.lengthCm || attrDims.widthCm || attrDims.heightCm) && state.dimsSource !== "official" && state.dimsSource !== "manual") {
                  applyOfficialDims(attrDims);
                } else if (state.dimsSource !== "manual" && state.dimsSource !== "official") {
                  // marketing/what_to_sell dims auto-fill into freight+profit calc (missing fields only)
                  var filledDims = false;
                  if (mapped.weightG && !n(state.form.weightG)) { state.form.weightG = String(mapped.weightG); filledDims = true; }
                  if (mapped.lengthCm && !n(state.form.lengthCm)) { state.form.lengthCm = String(mapped.lengthCm); filledDims = true; }
                  if (mapped.widthCm && !n(state.form.widthCm)) { state.form.widthCm = String(mapped.widthCm); filledDims = true; }
                  if (mapped.heightCm && !n(state.form.heightCm)) { state.form.heightCm = String(mapped.heightCm); filledDims = true; }
                  if (filledDims) {
                    state.dimsSource = "official";
                    state.form.freightManual = false;
                    recompute();
                  }
                }
                if (!state.form.commissionManual && mapped.rfbs_leq_1500) {
                  state.form.commissionRate = String(C().pickCommissionRate(sellRubOf(state.form.sellPriceCny), currentTiers()) || "");
                }
                syncDimsIntoAnalytics();
              }
            }
            fetchUnifiedProductScore();
            saveSnapshot(sku);
            renderNow();
          } catch (e) {
            if (isStale()) return;
            state.analyticsStatus = "empty";
            state.analyticsMessage = String(e && e.message || e);
            if (!state.analytics) state.analytics = baseAnalyticsCard();
            syncDimsIntoAnalytics();
            renderNow();
          }
        })();
        try {
          await Promise.allSettled([taskPack, taskSales]);
        } finally {
          if (!isStale()) {
            state.capturing = false;
            stopCaptureTimer();
            syncHeader();
          }
        }
        if (isStale()) return;
        syncDimsIntoAnalytics();
        fetchUnifiedProductScore();
        renderNow();
      })();
      analyticsRun.promise = runPromise;
      try {
        await runPromise;
      } finally {
        if (analyticsRun.seq === mySeq) {
          analyticsRun.promise = null;
          analyticsRun.completedAt = Date.now();
        }
      }
    }
    function currentPriceRub() {
      var item = state.item || {};
      var card = state.analytics || {};
      var r = n(item.priceRub) || n(card.avgPrice) || n(card.avg_price);
      if (r != null && r > 0) return r;
      var cny = firstPrefillCny(item) || n(state.form && state.form.sellPriceCny);
      var fx = C() && C().DEFAULT_FX_RUB_PER_CNY || 12.5;
      return cny != null && cny > 0 ? r2(cny * fx) : null;
    }
    function computeUnifiedWorth(card) {
      card = card || state.analytics || {};
      var priceRub = currentPriceRub();
      var fx = C() && C().DEFAULT_FX_RUB_PER_CNY || 12.5;
      var local = C() && C().scoreFollowWorth ? C().scoreFollowWorth(card, { follow: state.follow, priceRub, fxRate: fx }) : null;
      var sv = state.serverScore;
      var curSku = String(state.item && (state.item.sku || state.item.sourceId) || "");
      if (sv && sv.ok && (!sv._sku || !curSku || sv._sku === curSku)) {
        var abn = !!(sv.abnormalPrice || priceRub != null && priceRub > 0 && priceRub < 300);
        var rawScore = sv.score != null ? Number(sv.score) : sv.followScore != null ? Number(sv.followScore) : local ? local.score : 0;
        var finalScore = abn ? Math.min(rawScore, 30) : rawScore;
        var grade = abn ? "\u89C2\u671B" : sv.grade || local && local.grade || (finalScore >= 75 ? "\u503C\u5F97\u8DDF" : finalScore >= 55 ? "\u53EF\u4EE5\u8DDF" : finalScore >= 40 ? "\u4E00\u822C" : "\u89C2\u671B");
        return {
          score: finalScore,
          followScore: sv.followScore != null ? abn ? Math.min(Number(sv.followScore), 30) : Number(sv.followScore) : finalScore,
          grade,
          advice: abn ? "\u26A0 \u5F02\u5E38\u4F4E\u4EF7\uFF08" + (priceRub != null ? Math.round(priceRub) + "\u20BD" : "<300\u20BD") + "\uFF09\uFF0C\u5DF2\u5F3A\u5236\u964D\u7EA7\u89C2\u671B\u5E76\u5C01\u9876 \u226430 \u5206\u3002" : sv.advice || local && local.advice || "",
          strategyTag: abn ? "watch" : sv.strategyTag || local && local.strategyTag || "watch",
          abnormalPrice: abn,
          dims: sv.dims || local && local.dims || {},
          coverage: sv.coverage != null ? sv.coverage : local && local.coverage,
          modelVersion: sv.modelVersion || local && local.modelVersion || "2026-12-05.3",
          parts: local ? local.parts : [],
          canCopy: local ? local.canCopy : card.canCopy,
          fromServer: true
        };
      }
      return local;
    }
    async function fetchUnifiedProductScore() { return null; /* open-source: local score in ozon-core only */ }
    function applyPickedSourceFromModal(picked) {
      if (!picked) return;
      var f = state.form;
      if (picked.sourceUrl) f.purchaseUrl = picked.sourceUrl;
      if (picked.shipFrom && !f.shipFromManual) {
        f.shipFrom = picked.shipFrom;
        syncWarehouseOnOriginChange(picked.shipFrom);
      }
      if (picked.weightG != null && Number(picked.weightG) > 0) {
        f.weightG = String(picked.weightG);
        if (!(picked.usedOzonDims && state.dimsSource === "official")) state.dimsSource = "manual";
      }
      if (picked.lengthCm != null && Number(picked.lengthCm) > 0) f.lengthCm = String(picked.lengthCm);
      if (picked.widthCm != null && Number(picked.widthCm) > 0) f.widthCm = String(picked.widthCm);
      if (picked.heightCm != null && Number(picked.heightCm) > 0) f.heightCm = String(picked.heightCm);
      if (picked.lengthCm || picked.widthCm || picked.heightCm) {
        if (!(picked.usedOzonDims && state.dimsSource === "official")) state.dimsSource = "manual";
      }
      if (!f.freightManual) {
        var est = C().estimateFreightCny(n(f.weightG), n(f.lengthCm), n(f.widthCm), n(f.heightCm), freightOpts());
        f.freightCny = est.freightCny != null ? String(est.freightCny) : "";
      }
      var frObj = picked.freightCny != null ? { free: Number(picked.freightCny) === 0, cost: Number(picked.freightCny) } : null;
      if (Array.isArray(picked.candidates) && picked.candidates.length) {
        state.sourceCandidates = picked.candidates;
      }
      state.sourceVerify = {
        state: "ok",
        auto: false,
        offerId: picked.offerId || "",
        sourceUrl: picked.sourceUrl || f.purchaseUrl || "",
        title: picked.title || "",
        specId: picked.specId || null,
        skuId: picked.skuId || null,
        specName: picked.specName || "",
        specImage: picked.specImage || "",
        price: picked.purchasePriceCny,
        freight: frObj,
        skus: Array.isArray(picked.specs) ? picked.specs.map(function(s) {
          var d = s.dims && typeof s.dims === "object" ? s.dims : {};
          var lVal = s.lengthCm != null ? s.lengthCm : d.lengthCm != null ? d.lengthCm : d.length;
          var wVal = s.widthCm != null ? s.widthCm : d.widthCm != null ? d.widthCm : d.width;
          var hVal = s.heightCm != null ? s.heightCm : d.heightCm != null ? d.heightCm : d.height;
          return {
            skuId: s.skuId || null,
            name: s.name || "",
            price: s.price,
            image: s.imageUrl || s.image || null,
            weightG: s.weightG != null ? s.weightG : d.weightG,
            lengthCm: lVal,
            widthCm: wVal,
            heightCm: hVal,
            specMatchScore: s.specMatchScore != null ? s.specMatchScore : null,
            visualScore: s.visualScore != null ? s.visualScore : null,
            colorScore: s.colorScore != null ? s.colorScore : null
          };
        }) : [],
        shipFrom: picked.shipFrom || "",
        videoUrl: String(picked.videoUrl || "").trim(),
        hasVideo: Boolean(picked.hasVideo || picked.videoUrl),
        weightG: picked.weightG,
        lengthCm: picked.lengthCm,
        widthCm: picked.widthCm,
        heightCm: picked.heightCm
      };
      if (picked.purchasePriceCny != null && Number(picked.purchasePriceCny) > 0) {
        fillPurchaseCost(picked.purchasePriceCny, { freight: frObj }, null, true);
        applyTargetProfitPricing(true);
      }
      syncDimsIntoAnalytics();
      recompute();
      scheduleSnapshotSave();
      state.banner = {
        ok: true,
        kind: "cache",
        text: picked.savedLocally ? "\u5DF2\u540C\u6B65\u81F3\u4E2D\u53F0\u5019\u9009\u6C60\u4E0E\u9884\u4E0A\u67B6\uFF0C\u968F\u65F6\u53EF\u5728\u684C\u9762\u7AEF\u7EE7\u7EED\u4E0A\u67B6\uFF08\u5DF2\u56DE\u586B\u9762\u677F\u5E76\u91CD\u7B97\u5229\u6DA6\uFF09" : "\u5DF2\u56DE\u586B\u9009\u5B9A\u8D27\u6E90" + (picked.specName ? " \xB7 \u89C4\u683C\u300C" + picked.specName + "\u300D" : "") + "\u5E76\u91CD\u7B97\u5229\u6DA6"
      };
      render();
    }
    function openFullscreenImageModal() {
      var modalApi = window.__ZL_IMG_SOURCE_MODAL__;
      if (!modalApi || typeof modalApi.open !== "function") {
        state.banner = { ok: false, text: "\u5168\u5C4F\u641C\u6E90\u5F39\u7A97\u6A21\u5757\u672A\u52A0\u8F7D\uFF0C\u8BF7\u5237\u65B0\u9875\u9762\u540E\u91CD\u8BD5" };
        render();
        return;
      }
      var item = state.item || {};
      var card = state.analytics || {};
      var f = state.form;
      var sv = state.sourceVerify || {};
      var frCost = sv.freight && (sv.freight.free ? 0 : n(sv.freight.cost));
      modalApi.open({
        ozon: {
          sku: String(item.sku || item.sourceId || ""),
          title: item.title || item.originalTitle || "",
          originalTitle: item.originalTitle || item.title || "",
          priceRub: currentPriceRub(),
          priceCny: firstPrefillCny(item) || n(f.sellPriceCny),
          imageUrl: autoSourceImageOf(item),
          images: Array.isArray(item.images) ? item.images : [],
          url: item.url || location.href,
          category: item.category || "",
          brand: card.brand || item.brand || "",
          weightG: n(f.weightG) || item.weightG,
          lengthCm: n(f.lengthCm) || item.lengthCm,
          widthCm: n(f.widthCm) || item.widthCm,
          heightCm: n(f.heightCm) || item.heightCm,
          dimsSource: state.dimsSource || (item.weightG || item.lengthCm ? "page" : ""),
          deliveryType: card.salesSchema || "",
          salesSchema: card.salesSchema || "",
          soldCount: card.soldCount,
          views: card.views,
          convViewToOrder: card.convViewToOrder,
          convToCartPdp: card.convToCartPdp,
          redemptionShare: card.redemptionShare,
          followCount: state.follow && state.follow.count,
          createDays: card.createDays
        },
        unifiedScore: computeUnifiedWorth(card),
        initialSource: {
          purchaseUrl: f.purchaseUrl || "",
          purchasePriceCny: n(f.purchasePriceCny),
          freightCny: frCost,
          shipFrom: f.shipFrom || "",
          weightG: n(f.weightG),
          lengthCm: n(f.lengthCm),
          widthCm: n(f.widthCm),
          heightCm: n(f.heightCm),
          specName: sv.specName || "",
          specImage: sv.specImage || "",
          specs: Array.isArray(sv.skus) ? sv.skus : [],
          candidates: Array.isArray(state.sourceCandidates) ? state.sourceCandidates : [],
          sortPolicy: state.sourceSort || "match_desc"
        },
        onApply: applyPickedSourceFromModal
      });
    }
    var SHIP_GZ_REGION = /广东|深圳|广州|东莞|佛山|汕头|揭阳|中山|惠州|福建|湖南|广西|海南|四川|重庆|贵州|云南|西藏/;
    var SHIP_JX_REGION = /浙江|金华|义乌|台州|杭州|宁波|上海|江苏|苏州|南京|无锡|安徽|江西|河北|保定|北京|天津|山东|河南|湖北|山西|陕西|辽宁|吉林|黑龙江|内蒙古|甘肃|青海|宁夏|新疆/;
    function classifyShipFromTarget(shipFrom) {
      var sf = String(shipFrom || "").trim();
      if (!sf) return { target: "jiaxing", matched: false };
      if (SHIP_GZ_REGION.test(sf)) return { target: "guangzhou", matched: true };
      if (SHIP_JX_REGION.test(sf)) return { target: "jiaxing", matched: true };
      return { target: "jiaxing", matched: false };
    }
    function effectiveWarehouseTarget(form) {
      var f = form || state.form;
      if (f && f.warehouseManual && (f.warehouseTarget === "jiaxing" || f.warehouseTarget === "guangzhou")) {
        return { target: f.warehouseTarget, source: "manual", matched: true };
      }
      var m = classifyShipFromTarget(f && f.shipFrom);
      return {
        target: m.target === "guangzhou" ? "guangzhou" : "jiaxing",
        source: m.matched ? "auto" : "default",
        matched: !!m.matched
      };
    }
    function warehouseMeta(form) {
      var f = form || state.form;
      var info = effectiveWarehouseTarget(f);
      var label = info.target === "guangzhou" ? "\u5E7F\u5DDE\u4ED3" : "\u5609\u5174\u4ED3";
      var cls = "zl-wh-sel " + (info.target === "guangzhou" ? "gz" : "jx") + (info.source === "manual" ? " manual" : "");
      var title = info.source === "manual" ? "\u5DF2\u4EBA\u5DE5\u9009\u62E9\uFF1A" + label + "\uFF08\u70B9\u51FB\u53EF\u5207\u6362\u5609\u5174\u4ED3 / \u5E7F\u5DDE\u4ED3\uFF09" : info.source === "auto" ? "\u5DF2\u6309\u53D1\u8D27\u5730\u300C" + String(f && f.shipFrom || "").trim() + "\u300D\u81EA\u52A8\u5339\u914D\uFF1A" + label + "\uFF08\u70B9\u51FB\u53EF\u4EBA\u5DE5\u4FEE\u6539\uFF09" : "\u672A\u586B\u5199\u5177\u4F53\u53D1\u8D27\u5730\uFF0C\u9ED8\u8BA4\uFF1A\u5609\u5174\u4ED3\uFF08\u70B9\u51FB\u53EF\u624B\u52A8\u9009\u62E9\u5609\u5174\u4ED3 / \u5E7F\u5DDE\u4ED3\uFF09";
      return { target: info.target, label, cls, title, source: info.source };
    }
    function syncWarehouseSelectEl() {
      var root = document.getElementById(ROOT_ID);
      if (!root) return;
      var sel = root.querySelector('[data-f="warehouseTarget"]');
      if (!sel) return;
      var meta = warehouseMeta(state.form);
      sel.value = meta.target;
      sel.className = meta.cls;
      sel.title = meta.title;
    }
    function syncWarehouseOnOriginChange(newShipFrom) {
      if (classifyShipFromTarget(newShipFrom).matched) {
        state.form.warehouseManual = false;
        state.form.warehouseTarget = "";
      }
    }
    var AUTH_TTL_MS = 10 * 60 * 1e3;
    var AUTH_POLL_MS = 15 * 60 * 1e3;
    var authProbe = { at: 0, ozon: "", a1688: "", note: "", error: "", loading: false, inflight: null };
    var authListeners = [];
    var authPollTimer = null;
    function authProbeFresh() {
      return !!authProbe.at && !authProbe.error && Date.now() - authProbe.at < AUTH_TTL_MS;
    }
    function onAuthProbeUpdate(fn) {
      authListeners.push(fn);
      return function off() {
        var i = authListeners.indexOf(fn);
        if (i >= 0) authListeners.splice(i, 1);
      };
    }
    function emitAuthProbe() {
      renderAuthChip();
      authListeners.slice().forEach(function(fn) {
        try {
          fn();
        } catch (e) {
        }
      });
    }
    function renderAuthChip() {
      var el = document.querySelector("#" + ROOT_ID + " .mz-authchip");
      if (!el) return;
      var cls = "mz-authchip";
      var txt = "\u68C0\u6D4B\u4E2D";
      var tip = "OZON / 1688 \u767B\u5F55\u6001\uFF08\u70B9\u51FB\u7ACB\u5373\u590D\u68C0\uFF09";
      if (authProbe.loading && !authProbe.at) {
        cls += " loading";
        txt = "\u767B\u5F55\u68C0\u6D4B\u4E2D";
        tip = "\u6B63\u5728\u63A2\u6D4B OZON / 1688 \u767B\u5F55\u6001\uFF08\u9996\u6B21\u7EA6 5-8 \u79D2\uFF09";
      } else if (authProbe.loading) {
        cls += " loading";
        txt = "\u590D\u68C0\u4E2D";
      } else if (authProbe.error) {
        cls += " warn";
        txt = "\u767B\u5F55\u6001\u672A\u77E5";
        tip = authProbe.error;
      } else if (authProbe.ozon === "valid" && authProbe.a1688 === "valid") {
        cls += " ok";
        txt = "\u767B\u5F55\u6B63\u5E38";
        tip = "OZON valid \xB7 1688 valid\uFF08\u70B9\u6B64\u590D\u68C0\uFF09";
      } else if (authProbe.ozon === "invalid" || authProbe.a1688 === "invalid") {
        cls += " bad";
        txt = authProbe.a1688 === "invalid" ? "1688 \u6389\u767B\u5F55" : "OZON \u6389\u767B\u5F55";
        tip = "OZON " + (authProbe.ozon || "unknown") + " \xB7 1688 " + (authProbe.a1688 || "unknown") + "\uFF08\u70B9\u6B64\u590D\u68C0 / \u6253\u5F00\u767B\u5F55\u9875\uFF09";
      } else {
        cls += " warn";
        txt = "\u767B\u5F55\u5F85\u786E\u8BA4";
        tip = "\u63A2\u6D3B\u77AC\u65F6\u5931\u8D25\uFF08OZON " + (authProbe.ozon || "unknown") + " \xB7 1688 " + (authProbe.a1688 || "unknown") + "\uFF09\uFF0C\u70B9\u6B64\u590D\u68C0\uFF1B\u4E0D\u5F71\u54CD\u63D0\u4EA4\uFF08\u771F\u53D1\u8D70 OZON API\uFF09";
      }
      el.className = cls;
      el.textContent = txt;
      el.title = tip;
    }
    function probeLoginStatus(force) {
      if (authProbe.inflight) return authProbe.inflight;
      if (!force && authProbeFresh()) {
        renderAuthChip();
        return Promise.resolve(authProbe);
      }
      authProbe.loading = true;
      renderAuthChip();
      authProbe.inflight = (async function() {
        var r = null;
        try {
          r = await chrome.runtime.sendMessage({ type: "ZL_OZON_LOGIN_STATUS", payload: { force: !!force } });
        } catch (e) {
          r = { ok: false, offline: true, error: String(e && e.message || e) };
        }
        authProbe.loading = false;
        authProbe.inflight = null;
        if (r && r.ok) {
          authProbe.at = Date.now();
          authProbe.ozon = String(r.ozon || "unknown");
          authProbe.a1688 = String(r["1688"] || "unknown");
          authProbe.note = r.detail1688 && r.detail1688.note || r.ozonDetail && r.ozonDetail.note || "";
          authProbe.error = "";
        } else {
          authProbe.at = Date.now();
          authProbe.ozon = "";
          authProbe.a1688 = "";
          authProbe.note = "";
          authProbe.error = r && r.error || "\u767B\u5F55\u6001\u9884\u68C0\u65E0\u8FD4\u56DE";
        }
        emitAuthProbe();
        return authProbe;
      })();
      return authProbe.inflight;
    }
    function ensureAuthPreflight() {
      renderAuthChip();
      probeLoginStatus(false);
      if (!authPollTimer) {
        authPollTimer = setInterval(function() {
          if (document.visibilityState === "hidden") return;
          probeLoginStatus(false);
        }, AUTH_POLL_MS);
      }
      if (!ensureAuthPreflight.__bound) {
        ensureAuthPreflight.__bound = true;
        document.addEventListener("visibilitychange", function() {
          if (document.visibilityState === "visible" && !authProbeFresh()) probeLoginStatus(false);
        });
      }
    }
    function persistLayout() {
      try {
        chrome.storage.local.set({
          zl_jinhe_panel_layout: {
            dockMode: state.dockMode,
            floatPos: state.floatPos
          }
        });
      } catch (e) {
      }
    }
    function loadLayout(prefsObj) {
      var lay = prefsObj && prefsObj[LAYOUT_KEY] || prefsObj && prefsObj.prefs && prefsObj.prefs.panelLayout || null;
      if (!lay) return;
      if (lay.dockMode === "dock" || lay.dockMode === "float") state.dockMode = lay.dockMode;
      if (lay.floatPos && typeof lay.floatPos === "object") {
        state.floatPos = { left: lay.floatPos.left, top: lay.floatPos.top };
      }
    }
    function clampFloatPos(left, top) {
      var maxL = Math.max(0, window.innerWidth - 80);
      var maxT = Math.max(0, window.innerHeight - 48);
      return {
        left: Math.min(Math.max(0, left), maxL),
        top: Math.min(Math.max(0, top), maxT)
      };
    }
    function applyLayout() {
      var root = document.getElementById(ROOT_ID);
      var html = document.documentElement;
      var open2 = !!(root && root.classList.contains("zl-open"));
      html.style.setProperty("--zl-jinhe-panel-w", PANEL_W + "px");
      if (open2 && state.dockMode === "dock") {
        html.classList.add(DOCK_CLS);
      } else {
        html.classList.remove(DOCK_CLS);
      }
      if (!root) return;
      if (open2 && state.dockMode === "float") {
        root.classList.add("zl-float");
        var pos = state.floatPos || {};
        var left = pos.left;
        var top = pos.top;
        if (left == null || isNaN(Number(left))) left = Math.max(16, window.innerWidth - PANEL_W - 16);
        if (top == null || isNaN(Number(top))) top = 16;
        pos = clampFloatPos(Number(left), Number(top));
        state.floatPos = pos;
        root.style.left = pos.left + "px";
        root.style.top = pos.top + "px";
        root.style.right = "auto";
        root.style.height = "auto";
      } else {
        root.classList.remove("zl-float");
        root.style.left = "";
        root.style.top = "";
        root.style.right = "0";
        root.style.height = "100vh";
      }
      var fab = document.getElementById(ROOT_ID + "-fab");
      if (fab) fab.style.display = open2 ? "none" : "flex";
      syncHeader();
    }
    function syncHeader() {
      var root = document.getElementById(ROOT_ID);
      if (!root) return;
      var btn = root.querySelector('[data-act="toggle-dock"]');
      if (btn) {
        btn.textContent = state.dockMode === "dock" ? "\u60AC\u6D6E" : "\u505C\u9760\u53F3\u4FA7";
        btn.title = state.dockMode === "dock" ? "\u53D6\u6D88\u53F3\u4FA7\u62FC\u63A5\uFF0C\u6539\u4E3A\u53EF\u62D6\u62FD\u60AC\u6D6E\u7A97" : "\u8D34\u56DE\u9875\u9762\u53F3\u4FA7\u5E76\u4E3A\u539F\u9875\u9762\u9884\u7559\u7A7A\u95F4";
      }
      var trBtn = root.querySelector('[data-act="toggle-tr"]');
      if (trBtn) {
        var trEn = !!(window.__zlOzonTranslate && window.__zlOzonTranslate.isEnabled && window.__zlOzonTranslate.isEnabled());
        trBtn.classList.toggle("on", trEn);
        trBtn.textContent = trEn ? "\u8BD1\u2713 \u65C1\u6CE8" : "\u8BD1 \u65C1\u6CE8";
        trBtn.title = trEn ? "\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF1A\u5DF2\u5F00\u542F\uFF08\u70B9\u51FB\u5173\u95ED\u5E76\u6062\u590D\u7EAF\u4FC4\u6587\uFF09" : "\u5C40\u90E8\u4E2D\u6587\u65C1\u6CE8\uFF1A\u5DF2\u5173\u95ED\uFF08\u70B9\u51FB\u5F00\u542F \xB7 \xA50 \u514D\u8D39\u4E0D\u6C61\u67D3\u91C7\u96C6\uFF09";
      }
      var rf = root.querySelector('[data-act="refresh"]');
      if (rf) {
        rf.innerHTML = state.refreshing ? '<span class="mz-spin">\u27F3</span> \u5237\u65B0\u4E2D' : "\u5237\u65B0";
        if (state.refreshing) {
          rf.setAttribute("disabled", "disabled");
          rf.classList.add("on");
        } else {
          rf.removeAttribute("disabled");
          rf.classList.remove("on");
        }
      }
      var cap = root.querySelector('[data-act="capture"]');
      if (cap) {
        cap.innerHTML = state.capturing ? '<span class="mz-spin">\u27F3</span> \u91C7\u96C6\u4E2D ' + state.captureSec + "s" : state.capturedAt ? "\u2713\u6570\u636E" : "\u91C7\u6570\u636E";
        if (state.capturing) {
          cap.setAttribute("disabled", "disabled");
          cap.classList.add("on");
        } else {
          cap.removeAttribute("disabled");
          cap.classList.remove("on");
        }
        if (state.capturedAt) {
          var ccCount = state.copyCapture && state.copyCapture.attributesCount ? state.copyCapture.attributesCount : 0;
          cap.title = "\u5DF2\u91C7\u96C6\uFF08" + new Date(state.capturedAt).toLocaleTimeString() + (ccCount ? " \xB7 \u5C5E\u6027 " + ccCount + " \u9879" : "") + "\uFF09\uFF0C\u70B9\u51FB\u53EF\u91CD\u65B0\u91C7\u96C6";
        }
      }
    }
    function toggleDock() {
      if (state.dockMode === "dock") {
        state.dockMode = "float";
        var root = document.getElementById(ROOT_ID);
        if (root) {
          var r = root.getBoundingClientRect();
          state.floatPos = clampFloatPos(Math.max(0, window.innerWidth - PANEL_W - 24), Math.max(16, r.top));
        }
      } else {
        state.dockMode = "dock";
      }
      persistLayout();
      applyLayout();
    }
    function bindDrag(root) {
      if (root.__zlDragBound) return;
      root.__zlDragBound = true;
      var dragging = false;
      var moved = false;
      var startX = 0, startY = 0, origLeft = 0, origTop = 0;
      function onMove(e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (!moved && Math.abs(dx) + Math.abs(dy) < 4) return;
        if (!moved) {
          moved = true;
          if (state.dockMode === "dock") {
            var r0 = root.getBoundingClientRect();
            state.dockMode = "float";
            state.floatPos = { left: r0.left, top: r0.top };
            applyLayout();
            var r1 = root.getBoundingClientRect();
            origLeft = r1.left;
            origTop = r1.top;
            startX = e.clientX;
            startY = e.clientY;
            dx = 0;
            dy = 0;
          }
          root.classList.add("zl-dragging");
        }
        state.floatPos = clampFloatPos(origLeft + dx, origTop + dy);
        applyLayout();
      }
      function onUp(e) {
        if (!dragging) return;
        dragging = false;
        root.classList.remove("zl-dragging");
        document.removeEventListener("mousemove", onMove);
        document.removeEventListener("mouseup", onUp);
        if (moved) {
          var rect = root.getBoundingClientRect();
          if (window.innerWidth - rect.right < 48) {
            state.dockMode = "dock";
          }
          persistLayout();
          applyLayout();
        }
      }
      root.addEventListener("mousedown", function(e) {
        if (e.button !== 0) return;
        var t = e.target;
        if (!t || !t.closest) return;
        if (t.closest("button, input, select, textarea, .mz-tab, .mz-tabs, a, [data-act], [data-tab], [data-f]")) return;
        if (!t.closest("[data-drag-handle], .mz-hd")) return;
        e.preventDefault();
        dragging = true;
        moved = false;
        var rect = root.getBoundingClientRect();
        startX = e.clientX;
        startY = e.clientY;
        origLeft = rect.left;
        origTop = rect.top;
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", onUp);
      });
    }
    function open() {
      ensureRoot().classList.add("zl-open");
      applyLayout();
      render();
      ensureAuthPreflight();
    }
    function close() {
      var root = document.getElementById(ROOT_ID);
      if (root) {
        root.classList.remove("zl-open");
        root.__zlTipPinned = false;
        root.__zlTipHover = null;
      }
      hideCalcTip();
      var dlg = document.getElementById(DIALOG_ID);
      if (dlg) dlg.remove();
      applyLayout();
    }
    window.__zlJinhePdpApi = {
      async mount(item, opts) {
        opts = opts || {};
        ensureFab();
        if (!item || !(item.sku || item.sourceId)) return;
        var snapCache = null;
        var prefs = await C().loadPrefs();
        state.rate = prefs.cnyToRubRate || (C() && C().DEFAULT_RATE || 12.3651);
        applyPrefDefaults(prefs);
        if (prefs.prefs && prefs.prefs.shipFrom && !item.shipFrom) item.shipFrom = prefs.prefs.shipFrom;
        try {
          await new Promise(function(resolve) {
            var key = C() && C().GRAY_CACHE_KEY || "zl_jinhe_gray_price_v1";
            var snapKey = snapshotKey(String(item.sku || item.sourceId || ""));
            chrome.storage.local.get([LAYOUT_KEY, key, snapKey], function(obj) {
              loadLayout(obj || {});
              if (C() && C().loadGrayCacheMap) C().loadGrayCacheMap(obj && obj[key]);
              snapCache = obj && obj[snapKey];
              resolve();
            });
          });
        } catch (e) {
        }
        var usedSnapshot = !opts.reset && !opts.forceAnalytics ? applySnapshot(snapCache) : false;
        if (opts.reset) clearSnapshot(String(item.sku || item.sourceId || ""));
        prefillFromItem(item, {
          resetSell: !!opts.reset && !usedSnapshot,
          resetDims: !!opts.reset && !usedSnapshot,
          recalcSell: !!opts.recalcSell,
          forceSell: !!opts.forceSell
        });
        applyPrefDefaults(prefs);
        fetchCloudFeeRates();
        syncDimsIntoAnalytics();
        var mountSku = String(item.sku || item.sourceId || "");
        if (opts.reset || autoSrc.sku !== mountSku) {
          autoSrc.sku = mountSku;
          autoSrc.inFlight = false;
          autoSrc.done = false;
          state.sourceCandidates = [];
          state.serverScore = null;
          state.sourceVerify = null;
          srcVerify.key = "";
          srcVerify.inFlight = false;
          srcVerify.done = false;
          if (opts.reset) state.form.sellPriceManual = false;
        }
        if (usedSnapshot && !opts.forceSell) {
          var willAutoSrc = autoSourceEnabled() && !opts.skipSource && !n(state.form.purchasePriceCny);
          state.banner = {
            ok: true,
            kind: willAutoSrc ? "source-loading" : "cache",
            text: willAutoSrc ? "\u5DF2\u6062\u590D\u4E0A\u6B21\u91C7\u96C6\u6570\u636E\uFF0C\u6B63\u5728\u91CD\u65B0\u5339\u914D\u8D27\u6E90\u2026" : "\u5DF2\u6062\u590D\u4E0A\u6B21\u91C7\u96C6\u7684\u4EF6\u91CD\u5C3A\u4E0E\u8425\u9500\u6570\u636E"
          };
          if (!willAutoSrc) {
            setTimeout(function() {
              if (state.banner && state.banner.kind === "cache" && state.banner.text === "\u5DF2\u6062\u590D\u4E0A\u6B21\u91C7\u96C6\u7684\u4EF6\u91CD\u5C3A\u4E0E\u8425\u9500\u6570\u636E") {
                state.banner = null;
                var curRoot = document.getElementById(ROOT_ID);
                var curBn = curRoot && curRoot.querySelector('.mz-top-banner[data-kind="cache"]');
                if (curBn) curBn.remove();
              }
            }, 4e3);
          }
        }
        if (opts.open !== false) open();
        else {
          ensureRoot();
          applyLayout();
          render();
        }
        if (window.__zlOzonTranslate && window.__zlOzonTranslate.refresh) window.__zlOzonTranslate.refresh();
        ensureAuthPreflight();
        if (!opts.skipAnalytics || opts.earlyAnalytics) {
          var curSku = String(item.sku || item.sourceId || "");
          if (usedSnapshot && !opts.forceAnalytics) {
            fetchUnifiedProductScore();
            render();
            if (curSku && state.dimsSource !== "manual" && (state.dimsSource !== "official" || !state.copyCapture || !n(state.form.weightG) || !n(state.form.lengthCm)) && C() && C().requestOfficialPackaging) {
              C().requestOfficialPackaging(curSku).then(function(pack) {
                if (pack && pack.ok && currentSku() === curSku) {
                  if (pack.copyCapture) state.copyCapture = pack.copyCapture;
                  state.capturedAt = Date.now();
                  var changed = state.dimsSource !== "manual" ? applyOfficialDims(pack) : false;
                  if (changed || pack.copyCapture) {
                    saveSnapshot(curSku);
                    if (document.getElementById(ROOT_ID) && document.getElementById(ROOT_ID).classList.contains("zl-open")) render();
                  }
                }
              }).catch(function() {
              });
            }
          } else if (!opts.forceAnalytics && analyticsRun.sku === curSku && (analyticsRun.promise || analyticsRun.completedAt && Date.now() - analyticsRun.completedAt < 15e3)) {
          } else {
            var analyticsPromise = loadAnalytics(curSku, { forceLive: !!opts.forceAnalytics }).then(function() {
              saveSnapshot(curSku);
            });
            if (opts.forceAnalytics) await analyticsPromise;
          }
        } else {
          fetchUnifiedProductScore();
        }
        if (!opts.skipSource) maybeAutoSource(item, { forceSearch: usedSnapshot, force: false });
      },
      open,
      close,
      openRankPopup: function(sku, follow) {
        if (sku && (!state.item || String(state.item.sku || state.item.sourceId || "") !== String(sku))) {
          state.item = Object.assign({}, state.item || {}, { sku: String(sku), sourceId: String(sku) });
        }
        state.follow = follow || null;
        state.rankLoading = !!sku && !(follow && follow.sellers && follow.sellers.length);
        ensureRoot();
        openRankPopup();
        if (sku) {
          var reqSku = String(sku);
          C().fetchOtherOffers(reqSku, { rate: state.rate, maxSellers: 50, maxPages: 6, timeoutMs: 6e3 }).then(function(f) {
            if (state.item && String(state.item.sku || state.item.sourceId || "") !== reqSku) return;
            state.rankLoading = false;
            if (f) {
              if (C().applyGrayCacheToSellers) C().applyGrayCacheToSellers(f.sellers || []);
              state.follow = f;
              var rootEl = document.getElementById(ROOT_ID);
              if (rootEl && rootEl.classList.contains("zl-open")) render();
              var live = document.getElementById(POPUP_ID);
              if (live) {
                var existingRows = live.querySelectorAll("tr[data-sku]").length;
                var desiredRows = Math.min(50, (f.sellers || []).length);
                if (!existingRows && desiredRows > 0 || existingRows < desiredRows && !state.rankStatsToken) {
                  openRankPopup();
                } else {
                  (f.sellers || []).forEach(function(s) {
                    var tr = live.querySelector('tr[data-sku="' + cssEsc(String(s.sku || "")) + '"]');
                    if (tr) patchOfferPriceCells(tr, s);
                  });
                }
              } else {
                openRankPopup();
              }
            } else {
              var liveEmpty = document.getElementById(POPUP_ID);
              if (liveEmpty && !liveEmpty.querySelectorAll("tr[data-sku]").length) openRankPopup();
            }
          }).catch(function() {
            if (state.item && String(state.item.sku || state.item.sourceId || "") !== reqSku) return;
            state.rankLoading = false;
            var liveErr = document.getElementById(POPUP_ID);
            if (liveErr && !liveErr.querySelectorAll("tr[data-sku]").length) openRankPopup();
          });
        }
      },
      getState: function() {
        return state;
      },
      render,
      version: VERSION
    };
  })();
})();

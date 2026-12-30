/**
 * ozon-list-cards.js — 搜索/类目列表页金核数据小卡
 * 字段勾选/排序、选品规则打标签与筛选、自动收藏入候选池。
 * 不做列表页利润计算，不创建上架任务。
 * 列表小卡不挂进跟卖弹窗；rFBS 复用详情页官方佣金档；包装尺寸/毛重优先已有解析与克隆缓存。
 */
;(function () {
  'use strict'
  if (window.__zlJinheListCards) return
  window.__zlJinheListCards = true

  var C = function () { return window.__zlOzonCore }
  var CARD_ATTR = 'data-zl-jinhe-card'
  var PREFS_KEY = 'zl_jinhe_list_prefs_v1'
  var FAV_KEY = 'zl_jinhe_list_fav_v1'
  var BAR_ID = 'zl-jh-listbar'
  var FAB_ID = 'zl-jh-fab'
  var FAV_SHOP_BTN_ID = 'zl-jh-fav-shop-btn'
  var QF_BTN_ID = 'zl-jh-qf-btn'
  var QF_PANEL_ID = 'zl-jh-qf-panel'
  var MENU_ID = 'zl-jh-fab-menu'
  var MODAL_ID = 'zl-jh-list-modal'
  var PACK_KEY = 'zl_jinhe_pack_cache_v1'
  var RANK_POPUP_ID = '__zl-jinhe-rank-popup'
  var LIST_VERSION = '0.2.55'
  var YN_MARK_SVG = '<svg width="24" height="24" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block;border-radius:6px"><rect width="120" height="120" rx="28" fill="#0d1b36"/><rect x="2" y="2" width="116" height="116" rx="26" stroke="#7dd3fc" stroke-width="3" opacity="0.8"/><polygon points="16,32 30,22 60,41 60,57" fill="#e0f2fe"/><polygon points="16,32 60,57 47,66 23,49" fill="#2563eb"/><polygon points="104,32 90,22 60,41 60,57" fill="#60a5fa"/><polygon points="104,32 97,49 73,66 60,57" fill="#bae6fd"/><polygon points="47,66 60,57 60,102 50,94" fill="#2563eb"/><polygon points="73,66 60,57 60,102 70,94" fill="#bae6fd"/><path d="M16 32 L30 22 L60 41 L90 22 L104 32 L97 49 L73 66 L70 94 L60 102 L50 94 L47 66 L23 49 Z" stroke="#e0f2fe" stroke-width="2" stroke-linejoin="round"/><path d="M60 41 V102 M16 32 L60 57 L104 32" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="57" r="4" fill="#fff"/></svg>'
  var YN_FAB_SVG = '<svg width="36" height="36" viewBox="0 0 120 120" fill="none" xmlns="http://www.w3.org/2000/svg" style="display:block"><polygon points="16,32 30,22 60,41 60,57" fill="#e0f2fe"/><polygon points="16,32 60,57 47,66 23,49" fill="#2563eb"/><polygon points="104,32 90,22 60,41 60,57" fill="#60a5fa"/><polygon points="104,32 97,49 73,66 60,57" fill="#bae6fd"/><polygon points="47,66 60,57 60,102 50,94" fill="#2563eb"/><polygon points="73,66 60,57 60,102 70,94" fill="#bae6fd"/><path d="M16 32 L30 22 L60 41 L90 22 L104 32 L97 49 L73 66 L70 94 L60 102 L50 94 L47 66 L23 49 Z" stroke="#e0f2fe" stroke-width="2.1" stroke-linejoin="round"/><path d="M60 41 V102 M16 32 L60 57 L104 32" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="60" cy="57" r="4" fill="#fff"/></svg>'
  var cache = {}
  var inflight = {}
  var queue = []
  var running = 0
  var MAX_CONCURRENCY = 4
  var observer = null
  var prefs = null
  var favMap = {}
  var favBusy = {}
  var packMap = {}
  var packQueue = []
  var packRunning = 0
  var PACK_CONCURRENCY = 1
  var packBlocked = false
  var packIO = null
  // 2026-12-21 性能：视口优先加载 + rAF 合批绘制 + 跟卖列表低优先级后置
  var cardIO = null
  var visibleSkus = new Set()
  var skuBoxes = {}
  var dirtySkus = {}
  var paintRaf = 0
  var followQueue = []
  var followQueued = {}
  var followRunning = 0
  var lastAutoRetryAt = 0

  var LIST_FIELDS = [
    { key: 'category', name: '类目' },
    { key: 'rfbs', name: 'rFBS佣金' },
    { key: 'sku', name: 'SKU' },
    { key: 'brand', name: '品牌' },
    { key: 'soldCount', name: '月销量' },
    { key: 'soldSum', name: '月销售额' },
    { key: 'salesDynamics', name: '月销售动态' },
    { key: 'avgOrdersOnAccDays', name: '日销量' },
    { key: 'drr', name: '广告费用份额' },
    { key: 'daysInPromo', name: '参与促销天数' },
    { key: 'discount', name: '促销折扣' },
    { key: 'daysWithTrafarets', name: '付费推广天数' },
    { key: 'qtyViewPdp', name: '商品卡浏览量' },
    { key: 'convToCartPdp', name: '加购率' },
    { key: 'sessionCountSearch', name: '搜索结果浏览量' },
    { key: 'convViewToOrder', name: '展示转化率' },
    { key: 'custom_click_rate', name: '商品点击率' },
    { key: 'salesSchema', name: '发货模式' },
    { key: 'nullableRedemptionRate', name: '退货取消率' },
    { key: 'custom_volume', name: '长宽高' },
    { key: 'custom_weight', name: '毛重' },
    { key: 'nullableCreateDate', name: '上架时间' },
    { key: 'follow_info', name: '跟卖列表' },
    { key: 'follow_min_price', name: '跟卖最低价' },
    { key: 'follow_max_price', name: '跟卖最高价' },
  ]
  var expandedSkus = {}
  var COMPACT_FIELDS = ['category', 'brand', 'soldCount', 'soldSum', 'custom_click_rate', 'convViewToOrder', 'nullableRedemptionRate', 'nullableCreateDate', 'follow_min_price', 'follow_info']
  var FIELD_KEYS = LIST_FIELDS.map(function (f) { return f.key })
  // 2026-12-04：关键指标行加大加粗——市场容量(月销量)、竞争强度(点击率)、退货风险(退货取消率)、
  // 物流成本(长宽高/毛重)、新老品判断(上架时间)
  var KEY_FIELDS = {
    soldCount: 1,
    custom_click_rate: 1,
    nullableRedemptionRate: 1,
    custom_volume: 1,
    custom_weight: 1,
    nullableCreateDate: 1,
  }
  var FIELD_NAME = {}
  LIST_FIELDS.forEach(function (f) { FIELD_NAME[f.key] = f.name })

  var CSS = (
    '.zl-jh-mini{font:12px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;'
    // 2026-12-04：卡片底色按跟卖状态分档（灰=待定/暂无、绿=推荐跟卖、黄橙=一般、粉红=不推荐跟卖）
    + 'background:linear-gradient(315deg,#ffffff 0%,#fbfcfd 56%,#eef1f5 100%);border:1px solid #e3e8ef;border-radius:12px;padding:9px 11px 11px;margin:6px 0 8px;'
    + 'color:#001a34;box-shadow:0 6px 18px rgba(15,23,42,.07);position:relative;z-index:20;overflow:hidden;contain:layout style}'
    + '.zl-jh-mini.st-good{background:linear-gradient(315deg,#ffffff 0%,#f6fdf9 56%,#dcf5e5 100%);border-color:#cbeedb;box-shadow:0 6px 18px rgba(16,94,58,.09)}'
    + '.zl-jh-mini.st-mid{background:linear-gradient(315deg,#ffffff 0%,#fffdf4 56%,#fdeecd 100%);border-color:#f3e0b4;box-shadow:0 6px 18px rgba(120,72,0,.08)}'
    + '.zl-jh-mini.st-low{background:linear-gradient(315deg,#ffffff 0%,#fffafb 56%,#fde2e8 100%);border-color:#f6ccd4;box-shadow:0 6px 18px rgba(150,20,45,.08)}'
    + '.zl-jh-mini.is-hit{box-shadow:0 0 0 2px rgba(15,23,42,.16),0 8px 20px rgba(15,23,42,.08)}'
    + '.zl-jh-orig-btn{display:none!important}'
    + '.zl-jh-deliv-btn{display:flex;align-items:center;justify-content:center;gap:5px;width:100%;min-height:40px;padding:8px 10px;border:none;border-radius:10px;font:800 12.5px/1.25 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#fff;cursor:pointer;box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;transition:filter .15s,transform .12s}'
    + '.zl-jh-deliv-btn:hover{filter:brightness(1.06)}'
    + '.zl-jh-deliv-btn.cb{background:linear-gradient(135deg,#005bff 0%,#2563eb 100%);box-shadow:0 3px 10px rgba(0,91,255,.22)}'
    + '.zl-jh-deliv-btn.local{background:linear-gradient(135deg,#ea580c 0%,#dc2626 100%);box-shadow:0 3px 10px rgba(220,38,38,.24)}'
    + '.zl-jh-mini .hd-right{margin-left:auto;display:flex;align-items:center;gap:4px;flex:none}'
    + '.zl-jh-mini .age-pill{display:inline-flex;align-items:center;height:20px;padding:0 7px;border-radius:999px;font-size:10.5px;font-weight:800;line-height:20px;white-space:nowrap}'
    + '.zl-jh-mini .age-pill.age-new30{background:#16a34a;color:#fff;box-shadow:0 1px 4px rgba(22,163,74,.28)}'
    + '.zl-jh-mini .age-pill.age-new90{background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd}'
    + '.zl-jh-mini .age-pill.age-mid{background:#f1f5f9;color:#475569;border:1px solid #e2e8f0}'
    + '.zl-jh-mini .age-pill.age-old{background:#f3f4f6;color:#64748b;border:1px solid #e5e7eb}'
    + '.zl-jh-mini .age-pill.risk{background:#dc2626;color:#fff;box-shadow:0 1px 4px rgba(220,38,38,.28)}'
    + '.zl-jh-mini .zb.reason{background:#fff7ed;color:#c2410c;border:1px solid #fed7aa}'
    + '.zl-jh-mini .zb.risk{background:#fee2e2;color:#b91c1c;border:1px solid #fca5a5}'
    + '.zl-jh-mini.is-filtered-out{display:none!important}'
    + '.zl-jh-mini .hd{display:flex;align-items:center;gap:7px;margin-bottom:6px;flex-wrap:wrap}'
    + '.zl-jh-mini .mark{width:24px;height:24px;border-radius:6px;background:transparent;display:flex;align-items:center;justify-content:center;flex:none;overflow:hidden}'
    + '.zl-jh-mini .hd b,.zl-jh-mini .yn-wm{font-family:"Inter","Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;font-size:15.5px;font-weight:900;letter-spacing:-.035em;line-height:1}'
    + '.zl-jh-mini .yn-wm span,.zl-jh-mini .hd b span{background:linear-gradient(135deg,#2563eb 0%,#06b6d4 100%);-webkit-background-clip:text;background-clip:text;color:transparent}'
    + '.zl-jh-mini .hd-tags{display:flex;flex-wrap:wrap;gap:4px;flex:1;min-width:0}'
    + '.zl-jh-mini .rtag{display:inline-block;padding:0 6px;border-radius:8px;font-size:10px;font-weight:800;line-height:18px;color:#fff;background:#005bff}'
    + '.zl-jh-mini .fav-badge{font-size:10px;color:#15803d;background:#dcfce7;border-radius:8px;padding:0 6px;line-height:18px;font-weight:700}'
    + '.zl-jh-mini .fav-badge.warn{color:#b45309;background:#fef3c7}'
    // 2026-12-04：徽标行（得分·跟卖建议 / 新品天数 / 不可跟卖），口径与详情页面板完全一致
    + '.zl-jh-mini .zbd{display:flex;flex-wrap:wrap;align-items:center;gap:5px;margin:0 0 5px}'
    + '.zl-jh-mini .zb{display:inline-flex;align-items:center;height:18px;padding:0 7px;border-radius:9px;'
    + 'font-size:10.5px;font-weight:700;line-height:18px;white-space:nowrap;box-sizing:border-box}'
    + '.zl-jh-mini .zb.sc{background:#eef3fb;color:#475569}'
    + '.zl-jh-mini .zb.sc.good{background:#16a34a;color:#fff;box-shadow:0 1px 4px rgba(22,163,74,.35)}'
    + '.zl-jh-mini .zb.sc.mid{background:#fff3e0;color:#b45309}'
    + '.zl-jh-mini .zb.sc.low{background:#fdeaea;color:#c0392b}'
    + '.zl-jh-mini .zb.sc.wait{background:#f1f5f9;color:#8a94a0;font-weight:600}'
    + '.zl-jh-mini .zb.new{background:#e8f1ff;color:#005bff}'
    + '.zl-jh-mini .zb.nocopy{background:#fdeaea;color:#d4380d}'
    + '.zl-jh-mini .row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:5px 0;border-bottom:1px solid #edf2f9}'
    + '.zl-jh-mini .row:last-of-type{border-bottom:none}'
    + '.zl-jh-mini .k{flex:none;color:#333}'
    + '.zl-jh-mini .v{text-align:right;word-break:break-all;font-weight:500}'
    // 2026-12-04：关键指标（月销量/点击率/退货率/长宽高/毛重/上架时间）加大加粗突出
    + '.zl-jh-mini .row.emph{padding:6px 0;align-items:baseline}'
    + '.zl-jh-mini .row.emph .k{font-size:12.5px;font-weight:700;color:#0f172a}'
    + '.zl-jh-mini .row.emph .v{font-size:14px;font-weight:800;letter-spacing:-.01em}'
    + '.zl-jh-mini .miss{color:#b0b7c0;font-weight:400}'
    + '.zl-jh-mini .hint{color:#7d4e00;background:#fff8c5;border-radius:4px;padding:3px 5px;margin-bottom:4px}'
    + '.zl-jh-mini .pills{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;width:100%;min-width:0;box-sizing:border-box;align-items:stretch}'
    + '.zl-jh-mini .pill{display:flex;align-items:center;justify-content:center;width:100%;height:22px;min-height:22px;max-height:22px;margin:0;padding:0;border-radius:8px;font-size:10px;font-weight:700;line-height:22px;box-sizing:border-box;text-align:center}'
    + '.zl-jh-mini .pill.a{background:#f2f3f5;color:#4b5563}'
    + '.zl-jh-mini .pill.b{background:#fff3cd;color:#c47a00}'
    + '.zl-jh-mini .pill.c{background:#ffe4e0;color:#e11d2e}'
    + '.zl-jh-mini .link{color:#005bff;cursor:pointer}'
    + '.zl-jh-mini .cta-row{display:grid;grid-template-columns:1.45fr 1fr;gap:6px;margin-top:8px}'
    + '.zl-jh-mini .cta{margin-top:0;width:100%;border:none;border-radius:8px;background:#ff4d4f;color:#fff;'
    + 'font-weight:700;font-size:11.5px;padding:7px 4px;cursor:pointer;white-space:nowrap}'
    + '.zl-jh-mini .cta.pri{background:#005bff}'
    + '.zl-jh-mini .cta.pri:hover{background:#004be0}'
    + '.zl-jh-mini .cta.caution{background:#475569;color:#fff}'
    + '.zl-jh-mini .cta.caution:hover{background:#334155}'
    + '.zl-jh-mini .cta.sec{background:#f1f5f9;color:#0f172a;border:1px solid #dbe3ee}'
    + '.zl-jh-mini .cta.sec:hover{border-color:#005bff;color:#005bff;background:#eff6ff}'
    + '.zl-jh-mini .cta.sec.done{background:#dcfce7;color:#15803d;border-color:#86efac}'
    + '.zl-jh-mini .ck-cat{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:0 0 5px;font-size:11px;color:#475569}'
    + '.zl-jh-mini .ck-cat .cat-nm{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;flex:1}'
    + '.zl-jh-mini .ck-cat .br-none{color:#94a3b8;font-size:10.5px;flex:none}'
    + '.zl-jh-mini .ck-hero{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:2px 0 6px}'
    + '.zl-jh-mini .ck-card{display:flex;flex-direction:column;justify-content:space-between;min-width:0;padding:7px 8px;border-radius:9px;'
    + 'background:rgba(255,255,255,.88);border:1px solid rgba(15,23,42,.08);box-shadow:0 1px 3px rgba(15,23,42,.04);text-align:left}'
    + '.zl-jh-mini .ck-card.rank-btn{background:linear-gradient(135deg,#f5f9ff 0%,#e8f1ff 100%);border-color:#bfd6ff;cursor:pointer;'
    + 'transition:border-color .15s,box-shadow .15s,transform .15s}'
    + '.zl-jh-mini .ck-card.rank-btn:hover{border-color:#005bff;box-shadow:0 3px 10px rgba(0,91,255,.14);transform:translateY(-1px)}'
    + '.zl-jh-mini .ck-lbl{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:10px;color:#64748b;font-weight:600;line-height:1.2}'
    + '.zl-jh-mini .ck-lbl .go{color:#005bff;font-size:9.5px;font-weight:700;white-space:nowrap}'
    + '.zl-jh-mini .ck-num{font-size:18px;font-weight:900;color:#0f172a;line-height:1.15;letter-spacing:-.02em;margin:3px 0 2px;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.zl-jh-mini .ck-num.blue{color:#005bff}'
    + '.zl-jh-mini .ck-num small{font-size:10.5px;font-weight:700;color:#64748b;margin-left:2px}'
    + '.zl-jh-mini .ck-num.blue small{color:#3b82f6}'
    + '.zl-jh-mini .ck-sub{font-size:10.5px;font-weight:700;color:#005bff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;line-height:1.25}'
    + '.zl-jh-mini .ck-sub.muted{color:#64748b;font-weight:600}'
    + '.zl-jh-mini .ck-meta{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:0 0 6px}'
    + '.zl-jh-mini .ck-pill{display:flex;flex-direction:column;justify-content:center;min-width:0;padding:5px 7px;border-radius:8px;background:rgba(255,255,255,.76);border:1px solid rgba(15,23,42,.07)}'
    + '.zl-jh-mini .ck-pill.clickable{cursor:pointer;transition:border-color .15s,background .15s}'
    + '.zl-jh-mini .ck-pill.clickable:hover{border-color:#005bff;background:#f0f6ff}'
    + '.zl-jh-mini .ck-age-row{display:flex;align-items:baseline;gap:4px;margin-top:2px;min-width:0}'
    + '.zl-jh-mini .ck-age-days{font-size:12.5px;font-weight:800;line-height:1.2;white-space:nowrap;font-variant-numeric:tabular-nums}'
    + '.zl-jh-mini .ck-age-days.age-hot{color:#15803d}'
    + '.zl-jh-mini .ck-age-days.age-mid{color:#005bff}'
    + '.zl-jh-mini .ck-age-days.age-old{color:#334155}'
    + '.zl-jh-mini .ck-age-dt{font-size:10px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.zl-jh-mini .ck-pack-v{font-size:11px;font-weight:500;color:#334155;margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.zl-jh-mini .ck-pack-v.link{color:#005bff;font-weight:600}'
    + '.zl-jh-mini .ck-funnel{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));padding:6px 2px;margin:0 0 4px;border-radius:8px;background:rgba(255,255,255,.78);border:1px solid rgba(15,23,42,.07);text-align:center}'
    + '.zl-jh-mini .ck-funnel>div{min-width:0;padding:0 2px;border-left:1px solid rgba(15,23,42,.07)}'
    + '.zl-jh-mini .ck-funnel>div:first-child{border-left:none}'
    + '.zl-jh-mini .ck-funnel .ck{font-size:9.5px;color:#64748b;display:block;line-height:1.2;margin-bottom:2px}'
    + '.zl-jh-mini .ck-funnel .cv{font-size:11.5px;font-weight:800;color:#0f172a;font-variant-numeric:tabular-nums;white-space:nowrap}'
    + '.zl-jh-mini .ck-funnel .cv.ctr{color:#ea580c}'
    + '.zl-jh-mini .ck-funnel .cv.atc{color:#2563eb}'
    + '.zl-jh-mini .ck-funnel .cv.good{color:#16a34a}'
    + '.zl-jh-mini .ck-funnel .cv.warn{color:#d97706}'
    + '.zl-jh-mini .ck-funnel .cv.bad{color:#dc2626}'
    + '.zl-jh-mini .ck-funnel .cv.miss{color:#94a3b8;font-weight:600}'
    + '.zl-jh-mini .ck-exp{display:block;width:100%;border:none;background:transparent;color:#64748b;font-size:10.5px;font-weight:600;text-align:center;padding:4px 0 0;cursor:pointer}'
    + '.zl-jh-mini .ck-exp:hover{color:#005bff}'
    + '.zl-jh-mini .ck-more-grid{display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:4px;margin:5px 0 3px}'
    + '.zl-jh-mini .ck-mcard{grid-column:span 2;display:flex;flex-direction:column;justify-content:center;min-width:0;padding:4px 6px;border-radius:7px;background:rgba(255,255,255,.84);border:1px solid rgba(15,23,42,.07);cursor:help;text-align:left}'
    + '.zl-jh-mini .ck-mcard.span3{grid-column:span 3}'
    + '.zl-jh-mini .ck-mcard.span6{grid-column:span 6}'
    + '.zl-jh-mini .ck-mk{font-size:9px;color:#64748b;font-weight:600;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.zl-jh-mini .ck-mv{font-size:11px;font-weight:800;color:#0f172a;line-height:1.25;margin-top:1px;font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '.zl-jh-mini .ck-mv.blue{color:#005bff}'
    + '.zl-jh-mini .ck-mv.orange{color:#ea580c}'
    + '.zl-jh-mini .ck-mv.green{color:#16a34a}'
    + '.zl-jh-mini .ck-mv.red{color:#dc2626}'
    + '.zl-jh-mini .ck-mv.miss{color:#94a3b8;font-weight:500}'
    + '.zl-jh-mini .b-tag{display:inline-block;padding:0 5px;border-radius:4px;background:#fee2e2;color:#b91c1c;font-size:10px;font-weight:700}'
    + '#' + FAB_ID + '{position:fixed;right:24px;bottom:148px;z-index:2147483000;width:54px;height:54px;border:1.5px solid rgba(125,211,252,.65);border-radius:16px;background:linear-gradient(145deg,#132447 0%,#060b18 100%);color:#fff;cursor:pointer;box-shadow:0 10px 26px rgba(15,23,42,.38),0 0 0 4px rgba(56,189,248,.16);display:flex;align-items:center;justify-content:center;padding:0}'
    + '#' + FAB_ID + ':hover{filter:brightness(1.06)}'
    + '#' + FAV_SHOP_BTN_ID + '{position:fixed;right:92px;bottom:158px;z-index:2147483000;height:36px;padding:0 14px;border:1px solid #dbe4f0;border-radius:18px;background:#fff;color:#0f172a;font:700 12.5px/1 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(15,23,42,.12);display:inline-flex;align-items:center;gap:6px;transition:all .18s ease}'
    + '#' + FAV_SHOP_BTN_ID + ':hover{border-color:#005bff;color:#005bff;transform:translateY(-1px)}'
    + '#' + FAV_SHOP_BTN_ID + '.is-saved{background:#fff1f2;border-color:#fda4af;color:#e11d48}'
    + '#' + FAV_SHOP_BTN_ID + ' .fav-heart{font-size:14px;line-height:1}'
    + '#' + FAV_SHOP_BTN_ID + ':not(.is-saved) .fav-heart{color:#94a3b8}'
    + '#' + FAV_SHOP_BTN_ID + '.is-saved .fav-heart{color:#e11d48}'
    + '#' + QF_BTN_ID + '{position:fixed;right:92px;bottom:202px;z-index:2147483000;height:34px;padding:0 13px;border:1px solid #dbe4f0;border-radius:17px;background:#fff;color:#0f172a;font:700 12px/1 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;cursor:pointer;box-shadow:0 6px 18px rgba(15,23,42,.12);display:inline-flex;align-items:center;gap:5px;transition:all .18s ease}'
    + '#' + QF_BTN_ID + '.no-shop{bottom:158px}'
    + '#' + QF_BTN_ID + ':hover,#' + QF_BTN_ID + '.is-active{border-color:#005bff;color:#005bff;background:#f0f6ff}'
    + '#' + QF_PANEL_ID + '{position:fixed;right:92px;bottom:244px;z-index:2147483001;width:272px;background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 16px 38px rgba(15,23,42,.2);padding:12px 13px;font:12.5px/1.4 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a}'
    + '#' + QF_PANEL_ID + ' .qf-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:9px}'
    + '#' + QF_PANEL_ID + ' .qf-title{font-weight:800;font-size:13px}'
    + '#' + QF_PANEL_ID + ' .qf-cur{border:1px solid #dbe4f0;background:#f8fafc;border-radius:8px;padding:2px 8px;font-size:11px;font-weight:700;color:#334155;cursor:pointer}'
    + '#' + QF_PANEL_ID + ' .qf-btn{display:flex;align-items:center;justify-content:space-between;width:100%;border:1px solid #e2e8f0;background:#fff;border-radius:9px;padding:7px 10px;margin-bottom:6px;font-weight:700;font-size:12.5px;color:#0f172a;cursor:pointer}'
    + '#' + QF_PANEL_ID + ' .qf-btn:hover,#' + QF_PANEL_ID + ' .qf-btn.on{border-color:#005bff;color:#005bff;background:#f0f6ff}'
    + '#' + QF_PANEL_ID + ' .qf-kbd{font-size:10.5px;color:#64748b;font-weight:600;background:#f1f5f9;padding:1px 5px;border-radius:5px}'
    + '#' + QF_PANEL_ID + ' .qf-price-row{display:flex;align-items:center;gap:6px;margin:4px 0 7px}'
    + '#' + QF_PANEL_ID + ' .qf-price-row input{width:76px;border:1px solid #cbd5e1;border-radius:7px;padding:5px 7px;font-size:12px;outline:none}'
    + '#' + QF_PANEL_ID + ' .qf-price-row input:focus{border-color:#005bff}'
    + '#' + QF_PANEL_ID + ' .qf-reset{display:block;width:100%;border:none;background:transparent;color:#64748b;font-size:11.5px;text-align:right;cursor:pointer;padding:2px 0 0}'
    + '#' + QF_PANEL_ID + ' .qf-reset:hover{color:#e11d48}'
    + '#' + MENU_ID + '{position:fixed;right:20px;bottom:216px;z-index:2147483001;width:240px;background:#fff;border-radius:16px;box-shadow:0 16px 40px rgba(15,23,42,.22);padding:14px 14px 12px;font:13px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a}'
    + '#' + MENU_ID + ' .hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;padding:0 2px}'
    + '#' + MENU_ID + ' .hd .name{font-weight:800;font-size:14px}'
    + '#' + MENU_ID + ' .hd .ver{color:#64748b;font-size:12px}'
    + '#' + MENU_ID + ' button.item{display:block;width:100%;border:1px solid #e6edf5;background:#fff;border-radius:10px;padding:9px 12px;margin:0 0 8px;text-align:left;font-weight:700;font-size:13px;color:#0f172a;cursor:pointer}'
    + '#' + MENU_ID + ' button.item:hover{border-color:#005bff;color:#005bff;background:#f7faff}'
    + '#' + MENU_ID + ' button.item:last-of-type{margin-bottom:0}'
    + '#' + MENU_ID + ' .stat{margin-top:8px;color:#64748b;font-size:11px;padding:0 2px}'
    + '.zl-jh-toast{position:fixed;right:20px;bottom:280px;z-index:2147483002;background:#0f172a;color:#fff;border-radius:10px;padding:10px 14px;font:12px/1.5 -apple-system,"Microsoft YaHei",sans-serif;max-width:260px;box-shadow:0 10px 28px rgba(15,23,42,.3)}'
    + '#' + BAR_ID + '{display:none!important;position:fixed;top:64px;right:16px;z-index:1;flex-wrap:wrap;align-items:center;gap:6px;'
    + 'background:#fff;border:1px solid #dbe7ff;border-radius:12px;padding:8px 10px;box-shadow:0 10px 28px rgba(15,23,42,.16);'
    + 'font:12px/1.4 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;max-width:min(420px,calc(100vw - 32px))}'
    + '#' + BAR_ID + ' .logo{width:20px;height:20px;border-radius:50%;background:#005bff;color:#fff;font-size:11px;font-weight:800;'
    + 'display:inline-flex;align-items:center;justify-content:center}'
    + '#' + BAR_ID + ' .ttl{font-weight:800;margin-right:4px}'
    + '#' + BAR_ID + ' button{border:1px solid #dbe7ff;background:#f7faff;color:#0f172a;border-radius:8px;padding:4px 8px;cursor:pointer;font-weight:700;font-size:12px}'
    + '#' + BAR_ID + ' button:hover{border-color:#005bff;color:#005bff}'
    + '#' + BAR_ID + ' select{border:1px solid #dbe7ff;border-radius:8px;padding:4px 6px;font-size:12px;background:#fff;max-width:140px}'
    + '#' + BAR_ID + ' label{display:inline-flex;align-items:center;gap:4px;color:#334155;white-space:nowrap}'
    + '#' + BAR_ID + ' .stat{color:#64748b;font-size:11px}'
    + '#' + MODAL_ID + '{position:fixed;inset:0;z-index:2147483001;background:rgba(15,23,42,.28);display:flex;align-items:center;justify-content:center;padding:16px}'
    + '#' + MODAL_ID + ' .box{background:#fff;border-radius:16px;box-shadow:0 18px 50px rgba(15,23,42,.24);width:min(760px,calc(100vw - 24px));'
    + 'max-height:min(86vh,820px);overflow:hidden;display:flex;flex-direction:column;font:13px/1.5 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a}'
    + '#' + MODAL_ID + ' .box.sm{width:min(520px,calc(100vw - 24px))}'
    + '#' + MODAL_ID + ' .mh{display:flex;align-items:center;justify-content:space-between;padding:14px 18px 10px;border-bottom:1px solid #eef2f6}'
    + '#' + MODAL_ID + ' .mh h3{margin:0;font-size:16px;font-weight:800}'
    + '#' + MODAL_ID + ' .x{border:none;background:transparent;font-size:20px;cursor:pointer;color:#64748b;line-height:1}'
    + '#' + MODAL_ID + ' .mb{padding:14px 18px;overflow:auto;flex:1;min-height:0}'
    + '#' + MODAL_ID + ' .mf{display:flex;justify-content:flex-end;gap:8px;padding:12px 18px;border-top:1px solid #eef2f6;flex:none}'
    + '#' + MODAL_ID + ' .btn{border:none;border-radius:10px;padding:8px 16px;font-weight:700;cursor:pointer;font-size:13px}'
    + '#' + MODAL_ID + ' .btn.pri{background:#005bff;color:#fff}'
    + '#' + MODAL_ID + ' .btn.ghost{background:#f1f5f9;color:#334155}'
    + '#' + MODAL_ID + ' .grid{display:grid;grid-template-columns:1fr 1fr;gap:6px 16px}'
    + '#' + MODAL_ID + ' .chk{display:flex;align-items:center;gap:8px;padding:4px 0}'
    + '#' + MODAL_ID + ' .foot-count{color:#64748b;margin-right:auto;align-self:center}'
    // 2026-12-04：字段排序弹窗改为左右等宽等高的双栏（左排序 / 右预览），不再一宽一窄
    + '#' + MODAL_ID + ' .cfg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:14px;align-items:start}'
    + '#' + MODAL_ID + ' .cfg-col{display:flex;flex-direction:column;gap:7px;min-width:0}'
    + '#' + MODAL_ID + ' .cfg-hd{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:0 2px;'
    + 'font-size:12px;font-weight:700;color:#475569}'
    + '#' + MODAL_ID + ' .cfg-hd .tip{font-size:11px;font-weight:400;color:#94a3b8}'
    + '#' + MODAL_ID + ' .cfg-box{height:min(52vh,440px);box-sizing:border-box;border:1px solid #e6edf5;border-radius:12px;'
    + 'background:#fff;overflow:auto;overflow-x:hidden}'
    + '#' + MODAL_ID + ' .drag-row{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #eef2f6;background:#fff;cursor:grab}'
    + '#' + MODAL_ID + ' .drag-row:last-child{border-bottom:none}'
    + '#' + MODAL_ID + ' .drag-row.dragging{opacity:.5}'
    + '#' + MODAL_ID + ' .handle{color:#94a3b8;font-size:14px}'
    + '#' + MODAL_ID + ' .preview{background:linear-gradient(180deg,#fbfdff 0%,#f2f7ff 100%);padding:9px}'
    + '#' + MODAL_ID + ' .row2{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:0 0 10px}'
    + '#' + MODAL_ID + ' label.lb{display:block;font-size:12px;color:#334155;margin-bottom:4px}'
    + '#' + MODAL_ID + ' input[type=text],#' + MODAL_ID + ' input[type=number],#' + MODAL_ID + ' input[type=color],#' + MODAL_ID + ' select{'
    + 'width:100%;box-sizing:border-box;border:1px solid #dbe3ee;border-radius:8px;padding:6px 8px;font:13px/1.4 inherit}'
    + '#' + MODAL_ID + ' table{width:100%;border-collapse:collapse;font-size:12px}'
    + '#' + MODAL_ID + ' th,#' + MODAL_ID + ' td{padding:6px 4px;border-bottom:1px solid #eef2f6;text-align:left}'
    + '#' + MODAL_ID + ' .muted{color:#64748b;font-size:12px}'
    + '@media (max-width:720px){#' + MODAL_ID + ' .cfg,#' + MODAL_ID + ' .grid,#' + MODAL_ID + ' .row2{grid-template-columns:1fr}}'
  )

  function esc(s) { return C() && C().esc ? C().esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] }) }

  function defaultPrefs() {
    return {
      order: FIELD_KEYS.slice(),
      on: FIELD_KEYS.reduce(function (o, k) { o[k] = true; return o }, {}),
      hideEmpty: false,
      rules: [],
      filter: '',
    }
  }

  function normalizePrefs(raw) {
    var d = defaultPrefs()
    if (!raw || typeof raw !== 'object') return d
    var seen = {}
    var order = []
    ;(Array.isArray(raw.order) ? raw.order : []).forEach(function (k) {
      if (FIELD_NAME[k] && !seen[k]) { order.push(k); seen[k] = 1 }
    })
    FIELD_KEYS.forEach(function (k) { if (!seen[k]) order.push(k) })
    d.order = order
    d.on = {}
    FIELD_KEYS.forEach(function (k) {
      d.on[k] = raw.on && Object.prototype.hasOwnProperty.call(raw.on, k) ? !!raw.on[k] : true
    })
    d.hideEmpty = !!raw.hideEmpty
    d.rules = Array.isArray(raw.rules) ? raw.rules.map(normalizeRule).filter(Boolean) : []
    d.filter = typeof raw.filter === 'string' ? raw.filter : ''
    return d
  }

  function normalizeRule(r) {
    if (!r || typeof r !== 'object') return null
    return {
      id: String(r.id || ('r' + Date.now() + Math.random().toString(16).slice(2))),
      name: String(r.name || ''),
      tag: String(r.tag || r.name || ''),
      priority: Number(r.priority) || 0,
      bg: r.bg || '#dbeafe',
      autoFav: !!r.autoFav,
      brand: r.brand === 'yes' || r.brand === 'no' ? r.brand : 'any',
      scoreMin: numOrNull(r.scoreMin), scoreMax: numOrNull(r.scoreMax),
      soldCountMin: numOrNull(r.soldCountMin), soldCountMax: numOrNull(r.soldCountMax),
      soldSumMin: numOrNull(r.soldSumMin), soldSumMax: numOrNull(r.soldSumMax),
      priceMin: numOrNull(r.priceMin), priceMax: numOrNull(r.priceMax),
      weightMin: numOrNull(r.weightMin), weightMax: numOrNull(r.weightMax),
      createDaysMin: numOrNull(r.createDaysMin), createDaysMax: numOrNull(r.createDaysMax),
      salesDynamicsMin: numOrNull(r.salesDynamicsMin), salesDynamicsMax: numOrNull(r.salesDynamicsMax),
      drrMin: numOrNull(r.drrMin), drrMax: numOrNull(r.drrMax),
      daysInPromoMin: numOrNull(r.daysInPromoMin), daysInPromoMax: numOrNull(r.daysInPromoMax),
      discountMin: numOrNull(r.discountMin), discountMax: numOrNull(r.discountMax),
      trafaretsMin: numOrNull(r.trafaretsMin), trafaretsMax: numOrNull(r.trafaretsMax),
      viewsMin: numOrNull(r.viewsMin), viewsMax: numOrNull(r.viewsMax),
      clickMin: numOrNull(r.clickMin), clickMax: numOrNull(r.clickMax),
      convMin: numOrNull(r.convMin), convMax: numOrNull(r.convMax),
    }
  }

  function numOrNull(v) {
    if (v == null || v === '') return null
    var n = Number(v)
    return Number.isFinite(n) ? n : null
  }

  function loadPrefs(cb) {
    if (typeof chrome === 'undefined' || !chrome.storage) {
      prefs = defaultPrefs()
      favMap = {}
      cb && cb()
      return
    }
    chrome.storage.local.get([PREFS_KEY, FAV_KEY, PACK_KEY], function (obj) {
      prefs = normalizePrefs(obj && obj[PREFS_KEY])
      favMap = (obj && obj[FAV_KEY] && typeof obj[FAV_KEY] === 'object') ? obj[FAV_KEY] : {}
      packMap = (obj && obj[PACK_KEY] && typeof obj[PACK_KEY] === 'object') ? obj[PACK_KEY] : {}
      cb && cb()
    })
  }

  function savePrefs() {
    if (typeof chrome === 'undefined' || !chrome.storage) return
    chrome.storage.local.set({ [PREFS_KEY]: prefs })
  }

  function saveFav() {
    if (typeof chrome === 'undefined' || !chrome.storage) return
    chrome.storage.local.set({ [FAV_KEY]: favMap })
  }

  function savePack() {
    if (typeof chrome === 'undefined' || !chrome.storage) return
    chrome.storage.local.set({ [PACK_KEY]: packMap })
  }

  function fmtDim(n) {
    var x = Number(n)
    if (!Number.isFinite(x)) return ''
    return Number.isInteger(x) ? String(x) : String(Math.round(x * 10) / 10)
  }

  function formatVolumeCm(L, W, H) {
    var sides = [L, W, H].filter(function (n) { return n > 0 })
    if (!sides.length) return ''
    return sides.map(fmtDim).join(' × ') + ' cm' + (sides.length < 3 ? '（缺边）' : '')
  }

  function formatWeightG(g) {
    if (!(g > 0)) return ''
    return Math.round(g) + 'g'
  }

  function applyCommissionTiers(card) {
    if (!card || !C() || !C().lookupCommissionTiers) return
    var api = card._commissionFromApi ? {
      lte1500: card.rfbs_leq_1500, lte5000: card.rfbs_leq_5000, gt5000: card.rfbs_gt_5000,
    } : null
    var looked = C().lookupCommissionTiers(card.category || '', api)
    if (!looked) return
    if (looked.lte1500 != null) card.rfbs_leq_1500 = looked.lte1500
    if (looked.lte5000 != null) card.rfbs_leq_5000 = looked.lte5000
    if (looked.gt5000 != null) card.rfbs_gt_5000 = looked.gt5000
    card._commissionSource = looked.source
    card._commissionMatched = !!looked.matched
  }

  function hasPackDims(card) {
    if (!card) return false
    if (card.weightG != null && Number(card.weightG) > 0) return true
    if (card.lengthCm > 0 && card.widthCm > 0 && card.heightCm > 0) return true
    if (card.custom_volume && card.custom_volume !== '--') return true
    if (card.custom_weight && card.custom_weight !== '--') return true
    return false
  }

  function mergePack(rec, pack, source) {
    if (!rec || !pack) return rec
    rec.card = rec.card || {}
    if (pack.weightG > 0) {
      rec.card.weightG = pack.weightG
      rec.card.custom_weight = formatWeightG(pack.weightG)
    }
    // 缺一边也填已有边
    if (pack.lengthCm > 0) rec.card.lengthCm = pack.lengthCm
    if (pack.widthCm > 0) rec.card.widthCm = pack.widthCm
    if (pack.heightCm > 0) rec.card.heightCm = pack.heightCm
    if (rec.card.lengthCm > 0 || rec.card.widthCm > 0 || rec.card.heightCm > 0) {
      rec.card.custom_volume = formatVolumeCm(rec.card.lengthCm, rec.card.widthCm, rec.card.heightCm)
    }
    rec.packSource = source || pack.source || rec.packSource
    return rec
  }

  function applyPackToCard(sku, pack, source) {
    if (!sku || !pack) return
    var rec = cache[sku] || (cache[sku] = { status: 'empty', card: {}, follow: null })
    mergePack(rec, pack, source)
    paintSku(sku)
  }

  function maybeFetchPack(sku) {
    if (!sku || packBlocked) return
    var rec = cache[sku]
    if (rec && hasPackDims(rec.card)) return
    if (packMap[sku] && (packMap[sku].weightG || packMap[sku].lengthCm || packMap[sku].widthCm || packMap[sku].heightCm)) {
      applyPackToCard(sku, packMap[sku], packMap[sku].source || 'cache')
      return
    }
    if (packQueue.indexOf(sku) >= 0 || inflight['pack:' + sku]) return
    packQueue.push(sku)
    pumpPack()
  }

  function pumpPack() {
    while (packRunning < PACK_CONCURRENCY && packQueue.length && !packBlocked) {
      var sku = packQueue.shift()
      if (!sku) continue
      if (cache[sku] && hasPackDims(cache[sku].card)) continue
      packRunning++
      inflight['pack:' + sku] = true
      fetchOfficialPack(sku).finally(function () {
        packRunning--
        delete inflight['pack:' + sku]
        pumpPack()
      })
    }
  }

  async function fetchOfficialPack(sku) {
    if (!C() || !C().requestOfficialPackaging) return
    try {
      var pack = await C().requestOfficialPackaging(sku)
      if (pack && (pack.error === 'NO_SELLER_TAB' || pack.error === 'NO_COMPANY_ID')) {
        packBlocked = true
        packQueue.length = 0
        showToast('请先打开 Ozon 卖家后台登录，再点击获取官方包装数据', { href: 'https://seller.ozon.ru', label: '打开 seller.ozon.ru 登录' })
        paintSku(sku)
        return
      }
      if (pack && pack.ok && (pack.weightG || pack.lengthCm || pack.widthCm || pack.heightCm)) {
        var rec = {
          weightG: pack.weightG || null,
          lengthCm: pack.lengthCm || null,
          widthCm: pack.widthCm || null,
          heightCm: pack.heightCm || null,
          source: 'official-clone',
          at: Date.now(),
        }
        packMap[sku] = rec
        savePack()
        applyPackToCard(sku, rec, 'official-clone')
      }
    } catch (e) { /* 克隆失败保持 --，不编造 */ }
  }

  function observeCard(/* box */) {
    // 已禁用滚动自动触发 maybeFetchPack（开源版不创建草稿）；
    // 仅保留用户显式点击（[data-zl-pack]）时按需触发。
  }

  function ensureStyle() {
    if (document.getElementById('zl-jh-mini-css')) return
    var s = document.createElement('style')
    s.id = 'zl-jh-mini-css'
    s.textContent = CSS
    document.documentElement.appendChild(s)
  }

  function isIgnoredContext(el) {
    if (!el || !el.closest) return true
    return !!el.closest('#' + RANK_POPUP_ID + ', #' + MODAL_ID + ', #' + FAB_ID + ', #' + MENU_ID + ', #' + BAR_ID + ', .zl-jh-mini, #__zl-jinhe-panel, #__zl-jinhe-panel-fab, #__zl-jinhe-img-zoom')
  }

  function stripCardsFromPopups() {
    var pop = document.getElementById(RANK_POPUP_ID)
    if (pop) pop.querySelectorAll('.zl-jh-mini, [' + CARD_ATTR + ']').forEach(function (n) { n.remove() })
  }

  function findTiles() {
    stripCardsFromPopups()
    var tiles = []
    var seen = new Set()
    document.querySelectorAll('.tile-root, [data-widget="skuGrid"], [data-widget="searchResultsV2"] [data-index]').forEach(function (el) {
      if (!isIgnoredContext(el)) tiles.push(el)
    })
    document.querySelectorAll('a[href*="/product/"]').forEach(function (a) {
      if (isIgnoredContext(a)) return
      var href = a.getAttribute('href') || ''
      if (!C().extractSkuFromUrl(href)) return
      var std = a.closest('.tile-root, .widget-search-result-container, [data-index], article, .tile')
      if (std) {
        if (!isIgnoredContext(std)) tiles.push(std)
        return
      }
      var host = a.parentElement
      if (!host || isIgnoredContext(host)) return
      var box = host
      for (var i = 0; i < 5 && box; i++) {
        if (isIgnoredContext(box)) { box = null; break }
        if (box.offsetWidth && box.offsetWidth >= 140) break
        box = box.parentElement
      }
      if (box && !isIgnoredContext(box)) tiles.push(box)
    })
    var out = []
    tiles.forEach(function (el) {
      if (!el || seen.has(el)) return
      var sku = skuOfTile(el)
      if (!sku) return
      seen.add(el)
      out.push(el)
    })
    return out
  }

  function skuOfTile(el) {
    var a = el.querySelector && el.querySelector('a[href*="/product/"]')
    var href = (a && a.getAttribute('href')) || el.getAttribute && el.getAttribute('href') || ''
    return C().extractSkuFromUrl(href)
  }

  function titleOfTile(el) {
    var t = el.querySelector && (el.querySelector('.tsBody500Medium, .tsHeadline500Medium, a[href*="/product/"] span, a[href*="/product/"]'))
    return C().cleanTitle((t && (t.getAttribute('title') || t.textContent)) || '')
  }

  function imgOfTile(el) {
    var img = el.querySelector && el.querySelector('img')
    return (img && (img.src || img.getAttribute('src'))) || ''
  }

  function priceOfTile(el) {
    var text = (el && el.textContent) || ''
    var m = text.replace(/\s/g, ' ').match(/(\d[\d\s]{2,8}(?:[.,]\d+)?)\s*₽/)
    return m ? C().num(m[1].replace(/\s/g, '')) : null
  }

  function enqueue(sku, front) {
    if (!sku || cache[sku] || inflight[sku]) return
    var at = queue.indexOf(sku)
    if (at >= 0) {
      if (front && at > 0) { queue.splice(at, 1); queue.unshift(sku) }
      return
    }
    if (front) queue.unshift(sku)
    else queue.push(sku)
    pump()
  }

  function pickNextSku() {
    for (var i = 0; i < queue.length; i++) {
      if (!cardIO || visibleSkus.has(queue[i])) return queue.splice(i, 1)[0]
    }
    return null
  }

  function pump() {
    while (running < MAX_CONCURRENCY && queue.length) {
      var sku = pickNextSku()
      if (!sku) break
      running++
      inflight[sku] = true
      ;(function (s) {
        loadOne(s).finally(function () {
          running--
          delete inflight[s]
          pump()
        })
      })(sku)
    }
  }

  function getIO() {
    if (cardIO || typeof IntersectionObserver === 'undefined') return cardIO
    cardIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        var s = en.target.getAttribute(CARD_ATTR)
        if (!s) return
        if (en.isIntersecting) {
          visibleSkus.add(s)
          enqueue(s, true)
        } else {
          visibleSkus.delete(s)
        }
      })
      pump()
      pumpFollow()
    }, { rootMargin: '300px 0px', threshold: 0.01 })
    return cardIO
  }

  function watchBox(box, sku) {
    var io = getIO()
    if (io) {
      if (!box.__zlWatched) { box.__zlWatched = true; io.observe(box) }
    } else {
      enqueue(sku)
    }
  }

  function registerBox(sku, box) {
    var old = box.__zlSku
    if (old && old !== sku && skuBoxes[old]) skuBoxes[old].delete(box)
    box.__zlSku = sku
    if (!skuBoxes[sku]) skuBoxes[sku] = new Set()
    skuBoxes[sku].add(box)
  }

  function boxesOf(sku) {
    var set = skuBoxes[sku]
    var out = []
    if (!set) return out
    set.forEach(function (b) {
      if (b.isConnected) out.push(b)
      else set.delete(b)
    })
    return out
  }

  function schedulePaint(sku) {
    dirtySkus[sku] = 1
    if (paintRaf) return
    paintRaf = requestAnimationFrame(function () {
      paintRaf = 0
      var keys = Object.keys(dirtySkus)
      dirtySkus = {}
      keys.forEach(paintSku)
    })
  }

  function wantFollow() {
    var p = prefs || defaultPrefs()
    if (p.on.follow_info !== false || p.on.follow_min_price !== false || p.on.follow_max_price !== false) return true
    return (p.rules || []).some(function (r) { return r.scoreMin != null || r.scoreMax != null })
  }

  function queueFollow(sku) {
    if (!wantFollow() || followQueued[sku]) return
    var rec = cache[sku]
    if (!rec || rec.status === 'no-seller' || rec.failed) return
    followQueued[sku] = 1
    followQueue.push(sku)
    pumpFollow()
  }

  function pumpFollow() {
    if (followRunning >= 1 || !followQueue.length) return
    var idx = 0
    for (var i = 0; i < followQueue.length; i++) {
      if (!cardIO || visibleSkus.has(followQueue[i])) { idx = i; break }
    }
    var sku = followQueue.splice(idx, 1)[0]
    followRunning = 1
    C().fetchOtherOffers(sku, { maxPages: 1, maxSellers: 20, timeoutMs: 4000, skipDom: true })
      .catch(function () { return null })
      .then(function (f) {
        var rec = cache[sku]
        if (rec && f) {
          rec.follow = f
          schedulePaint(sku)
          maybeAutoFav(sku)
        }
      })
      .finally(function () {
        followRunning = 0
        setTimeout(pumpFollow, 180)
      })
  }

  async function loadOne(sku) {
    cache[sku] = cache[sku] || { status: 'loading' }
    schedulePaint(sku)
    try {
      // 营销数据不再等待跟卖列表（跟卖走后置低优先级队列）
      var resp = await C().requestSellerAnalytics(sku)
      var rec = { status: 'empty', follow: (cache[sku] && cache[sku].follow) || null, message: '', card: null, price: null }
      if (!resp || !resp.ok) {
        rec.failed = true
        var err = (resp && (resp.error || resp.message)) || ''
        if ((resp && resp.error) === 'NO_SELLER_TAB' || /NO_SELLER_TAB|NO_COMPANY_ID|卖家后台/.test(String(err))) {
          rec.status = 'no-seller'
          rec.message = '请打开卖家后台 seller.lotmi-market.com 登录后查看完整数据'
        } else {
          rec.status = 'empty'
          rec.message = err || '暂无数据'
        }
      } else {
        var item = resp.item || (resp.data && resp.data.items && resp.data.items[0]) || null
        if (!item) {
          rec.status = 'empty'
          rec.message = '暂无数据'
        } else {
          rec.card = C().mapWhatToSellItem(item, {
            sku: sku,
            follow: rec.follow,
            category_commission: resp.category_commission,
          })
          applyCommissionTiers(rec.card)
          if (rec.card && rec.card.lengthCm && rec.card.widthCm && rec.card.heightCm && !rec.card.custom_volume) {
            rec.card.custom_volume = formatVolumeCm(rec.card.lengthCm, rec.card.widthCm, rec.card.heightCm)
          }
          if (rec.card && rec.card.weightG && !rec.card.custom_weight) {
            rec.card.custom_weight = formatWeightG(rec.card.weightG)
          }
          rec.status = rec.card && rec.card._hasSales ? 'ok' : 'empty'
          if (rec.status === 'empty') rec.message = '暂无数据'
        }
      }
      if (rec.card) applyCommissionTiers(rec.card)
      if (packMap[sku]) mergePack(rec, packMap[sku], packMap[sku].source || 'cache')
      cache[sku] = rec
    } catch (e) {
      cache[sku] = { status: 'empty', failed: true, message: String(e && e.message || e), card: null }
    }
    schedulePaint(sku)
    maybeAutoFav(sku)
    queueFollow(sku)
  }

  function viewOf(sku, rec) {
    var view = Object.assign({ sku: sku }, rec && rec.card || {})
    applyCommissionTiers(view)
    if (rec && rec.follow) {
      view.follow_info = rec.follow.text || view.follow_info
      view.follow_min_price = rec.follow.minPrice != null ? rec.follow.minPrice : view.follow_min_price
      view.follow_max_price = rec.follow.maxPrice != null ? rec.follow.maxPrice : view.follow_max_price
    }
    return view
  }

  function fieldValueText(view, key, sku) {
    if (key === 'sku') return sku || view.sku || ''
    if (key === 'custom_volume') {
      var vol = formatVolumeCm(view.lengthCm, view.widthCm, view.heightCm)
      if (vol) return vol
    }
    if (key === 'custom_weight') {
      var wt = formatWeightG(view.weightG)
      if (wt) return wt
    }
    var val = C().displayField(view, key)
    if (val == null || val === '') {
      if (key === 'daysInPromo' && view.daysInPromo != null) return String(view.daysInPromo)
      if (key === 'daysWithTrafarets' && view.daysWithTrafarets != null) return String(view.daysWithTrafarets)
      return ''
    }
    return String(val)
  }

  function visibleKeys() {
    var p = prefs || defaultPrefs()
    return (p.order || FIELD_KEYS).filter(function (k) { return FIELD_NAME[k] && p.on[k] !== false })
  }

  /**
   * 卡片头部徽标行：得分·跟卖建议 / 新品天数 / 不可跟卖。
   * 口径全部来自 ozon-core，改标准只改核心，列表页与详情页面板同步生效。
   * - 得分与建议：scoreFollowWorth + followAdviceLabel（有动销数据才打分）
   * - 新品：ageBadgeText 只在 120 天内返回「N天新品」，老品不显示
   * - 可复制性：仅 canCopy === false 时显示「不可跟卖」，可复制/待确认都不占位
   */
  function tileIsLocal(tile, rec) {
    return Boolean(
      (tile && tile.__zlDeliveryInfo && tile.__zlDeliveryInfo.isLocal)
      || (rec && rec.follow && rec.follow.hasRussianLocalSeller === true)
    )
  }

  function badgesFor(sku, rec, diagPre, tile) {
    // 2026-12-04：完全没数据时只显示「暂无数据」提示，不再叠一个「暂缓打分」徽标（避免重复表达）
    if (!rec || rec.status === 'empty' || rec.status === 'no-seller') return ''
    if (!(rec.card || rec.follow)) return ''
    var card = rec.card || {}
    var view = viewOf(sku, rec)
    var parts = []
    var worth = C().scoreFollowWorth ? C().scoreFollowWorth(view, { follow: rec.follow }) : null
    var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy, reason: '' }
    var isLocal = tileIsLocal(tile, rec)
    var diag = diagPre || (C().diagnoseCardRisks
      ? C().diagnoseCardRisks(view, worth, { follow: rec.follow, isLocalProduct: isLocal, hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller) })
      : { highReturn: false, isLocal: isLocal, isBranded: false, reasons: [] })
    var hasScore = !!(worth && worth.score != null && (card.soldCount != null || card._hasSales))
    var adv = null
    if (hasScore) {
      adv = C().followAdviceLabel
        ? C().followAdviceLabel(worth.score, {
            abnormalPrice: !!(worth && worth.abnormalPrice),
            canCopy: can && can.canCopy,
            isLocalProduct: isLocal,
            hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller),
            highReturn: !!diag.highReturn,
            isBranded: !!diag.isBranded,
          })
        : null
      var band = (adv && adv.key === 'yes') ? (worth.score >= 75 ? 'good' : 'mid') : ((adv && adv.key === 'mid') ? 'mid' : 'low')
      var tip = [worth.grade || '', (worth.parts || []).join('；'), worth.advice || ''].filter(Boolean).join('｜')
      parts.push('<span class="zb sc ' + band + '" title="' + esc(tip) + '">'
        + worth.score + '分' + (adv ? ' · ' + esc(adv.label) : '') + '</span>')
    } else {
      parts.push('<span class="zb sc wait" title="缺少动销/转化数据，暂不出分">暂缓打分</span>')
    }
    if (isLocal) {
      var lTip = ((diag.reasons || []).find(function (r) { return r.key === 'local_seller' }) || {}).tip || '俄罗斯本土发货/本土卖家在售，严禁直接跟卖，如需切入仅可差异化精铺'
      parts.push('<span class="zb risk" title="' + esc(lTip) + '">本土店·禁跟卖</span>')
    }
    if (can && can.canCopy === false) {
      parts.push('<span class="zb nocopy" title="' + esc(can.reason || '官方后台无「复制」按钮，可改走精铺上架') + '">不可跟卖</span>')
    }
    if (adv && adv.key === 'no') {
      var nonDup = (diag.reasons || []).filter(function (r) { return r.key !== 'high_return' && r.key !== 'local_seller' })
      var shown = nonDup.length ? nonDup.slice(0, 2) : (isLocal ? [] : (diag.reasons || []).slice(0, 1))
      if (shown.length) {
        shown.forEach(function (r) {
          parts.push('<span class="zb ' + (r.cls === 'risk' ? 'risk' : 'reason') + '" title="' + esc(r.tip || '') + '">' + esc(r.label) + '</span>')
        })
      } else if (!isLocal && !diag.highReturn) {
        parts.push('<span class="zb reason" title="五维综合评分偏低">综合偏弱</span>')
      }
    } else if (adv && adv.key === 'mid') {
      var comp = (diag.reasons || []).find(function (r) { return r.key === 'high_comp' })
      if (comp) parts.push('<span class="zb reason" title="' + esc(comp.tip || '') + '">' + esc(comp.label) + '</span>')
    }
    if (!parts.length) return ''
    return '<div class="zbd">' + parts.join('') + '</div>'
  }

  function fmtCompactCny(view, soldSumTxt) {
    if (view && view.soldSumCny != null && Number.isFinite(Number(view.soldSumCny))) {
      var c = Number(view.soldSumCny)
      return c >= 10000 ? ('¥' + (c / 10000).toFixed(2) + '万') : ('¥' + Math.round(c))
    }
    var s = String(soldSumTxt || '')
    var m = s.match(/¥[\d.,]+万?/)
    if (m) return m[0]
    return s && s !== '--' ? s : '--'
  }

  function extractFollowCount(rec, view) {
    var f = rec && rec.follow
    if (f && f.count != null && f.count !== '' && Number.isFinite(Number(f.count))) {
      return Math.round(Number(f.count))
    }
    if (f && Array.isArray(f.sellers) && f.sellers.length) {
      return f.sellers.length
    }
    var txt = String((view && view.follow_info) || '')
    var m = txt.match(/(\d+)\s*个卖家/)
    if (m) return parseInt(m[1], 10)
    return null
  }

  function parseCreateAge(view, dateTxt) {
    var days = null
    if (view && view.createDays != null && view.createDays !== '' && Number.isFinite(Number(view.createDays))) {
      days = Math.round(Number(view.createDays))
    } else {
      var md = String(dateTxt || '').match(/(\d+)\s*天/)
      if (md) days = parseInt(md[1], 10)
    }
    var shortDate = ''
    var ms = String(dateTxt || '').match(/(\d{4})-(\d{2}-\d{2})/)
    if (ms) shortDate = ms[1].slice(2) + '-' + ms[2]
    return { days: days, shortDate: shortDate }
  }

  function retColorClass(rawVal, textVal) {
    var v = (rawVal != null && rawVal !== '' && Number.isFinite(Number(rawVal)))
      ? Number(rawVal)
      : parseFloat(String(textVal || '').replace(',', '.'))
    if (!Number.isFinite(v)) return 'miss'
    if (v < 10) return 'good'
    if (v < 20) return 'warn'
    return 'bad'
  }

  var LIST_SUMMARY_KEYS = {
    category: 1, brand: 1, soldCount: 1, soldSum: 1,
    follow_info: 1, follow_min_price: 1, nullableCreateDate: 1,
    custom_weight: 1, custom_volume: 1,
    custom_click_rate: 1, convToCartPdp: 1, convViewToOrder: 1, nullableRedemptionRate: 1,
  }
  var LIST_SHORT_LABEL = {
    rfbs: 'rFBS 阶梯佣金',
    sku: 'SKU',
    salesSchema: '发货模式',
    salesDynamics: '月销售动态',
    avgOrdersOnAccDays: '日均销量',
    drr: '广告费比',
    daysInPromo: '促销天数',
    discount: '促销折扣',
    daysWithTrafarets: '推广天数',
    qtyViewPdp: '商卡浏览',
    sessionCountSearch: '搜索浏览',
    follow_max_price: '跟卖最高价',
  }
  var LIST_FIELD_TIPS = {
    rfbs: 'Ozon 跨境 rFBS 官方按售价分三档佣金率（≤1500₽ / 1501–5000₽ / >5000₽）',
    sku: 'Ozon 平台唯一商品 SKU 编号',
    salesSchema: '履约发货模式（FBO 本土仓 / FBS 卖家自发 / rFBS 跨境）',
    salesDynamics: '近 28 天销量较上一周期的环比增减幅度',
    avgOrdersOnAccDays: '近 28 天有货销售日的日均订购量',
    drr: '广告费用占总销售额比例（DRR，越低越省广告费）',
    daysInPromo: '近 28 天参与平台促销活动的天数',
    discount: '近 28 天相对原价/中位价的平均促销折扣',
    daysWithTrafarets: '近 28 天开启付费推广的天数',
    qtyViewPdp: '近 28 天商品详情页（商卡）浏览量',
    sessionCountSearch: '近 28 天在搜索结果页中的曝光展示次数',
    follow_max_price: '同款跟卖卖家中的最高报价',
  }

  function rowsFor(sku, rec) {
    var view = viewOf(sku, rec)
    var html = ''
    var hideEmpty = !!(prefs && prefs.hideEmpty)
    var keys = visibleKeys()
    var hasData = !!(rec && (rec.card || rec.follow))
    var valOf = function (k) { return (hasData || k === 'sku') ? (fieldValueText(view, k, sku) || '--') : '--' }

    // 1. 始终保留顶部集合式 Bento 核心视图（类目+品牌 / 销量+跟卖 / 上架时长+件重尺 / 4列漏斗）
    var catTxt = valOf('category')
    var brTxt = valOf('brand')
    var isBr = brTxt !== '--' && brTxt !== '无品牌'
    html += '<div class="ck-cat">'
      + '<span class="cat-nm" title="' + esc('类目：' + catTxt) + '">' + esc(catTxt) + '</span>'
      + (isBr ? '<span class="b-tag" title="有品牌提醒：跟卖需防范侵权">' + esc(brTxt) + '</span>' : '<span class="br-none">' + esc(brTxt) + '</span>')
      + '</div>'

    var soldCnt = valOf('soldCount')
    var soldSumFull = valOf('soldSum')
    var soldCny = fmtCompactCny(view, soldSumFull)
    var fCount = extractFollowCount(rec, view)
    var minPrice = valOf('follow_min_price')
    var followInfo = valOf('follow_info')
    var followNumHtml = fCount != null
      ? '<b>' + esc(String(fCount)) + '</b><small>家</small>'
      : (followQueued[sku] ? '…' : '--')
    var followSub = minPrice !== '--'
      ? ('最低 ' + minPrice)
      : (followInfo !== '--' ? followInfo : '点击查看详情')
    var soldNumHtml = soldCnt !== '--' ? ('<b>' + esc(soldCnt) + '</b><small>件</small>') : '--'
    html += '<div class="ck-hero">'
      + '<div class="ck-card" title="' + esc('近28天销量：' + soldCnt + '｜销售额：' + soldSumFull) + '">'
      + '<div class="ck-lbl"><span>28天销量</span></div>'
      + '<div class="ck-num">' + soldNumHtml + '</div>'
      + '<div class="ck-sub' + (soldCny === '--' ? ' muted' : '') + '">销额 ' + esc(soldCny) + '</div>'
      + '</div>'
      + '<div class="ck-card rank-btn" data-zl-rank="' + esc(sku) + '" title="' + esc('点击立即查看全部跟卖卖家列表' + (followInfo !== '--' ? '｜' + followInfo : '')) + '">'
      + '<div class="ck-lbl"><span>跟卖人数</span><span class="go">列表 ▸</span></div>'
      + '<div class="ck-num blue">' + followNumHtml + '</div>'
      + '<div class="ck-sub' + (minPrice === '--' ? ' muted' : '') + '" title="' + esc(followInfo) + '">' + esc(followSub) + '</div>'
      + '</div>'
      + '</div>'

    var dateTxt = valOf('nullableCreateDate')
    var age = parseCreateAge(view, dateTxt)
    var ageHtml = ''
    if (age.days != null) {
      var ageCls = age.days <= 30 ? 'age-hot' : (age.days <= 90 ? 'age-mid' : 'age-old')
      ageHtml = '<div class="ck-age-row">'
        + '<span class="ck-age-days ' + ageCls + '">' + esc(String(age.days)) + '天</span>'
        + (age.shortDate ? '<span class="ck-age-dt">' + esc(age.shortDate) + '</span>' : '')
        + '</div>'
    } else {
      ageHtml = '<div class="ck-pack-v" style="color:' + (dateTxt === '--' ? '#94a3b8' : '#334155') + '">' + esc(dateTxt) + '</div>'
    }
    var wtV = valOf('custom_weight')
    var volV = valOf('custom_volume')
    var volCompact = volV !== '--' ? volV.replace(/\s*cm\s*$/i, '').replace(/\s*×\s*/g, '×').replace(/\s+/g, '') : ''
    var packPill = ''
    if (wtV === '--' && hasData) {
      var packLbl = inflight['pack:' + sku] ? '查询中…' : '查件重尺 ▸'
      packPill = '<div class="ck-pill clickable" data-zl-pack="' + esc(sku) + '" title="点击查询官方包装尺寸与毛重">'
        + '<div class="ck-lbl"><span>毛重 / 尺寸</span></div>'
        + '<div class="ck-pack-v link">' + packLbl + '</div>'
        + '</div>'
    } else {
      var packFull = wtV + (volV !== '--' ? (' · ' + volV) : '')
      var packShort = wtV + (volCompact ? (' · ' + volCompact) : '')
      packPill = '<div class="ck-pill" title="' + esc('包装毛重与尺寸：' + packFull) + '">'
        + '<div class="ck-lbl"><span>毛重 / 尺寸</span></div>'
        + '<div class="ck-pack-v" style="color:' + (wtV === '--' ? '#94a3b8' : '#1e293b') + '">' + esc(packShort) + '</div>'
        + '</div>'
    }
    html += '<div class="ck-meta">'
      + '<div class="ck-pill" title="' + esc('商品卡上架时间：' + dateTxt) + '">'
      + '<div class="ck-lbl"><span>上架时长</span></div>'
      + ageHtml
      + '</div>'
      + packPill
      + '</div>'

    var ctrV = valOf('custom_click_rate')
    var atcV = valOf('convToCartPdp')
    var cvoV = valOf('convViewToOrder')
    var redV = valOf('nullableRedemptionRate')
    var redCls = retColorClass(view.nullableRedemptionRate, redV)
    html += '<div class="ck-funnel">'
      + '<div title="商品点击率（曝光展示 → 点击访问商卡）"><span class="ck">点击率</span><span class="cv ' + (ctrV !== '--' ? 'ctr' : 'miss') + '">' + esc(ctrV) + '</span></div>'
      + '<div title="商卡加购率（访问商卡 → 加入购物车）"><span class="ck">加购率</span><span class="cv ' + (atcV !== '--' ? 'atc' : 'miss') + '">' + esc(atcV) + '</span></div>'
      + '<div title="展示至下单转化率（曝光展示 → 成交下单）"><span class="ck">转化率</span><span class="cv' + (cvoV === '--' ? ' miss' : '') + '">' + esc(cvoV) + '</span></div>'
      + '<div title="退货/取消率（<10% 优良，≥20% 高退货风险）"><span class="ck">退货率</span><span class="cv ' + redCls + '">' + esc(redV) + '</span></div>'
      + '</div>'

    // 2. 展开区改为集合式 Bento 小卡网格（不再切回 25 行竖排长表），悬停显示完整含义
    var extraKeys = keys.filter(function (k) { return !LIST_SUMMARY_KEYS[k] })
    if (!extraKeys.length) return html
    if (!expandedSkus[sku]) {
      html += '<button type="button" class="ck-exp" data-zl-expand="' + esc(sku) + '">展开更多指标 (' + extraKeys.length + '项) ▾</button>'
      return html
    }
    var mcards = []
    extraKeys.forEach(function (key) {
      var shortLbl = LIST_SHORT_LABEL[key] || FIELD_NAME[key] || key
      var tip = LIST_FIELD_TIPS[key] || FIELD_NAME[key] || key
      if (key === 'rfbs') {
        var a = view.rfbs_leq_1500, b = view.rfbs_leq_5000, c = view.rfbs_gt_5000
        if (hideEmpty && a == null && b == null && c == null) return
        mcards.push('<div class="ck-mcard span6" title="' + esc(tip) + '">'
          + '<div class="ck-mk">' + esc(shortLbl) + '</div>'
          + '<div class="pills" style="margin-top:3px">'
          + '<span class="pill a" title="≤1500₽ 佣金">' + (a != null ? a + '%' : '--') + '</span>'
          + '<span class="pill b" title="1501–5000₽ 佣金">' + (b != null ? b + '%' : '--') + '</span>'
          + '<span class="pill c" title=">5000₽ 佣金">' + (c != null ? c + '%' : '--') + '</span>'
          + '</div></div>')
        return
      }
      var val = (hasData || key === 'sku') ? fieldValueText(view, key, sku) : ''
      if (!val || val === '-') {
        if (hideEmpty && key !== 'sku') return
        val = '--'
      }
      var spanCls = (key === 'sku' || key === 'salesSchema' || key === 'follow_max_price' || val.length > 10) ? ' span3' : ''
      var tone = val === '--' ? ' miss' : ''
      if (val !== '--') {
        if (key === 'salesDynamics') {
          if (val.indexOf('+') === 0) tone = ' green'
          else if (val.indexOf('-') === 0) tone = ' red'
        } else if (key === 'drr') {
          var drrNum = parseFloat(val)
          if (isFinite(drrNum) && drrNum >= 20) tone = ' orange'
        } else if (key === 'follow_max_price') {
          tone = ' blue'
        }
      }
      mcards.push('<div class="ck-mcard' + spanCls + '" title="' + esc(tip + (val !== '--' ? '：' + val : '')) + '">'
        + '<div class="ck-mk">' + esc(shortLbl) + '</div>'
        + '<div class="ck-mv' + tone + '">' + esc(val) + '</div>'
        + '</div>')
    })
    if (mcards.length) {
      html += '<div class="ck-more-grid">' + mcards.join('') + '</div>'
    }
    html += '<button type="button" class="ck-exp" data-zl-expand="' + esc(sku) + '">收起更多指标 ▴</button>'
    return html
  }

  function inRange(val, min, max) {
    if (min == null && max == null) return true
    if (val == null || val === '' || !Number.isFinite(Number(val))) return false
    var n = Number(val)
    if (min != null && n < min) return false
    if (max != null && n > max) return false
    return true
  }

  function parseDyn(card) {
    if (!card) return null
    if (C().parseSalesDynamics) return C().parseSalesDynamics(card.salesDynamics)
    var n = Number(card.salesDynamics)
    return Number.isFinite(n) ? n : null
  }

  function weightOf(card) {
    if (!card) return null
    if (card.weightG != null && Number.isFinite(Number(card.weightG))) return Number(card.weightG)
    var t = String(card.custom_weight || '')
    var m = t.replace(',', '.').match(/([\d.]+)/)
    return m ? Number(m[1]) : null
  }

  function scoreOf(rec) {
    var card = rec && rec.card
    if (!card || !C().scoreFollowWorth) return null
    var w = C().scoreFollowWorth(card, { follow: rec.follow })
    if (!w || w.score == null) return null
    if (!(card.soldCount != null || card._hasSales)) return null
    return w.score
  }

  function brandedOf(card) {
    var b = card && card.brand
    if (C().isBranded) return C().isBranded(b)
    return !!(b && b !== '无品牌')
  }

  function ruleMatches(rule, sku, rec, tilePrice) {
    if (!rule) return false
    var card = (rec && rec.card) || {}
    if (rule.brand === 'yes' && !brandedOf(card)) return false
    if (rule.brand === 'no' && brandedOf(card)) return false
    if (!inRange(scoreOf(rec), rule.scoreMin, rule.scoreMax)) return false
    if (!inRange(card.soldCount, rule.soldCountMin, rule.soldCountMax)) return false
    if (!inRange(card.soldSum, rule.soldSumMin, rule.soldSumMax)) return false
    var price = tilePrice
    if (price == null && rec && rec.price != null) price = rec.price
    if (price == null && card.avgPrice != null) price = card.avgPrice
    if (!inRange(price, rule.priceMin, rule.priceMax)) return false
    if (!inRange(weightOf(card), rule.weightMin, rule.weightMax)) return false
    if (!inRange(card.createDays, rule.createDaysMin, rule.createDaysMax)) return false
    if (!inRange(parseDyn(card), rule.salesDynamicsMin, rule.salesDynamicsMax)) return false
    if (!inRange(card.drr, rule.drrMin, rule.drrMax)) return false
    if (!inRange(card.daysInPromo, rule.daysInPromoMin, rule.daysInPromoMax)) return false
    if (!inRange(card.discount, rule.discountMin, rule.discountMax)) return false
    if (!inRange(card.daysWithTrafarets, rule.trafaretsMin, rule.trafaretsMax)) return false
    if (!inRange(card.qtyViewPdp, rule.viewsMin, rule.viewsMax)) return false
    if (!inRange(card.custom_click_rate, rule.clickMin, rule.clickMax)) return false
    if (!inRange(card.convViewToOrder, rule.convMin, rule.convMax)) return false
    return true
  }

  function hitsFor(sku, rec, tile) {
    var price = tile ? priceOfTile(tile) : (rec && rec.price)
    var rules = ((prefs && prefs.rules) || []).slice().sort(function (a, b) { return (a.priority || 0) - (b.priority || 0) })
    return rules.filter(function (r) { return ruleMatches(r, sku, rec, price) })
  }

  function headerExtras(sku, rec, tile) {
    var hits = hitsFor(sku, rec, tile)
    var html = '<div class="hd-tags">'
    hits.forEach(function (r) {
      var tag = r.tag || r.name
      if (!tag) return
      var bg = r.bg || '#005bff'
      html += '<span class="rtag" style="background:' + esc(bg) + '">' + esc(tag) + '</span>'
    })
    var fav = favMap[sku]
    if (fav) {
      if (fav.pooled) html += '<span class="fav-badge">已收藏</span>'
      else html += '<span class="fav-badge warn" title="' + esc(fav.error || '') + '">已本地收藏（未写入 YangNex 候选池）</span>'
    }
    html += '</div>'
    return { html: html, hits: hits }
  }

  /**
   * 卡片底色状态类（2026-12-04 用户口径）：
   * - st-good（推荐跟卖）→ 浅绿渐变
   * - st-mid（一般）→ 黄橙渐变
   * - st-low（不推荐跟卖）→ 粉红渐变
   * - st-wait（暂无数据 / 暂缓打分）→ 灰渐变
   * 口径与徽标同一处：scoreFollowWorth + followAdviceLabel，不在 UI 层另立阈值。
   */
  function stateClassOf(sku, rec, tile) {
    if (!rec || rec.status === 'empty' || rec.status === 'no-seller') return 'st-wait'
    if (!(rec.card || rec.follow)) return 'st-wait'
    var card = rec.card || {}
    var view = viewOf(sku, rec)
    var worth = C().scoreFollowWorth ? C().scoreFollowWorth(view, { follow: rec.follow }) : null
    var hasScore = !!(worth && worth.score != null && (card.soldCount != null || card._hasSales))
    if (!hasScore) return 'st-wait'
    var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy }
    var isLocal = tileIsLocal(tile, rec)
    var diag = C().diagnoseCardRisks
      ? C().diagnoseCardRisks(view, worth, { follow: rec.follow, isLocalProduct: isLocal, hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller) })
      : { highReturn: false, isBranded: false }
    var adv = C().followAdviceLabel
      ? C().followAdviceLabel(worth.score, {
          abnormalPrice: !!(worth && worth.abnormalPrice),
          canCopy: can && can.canCopy,
          isLocalProduct: isLocal,
          hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller),
          highReturn: !!diag.highReturn,
          isBranded: !!diag.isBranded,
        })
      : null
    if (adv && adv.key === 'yes') return 'st-good'
    if (adv && adv.key === 'mid') return 'st-mid'
    if (adv && adv.key === 'no') return 'st-low'
    return 'st-wait'
  }

  function applyCardChrome(box, sku, rec) {
    var tile = box.parentElement
    var extra = headerExtras(sku, rec, tile)
    var hits = extra.hits
    box.classList.toggle('is-hit', hits.length > 0)
    box.classList.remove('st-good', 'st-mid', 'st-low', 'st-wait')
    box.classList.add(stateClassOf(sku, rec, tile))
    box.classList.remove('has-rib')
    if (hits[0] && hits[0].bg) box.style.background = hits[0].bg
    else box.style.background = ''
    var filter = (prefs && prefs.filter) || ''
    var hide = false
    if (filter === '__tagged__') hide = hits.length === 0
    else if (filter) hide = !hits.some(function (h) { return h.id === filter })
    box.classList.toggle('is-filtered-out', hide)
    return extra
  }

  function paintSku(sku) {
    boxesOf(sku).forEach(function (box) {
      var rec = cache[sku] || { status: 'loading' }
      var hint = ''
      if (rec.status === 'loading') hint = '<div class="hint">正在拉取商品卡数据…</div>'
      else if (rec.status === 'no-seller') hint = '<div class="hint">' + esc(rec.message || '请先打开卖家后台') + ' <a class="link" href="https://seller.ozon.ru" target="_blank" rel="noopener noreferrer" style="text-decoration:underline;font-weight:700">打开 seller.ozon.ru 登录</a> <span class="link" data-zl-retry="' + esc(sku) + '">重试</span></div>'
      else if (rec.status === 'empty') hint = '<div class="hint">' + esc(rec.message || '暂无数据') + (rec.failed ? ' <span class="link" data-zl-retry="' + esc(sku) + '">重试</span>' : '') + '</div>'
      var extra = applyCardChrome(box, sku, rec)
      var tile = box.parentElement
      var card = (rec && rec.card) || {}
      var view = viewOf(sku, rec)
      var isLocal = tileIsLocal(tile, rec)
      var worth = (rec && (rec.card || rec.follow) && C().scoreFollowWorth) ? C().scoreFollowWorth(view, { follow: rec.follow }) : null
      var diag = (rec && rec.status !== 'empty' && rec.status !== 'no-seller' && (rec.card || rec.follow) && C().diagnoseCardRisks)
        ? C().diagnoseCardRisks(view, worth, { follow: rec.follow, isLocalProduct: isLocal, hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller) })
        : { highReturn: false, isLocal: isLocal, isBranded: false, reasons: [] }
      var agePill = (rec && rec.status !== 'empty' && rec.status !== 'no-seller' && C().productAgeBadge)
        ? C().productAgeBadge(card.createDays)
        : null
      var can = C().inferCanCopy ? C().inferCanCopy(card) : { canCopy: card.canCopy }
      var advForCta = (worth && worth.score != null && C().followAdviceLabel)
        ? C().followAdviceLabel(worth.score, {
            abnormalPrice: !!(worth && worth.abnormalPrice),
            canCopy: can && can.canCopy,
            isLocalProduct: isLocal,
            hasRussianLocalSeller: !!(rec && rec.follow && rec.follow.hasRussianLocalSeller),
            highReturn: !!diag.highReturn,
            isBranded: !!diag.isBranded,
          })
        : null
      var rightPills = ''
      if (diag.highReturn) {
        var rTip = (diag.reasons.find(function (r) { return r.key === 'high_return' }) || {}).tip || '退货率过高预警'
        rightPills += '<span class="age-pill risk" title="' + esc(rTip) + '">高退货率</span>'
      }
      if (agePill) {
        rightPills += '<span class="age-pill ' + agePill.cls + '" title="' + esc(agePill.tip) + '">' + esc(agePill.label) + '</span>'
      }
      var rightHtml = rightPills ? ('<div class="hd-right">' + rightPills + '</div>') : ''
      var pooledNow = !!(favMap[sku] && favMap[sku].pooled)
      var ctaCls = isLocal ? 'cta caution' : 'cta pri'
      var ctaLabel = isLocal
        ? ((advForCta && advForCta.key === 'no') ? '仅可精铺参考 ↗' : '本土·仅可精铺 ↗')
        : ((can && can.canCopy === false) ? '去详情页精铺 ↗' : '去详情页跟卖 ↗')
      var ctaTitle = isLocal
        ? '本土发货严禁直接跟卖，打开详情页仅作精铺参考'
        : ((can && can.canCopy === false)
            ? '不可直接复制跟卖，点击打开详情页走精铺上架'
            : '在新标签打开商品详情页并自动加载完整数据与选品侧栏')
      var html = '<div class="hd"><span class="mark">' + YN_MARK_SVG + '</span><b class="yn-wm">Yang<span>Nex</span><a href="https://yangnex.com" target="_blank" rel="noopener noreferrer" title="yangnex.com 官网" style="font-size:.95em;font-weight:800;color:#2563eb;text-decoration:none;letter-spacing:0">.com</a></b>' + extra.html + rightHtml + '</div>'
        + badgesFor(sku, rec, diag, tile) + hint + rowsFor(sku, rec)
        + '<div class="cta-row">'
        + '<button class="' + ctaCls + '" type="button" data-zl-open-pdp="' + esc(sku) + '" title="' + esc(ctaTitle) + '">' + ctaLabel + '</button>'
        + '<button class="cta sec' + (pooledNow ? ' done' : '') + '" type="button" data-zl-pool="' + esc(sku) + '" title="加入 YangNex 待选池（不直接发布）">' + (pooledNow ? '✓ 已入池' : '+ 待选池') + '</button>'
        + '</div>'
      if (box.__zlHtml !== html) {
        box.innerHTML = html
        box.__zlHtml = html
      }
    })
  }

  function paintAll() {
    Object.keys(cache).forEach(paintSku)
    refreshBar()
    checkFavoriteShopStatus()
    renderQuickFilterBtn()
  }

  function enhanceTileDeliveryButton(tile) {
    if (!tile || !tile.querySelectorAll || !C() || !C().parseDeliveryInfo) return
    var btns = tile.querySelectorAll('button')
    for (var i = 0; i < btns.length; i++) {
      var btn = btns[i]
      if (!btn || btn.classList.contains('zl-jh-deliv-btn')) continue
      if (btn.closest && btn.closest('.zl-jh-mini')) continue
      var raw = btn.getAttribute('data-zl-orig-deliv') || String(btn.textContent || '').replace(/\s+/g, ' ').trim()
      if (!raw || raw.length > 48) continue
      var info = C().parseDeliveryInfo(raw)
      if (!info || !info.label) continue
      if (info.days == null && info.shipDays == null && !/送达|发货/.test(info.label)) continue
      var isLocal = !!info.isLocalBySpeed
      tile.__zlDeliveryInfo = { isLocal: isLocal, days: info.days, shipDays: info.shipDays, raw: raw, label: info.label }
      var txt = isLocal
        ? ('本土商品 · ' + ((info.days != null && info.days <= 2) || info.shipDays != null ? info.label : (info.label + (info.days != null ? ('（' + info.days + '天）') : ''))))
        : ('跨境商品 · ' + info.label + (info.days != null ? ('（' + info.days + '天）') : ''))
      btn.setAttribute('data-zl-orig-deliv', raw)
      btn.classList.add('zl-jh-orig-btn')
      var sib = btn.nextElementSibling
      if (sib && sib.classList && sib.classList.contains('zl-jh-deliv-btn')) {
        if (sib.textContent !== txt) sib.textContent = txt
        sib.className = 'zl-jh-deliv-btn ' + (isLocal ? 'local' : 'cb')
        sib.title = '原文：' + raw + '（点击正常加购）'
      } else {
        var fake = document.createElement('button')
        fake.type = 'button'
        fake.className = 'zl-jh-deliv-btn ' + (isLocal ? 'local' : 'cb')
        fake.setAttribute('data-zl-tr', '1')
        fake.textContent = txt
        fake.title = '原文：' + raw + '（点击正常加购）'
        ;(function (origBtn) {
          fake.addEventListener('click', function (ev) {
            ev.preventDefault()
            ev.stopPropagation()
            try { origBtn.click() } catch (e) {}
          })
        })(btn)
        if (btn.parentNode) btn.parentNode.insertBefore(fake, btn.nextSibling)
      }
      break
    }
  }

  function ensureCard(tile) {
    if (isIgnoredContext(tile)) return
    var sku = skuOfTile(tile)
    if (!sku) return
    try { enhanceTileDeliveryButton(tile) } catch (e) {}
    var existed = tile.querySelector('[' + CARD_ATTR + ']')
    if (existed) {
      if (existed.getAttribute(CARD_ATTR) !== sku) {
        existed.setAttribute(CARD_ATTR, sku)
        registerBox(sku, existed)
        schedulePaint(sku)
      } else if (!existed.__zlSku) {
        registerBox(sku, existed)
        schedulePaint(sku)
      }
      watchBox(existed, sku)
      return
    }
    var box = document.createElement('div')
    box.className = 'zl-jh-mini'
    box.setAttribute(CARD_ATTR, sku)
    tile.appendChild(box)
    registerBox(sku, box)
    paintSku(sku)
    watchBox(box, sku)
  }

  function scan() {
    if (!C() || !C().isListPage()) {
      detach()
      return
    }
    ensureStyle()
    ensureFab()
    findTiles().forEach(ensureCard)
  }

  function detach() {
    document.querySelectorAll('.zl-jh-mini').forEach(function (el) { el.remove() })
    document.querySelectorAll('.zl-jh-deliv-btn').forEach(function (el) { el.remove() })
    document.querySelectorAll('.zl-jh-orig-btn').forEach(function (el) { el.classList.remove('zl-jh-orig-btn') })
    var bar = document.getElementById(BAR_ID)
    if (bar) bar.remove()
    closeMenu()
    var fab = document.getElementById(FAB_ID)
    if (fab) fab.remove()
    closeModal()
    if (packIO) { packIO.disconnect(); packIO = null }
    if (cardIO) { cardIO.disconnect(); cardIO = null }
    visibleSkus.clear()
    skuBoxes = {}
    dirtySkus = {}
    followQueue.length = 0
    followQueued = {}
  }

  function favCount() {
    var n = 0, local = 0, pooled = 0
    Object.keys(favMap).forEach(function (k) {
      n++
      if (favMap[k] && favMap[k].pooled) pooled++
      else local++
    })
    return { n: n, local: local, pooled: pooled }
  }

  function refreshBar() {
    var menu = document.getElementById(MENU_ID)
    if (menu) {
      var st = menu.querySelector('.stat')
      if (st) {
        var c = favCount()
        st.textContent = c.n ? ('收藏 ' + c.pooled + ' 入池' + (c.local ? '，' + c.local + ' 仅本地' : '')) : ''
      }
    }
    var bar = document.getElementById(BAR_ID)
    if (!bar) return
    var sel = bar.querySelector('[data-act="filter"]')
    if (sel) {
      var cur = (prefs && prefs.filter) || ''
      var html = '<option value="">全部</option><option value="__tagged__">已打标签</option>'
      ;((prefs && prefs.rules) || []).forEach(function (r) {
        html += '<option value="' + esc(r.id) + '">' + esc(r.tag || r.name || r.id) + '</option>'
      })
      sel.innerHTML = html
      sel.value = cur
    }
    var hide = bar.querySelector('[data-act="hide-empty"]')
    if (hide) hide.checked = !!(prefs && prefs.hideEmpty)
    var st = bar.querySelector('.stat')
    if (st) {
      var c = favCount()
      st.textContent = c.n ? ('收藏 ' + c.pooled + ' 入池' + (c.local ? '，' + c.local + ' 仅本地' : '')) : ''
    }
  }

  function closeMenu() {
    var m = document.getElementById(MENU_ID)
    if (m) m.remove()
  }

  function showToast(text, link) {
    document.querySelectorAll('.zl-jh-toast').forEach(function (n) { n.remove() })
    var el = document.createElement('div')
    el.className = 'zl-jh-toast'
    el.textContent = text
    if (link && link.href) {
      var a = document.createElement('a')
      a.href = link.href
      a.target = '_blank'
      a.rel = 'noopener noreferrer'
      a.textContent = link.label || link.href
      a.style.cssText = 'display:block;margin-top:6px;color:#7dd3fc;font-weight:700;text-decoration:underline;cursor:pointer'
      el.appendChild(a)
    }
    document.documentElement.appendChild(el)
    setTimeout(function () { if (el.parentNode) el.remove() }, link ? 9000 : 4200)
  }

  function openPrefs() {
    closeMenu()
    var cur = (prefs && prefs.filter) || ''
    var opts = '<option value="">全部</option><option value="__tagged__"' + (cur === '__tagged__' ? ' selected' : '') + '>已打标签</option>'
    ;((prefs && prefs.rules) || []).forEach(function (r) {
      var id = r.id || ''
      opts += '<option value="' + esc(id) + '"' + (cur === id ? ' selected' : '') + '>' + esc(r.tag || r.name || id) + '</option>'
    })
    var wrap = openModal(
      '<div class="mh"><h3>偏好设置</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb"><div class="row2" style="grid-template-columns:1fr">'
      + '<div><label class="lb">筛选当前已渲染的 YangNex 数据卡（不改官方搜索排序）</label>'
      + '<select name="filter" style="width:100%;padding:8px;border:1px solid #e6edf5;border-radius:8px">' + opts + '</select></div>'
      + '<div style="margin-top:12px"><label class="chk"><input type="checkbox" name="hideEmpty"' + (prefs && prefs.hideEmpty ? ' checked' : '') + '> 隐藏空字段</label></div>'
      + '</div></div>'
      + '<div class="mf"><button type="button" class="btn ghost" data-act="close">取消</button>'
      + '<button type="button" class="btn pri" data-act="ok">确定</button></div>'
    )
    wrap.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'close') closeModal()
      if (act !== 'ok') return
      var box = wrap.querySelector('.box')
      var sel = box.querySelector('[name="filter"]')
      var hide = box.querySelector('[name="hideEmpty"]')
      prefs.filter = sel ? (sel.value || '') : ''
      prefs.hideEmpty = !!(hide && hide.checked)
      savePrefs(); paintAll(); closeModal()
    })
  }

  function openTerminal() {
    closeMenu()
    var wrap = openModal(
      '<div class="mh"><h3>进入选品中台</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb"><p>YangNex 中台是本机桌面应用（Electron）。正式版由桌面端直接加载界面，没有可在浏览器里打开的稳定网页地址；开发态才会使用 <code>http://127.0.0.1:5199/</code>。</p>'
      + '<p>待选池保存在浏览器本地（开源版不上云、不上架），完整工具见 yangnex.com。</p></div>'
      + '<div class="mf"><button type="button" class="btn pri" data-act="close">知道了</button></div>'
    )
    wrap.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'close') closeModal()
    })
  }

  // ==================== 快捷筛选（店铺页 & 类目/搜索列表页通用） ====================
  var qfCurrencyOverride = null

  function detectPageCurrency() {
    if (qfCurrencyOverride) return qfCurrencyOverride
    var text = document.body ? (document.body.innerText || '') : ''
    var cnyHits = (text.match(/¥/g) || []).length
    var rubHits = (text.match(/₽/g) || []).length
    if (cnyHits > rubHits) return 'CNY'
    if (rubHits > cnyHits) return 'RUB'
    try {
      var u = new URL(location.href)
      var cp = u.searchParams.get('currency_price') || ''
      if (cp) {
        var firstNum = parseFloat(cp.split(';')[0])
        if (Number.isFinite(firstNum) && firstNum <= 200) return 'CNY'
      }
    } catch (e) {}
    return 'RUB'
  }

  function getSavedPriceRange(cur) {
    var def = cur === 'CNY' ? { min: 70, max: 500 } : { min: 750, max: 4999 }
    try {
      var raw = localStorage.getItem('zl_jh_qf_price_' + cur)
      if (raw) {
        var p = JSON.parse(raw)
        if (Number(p.min) >= 0 && Number(p.max) > Number(p.min)) {
          return { min: Number(p.min), max: Number(p.max) }
        }
      }
    } catch (e) {}
    return def
  }

  function savePriceRange(cur, minVal, maxVal) {
    try {
      localStorage.setItem('zl_jh_qf_price_' + cur, JSON.stringify({ min: minVal, max: maxVal }))
    } catch (e) {}
  }

  function getCurrentQuickFilterMode() {
    try {
      var sp = new URL(location.href).searchParams
      if (sp.get('isbest') === 't') {
        if (sp.get('currency_price') && sp.get('sorting') === 'new') return 'price_new_best'
        if (sp.get('sorting') === 'new') return 'new_best'
        if (sp.get('sorting') === 'score') return 'hot_best'
      }
    } catch (e) {}
    return ''
  }

  function applyQuickFilter(mode, customMin, customMax) {
    var u = new URL(location.href)
    u.searchParams.delete('page')
    var cur = detectPageCurrency()
    var sym = cur === 'CNY' ? '¥' : '₽'
    if (mode === 'new_best') {
      u.searchParams.set('isbest', 't')
      u.searchParams.set('sorting', 'new')
      u.searchParams.delete('currency_price')
      showToast('正在筛选：新品 + 畅销…')
    } else if (mode === 'hot_best') {
      u.searchParams.set('isbest', 't')
      u.searchParams.set('sorting', 'score')
      u.searchParams.delete('currency_price')
      showToast('正在筛选：流行 + 畅销…')
    } else if (mode === 'price_new_best') {
      var saved = getSavedPriceRange(cur)
      var minV = Number(customMin)
      var maxV = Number(customMax)
      if (!Number.isFinite(minV) || minV < 0) minV = saved.min
      if (!Number.isFinite(maxV) || maxV <= minV) maxV = saved.max
      savePriceRange(cur, minV, maxV)
      u.searchParams.set('currency_price', minV.toFixed(3) + ';' + maxV.toFixed(3))
      u.searchParams.set('isbest', 't')
      u.searchParams.set('sorting', 'new')
      showToast('正在筛选：价格 ' + minV + '~' + maxV + sym + ' + 新品畅销…')
    } else if (mode === 'reset') {
      u.searchParams.delete('isbest')
      u.searchParams.delete('sorting')
      u.searchParams.delete('currency_price')
      showToast('已清除快捷筛选')
    }
    location.href = u.toString()
  }

  function closeQuickFilterPanel() {
    var p = document.getElementById(QF_PANEL_ID)
    if (p) p.remove()
  }

  function openQuickFilterPanel() {
    if (document.getElementById(QF_PANEL_ID)) { closeQuickFilterPanel(); return }
    var cur = detectPageCurrency()
    var sym = cur === 'CNY' ? '¥' : '₽'
    var range = getSavedPriceRange(cur)
    var activeMode = getCurrentQuickFilterMode()

    var panel = document.createElement('div')
    panel.id = QF_PANEL_ID
    if (!isSellerPage()) panel.style.bottom = '200px'
    panel.innerHTML =
      '<div class="qf-hd">'
      + '<span class="qf-title">⚡ 快捷筛选</span>'
      + '<button type="button" class="qf-cur" data-qf="toggle-cur">' + (cur === 'CNY' ? '¥ 人民币' : '₽ 卢布') + ' ↻</button>'
      + '</div>'
      + '<button type="button" class="qf-btn' + (activeMode === 'new_best' ? ' on' : '') + '" data-qf="new_best"><span>新品 + 畅销</span><span class="qf-kbd">Alt+1</span></button>'
      + '<button type="button" class="qf-btn' + (activeMode === 'hot_best' ? ' on' : '') + '" data-qf="hot_best"><span>流行 + 畅销</span><span class="qf-kbd">Alt+2</span></button>'
      + '<div class="qf-price-row">'
      + '<input type="number" id="zl-jh-qf-min" value="' + range.min + '" min="0" placeholder="最低" />'
      + '<span>~</span>'
      + '<input type="number" id="zl-jh-qf-max" value="' + range.max + '" min="1" placeholder="最高" />'
      + '<span style="color:#64748b;font-weight:700">' + sym + '</span>'
      + '</div>'
      + '<button type="button" class="qf-btn' + (activeMode === 'price_new_best' ? ' on' : '') + '" data-qf="price_new_best"><span>价格段 + 新品畅销</span><span class="qf-kbd">Alt+3</span></button>'
      + '<button type="button" class="qf-reset" data-qf="reset">清除筛选 (Alt+0)</button>'

    document.documentElement.appendChild(panel)
    panel.addEventListener('click', function (e) {
      e.stopPropagation()
      var act = e.target && e.target.closest && e.target.closest('[data-qf]') && e.target.closest('[data-qf]').getAttribute('data-qf')
      if (!act) return
      if (act === 'toggle-cur') {
        qfCurrencyOverride = (cur === 'CNY' ? 'RUB' : 'CNY')
        closeQuickFilterPanel()
        openQuickFilterPanel()
        return
      }
      if (act === 'price_new_best') {
        var minEl = document.getElementById('zl-jh-qf-min')
        var maxEl = document.getElementById('zl-jh-qf-max')
        applyQuickFilter('price_new_best', minEl && minEl.value, maxEl && maxEl.value)
        return
      }
      applyQuickFilter(act)
    })
  }

  function renderQuickFilterBtn() {
    var existing = document.getElementById(QF_BTN_ID)
    if (!C() || !C().isListPage()) {
      if (existing) existing.remove()
      closeQuickFilterPanel()
      return
    }
    if (!existing) {
      existing = document.createElement('button')
      existing.id = QF_BTN_ID
      existing.type = 'button'
      existing.textContent = '⚡ 快捷筛选'
      existing.title = '快捷筛选 (Alt+1 新品畅销 / Alt+2 流行畅销 / Alt+3 价格段+新品畅销)'
      existing.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        openQuickFilterPanel()
      })
      document.documentElement.appendChild(existing)
    }
    var activeMode = getCurrentQuickFilterMode()
    existing.className = (!isSellerPage() ? 'no-shop' : '') + (activeMode ? ' is-active' : '')
  }

  if (!window.__zlJinheQuickFilterKeyBound) {
    window.__zlJinheQuickFilterKeyBound = true
    window.addEventListener('keydown', function (e) {
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      var tag = e.target && e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target && e.target.isContentEditable)) return
      if (!C() || !C().isListPage()) return
      var k = e.key
      var c = e.code
      if (k === '1' || c === 'Digit1' || c === 'Numpad1') { e.preventDefault(); applyQuickFilter('new_best') }
      else if (k === '2' || c === 'Digit2' || c === 'Numpad2') { e.preventDefault(); applyQuickFilter('hot_best') }
      else if (k === '3' || c === 'Digit3' || c === 'Numpad3') { e.preventDefault(); applyQuickFilter('price_new_best') }
      else if (k === '0' || c === 'Digit0' || c === 'Numpad0') { e.preventDefault(); applyQuickFilter('reset') }
    }, true)
  }

  function isSellerPage() {
    return /^\/seller\/([^/?#]+)/i.test(String(location.pathname || ''))
  }

  function extractSellerKey() {
    var m = String(location.pathname || '').match(/^\/seller\/([^/?#]+)/i)
    if (!m) return null
    var sellerKey = m[1].replace(/\/+$/, '')
    var idM = sellerKey.match(/(\d{4,})$/)
    return {
      sellerKey: sellerKey,
      sellerId: idM ? idM[1] : (/^\d+$/.test(sellerKey) ? sellerKey : ''),
      url: location.origin + '/seller/' + sellerKey + '/',
    }
  }

  var favShopState = { sellerKey: '', favorited: false, busy: false }

  function renderFavShopBtn() {
    var existing = document.getElementById(FAV_SHOP_BTN_ID)
    if (!isSellerPage()) {
      if (existing) existing.remove()
      return
    }
    var info = extractSellerKey()
    if (!info) return
    if (!existing) {
      existing = document.createElement('button')
      existing.id = FAV_SHOP_BTN_ID
      existing.type = 'button'
      existing.addEventListener('click', function (e) {
        e.preventDefault()
        e.stopPropagation()
        handleFavoriteShopClick()
      })
      document.documentElement.appendChild(existing)
    }
    if (favShopState.busy) {
      existing.innerHTML = '<span class="fav-heart">⏳</span><span>收藏中...</span>'
      existing.disabled = true
    } else if (favShopState.favorited && favShopState.sellerKey === info.sellerKey) {
      existing.className = 'is-saved'
      existing.innerHTML = '<span class="fav-heart">♥</span><span>已收藏店铺</span>'
      existing.disabled = false
    } else {
      existing.className = ''
      existing.innerHTML = '<span class="fav-heart">♡</span><span>收藏店铺</span>'
      existing.disabled = false
    }
  }

  function checkFavoriteShopStatus() {
    var info = extractSellerKey()
    if (!info) { renderFavShopBtn(); return }
    if (favShopState.sellerKey === info.sellerKey) { renderFavShopBtn(); return }
    favShopState.sellerKey = info.sellerKey
    favShopState.favorited = false
    favShopState.busy = false
    renderFavShopBtn()
    if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
      chrome.runtime.sendMessage({ type: 'ZL_FAVORITE_SHOP_CHECK', sellerKey: info.sellerKey }, function (resp) {
        if (chrome.runtime.lastError) return
        if (resp && resp.ok && favShopState.sellerKey === info.sellerKey) {
          favShopState.favorited = !!resp.favorited
          renderFavShopBtn()
        }
      })
    }
  }

  async function collectSellerProfileFromPage() {
    var info = extractSellerKey()
    if (!info) throw new Error('当前不是 OZON 店铺页')
    var bodyText = document.body ? (document.body.innerText || '') : ''
    var h1 = document.querySelector('h1')
    var name = h1 ? h1.innerText.trim() : info.sellerKey
    var parseCount = function (m) {
      if (!m) return null
      var n = parseFloat(String(m[1]).replace(/\s/g, '').replace(',', '.'))
      if (!isFinite(n)) return null
      var u = (m[2] || '').toUpperCase()
      if (u === 'K' || u === 'К') return Math.round(n * 1000)
      if (u === 'M' || u === 'М') return Math.round(n * 1000000)
      if (u === '万') return Math.round(n * 10000)
      return Math.round(n)
    }
    var ratingM = bodyText.match(/\b([1-5][.,]\d)\b/)
    var reviewM = bodyText.match(/(\d+(?:[.,\s]\d+)?)\s*([KКMМ万])?\s*(?:评价|отзыв)/i)
    var orderM = bodyText.match(/(\d+(?:[.,\s]\d+)?)\s*([KКMМ万])?\s*(?:个?订单|заказ)/i)
    var followersM = bodyText.match(/(\d+(?:[.,\s]\d+)?)\s*([KКMМ万])?\s*(?:人关注|подписчик)/i)

    var categories = []
    document.querySelectorAll('aside a, [data-widget*="category"] a').forEach(function (a) {
      var t = (a.innerText || '').trim()
      if (t && t.length >= 2 && t.length <= 40 && !/查看全部|посмотреть/i.test(t) && categories.indexOf(t) < 0) {
        categories.push(t)
      }
    })

    var ozonTenureText = ''
    var companyInfo = ''
    var operatingMode = ''
    if (info.sellerId) {
      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null
      var modalTimer = ctrl ? setTimeout(function () { try { ctrl.abort() } catch (e) {} }, 3000) : null
      try {
        var modalUrl = location.origin + '/api/entrypoint-api.bx/page/json/v2?url=' + encodeURIComponent('/modal/shop-in-shop-info?seller_id=' + info.sellerId)
        var r = await fetch(modalUrl, { credentials: 'include', signal: ctrl ? ctrl.signal : undefined })
        if (r.ok) {
          var j = await r.json()
          var rawStr = JSON.stringify(j || {})
          var tenureM = rawStr.match(/(?:与\s*Ozon\s*合作|Работает\s+на\s+Ozon|Сотрудничество\s+с\s+Ozon)[^"\\]{0,30}"?(\d+\s*(?:年|个?月|год|года|лет|мес[^"]*))/i)
          if (tenureM) ozonTenureText = tenureM[1].trim()
          var modeM = rawStr.match(/(?:操作模式|Схема\s+работы)[^"\\]{0,20}([^"\\]{2,40})/i)
          if (modeM) operatingMode = modeM[1].trim()
        }
      } catch (e) {} finally {
        if (modalTimer) clearTimeout(modalTimer)
      }
    }

    var seedItems = []
    var seenSku = {}
    document.querySelectorAll('a[href*="/product/"]').forEach(function (a) {
      if (seedItems.length >= 20) return
      var href = a.getAttribute('href') || ''
      var clean = href.split('?')[0].replace(/\/+$/, '')
      var m = clean.match(/(\d{6,})$/)
      if (!m || seenSku[m[1]]) return
      seenSku[m[1]] = 1
      var img = a.querySelector('img')
      var card = a.closest('[data-widget]') || a.parentElement
      var cText = card ? (card.innerText || '') : ''
      var pm = cText.match(/([\d\s]{2,})\s*₽/)
      seedItems.push({
        sku: m[1],
        title: (img && img.alt) || (a.getAttribute('aria-label') || '').trim(),
        url: location.origin + href.split('?')[0],
        mainImage: img ? (img.getAttribute('src') || img.getAttribute('data-src') || '') : '',
        priceRub: pm ? parseInt(pm[1].replace(/\s/g, ''), 10) : null,
      })
    })

    return {
      sellerKey: info.sellerKey,
      sellerId: info.sellerId,
      url: info.url,
      name: name,
      rating: ratingM ? parseFloat(ratingM[1].replace(',', '.')) : null,
      reviewCount: parseCount(reviewM),
      orderCount: parseCount(orderM),
      followersCount: parseCount(followersM),
      ozonTenureText: ozonTenureText,
      companyInfo: companyInfo,
      operatingMode: operatingMode,
      categories: categories.slice(0, 15),
      seedItems: seedItems,
      source: 'extension',
    }
  }

  async function handleFavoriteShopClick() {
    if (favShopState.busy) return
    var info = extractSellerKey()
    if (!info) return
    favShopState.busy = true
    renderFavShopBtn()
    try {
      if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
        throw new Error('扩展上下文已失效，请刷新当前页面重试')
      }
      var payload = await collectSellerProfileFromPage()
      var settled = false
      var msgTimer = setTimeout(function () {
        if (settled) return
        settled = true
        favShopState.busy = false
        renderFavShopBtn()
        showToast('✕ 收藏超时：扩展后台未响应，请刷新页面重试')
      }, 12000)
      chrome.runtime.sendMessage({ type: 'ZL_FAVORITE_SHOP_ADD', payload: payload }, function (resp) {
        clearTimeout(msgTimer)
        var lastErr = chrome.runtime && chrome.runtime.lastError
        if (settled) {
          if (!lastErr && resp && resp.ok && favShopState.sellerKey === info.sellerKey) {
            favShopState.favorited = true
            renderFavShopBtn()
          }
          return
        }
        settled = true
        favShopState.busy = false
        if (lastErr || !resp || !resp.ok) {
          renderFavShopBtn()
          var errMsg = (resp && resp.error) || (lastErr && lastErr.message) || '扩展后台未响应'
          showToast('✕ 收藏失败：' + errMsg)
          return
        }
        favShopState.favorited = true
        favShopState.sellerKey = info.sellerKey
        renderFavShopBtn()
        var s = resp.shop || payload
        showToast('✓ 收藏成功：「' + (s.name || info.sellerKey) + '」' + (s.order_count ? (' · ' + s.order_count + '单') : '') + (s.rating ? (' / ' + s.rating + '分') : '') + '，已保存在本地')
      })
    } catch (e) {
      favShopState.busy = false
      renderFavShopBtn()
      showToast('✕ 收藏失败：' + e.message)
    }
  }

  function openFabMenu() {
    if (document.getElementById(MENU_ID)) { closeMenu(); return }
    var menu = document.createElement('div')
    menu.id = MENU_ID
    menu.innerHTML = '<div class="hd"><span class="name" style="display:inline-flex;align-items:center;gap:7px;font-weight:900;font-size:15.5px;letter-spacing:-.035em">' + YN_MARK_SVG + '<span>Yang<span style="background:linear-gradient(135deg,#2563eb,#06b6d4);-webkit-background-clip:text;background-clip:text;color:transparent">Nex</span><a href="https://yangnex.com" target="_blank" rel="noopener noreferrer" title="yangnex.com 官网" style="font-size:.95em;font-weight:800;color:#2563eb;text-decoration:none;letter-spacing:0">.com</a></span></span><span class="ver">V ' + LIST_VERSION + '</span></div>'
      + (isSellerPage() ? '<button type="button" class="item" data-act="favshop">' + (favShopState.favorited ? '♥ 更新/重抓当前收藏店铺' : '♡ 收藏当前店铺并选品') + '</button>' : '')
      + '<button type="button" class="item" data-act="prefs">偏好设置</button>'
      + '<button type="button" class="item" data-act="cardcfg">选品设置</button>'
      + '<button type="button" class="item" data-act="fields">字段显示设置</button>'
      + '<button type="button" class="item" data-act="rules">选品规则设置</button>'
      + '<button type="button" class="item" data-act="terminal">打开 YangNex 桌面工作台</button>'
      + '<div class="stat"></div>'
    document.documentElement.appendChild(menu)
    menu.addEventListener('click', function (e) {
      e.stopPropagation()
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'favshop') { closeMenu(); handleFavoriteShopClick() }
      if (act === 'prefs') openPrefs()
      if (act === 'cardcfg') { closeMenu(); openCardConfig() }
      if (act === 'fields') { closeMenu(); openFieldPicker() }
      if (act === 'rules') { closeMenu(); openRules() }
      if (act === 'terminal') openTerminal()
    })
    refreshBar()
    checkFavoriteShopStatus()
    renderQuickFilterBtn()
  }

  function ensureFab() {
    if (document.getElementById(FAB_ID)) {
      refreshBar()
      checkFavoriteShopStatus()
      renderQuickFilterBtn()
      return
    }
    var fab = document.createElement('button')
    fab.id = FAB_ID
    fab.type = 'button'
    fab.innerHTML = YN_FAB_SVG
    fab.title = 'YangNex'
    fab.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      openFabMenu()
    })
    document.documentElement.appendChild(fab)
    if (!window.__zlJinheFabDocBound) {
      window.__zlJinheFabDocBound = true
      document.addEventListener('click', function (e) {
        if (!e.target || !e.target.closest) return
        if (e.target.closest('#' + FAB_ID + ', #' + MENU_ID + ', #' + MODAL_ID + ', #' + QF_BTN_ID + ', #' + QF_PANEL_ID)) return
        closeMenu()
        closeQuickFilterPanel()
      }, true)
    }
    refreshBar()
    checkFavoriteShopStatus()
    renderQuickFilterBtn()
  }

  function ensureBar() { ensureFab() }

  function closeModal() {
    var m = document.getElementById(MODAL_ID)
    if (m) m.remove()
  }

  function openModal(html, cls) {
    closeModal()
    var wrap = document.createElement('div')
    wrap.id = MODAL_ID
    wrap.innerHTML = '<div class="box' + (cls ? ' ' + cls : '') + '">' + html + '</div>'
    wrap.addEventListener('click', function (e) {
      if (e.target === wrap) closeModal()
    })
    document.documentElement.appendChild(wrap)
    return wrap
  }

  function selectedCount() {
    var p = prefs || defaultPrefs()
    var n = 0
    FIELD_KEYS.forEach(function (k) { if (p.on[k] !== false) n++ })
    return n
  }

  function openFieldPicker() {
    var p = prefs || defaultPrefs()
    var body = '<div class="grid">'
    p.order.forEach(function (k) {
      if (!FIELD_NAME[k]) return
      body += '<label class="chk"><input type="checkbox" data-field="' + esc(k) + '"' + (p.on[k] !== false ? ' checked' : '') + '> ' + esc(FIELD_NAME[k]) + '</label>'
    })
    body += '</div>'
    var wrap = openModal(
      '<div class="mh"><h3>选择需要展示的数据</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb">' + body + '</div>'
      + '<div class="mf"><span class="foot-count" data-count></span>'
      + '<button type="button" class="btn ghost" data-act="close">取消</button>'
      + '<button type="button" class="btn pri" data-act="ok">确定</button></div>',
      'sm'
    )
    function upd() {
      var n = wrap.querySelectorAll('input[data-field]:checked').length
      wrap.querySelector('[data-count]').textContent = '已选择 ' + n + ' / ' + FIELD_KEYS.length + ' 个字段'
    }
    upd()
    wrap.addEventListener('change', upd)
    wrap.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'close') closeModal()
      if (act === 'ok') {
        wrap.querySelectorAll('input[data-field]').forEach(function (inp) {
          prefs.on[inp.getAttribute('data-field')] = !!inp.checked
        })
        savePrefs(); paintAll(); closeModal()
      }
    })
  }

  function openCardConfig() {
    var p = prefs || defaultPrefs()
    var left = '<div class="drag-list cfg-box" data-list>'
    p.order.forEach(function (k) {
      if (!FIELD_NAME[k]) return
      left += '<div class="drag-row" draggable="true" data-key="' + esc(k) + '"><span class="handle">⋮⋮</span>'
        + '<label class="chk"><input type="checkbox" data-field="' + esc(k) + '"' + (p.on[k] !== false ? ' checked' : '') + '> '
        + esc(FIELD_NAME[k]) + '</label></div>'
    })
    left += '</div>'
    var wrap = openModal(
      '<div class="mh"><h3>商品卡片配置</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb"><div class="cfg">'
      + '<div class="cfg-col"><div class="cfg-hd"><span>显示字段与顺序</span><span class="tip">拖拽排序</span></div>' + left + '</div>'
      + '<div class="cfg-col"><div class="cfg-hd"><span>预览效果</span><span class="tip" data-pvcount></span></div>'
      + '<div class="preview cfg-box" data-preview></div></div>'
      + '</div>'
      + '<p class="muted" style="margin:10px 0 0">拖拽左侧字段调整顺序。列表页不做利润估算，请到商品详情页计算利润。</p></div>'
      + '<div class="mf"><button type="button" class="btn ghost" data-act="close">取消</button>'
      + '<button type="button" class="btn pri" data-act="ok">确定</button></div>'
    )
    var list = wrap.querySelector('[data-list]')
    var dragEl = null
    list.addEventListener('dragstart', function (e) {
      dragEl = e.target.closest('.drag-row')
      if (dragEl) dragEl.classList.add('dragging')
    })
    list.addEventListener('dragend', function () {
      if (dragEl) dragEl.classList.remove('dragging')
      dragEl = null
    })
    list.addEventListener('dragover', function (e) {
      e.preventDefault()
      var over = e.target.closest('.drag-row')
      if (!dragEl || !over || over === dragEl) return
      var rect = over.getBoundingClientRect()
      var before = (e.clientY - rect.top) < rect.height / 2
      list.insertBefore(dragEl, before ? over : over.nextSibling)
      renderPreview()
    })
    function currentOrder() {
      return Array.prototype.map.call(list.querySelectorAll('.drag-row'), function (r) { return r.getAttribute('data-key') })
    }
    function renderPreview() {
      var box = wrap.querySelector('[data-preview]')
      var firstSku = Object.keys(cache)[0]
      var rec = firstSku ? cache[firstSku] : { status: 'ok', card: {} }
      var tmpOn = {}
      wrap.querySelectorAll('input[data-field]').forEach(function (inp) { tmpOn[inp.getAttribute('data-field')] = inp.checked })
      var shown = 0
      var html = '<div class="zl-jh-mini" style="margin:0">'
      html += '<div class="hd"><span class="mark">' + YN_MARK_SVG + '</span><b class="yn-wm">Yang<span>Nex</span><a href="https://yangnex.com" target="_blank" rel="noopener noreferrer" title="yangnex.com 官网" style="font-size:.95em;font-weight:800;color:#2563eb;text-decoration:none;letter-spacing:0">.com</a></b></div>'
      currentOrder().forEach(function (key) {
        if (!tmpOn[key]) return
        shown++
        var label = esc(FIELD_NAME[key])
        if (key === 'rfbs') {
          html += '<div class="row"><div class="k">' + label + '</div><div class="v"><div class="pills">'
            + '<span class="pill a">--</span><span class="pill b">--</span><span class="pill c">--</span></div></div></div>'
          return
        }
        var val = firstSku ? (fieldValueText(viewOf(firstSku, rec), key, firstSku) || '--') : '--'
        html += '<div class="row"><div class="k">' + label + '</div><div class="v">' + esc(val) + '</div></div>'
      })
      html += '</div>'
      if (!shown) html = '<p class="muted" style="margin:6px 2px">尚未勾选任何字段，勾选左侧任一字段即可预览。</p>'
      box.innerHTML = html
      var cnt = wrap.querySelector('[data-pvcount]')
      if (cnt) cnt.textContent = shown ? shown + ' 项' : ''
    }
    wrap.addEventListener('change', renderPreview)
    renderPreview()
    wrap.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'close') closeModal()
      if (act === 'ok') {
        prefs.order = currentOrder()
        wrap.querySelectorAll('input[data-field]').forEach(function (inp) {
          prefs.on[inp.getAttribute('data-field')] = !!inp.checked
        })
        savePrefs(); paintAll(); closeModal()
      }
    })
  }

  function openRules() {
    var rows = ((prefs && prefs.rules) || []).slice().sort(function (a, b) { return (a.priority || 0) - (b.priority || 0) })
    var body = '<p class="muted">按条件给列表卡打标签；优先级数字越小越靠前。多条命中时显示全部标签，卡片背景用最高优先级规则的颜色。开启「自动收藏」的规则，命中商品会写入 YangNex 候选池（不上架）。</p>'
    body += '<table><thead><tr><th>优先级</th><th>规则</th><th>标签</th><th>自动收藏</th><th></th></tr></thead><tbody>'
    if (!rows.length) body += '<tr><td colspan="5" class="muted">还没有规则，请新增一条。</td></tr>'
    rows.forEach(function (r) {
      body += '<tr><td>' + esc(r.priority) + '</td><td>' + esc(r.name || '未命名') + '</td><td>' + esc(r.tag || '') + '</td><td>'
        + (r.autoFav ? '是' : '否') + '</td><td>'
        + '<button type="button" class="btn ghost" data-edit="' + esc(r.id) + '">编辑</button> '
        + '<button type="button" class="btn ghost" data-del="' + esc(r.id) + '">删除</button></td></tr>'
    })
    body += '</tbody></table>'
    var wrap = openModal(
      '<div class="mh"><h3>选品规则</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb">' + body + '</div>'
      + '<div class="mf"><button type="button" class="btn ghost" data-act="close">关闭</button>'
      + '<button type="button" class="btn pri" data-act="add">新增规则</button></div>'
    )
    wrap.addEventListener('click', function (e) {
      var t = e.target
      var act = t && t.getAttribute && t.getAttribute('data-act')
      if (act === 'close') closeModal()
      if (act === 'add') openRuleEditor(null)
      var id = t && t.getAttribute && (t.getAttribute('data-edit') || t.getAttribute('data-del'))
      if (t && t.getAttribute('data-edit')) openRuleEditor(id)
      if (t && t.getAttribute('data-del')) {
        prefs.rules = (prefs.rules || []).filter(function (r) { return r.id !== id })
        savePrefs(); paintAll(); openRules()
      }
    })
  }

  function numInput(name, label, val) {
    return '<div><label class="lb">' + esc(label) + '</label><input type="number" name="' + name + '" value="' + (val == null ? '' : esc(val)) + '"></div>'
  }

  function openRuleEditor(id) {
    var rule = id ? (prefs.rules || []).filter(function (r) { return r.id === id })[0] : null
    var r = normalizeRule(rule || { priority: (prefs.rules || []).length + 1, bg: '#dbeafe', brand: 'any' })
    var html = '<div class="row2">'
      + '<div><label class="lb">规则名称</label><input type="text" name="name" maxlength="15" value="' + esc(r.name) + '"></div>'
      + '<div><label class="lb">标签名称（将在卡片中显示）</label><input type="text" name="tag" maxlength="6" value="' + esc(r.tag) + '"></div>'
      + '<div><label class="lb">优先级</label><input type="number" name="priority" value="' + esc(r.priority) + '"></div>'
      + '<div><label class="lb">卡片背景颜色</label><input type="color" name="bg" value="' + esc(r.bg || '#dbeafe') + '"></div>'
      + '<div><label class="lb">是否自动收藏</label><select name="autoFav"><option value="no"' + (!r.autoFav ? ' selected' : '') + '>否</option>'
      + '<option value="yes"' + (r.autoFav ? ' selected' : '') + '>是</option></select></div>'
      + '<div><label class="lb">品牌</label><select name="brand">'
      + '<option value="any"' + (r.brand === 'any' ? ' selected' : '') + '>不限</option>'
      + '<option value="yes"' + (r.brand === 'yes' ? ' selected' : '') + '>有品牌</option>'
      + '<option value="no"' + (r.brand === 'no' ? ' selected' : '') + '>无品牌</option></select></div>'
      + '</div>'
    html += '<div class="row2">'
      + numInput('scoreMin', '评分最小', r.scoreMin) + numInput('scoreMax', '评分最大', r.scoreMax)
      + numInput('soldCountMin', '月销量最小', r.soldCountMin) + numInput('soldCountMax', '月销量最大', r.soldCountMax)
      + numInput('soldSumMin', '月销售额最小 ₽', r.soldSumMin) + numInput('soldSumMax', '月销售额最大 ₽', r.soldSumMax)
      + numInput('priceMin', '售价最小 ₽', r.priceMin) + numInput('priceMax', '售价最大 ₽', r.priceMax)
      + numInput('weightMin', '重量最小 g', r.weightMin) + numInput('weightMax', '重量最大 g', r.weightMax)
      + numInput('createDaysMin', '上架最小天数', r.createDaysMin) + numInput('createDaysMax', '上架最大天数', r.createDaysMax)
      + numInput('salesDynamicsMin', '月周转动态最小 %', r.salesDynamicsMin) + numInput('salesDynamicsMax', '月周转动态最大 %', r.salesDynamicsMax)
      + numInput('drrMin', '广告费占比最小 %', r.drrMin) + numInput('drrMax', '广告费占比最大 %', r.drrMax)
      + numInput('daysInPromoMin', '参与促销天数最小', r.daysInPromoMin) + numInput('daysInPromoMax', '参与促销天数最大', r.daysInPromoMax)
      + numInput('discountMin', '促销折扣最小 %', r.discountMin) + numInput('discountMax', '促销折扣最大 %', r.discountMax)
      + numInput('trafaretsMin', '付费推广天数最小', r.trafaretsMin) + numInput('trafaretsMax', '付费推广天数最大', r.trafaretsMax)
      + numInput('viewsMin', '商品卡浏览量最小', r.viewsMin) + numInput('viewsMax', '商品卡浏览量最大', r.viewsMax)
      + numInput('clickMin', '点击率最小 %', r.clickMin) + numInput('clickMax', '点击率最大 %', r.clickMax)
      + numInput('convMin', '展示转化率最小 %', r.convMin) + numInput('convMax', '展示转化率最大 %', r.convMax)
      + '</div>'
    html += '<p class="muted">空着的条件不参与匹配。变体数量、促销活动转化率等当前没有稳定数据源，未接入，避免编造。</p>'
    var wrap = openModal(
      '<div class="mh"><h3>' + (id ? '编辑选品规则' : '新增选品规则') + '</h3><button type="button" class="x" data-act="close">×</button></div>'
      + '<div class="mb">' + html + '</div>'
      + '<div class="mf"><button type="button" class="btn ghost" data-act="back">返回</button>'
      + '<button type="button" class="btn pri" data-act="ok">确定</button></div>'
    )
    wrap.addEventListener('click', function (e) {
      var act = e.target && e.target.getAttribute && e.target.getAttribute('data-act')
      if (act === 'close' || act === 'back') { openRules(); return }
      if (act !== 'ok') return
      var box = wrap.querySelector('.box')
      function gv(name) {
        var el = box.querySelector('[name="' + name + '"]')
        return el ? el.value : ''
      }
      var next = normalizeRule({
        id: r.id,
        name: gv('name'),
        tag: gv('tag'),
        priority: gv('priority'),
        bg: gv('bg'),
        autoFav: gv('autoFav') === 'yes',
        brand: gv('brand'),
        scoreMin: gv('scoreMin'), scoreMax: gv('scoreMax'),
        soldCountMin: gv('soldCountMin'), soldCountMax: gv('soldCountMax'),
        soldSumMin: gv('soldSumMin'), soldSumMax: gv('soldSumMax'),
        priceMin: gv('priceMin'), priceMax: gv('priceMax'),
        weightMin: gv('weightMin'), weightMax: gv('weightMax'),
        createDaysMin: gv('createDaysMin'), createDaysMax: gv('createDaysMax'),
        salesDynamicsMin: gv('salesDynamicsMin'), salesDynamicsMax: gv('salesDynamicsMax'),
        drrMin: gv('drrMin'), drrMax: gv('drrMax'),
        daysInPromoMin: gv('daysInPromoMin'), daysInPromoMax: gv('daysInPromoMax'),
        discountMin: gv('discountMin'), discountMax: gv('discountMax'),
        trafaretsMin: gv('trafaretsMin'), trafaretsMax: gv('trafaretsMax'),
        viewsMin: gv('viewsMin'), viewsMax: gv('viewsMax'),
        clickMin: gv('clickMin'), clickMax: gv('clickMax'),
        convMin: gv('convMin'), convMax: gv('convMax'),
      })
      if (!next.name && !next.tag) next.name = '未命名规则'
      if (!next.tag) next.tag = next.name.slice(0, 6)
      var list = prefs.rules || []
      var idx = list.findIndex(function (x) { return x.id === next.id })
      if (idx >= 0) list[idx] = next
      else list.push(next)
      prefs.rules = list
      savePrefs(); paintAll()
      Object.keys(cache).forEach(function (sku) { maybeAutoFav(sku) })
      openRules()
    })
  }

  function itemFromSku(sku) {
    var rec = cache[sku] || {}
    var box = document.querySelector('[' + CARD_ATTR + '="' + sku + '"]')
    var tile = box && box.parentElement
    return {
      sku: sku,
      sourceId: sku,
      title: titleOfTile(tile || document.body) || ('OZON ' + sku),
      url: (function () {
        var a = tile && tile.querySelector && tile.querySelector('a[href*="/product/"]')
        var href = a && a.getAttribute('href') || ('/product/' + sku + '/')
        try { return new URL(href, location.origin).href } catch (err) { return location.origin + '/product/' + sku + '/' }
      })(),
      price: priceOfTile(tile || document.body),
      images: imgOfTile(tile || document.body) ? [imgOfTile(tile)] : [],
      mainImage: imgOfTile(tile || document.body) || null,
      weightG: rec.card && rec.card.weightG,
      lengthCm: rec.card && rec.card.lengthCm,
      widthCm: rec.card && rec.card.widthCm,
      heightCm: rec.card && rec.card.heightCm,
      category: rec.card && rec.card.category,
      brand: rec.card && rec.card.brand,
    }
  }

  function maybeAutoFav(sku) {
    var rec = cache[sku]
    if (!rec || !rec.card) return
    if (favMap[sku] && favMap[sku].pooled) return
    if (favBusy[sku]) return
    var tile = (document.querySelector('[' + CARD_ATTR + '="' + sku + '"]') || {}).parentElement
    var hits = hitsFor(sku, rec, tile)
    var rule = hits.filter(function (r) { return r.autoFav })[0]
    if (!rule) return
    if (favMap[sku] && !favMap[sku].pooled) return
    favBusy[sku] = true
    var item = itemFromSku(sku)
    rec.price = item.price
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      favMap[sku] = { pooled: false, at: Date.now(), rule: rule.id, error: '扩展通道不可用' }
      saveFav(); delete favBusy[sku]; paintSku(sku); refreshBar()
      return
    }
    chrome.runtime.sendMessage({
      type: 'ZL_OZON_CANDIDATE_ONLY',
      payload: { raw: item, sourceUrl: item.url, capturedFrom: 'extension-jinhe-auto-fav' },
    }, function (resp) {
      delete favBusy[sku]
      if (resp && resp.ok) {
        favMap[sku] = { pooled: true, at: Date.now(), rule: rule.id }
      } else {
        favMap[sku] = { pooled: false, at: Date.now(), rule: rule.id, error: (resp && resp.error) || '候选池不可达' }
      }
      saveFav()
      paintSku(sku)
      refreshBar()
    })
  }

  function onClick(e) {
    if (e.target && e.target.closest && (e.target.closest('#' + BAR_ID) || e.target.closest('#' + FAB_ID) || e.target.closest('#' + MENU_ID) || e.target.closest('#' + MODAL_ID) || e.target.closest('#' + FAV_SHOP_BTN_ID) || e.target.closest('#' + QF_BTN_ID) || e.target.closest('#' + QF_PANEL_ID))) return
    var retryBtn = e.target && e.target.closest && e.target.closest('[data-zl-retry]')
    if (retryBtn) {
      e.preventDefault()
      e.stopPropagation()
      var rsk = retryBtn.getAttribute('data-zl-retry')
      if (rsk) {
        delete cache[rsk]
        delete followQueued[rsk]
        schedulePaint(rsk)
        visibleSkus.add(rsk)
        enqueue(rsk, true)
      }
      return
    }
    var packBtn = e.target && e.target.closest && e.target.closest('[data-zl-pack]')
    if (packBtn) {
      e.preventDefault()
      e.stopPropagation()
      var psku = packBtn.getAttribute('data-zl-pack')
      if (psku) {
        packBlocked = false
        maybeFetchPack(psku)
        paintSku(psku)
      }
      return
    }
    var rank = e.target && e.target.closest && e.target.closest('[data-zl-rank]')
    if (rank) {
      e.preventDefault()
      e.stopPropagation()
      var rsku = rank.getAttribute('data-zl-rank')
      var rrec = cache[rsku] || {}
      if (window.__zlJinhePdpApi && window.__zlJinhePdpApi.openRankPopup) {
        window.__zlJinhePdpApi.openRankPopup(rsku, rrec.follow)
      }
      return
    }
    var expBtn = e.target && e.target.closest && e.target.closest('[data-zl-expand]')
    if (expBtn) {
      e.preventDefault()
      e.stopPropagation()
      var esku = expBtn.getAttribute('data-zl-expand')
      if (esku) {
        expandedSkus[esku] = !expandedSkus[esku]
        paintSku(esku)
      }
      return
    }
    var pdpBtn = e.target && e.target.closest && e.target.closest('[data-zl-open-pdp]')
    if (pdpBtn) {
      e.preventDefault()
      e.stopPropagation()
      var osku = pdpBtn.getAttribute('data-zl-open-pdp')
      var oitem = itemFromSku(osku)
      if (oitem && oitem.url) window.open(oitem.url, '_blank', 'noopener')
      return
    }
    var poolBtn = e.target && e.target.closest && e.target.closest('[data-zl-pool]')
    if (poolBtn) {
      e.preventDefault()
      e.stopPropagation()
      var plsku = poolBtn.getAttribute('data-zl-pool')
      if (!plsku || favBusy[plsku]) return
      favBusy[plsku] = true
      var plItem = itemFromSku(plsku)
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({
          type: 'ZL_OZON_CANDIDATE_ONLY',
          payload: { raw: plItem, sourceUrl: plItem.url, capturedFrom: 'extension-jinhe-list-pool' },
        }, function (resp) {
          delete favBusy[plsku]
          if (resp && resp.ok) {
            favMap[plsku] = { pooled: true, at: Date.now(), manual: true }
            toast('已加入待选池：SKU ' + plsku)
          } else {
            favMap[plsku] = { pooled: false, at: Date.now(), manual: true, error: (resp && resp.error) || '候选池不可达' }
            toast('入池失败：' + ((resp && resp.error) || '候选池不可达'))
          }
          saveFav()
          paintSku(plsku)
          refreshBar()
        })
      } else {
        delete favBusy[plsku]
        toast('扩展通道不可用')
      }
      return
    }
    var btn = e.target && e.target.closest && e.target.closest('[data-zl-follow]')
    if (!btn) return
    e.preventDefault()
    e.stopPropagation()
    var sku = btn.getAttribute('data-zl-follow')
    var rec = cache[sku] || {}
    var tile = btn.closest('.zl-jh-mini') && btn.closest('.zl-jh-mini').parentElement
    var item = itemFromSku(sku)
    item.weightG = rec.card && rec.card.weightG
    item.lengthCm = rec.card && rec.card.lengthCm
    item.widthCm = rec.card && rec.card.widthCm
    item.heightCm = rec.card && rec.card.heightCm
    item.category = rec.card && rec.card.category
    item.brand = rec.card && rec.card.brand
    if (window.__zlJinhePdpApi && window.__zlJinhePdpApi.mount) {
      window.__zlJinhePdpApi.mount(item, { open: true, reset: true })
    }
  }

  function start() {
    if (!C()) return
    loadPrefs(function () {
      ensureStyle()
      document.addEventListener('click', onClick, true)
      scan()
      if (observer) observer.disconnect()
      var OURS = '.zl-jh-mini, [id^="zl-jh-"], [id^="__zl-jinhe"], .zl-jh-toast'
      function isOurNode(n) {
        return n && n.nodeType === 1 && ((n.matches && n.matches(OURS)) || (n.closest && n.closest(OURS)))
      }
      observer = new MutationObserver(function (muts) {
        var relevant = false
        for (var i = 0; i < muts.length && !relevant; i++) {
          var m = muts[i]
          if (isOurNode(m.target)) continue
          var nodes = Array.prototype.slice.call(m.addedNodes || []).concat(Array.prototype.slice.call(m.removedNodes || []))
          if (nodes.length && nodes.every(isOurNode)) continue
          relevant = true
        }
        if (!relevant) return
        if (window.__zlJinheListScanT) clearTimeout(window.__zlJinheListScanT)
        window.__zlJinheListScanT = setTimeout(scan, 400)
      })
      observer.observe(document.body, { childList: true, subtree: true })
      setInterval(function () {
        if (document.hidden) return
        if (C().isListPage()) scan()
      }, 5000)
      document.addEventListener('visibilitychange', function () {
        if (document.hidden || Date.now() - lastAutoRetryAt < 5000) return
        lastAutoRetryAt = Date.now()
        visibleSkus.forEach(function (s) {
          var r = cache[s]
          if (r && (r.status === 'no-seller' || r.failed)) {
            delete cache[s]
            delete followQueued[s]
            schedulePaint(s)
            enqueue(s, true)
          }
        })
      })
    })
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start)
  else start()
})()

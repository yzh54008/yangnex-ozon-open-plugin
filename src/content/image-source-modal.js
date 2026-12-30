/**
 * image-source-modal.js — 浏览器端全屏「以图搜品选源与选规格」弹窗模块
 *
 * 挂在 window.__ZL_IMG_SOURCE_MODAL__（在 ozon-pdp-panel.js 之前加载）。
 * 布局、多维同款评分排序、Spec Picker Strip（全规格选品条）、回填与入库
 * 与桌面端 ImageSourceWorkbench.vue 保持同一套心智模型与口径。
 */
;(function (global) {
  'use strict'
  if (global.__ZL_IMG_SOURCE_MODAL__) return

  var MODAL_ID = 'zl-img-src-modal'
  var ZOOM_ID = 'zl-img-src-zoom'
  var HOVER_ID = 'zl-img-src-hover'
  var FX_DEFAULT = 12.5
  var ABNORMAL_PRICE_RUB = 300
  var SALE_MARGIN_FLOOR_PCT = 15
  var PURCHASE_MARGIN_FLOOR_PCT = 33
  var PURCHASE_MARGIN_TARGET_PCT = 80
  var MODEL_VERSION = '2026-12-05.3'
  var DIMS_COMPARE_CFG = { weightWarnPct: 15, weightBlockPct: 30, dimWarnPct: 20, dimBlockPct: 35 }

  function C() { return global.__zlOzonCore || null }

  function esc(s) {
    if (C() && C().esc) return C().esc(s)
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')
  }

  function num(v) {
    if (v == null || v === '') return null
    var n = Number(String(v).replace(/[^\d.-]/g, ''))
    return isFinite(n) ? n : null
  }

  function pos(v) {
    var n = num(v)
    return n != null && n > 0 ? n : null
  }

  function r2(v) {
    var n = Number(v)
    return isFinite(n) ? Math.round(n * 100) / 100 : null
  }

  function safeHttpUrl(u) {
    var s = String(u || '').trim()
    if (!s) return ''
    if (/^\/\//.test(s)) s = 'https:' + s
    return /^https?:\/\//i.test(s) ? s : ''
  }

  function fix1688Img(u) {
    var s = safeHttpUrl(u)
    if (!s) return ''
    return s
      .replace(/(\.(?:jpg|jpeg|png|webp))(?:_?\d+x\d+|_sum|\.summ|_q\d+)[^?#]*$/i, '$1')
      .replace(/_\d+x\d+(\.(?:jpg|jpeg|png|webp))(?=[?#]|$)/i, '$1')
      .replace(/\.(?:sum|summ)(\.(?:jpg|jpeg|png|webp))(?=[?#]|$)/i, '$1')
  }

  function extractOfferId(url, rawId) {
    var s = String(rawId || '').trim()
    if (/^\d{6,16}$/.test(s)) return s
    var m = String(url || '').match(/offer\/(\d{6,16})/i) || String(url || '').match(/id=(\d{6,16})/i)
    return m ? m[1] : s
  }

  function sendRuntimeMessage(msg) {
    return new Promise(function (resolve) {
      try {
        if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
          resolve({ ok: false, error: '扩展消息通道不可用' })
          return
        }
        chrome.runtime.sendMessage(msg, function (resp) {
          var le = chrome.runtime && chrome.runtime.lastError
          if (le) {
            resolve({ ok: false, error: le.message || '消息通道错误' })
            return
          }
          resolve(resp || { ok: false, error: '后台无响应' })
        })
      } catch (e) {
        resolve({ ok: false, error: String((e && e.message) || e) })
      }
    })
  }

  function defaultAutoSnap() {
    return {
      autoOfferId: '',
      autoCandScore: null,
      autoSpecName: '',
      autoSpecScore: null,
      totalSpecs: 0,
      specCaptured: false,
      linkAutoSpecName: '',
      linkAutoSpecScore: null,
      usedOzonDims: false,
    }
  }

  var state = {
    open: false,
    session: 0,
    ozon: null,
    ozonDims: null,
    ozonDimsLoading: false,
    ozonDimsError: '',
    unifiedScore: null,
    candidates: [],
    sortBy: 'match_desc',
    onlyHighMatch: false,
    searching: false,
    searchError: '',
    searchChannel: '',
    detailLoading: false,
    detailError: '',
    detailTitle: '',
    detailSource: null,
    scoringMeta: null,
    detailSubjectColorCn: '',
    detailBackgroundRemoved: false,
    recommendedSpec: null,
    specs: [],
    selectedSpecIdx: -1,
    picked: {
      sourceUrl: '',
      offerId: '',
      title: '',
      priceCny: '',
      freightCny: '',
      shipFrom: '',
      weightG: '',
      lengthCm: '',
      widthCm: '',
      heightCm: '',
      specName: '',
      specImage: '',
      matchScore: null,
      visualScore: null,
      verdict: '',
      modelVersion: MODEL_VERSION,
    },
    autoSnap: defaultAutoSnap(),
    feedbackStats: null,
    feedbackOpen: false,
    saving: false,
    statusMsg: '',
    statusKind: '', // ok | warn | err
    onApply: null,
    onSaved: null,
  }

  var CSS = (
    '#' + MODAL_ID + '{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.62);backdrop-filter:blur(2px);'
    + 'display:flex;align-items:stretch;justify-content:center;padding:12px;font:13px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a}'
    + '#' + MODAL_ID + ' *{box-sizing:border-box}'
    + '#' + MODAL_ID + ' .zlm-shell{width:100%;height:100%;background:#f4f6fa;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;box-shadow:0 24px 64px rgba(0,0,0,.35)}'
    + '#' + MODAL_ID + ' .zlm-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:#fff;border-bottom:1px solid #e2e8f0;flex:none;position:relative}'
    + '#' + MODAL_ID + ' .zlm-hd-l{display:flex;align-items:center;gap:10px;flex-wrap:wrap;min-width:0}'
    + '#' + MODAL_ID + ' .zlm-title{font-size:15px;font-weight:800;color:#0f172a}'
    + '#' + MODAL_ID + ' .zlm-badge{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}'
    + '#' + MODAL_ID + ' .zlm-fb-wrap{position:relative;display:inline-flex;align-items:center}'
    + '#' + MODAL_ID + ' .zlm-fb-pill{display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:999px;font-size:11px;font-weight:700;cursor:pointer;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;transition:all .15s}'
    + '#' + MODAL_ID + ' .zlm-fb-pill.good{background:#f0fdf4;border-color:#86efac;color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-fb-pill.warn{background:#fffbeb;border-color:#fcd34d;color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-fb-pill:hover{filter:brightness(.97)}'
    + '#' + MODAL_ID + ' .zlm-fb-pop{display:none;position:absolute;top:calc(100% + 6px);left:0;width:360px;max-width:90vw;background:#fff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 14px 36px rgba(15,23,42,.22);padding:12px;z-index:20;color:#0f172a}'
    + '#' + MODAL_ID + ' .zlm-fb-wrap:hover .zlm-fb-pop,#' + MODAL_ID + ' .zlm-fb-pop.open{display:block}'
    + '#' + MODAL_ID + ' .zlm-fb-pop-hd{display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:800;margin-bottom:8px}'
    + '#' + MODAL_ID + ' .zlm-fb-kpis{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-bottom:8px}'
    + '#' + MODAL_ID + ' .zlm-fb-kpi{background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:6px 8px;text-align:center}'
    + '#' + MODAL_ID + ' .zlm-fb-kpi .v{font-size:15px;font-weight:800;color:#0f172a}'
    + '#' + MODAL_ID + ' .zlm-fb-kpi .k{font-size:10px;color:#64748b;margin-top:2px}'
    + '#' + MODAL_ID + ' .zlm-fb-tip{font-size:11px;padding:6px 8px;border-radius:6px;background:#f8fafc;border:1px solid #e2e8f0;color:#334155;margin-bottom:8px;line-height:1.45}'
    + '#' + MODAL_ID + ' .zlm-fb-tip.ready{background:#f0fdf4;border-color:#bbf7d0;color:#15803d;font-weight:700}'
    + '#' + MODAL_ID + ' .zlm-fb-list{display:flex;flex-direction:column;gap:4px;max-height:130px;overflow-y:auto;font-size:11px}'
    + '#' + MODAL_ID + ' .zlm-fb-row{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 6px;border-radius:5px;background:#f8fafc;color:#334155}'
    + '#' + MODAL_ID + ' .zlm-hd-r{display:flex;align-items:center;gap:8px;flex:none}'
    + '#' + MODAL_ID + ' .zlm-btn{height:30px;padding:0 12px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;color:#334155;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:4px;white-space:nowrap}'
    + '#' + MODAL_ID + ' .zlm-btn:hover:not(:disabled){border-color:#2563eb;color:#1d4ed8;background:#f8fbff}'
    + '#' + MODAL_ID + ' .zlm-btn:disabled{opacity:.55;cursor:not-allowed}'
    + '#' + MODAL_ID + ' .zlm-btn.xs{height:22px;padding:0 8px;font-size:11px;border-radius:6px}'
    + '#' + MODAL_ID + ' .zlm-btn.primary{background:#2563eb;border-color:#2563eb;color:#fff}'
    + '#' + MODAL_ID + ' .zlm-btn.primary:hover:not(:disabled){background:#1d4ed8;border-color:#1d4ed8;color:#fff}'
    + '#' + MODAL_ID + ' .zlm-btn.success{background:#16a34a;border-color:#16a34a;color:#fff}'
    + '#' + MODAL_ID + ' .zlm-btn.success:hover:not(:disabled){background:#15803d;border-color:#15803d;color:#fff}'
    + '#' + MODAL_ID + ' .zlm-btn.warn{background:#fffbeb;border-color:#fde68a;color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-close{width:30px;height:30px;padding:0;justify-content:center;font-size:18px;line-height:1}'
    + '#' + MODAL_ID + ' .zlm-body{flex:1;min-height:0;display:flex;gap:12px;padding:12px;overflow:hidden}'
    + '#' + MODAL_ID + ' .zlm-left{width:348px;flex:none;height:100%;overflow-y:auto;display:flex;flex-direction:column;gap:10px}'
    + '#' + MODAL_ID + ' .zlm-card{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px;box-shadow:0 2px 8px rgba(15,23,42,.03)}'
    + '#' + MODAL_ID + ' .zlm-card-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:12px;font-weight:800;color:#1e293b;margin-bottom:8px}'
    + '#' + MODAL_ID + ' .zlm-ref-imgwrap{width:100%;height:240px;border-radius:8px;border:1px solid #e2e8f0;background:#fafafa;display:flex;align-items:center;justify-content:center;overflow:hidden;cursor:zoom-in}'
    + '#' + MODAL_ID + ' .zlm-ref-imgwrap img{max-width:100%;max-height:100%;object-fit:contain;display:block}'
    + '#' + MODAL_ID + ' .zlm-ref-title{margin-top:8px;font-size:12.5px;font-weight:700;color:#0f172a;line-height:1.4;word-break:break-word}'
    + '#' + MODAL_ID + ' .zlm-ref-metrics{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;margin-top:6px;font-size:12px;color:#1e3a8a}'
    + '#' + MODAL_ID + ' .zlm-subj-pill{display:inline-flex;align-items:center;gap:4px;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:700;background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0}'
    + '#' + MODAL_ID + ' .zlm-abn{display:inline-flex;align-items:center;padding:2px 7px;border-radius:6px;background:#dc2626;color:#fff;font-size:11px;font-weight:800}'
    + '#' + MODAL_ID + ' .zlm-scorebox{margin-top:8px;padding:8px 10px;border-radius:9px;border:1px solid #dbeafe;background:#f8fbff;display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}'
    + '#' + MODAL_ID + ' .zlm-scorebox.abn{border-color:#fecaca;background:#fef2f2}'
    + '#' + MODAL_ID + ' .zlm-score-main{display:flex;align-items:center;gap:6px;font-size:12px;font-weight:800}'
    + '#' + MODAL_ID + ' .zlm-score-pill{padding:2px 7px;border-radius:6px;font-size:11px;font-weight:800;background:#e2e8f0;color:#334155}'
    + '#' + MODAL_ID + ' .zlm-score-pill.good{background:#dcfce7;color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-score-pill.mid{background:#fef3c7;color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-score-pill.low{background:#fee2e2;color:#b91c1c}'
    + '#' + MODAL_ID + ' .zlm-spec-banner{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:8px;background:#eff6ff;border:1px solid #bfdbfe;margin-bottom:8px}'
    + '#' + MODAL_ID + ' .zlm-spec-banner img{width:38px;height:38px;border-radius:6px;object-fit:cover;flex:none;border:1px solid #cbd5e1}'
    + '#' + MODAL_ID + ' .zlm-spec-banner .nm{font-size:12px;font-weight:700;color:#1e3a8a;word-break:break-word}'
    + '#' + MODAL_ID + ' .zlm-fgrid{display:grid;grid-template-columns:1fr 1fr;gap:8px}'
    + '#' + MODAL_ID + ' .zlm-f{display:flex;flex-direction:column;gap:3px;min-width:0}'
    + '#' + MODAL_ID + ' .zlm-f.full{grid-column:1 / -1}'
    + '#' + MODAL_ID + ' .zlm-f label{font-size:11px;font-weight:700;color:#64748b}'
    + '#' + MODAL_ID + ' .zlm-in{width:100%;height:30px;padding:0 8px;border:1px solid #cbd5e1;border-radius:7px;font:600 12px/1 inherit;color:#0f172a;background:#fff;outline:none}'
    + '#' + MODAL_ID + ' .zlm-in:focus{border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,.12)}'
    + '#' + MODAL_ID + ' .zlm-dims3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}'
    + '#' + MODAL_ID + ' .zlm-urlrow{display:flex;gap:6px}'
    + '#' + MODAL_ID + ' .zlm-urlrow .zlm-in{flex:1;min-width:0}'
    + '#' + MODAL_ID + ' .zlm-ozdims-box{padding:8px 9px;border-radius:8px;border:1px solid #e2e8f0;background:#f8fafc;display:flex;flex-direction:column;gap:5px;font-size:11.5px}'
    + '#' + MODAL_ID + ' .zlm-ozdims-top{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}'
    + '#' + MODAL_ID + ' .zlm-ozdims-src{padding:1px 6px;border-radius:4px;font-size:10px;font-weight:700;background:#e0f2fe;color:#0369a1}'
    + '#' + MODAL_ID + ' .zlm-dims-ok{font-size:11.5px;font-weight:700;color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-dims-alert{padding:7px 9px;border-radius:7px;border:1px solid;font-size:11.5px;line-height:1.45;display:flex;flex-direction:column;gap:6px}'
    + '#' + MODAL_ID + ' .zlm-dims-alert.warn{background:#fffbeb;border-color:#fcd34d;color:#92400e}'
    + '#' + MODAL_ID + ' .zlm-dims-alert.review{background:#fef2f2;border-color:#fca5a5;color:#b91c1c}'
    + '#' + MODAL_ID + ' .zlm-floor-alert{padding:7px 9px;border-radius:7px;border:1px solid;font-size:11.5px;font-weight:700;line-height:1.45;margin-bottom:8px}'
    + '#' + MODAL_ID + ' .zlm-floor-alert.err{background:#fef2f2;border-color:#fca5a5;color:#b91c1c}'
    + '#' + MODAL_ID + ' .zlm-floor-alert.warn{background:#fffbeb;border-color:#fcd34d;color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-floor-alert.ok{background:#f0fdf4;border-color:#86efac;color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-right{flex:1;min-width:0;height:100%;overflow-y:auto;background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:10px}'
    + '#' + MODAL_ID + ' .zlm-toolbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-bottom:10px;border-bottom:1px solid #eef2f7}'
    + '#' + MODAL_ID + ' .zlm-toolbar-l{display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
    + '#' + MODAL_ID + ' .zlm-sel{height:28px;border:1px solid #cbd5e1;border-radius:7px;padding:0 8px;font:600 12px/1 inherit;color:#0f172a;background:#fff}'
    + '#' + MODAL_ID + ' .zlm-chk{display:inline-flex;align-items:center;gap:5px;font-size:12px;color:#334155;cursor:pointer;user-select:none}'
    + '#' + MODAL_ID + ' .zlm-hint{font-size:11px;color:#64748b}'
    + '#' + MODAL_ID + ' .zlm-alert{padding:8px 12px;border-radius:8px;font-size:12px;font-weight:600;border:1px solid}'
    + '#' + MODAL_ID + ' .zlm-alert.info{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}'
    + '#' + MODAL_ID + ' .zlm-alert.ok{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-alert.warn{background:#fffbeb;border-color:#fde68a;color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-alert.err{background:#fef2f2;border-color:#fecaca;color:#b91c1c}'
    + '#' + MODAL_ID + ' .zlm-spec-box{background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:10px}'
    + '#' + MODAL_ID + ' .zlm-spec-hd{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px;font-size:12px;font-weight:700;color:#1e293b}'
    + '#' + MODAL_ID + ' .zlm-spec-strip{display:flex;gap:8px;overflow-x:auto;padding-bottom:4px;flex-wrap:nowrap}'
    + '#' + MODAL_ID + ' .zlm-spec-chip{position:relative;width:104px;flex:none;border:1.5px solid #dbe2ea;border-radius:8px;background:#fff;padding:4px;cursor:pointer;text-align:left;transition:border-color .15s,background .15s}'
    + '#' + MODAL_ID + ' .zlm-spec-chip:hover{border-color:#60a5fa}'
    + '#' + MODAL_ID + ' .zlm-spec-chip.on{border-color:#2563eb;background:#eff6ff;box-shadow:0 0 0 2px rgba(37,99,235,.15)}'
    + '#' + MODAL_ID + ' .zlm-spec-score{position:absolute;top:6px;left:6px;z-index:2;padding:1px 5px;border-radius:4px;font-size:10px;font-weight:800;background:rgba(15,23,42,.72);color:#fff;line-height:1.35}'
    + '#' + MODAL_ID + ' .zlm-spec-score.best{background:#16a34a;color:#fff;box-shadow:0 2px 6px rgba(22,163,74,.35)}'
    + '#' + MODAL_ID + ' .zlm-spec-img{width:94px;height:82px;border-radius:5px;object-fit:cover;display:block;background:#f1f5f9}'
    + '#' + MODAL_ID + ' .zlm-spec-noimg{width:94px;height:82px;border-radius:5px;background:#f1f5f9;color:#94a3b8;font-size:11px;display:flex;align-items:center;justify-content:center}'
    + '#' + MODAL_ID + ' .zlm-spec-nm{font-size:11px;color:#0f172a;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '#' + MODAL_ID + ' .zlm-spec-pr{font-size:11px;font-weight:700;color:#d97706;margin-top:1px}'
    + '#' + MODAL_ID + ' .zlm-spec-dm{font-size:10px;color:#64748b;line-height:1.25}'
    + '#' + MODAL_ID + ' .zlm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(215px,1fr));gap:12px}'
    + '#' + MODAL_ID + ' .zlm-cand{border:1.5px solid #e2e8f0;border-radius:10px;overflow:hidden;background:#fff;display:flex;flex-direction:column;cursor:pointer;transition:border-color .15s,box-shadow .15s}'
    + '#' + MODAL_ID + ' .zlm-cand:hover{border-color:#93c5fd}'
    + '#' + MODAL_ID + ' .zlm-cand.on{border-color:#2563eb;box-shadow:0 0 0 2px rgba(37,99,235,.2)}'
    + '#' + MODAL_ID + ' .zlm-cand-imgbox{position:relative;width:100%;height:195px;background:#f8fafc;border-bottom:1px solid #eef2f7;overflow:hidden}'
    + '#' + MODAL_ID + ' .zlm-cand-imgbox img{width:100%;height:100%;object-fit:cover;display:block;cursor:zoom-in}'
    + '#' + MODAL_ID + ' .zlm-vbadge{position:absolute;top:8px;left:8px;padding:2px 7px;border-radius:5px;font-size:11px;font-weight:800;color:#fff}'
    + '#' + MODAL_ID + ' .zlm-vbadge.recommended{background:#16a34a}'
    + '#' + MODAL_ID + ' .zlm-vbadge.candidate{background:#d97706}'
    + '#' + MODAL_ID + ' .zlm-vbadge.low{background:#dc2626}'
    + '#' + MODAL_ID + ' .zlm-rbadge{position:absolute;top:8px;right:8px;padding:2px 6px;border-radius:4px;font-size:11px;font-weight:700;background:rgba(15,23,42,.65);color:#fff}'
    + '#' + MODAL_ID + ' .zlm-cand-bd{padding:8px 10px;display:flex;flex-direction:column;gap:5px;flex:1}'
    + '#' + MODAL_ID + ' .zlm-cand-scores{display:flex;flex-wrap:wrap;gap:6px;font-size:11px;color:#475569}'
    + '#' + MODAL_ID + ' .zlm-cand-prrow{display:flex;align-items:center;justify-content:space-between;gap:6px}'
    + '#' + MODAL_ID + ' .zlm-cand-pr{font-size:15px;font-weight:800;color:#d97706}'
    + '#' + MODAL_ID + ' .zlm-cand-loc{font-size:11px;color:#64748b;max-width:125px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'
    + '#' + MODAL_ID + ' .zlm-cand-tt{font-size:12px;line-height:1.35;color:#1e293b;height:32px;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}'
    + '#' + MODAL_ID + ' .zlm-cand-acts{display:flex;gap:6px;margin-top:auto;padding-top:4px}'
    + '#' + MODAL_ID + ' .zlm-ft{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 16px;background:#fff;border-top:1px solid #e2e8f0;flex:none;flex-wrap:wrap}'
    + '#' + MODAL_ID + ' .zlm-ft-status{font-size:12px;font-weight:700;color:#334155}'
    + '#' + MODAL_ID + ' .zlm-ft-status.ok{color:#15803d}'
    + '#' + MODAL_ID + ' .zlm-ft-status.warn{color:#b45309}'
    + '#' + MODAL_ID + ' .zlm-ft-status.err{color:#dc2626}'
    + '#' + MODAL_ID + ' .zlm-ft-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}'
    + '#' + ZOOM_ID + '{position:fixed;inset:0;z-index:2147483647;background:rgba(15,23,42,.78);display:flex;align-items:center;justify-content:center;padding:24px;cursor:zoom-out}'
    + '#' + ZOOM_ID + ' img{max-width:90vw;max-height:90vh;border-radius:10px;background:#fff;box-shadow:0 20px 60px rgba(0,0,0,.5)}'
    + '#' + HOVER_ID + '{position:fixed;z-index:2147483647;pointer-events:none;width:404px;background:#fff;border:1px solid #cbd5e1;border-radius:12px;box-shadow:0 20px 48px rgba(15,23,42,.28);overflow:hidden;font:12px/1.4 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a}'
    + '#' + HOVER_ID + ' .zlm-hv-imgbox{width:404px;height:400px;background:#f8fafc;display:flex;align-items:center;justify-content:center;overflow:hidden}'
    + '#' + HOVER_ID + ' .zlm-hv-imgbox img{max-width:100%;max-height:100%;object-fit:contain;display:block}'
    + '#' + HOVER_ID + ' .zlm-hv-ft{padding:8px 12px;border-top:1px solid #e2e8f0;background:#fff;display:flex;align-items:center;justify-content:space-between;gap:10px}'
    + '#' + HOVER_ID + ' .zlm-hv-tt{font-size:12px;font-weight:700;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}'
    + '#' + HOVER_ID + ' .zlm-hv-meta{font-size:11.5px;font-weight:800;color:#2563eb;white-space:nowrap;flex:none}'
  )

  function normalizeCandidate(c, idx, ozonCny) {
    c = c || {}
    var url = safeHttpUrl(c.url || c.sourceUrl || c.link || '')
    var offerId = extractOfferId(url, c.offerId || c.sourceId || '')
    if (!url && offerId) url = 'https://detail.1688.com/offer/' + offerId + '.html'
    var price = num(c.price != null ? c.price : (c.pricing && c.pricing.price))
    var visualScore = num(c.visualScore != null ? c.visualScore : c.visualPct)
    var matchScore = num(c.matchScore)
    var costRatio = num(c.costRatio)
    if (costRatio == null && price != null && price > 0 && ozonCny > 0) {
      costRatio = Math.round((price / ozonCny) * 1000) / 1000
    }
    var verdict = String(c.verdict || '')
    if (!verdict && matchScore != null) {
      verdict = (matchScore >= 76 && (costRatio == null || costRatio <= 0.48)) ? 'recommended'
        : (matchScore >= 58 ? 'candidate' : 'low')
    }
    if (!verdict) verdict = 'candidate'
    var verdictLabel = String(c.verdictLabel || (verdict === 'recommended' ? '推荐同款' : (verdict === 'candidate' ? '疑似同款' : '不建议')))
    return {
      offerId: offerId,
      url: url,
      title: String(c.title || '1688 货源商品'),
      price: price,
      imageUrl: fix1688Img(c.imageUrl || c.image || c.thumb || ''),
      shipFrom: String(c.shipFrom || c.location || ''),
      shopName: String(c.shopName || c.shop || ''),
      origRank: num(c.origRank) || (idx + 1),
      matchScore: matchScore,
      visualScore: visualScore,
      colorScore: num(c.colorScore),
      costRatio: costRatio,
      verdict: verdict,
      verdictLabel: verdictLabel,
      vetoReason: String(c.vetoReason || ''),
      modelVersion: String(c.modelVersion || MODEL_VERSION),
    }
  }

  function sortedFilteredCandidates() {
    var list = (state.candidates || []).slice()
    if (state.onlyHighMatch) {
      list = list.filter(function (it) {
        return it.verdict === 'recommended' || it.verdict === 'candidate' || (it.matchScore != null && it.matchScore >= 58)
      })
    }
    var sort = state.sortBy
    if (sort === 'visual_desc') {
      list.sort(function (a, b) {
        return ((b.visualScore != null ? b.visualScore : -1) - (a.visualScore != null ? a.visualScore : -1))
          || ((b.matchScore != null ? b.matchScore : -1) - (a.matchScore != null ? a.matchScore : -1))
          || ((a.origRank || 999) - (b.origRank || 999))
      })
    } else if (sort === 'price_asc') {
      list.sort(function (a, b) {
        return ((a.price != null ? a.price : 999999) - (b.price != null ? b.price : 999999))
          || ((b.matchScore != null ? b.matchScore : -1) - (a.matchScore != null ? a.matchScore : -1))
      })
    } else if (sort === 'orig_rank') {
      list.sort(function (a, b) { return (a.origRank || 999) - (b.origRank || 999) })
    } else {
      list.sort(function (a, b) {
        return ((b.matchScore != null ? b.matchScore : -1) - (a.matchScore != null ? a.matchScore : -1))
          || ((b.visualScore != null ? b.visualScore : -1) - (a.visualScore != null ? a.visualScore : -1))
          || ((a.origRank || 999) - (b.origRank || 999))
      })
    }
    return list
  }

  function ozonRubVal() {
    var o = state.ozon || {}
    var rub = pos(o.priceRub) || pos(o.avgPrice) || pos(o.avg_price)
    if (rub != null) return rub
    var cny = pos(o.priceCny)
    return cny != null ? r2(cny * FX_DEFAULT) : null
  }

  function ozonCnyRefVal() {
    var rub = ozonRubVal()
    if (rub != null) return r2(rub / FX_DEFAULT)
    return pos(state.ozon && state.ozon.priceCny)
  }

  function strategyLabel(tag) {
    if (tag === 'new_fast_follow') return '新品跟卖'
    if (tag === 'mature_refined') return '老品精铺'
    if (tag === 'watch') return '观望'
    return ''
  }

  var hoverActiveEl = null

  function positionHoverZoom(clientX, clientY) {
    var box = document.getElementById(HOVER_ID)
    if (!box) return
    var vw = window.innerWidth || 1280
    var vh = window.innerHeight || 800
    var cardW = Math.min(404, vw - 16)
    var cardH = box.offsetHeight || 444
    var gap = 18
    var isRightHalf = clientX > vw / 2
    var left = isRightHalf ? (clientX - gap - cardW) : (clientX + gap)
    if (isRightHalf && left < 8) {
      left = (clientX + gap + cardW <= vw - 8) ? (clientX + gap) : 8
    } else if (!isRightHalf && left + cardW > vw - 8) {
      left = (clientX - gap - cardW >= 8) ? (clientX - gap - cardW) : Math.max(8, vw - cardW - 8)
    }
    var top = clientY - cardH / 2
    top = Math.max(8, Math.min(top, vh - cardH - 8))
    box.style.width = cardW + 'px'
    box.style.left = Math.round(left) + 'px'
    box.style.top = Math.round(top) + 'px'
  }

  function showHoverZoom(targetEl, e) {
    if (!targetEl) return
    var src = fix1688Img(targetEl.getAttribute('data-hover-src') || '')
    if (!src) { hideHoverZoom(); return }
    hoverActiveEl = targetEl
    var title = String(targetEl.getAttribute('data-hover-title') || '')
    var meta = String(targetEl.getAttribute('data-hover-meta') || '')
    var box = document.getElementById(HOVER_ID)
    if (!box) {
      box = document.createElement('div')
      box.id = HOVER_ID
      box.setAttribute('aria-hidden', 'true')
      box.innerHTML = '<div class="zlm-hv-imgbox"><img referrerpolicy="no-referrer" alt=""></div>'
        + '<div class="zlm-hv-ft"><span class="zlm-hv-tt"></span><span class="zlm-hv-meta"></span></div>'
      document.documentElement.appendChild(box)
    }
    var img = box.querySelector('img')
    var tt = box.querySelector('.zlm-hv-tt')
    var mt = box.querySelector('.zlm-hv-meta')
    if (img && img.getAttribute('src') !== src) img.src = src
    if (tt) tt.textContent = title || '高清大图预览'
    if (mt) {
      mt.textContent = meta
      mt.style.display = meta ? '' : 'none'
    }
    box.style.display = 'block'
    if (e && typeof e.clientX === 'number') positionHoverZoom(e.clientX, e.clientY)
  }

  function hideHoverZoom() {
    hoverActiveEl = null
    var box = document.getElementById(HOVER_ID)
    if (box) box.style.display = 'none'
  }

  function showZoom(src) {
    hideHoverZoom()
    var u = safeHttpUrl(src)
    if (!u) return
    var old = document.getElementById(ZOOM_ID)
    if (old) old.remove()
    var z = document.createElement('div')
    z.id = ZOOM_ID
    z.innerHTML = '<img src="' + esc(u) + '" referrerpolicy="no-referrer" alt="大图预览">'
    z.addEventListener('click', function () { z.remove() })
    document.documentElement.appendChild(z)
  }

  function normalizeOzonDims(raw) {
    if (!raw || typeof raw !== 'object') return null
    var w = pos(raw.weight_g != null ? raw.weight_g : raw.weightG)
    var l = pos(raw.length_cm != null ? raw.length_cm : (raw.lengthCm != null ? raw.lengthCm : raw.length))
    var wi = pos(raw.width_cm != null ? raw.width_cm : (raw.widthCm != null ? raw.widthCm : raw.width))
    var h = pos(raw.height_cm != null ? raw.height_cm : (raw.heightCm != null ? raw.heightCm : raw.height))
    if (w == null && l == null && wi == null && h == null) return null
    var src = String(raw.source || raw.dimsSource || (raw.shopCode ? 'lotmi' : '') || '')
    var label = String(raw.sourceLabel || '')
    if (!label) {
      label = (src === 'page' || src === 'ozon-page') ? '页面提取'
        : ((src === 'official' || src === 'lotmi' || src === 'lotmi-live' || src === 'seller-api' || raw.shopCode) ? 'OZON后台实采' : 'OZON原品')
    }
    return {
      weight_g: w,
      length_cm: l,
      width_cm: wi,
      height_cm: h,
      shopCode: String(raw.shopCode || ''),
      source: src,
      sourceLabel: label,
    }
  }

  function dimsDiffPct(a, b) {
    var x = Number(a), y = Number(b)
    if (!(x > 0) || !(y > 0)) return null
    return Math.round((Math.abs(x - y) / Math.max(x, y)) * 100)
  }

  function comparePackageDimsLocal(source, lotmi) {
    source = source || {}
    lotmi = lotmi || {}
    var hasLotmi = [lotmi.weight_g, lotmi.length_cm, lotmi.width_cm, lotmi.height_cm].some(function (v) { return Number(v) > 0 })
    var hasSrc = [source.weight_g, source.length_cm, source.width_cm, source.height_cm].some(function (v) { return Number(v) > 0 })
    if (!hasLotmi || !hasSrc) {
      return { verdict: 'NO_LOTM', weightDiffPct: null, dimDiffPct: { length: null, width: null, height: null }, reasons: [] }
    }
    var wPct = dimsDiffPct(source.weight_g, lotmi.weight_g)
    var dPct = {
      length: dimsDiffPct(source.length_cm, lotmi.length_cm),
      width: dimsDiffPct(source.width_cm, lotmi.width_cm),
      height: dimsDiffPct(source.height_cm, lotmi.height_cm),
    }
    var verdict = 'OK'
    var reasons = []
    if (wPct != null) {
      if (wPct >= DIMS_COMPARE_CFG.weightBlockPct) { verdict = 'REVIEW'; reasons.push('重差 ' + wPct + '%') }
      else if (wPct >= DIMS_COMPARE_CFG.weightWarnPct) { verdict = 'WARN'; reasons.push('重差 ' + wPct + '%') }
    }
    var dimLabels = { length: '长差', width: '宽差', height: '高差' }
    Object.keys(dimLabels).forEach(function (k) {
      var p = dPct[k]
      if (p == null) return
      if (p >= DIMS_COMPARE_CFG.dimBlockPct) { verdict = 'REVIEW'; reasons.push(dimLabels[k] + ' ' + p + '%') }
      else if (p >= DIMS_COMPARE_CFG.dimWarnPct) { if (verdict !== 'REVIEW') verdict = 'WARN'; reasons.push(dimLabels[k] + ' ' + p + '%') }
    })
    return { verdict: verdict, weightDiffPct: wPct, dimDiffPct: dPct, reasons: reasons }
  }

  function fmtDimsInline(w, l, wi, h) {
    var parts = []
    if (pos(w)) parts.push(Math.round(Number(w)) + 'g')
    if (pos(l) || pos(wi) || pos(h)) {
      parts.push([pos(l) || '—', pos(wi) || '—', pos(h) || '—'].join('×') + 'cm')
    }
    return parts.join(' · ') || '—'
  }

  function currentOzonDimsCompare() {
    var oz = state.ozonDims
    if (!oz) return null
    var p = state.picked
    return comparePackageDimsLocal(
      { weight_g: pos(p.weightG), length_cm: pos(p.lengthCm), width_cm: pos(p.widthCm), height_cm: pos(p.heightCm) },
      oz
    )
  }

  async function loadOzonDims(forceLive) {
    var o = state.ozon || {}
    var sku = String(o.sku || '').trim()
    if (!sku) return
    var session = state.session
    state.ozonDimsLoading = true
    state.ozonDimsError = ''
    if (forceLive) render()
    try {
      var resp = await sendRuntimeMessage({
        type: 'ZL_OZON_DIMS',
        payload: { sku: sku, offerId: sku, forceLive: !!forceLive },
      })
      if (session !== state.session || !state.open) return
      if (resp && resp.ok) {
        var norm = normalizeOzonDims(resp)
        if (norm) {
          state.ozonDims = norm
          state.ozonDimsError = ''
        } else if (forceLive) {
          state.ozonDimsError = '未能抓到有效原品包装件重尺'
        }
      } else if (forceLive) {
        state.ozonDimsError = (resp && (resp.reason || resp.error)) || '原品件重尺抓取失败'
      }
    } catch (e) {
      if (forceLive && session === state.session && state.open) {
        state.ozonDimsError = String((e && e.message) || e)
      }
    } finally {
      if (session === state.session && state.open) {
        state.ozonDimsLoading = false
        render()
      }
    }
  }

  function applyOzonDims() {
    var oz = state.ozonDims
    if (!oz) return
    if (oz.weight_g != null) state.picked.weightG = String(oz.weight_g)
    if (oz.length_cm != null) state.picked.lengthCm = String(oz.length_cm)
    if (oz.width_cm != null) state.picked.widthCm = String(oz.width_cm)
    if (oz.height_cm != null) state.picked.heightCm = String(oz.height_cm)
    state.autoSnap.usedOzonDims = true
    state.statusMsg = '已采用 OZON 原品件重尺（' + fmtDimsInline(oz.weight_g, oz.length_cm, oz.width_cm, oz.height_cm) + '）'
    state.statusKind = 'ok'
    render()
  }

  async function loadFeedbackStats() {
    var session = state.session
    try {
      var resp = await sendRuntimeMessage({ type: 'ZL_FEEDBACK_STATS', payload: { windowSize: 30 } })
      if (session !== state.session || !state.open) return
      if (resp && resp.ok) {
        state.feedbackStats = resp.stats || resp
        render()
      }
    } catch (e) { /* 静默容错，不影响主流程 */ }
  }

  function findCandRank(url, offerId) {
    var list = state.candidates || []
    var idx = list.findIndex(function (c) {
      return (offerId && c.offerId === offerId) || (url && c.url === url)
    })
    return idx >= 0 ? (idx + 1) : null
  }

  function reportSourcingFeedback(action) {
    try {
      var o = state.ozon || {}
      var p = state.picked
      var sku = String(o.sku || '').trim()
      if (!sku) return
      var snap = state.autoSnap || defaultAutoSnap()
      var pickedOfferId = String(p.offerId || extractOfferId(p.sourceUrl, '') || '')
      var finalSpecName = String(p.specName || '').trim()
      var totalSpecs = state.specs.length || snap.totalSpecs || 0
      var specRankIdx = finalSpecName ? state.specs.findIndex(function (s) { return s.name === finalSpecName }) : -1
      var cmp = currentOzonDimsCompare()
      var oz = state.ozonDims
      var payload = {
        sku: sku,
        channel: 'extension',
        action: action || 'apply',
        autoOfferId: snap.autoOfferId || '',
        autoCandScore: snap.autoCandScore,
        pickedOfferId: pickedOfferId,
        pickedCandRank: findCandRank(p.sourceUrl, pickedOfferId),
        switchedCandidate: (snap.autoOfferId && pickedOfferId && snap.autoOfferId !== pickedOfferId) ? 1 : 0,
        totalSpecs: totalSpecs,
        autoSpecName: snap.specCaptured ? snap.autoSpecName : (snap.linkAutoSpecName || ''),
        autoSpecScore: snap.specCaptured ? snap.autoSpecScore : snap.linkAutoSpecScore,
        pickedSpecName: finalSpecName,
        pickedSpecRank: specRankIdx >= 0 ? (specRankIdx + 1) : null,
        switchedSpec: (totalSpecs > 1 && finalSpecName !== (snap.linkAutoSpecName || '')) ? 1 : 0,
        ozonWeightG: oz ? oz.weight_g : null,
        ozonDims: oz ? { lengthCm: oz.length_cm, widthCm: oz.width_cm, heightCm: oz.height_cm } : null,
        sourceWeightG: num(p.weightG),
        sourceDims: (num(p.lengthCm) || num(p.widthCm) || num(p.heightCm))
          ? { lengthCm: num(p.lengthCm), widthCm: num(p.widthCm), heightCm: num(p.heightCm) }
          : null,
        dimsVerdict: cmp ? cmp.verdict : null,
        usedOzonDims: !!snap.usedOzonDims,
      }
      sendRuntimeMessage({ type: 'ZL_RECORD_FEEDBACK', payload: payload })
        .then(function () { if (state.open) loadFeedbackStats() })
        .catch(function () {})
    } catch (e) { /* 静默容错 */ }
  }

  function normalizeSpecItem(raw, fallbackImg) {
    raw = raw || {}
    var d = raw.dims && typeof raw.dims === 'object' ? raw.dims : {}
    var lVal = raw.lengthCm != null ? raw.lengthCm : (d.lengthCm != null ? d.lengthCm : d.length)
    var wVal = raw.widthCm != null ? raw.widthCm : (d.widthCm != null ? d.widthCm : d.width)
    var hVal = raw.heightCm != null ? raw.heightCm : (d.heightCm != null ? d.heightCm : d.height)
    return {
      skuId: raw.skuId != null ? String(raw.skuId) : null,
      specId: raw.specId != null ? String(raw.specId) : null,
      name: String(raw.name || ''),
      price: num(raw.price),
      imageUrl: fix1688Img(raw.imageUrl || raw.image || fallbackImg || ''),
      weightG: num(raw.weightG != null ? raw.weightG : d.weightG),
      lengthCm: num(lVal),
      widthCm: num(wVal),
      heightCm: num(hVal),
      stock: raw.stock != null ? raw.stock : null,
      specMatchScore: num(raw.specMatchScore != null ? raw.specMatchScore : raw.matchScore),
      visualScore: num(raw.specVisualScore != null ? raw.specVisualScore : raw.visualScore),
      colorScore: num(raw.specColorScore != null ? raw.specColorScore : raw.colorScore),
      specMatchReason: String(raw.specMatchReason || ''),
    }
  }

  function resetSpecStripScroll() {
    var el = document.getElementById(MODAL_ID)
    var strip = el && el.querySelector('.zlm-spec-strip')
    if (strip) strip.scrollLeft = 0
  }

  function selectSpec(idx, opts) {
    opts = opts || {}
    var sk = state.specs[idx]
    if (!sk) return
    state.selectedSpecIdx = idx
    state.picked.specName = sk.name || ''
    state.picked.skuId = sk.skuId || ''
    state.picked.specId = sk.specId || ''
    if (sk.imageUrl) state.picked.specImage = sk.imageUrl
    if (sk.price != null && sk.price > 0) state.picked.priceCny = String(sk.price)
    if (sk.weightG != null && sk.weightG > 0) state.picked.weightG = String(sk.weightG)
    if (sk.lengthCm != null && sk.lengthCm > 0) state.picked.lengthCm = String(sk.lengthCm)
    if (sk.widthCm != null && sk.widthCm > 0) state.picked.widthCm = String(sk.widthCm)
    if (sk.heightCm != null && sk.heightCm > 0) state.picked.heightCm = String(sk.heightCm)
    if (opts.isAuto && sk.specMatchScore != null) {
      state.statusMsg = '已自动选中最匹配规格「' + (sk.name || '默认') + '」（匹配 ' + Math.round(sk.specMatchScore) + '%）'
    } else {
      state.statusMsg = '已选用规格「' + (sk.name || '默认') + '」' + (sk.price != null ? '（¥' + sk.price + '）' : '')
    }
    state.statusKind = 'ok'
    render()
    if (opts.resetScroll) resetSpecStripScroll()
  }

  function resolveRecommendedSpecIdx(rec, specs) {
    if (!rec || !rec.auto || !rec.sku || !specs.length) return -1
    var target = rec.sku
    if (typeof target === 'object') {
      var tId = target.skuId != null ? String(target.skuId) : ''
      var tName = String(target.name || '').trim()
      var idx = specs.findIndex(function (s) {
        return (tId && s.skuId === tId) || (tName && s.name === tName)
      })
      return idx >= 0 ? idx : 0
    }
    var sKey = String(target).trim()
    var hit = specs.findIndex(function (s) { return s.name === sKey || s.skuId === sKey })
    return hit >= 0 ? hit : 0
  }

  async function fetchSourceDetail(url, offerId) {
    var cleanUrl = safeHttpUrl(url)
    if (!cleanUrl && offerId) cleanUrl = 'https://detail.1688.com/offer/' + offerId + '.html'
    if (!cleanUrl) {
      state.detailError = '请先输入有效的 1688 商品链接'
      render()
      return
    }
    var session = state.session
    state.detailLoading = true
    state.detailError = ''
    state.detailSubjectColorCn = ''
    state.detailBackgroundRemoved = false
    state.recommendedSpec = null
    state.specs = []
    state.selectedSpecIdx = -1
    render()

    var o = state.ozon || {}
    var targetImg = safeHttpUrl(o.imageUrl || (o.images && o.images[0]) || '')
    var resp = await sendRuntimeMessage({
      type: 'ZL_SOURCE_DETAIL',
      payload: {
        url: cleanUrl,
        offerId: offerId || extractOfferId(cleanUrl, ''),
        sku: o.sku ? String(o.sku).trim() : '',
        ozonPriceRub: ozonRubVal(),
        targetImageUrl: targetImg || undefined,
        targetTitle: String(o.originalTitle || o.title || ''),
      },
    })
    if (session !== state.session || !state.open) return
    state.detailLoading = false

    if (!resp || resp.ok === false) {
      state.detailError = (resp && resp.error) || '货源详情解析失败'
      render()
      return
    }

    state.lastParsedUrl = resp.url ? safeHttpUrl(resp.url) : cleanUrl
    state.detailTitle = String(resp.title || state.picked.title || '')
    state.detailSource = resp.source || resp
    state.detailSubjectColorCn = String(
      resp.targetSubjectColorCn
      || (resp.source && resp.source.targetSubjectColorCn)
      || (resp.scoringMeta && resp.scoringMeta.targetSubjectColorCn)
      || ''
    ).trim()
    state.detailBackgroundRemoved = Boolean(
      resp.targetBackgroundRemoved
      || resp.backgroundRemoved
      || (resp.source && (resp.source.targetBackgroundRemoved || resp.source.backgroundRemoved))
      || (resp.scoringMeta && resp.scoringMeta.backgroundRemoved)
    )
    var curOfferId = String(resp.offerId || offerId || extractOfferId(cleanUrl, '') || '')
    if (curOfferId) state.picked.offerId = curOfferId
    if (resp.url) state.picked.sourceUrl = String(resp.url)
    if (resp.title) state.picked.title = String(resp.title)
    if (resp.shipFrom) state.picked.shipFrom = String(resp.shipFrom)

    var frCny = num(resp.freightCny)
    if (frCny == null && resp.freight) {
      frCny = resp.freight.free ? 0 : num(resp.freight.cost)
    }
    if (frCny != null && frCny >= 0) state.picked.freightCny = String(r2(frCny))

    var dObj = resp.dims && typeof resp.dims === 'object' ? resp.dims : {}
    var wG = num(resp.weightG != null ? resp.weightG : dObj.weightG)
    var lCm = num(resp.lengthCm != null ? resp.lengthCm : (dObj.lengthCm != null ? dObj.lengthCm : dObj.length))
    var wCm = num(resp.widthCm != null ? resp.widthCm : (dObj.widthCm != null ? dObj.widthCm : dObj.width))
    var hCm = num(resp.heightCm != null ? resp.heightCm : (dObj.heightCm != null ? dObj.heightCm : dObj.height))
    if (wG != null && wG > 0) state.picked.weightG = String(wG)
    if (lCm != null && lCm > 0) state.picked.lengthCm = String(lCm)
    if (wCm != null && wCm > 0) state.picked.widthCm = String(wCm)
    if (hCm != null && hCm > 0) state.picked.heightCm = String(hCm)

    if (resp.priceCny != null && num(resp.priceCny) > 0 && !pos(state.picked.priceCny)) {
      state.picked.priceCny = String(resp.priceCny)
    }
    var fallbackImg = fix1688Img(resp.imageUrl || resp.mainImage || '')
    if (fallbackImg && !state.picked.specImage) state.picked.specImage = fallbackImg

    var rawSpecs = Array.isArray(resp.specs) ? resp.specs : (Array.isArray(resp.skus) ? resp.skus : [])
    state.specs = rawSpecs.map(function (s) { return normalizeSpecItem(s, fallbackImg) })
    state.recommendedSpec = resp.recommendedSpec || null

    var autoIdx = resolveRecommendedSpecIdx(state.recommendedSpec, state.specs)
    if (autoIdx < 0 && state.specs.length === 1) autoIdx = 0
    var linkAutoSpec = autoIdx >= 0 ? state.specs[autoIdx] : null
    state.autoSnap.linkAutoSpecName = linkAutoSpec ? (linkAutoSpec.name || '') : ''
    state.autoSnap.linkAutoSpecScore = (state.recommendedSpec && state.recommendedSpec.score != null)
      ? num(state.recommendedSpec.score)
      : (linkAutoSpec && linkAutoSpec.specMatchScore != null ? linkAutoSpec.specMatchScore : null)

    if (!state.autoSnap.specCaptured && (!state.autoSnap.autoOfferId || curOfferId === state.autoSnap.autoOfferId)) {
      state.autoSnap.autoSpecName = state.autoSnap.linkAutoSpecName
      state.autoSnap.autoSpecScore = state.autoSnap.linkAutoSpecScore
      state.autoSnap.totalSpecs = state.specs.length
      state.autoSnap.specCaptured = true
    }

    if (autoIdx >= 0) {
      selectSpec(autoIdx, { isAuto: true, resetScroll: true })
      return
    }
    if (state.specs.length > 1 && state.picked.specName) {
      var hitIdx = state.specs.findIndex(function (s) { return s.name === state.picked.specName })
      if (hitIdx >= 0) {
        selectSpec(hitIdx, { resetScroll: true })
        return
      }
    }
    state.statusMsg = '已解析货源：' + (state.specs.length ? ('共 ' + state.specs.length + ' 个规格，请点击选择对应规格') : '该商品无多规格，已同步基础字段')
    state.statusKind = 'ok'
    render()
    resetSpecStripScroll()
  }

  async function selectCandidate(cand) {
    if (!cand) return
    state.lastParsedUrl = safeHttpUrl(cand.url || '')
    state.picked.sourceUrl = cand.url || ''
    state.picked.offerId = cand.offerId || ''
    state.picked.title = cand.title || ''
    state.picked.priceCny = (cand.price != null && cand.price > 0) ? String(cand.price) : ''
    state.picked.freightCny = ''
    state.picked.weightG = ''
    state.picked.lengthCm = ''
    state.picked.widthCm = ''
    state.picked.heightCm = ''
    state.picked.shipFrom = cand.shipFrom || ''
    state.picked.specImage = cand.imageUrl || ''
    state.picked.specName = ''
    state.picked.matchScore = cand.matchScore
    state.picked.visualScore = cand.visualScore
    state.picked.verdict = cand.verdict || ''
    state.picked.modelVersion = cand.modelVersion || MODEL_VERSION
    state.autoSnap.usedOzonDims = false
    render()
    await fetchSourceDetail(cand.url, cand.offerId)
  }

  async function runImageSearch() {
    var ozon = state.ozon || {}
    var img = safeHttpUrl(ozon.imageUrl || (ozon.images && ozon.images[0]) || '')
    if (!img) {
      state.searchError = '当前商品缺少主图 URL，无法执行自动以图搜品'
      render()
      return
    }
    var session = state.session
    state.searching = true
    state.searchError = ''
    render()

    var resp = await sendRuntimeMessage({
      type: 'ZL_OZON_AUTO_SOURCE',
      payload: {
        platform: 'aiprice',
        sku: ozon.sku ? String(ozon.sku).trim() : undefined,
        imageUrl: img,
        title: String(ozon.originalTitle || ozon.title || ''),
        ozonPriceCny: ozonCnyRefVal() || 0,
        ozonPriceRub: ozonRubVal() || undefined,
        sortPolicy: state.sortBy,
        limit: 20,
      },
    })
    if (session !== state.session || !state.open) return
    state.searching = false

    if (!resp || resp.ok === false) {
      state.searchError = (resp && resp.error) || '以图搜品失败'
      render()
      return
    }
    state.scoringMeta = resp.scoringMeta || null

    var rawList = []
    if (Array.isArray(resp.candidates) && resp.candidates.length) rawList = resp.candidates
    else if (Array.isArray(resp.items) && resp.items.length) rawList = resp.items
    else if (resp.best) rawList = [resp.best]
    else if (resp.result && Array.isArray(resp.result.records)) rawList = resp.result.records

    var ozCny = ozonCnyRefVal() || 0
    state.searchChannel = String(resp.channel || '')
    state.candidates = rawList.map(function (c, i) { return normalizeCandidate(c, i, ozCny) })

    if (!state.candidates.length) {
      state.searchError = '未找到带有效报价的 1688 同款货源，可尝试右上角手动图搜'
      render()
      return
    }
    var top1 = state.candidates[0]
    state.autoSnap = defaultAutoSnap()
    state.autoSnap.autoOfferId = top1 ? (top1.offerId || '') : ''
    state.autoSnap.autoCandScore = top1 ? top1.matchScore : null
    state.statusMsg = '图搜完成：共 ' + state.candidates.length + ' 条候选，点击任意货源即可展开全部规格'
    state.statusKind = 'ok'
    render()
  }

  function buildSavePayload(action) {
    var o = state.ozon || {}
    var p = state.picked
    var priceRub = ozonRubVal()
    var priceCny = ozonCnyRefVal()
    var sku = String(o.sku || '')
    var dims = (num(o.lengthCm) || num(o.widthCm) || num(o.heightCm)) ? {
      length: num(o.lengthCm),
      width: num(o.widthCm),
      height: num(o.heightCm),
    } : undefined
    var srcDims = (num(p.lengthCm) || num(p.widthCm) || num(p.heightCm)) ? {
      length: num(p.lengthCm),
      width: num(p.widthCm),
      height: num(p.heightCm),
    } : undefined
    var sc = state.unifiedScore || {}
    var ozScore = num(sc.score != null ? sc.score : sc.followScore)
    return {
      sku: sku,
      action: action || 'prelisting',
      ozon: {
        sku: sku,
        title: String(o.title || ''),
        originalTitle: String(o.originalTitle || o.title || ''),
        priceRub: priceRub,
        priceCny: priceCny,
        score: ozScore,
        grade: sc.grade || undefined,
        strategyTag: sc.strategyTag || undefined,
        abnormalPrice: sc.abnormalPrice != null ? !!sc.abnormalPrice : undefined,
        modelVersion: sc.modelVersion || MODEL_VERSION,
        imageUrl: safeHttpUrl(o.imageUrl || (o.images && o.images[0]) || ''),
        galleryImages: Array.isArray(o.images) ? o.images : undefined,
        category: String(o.category || ''),
        brand: String(o.brand || ''),
        soldCount: num(o.soldCount),
        views: num(o.views),
        convViewToOrder: num(o.convViewToOrder),
        convToCartPdp: num(o.convToCartPdp),
        redemptionShare: num(o.redemptionShare),
        followCount: num(o.followCount),
        createDays: num(o.createDays),
        weightG: num(o.weightG),
        dims: dims,
        url: safeHttpUrl(o.url || ''),
        deliveryType: String(o.deliveryType || o.salesSchema || ''),
      },
      source: {
        url: String(p.sourceUrl || '').trim(),
        offerId: String(p.offerId || extractOfferId(p.sourceUrl, '') || ''),
        title: String(p.title || state.detailTitle || ''),
        priceCny: num(p.priceCny),
        freightCny: num(p.freightCny),
        shipFrom: String(p.shipFrom || '').trim(),
        weightG: num(p.weightG),
        dims: srcDims,
        specName: String(p.specName || '').trim(),
        skuId: String(p.skuId || '').trim() || undefined,
        specId: String(p.specId || '').trim() || undefined,
        specImage: safeHttpUrl(p.specImage || ''),
        skus: state.specs && state.specs.length ? state.specs : undefined,
        matchScore: num(p.matchScore),
        visualScore: num(p.visualScore),
        verdict: String(p.verdict || ''),
        modelVersion: String(p.modelVersion || MODEL_VERSION),
      },
    }
  }

  function buildAppliedPayload(url, extra) {
    var p = state.picked
    return Object.assign({
      sourceUrl: url,
      offerId: p.offerId || extractOfferId(url, ''),
      title: p.title || state.detailTitle || '',
      purchasePriceCny: num(p.priceCny),
      freightCny: num(p.freightCny),
      shipFrom: String(p.shipFrom || '').trim(),
      weightG: num(p.weightG),
      lengthCm: num(p.lengthCm),
      widthCm: num(p.widthCm),
      heightCm: num(p.heightCm),
      specName: String(p.specName || '').trim(),
      skuId: String(p.skuId || '').trim() || undefined,
      specId: String(p.specId || '').trim() || undefined,
      specImage: safeHttpUrl(p.specImage || ''),
      specs: state.specs.slice(),
      matchScore: num(p.matchScore),
      visualScore: num(p.visualScore),
      verdict: p.verdict || '',
      modelVersion: p.modelVersion || MODEL_VERSION,
      candidates: state.candidates.slice(),
      usedOzonDims: !!state.autoSnap.usedOzonDims,
    }, extra || {})
  }

  function confirmApply() {
    var p = state.picked
    var url = safeHttpUrl(p.sourceUrl)
    if (!url) {
      state.statusMsg = '请先选择右侧 1688 货源或输入有效 1688 链接'
      state.statusKind = 'warn'
      render()
      return
    }
    var payload = buildAppliedPayload(url)
    if (typeof state.onApply === 'function') {
      state.onApply(payload)
    }
    reportSourcingFeedback('apply')
    close()
  }

  function computeDualFloorMetrics() {
    var p = state.picked || {}
    var rub = ozonRubVal()
    var cny = ozonCnyRefVal()
    var priceVal = num(p.priceCny)
    var freightVal = num(p.freightCny) || 0
    var purchaseCost = priceVal != null && priceVal > 0 ? r2(priceVal + freightVal) : null
    if (!(cny > 0) || !(purchaseCost > 0)) return null
    var core = C()
    var wG = num(p.weightG) || (state.ozonDims && num(state.ozonDims.weight_g)) || 0
    var lCm = num(p.lengthCm) || (state.ozonDims && num(state.ozonDims.length_cm)) || 0
    var wCm = num(p.widthCm) || (state.ozonDims && num(state.ozonDims.width_cm)) || 0
    var hCm = num(p.heightCm) || (state.ozonDims && num(state.ozonDims.height_cm)) || 0
    var profitCny = null
    var saleMarginPct = null
    if (core && typeof core.calculateProfit === 'function') {
      var est = typeof core.estimateFreightCny === 'function'
        ? core.estimateFreightCny(wG, lCm, wCm, hCm, { name: 'OGL', volumeMode: 'actual', priceRub: rub })
        : null
      var comm = typeof core.pickCommissionRate === 'function'
        ? core.pickCommissionRate(rub, core.DEFAULT_TIERS)
        : 12
      var pr = core.calculateProfit({
        sellPriceCny: cny,
        sellPriceRub: rub,
        purchasePriceCny: purchaseCost,
        domesticFreightCny: 1.5,
        freightCny: (est && est.freightCny) || 0,
        commissionRate: comm,
        adRate: 22,
        miscRate: 5,
        cnyToRubRate: FX_DEFAULT,
      })
      profitCny = pr.profit
      saleMarginPct = pr.saleProfitRate
    } else {
      // 2026-12-10 口径收口：兜底也走统一口径 fee-model（禁止内联野公式；费率与主路径一致）
      var FM2 = (typeof globalThis !== 'undefined') && globalThis.ZLFeeModel
      if (FM2 && typeof FM2.calcProfit === 'function') {
        var r2f = FM2.calcProfit({
          sellPriceCny: cny, sellPriceRub: rub, fx: FX_DEFAULT,
          purchaseCny: purchaseCost, purchaseShippingCny: 1.5, freightCny: 0,
          commissionPct: 12, adPct: 22, miscPct: 5,
        })
        profitCny = r2f.profitCny
        saleMarginPct = r2f.marginPct
      } else {
        profitCny = null
        saleMarginPct = null
      }
    }
    var purchaseMarginPct = purchaseCost > 0 && profitCny != null ? r2((profitCny / purchaseCost) * 100) : null
    return {
      saleMarginPct: saleMarginPct,
      purchaseMarginPct: purchaseMarginPct,
      purchaseCost: purchaseCost,
      missingWeight: !(wG > 0),
    }
  }

  function renderDualFloorAlertHtml() {
    var m = computeDualFloorMetrics()
    if (!m || m.saleMarginPct == null || m.purchaseMarginPct == null) return ''
    var saleStr = m.saleMarginPct.toFixed(1)
    var purStr = m.purchaseMarginPct.toFixed(1)
    var wtNote = m.missingWeight ? '（未含跨境运费，补重后重算）' : ''
    if (m.saleMarginPct < SALE_MARGIN_FLOOR_PCT - 1e-9 || m.purchaseMarginPct < PURCHASE_MARGIN_FLOOR_PCT - 1e-9) {
      return '<div class="zlm-floor-alert err">⚠ 破底线提醒：销售利润率 ' + esc(saleStr) + '%（底线 ' + SALE_MARGIN_FLOOR_PCT + '%）· 采购成本利润率 ' + esc(purStr) + '%（底线 ' + PURCHASE_MARGIN_FLOOR_PCT + '% / 目标 ' + PURCHASE_MARGIN_TARGET_PCT + '%）' + esc(wtNote) + '</div>'
    }
    if (m.purchaseMarginPct < PURCHASE_MARGIN_TARGET_PCT - 1e-9) {
      return '<div class="zlm-floor-alert warn">采购成本利润率 ' + esc(purStr) + '%（已过 ' + PURCHASE_MARGIN_FLOOR_PCT + '% 底线，距 ' + PURCHASE_MARGIN_TARGET_PCT + '% 目标仍有空间）' + esc(wtNote) + '</div>'
    }
    return '<div class="zlm-floor-alert ok">✓ 双利润率达标' + esc(wtNote) + '</div>'
  }

  function renderDimsCompareHtml() {
    var oz = state.ozonDims
    var p = state.picked
    if (!oz) return ''
    var cmp = currentOzonDimsCompare()
    if (!cmp || cmp.verdict === 'NO_LOTM') return ''
    if (cmp.verdict === 'OK') {
      return '<div class="zlm-dims-ok">✓ 与原品件重尺一致</div>'
    }
    var srcStr = fmtDimsInline(p.weightG, p.lengthCm, p.widthCm, p.heightCm)
    var ozStr = fmtDimsInline(oz.weight_g, oz.length_cm, oz.width_cm, oz.height_cm)
    var diffTxt = (cmp.reasons || []).join(' / ')
    var cls = cmp.verdict === 'REVIEW' ? 'review' : 'warn'
    return '<div class="zlm-dims-alert ' + cls + '">'
      + '<div>⚠ 件重尺' + (cmp.verdict === 'REVIEW' ? '异常' : '偏差') + '：货源 ' + esc(srcStr) + ' vs 原品 ' + esc(ozStr) + (diffTxt ? '（' + esc(diffTxt) + '）' : '') + '</div>'
      + '<div><button type="button" class="zlm-btn xs primary" data-zlm-act="use-ozon-dims">一键采用原品件重尺</button></div>'
      + '</div>'
  }

  function feedbackSummaryData() {
    var s = state.feedbackStats || {}
    var total = Number(s.windowCount != null ? s.windowCount : (s.totalCount != null ? s.totalCount : (s.total != null ? s.total : (s.count != null ? s.count : 0))))
    var candPct = s.candTop1HitPct != null ? Math.round(Number(s.candTop1HitPct)) : null
    var specPct = (Number(s.multiSpecCount) > 0 && s.multiSpecNoSwitchPct != null)
      ? Math.round(Number(s.multiSpecNoSwitchPct))
      : (s.specNoSwitchPct != null ? Math.round(Number(s.specNoSwitchPct)) : null)
    var fullPct = s.fullAutoHitPct != null ? Math.round(Number(s.fullAutoHitPct)) : null
    var rawSwitches = Array.isArray(s.recentSwitches) ? s.recentSwitches
      : (Array.isArray(s.recentSpecSwitches) ? s.recentSpecSwitches : [])
    var switches = rawSwitches.filter(function (sw) {
      return sw && (sw.switchedSpec || (sw.autoSpecName && sw.pickedSpecName && sw.autoSpecName !== sw.pickedSpecName))
    })
    var tip = s.recommendation || s.weakestTip || s.bottleneck || ''
    var readyAuto = s.autoReady != null ? !!s.autoReady : (total >= 20 && fullPct != null && fullPct >= 85)
    if (!tip) {
      if (!total) tip = '暂无监测样本，确认选源后自动累计准确率'
      else if (readyAuto) tip = '🎉 已满 ' + total + ' 单且直通率 ' + fullPct + '% ≥ 85%，可开启全自动上架'
      else if (specPct != null && candPct != null && specPct < candPct) tip = '待优化：多规格预选命中率（' + specPct + '%）偏低，可优先核查规格图匹配'
      else if (candPct != null && candPct < 80) tip = '待优化：1688 货源首推命中率（' + candPct + '%）偏低'
      else tip = '继续累积样本（满 20 单且直通率 ≥85% 可开启全自动）'
    }
    return { total: total, candPct: candPct, specPct: specPct, fullPct: fullPct, switches: switches, tip: tip, readyAuto: readyAuto }
  }

  function renderHtml() {
    var o = state.ozon || {}
    var p = state.picked
    var rub = ozonRubVal()
    var cny = ozonCnyRefVal()
    var maxPurchase = cny != null ? r2(cny * 0.42) : null
    var sc = state.unifiedScore || {}
    var isAbn = !!(sc.abnormalPrice || (rub != null && rub > 0 && rub < ABNORMAL_PRICE_RUB))

    var totalCost = (num(p.priceCny) || 0) + (num(p.freightCny) || 0)
    var costPct = (totalCost > 0 && cny > 0) ? Math.round((totalCost / cny) * 100) : null
    var costWarn = costPct != null && costPct > 48

    var scVal = num(sc.score != null ? sc.score : sc.followScore)
    var scCls = scVal == null ? '' : (scVal >= 75 ? 'good' : (scVal >= 55 ? 'mid' : 'low'))
    var stLabel = strategyLabel(sc.strategyTag)
    var mVer = sc.modelVersion || MODEL_VERSION

    var filtered = sortedFilteredCandidates()
    var fb = feedbackSummaryData()
    var fbPillCls = fb.total > 0 ? ((fb.candPct >= 80 && fb.specPct >= 80) ? 'good' : 'warn') : ''
    var fbLabel = fb.total > 0
      ? ('🎯 自动命中监测：货源首推 ' + (fb.candPct != null ? fb.candPct + '%' : '--') + ' · 规格免切换 ' + (fb.specPct != null ? fb.specPct + '%' : '--') + '（' + fb.total + '单）')
      : '🎯 自动命中监测：暂无样本'

    var h = '<div class="zlm-shell">'
    // Header
    h += '<div class="zlm-hd"><div class="zlm-hd-l">'
    h += '<span class="zlm-title">🔍 全屏以图搜品选源工作台</span>'
    h += '<span class="zlm-badge">与桌面中台同口径评分 &amp; 入库</span>'
    h += '<div class="zlm-fb-wrap">'
    h += '<button type="button" class="zlm-fb-pill ' + fbPillCls + '" data-zlm-act="toggle-fb" title="点击或悬停查看自动选源命中率诊断">' + esc(fbLabel) + '</button>'
    h += '<div class="zlm-fb-pop' + (state.feedbackOpen ? ' open' : '') + '">'
    h += '<div class="zlm-fb-pop-hd"><span>自动选源命中监测（近30单）</span><span class="zlm-hint">' + esc(String(fb.total)) + ' 单样本</span></div>'
    h += '<div class="zlm-fb-kpis">'
    h += '<div class="zlm-fb-kpi"><div class="v">' + esc(fb.candPct != null ? fb.candPct + '%' : '--') + '</div><div class="k">货源首推命中</div></div>'
    h += '<div class="zlm-fb-kpi"><div class="v">' + esc(fb.specPct != null ? fb.specPct + '%' : '--') + '</div><div class="k">规格免切换</div></div>'
    h += '<div class="zlm-fb-kpi"><div class="v">' + esc(fb.fullPct != null ? fb.fullPct + '%' : '--') + '</div><div class="k">全流程直通</div></div>'
    h += '</div>'
    h += '<div class="zlm-fb-tip' + (fb.readyAuto ? ' ready' : '') + '">' + esc(fb.tip) + '</div>'
    if (fb.switches.length) {
      h += '<div class="zlm-hint" style="margin-bottom:4px;font-weight:700">最近规格改选记录（系统预选 → 人工改选）：</div>'
      h += '<div class="zlm-fb-list">'
      fb.switches.slice(0, 6).forEach(function (sw) {
        h += '<div class="zlm-fb-row">'
          + '<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(sw.autoSpecName || '未预选') + ' → <b>' + esc(sw.pickedSpecName || '-') + '</b></span>'
          + '<span class="zlm-hint" style="flex:none">' + esc(sw.sku || '') + '</span>'
          + '</div>'
      })
      h += '</div>'
    }
    h += '</div></div>'
    if (o.sku) h += '<span class="zlm-hint">SKU ' + esc(o.sku) + '</span>'
    h += '</div><div class="zlm-hd-r">'
    h += '<button type="button" class="zlm-btn primary" data-zlm-act="research"' + (state.searching ? ' disabled' : '') + '>'
      + (state.searching ? '搜图中…' : '↻ 重新搜图') + '</button>'
    h += '<button type="button" class="zlm-btn warn" data-zlm-act="manual1688">打开1688图搜页(手动)</button>'
    h += '<button type="button" class="zlm-btn zlm-close" data-zlm-act="close" title="关闭 (Esc)">×</button>'
    h += '</div></div>'

    // Body
    h += '<div class="zlm-body">'

    // Left column (~348px)
    h += '<aside class="zlm-left">'
    h += '<div class="zlm-card">'
    h += '<div class="zlm-card-hd"><span>OZON 原品对照组</span><span class="zlm-hint">汇率 ' + FX_DEFAULT + '</span></div>'
    var refImg = safeHttpUrl(o.imageUrl || (o.images && o.images[0]) || '')
    var refHoverMeta = rub != null ? (Math.round(rub) + '₽' + (cny != null ? ' (≈¥' + cny.toFixed(1) + ')' : '')) : ''
    h += '<div class="zlm-ref-imgwrap" data-zlm-act="zoom" data-zoom-src="' + esc(refImg) + '" data-zlm-hover="1" data-hover-src="' + esc(refImg) + '" data-hover-title="' + esc(o.title || o.originalTitle || 'OZON 原品主图') + '" data-hover-meta="' + esc(refHoverMeta) + '" title="悬停放大 · 点击全屏预览">'
    if (refImg) h += '<img src="' + esc(refImg) + '" referrerpolicy="no-referrer" alt="OZON原图">'
    else h += '<span class="zlm-hint">无原图</span>'
    h += '</div>'
    h += '<div class="zlm-ref-title">' + esc(o.title || o.originalTitle || 'OZON 商品') + '</div>'
    h += '<div class="zlm-ref-metrics">'
    if (rub != null) h += '<span>售价 <b>' + esc(String(Math.round(rub))) + '₽</b></span>'
    if (cny != null) h += '<span>≈ <b>¥' + esc(String(cny.toFixed(1))) + '</b></span>'
    if (isAbn) {
      h += '<span class="zlm-abn">⚠ 异常低价</span>'
    } else if (maxPurchase != null) {
      h += '<span class="zlm-hint">建议采购 ≤ ¥' + esc(String(maxPurchase.toFixed(1))) + ' (42%)</span>'
    }
    var subjectColor = String(state.detailSubjectColorCn || (state.scoringMeta && state.scoringMeta.targetSubjectColorCn) || '').trim()
    var bgRemoved = Boolean(state.detailBackgroundRemoved || (state.scoringMeta && state.scoringMeta.backgroundRemoved))
    if (subjectColor) {
      h += '<span class="zlm-subj-pill" title="' + esc(bgRemoved ? '已去背景抠图识别主体主色' : '视觉主体主色识别') + '">主体识别：' + esc(subjectColor) + (bgRemoved ? ' · 已去背景抠图' : '') + '</span>'
    }
    h += '</div>'

    // 统一商品评分徽章
    h += '<div class="zlm-scorebox' + (isAbn ? ' abn' : '') + '">'
    h += '<div class="zlm-score-main">'
    h += '<span class="zlm-score-pill ' + scCls + '">' + (scVal != null ? esc(String(scVal)) + '分' : '暂缓') + '</span>'
    if (sc.grade) h += '<span>' + esc(sc.grade) + '</span>'
    if (stLabel) h += '<span class="zlm-score-pill">' + esc(stLabel) + '</span>'
    if (isAbn) h += '<span class="zlm-abn">⚠ 异常低价</span>'
    h += '</div>'
    h += '<div class="zlm-hint">模型 v' + esc(mVer) + '</div>'
    h += '</div>'
    h += '</div>'

    // 已选正式货源回填摘要区
    h += '<div class="zlm-card">'
    h += '<div class="zlm-card-hd"><span>已选正式货源回填</span>'
    if (costPct != null) {
      h += '<span style="font-size:11px;font-weight:800;color:' + (costWarn ? '#dc2626' : '#16a34a') + '">成本占售价 ' + costPct + '%' + (costWarn ? '（偏高）' : '（健康）') + '</span>'
    }
    h += '</div>'
    h += '<div class="zlm-floor-alert-slot">' + renderDualFloorAlertHtml() + '</div>'
    if (p.specName || p.specImage) {
      h += '<div class="zlm-spec-banner">'
      if (p.specImage) h += '<img src="' + esc(p.specImage) + '" referrerpolicy="no-referrer" alt="">'
      h += '<div class="nm">' + esc(p.specName ? ('已选规格：' + p.specName) : '已选货源主图') + '</div></div>'
    }
    h += '<div class="zlm-fgrid">'
    h += '<div class="zlm-f full"><label>1688 货源链接</label><div class="zlm-urlrow">'
    h += '<input class="zlm-in" data-zlm-f="sourceUrl" type="text" placeholder="点击右侧候选或粘贴1688链接" value="' + esc(p.sourceUrl) + '">'
    h += '<button type="button" class="zlm-btn" data-zlm-act="parse-url"' + (state.detailLoading ? ' disabled' : '') + '>' + (state.detailLoading ? '解析中' : '解析') + '</button>'
    h += '</div></div>'
    h += '<div class="zlm-f"><label>采购价 (¥)</label><input class="zlm-in" data-zlm-f="priceCny" type="number" step="0.01" min="0" value="' + esc(p.priceCny) + '"></div>'
    h += '<div class="zlm-f"><label>国内运费 (¥)</label><input class="zlm-in" data-zlm-f="freightCny" type="number" step="0.01" min="0" placeholder="包邮填0" value="' + esc(p.freightCny) + '"></div>'
    h += '<div class="zlm-f"><label>货源重量 (g)</label><input class="zlm-in" data-zlm-f="weightG" type="number" step="1" min="0" value="' + esc(p.weightG) + '"></div>'
    h += '<div class="zlm-f"><label>发货地</label><input class="zlm-in" data-zlm-f="shipFrom" type="text" placeholder="如：广东广州" value="' + esc(p.shipFrom) + '"></div>'
    h += '<div class="zlm-f full"><label>货源尺寸 长×宽×高 (cm)</label><div class="zlm-dims3">'
    h += '<input class="zlm-in" data-zlm-f="lengthCm" type="number" step="0.1" min="0" placeholder="长" value="' + esc(p.lengthCm) + '">'
    h += '<input class="zlm-in" data-zlm-f="widthCm" type="number" step="0.1" min="0" placeholder="宽" value="' + esc(p.widthCm) + '">'
    h += '<input class="zlm-in" data-zlm-f="heightCm" type="number" step="0.1" min="0" placeholder="高" value="' + esc(p.heightCm) + '">'
    h += '</div></div>'

    // OZON 原品包装件重尺 & 智能比对
    h += '<div class="zlm-f full"><div class="zlm-ozdims-box">'
    h += '<div class="zlm-ozdims-top"><b>OZON 原品包装件重尺</b>'
    h += '<span style="display:inline-flex;align-items:center;gap:4px">'
    if (state.ozonDims) h += '<span class="zlm-ozdims-src">' + esc(state.ozonDims.sourceLabel) + '</span>'
    h += '<button type="button" class="zlm-btn xs" data-zlm-act="refetch-ozon-dims"' + (state.ozonDimsLoading ? ' disabled' : '') + '>' + (state.ozonDimsLoading ? '抓取中…' : '重新抓取') + '</button>'
    h += '</span></div>'
    if (state.ozonDims) {
      var oz = state.ozonDims
      var ozInline = '包装毛重 ' + (oz.weight_g ? Math.round(oz.weight_g) + 'g' : '—') + ' · ' + [oz.length_cm || '—', oz.width_cm || '—', oz.height_cm || '—'].join(' × ') + ' cm'
      h += '<div style="font-weight:700;color:#0f172a">' + esc(ozInline) + '</div>'
    } else if (state.ozonDimsLoading) {
      h += '<div class="zlm-hint">正在获取 OZON 原品包装件重尺…</div>'
    } else {
      h += '<div class="zlm-hint">' + esc(state.ozonDimsError || '暂未获取到原品件重尺，可点右侧「重新抓取」') + '</div>'
    }
    h += '<div class="zlm-dims-cmp-slot">' + renderDimsCompareHtml() + '</div>'
    h += '</div></div>'

    h += '</div></div>'
    h += '</aside>'

    // Right column
    h += '<main class="zlm-right">'
    h += '<div class="zlm-toolbar"><div class="zlm-toolbar-l">'
    h += '<span style="font-weight:800;font-size:13px">1688 同款候选（' + filtered.length + '/' + state.candidates.length + '）</span>'
    h += '<select class="zlm-sel" data-zlm-sort>'
    var sorts = [
      ['match_desc', '综合匹配分(推荐)'],
      ['visual_desc', '视觉相似度最高'],
      ['price_asc', '采购价最低'],
      ['orig_rank', '1688原始顺位'],
    ]
    sorts.forEach(function (s) {
      h += '<option value="' + s[0] + '"' + (state.sortBy === s[0] ? ' selected' : '') + '>' + esc(s[1]) + '</option>'
    })
    h += '</select>'
    h += '<label class="zlm-chk"><input type="checkbox" data-zlm-high' + (state.onlyHighMatch ? ' checked' : '') + '> 仅看推荐/疑似同款</label>'
    h += '</div><div class="zlm-hint">候选重外观轮廓（主体抠图 85%外观+15%色调 / 成本25% / 顺位10% / 风控10%）· 规格融合主体色+规格名</div></div>'

    if (state.searching) {
      h += '<div class="zlm-alert info">正在自动上传 OZON 主图搜 1688 同款并计算多维评分…</div>'
    } else if (state.detailLoading) {
      h += '<div class="zlm-alert info">正在抓取该 1688 链接的全部规格、规格图、单价、运费与件重尺…</div>'
    } else if (state.searchError) {
      h += '<div class="zlm-alert warn">以图搜品提示：' + esc(state.searchError) + '</div>'
    } else if (state.detailError) {
      h += '<div class="zlm-alert warn">货源规格解析提示：' + esc(state.detailError) + '</div>'
    }

    if (state.recommendedSpec && state.specs.length) {
      var rec = state.recommendedSpec
      if (rec.auto) {
        var rName = typeof rec.sku === 'object' ? (rec.sku && rec.sku.name) : rec.sku
        h += '<div class="zlm-alert ok">★ 已自动匹配并选中最高分规格：<b>' + esc(rName || (state.specs[0] && state.specs[0].name) || '') + '</b>'
          + (rec.score != null ? '（匹配 ' + esc(String(Math.round(Number(rec.score)))) + '%）' : '')
          + (rec.reason ? ' · ' + esc(rec.reason) : '') + '</div>'
      } else if (rec.reason) {
        h += '<div class="zlm-alert warn">规格提示：' + esc(rec.reason) + '</div>'
      }
    }

    // Spec Picker Strip
    if (state.specs.length) {
      h += '<div class="zlm-spec-box">'
      h += '<div class="zlm-spec-hd"><span>已选货源全规格（已按视觉+颜色匹配分降序，共 ' + state.specs.length + ' 个规格，悬停看高清大图）</span>'
      if (p.specName) h += '<span class="zlm-badge">已选：' + esc(p.specName) + '</span>'
      h += '</div><div class="zlm-spec-strip">'
      state.specs.forEach(function (sk, si) {
        var on = si === state.selectedSpecIdx || (p.specName && p.specName === sk.name)
        var dTxt = (sk.lengthCm && sk.widthCm && sk.heightCm) ? (sk.lengthCm + '×' + sk.widthCm + '×' + sk.heightCm + 'cm') : ''
        var sScore = (si === 0 && state.recommendedSpec && state.recommendedSpec.auto && state.recommendedSpec.score != null)
          ? num(state.recommendedSpec.score)
          : sk.specMatchScore
        var isBest = si === 0 && sScore != null && ((state.recommendedSpec && state.recommendedSpec.auto) || sScore >= 50)
        var sHoverMeta = (sk.price != null ? '¥' + sk.price : '') + (sScore != null ? ' · 匹配 ' + Math.round(sScore) + '%' : '')
        h += '<button type="button" class="zlm-spec-chip' + (on ? ' on' : '') + '" data-zlm-act="pick-spec" data-sidx="' + si + '"'
          + ' data-zlm-hover="1" data-hover-src="' + esc(sk.imageUrl) + '" data-hover-title="' + esc(sk.name || ('规格 ' + (si + 1))) + '" data-hover-meta="' + esc(sHoverMeta) + '"'
          + ' title="' + esc(sk.name) + '">'
        if (sScore != null) {
          h += '<span class="zlm-spec-score' + (isBest ? ' best' : '') + '">'
            + (isBest ? ('★ ' + Math.round(sScore) + '% 最匹配') : (Math.round(sScore) + '%'))
            + '</span>'
        }
        if (sk.imageUrl) h += '<img class="zlm-spec-img" src="' + esc(sk.imageUrl) + '" referrerpolicy="no-referrer" alt="">'
        else h += '<div class="zlm-spec-noimg">无图</div>'
        h += '<div class="zlm-spec-nm">' + esc(sk.name || ('规格 ' + (si + 1))) + '</div>'
        h += '<div class="zlm-spec-pr">' + (sk.price != null ? '¥' + esc(String(sk.price)) : '-') + (sk.weightG ? ' · ' + esc(String(sk.weightG)) + 'g' : '') + '</div>'
        if (dTxt) h += '<div class="zlm-spec-dm">' + esc(dTxt) + '</div>'
        h += '</button>'
      })
      h += '</div></div>'
    }

    // Candidate grid
    if (filtered.length) {
      h += '<div class="zlm-grid">'
      filtered.forEach(function (item) {
        var isOn = p.sourceUrl && (p.sourceUrl === item.url || (item.offerId && p.offerId === item.offerId))
        var vCls = item.verdict === 'recommended' ? 'recommended' : (item.verdict === 'low' ? 'low' : 'candidate')
        var candHoverMeta = (item.price != null ? '¥' + item.price : '议价') + (item.matchScore != null ? ' · 综合 ' + item.matchScore + '分' : '')
        h += '<div class="zlm-cand' + (isOn ? ' on' : '') + '" data-zlm-act="pick-cand" data-offer="' + esc(item.offerId) + '" data-url="' + esc(item.url) + '">'
        h += '<div class="zlm-cand-imgbox" data-zlm-act="zoom" data-zoom-src="' + esc(item.imageUrl) + '" data-zlm-hover="1" data-hover-src="' + esc(item.imageUrl) + '" data-hover-title="' + esc(item.title) + '" data-hover-meta="' + esc(candHoverMeta) + '">'
        if (item.imageUrl) h += '<img src="' + esc(item.imageUrl) + '" referrerpolicy="no-referrer" alt="">'
        else h += '<div style="height:100%;display:flex;align-items:center;justify-content:center;color:#94a3b8">无图</div>'
        h += '<span class="zlm-vbadge ' + vCls + '">' + esc(item.verdictLabel) + (item.matchScore != null ? ' ' + esc(String(item.matchScore)) + '分' : '') + '</span>'
        if (item.origRank) h += '<span class="zlm-rbadge">#' + esc(String(item.origRank)) + '</span>'
        h += '</div>'
        h += '<div class="zlm-cand-bd">'
        h += '<div class="zlm-cand-scores">'
        h += '<span>综合 <b>' + (item.matchScore != null ? esc(String(item.matchScore)) : '-') + '</b></span>'
        h += '<span>视觉 <b>' + (item.visualScore != null ? esc(String(item.visualScore)) + '%' : '-') + '</b></span>'
        if (item.costRatio != null) {
          var crPct = Math.round(item.costRatio * 100)
          h += '<span style="color:' + (item.costRatio > 0.48 ? '#dc2626' : '#475569') + '">成本 ' + crPct + '%</span>'
        }
        h += '</div>'
        h += '<div class="zlm-cand-prrow">'
        h += '<span class="zlm-cand-pr">' + (item.price != null ? '¥' + esc(String(item.price)) : '议价') + '</span>'
        h += '<span class="zlm-cand-loc" title="' + esc(item.shipFrom || item.shopName) + '">' + esc(item.shipFrom || item.shopName || '1688') + '</span>'
        h += '</div>'
        h += '<div class="zlm-cand-tt" title="' + esc(item.title) + '">' + esc(item.title) + '</div>'
        if (item.vetoReason) h += '<div style="font-size:11px;color:#dc2626">⚠ ' + esc(item.vetoReason) + '</div>'
        h += '<div class="zlm-cand-acts">'
        h += '<button type="button" class="zlm-btn primary" style="flex:1;justify-content:center" data-zlm-act="pick-cand" data-offer="' + esc(item.offerId) + '" data-url="' + esc(item.url) + '">选此货源并展开规格</button>'
        if (item.url) {
          h += '<a class="zlm-btn" href="' + esc(item.url) + '" target="_blank" rel="noopener noreferrer" data-zlm-stop="1">1688</a>'
        }
        h += '</div></div></div>'
      })
      h += '</div>'
    } else if (!state.searching) {
      h += '<div style="padding:36px;text-align:center;color:#94a3b8;font-size:13px">暂无符合当前筛选条件的 1688 候选，可取消「仅看推荐/疑似同款」或点击「↻ 重新搜图」</div>'
    }

    h += '</main></div>'

    // Footer
    h += '<div class="zlm-ft">'
    h += '<div class="zlm-ft-status ' + esc(state.statusKind) + '">' + esc(state.statusMsg || '提示：悬停任意图片可高清放大，点击右侧货源展开全规格') + '</div>'
    h += '<div class="zlm-ft-acts">'
    h += '<button type="button" class="zlm-btn" data-zlm-act="close">关闭</button>'
    h += '<button type="button" class="zlm-btn primary" data-zlm-act="apply">✓ 确认选定并回填到跟卖面板</button>'
    h += '</div></div>'
    h += '</div>'
    return h
  }

  function ensureModalEl() {
    var el = document.getElementById(MODAL_ID)
    if (!el) {
      el = document.createElement('div')
      el.id = MODAL_ID
      var st = document.createElement('style')
      st.textContent = CSS
      el.appendChild(st)
      var body = document.createElement('div')
      body.className = 'zlm-host'
      body.style.cssText = 'width:100%;height:100%;display:flex'
      el.appendChild(body)
      bindEvents(el)
      document.documentElement.appendChild(el)
    }
    return el
  }

  function render() {
    if (!state.open) return
    var el = ensureModalEl()
    var host = el.querySelector('.zlm-host')
    if (!host) return
    // Preserve active input focus/caret if user is editing left form
    var active = document.activeElement
    var activeField = active && el.contains(active) && active.getAttribute ? active.getAttribute('data-zlm-f') : null
    var selStart = null, selEnd = null
    if (activeField) {
      try { selStart = active.selectionStart; selEnd = active.selectionEnd } catch (e) {}
    }
    host.innerHTML = renderHtml()
    if (activeField) {
      var nextIn = host.querySelector('[data-zlm-f="' + activeField + '"]')
      if (nextIn) {
        nextIn.focus()
        if (selStart != null) {
          try { nextIn.setSelectionRange(selStart, selEnd != null ? selEnd : selStart) } catch (e) {}
        }
      }
    }
  }

  function bindEvents(el) {
    el.addEventListener('mouseover', function (e) {
      var target = e.target && e.target.closest && e.target.closest('[data-zlm-hover="1"]')
      if (!target) return
      if (target !== hoverActiveEl) showHoverZoom(target, e)
    })

    el.addEventListener('mousemove', function (e) {
      if (hoverActiveEl) positionHoverZoom(e.clientX, e.clientY)
    })

    el.addEventListener('mouseout', function (e) {
      if (!hoverActiveEl) return
      var fromTarget = e.target && e.target.closest && e.target.closest('[data-zlm-hover="1"]')
      if (!fromTarget) return
      var nextTarget = e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('[data-zlm-hover="1"]')
      if (nextTarget !== hoverActiveEl) hideHoverZoom()
    })

    el.addEventListener('mouseleave', function () {
      hideHoverZoom()
    })

    el.addEventListener('click', function (e) {
      if (e.target === el) { close(); return }
      if (state.feedbackOpen && !(e.target && e.target.closest && e.target.closest('.zlm-fb-wrap'))) {
        state.feedbackOpen = false
        var pop = el.querySelector('.zlm-fb-pop')
        if (pop) pop.classList.remove('open')
      }
      var stopEl = e.target && e.target.closest && e.target.closest('[data-zlm-stop]')
      if (stopEl) { e.stopPropagation(); return }
      var actEl = e.target && e.target.closest && e.target.closest('[data-zlm-act]')
      if (!actEl) return
      var act = actEl.getAttribute('data-zlm-act')
      if (act === 'close') { close(); return }
      if (act === 'toggle-fb') {
        e.stopPropagation()
        state.feedbackOpen = !state.feedbackOpen
        var popEl = el.querySelector('.zlm-fb-pop')
        if (popEl) popEl.classList.toggle('open', state.feedbackOpen)
        return
      }
      if (act === 'refetch-ozon-dims') {
        loadOzonDims(true)
        return
      }
      if (act === 'use-ozon-dims') {
        applyOzonDims()
        return
      }
      if (act === 'zoom') {
        e.stopPropagation()
        showZoom(actEl.getAttribute('data-zoom-src'))
        return
      }
      if (act === 'research') { runImageSearch(); return }
      if (act === 'manual1688') {
        var img = safeHttpUrl((state.ozon && (state.ozon.imageUrl || (state.ozon.images && state.ozon.images[0]))) || '')
        var u = img
          ? 'https://s.1688.com/youyuan/index.htm?tab=imageSearch&imageAddress=' + encodeURIComponent(img)
          : 'https://s.1688.com/youyuan/index.htm?tab=imageSpace'
        window.open(u, '_blank', 'noopener,noreferrer')
        return
      }
      if (act === 'parse-url') {
        var nextUrl = safeHttpUrl(state.picked.sourceUrl)
        var nextOffer = extractOfferId(nextUrl, '')
        if ((nextOffer && nextOffer !== state.picked.offerId) || (state.lastParsedUrl && nextUrl !== state.lastParsedUrl)) {
          state.picked.offerId = nextOffer
          state.picked.title = ''
          state.picked.priceCny = ''
          state.picked.freightCny = ''
          state.picked.shipFrom = ''
          state.picked.weightG = ''
          state.picked.lengthCm = ''
          state.picked.widthCm = ''
          state.picked.heightCm = ''
          state.picked.specName = ''
          state.picked.specImage = ''
          state.autoSnap.usedOzonDims = false
        }
        state.lastParsedUrl = nextUrl
        fetchSourceDetail(nextUrl, nextOffer)
        return
      }
      if (act === 'pick-spec') {
        selectSpec(Number(actEl.getAttribute('data-sidx')))
        return
      }
      if (act === 'pick-cand') {
        e.stopPropagation()
        var offer = actEl.getAttribute('data-offer') || ''
        var url = actEl.getAttribute('data-url') || ''
        var hit = state.candidates.find(function (c) {
          return (offer && c.offerId === offer) || (url && c.url === url)
        })
        if (hit) selectCandidate(hit)
        return
      }
      if (act === 'apply') { confirmApply(); return }
    })

    el.addEventListener('change', function (e) {
      var t = e.target
      if (!t || !t.getAttribute) return
      if (t.hasAttribute('data-zlm-sort')) {
        state.sortBy = t.value || 'match_desc'
        render()
        return
      }
      if (t.hasAttribute('data-zlm-high')) {
        state.onlyHighMatch = !!t.checked
        render()
        return
      }
    })

    el.addEventListener('input', function (e) {
      var t = e.target
      if (!t || !t.getAttribute) return
      var fk = t.getAttribute('data-zlm-f')
      if (!fk) return
      state.picked[fk] = t.value
      if (fk === 'weightG' || fk === 'lengthCm' || fk === 'widthCm' || fk === 'heightCm') {
        var slot = el.querySelector('.zlm-dims-cmp-slot')
        if (slot) slot.innerHTML = renderDimsCompareHtml()
      }
      // 只更新成本比提示与状态，不重绘整块以免打断输入
      var cny = ozonCnyRefVal()
      var totalCost = (num(state.picked.priceCny) || 0) + (num(state.picked.freightCny) || 0)
      var costPct = (totalCost > 0 && cny > 0) ? Math.round((totalCost / cny) * 100) : null
      var hd = el.querySelector('.zlm-left .zlm-card:last-child .zlm-card-hd span:last-child')
      if (hd && hd.textContent.indexOf('成本') !== -1 && costPct != null) {
        hd.textContent = '成本占售价 ' + costPct + '%' + (costPct > 48 ? '（偏高）' : '（健康）')
        hd.style.color = costPct > 48 ? '#dc2626' : '#16a34a'
      }
      var floorSlot = el.querySelector('.zlm-floor-alert-slot')
      if (floorSlot) floorSlot.innerHTML = renderDualFloorAlertHtml()
    })
  }

  function onKeyDown(e) {
    if (!state.open) return
    if (e.key === 'Escape') {
      var z = document.getElementById(ZOOM_ID)
      if (z) { z.remove(); return }
      close()
    }
  }

  function open(opts) {
    opts = opts || {}
    state.session += 1
    state.open = true
    state.ozon = opts.ozon || {}
    state.ozonDims = normalizeOzonDims(state.ozon)
    state.ozonDimsLoading = false
    state.ozonDimsError = ''
    state.unifiedScore = opts.unifiedScore || null
    var init = opts.initialSource || {}
    var ozCny = ozonCnyRefVal() || 0
    state.candidates = Array.isArray(init.candidates)
      ? init.candidates.map(function (c, i) { return normalizeCandidate(c, i, ozCny) })
      : []
    state.sortBy = init.sortPolicy || 'match_desc'
    state.onlyHighMatch = false
    state.searching = false
    state.searchError = ''
    state.detailLoading = false
    state.detailError = ''
    state.detailTitle = ''
    state.detailSource = null
    state.scoringMeta = null
    state.detailSubjectColorCn = ''
    state.detailBackgroundRemoved = false
    state.recommendedSpec = null
    state.specs = Array.isArray(init.specs) ? init.specs.map(function (s) { return normalizeSpecItem(s, init.specImage) }) : []
    state.selectedSpecIdx = -1
    state.autoSnap = defaultAutoSnap()
    if (state.candidates.length) {
      state.autoSnap.autoOfferId = state.candidates[0].offerId || ''
      state.autoSnap.autoCandScore = state.candidates[0].matchScore
    }
    state.feedbackOpen = false
    state.saving = false
    state.statusMsg = ''
    state.statusKind = ''
    state.onApply = typeof opts.onApply === 'function' ? opts.onApply : null
    state.onSaved = typeof opts.onSaved === 'function' ? opts.onSaved : null

    state.lastParsedUrl = safeHttpUrl(init.purchaseUrl || '')
    state.picked = {
      sourceUrl: String(init.purchaseUrl || ''),
      offerId: extractOfferId(init.purchaseUrl || '', ''),
      title: String(init.title || ''),
      priceCny: init.purchasePriceCny != null && init.purchasePriceCny !== '' ? String(init.purchasePriceCny) : '',
      freightCny: init.freightCny != null && init.freightCny !== '' ? String(init.freightCny) : '',
      shipFrom: String(init.shipFrom || ''),
      weightG: init.weightG != null && init.weightG !== '' ? String(init.weightG) : '',
      lengthCm: init.lengthCm != null && init.lengthCm !== '' ? String(init.lengthCm) : '',
      widthCm: init.widthCm != null && init.widthCm !== '' ? String(init.widthCm) : '',
      heightCm: init.heightCm != null && init.heightCm !== '' ? String(init.heightCm) : '',
      specName: String(init.specName || ''),
      specImage: safeHttpUrl(init.specImage || ''),
      matchScore: null,
      visualScore: null,
      verdict: '',
      modelVersion: MODEL_VERSION,
    }

    document.addEventListener('keydown', onKeyDown, true)
    render()

    loadFeedbackStats()
    if (state.ozon && state.ozon.sku) {
      loadOzonDims(false)
    }

    // 打开弹窗即自动调用以图搜品（若当前无候选，或明确需要搜图）
    if (!state.candidates.length || opts.autoSearch !== false) {
      if (!state.candidates.length) {
        runImageSearch()
      }
    }
  }

  function close() {
    state.open = false
    state.session += 1
    document.removeEventListener('keydown', onKeyDown, true)
    hideHoverZoom()
    var hv = document.getElementById(HOVER_ID)
    if (hv) hv.remove()
    var z = document.getElementById(ZOOM_ID)
    if (z) z.remove()
    var el = document.getElementById(MODAL_ID)
    if (el) el.remove()
  }

  var api = {
    open: open,
    close: close,
    isOpen: function () { return !!state.open },
    getState: function () { return state },
  }

  global.__ZL_IMG_SOURCE_MODAL__ = api
  if (typeof module !== 'undefined' && module.exports) module.exports = api
})(typeof window !== 'undefined' ? window : globalThis)

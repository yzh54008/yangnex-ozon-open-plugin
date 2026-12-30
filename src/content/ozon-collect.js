/**
 * ozon-collect.js — OZON 商品页挂载金核半自动跟卖
 *
 * 覆盖：
 *   · www.ozon.ru  前台商品详情页（计算器 + 商品数据卡）
 *   · www.ozon.ru  搜索/列表页（由 ozon-list-cards.js 挂小卡，本文件只做协调）
 *   · seller.ozon.ru 卖家后台商品页
 *
 * 采集：entrypoint-api widgetStates（件重尺/标题/价格/主图/类目），不再把重量尺寸写死为 null。
 * 开源版：只挂载面板看数据/算利润，无上架提交。
 */
;(function () {
  'use strict'
  if (window.__zlOzonCollectInjected) return
  window.__zlOzonCollectInjected = true

  var HOST = location.hostname || ''
  var IS_SELLER = /(^|\.)seller\.ozon\.ru$/.test(HOST) || /(^|\.)seller\.ozonru\.cn$/.test(HOST) || /(^|\.)seller\.lotmi-market\.com$/.test(HOST) || /(^|\.)seller\.lotmi\.cn$/.test(HOST)
  var IS_FRONT = !IS_SELLER && /(^|\.)ozon\.ru$/.test(HOST)
  var BTN_ID = '__zl-ozon-collect-btn'
  var BADGE_ID = '__zl-badge'
  var lastSku = ''

  function core() { return window.__zlOzonCore }

  function isProductPage() {
    var p = location.pathname || ''
    if (IS_SELLER) {
      return /\/app\/(?:products?|product-editor)\/[^/?#]+/.test(p) || /\/app\/product\/[^/?#]+/.test(p)
    }
    if (IS_FRONT) {
      if (core() && core().isProductPage) return !!core().isProductPage(p)
      return /\/product\//.test(p) && /\d{6,}/.test(p)
    }
    return false
  }

  function badge(text, color, timeout) {
    color = color || '#1f883d'
    timeout = timeout == null ? 5000 : timeout
    var el = document.getElementById(BADGE_ID)
    if (!el) {
      el = document.createElement('div')
      el.id = BADGE_ID
      el.style.cssText = [
        'position:fixed', 'top:14px', 'right:14px', 'z-index:2147483647',
        'padding:8px 14px', 'border-radius:8px',
        'font:13px/1.4 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif',
        'color:#fff', 'box-shadow:0 4px 16px rgba(0,0,0,.28)',
        'max-width:340px', 'word-break:break-all', 'transition:opacity .3s',
      ].join(';')
      document.body.appendChild(el)
    }
    el.textContent = 'YangNex · ' + text
    el.style.background = color
    el.style.opacity = '1'
    if (timeout) {
      clearTimeout(el.__t)
      el.__t = setTimeout(function () { el.style.opacity = '0' }, timeout)
    }
  }

  function extractSkuDom() {
    if (core()) {
      var s = core().extractSkuFromUrl(location.href)
      if (s) return s
    }
    var p = location.pathname || ''
    var m = p.match(/(\d{6,})\/?$/)
    if (m) return m[1]
    if (IS_SELLER) {
      var id = p.match(/\/app\/(?:products?|product-editor|product)\/([^/?#]+)/)
      if (id) return 'seller:' + id[1]
    }
    return ''
  }

  function extractTitleDom() {
    var og = document.querySelector('meta[property="og:title"]')
    var h1 = document.querySelector('h1')
    var raw = (og && og.content) || (h1 && h1.textContent) || document.title || ''
    return core() ? core().cleanTitle(raw) : String(raw || '').trim()
  }

  function extractImageDom() {
    var og = document.querySelector('meta[property="og:image"]')
    return (og && og.content) || ''
  }

  function extractPriceDom() {
    var el = document.querySelector('meta[itemprop="price"], meta[property="product:price:amount"]')
    var n = el && (el.getAttribute('content') || el.content)
    if (core()) return core().num(n)
    var x = parseFloat(n)
    return isFinite(x) ? x : null
  }

  function extractCategoryDom() {
    try {
      var nodes = document.querySelectorAll('script[type="application/ld+json"]')
      for (var i = 0; i < nodes.length; i++) {
        var data = JSON.parse(nodes[i].textContent || 'null')
        var list = Array.isArray(data) ? data : [data]
        for (var j = 0; j < list.length; j++) {
          var it = list[j]
          if (!it) continue
          if (it['@type'] === 'BreadcrumbList' && Array.isArray(it.itemListElement)) {
            var last = it.itemListElement[it.itemListElement.length - 1]
            var name = last && (last.name || (last.item && last.item.name))
            if (name) return String(name)
          }
        }
      }
    } catch (e) { /* ignore */ }
    var crumbs = document.querySelectorAll('[data-widget="breadCrumbs"] a, nav[aria-label] a')
    if (crumbs.length) return (crumbs[crumbs.length - 1].textContent || '').trim()
    return ''
  }

  async function collectItem() {
    var sku = extractSkuDom()
    if (!sku) {
      badge('未识别到 SKU，请确认当前是商品页', '#b91c1c', 5000)
      return null
    }
    var item = {
      sourceId: sku,
      sku: sku,
      title: extractTitleDom(),
      price: extractPriceDom(),
      weightG: null,
      volumeCm3: null,
      lengthCm: null,
      widthCm: null,
      heightCm: null,
      images: extractImageDom() ? [extractImageDom()] : [],
      url: location.href,
      extra: {},
    }
    if (IS_FRONT && core() && core().collectFromPage) {
      try {
        var rich = await core().collectFromPage({ url: location.href })
        if (rich) {
          item.title = rich.title || item.title
          item.originalTitle = rich.originalTitle || item.title
          item.description = rich.description || ''
          item.originalTags = Array.isArray(rich.originalTags) ? rich.originalTags : []
          item.hasVideo = !!rich.hasVideo
          item.videoUrls = Array.isArray(rich.videoUrls) ? rich.videoUrls : []
          item.price = rich.price != null ? rich.price : item.price
          if (rich.priceCny != null) item.priceCny = rich.priceCny
          if (rich.priceRub != null) item.priceRub = rich.priceRub
          if (rich.greenCny != null) item.greenCny = rich.greenCny
          if (rich.grayCny != null) item.grayCny = rich.grayCny
          if (rich.blackCny != null) item.blackCny = rich.blackCny
          if (rich.backendCny != null) item.backendCny = rich.backendCny
          if (rich.backendBranch) item.backendBranch = rich.backendBranch
          if (rich.backendFormula) item.backendFormula = rich.backendFormula
          if (rich.originalCny != null) item.originalCny = rich.originalCny
          if (rich.priceMode) item.priceMode = rich.priceMode
          item.images = (rich.images && rich.images.length) ? rich.images : item.images
          item.weightG = rich.weightG
          item.lengthCm = rich.lengthCm
          item.widthCm = rich.widthCm
          item.heightCm = rich.heightCm
          item.volumeCm3 = rich.volumeCm3
          item.category = rich.category
          item.categoryId = rich.categoryId
          item.breadcrumbs = rich.breadcrumbs
          item.brand = rich.brand
          item.seller = rich.seller
          item.characteristics = rich.characteristics
          item.sku = rich.sku || item.sku
          item.sourceId = item.sku
          if (rich.category) item.extra['类目'] = rich.category
          if (rich.seller) item.extra['卖家'] = rich.seller
          if (rich.brand) item.extra['品牌'] = rich.brand
        }
      } catch (e) {
        badge('页面接口解析部分失败，已回退 DOM：' + String(e && e.message || e), '#b45309', 4000)
      }
    } else {
      var cat = extractCategoryDom()
      if (cat) { item.category = cat; item.extra['类目'] = cat }
    }
    if (IS_SELLER && String(item.sku).indexOf('seller:') === 0) {
      item.extra['备注'] = '页面未显示 OZON 商城 SKU，当前为卖家商品 ID，请核对/补正'
    }
    return item
  }

  function stubItem() {
    var sku = extractSkuDom()
    if (!sku) return null
    var img = extractImageDom()
    var item = {
      sourceId: sku,
      sku: sku,
      title: extractTitleDom(),
      price: extractPriceDom(),
      weightG: null,
      volumeCm3: null,
      lengthCm: null,
      widthCm: null,
      heightCm: null,
      images: img ? [img] : [],
      url: location.href,
      category: extractCategoryDom(),
      extra: {},
    }
    if (IS_FRONT && core() && core().extractPdpPricesFromDom) {
      try {
        var domP = core().extractPdpPricesFromDom(document)
        if (domP) applyPriceFields(item, domP)
      } catch (eDomP) { /* ignore */ }
    }
    return item
  }

  function applyPriceFields(target, p) {
    if (!target || !p) return target
    if (p.priceCny != null) { target.price = p.priceCny; target.priceCny = p.priceCny }
    if (p.priceRub != null) target.priceRub = p.priceRub
    target.greenCny = p.greenCny != null ? p.greenCny : null
    target.grayCny = p.grayCny != null ? p.grayCny : null
    target.blackCny = p.blackCny != null ? p.blackCny : null
    target.backendCny = p.backendCny != null ? p.backendCny : null
    target.backendBranch = p.backendBranch || ''
    target.backendFormula = p.backendFormula || ''
    if (p.originalCny != null) target.originalCny = p.originalCny
    if (p.mode) target.priceMode = p.mode
    else if (p.priceMode) target.priceMode = p.priceMode
    return target
  }

  async function doCollect(openPanel) {
    if (openPanel == null) openPanel = true
    var stub = stubItem()
    if (!stub) {
      badge('未识别到 SKU，请确认当前是商品页', '#b91c1c', 5000)
      return
    }
    // 先用 DOM 信息立刻打开面板，并同步启动截流+营销（earlyAnalytics），不干等 entrypoint 接口完成
    if (window.__zlJinhePdpApi && window.__zlJinhePdpApi.mount) {
      try {
        await window.__zlJinhePdpApi.mount(stub, { open: openPanel, reset: stub.sku !== lastSku, skipAnalytics: true, earlyAnalytics: true, skipSource: true })
        lastSku = stub.sku
      } catch (e) {
        badge('面板打开失败：' + String(e && e.message || e), '#b91c1c', 5000)
      }
    } else {
      try {
        badge('面板未就绪，请刷新页面重试', '#b91c1c', 5000)
      } catch (e) {
        badge('面板未就绪，请刷新页面重试', '#b91c1c', 5000)
      }
    }
    var item = await collectItem()
    if (!item) return
    if (window.__zlJinhePdpApi && window.__zlJinhePdpApi.mount) {
      try {
        await window.__zlJinhePdpApi.mount(item, { open: openPanel, reset: false })
        lastSku = item.sku
      } catch (e) { /* 已有面板，富化失败不打断 */ }
    }
  }

  function ensureButton() {
    var old = document.getElementById(BTN_ID)
    if (!isProductPage()) {
      if (old) old.remove()
      return
    }
    // 2026-12-04：前台详情页统一只保留右上角圆形「金核」悬浮球，避免左下角/底部按钮重复遮挡页面
    if (IS_FRONT && window.__zlJinhePdpPanel) {
      if (old) old.remove()
      return
    }
    if (old) return
    var btn = document.createElement('button')
    btn.id = BTN_ID
    btn.type = 'button'
    btn.textContent = 'YangNex · 计算/跟卖'
    btn.style.cssText = [
      'position:fixed',
      'left:16px',
      'bottom:24px',
      'z-index:2147483646',
      'background:#005bff', 'color:#fff', 'border:none', 'border-radius:22px',
      'padding:10px 16px', 'font:13px/1 "Microsoft YaHei",sans-serif',
      'cursor:pointer', 'box-shadow:0 6px 18px rgba(0,91,255,.35)',
    ].join(';')
    btn.addEventListener('click', function () { doCollect(true) });
    var host = document.body || document.documentElement;
    host.appendChild(btn);
  }

  function syncButton() {
    ensureButton()
    if (IS_FRONT && isProductPage()) {
      var sku = extractSkuDom()
      if (sku && sku !== lastSku) {
        doCollect(true)
      }
    }
  }

  // 2026-12-21：面板顶部「刷新」默认仅刷新前台价格（绿/灰/黑标）并推算后台售价，
  // 绝不重新触发卖家后台截流（截流走独立的「截流」按钮）。
  window.__zlJinheCollectApi = {
    async refresh(opts) {
      opts = opts || {}
      var stub = stubItem()
      if (!stub) return { ok: false, reason: '当前页面未识别到商品 SKU' }
      var mount = (window.__zlJinhePdpApi && window.__zlJinhePdpApi.mount)
      var priceOnly = opts.priceOnly !== false && !opts.forceAnalytics
      if (priceOnly) {
        var curRate = null
        try {
          var st = window.__zlJinhePdpApi && window.__zlJinhePdpApi.getState && window.__zlJinhePdpApi.getState()
          if (st && st.rate > 0) curRate = st.rate
        } catch (eRate) { /* ignore */ }
        var pInfo = null
        if (IS_FRONT && core() && core().extractPdpPricesFromDom) {
          try { pInfo = core().extractPdpPricesFromDom(document, curRate) } catch (eDom) { pInfo = null }
        }
        if ((!pInfo || pInfo.backendCny == null) && IS_FRONT && core() && core().fetchPageJson && core().productPathFromUrl && core().pickPdpPriceState) {
          try {
            var json = await core().fetchPageJson(core().productPathFromUrl(location.href), { timeoutMs: 6000 })
            var apiP = core().pickPdpPriceState(core().parseWidgetComponents(json || {}), curRate)
            if (apiP && (apiP.backendCny != null || apiP.priceCny != null)) {
              pInfo = (apiP.backendCny != null || !pInfo) ? apiP : pInfo
            }
          } catch (eApi) { /* 保留 DOM 读到的部分字段 */ }
        }
        if (!pInfo || (pInfo.backendCny == null && pInfo.priceCny == null && pInfo.greenCny == null && pInfo.grayCny == null && pInfo.blackCny == null)) {
          return { ok: false, reason: '当前页面未读到可用的绿标/灰标或黑标价格', priceOnly: true }
        }
        var existing = null
        try {
          var st2 = window.__zlJinhePdpApi && window.__zlJinhePdpApi.getState && window.__zlJinhePdpApi.getState()
          if (st2 && st2.item && String(st2.item.sku || st2.item.sourceId || '') === String(stub.sku)) existing = st2.item
        } catch (eEx) { /* ignore */ }
        var updatedItem = Object.assign({}, existing || stub)
        applyPriceFields(updatedItem, pInfo)
        if (mount) {
          try {
            await mount(updatedItem, {
              open: false,
              reset: false,
              skipAnalytics: true,
              skipSource: true,
              recalcSell: true,
              forceSell: opts.forceSell !== false,
            })
            lastSku = updatedItem.sku
          } catch (e) {}
        }
        return { ok: true, item: updatedItem, priceOnly: true }
      }
      // 显式要求全量重采时（priceOnly: false）才走原有并行采集 + 截流通道
      var pCollect = collectItem().catch(function () { return null })
      var pAnalytics = mount
        ? Promise.resolve(mount(stub, { open: false, reset: false, forceAnalytics: !!opts.forceAnalytics, skipSource: true })).catch(function () {})
        : Promise.resolve()
      var pair = await Promise.all([pCollect, pAnalytics])
      var item = pair[0]
      if (!item) return { ok: false, reason: '采集接口没有返回数据，请稍后重试' }
      if (mount) {
        try {
          await mount(item, { open: false, reset: false, skipAnalytics: true, recalcSell: true })
          lastSku = item.sku
        } catch (e) {}
      }
      return { ok: true, item: item }
    },
    isReady: function () {
      try { return !!stubItem() } catch (e) { return false }
    },
  }

  function boot() {
    try {
      syncButton()
      setInterval(function () { try { syncButton() } catch (e) { /* keep alive */ } }, 1500)
    } catch (e) {
      try { badge('YangNex 初始化失败：' + String(e && e.message || e), '#b91c1c', 8000) } catch (e2) {}
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot)
  } else {
    boot()
  }

  if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.onMessage) {
    chrome.runtime.onMessage.addListener(function (msg) {
      if (msg && msg.type === 'zl-status') {
        badge(msg.message, msg.kind === 'error' ? '#b91c1c' : '#1f883d', 4000)
      }
    })
  }
})()

/**
 * OZON 卖家后台 content script
 *
 * 职责：
 *   响应前台的跨 Tab 请求，携带卖家登录态调用 what_to_sell / search（只读）
 *   开源版：不导出 cookie、不创建草稿/上架、不上报
 *      （与毛子 ERP 相同路径：/api/site/seller-analytics/what_to_sell/data/v3）
 */
;(function () {
  if (window.__zlOzonSellerInjected) return
  window.__zlOzonSellerInjected = true


  const BADGE_ID = '__zl-badge'

  function badge(text, color = '#1f883d', timeout = 5000) {
    let el = document.getElementById(BADGE_ID)
    if (!el) {
      el = document.createElement('div')
      el.id = BADGE_ID
      el.style.cssText = [
        'position:fixed',
        'top:14px',
        'right:14px',
        'z-index:2147483647',
        'padding:8px 14px',
        'border-radius:8px',
        'font:13px/1.4 -apple-system,"Segoe UI","Microsoft YaHei",sans-serif',
        'color:#fff',
        'box-shadow:0 4px 16px rgba(0,0,0,.28)',
        'max-width:340px',
        'word-break:break-all',
      ].join(';')
      document.body.appendChild(el)
    }
    el.textContent = `YangNex · ${text}`
    el.style.background = color
    el.style.opacity = '1'
    if (timeout) {
      clearTimeout(el.__t)
      el.__t = setTimeout(() => {
        el.style.opacity = '0'
      }, timeout)
    }
  }

  function cookieValue(name) {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/[.$?*|{}()[\]\\/+^]/g, '\\$&') + '=([^;]*)'))
    return m ? decodeURIComponent(m[1]) : ''
  }

  function isCompanyId(v) {
    var s = String(v || '').trim()
    return /^\d{4,12}$/.test(s) ? s : ''
  }

  var companyIdSource = ''

  function companyIdFromStorage() {
    var keys = ['ozon_company_id', 'ozon_company_id_cn', 'sc_company_id', 'company_id', 'companyId', 'seller_id', 'sellerId']
    try {
      for (var i = 0; i < keys.length; i++) {
        var a = isCompanyId(localStorage.getItem(keys[i]))
        if (a) return { id: a, source: 'localStorage.' + keys[i] }
        var b = isCompanyId(sessionStorage.getItem(keys[i]))
        if (b) return { id: b, source: 'sessionStorage.' + keys[i] }
      }
    } catch (e) { /* ignore */ }
    return null
  }

  function companyIdFromDom() {
    var text = ''
    try { text = (document.body && document.body.innerText) || '' } catch (e) { text = '' }
    var patterns = [
      /Seller ID\s*[:：]?\s*(\d{4,12})/i,
      /SellerID\s*[:：]?\s*(\d{4,12})/i,
      /公司\s*ID\s*[:：]?\s*(\d{4,12})/,
      /ID компании\s*[:：]?\s*(\d{4,12})/i,
    ]
    for (var i = 0; i < patterns.length; i++) {
      var m = text.match(patterns[i])
      if (m && isCompanyId(m[1])) return { id: m[1], source: 'dom:' + patterns[i].source }
    }
    var scripts = document.querySelectorAll('script')
    for (var j = 0; j < scripts.length; j++) {
      var s = scripts[j].textContent || ''
      if (!s || s.length > 800000) continue
      var m2 = s.match(/"companyId"\s*:\s*"?(\d{4,12})"?/)
        || s.match(/"company_id"\s*:\s*"?(\d{4,12})"?/)
        || s.match(/sc_company_id["'\s:=]+(\d{4,12})/)
      if (m2 && isCompanyId(m2[1])) return { id: m2[1], source: 'script-json' }
    }
    try {
      var html = document.documentElement ? document.documentElement.innerHTML : ''
      var m3 = html.match(/Seller ID\s*[:：]?\s*(\d{4,12})/i)
        || html.match(/"companyId"\s*:\s*"?(\d{4,12})"?/)
        || html.match(/"company_id"\s*:\s*"?(\d{4,12})"?/)
      if (m3 && isCompanyId(m3[1])) return { id: m3[1], source: 'dom-html' }
    } catch (e2) { /* ignore */ }
    return null
  }

  function resolveCompany() {
    var cid = isCompanyId(cookieValue('sc_company_id'))
    if (cid) return { id: cid, source: 'cookie.sc_company_id' }
    cid = isCompanyId(cookieValue('contentId'))
    if (cid) return { id: cid, source: 'cookie.contentId' }
    var st = companyIdFromStorage()
    if (st) return st
    var dom = companyIdFromDom()
    if (dom) return dom
    return { id: '', source: '' }
  }

  function companyId() {
    var got = resolveCompany()
    companyIdSource = got.source || ''
    if (got.id) {
      try {
        localStorage.setItem(/ozonru\.cn$/i.test(location.hostname) ? 'ozon_company_id_cn' : 'ozon_company_id', got.id)
      } catch (e) { /* ignore */ }
    }
    return got.id
  }

  async function sellerApi(msg) {
    const origin = location.origin
    const sku = String(msg.sku || '')
    const apiType = msg.apiType || 'sales'
    if (location.href.includes('__rr') || /\/(?:signin|registration)\b/i.test(location.pathname || '')) {
      return { success: false, error: 'LOGIN_REQUIRED', status: 401, message: '卖家后台当前处于登录/验证页，请先完成登录', sku: sku, requestId: msg.requestId }
    }
    const cid = String(msg.companyId || companyId() || '')
    if (!cid) {
      return { success: false, error: 'NO_COMPANY_ID', message: '获取 Ozon 公司 ID 失败，请确认已登录卖家后台', sku: sku, requestId: msg.requestId }
    }
    try {
      localStorage.setItem(/ozonru\.cn$/i.test(location.hostname) ? 'ozon_company_id_cn' : 'ozon_company_id', cid)
    } catch { /* ignore */ }

    let url
    let body
    let lang = 'zh-Hans'
    if (apiType === 'variant') {
      url = origin + '/api/v1/search-variant-model'
      body = { name: sku, limit: '50' }
      lang = 'RU'
    } else if (apiType === 'search-sku-base') {
      url = origin + '/api/v1/search'
      body = {
        company_id: cid,
        need_total: true,
        filter: { children_nodes: { children_nodes: [{ input_leaf: { sku: { values: [sku] } } }], operator: 'AND' } },
        pagination: { limit: '50' },
        is_copy_allowed: false,
      }
      lang = 'RU'
    } else {
      url = origin + '/api/site/seller-analytics/what_to_sell/data/v3'
      body = {
        limit: '50',
        offset: '0',
        filter: { stock: 'any_stock', period: 'monthly', categories: [], sku: sku },
        sort: { key: 'sum_gmv_desc' },
      }
      lang = 'zh-Hans'
    }

    const timeoutMs = Math.max(2000, Math.min(25000, Number(msg.timeoutMs) || 7000))
    const ctrl = typeof AbortController === 'function' ? new AbortController() : null
    const timer = ctrl ? setTimeout(function () { try { ctrl.abort() } catch {} }, timeoutMs) : null
    try {
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-o3-company-id': cid,
          'x-o3-language': lang,
        },
        body: JSON.stringify(body),
        credentials: 'include',
        ...(ctrl ? { signal: ctrl.signal } : {}),
      })
      const text = await resp.text()
      let data = null
      try { data = text ? JSON.parse(text) : null } catch { data = text }
      if (!resp.ok) {
        if (resp.status === 401 || resp.status === 403) {
          try {
            localStorage.removeItem('ozon_company_id')
            localStorage.removeItem('ozon_company_id_cn')
          } catch { /* ignore */ }
        }
        return { success: false, error: 'HTTP ' + resp.status, status: resp.status, data: data, sku: sku, requestId: msg.requestId }
      }
      return { success: true, data: data, sku: sku, requestId: msg.requestId, companyId: cid }
    } catch (e) {
      if (ctrl && ctrl.signal && ctrl.signal.aborted) {
        return { success: false, error: 'REQUEST_TIMEOUT', status: 0, message: '卖家后台请求超时', sku: sku, requestId: msg.requestId }
      }
      return { success: false, error: e instanceof Error ? e.message : '请求失败', sku: sku, requestId: msg.requestId }
    } finally {
      if (timer) clearTimeout(timer)
    }
  }


  setTimeout(function () {
    var got = resolveCompany()
    if (got.id) {
      badge('已识别公司 ID ' + got.id + '（' + (got.source || 'unknown') + '）', '#1f883d', 8000)
    } else {
      badge('未读到公司 ID（已登录也可从账户菜单 Seller ID 识别，请刷新本页）', '#b45309', 8000)
    }
  }, 1200)

  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg?.type === 'zl-status') {
      badge(msg.message, msg.kind === 'error' ? '#b91c1c' : '#1f883d', 4000)
    }
    if (msg?.type === 'ZL_OZON_SELLER_API') {
      sellerApi(msg).then(sendResponse)
      return true
    }
    if (msg?.type === 'ZL_OZON_PING_SELLER' || msg?.type === 'ZL_OZON_RESOLVE_COMPANY') {
      var got = resolveCompany()
      companyIdSource = got.source || ''
      if (got.id) {
        try {
          localStorage.setItem(/ozonru\.cn$/i.test(location.hostname) ? 'ozon_company_id_cn' : 'ozon_company_id', got.id)
        } catch (e2) { /* ignore */ }
      }
      sendResponse({
        ok: !!got.id,
        origin: location.origin,
        companyId: got.id || '',
        companyIdSource: got.source || '',
        isChallenge: location.href.includes('__rr'),
      })
      return true
    }
  })
})()

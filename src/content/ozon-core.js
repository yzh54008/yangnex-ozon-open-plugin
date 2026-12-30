/**
 * ozon-core.js — 金核 OZON 采集/定价共享核（挂 window.__zlOzonCore）
 *
 * 取数口径对齐毛子 ERP 3.4.3：
 *   · 前台 widgetStates：entrypoint-api.bx/page/json/v2（first + pdpPage2column + aspectsNew）
 *   · 跟卖列表：/modal/otherOffersFromSellers → webSellerList-*
 *   · 卖家分析：seller.ozon.ru /api/site/seller-analytics/what_to_sell/data/v3
 *     （需卖家后台登录；由 background 跨 Tab 或 Cookie 转发）
 *   · 件重尺：特性名解析 + 单位启发式；what_to_sell 属性 9454/9455/9456(mm)、4497(g)
 *
 * 定价口径综合毛子公式 + 小熊计算器 + 金核业务规则：
 *   售价至少 3.5×（采购价+已知运费）；销售利润率底线 15%，采购成本利润率底线 33% / 目标 80%。
 */
;(function (global) {
  'use strict'
  if (global.__zlOzonCore) return

  // 市场汇率兜底：2026-12-01 CBR 写入金核 exchange_rate_cache 的 ₽/¥。
  // 有缓存/storage 时优先生效；尾程下限按当次汇率折算（毛子同口径）。
  var DEFAULT_RATE = 12.3651
  // 2026-12-10 口径收口：三档默认佣金与 fee-model/熊掌一致（≤1500→12% / ≤5000→14% / >5000→20%）
  var DEFAULT_TIERS = { lte1500: 12, lte5000: 14, gt5000: 20 }
  // 金核统一打分模型常量（与 packages/core/scoring-model.mjs 严格同口径）
  var SCORING_MODEL_VERSION = '2026-12-05.3'
  var DEFAULT_FX_RUB_PER_CNY = 12.5
  var ABNORMAL_PRICE_RUB = 300
  // 金核 ogl-service-fee 结算合同汇率（1¥=12.5₽），仅作对照，计算器默认跟市场汇率对齐毛子 1.21。
  var OGL_SETTLEMENT_RATE = 12.5
  var VOLUME_DIVISOR = 12000 // 官方 / 金核：L*W*H(cm) / 12000 = kg
  // 官方 OGL 六档（金核 freight_rules 与卖家手册 Extra Small 2.9+0.0247¥/g）
  var OGL_TIERS = [
    { code: 'ogl-extra-small', name: 'Extra Small', nameZh: '超级轻小件', minG: 1, maxG: 500, minRub: 1, maxRub: 1500, fixed: 2.9, perGram: 0.0247, volumetric: false },
    { code: 'ogl-small', name: 'Small', nameZh: '小件', minG: 1, maxG: 2000, minRub: 1501, maxRub: 7000, fixed: 15.48, perGram: 0.0242, volumetric: false },
    { code: 'ogl-premium-small', name: 'Premium Small', nameZh: '高客单小件', minG: 1, maxG: 5000, minRub: 7001, maxRub: 250000, fixed: 21.28, perGram: 0.0242, volumetric: false },
    { code: 'ogl-budget', name: 'Budget', nameZh: '低客单标准件', minG: 501, maxG: 35000, minRub: 1, maxRub: 1500, fixed: 22.25, perGram: 0.0164, volumetric: false },
    { code: 'ogl-big', name: 'Big', nameZh: '大件', minG: 2001, maxG: 35000, minRub: 1501, maxRub: 7000, fixed: 34.82, perGram: 0.0164, volumetric: true },
    { code: 'ogl-premium-big', name: 'Premium Big', nameZh: '高客单大件', minG: 5001, maxG: 35000, minRub: 7001, maxRub: 250000, fixed: 59.97, perGram: 0.0222, volumetric: true },
  ]
  var OGL = { name: 'OGL', baseCny: 2.9, perKgCny: 24.7, divisor: VOLUME_DIVISOR }
  // 尾程 = 电子接入服务费：货值×2%，单件 15–200₽（金核 ogl-service-fee / freight_rules.value_fee_*）
  var OGL_VALUE_FEE = { rate: 0.02, minRub: 15, maxRub: 200 }
  // 国际运输组织合同聘用服务：毛子 constants.ito_hire_rate。截图 16.01×rate=0.05 → 0.3%
  var ITO_HIRE_RATE = 0.003
  var STORAGE_KEYS = { rate: 'zl_ozon_cny_rub_rate', prefs: 'zl_ozon_profit_prefs' }

  function clean(v) {
    return String(v == null ? '' : v).replace(/\s+/g, ' ').replace(/\s+\|\s+OZON.*$/i, '').trim()
  }
  function cleanTitle(v) {
    return clean(v).replace(/\s+купить\s+на\s+OZON\b.*$/i, '').replace(/\s*\(\d{6,}\)\s*$/i, '').trim()
  }
  function firstDefined() {
    for (var i = 0; i < arguments.length; i++) {
      if (arguments[i] !== undefined && arguments[i] !== null && arguments[i] !== '') return arguments[i]
    }
    return undefined
  }
  function firstText() {
    var f = firstDefined.apply(null, arguments)
    return f === undefined ? '' : clean(f)
  }
  function num(v) {
    if (v == null || v === '') return null
    var m = String(v).replace(/\s/g, '').replace(',', '.').match(/-?\d+(?:\.\d+)?/)
    var n = m ? Number(m[0]) : NaN
    return isFinite(n) ? n : null
  }
  function pos(v) {
    var n = num(v)
    return n != null && n > 0 ? n : null
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  }
  function unique(arr) {
    var seen = {}, out = []
    ;(arr || []).forEach(function (x) { if (x && !seen[x]) { seen[x] = 1; out.push(x) } })
    return out
  }
  function parseJsonMaybe(value) {
    if (value && typeof value === 'object') return value
    if (typeof value !== 'string') return null
    var text = value.trim()
    if (!/^[{[]/.test(text)) return null
    try { return JSON.parse(text) } catch (e) { return null }
  }
  function walk(value, visitor, depth, maxDepth) {
    depth = depth || 0
    maxDepth = maxDepth || 20
    if (value == null || depth > maxDepth) return
    if (Array.isArray(value)) { value.forEach(function (item) { walk(item, visitor, depth + 1, maxDepth) }); return }
    if (typeof value !== 'object') return
    visitor(value)
    for (var k in value) {
      if (Object.prototype.hasOwnProperty.call(value, k)) walk(value[k], visitor, depth + 1, maxDepth)
    }
  }
  function extractSkuFromUrl(url) {
    var text = String(url || '')
    var dashed = text.match(/\/product\/[^/?#]*-(\d{6,})(?:[/?#]|$)/)
    if (dashed) return dashed[1]
    var direct = text.match(/\/product\/(\d{6,})(?:[/?#]|$)/)
    if (direct) return direct[1]
    var tail = text.match(/(\d{6,})\/?$/)
    return tail ? tail[1] : ''
  }
  function productPathFromUrl(url) {
    try {
      var parsed = new URL(String(url), location.href)
      var path = parsed.pathname
      return path.charAt(path.length - 1) === '/' ? path : path + '/'
    } catch (e) {
      var path = String(url || '').split(/[?#]/)[0]
      return path.charAt(path.length - 1) === '/' ? path : path + '/'
    }
  }
  function pageJsonUrl(pagePath) {
    var origin = (location && location.origin) || 'https://www.ozon.ru'
    return origin + '/api/entrypoint-api.bx/page/json/v2?url=' + encodeURIComponent(pagePath)
  }

  var KNOWN_COMPONENTS = [
    'webProductMainWidget', 'webProductHeading', 'webGallery', 'webPrice', 'webSale',
    'webAddToCart', 'webCurrentSeller', 'webReviewProductScore', 'breadCrumbs',
    'webShortCharacteristics', 'webDescription', 'webCharacteristics', 'webHashtags',
    'tagList', 'webMarketingLabels', 'webAspectsModal', 'webSellerList',
  ]

  function componentNameOf(node) {
    var candidates = [node.component, node.componentName, node.widgetName, node.widget, node.name, node.type]
      .map(function (v) { return typeof v === 'string' ? v.trim() : '' })
      .filter(Boolean)
    for (var i = 0; i < candidates.length; i++) {
      if (KNOWN_COMPONENTS.indexOf(candidates[i]) >= 0) return candidates[i]
    }
    for (var j = 0; j < candidates.length; j++) {
      var c2 = candidates[j]
      if (/^web[A-Z]/.test(c2) || c2 === 'breadCrumbs' || c2 === 'tagList') return c2
    }
    return ''
  }

  function parseWidgetComponents(response) {
    var byStateId = {}, states = {}, statesByName = {}
    walk(response && response.layout, function (node) {
      var name = componentNameOf(node)
      var stateId = node.stateId || node.state_id || node.widgetStateId || node.widget_state_id || ''
      if (name && stateId) byStateId[stateId] = name
    })
    ;(function collectStates(value, depth) {
      depth = depth || 0
      if (value == null || depth > 12) return
      if (Array.isArray(value)) { value.forEach(function (item) { collectStates(item, depth + 1) }); return }
      if (typeof value !== 'object') return
      for (var key in value) {
        if (!Object.prototype.hasOwnProperty.call(value, key)) continue
        var child = value[key]
        if (key === 'widgetStates' && child && typeof child === 'object' && !Array.isArray(child)) {
          for (var stateId in child) {
            if (!Object.prototype.hasOwnProperty.call(child, stateId)) continue
            var parsed = parseJsonMaybe(child[stateId])
            if (parsed == null) continue
            var name = byStateId[stateId] || ''
            var baseSeg = String(stateId).split('-')[0]
            if (!name && KNOWN_COMPONENTS.indexOf(baseSeg) >= 0) name = baseSeg
            if (!name) {
              for (var i = 0; i < KNOWN_COMPONENTS.length; i++) {
                var kc = KNOWN_COMPONENTS[i]
                if (stateId === kc || stateId.indexOf(kc + '-') === 0) { name = kc; break }
              }
            }
            if (!name) name = baseSeg
            states[stateId] = parsed
            ;(statesByName[name] = statesByName[name] || []).push(parsed)
          }
        } else if (child && typeof child === 'object') {
          collectStates(child, depth + 1)
        }
      }
    })(response, 0)
    return {
      states: states,
      statesByName: statesByName,
      getState: function (name) {
        var arr = statesByName[name]
        return arr && arr.length ? arr[0] : null
      },
      getStates: function (name) { return statesByName[name] || [] },
    }
  }

  async function fetchPageJson(pagePath, opts) {
    var timeoutMs = (opts && opts.timeoutMs) || 8000
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null
    var timer = ctrl ? setTimeout(function () { try { ctrl.abort() } catch (e) {} }, timeoutMs) : null
    try {
      var fetchOpts = { credentials: 'include', headers: { Accept: 'application/json' } }
      if (ctrl) fetchOpts.signal = ctrl.signal
      var resp = await fetch(pageJsonUrl(pagePath), fetchOpts)
      if (!resp.ok) throw new Error('OZON 页面接口 HTTP ' + resp.status)
      return await resp.json()
    } finally {
      if (timer) clearTimeout(timer)
    }
  }

  function parsePrice(state) {
    if (!state || typeof state !== 'object') return null
    var raw = firstDefined(
      state.price, state.cardPrice, state.finalPrice, state.salePrice,
      state.price && state.price.price, state.price && state.price.cardPrice,
      state.cardPrice && state.cardPrice.price
    )
    if (raw && typeof raw === 'object') raw = firstDefined(raw.price, raw.value, raw.text, raw.amount)
    return num(raw)
  }

  function parseImages(state) {
    var urls = []
    walk(state, function (node) {
      var u = firstDefined(node.src, node.url, node.image, node.preview, node.coverImage)
      if (typeof u === 'string' && /^https?:\/\//i.test(u) && /(ozonstatic|ozone|ozonusercontent|cdn1?\.)/i.test(u)) {
        urls.push(u.replace(/\/wc\d+\//, '/').replace(/\/wc50\//, '/'))
      }
    }, 0, 8)
    return unique(urls)
  }

  var DIM_NAME = {
    length: /^(length|длина|长度|长|глубина|depth|package[_\s-]?length|упаковк.*длин)/i,
    width: /^(width|ширина|宽度|宽|package[_\s-]?width|упаковк.*ширин)/i,
    height: /^(height|высота|高度|高|package[_\s-]?height|упаковк.*высот)/i,
    weight: /^(weight|вес|масса|重量|毛重|净重|package[_\s-]?weight|упаковк.*вес|вес\s*(товара|с\s*упаковк)|вес\s*брутто)/i,
  }
  var DIM_KEY = {
    length: /^(length|package_length|9454)$/i,
    width: /^(width|package_width|9455)$/i,
    height: /^(height|package_height|9456)$/i,
    weight: /^(weight|package_weight|4497|4383)$/i,
  }

  function classifyDimName(name, key) {
    var k = String(key || '')
    var n = String(name || '')
    if (DIM_KEY.weight.test(k) || DIM_NAME.weight.test(n)) return 'weight'
    if (DIM_KEY.length.test(k) || DIM_NAME.length.test(n)) return 'length'
    if (DIM_KEY.width.test(k) || DIM_NAME.width.test(n)) return 'width'
    if (DIM_KEY.height.test(k) || DIM_NAME.height.test(n)) return 'height'
    return ''
  }

  // attributes 多种形状统一成条目：数组 {key/id, value/values:[{value}]}、
  // 对象映射 {9454: 300} / {9454: {value: 300}}、分组嵌套 {characteristics:[...]} 等。
  function attrValueTexts(raw) {
    if (raw == null) return []
    if (Array.isArray(raw)) {
      var out = []
      raw.forEach(function (v) { out = out.concat(attrValueTexts(v)) })
      return out
    }
    if (typeof raw === 'object') {
      var inner = firstDefined(raw.value, raw.text, raw.name, raw.title, raw.dictionaryValue, raw.dictionary_value, raw.content)
      return inner == null ? [] : attrValueTexts(inner)
    }
    var t = clean(raw)
    return t ? [t] : []
  }

  function flattenCharacteristics(state) {
    var items = []
    function pushOne(item) {
      if (!item || typeof item !== 'object') return
      // 分组嵌套：{title, characteristics/attributes/items/list/short: [...]}
      var groups = [item.characteristics, item.attributes, item.items, item.list, item.short, item.rsCharacteristics]
      var grouped = false
      groups.forEach(function (g) {
        if (Array.isArray(g) && g.length && typeof g[0] === 'object') { grouped = true; g.forEach(pushOne) }
      })
      if (grouped && !('key' in item || 'id' in item || 'attributeId' in item || 'value' in item || 'values' in item)) return
      if ('key' in item || 'id' in item || 'attributeId' in item || 'attribute_id' in item ||
          'name' in item || 'values' in item || 'value' in item || ('title' in item && 'content' in item)) items.push(item)
    }
    function push(arr) {
      var parsed = parseJsonMaybe(arr)
      if (parsed != null) arr = parsed
      if (Array.isArray(arr)) { arr.forEach(pushOne); return }
      if (arr && typeof arr === 'object') {
        // 对象映射：{"9454": 300} / {"9454": {value: 300}} / {length: "30 см"}
        Object.keys(arr).forEach(function (k) {
          var v = arr[k]
          if (v && typeof v === 'object' && !Array.isArray(v) &&
              ('characteristics' in v || 'attributes' in v || 'items' in v)) { pushOne(v); return }
          items.push({ key: k, name: (v && typeof v === 'object' && !Array.isArray(v)) ? firstText(v.name, v.title, v.attributeName) : '', values: attrValueTexts(v && typeof v === 'object' && !Array.isArray(v) ? firstDefined(v.values, v.value, v.content, v.text, v) : v) })
        })
      }
    }
    if (Array.isArray(state) || typeof state === 'string') push(state)
    else if (state && typeof state === 'object') {
      var has = state.characteristics || state.short || state.attributes || state.rsCharacteristics
      if (has) {
        push(state.characteristics)
        push(state.short)
        push(state.attributes)
        push(state.rsCharacteristics)
      } else push(state)
    }
    return items
  }

  // "30 x 20 x 10 см" / "300×200×100 мм" 三边合并值
  function parseDimTriple(text) {
    var m = String(text || '').replace(/,/g, '.').match(/(\d+(?:\.\d+)?)\s*[xх×*]\s*(\d+(?:\.\d+)?)\s*[xх×*]\s*(\d+(?:\.\d+)?)/i)
    if (!m) return null
    return [Number(m[1]), Number(m[2]), Number(m[3])]
  }

  function dimPriority(kind, name, key) {
    var n = String(name || ''), k = String(key || '')
    if (/^(9454|9455|9456|4497)$/.test(k)) return 3
    if (kind === 'weight') {
      if (/брутто|毛重|с\s*упаковк|package|упаковк/i.test(n)) return 2
      if (/нетто|净重|4383/.test(n + '|' + k)) return 0
      return 1
    }
    if (/упаковк|package|包装/i.test(n)) return 2
    if (/товара|product|商品|изделия/i.test(n)) return 0
    return 1
  }

  function parseCharacteristics(states) {
    var items = []
    ;(states || []).forEach(function (st) { items = items.concat(flattenCharacteristics(st)) })
    var seen = {}, characteristics = [], brand = '', productType = ''
    var rawDims = { length: null, width: null, height: null, weight: null, weightName: '', dimUnitHint: '' }
    var dimPrio = { length: -1, width: -1, height: -1, weight: -1 }
    function setDim(kind, n, prio, hintText) {
      if (n == null || !(n > 0)) return
      if (rawDims[kind] != null && prio <= dimPrio[kind]) return
      rawDims[kind] = n
      dimPrio[kind] = prio
      if (kind === 'weight') rawDims.weightName = String(hintText || '').toLowerCase()
      else if (hintText) rawDims.dimUnitHint = (rawDims.dimUnitHint + ' ' + hintText).toLowerCase()
    }
    items.forEach(function (item) {
      var rawValues = firstDefined(item.values, item.value, item.content, item.text, item.dictionaryValue)
      var values = attrValueTexts(rawValues)
      var name = firstText(item.name, item.title, item.attributeName)
      var key = firstText(item.key, item.id, item.attributeId, item.attribute_id)
      var fp = key + '|' + name + '|' + values.join(',')
      if (!name && !key && !values.length) return
      if (seen[fp]) return
      seen[fp] = 1
      characteristics.push({ key: key, name: name, values: values })
      var firstValue = values[0]
      if (!brand && /brand|бренд|品牌/i.test(key + name)) brand = firstText(firstValue)
      if (!productType && /^type$|^тип$|类型/i.test(key + '|' + name)) productType = firstText(firstValue)
      // 三边合并值（Габариты упаковки / 包装尺寸 / 长宽高: 30×20×10 см）
      var triple = parseDimTriple(firstValue)
      var isTripleName = /габарит|размер|尺寸|长宽高|длина.*ширина|dimensions|упаковк/i.test(name)
      if (triple && (isTripleName || classifyDimName(name, key))) {
        var tp = dimPriority('length', name, key)
        setDim('length', triple[0], tp, name + ' ' + firstValue)
        setDim('width', triple[1], tp, name + ' ' + firstValue)
        setDim('height', triple[2], tp, name + ' ' + firstValue)
        return
      }
      var kind = classifyDimName(name, key)
      if (kind) setDim(kind, num(firstValue), dimPriority(kind, name, key), name + ' ' + firstValue)
    })
    return { characteristics: characteristics, rawDims: rawDims, brand: brand, productType: productType }
  }

  /** 重量启发式：≤20 且未标明克 → 视为公斤 ×1000；明确 kg/кг/公斤 也换算。 */
  function normalizeWeightG(raw, hint) {
    var n = num(raw)
    if (n == null || n <= 0) return null
    var h = String(hint || '')
    if (/кг|kg|килограм|公斤/i.test(h) && !/грамм|\bg\b|克/i.test(h)) return Math.round(n * 1000)
    if (/грамм|\bg\b|克/i.test(h) && !/кг|kg|公斤/i.test(h)) return Math.round(n)
    if (n <= 20) return Math.round(n * 1000)
    return Math.round(n)
  }

  /** 尺寸启发式：明确 mm/см 按单位换算；无单位且已有边全 >50 视为毫米。缺边只填已有边。 */
  function normalizeDimsCm(l, w, h, hint) {
    var vals = [num(l), num(w), num(h)].map(function (n) { return n != null && n > 0 ? n : null })
    var t = String(hint || '')
    var toCm = function (n) { return Math.round(n * 10) / 10 }
    var present = vals.filter(function (n) { return n != null })
    var asMm
    if (/мм|mm|миллиметр|毫米/i.test(t) && !/см|cm|сантиметр|厘米/i.test(t)) asMm = true
    else if (/см|cm|сантиметр|厘米/i.test(t)) asMm = false
    else asMm = present.length > 0 && present.every(function (n) { return n > 50 })
    var conv = vals.map(function (n) { return n == null ? null : toCm(asMm ? n / 10 : n) })
    return { lengthCm: conv[0], widthCm: conv[1], heightCm: conv[2] }
  }

  function dimsFromWhatToSellAttributes(attrs) {
    // 只读解析（不截流/不建草稿）：兼容 {key,value}、{id,values:[{value}]}、
    // 对象映射 {9454:300}、分组嵌套；缺一边也返回已有边。
    var items = flattenCharacteristics(attrs)
    var raw = { length: null, width: null, height: null }
    var gross = null, net = null
    items.forEach(function (it) {
      var key = firstText(it.key, it.id, it.attributeId, it.attribute_id)
      var name = firstText(it.name, it.title, it.attributeName)
      var values = attrValueTexts(firstDefined(it.values, it.value, it.content, it.text, it.dictionaryValue))
      var firstValue = values[0]
      var triple = parseDimTriple(firstValue)
      if (triple && (/габарит|размер|尺寸|长宽高|упаковк/i.test(name) || classifyDimName(name, key))) {
        var td = normalizeDimsCm(triple[0], triple[1], triple[2], name + ' ' + firstValue)
        if (raw.length == null) raw.length = td.lengthCm
        if (raw.width == null) raw.width = td.widthCm
        if (raw.height == null) raw.height = td.heightCm
        return
      }
      var n = num(firstValue)
      if (n == null || n <= 0) return
      var byId = { '9454': 'length', '9455': 'width', '9456': 'height' }[key]
      if (byId) {
        // 包装属性单位为 mm；值文本明确写 см/cm 时按 cm
        var cm = /см|cm|厘米/i.test(String(firstValue)) && !/мм|mm|毫米/i.test(String(firstValue))
        raw[byId] = Math.round((cm ? n : n / 10) * 10) / 10
        return
      }
      if (key === '4497') { if (gross == null) gross = n; return }
      if (key === '4383') { if (net == null) net = n; return }
      var kind = classifyDimName(name, key)
      if (kind === 'weight') {
        var wg = normalizeWeightG(n, name + ' ' + firstValue)
        if (/нетто|净重/i.test(name)) { if (net == null) net = wg }
        else if (gross == null) gross = wg
      } else if (kind && raw[kind] == null) {
        raw[kind] = normalizeDimsCm(n, null, null, name + ' ' + firstValue).lengthCm
      }
    })
    var weight = gross != null ? gross : net
    var sides = [raw.length, raw.width, raw.height]
    var presentSides = sides.filter(function (n) { return n != null })
    return {
      lengthCm: raw.length,
      widthCm: raw.width,
      heightCm: raw.height,
      weightG: weight != null && weight > 0 ? Math.round(weight) : null,
      netWeightG: net != null && net > 0 ? Math.round(net) : null,
      volumeText: presentSides.length ? presentSides.join(' x ') + 'cm' + (presentSides.length < 3 ? '（缺边）' : '') : '',
      weightText: weight != null && weight > 0 ? (Math.round(weight) + 'g') : '',
    }
  }

  function parseBreadcrumbs(state) {
    if (!state || typeof state !== 'object') return []
    var items = state.breadcrumbs || state.items || state.breadCrumbs || state.data
    if (items && typeof items === 'object' && !Array.isArray(items)) {
      items = items.breadcrumbs || items.items || items.breadCrumbs || items.list || []
    }
    return (Array.isArray(items) ? items : [])
      .map(function (item) {
        return { name: typeof item === 'string' ? clean(item) : firstText(item && item.text, item && item.name, item && item.title, item && item.linkText) }
      })
      .filter(function (b) { return b.name })
  }

  function extractBreadcrumbsFromDom(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null)
    if (!doc || !doc.querySelectorAll) return []
    var skip = /^(ozon|home|главная|首页|主页|каталог|catalog|все категории|所有类目|ozon\.ru|ozon fresh)$/i
    var names = []
    function add(n) {
      n = String(n == null ? '' : n).replace(/\s+/g, ' ').trim()
      if (!n || skip.test(n)) return
      if (names.indexOf(n) < 0) names.push(n)
    }
    function deepQuery(root, selector) {
      var out = []
      function rec(n) {
        if (!n || !n.querySelectorAll) return
        try {
          var found = n.querySelectorAll(selector)
          for (var i = 0; i < found.length; i++) out.push(found[i])
        } catch (e) {}
        var all
        try { all = n.querySelectorAll('*') } catch (e2) { all = [] }
        for (var j = 0; j < all.length; j++) {
          if (all[j] && all[j].shadowRoot) rec(all[j].shadowRoot)
        }
      }
      rec(root)
      return out
    }
    function cleanOverlayText(el) {
      if (!el) return ''
      if (el.closest && el.closest('[data-zl-tr]')) return ''
      if (el.querySelector && el.querySelector('[data-zl-tr]')) {
        try {
          var clone = el.cloneNode(true)
          var trs = clone.querySelectorAll('[data-zl-tr]')
          for (var t = 0; t < trs.length; t++) trs[t].remove()
          return String(clone.textContent || '')
        } catch (e) {}
      }
      return String(el.textContent || '')
    }
    function collectFromRoot(root) {
      if (!root) return
      var nodes = deepQuery(root, 'a, [itemprop="name"]')
      if (!nodes.length) nodes = deepQuery(root, 'li')
      for (var j = 0; j < nodes.length; j++) {
        if (nodes[j].closest && nodes[j].closest('[data-zl-tr]')) continue
        add(cleanOverlayText(nodes[j]))
      }
    }
    var widgetSel = '[data-widget*="readcrumb" i], [data-widget*="BreadCrumb"], [data-widget="breadCrumbs"], [data-widget="breadcrumbs"], [data-widget="webBreadCrumbs"]'
    var roots = []
    try { roots = deepQuery(doc, widgetSel) } catch (e3) { roots = [] }
    for (var i = 0; i < roots.length; i++) collectFromRoot(roots[i])
    if (!names.length) {
      var widgets = deepQuery(doc, '[data-widget]')
      for (var w = 0; w < widgets.length; w++) {
        var wn = String(widgets[w].getAttribute && widgets[w].getAttribute('data-widget') || '')
        if (!/crumb|Bread|导航|катег/i.test(wn)) continue
        collectFromRoot(widgets[w])
      }
    }
    if (!names.length) {
      var lists = deepQuery(doc, 'ul, ol, nav')
      var best = []
      for (var li = 0; li < lists.length; li++) {
        var hrefs = []
        try { hrefs = lists[li].querySelectorAll('a[href*="/category/"], a[href*="/brand/"]') } catch (e4) { hrefs = [] }
        if (hrefs.length < 2) {
          var as = []
          try { as = lists[li].querySelectorAll('a') } catch (e5) { as = [] }
          if (as.length >= 3 && as.length <= 8) hrefs = as
          else continue
        }
        var cand = []
        for (var h = 0; h < hrefs.length; h++) {
          var t = String(hrefs[h].textContent || '').replace(/\s+/g, ' ').trim()
          if (t && !skip.test(t)) cand.push(t)
        }
        if (cand.length > best.length) best = cand
      }
      best.forEach(add)
    }
    if (!names.length) {
      var catLinks = deepQuery(doc, 'a[href*="/category/"]')
      for (var c = 0; c < catLinks.length && names.length < 8; c++) add(catLinks[c].textContent)
    }
    if (!names.length) {
      var scripts = deepQuery(doc, 'script[type="application/ld+json"]')
      for (var s = 0; s < scripts.length; s++) {
        var json = parseJsonMaybe(scripts[s].textContent)
        if (!json) continue
        var arr = Array.isArray(json) ? json : [json]
        arr.forEach(function (block) {
          var typ = String((block && (block['@type'] || block.type)) || '')
          if (!/BreadcrumbList/i.test(typ)) return
          var el = block.itemListElement || block.elements || []
          ;(Array.isArray(el) ? el : []).forEach(function (it) {
            var item = it && (it.item || it)
            add((item && (item.name || item.Name)) || (it && it.name))
          })
        })
      }
    }
    return names
  }

  function parseCategory(response, components) {
    var breadcrumbs = parseBreadcrumbs(components.getState('breadCrumbs') || {})
    if (!chineseCategoryTokens(breadcrumbs).length) {
      var domNames = extractBreadcrumbsFromDom()
      if (domNames.length) breadcrumbs = domNames.map(function (n) { return { name: n } })
    }
    var tracking = parseJsonMaybe(response && response.layoutTrackingInfo) || (response && response.layoutTrackingInfo) || {}
    if (typeof tracking !== 'object') tracking = {}
    return {
      categoryId: num(firstDefined(tracking.categoryId, tracking.category_id)),
      categoryName: firstText(tracking.categoryName, tracking.category, breadcrumbs.length ? breadcrumbs[breadcrumbs.length - 1].name : ''),
      breadcrumbs: breadcrumbs,
    }
  }

  function parseHeading(state) {
    return firstText(state && state.title, state && state.name, state && state.text, state && state.heading)
  }

  function parseVideoFromGallery(galleryState) {
    var urls = []
    if (!galleryState || typeof galleryState !== 'object') return { hasVideo: false, videoUrls: [] }
    walk(galleryState, function (node, key) {
      if (node.video && typeof node.video === 'object') {
        var vu = firstText(node.video.url, node.video.mp4Url, node.video.src, node.video.hlsUrl)
        if (vu) urls.push(vu)
        else urls.push('__ozon_gallery_video__')
      }
      if (Array.isArray(node.videos) && node.videos.length) {
        node.videos.forEach(function (v) {
          var vu2 = typeof v === 'string' ? v : firstText(v && v.url, v && v.mp4Url, v && v.src)
          urls.push(vu2 || '__ozon_gallery_video__')
        })
      }
      if (typeof node.type === 'string' && /video/i.test(node.type)) {
        var vu3 = firstText(node.url, node.src, node.mp4Url)
        urls.push(vu3 || '__ozon_gallery_video__')
      }
    }, 0, 8)
    var realUrls = unique(urls.filter(function (u) { return /^https?:\/\//i.test(u) }))
    return { hasVideo: urls.length > 0, videoUrls: realUrls }
  }

  function parseDescriptionFromComponents(components) {
    var states = components.getStates('webDescription')
      .concat(components.getStates('webShortDescription'))
      .concat(components.getStates('webRichContent'))
    var texts = []
    states.forEach(function (st) {
      walk(st, function (node) {
        var t = firstText(node.richAnnotation, node.description, node.text, node.content)
        if (t && t.length >= 15 && !/^https?:\/\//i.test(t)) {
          texts.push(t.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
        }
      }, 0, 8)
    })
    if (!texts.length && typeof document !== 'undefined') {
      try {
        var nodes = document.querySelectorAll('script[type="application/ld+json"]')
        for (var i = 0; i < nodes.length; i++) {
          var data = JSON.parse(nodes[i].textContent || 'null')
          var list = Array.isArray(data) ? data : [data]
          for (var j = 0; j < list.length; j++) {
            if (list[j] && list[j].description) texts.push(String(list[j].description).trim())
          }
        }
      } catch (e) { /* ignore */ }
    }
    return unique(texts).join('\n').slice(0, 4000)
  }

  function parseTagsFromComponents(components) {
    var states = components.getStates('webHashtags')
      .concat(components.getStates('webTagList'))
      .concat(components.getStates('webTags'))
    var tags = []
    states.forEach(function (st) {
      walk(st, function (node) {
        var t = firstText(node.text, node.title, node.name, node.tag)
        if (t && t.length >= 2 && t.length <= 40) tags.push(t.replace(/^#/, '').trim())
      }, 0, 6)
    })
    return unique(tags).slice(0, 15)
  }

  function extractDimsFromDom(doc) {
    doc = doc || (typeof document !== 'undefined' ? document : null)
    var out = { length: null, width: null, height: null, weight: null, weightName: '', dimUnitHint: '' }
    if (!doc) return out
    var pairs = []
    function addPair(name, value) {
      name = String(name || '').replace(/\s+/g, ' ').trim()
      value = String(value || '').replace(/\s+/g, ' ').trim()
      if (name && value) pairs.push([name, value])
    }
    function cleanDomText(el) {
      if (!el) return ''
      if (el.closest && el.closest('[data-zl-tr]')) return ''
      if (el.querySelector && el.querySelector('[data-zl-tr]')) {
        try {
          var clone = el.cloneNode(true)
          var trs = clone.querySelectorAll('[data-zl-tr]')
          for (var t = 0; t < trs.length; t++) trs[t].remove()
          return String(clone.textContent || '')
        } catch (e) {}
      }
      return String(el.textContent || '')
    }
    var dts = doc.querySelectorAll('dt')
    for (var i = 0; i < dts.length; i++) {
      if (dts[i].closest && dts[i].closest('[data-zl-tr]')) continue
      var dd = dts[i].nextElementSibling
      if (dd && dd.tagName && dd.tagName.toLowerCase() === 'dd') addPair(cleanDomText(dts[i]), cleanDomText(dd))
    }
    var rows = doc.querySelectorAll('tr')
    for (var r = 0; r < rows.length; r++) {
      if (rows[r].closest && rows[r].closest('[data-zl-tr]')) continue
      var cells = rows[r].querySelectorAll('th,td')
      if (cells.length >= 2) addPair(cleanDomText(cells[0]), cleanDomText(cells[1]))
    }
    var nodes = doc.querySelectorAll('[data-widget="webCharacteristics"] *, [data-widget="webShortCharacteristics"] *')
    for (var j = 0; j < nodes.length; j++) {
      var el = nodes[j]
      if (el.closest && el.closest('[data-zl-tr]')) continue
      if (el.children && el.children.length >= 2 && el.children.length <= 4) {
        var t0 = cleanDomText(el.children[0]).replace(/\s+/g, ' ').trim()
        var t1 = cleanDomText(el.children[1]).replace(/\s+/g, ' ').trim()
        if (t0 && t0.length <= 48 && t1 && t1.length <= 32) addPair(t0, t1)
      }
    }
    // visible text fallback: "长度，厘米" then a number on the next line (关于商品)
    try {
      var text = (doc.body && doc.body.innerText) || ''
      var re = /(长度|宽度|高度|长\s*度|宽\s*度|高\s*度|重量|毛重|净重|Length|Width|Height|Weight|Длина|Ширина|Высота|Вес)[^\n]{0,24}\n\s*([0-9]+(?:[.,][0-9]+)?)\s*(мм|см|mm|cm|кг|kg|грамм|г|g|毫米|厘米|公斤|克)?/gi
      var m
      while ((m = re.exec(text))) addPair(m[1], m[2] + ' ' + (m[3] || ''))
    } catch (e) { /* ignore */ }
    var domPrio = { length: -1, width: -1, height: -1, weight: -1 }
    function setDom(kind, n, name, value) {
      if (n == null || !(n > 0)) return
      var prio = dimPriority(kind, name, '')
      if (out[kind] != null && prio <= domPrio[kind]) return
      out[kind] = n
      domPrio[kind] = prio
      if (kind === 'weight') out.weightName = (name + ' ' + value).slice(0, 80)
      var blob = name + ' ' + value
      if (/(mm|мм|毫米)/i.test(blob)) out.dimUnitHint = 'mm'
      else if (/(cm|см|厘米)/i.test(blob)) out.dimUnitHint = out.dimUnitHint || 'cm'
    }
    pairs.forEach(function (p) {
      var triple = parseDimTriple(p[1])
      if (triple && (/габарит|размер|尺寸|长宽高|упаковк/i.test(p[0]) || classifyDimName(p[0], ''))) {
        setDom('length', triple[0], p[0], p[1])
        setDom('width', triple[1], p[0], p[1])
        setDom('height', triple[2], p[0], p[1])
        return
      }
      var kind = classifyDimName(p[0], '')
      if (kind) setDom(kind, num(p[1]), p[0], p[1])
    })
    // 文本兜底：Габариты упаковки: 30 x 20 x 10 см / 包装尺寸 300×200×100 мм
    try {
      var bodyText = (doc.body && doc.body.innerText) || ''
      var tm = bodyText.match(/(?:габарит\w*|размер\w*|包装尺寸|长宽高|dimensions)[^\n0-9]{0,30}(\d+(?:[.,]\d+)?\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*[xх×*]\s*\d+(?:[.,]\d+)?\s*(?:см|cm|мм|mm|厘米|毫米)?)/i)
      if (tm) {
        var tt = parseDimTriple(tm[1])
        if (tt) {
          setDom('length', tt[0], 'габариты упаковки', tm[1])
          setDom('width', tt[1], 'габариты упаковки', tm[1])
          setDom('height', tt[2], 'габариты упаковки', tm[1])
        }
      }
    } catch (e2) { /* ignore */ }
    return out
  }

  async function collectFromPage(opts) {
    opts = opts || {}
    var url = opts.url || (typeof location !== 'undefined' ? location.href : '')
    var sku = extractSkuFromUrl(url)
    var path = productPathFromUrl(url)
    var first = null, detail = null, components, charStates = []
    var pair = await Promise.all([
      fetchPageJson(path, { timeoutMs: 8000 }).catch(function () { return null }),
      fetchPageJson(path + '?layout_container=pdpPage2column&layout_page_index=2', { timeoutMs: 8000 }).catch(function () { return null }),
    ])
    first = pair[0]
    detail = pair[1]
    var merged = detail || first
    if (first && detail) {
      // 合并 widgetStates
      merged = JSON.parse(JSON.stringify(first))
      var a = (first.widgetStates || {})
      var b = (detail.widgetStates || {})
      merged.widgetStates = Object.assign({}, a, b)
    }
    components = parseWidgetComponents(merged || {})
    charStates = components.getStates('webCharacteristics').concat(components.getStates('webShortCharacteristics'))
    var chars = parseCharacteristics(charStates)
    var cat = parseCategory(merged || {}, components)
    var extractRussianTitleFromJson = function (root) {
      try {
        var scripts = (root && root.seo && Array.isArray(root.seo.script)) ? root.seo.script : []
        for (var si = 0; si < scripts.length; si++) {
          var rawS = scripts[si]
          var obj = typeof rawS === 'string' ? JSON.parse(rawS) : (rawS && rawS.innerHTML ? JSON.parse(rawS.innerHTML) : rawS)
          var arr = Array.isArray(obj) ? obj : [obj]
          for (var ai = 0; ai < arr.length; ai++) {
            var it = arr[ai]
            if (it && (it['@type'] === 'Product' || it['@type'] === 'product') && it.name) {
              var nm = cleanTitle(String(it.name))
              if (nm && /[\u0400-\u04FF]{3,}/.test(nm) && !/[\u4e00-\u9fff]/.test(nm)) return nm
            }
          }
        }
      } catch (eSeo) { /* ignore */ }
      try {
        if (typeof document !== 'undefined') {
          var domNodes = document.querySelectorAll('script[type="application/ld+json"]')
          for (var di = 0; di < domNodes.length; di++) {
            var dObj = JSON.parse(domNodes[di].textContent || 'null')
            var dArr = Array.isArray(dObj) ? dObj : [dObj]
            for (var dj = 0; dj < dArr.length; dj++) {
              var dit = dArr[dj]
              if (dit && (dit['@type'] === 'Product' || dit['@type'] === 'product') && dit.name) {
                var dnm = cleanTitle(String(dit.name))
                if (dnm && /[\u0400-\u04FF]{3,}/.test(dnm) && !/[\u4e00-\u9fff]/.test(dnm)) return dnm
              }
            }
          }
        }
      } catch (eDom) { /* ignore */ }
      try {
        var seoTitle = cleanTitle(String((root && root.seo && root.seo.title) || '').replace(/\s*[—–-]\s*купить.*$/i, '').replace(/\s*купить\s+на\s+ozon.*$/i, ''))
        if (seoTitle && /[\u0400-\u04FF]{3,}/.test(seoTitle) && !/[\u4e00-\u9fff]/.test(seoTitle)) return seoTitle
      } catch (eT) { /* ignore */ }
      return ''
    }
    var headingState = components.getState('webProductHeading') || components.getState('webProductMainWidget') || {}
    var originalTitle = cleanTitle(parseHeading(headingState) || '')
    var title = originalTitle
    if (!originalTitle || (/[\u4e00-\u9fff]/.test(originalTitle) && !/[\u0400-\u04FF]/.test(originalTitle))) {
      var jsonRuTitle = extractRussianTitleFromJson(merged)
      if (jsonRuTitle) originalTitle = jsonRuTitle
    }
    if (!originalTitle || (/[\u4e00-\u9fff]/.test(originalTitle) && !/[\u0400-\u04FF]/.test(originalTitle))) {
      try {
        var ruCtrl = typeof AbortController === 'function' ? new AbortController() : null
        var ruTimer = ruCtrl ? setTimeout(function () { try { ruCtrl.abort() } catch (e) {} }, 5000) : null
        try {
          var ruOpts = {
            credentials: 'include',
            headers: { 'x-o3-language': 'ru', 'Accept-Language': 'ru-RU,ru;q=0.9', 'x-o3-app-name': 'ozonapp_web' }
          }
          if (ruCtrl) ruOpts.signal = ruCtrl.signal
          var ruResp = await fetch('/api/entrypoint-api.bx/page/json/v2?url=' + encodeURIComponent(path), ruOpts)
          if (ruResp && ruResp.ok) {
            var ruJson = await ruResp.json().catch(function () { return null })
            if (ruJson) {
              var ruComps = parseWidgetComponents(ruJson)
              var ruHeading = ruComps.getState('webProductHeading') || ruComps.getState('webProductMainWidget') || {}
              var ruTitle = cleanTitle(parseHeading(ruHeading) || '') || extractRussianTitleFromJson(ruJson)
              if (ruTitle && /[\u0400-\u04FF]{3,}/.test(ruTitle) && !/[\u4e00-\u9fff]/.test(ruTitle)) originalTitle = ruTitle
            }
          }
        } finally {
          if (ruTimer) clearTimeout(ruTimer)
        }
      } catch (eRu) { /* 静默降级 */ }
    }
    if (!title && typeof document !== 'undefined') {
      title = cleanTitle(
        (document.querySelector('meta[property="og:title"]') || {}).content ||
        (document.querySelector('h1') || {}).textContent ||
        document.title || ''
      )
    }
    var description = parseDescriptionFromComponents(components)
    if ((!originalTitle || /[\u4e00-\u9fff]/.test(originalTitle)) && description) {
      var descLines = String(description).split(/\r?\n/)
      for (var li = 0; li < descLines.length; li++) {
        var dl = descLines[li].replace(/\*+/g, '').replace(/^\d+\s*[хx×]\s*/i, '').trim()
        if (dl.length >= 15 && dl.length <= 180 && !/[\u4e00-\u9fff]/.test(dl) && (dl.match(/[А-Яа-яЁё]/g) || []).length >= 12) {
          originalTitle = dl
          break
        }
      }
    }
    var originalTags = parseTagsFromComponents(components)
    var galleryState = components.getState('webGallery') || {}
    var videoInfo = parseVideoFromGallery(galleryState)
    // 同一页存在多个 webPrice* 组件（webPriceDecreasedCompact 等），必须按「解析得出价格」挑选，
    // 否则 getState('webPrice') 命中无价格的降价提示组件，后台价公式恒为 INSUFFICIENT。
    var pdpPrices = pickPdpPriceState(components, DEFAULT_RATE) || parsePdpPriceFields({}, DEFAULT_RATE)
    if (pdpPrices.backendCny == null && typeof document !== 'undefined') {
      var domPrices = extractPdpPricesFromDom(document, DEFAULT_RATE)
      if (domPrices && (domPrices.backendCny != null || domPrices.priceCny != null)) {
        if (domPrices.backendCny != null) {
          pdpPrices = domPrices
        } else {
          if (pdpPrices.greenCny == null && domPrices.greenCny != null) pdpPrices.greenCny = domPrices.greenCny
          if (pdpPrices.grayCny == null && domPrices.grayCny != null) pdpPrices.grayCny = domPrices.grayCny
          if (pdpPrices.blackCny == null && domPrices.blackCny != null) pdpPrices.blackCny = domPrices.blackCny
          if (pdpPrices.originalCny == null && domPrices.originalCny != null) pdpPrices.originalCny = domPrices.originalCny
          var reEst = estimateBackendPrice(pdpPrices.greenCny, pdpPrices.grayCny, pdpPrices.blackCny)
          if (reEst.value != null) {
            pdpPrices.backendCny = reEst.value
            pdpPrices.backendBranch = reEst.branch
            pdpPrices.backendFormula = reEst.formula
            pdpPrices.priceCny = reEst.value
            pdpPrices.priceRub = round2(reEst.value * DEFAULT_RATE)
          } else if (pdpPrices.priceCny == null && domPrices.priceCny != null) {
            pdpPrices.priceCny = domPrices.priceCny
            pdpPrices.priceRub = domPrices.priceRub
          }
        }
      }
    }
    var price = pdpPrices.priceCny
    if (price == null && typeof document !== 'undefined') {
      var og = document.querySelector('meta[itemprop="price"], meta[property="product:price:amount"]')
      var ogTok = parseMoneyToken(og && (og.getAttribute('content') || og.content), DEFAULT_RATE)
      // 中文站价格多为人民币；无币种符号时若页面含 ¥ 则按人民币，不再除汇率
      var ogHint = ''
      try { ogHint = (document.body && document.body.innerText || '').slice(0, 4000) } catch (eHint) { ogHint = '' }
      if (ogTok.cny != null) price = ogTok.cny
      else if (ogTok.value != null && /¥|￥|CNY/.test(ogHint) && !/₽/.test(String(og && (og.getAttribute('content') || '')))) price = ogTok.value
      else if (ogTok.cny != null) price = ogTok.cny
      if (price != null && pdpPrices.priceCny == null) pdpPrices.priceCny = price
    }
    var images = parseImages(components.getState('webGallery') || {})
    if (!images.length && typeof document !== 'undefined') {
      var ogImg = document.querySelector('meta[property="og:image"]')
      if (ogImg && ogImg.content) images = [ogImg.content]
    }
    var sellerState = components.getState('webCurrentSeller') || {}
    var seller = firstText(sellerState.name, sellerState.sellerName, sellerState.title, sellerState.seller && sellerState.seller.name)
    var sellerId = firstText(sellerState.id, sellerState.sellerId, sellerState.shopId, sellerState.seller && (sellerState.seller.id || sellerState.seller.sellerId), '')
    var sellerLink = ozonAbsUrl(firstText(sellerState.link, sellerState.url, sellerState.href, sellerState.seller && (sellerState.seller.link || sellerState.seller.url), sellerId && /^\d+$/.test(String(sellerId)) ? ('/seller/' + sellerId + '/') : ''))
    if (typeof document !== 'undefined') {
      var domDims = extractDimsFromDom(document)
      ;['length', 'width', 'height', 'weight'].forEach(function (k) {
        if (chars.rawDims[k] == null && domDims[k] != null) chars.rawDims[k] = domDims[k]
      })
      if (!chars.rawDims.weightName && domDims.weightName) chars.rawDims.weightName = domDims.weightName
      if (!chars.rawDims.dimUnitHint && domDims.dimUnitHint) chars.rawDims.dimUnitHint = domDims.dimUnitHint
    }
    var dimN = normalizeDimsCm(chars.rawDims.length, chars.rawDims.width, chars.rawDims.height, chars.rawDims.dimUnitHint)
    var weightG = normalizeWeightG(chars.rawDims.weight, chars.rawDims.weightName)
    var volumeCm3 = null
    if (dimN.lengthCm && dimN.widthCm && dimN.heightCm) {
      volumeCm3 = Math.round(dimN.lengthCm * dimN.widthCm * dimN.heightCm)
    }
    return {
      sku: sku,
      sourceId: sku,
      url: url,
      title: title,
      originalTitle: originalTitle || title,
      description: description || '',
      originalTags: originalTags,
      hasVideo: !!videoInfo.hasVideo,
      videoUrls: videoInfo.videoUrls || [],
      price: price,
      priceCny: pdpPrices.priceCny != null ? pdpPrices.priceCny : price,
      priceRub: pdpPrices.priceRub,
      greenCny: pdpPrices.greenCny,
      grayCny: pdpPrices.grayCny,
      blackCny: pdpPrices.blackCny,
      backendCny: pdpPrices.backendCny,
      backendBranch: pdpPrices.backendBranch,
      originalCny: pdpPrices.originalCny,
      priceMode: pdpPrices.mode,
      images: images,
      mainImage: images[0] || null,
      brand: chars.brand || '',
      category: cat.categoryName || '',
      categoryId: cat.categoryId,
      breadcrumbs: (cat.breadcrumbs || []).map(function (b) { return b.name }),
      seller: seller,
      sellerId: sellerId || '',
      sellerLink: sellerLink || '',
      characteristics: chars.characteristics,
      weightG: weightG,
      lengthCm: dimN.lengthCm,
      widthCm: dimN.widthCm,
      heightCm: dimN.heightCm,
      volumeCm3: volumeCm3,
      source: 'entrypoint-api.widgetStates',
    }
  }


  function parseMoneyToken(raw, rate) {
    if (raw == null || raw === '') return { value: null, rub: null, cny: null, text: '' }
    var s = raw
    if (typeof raw === 'object') s = firstDefined(raw.price, raw.value, raw.text, raw.amount, raw)
    var text = String(s == null ? '' : s)
    var value = num(text)
    if (value == null) return { value: null, rub: null, cny: null, text: text }
    var isCny = /¥|￥|CNY|人民币/i.test(text)
    var isRub = /₽|RUB|руб/i.test(text)
    var cny = null, rub = null
    if (isCny && !isRub) {
      cny = value
      rub = rate ? round2(value * rate) : null
    } else {
      rub = value
      cny = rate ? round2(value / rate) : null
    }
    return { value: value, rub: rub, cny: cny, text: text }
  }

  function tokenCny(tok) {
    if (!tok) return null
    if (tok.cny != null) return tok.cny
    if (tok.value != null && tok.rub == null) return tok.value
    return null
  }

  /**
   * 跟卖/PDP 价格三档（人民币）：
   * - 绿标 = cardPrice（「与银行」）
   * - 有 cardPrice 时，price.price 是灰标（「与其他银行」），不是黑标
   * - 无 cardPrice 时，price.price 是官方黑标（无补贴）
   * - originalPrice 是划线原价，不用作灰/黑/绿
   */
  function classifyOfferPrices(cardCny, normalCny) {
    var green = cardCny != null ? Number(cardCny) : null
    var normal = normalCny != null ? Number(normalCny) : null
    if (green != null && !(green > 0)) green = null
    if (normal != null && !(normal > 0)) normal = null
    if (green != null) {
      return { greenCny: green, grayCny: normal, blackCny: null, mode: 'subsidy' }
    }
    return { greenCny: null, grayCny: null, blackCny: normal, mode: normal != null ? 'black' : 'none' }
  }

  /**
   * 预估后台价（用户 2026-12-02 给定公式，与小熊 2.7.4 本地分支一致）：
   * 仅黑标：黑 × 0.97
   * 灰 < 绿×1.06：灰 × 0.97
   * 灰 ≥ 绿×1.06：灰×3.24 − 绿×2.24
   * 无法套用公式时返回 null，不编造。
   */
  function estimateBackendPrice(greenCny, grayCny, blackCny) {
    var g = greenCny != null ? Number(greenCny) : null
    var y = grayCny != null ? Number(grayCny) : null
    var b = blackCny != null ? Number(blackCny) : null
    if (g != null && !(g > 0)) g = null
    if (y != null && !(y > 0)) y = null
    if (b != null && !(b > 0)) b = null
    if (g == null && y == null && b != null) {
      return { value: round2(b * 0.97), branch: 'BLACK_ONLY', formula: '预估后台价 = 黑标价 × 0.97' }
    }
    if (g != null && y != null) {
      if (y < g * 1.06) {
        return { value: round2(y * 0.97), branch: 'GRAY_LT_GREEN_1_06', formula: '预估后台价 = 灰标价 × 0.97' }
      }
      return { value: round2(y * 3.24 - g * 2.24), branch: 'GRAY_GTE_GREEN_1_06', formula: '预估后台价 = 灰标价 × 3.24 − 绿标价 × 2.24' }
    }
    return { value: null, branch: 'INSUFFICIENT', formula: '' }
  }

  function sortPriceCny(offer) {
    if (!offer) return null
    if (offer.sortCny != null) return offer.sortCny
    if (offer.greenCny != null) return offer.greenCny
    if (offer.blackCny != null) return offer.blackCny
    return offer.sellCny != null ? offer.sellCny : null
  }

  function salePriceIndex(sellCny, lowestCny) {
    var s = num(sellCny), lo = num(lowestCny)
    if (s == null || s <= 0 || lo == null || lo <= 0) return null
    return round2(s / lo)
  }

  function parsePdpPriceFields(state, rate) {
    rate = rate || DEFAULT_RATE
    state = state || {}
    var priceObj = (state.price && typeof state.price === 'object') ? state.price : {}
    var cardTok = parseMoneyToken(
      firstDefined(priceObj.cardPrice && (priceObj.cardPrice.price || priceObj.cardPrice), state.cardPrice && (state.cardPrice.price || state.cardPrice), state.cardPrice, state.greenPrice),
      rate
    )
    var normalTok = parseMoneyToken(
      firstDefined(
        typeof priceObj.price === 'string' || typeof priceObj.price === 'number' ? priceObj.price : (priceObj.price && priceObj.price.price),
        typeof state.price === 'string' || typeof state.price === 'number' ? state.price : null,
        state.normalPrice
      ),
      rate
    )
    var origTok = parseMoneyToken(firstDefined(priceObj.originalPrice, state.originalPrice), rate)
    var cls = classifyOfferPrices(tokenCny(cardTok), tokenCny(normalTok))
    var est = estimateBackendPrice(cls.greenCny, cls.grayCny, cls.blackCny)
    var priceCny = est.value != null ? est.value : (cls.greenCny != null ? cls.greenCny : cls.blackCny)
    var priceRub = null
    if (priceCny != null) priceRub = round2(priceCny * rate)
    return {
      greenCny: cls.greenCny,
      grayCny: cls.grayCny,
      blackCny: cls.blackCny,
      originalCny: tokenCny(origTok),
      backendCny: est.value,
      backendBranch: est.branch,
      backendFormula: est.formula,
      mode: cls.mode,
      priceCny: priceCny,
      priceRub: priceRub,
      sortCny: cls.greenCny != null ? cls.greenCny : cls.blackCny,
    }
  }

  var PRICE_LEAF_RE = /^\s*\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?\s*(?:¥|￥|₽)\s*$/
  var PRICE_FIND_RE = /\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?\s*(?:¥|￥|₽)/g
  var WEB_PRICE_GRAY_RE = /其他银行|без\s+Ozon|without\s+Ozon/i
  var WEB_PRICE_GREEN_RE = /与银行|Ozon\s*Банк|Ozon\s*Карт|[сc]\s+Ozon|with\s+Ozon/i

  function isRgbGreen(str) {
    if (!str) return false
    var m = String(str).match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i)
    if (!m) return false
    var r = Number(m[1]), g = Number(m[2]), b = Number(m[3])
    var a = m[4] != null ? Number(m[4]) : 1
    return a > 0.2 && g > r + 25 && g > b + 20
  }

  function buildDomPriceResult(cardTok, normalTok, origTok, rate) {
    rate = rate || DEFAULT_RATE
    var cls = classifyOfferPrices(tokenCny(cardTok), tokenCny(normalTok))
    var est = estimateBackendPrice(cls.greenCny, cls.grayCny, cls.blackCny)
    var priceCny = est.value != null ? est.value : (cls.greenCny != null ? cls.greenCny : cls.blackCny)
    var priceRub = priceCny != null ? round2(priceCny * rate) : null
    return {
      greenCny: cls.greenCny,
      grayCny: cls.grayCny,
      blackCny: cls.blackCny,
      originalCny: tokenCny(origTok),
      backendCny: est.value,
      backendBranch: est.branch,
      backendFormula: est.formula,
      mode: cls.mode,
      priceCny: priceCny,
      priceRub: priceRub,
      sortCny: cls.greenCny != null ? cls.greenCny : cls.blackCny,
      source: 'dom.webPrice',
    }
  }

  /**
   * 从 [data-widget="webPrice"] 的纯文本中提取绿标/灰标/黑标与划线原价，并套用公式推算后台售价。
   * 同时支持中文（与银行 / 与其他银行）、俄文（с Ozon Картой / без Ozon Карты）与英文。
   */
  function parseWebPriceText(text, rate) {
    rate = rate || DEFAULT_RATE
    var raw = String(text || '')
    if (!raw || !/[¥￥₽]/.test(raw)) return null
    var lines = raw.split(/\r?\n/).map(function (s) { return s.replace(/\s+/g, ' ').trim() }).filter(Boolean)
    var cardTok = null, normalTok = null, origTok = null
    var plainToks = []
    var hasGreenMarker = false
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i]
      var isGrayLine = WEB_PRICE_GRAY_RE.test(line)
      var isGreenLine = !isGrayLine && WEB_PRICE_GREEN_RE.test(line)
      if (isGreenLine) hasGreenMarker = true
      var ms = line.match(PRICE_FIND_RE) || []
      var toks = ms.map(function (t) { return parseMoneyToken(t, rate) }).filter(function (tk) { return tokenCny(tk) != null })
      if (!toks.length) continue
      if (isGreenLine) {
        if (!cardTok) cardTok = toks[0]
        // 若同一行同时存在「与银行」与「与其他银行」，继续提取第二个价作为灰标候选
        if (toks.length >= 2 && !normalTok && WEB_PRICE_GRAY_RE.test(line)) normalTok = toks[1]
      } else if (isGrayLine) {
        if (!normalTok) normalTok = toks[0]
        if (toks.length >= 2 && !origTok) origTok = toks[1]
      } else {
        for (var j = 0; j < toks.length; j++) plainToks.push(toks[j])
      }
    }
    // 处理单行合并场景（例如 "190,86 ¥ 与银行 201,69 ¥ 1 501,43 ¥ 与其他银行"）
    if ((!cardTok || !normalTok) && lines.length === 1 && WEB_PRICE_GREEN_RE.test(lines[0])) {
      var single = lines[0]
      var matches = []
      var re = new RegExp(PRICE_FIND_RE.source, 'g')
      var m
      while ((m = re.exec(single)) !== null) {
        var tk = parseMoneyToken(m[0], rate)
        if (tokenCny(tk) != null) matches.push({ tok: tk, idx: m.index, end: m.index + m[0].length })
      }
      var grayIdx = single.search(WEB_PRICE_GRAY_RE)
      var greenSearch = single.replace(WEB_PRICE_GRAY_RE, function (s) { return s.replace(/./g, ' ') })
      var greenIdx = greenSearch.search(WEB_PRICE_GREEN_RE)
      if (greenIdx >= 0 && matches.length >= 2) {
        hasGreenMarker = true
        var beforeGreen = matches.filter(function (x) { return x.idx < greenIdx })
        var afterGreen = matches.filter(function (x) { return x.idx > greenIdx && (grayIdx < 0 || x.idx < grayIdx || matches.length === 2) })
        if (!cardTok && beforeGreen.length) cardTok = beforeGreen[beforeGreen.length - 1].tok
        if (!normalTok && afterGreen.length) normalTok = afterGreen[0].tok
        if (!origTok && afterGreen.length >= 2) origTok = afterGreen[1].tok
      }
    }
    if (cardTok && !normalTok && plainToks.length) {
      var cardVal = tokenCny(cardTok)
      var gte = plainToks.find(function (t) { return tokenCny(t) >= cardVal })
      normalTok = gte || plainToks[0]
      if (!origTok && plainToks.length >= 2) {
        var rest = plainToks.filter(function (t) { return t !== normalTok })
        if (rest.length) origTok = rest[0]
      }
    } else if (!cardTok && !normalTok && plainToks.length) {
      if (hasGreenMarker && plainToks.length >= 2) {
        cardTok = plainToks[0]
        normalTok = plainToks[1]
        if (plainToks.length >= 3) origTok = plainToks[2]
      } else {
        normalTok = plainToks[0]
        if (plainToks.length >= 2) origTok = plainToks[1]
      }
    }
    if (!cardTok && !normalTok) return null
    return buildDomPriceResult(cardTok, normalTok, origTok, rate)
  }

  /**
   * 直接从当前页面 DOM 的 [data-widget="webPrice"] / [data-widget="webSale"] 实时提取绿/灰/黑标价。
   */
  function extractPdpPricesFromDom(doc, rate) {
    doc = doc || (typeof document !== 'undefined' ? document : null)
    rate = rate || DEFAULT_RATE
    if (!doc || !doc.querySelectorAll) return null
    var roots = []
    var selectors = ['[data-widget="webPrice"]', '[data-widget="webSale"]']
    for (var si = 0; si < selectors.length; si++) {
      var found = doc.querySelectorAll(selectors[si])
      for (var fi = 0; fi < found.length; fi++) roots.push(found[fi])
    }
    if (!roots.length) return null
    var getStyle = function (el) {
      try {
        if (typeof getComputedStyle === 'function') return getComputedStyle(el)
      } catch (e) { /* ignore */ }
      return null
    }
    var chosen = null
    for (var ri = 0; ri < roots.length; ri++) {
      var r = roots[ri]
      if (!r) continue
      var txt = (r.innerText || r.textContent || '').trim()
      if (!txt || !/[¥￥₽]/.test(txt)) continue
      if (typeof r.getBoundingClientRect === 'function') {
        try {
          var rect = r.getBoundingClientRect()
          if (rect && rect.width === 0 && rect.height === 0) continue
        } catch (eRect) { /* ignore */ }
      }
      chosen = r
      break
    }
    if (!chosen) return null

    var cardTok = null, normalTok = null, origTok = null
    var plainToks = []
    var hasGreenMarker = WEB_PRICE_GREEN_RE.test(chosen.innerText || chosen.textContent || '')
    var nodes = chosen.querySelectorAll ? chosen.querySelectorAll('span, div, b, strong, p, s, del, strike') : []
    for (var ni = 0; ni < nodes.length; ni++) {
      var el = nodes[ni]
      if (!el) continue
      var elText = (el.textContent || '').replace(/\s+/g, ' ').trim()
      if (!PRICE_LEAF_RE.test(elText)) continue
      // 跳过包含子价格节点的父容器，只认最内层价格节点
      var hasPriceChild = false
      if (el.children && el.children.length) {
        for (var ci = 0; ci < el.children.length; ci++) {
          var ct = (el.children[ci].textContent || '').replace(/\s+/g, ' ').trim()
          if (PRICE_LEAF_RE.test(ct) || /\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?\s*(?:¥|￥|₽)/.test(ct)) {
            hasPriceChild = true
            break
          }
        }
      }
      if (hasPriceChild) continue
      var tok = parseMoneyToken(elText, rate)
      if (tokenCny(tok) == null) continue

      var isStrike = false
      var isGreen = false
      var isGray = false
      var cur = el
      var depth = 0
      while (cur && depth < 6) {
        var tag = String(cur.tagName || '').toUpperCase()
        if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') isStrike = true
        var st = getStyle(cur)
        if (st) {
          var td = String(st.textDecorationLine || st.textDecoration || '')
          if (/line-through/i.test(td)) isStrike = true
          if (isRgbGreen(st.backgroundColor) || isRgbGreen(st.color)) isGreen = true
        }
        if (cur === chosen) break
        cur = cur.parentElement
        depth++
      }
      if (!isStrike && !isGreen) {
        var anc = el.parentElement
        var aDepth = 0
        while (anc && anc !== chosen && aDepth < 4) {
          var at = (anc.innerText || anc.textContent || '').replace(/\s+/g, ' ').trim()
          if (at && at.length <= 160) {
            if (WEB_PRICE_GRAY_RE.test(at)) { isGray = true; break }
            if (WEB_PRICE_GREEN_RE.test(at)) { isGreen = true; break }
          }
          anc = anc.parentElement
          aDepth++
        }
      }
      if (isStrike) {
        if (!origTok) origTok = tok
      } else if (isGreen) {
        if (!cardTok) cardTok = tok
      } else if (isGray) {
        if (!normalTok) normalTok = tok
      } else {
        plainToks.push(tok)
      }
    }
    if (cardTok && !normalTok && plainToks.length) {
      var cVal = tokenCny(cardTok)
      var gteTok = plainToks.find(function (t) { return tokenCny(t) >= cVal })
      normalTok = gteTok || plainToks[0]
    } else if (!cardTok && !normalTok && plainToks.length) {
      if (hasGreenMarker && plainToks.length >= 2) {
        cardTok = plainToks[0]
        normalTok = plainToks[1]
      } else {
        normalTok = plainToks[0]
      }
    }
    // 文本行兜底（结构变化或缺少样式/子元素时）
    var textParsed = parseWebPriceText(chosen.innerText || chosen.textContent || '', rate)
    if (!cardTok && !normalTok) return textParsed
    if (textParsed) {
      if (!cardTok && textParsed.greenCny != null) cardTok = parseMoneyToken(textParsed.greenCny + ' ¥', rate)
      if (!normalTok && textParsed.grayCny != null) normalTok = parseMoneyToken(textParsed.grayCny + ' ¥', rate)
      if (!normalTok && cardTok == null && textParsed.blackCny != null) normalTok = parseMoneyToken(textParsed.blackCny + ' ¥', rate)
      if (!origTok && textParsed.originalCny != null) origTok = parseMoneyToken(textParsed.originalCny + ' ¥', rate)
    }
    return buildDomPriceResult(cardTok, normalTok, origTok, rate)
  }

  // ───────────── 2026-12-10 口径收口：售价反推统一内核 ─────────────
  // 反推与 calculateProfit 同一成本模型（fee-model：含 OGL 服务费、OGL 渠道无尾程派送费、
  // 信用卡/提现/货损杂费同费率），三套旧反推（invertSellForMargin/Loose/Kind）合并为本核：
  // 二分法（与桌面 profitModel 同法），佣金随卢布售价分档自动跳档，OGL 费随售价 clamp。
  // kind: sale 售价利润率=利润/售价；cost 成本利润率=利润/(采购+运费+国内运费+贴单)；
  //       purchase 采购利润率=利润/采购价（2026-12-04 用户口径：不含国内运费/贴单）。
  function invertSellCore(input, marginPct, kind) {
    input = input || {}
    kind = kind || 'sale'
    var rate = Math.max(1e-4, num(input.cnyToRubRate) || DEFAULT_RATE)
    var purchase = Math.max(0, num(input.purchasePriceCny) || 0)
    var domestic = Math.max(0, num(input.domesticFreightCny) || 0)
    var labeling = Math.max(0, num(input.labelingFeeCny) || 0)
    var freight = Math.max(0, num(input.freightCny) || 0)
    var target = marginPct != null ? Number(marginPct) : 30
    if (!isFinite(target)) return { ok: false, sellCny: null, reason: '请输入有效的目标利润率', kind: kind }
    if (kind === 'sale' && !(purchase > 0) && marginPct == null) {
      return { ok: false, sellCny: null, reason: '请先填写采购价', kind: kind }
    }
    if (kind === 'purchase' && !(purchase > 0)) {
      return { ok: false, sellCny: null, reason: '采购为空时采购利润率分母为 0，无法计算', kind: kind }
    }
    var D = purchase + freight + domestic + labeling
    if (kind === 'cost' && !(D > 0) && !(Math.max(0, num(input.miscRate) || 0) > 0)) {
      return { ok: false, sellCny: null, reason: '采购、运费、杂费、贴单均为 0，无法按成本利润率反推', kind: kind }
    }
    var metricOf = function (pCny) {
      var r = calculateProfit(Object.assign({}, input, {
        sellPriceCny: round2(pCny), sellPriceRub: round2(pCny * rate), cnyToRubRate: rate,
      }))
      if (kind === 'sale') return r.saleProfitRate
      if (kind === 'cost') return D > 0 ? (r.profit / D) * 100 : 1e6
      return purchase > 0 ? (r.profit / purchase) * 100 : 1e6
    }
    var lo = 0.01
    var hi = Math.max(D, purchase, 1) * 2
    var guard = 0
    while (metricOf(hi) < target && guard++ < 40) hi *= 1.6
    if (metricOf(hi) < target) return { ok: false, sellCny: null, reason: '目标利润率过高，无法反推', kind: kind }
    for (var i = 0; i < 60; i++) {
      var mid = (lo + hi) / 2
      if (metricOf(mid) >= target) hi = mid; else lo = mid
    }
    var sellCny = round2(Math.ceil(hi * 100) / 100)
    if (!(sellCny > 0) || !isFinite(sellCny)) return { ok: false, sellCny: null, reason: '无法计算有效售价', kind: kind }
    return { ok: true, sellCny: sellCny, sellRub: round2(sellCny * rate), marginPct: target, kind: kind }
  }

  function invertSellForMargin(input, marginPct) {
    return invertSellCore(input, marginPct != null ? Number(marginPct) : 30, 'sale')
  }

  /**
   * 按三种利润率口径反推售价（与 calculateProfit 同一口径，无 3.5× 底）。
   * kind: sale 售价利润率=利润/售价；cost 成本利润率=利润/(采购+运费+国内运费+贴单)；
   *       purchase 采购利润率=利润/采购价。分母为 0 或结果非有限正数时 ok=false，不返回 Infinity。
   * 售价利润率允许采购为 0（分母是售价，成本用运费+贴单即可）。
   */
  function invertSellForKind(input, marginPct, kind) {
    return invertSellCore(input, marginPct, kind)
  }

  function invertSellForMarginLoose(input, marginPct) {
    return invertSellCore(input, marginPct != null ? Number(marginPct) : 30, 'sale')
  }

  // 2026-12-27：法定 VAT 22% 价内税换算（22 / 122 = 18.03%）及四段式货号工具（对齐 core/src/offer-id-codec.cjs）
  var VAT22_RATE_PCT = 22
  var VAT22_SHARE_PCT = 18.03
  var OFFER_SOURCE_CODE_MAP = {
    ozon: 'O', ozon_copy: 'O',
    '1688': 'A', alibaba: 'A',
    pdd: 'P', pinduoduo: 'P',
    taobao: 'T', tmall: 'T',
    other: 'X',
  }
  var OFFER_MODE_CODE_MAP = {
    follow: 'F', plugin_follow: 'F',
    collect: 'C', '1688_collect': 'C',
    auto: 'A', fission: 'L', manual: 'M',
  }
  var OFFER_V2_HEAD_RE = /^[A-Z0-9]{1,8}-[OAPTX]\d+-P\d+(?:\.\d+)?-/i
  var OFFER_V2_SUFFIX_RE = /-(?:S\d+|[A-Z0-9]{2,4})[FCALM](?:V\d+)?$/i

  function vatRateToShare(ratePct) {
    var r = Number(ratePct || 0)
    if (!isFinite(r) || r <= 0) return 0
    return Math.round(((r / (100 + r)) * 100) * 100) / 100
  }

  function normalizeOfferPrefix(raw, fallback) {
    var fb = fallback == null ? 'JH' : String(fallback)
    var s = String(raw == null ? fb : raw).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
    return s || fb
  }

  function shopCodeToShort(shopCode) {
    var s = String(shopCode || '').trim().toLowerCase()
    var m = s.match(/^store(\d+)$/)
    if (m) return 'S' + m[1]
    if (/^s\d+$/i.test(s)) return s.toUpperCase()
    var clean = s.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
    return clean || 'S0'
  }

  function buildOfferBase(opts) {
    opts = opts || {}
    var pfx = normalizeOfferPrefix(opts.prefix, 'JH')
    var srcKey = String(opts.sourcePlatform || 'ozon').trim().toLowerCase()
    var srcCode = OFFER_SOURCE_CODE_MAP[srcKey] || 'O'
    var srcId = String(opts.sourceId || '').replace(/[^0-9]/g, '')
    if (!srcId) return ''
    var fNum = Number(opts.floorCny)
    if (opts.floorCny != null && opts.floorCny !== '' && isFinite(fNum) && fNum > 0) {
      return pfx + '-' + srcCode + srcId + '-P' + Math.max(1, Math.ceil(fNum))
    }
    return pfx + '-' + srcCode + srcId
  }

  function buildOfferIdV2(opts) {
    opts = opts || {}
    var base = buildOfferBase(opts)
    if (!base) return ''
    var shopShort = shopCodeToShort(opts.shopCode || 'store1')
    var modeKey = String(opts.mode || 'follow').trim().toLowerCase()
    var modeCode = OFFER_MODE_CODE_MAP[modeKey] || 'F'
    var ver = Math.max(1, Math.round(Number(opts.version) || 1))
    var verTag = ver > 1 ? ('V' + ver) : ''
    return (base + '-' + shopShort + modeCode + verTag).slice(0, 50)
  }

  function deriveStoreOfferId(baseOrOfferId, shopCode, mode, version) {
    var raw = String(baseOrOfferId || '').trim()
    if (!raw) return ''
    var base = raw
    if (OFFER_V2_HEAD_RE.test(base) && OFFER_V2_SUFFIX_RE.test(base)) {
      base = base.replace(OFFER_V2_SUFFIX_RE, '')
    }
    var shopShort = shopCodeToShort(shopCode || 'store1')
    var modeKey = String(mode || 'follow').trim().toLowerCase()
    var modeCode = OFFER_MODE_CODE_MAP[modeKey] || 'F'
    var ver = Math.max(1, Math.round(Number(version) || 1))
    var verTag = ver > 1 ? ('V' + ver) : ''
    var cleanBase = base.replace(/[^A-Za-z0-9_-]/g, '').replace(/-+$/, '')
    var suffix = '-' + shopShort + modeCode + verTag
    return (cleanBase.slice(0, Math.max(0, 50 - suffix.length)) + suffix).slice(0, 50)
  }

  function buildOfferSku(prefix, sku, floorCny) {
    var pre = String(prefix == null ? '' : prefix).trim()
    var mid = String(sku == null ? '' : sku).trim()
    if (!mid) return ''
    var tail = (floorCny != null && isFinite(Number(floorCny))) ? String(Math.round(Number(floorCny))) : ''
    var parts = []
    if (pre) parts.push(pre)
    parts.push(mid)
    if (tail) parts.push(tail)
    return parts.join('-')
  }

  var RU_MONTH_RE_SRC = '(?:январ[а-я]*|феврал[а-я]*|март[а-я]*|апрел[а-я]*|ма[яйе]|июн[а-я]*|июл[а-я]*|август[а-я]*|сентябр[а-я]*|октябр[а-я]*|ноябр[а-я]*|декабр[а-я]*)'
  var RU_MONTH_PREFIXES = [
    ['январ', 1], ['феврал', 2], ['март', 3], ['апрел', 4],
    ['ма', 5], ['июн', 6], ['июл', 7], ['август', 8],
    ['сентябр', 9], ['октябр', 10], ['ноябр', 11], ['декабр', 12],
  ]

  function ruMonthNum(word) {
    var w = String(word || '').toLowerCase()
    for (var i = 0; i < RU_MONTH_PREFIXES.length; i++) {
      if (w.indexOf(RU_MONTH_PREFIXES[i][0]) === 0) return RU_MONTH_PREFIXES[i][1]
    }
    return 0
  }

  function daysUntilMonthDay(mon, day, today, explicitYear) {
    if (!(mon >= 1 && mon <= 12 && day >= 1 && day <= 31)) return null
    var yr = today.getFullYear()
    if (explicitYear != null && isFinite(explicitYear)) {
      yr = explicitYear < 100 ? (2000 + explicitYear) : explicitYear
      var exact = new Date(yr, mon - 1, day)
      var exactDiff = Math.round((exact.getTime() - today.getTime()) / 86400000)
      return exactDiff >= 0 ? exactDiff : null
    }
    var target = new Date(yr, mon - 1, day)
    if (target.getTime() < today.getTime() - 15 * 86400000) {
      target = new Date(yr + 1, mon - 1, day)
    }
    var diff = Math.round((target.getTime() - today.getTime()) / 86400000)
    return diff >= 0 ? diff : null
  }

  /**
   * 零成本本地解析俄文/中文送达文案（2026-12-28 增强）：
   * 返回 { label, days, shipDays, isLocalBySpeed, isLocalWarehouse, speedTier, reason }。
   * 例：Доставим 3 января (2026-12-28) → label:'1月3日送达', days:6, isLocalBySpeed:true, speedTier:'local'
   */
  function parseDeliveryInfo(raw, nowDate) {
    var rawStr = String(raw == null ? '' : raw).replace(/\s+/g, ' ').trim()
    var empty = { label: '', days: null, shipDays: null, isLocalBySpeed: false, isLocalWarehouse: false, speedTier: '', reason: '' }
    if (!rawStr || /^[—–\-]+$/.test(rawStr)) return empty

    var base = nowDate ? new Date(nowDate) : new Date()
    var today = new Date(base.getFullYear(), base.getMonth(), base.getDate())
    var lower = rawStr.toLowerCase()
    var isLocalWarehouse = /со склада ozon|склад ozon|\bfbo\b/i.test(rawStr)

    var label = ''
    var days = null
    var shipDays = null

    // 1. 相对词（俄文/中文）
    if (/сегодня/.test(lower) || /今天/.test(rawStr)) {
      label = '今天送达'
      days = 0
    } else if (/послезавтра/.test(lower) || /后天/.test(rawStr)) {
      label = '后天送达'
      days = 2
    } else if (/завтра/.test(lower) || /明天/.test(rawStr)) {
      label = '明天送达'
      days = 1
    }

    // 2. 发货时效（如 Отправим в течение 2 дней / Отгрузка за 3 дня / 3天内发货）
    if (!label) {
      var mRuShip = lower.match(/(?:отправ[а-я]*|отгруз[а-я]*)[^0-9]{0,24}(\d{1,2})\s*(?:дн[а-я]*|день|суток)/)
      var mZhShip = rawStr.match(/(\d{1,2})\s*天(?:内|左右)?发货/)
      if (mRuShip) {
        shipDays = parseInt(mRuShip[1], 10)
        label = shipDays + '天内发货'
      } else if (mZhShip) {
        shipDays = parseInt(mZhShip[1], 10)
        label = shipDays + '天内发货'
      }
    }

    // 3. 相对送达天数（如 Доставим через 3 дня / за 5 дней / 3天后送达）
    if (!label) {
      var mRuDays = lower.match(/(через|за|в\s+течение)\s+(\d{1,2})\s*(?:дн[а-я]*|день|суток)/)
      var mZhDays = rawStr.match(/(\d{1,2})\s*天(内|后)?送达/)
      if (mRuDays) {
        days = parseInt(mRuDays[2], 10)
        label = days + (/через/.test(mRuDays[1]) ? '天后送达' : '天内送达')
      } else if (mZhDays) {
        days = parseInt(mZhDays[1], 10)
        label = days + (mZhDays[2] === '后' ? '天后送达' : '天内送达')
      }
    }

    // 4. 跨月俄文日期区间（如 Доставим 28 декабря – 3 января）
    if (!label) {
      var reCross = new RegExp('(\\d{1,2})\\s+(' + RU_MONTH_RE_SRC + ')\\s*[–—\\-]\\s*(\\d{1,2})\\s+(' + RU_MONTH_RE_SRC + ')', 'i')
      var mCross = rawStr.match(reCross)
      if (mCross) {
        var d1c = parseInt(mCross[1], 10)
        var m1c = ruMonthNum(mCross[2])
        var d2c = parseInt(mCross[3], 10)
        var m2c = ruMonthNum(mCross[4])
        if (m1c && m2c) {
          label = m1c + '月' + d1c + '日-' + m2c + '月' + d2c + '日送达'
          days = daysUntilMonthDay(m1c, d1c, today)
        }
      }
    }

    // 5. 同月俄文日期区间（如 Доставим 3–5 января）
    if (!label) {
      var reSame = new RegExp('(\\d{1,2})\\s*[–—\\-]\\s*(\\d{1,2})\\s+(' + RU_MONTH_RE_SRC + ')', 'i')
      var mSame = rawStr.match(reSame)
      if (mSame) {
        var d1s = parseInt(mSame[1], 10)
        var d2s = parseInt(mSame[2], 10)
        var ms = ruMonthNum(mSame[3])
        if (ms) {
          label = ms + '月' + d1s + '日-' + d2s + '日送达'
          days = daysUntilMonthDay(ms, d1s, today)
        }
      }
    }

    // 6. 单个俄文日期（如 Доставим 3 января / С 15 января / 3 февраля）
    if (!label) {
      var reSingle = new RegExp('(\\d{1,2})\\s+(' + RU_MONTH_RE_SRC + ')', 'i')
      var mSingle = rawStr.match(reSingle)
      if (mSingle) {
        var dayS = parseInt(mSingle[1], 10)
        var monS = ruMonthNum(mSingle[2])
        if (monS) {
          label = monS + '月' + dayS + '日送达'
          days = daysUntilMonthDay(monS, dayS, today)
        }
      }
    }

    // 7. 俄式/ISO 数字日期（DD.MM[.YYYY] 或 YYYY-MM-DD）
    if (!label) {
      var mIso = rawStr.match(/(\d{4})-(\d{1,2})-(\d{1,2})/)
      var mDot = rawStr.match(/\b(\d{1,2})\.(\d{1,2})(?:\.(\d{2,4}))?\b/)
      if (mIso) {
        var yrI = parseInt(mIso[1], 10)
        var monI = parseInt(mIso[2], 10)
        var dayI = parseInt(mIso[3], 10)
        if (monI >= 1 && monI <= 12 && dayI >= 1 && dayI <= 31) {
          label = monI + '月' + dayI + '日送达'
          days = daysUntilMonthDay(monI, dayI, today, yrI)
        }
      } else if (mDot) {
        var dayD = parseInt(mDot[1], 10)
        var monD = parseInt(mDot[2], 10)
        var yrD = mDot[3] ? parseInt(mDot[3], 10) : null
        if (monD >= 1 && monD <= 12 && dayD >= 1 && dayD <= 31) {
          label = monD + '月' + dayD + '日送达'
          days = daysUntilMonthDay(monD, dayD, today, yrD)
        }
      }
    }

    // 8. 兜底中文标准化（保留原有口径）
    if (!label) {
      var s = rawStr
      s = s.replace(/(\d)\s+(?=月|日)/g, '$1').replace(/(月|日)\s+(?=\d)/g, '$1')
      s = s.replace(/^(?:我们|咱们|本店|卖家|商家|店铺|该卖家|此卖家)\s*/, '')
      s = s.replace(/^(?:预计|预估|将要|即将|将|会|可以|可)\s*(?:于|在)?\s*/, '')
      s = s.replace(/^(?:于|在)\s*/, '')
      s = s.replace(/交货|送到|发货|配送|抵达|到达|送抵|送出/g, '送达')
      s = s.replace(/送达(?:时间|日期)$/, '送达')
      if (/(\d{1,2}月\d{1,2}日|\d{4}-\d{1,2}-\d{1,2}|今天|明天|后天)/.test(s) && !/送达$/.test(s)) s += '送达'
      label = s
      var mZhDate = label.match(/(\d{1,2})月(\d{1,2})日/)
      if (mZhDate) {
        days = daysUntilMonthDay(parseInt(mZhDate[1], 10), parseInt(mZhDate[2], 10), today)
      }
    }

    var isLocalBySpeed = (days != null && days >= 0 && days <= 7) || (shipDays != null && shipDays >= 0 && shipDays <= 3)
    var speedTier = ((days != null && days >= 0 && days <= 3) || (shipDays != null && shipDays >= 0 && shipDays <= 3))
      ? 'rush'
      : (days != null && days >= 4 && days <= 7 ? 'local' : '')
    var reason = ''
    if (shipDays != null && shipDays >= 0 && shipDays <= 3) reason = '3天内发货'
    else if (days != null && days >= 0 && days <= 3) reason = '3天内送达'
    else if (days != null && days >= 0 && days <= 7) reason = '7天内送达'

    return {
      label: label,
      days: days,
      shipDays: shipDays,
      isLocalBySpeed: isLocalBySpeed,
      isLocalWarehouse: isLocalWarehouse,
      speedTier: speedTier,
      reason: reason,
    }
  }

  /**
   * 送达文案统一口径（2026-12-04 用户要求，2026-12-28 支持俄文自动转中文）：
   * 表格「预估送达日期」列只显示「X月X日送达」，去掉「我们将于」「交货/送到」等各店表述差异。
   * 例：我们将于12月22日交货 → 12月22日送达；Доставим 3 января → 1月3日送达。
   */
  function deliveryLabel(raw) {
    return parseDeliveryInfo(raw).label
  }

  function sellerDeliveryRaw(s) {
    var raw = ''
    if (!s) return ''
    if (s.deliveryRaw) raw = String(s.deliveryRaw)
    else if (s.delivery) raw = String(s.delivery)
    else {
      var adv = s.advantages
      if (Array.isArray(adv)) {
        var d = adv.find(function (x) { return x && x.key === 'delivery' })
        var head = d && d.contentRs && d.contentRs.headRs && d.contentRs.headRs[0]
        if (head && head.content) raw = String(head.content)
        else if (d && (d.text || d.title || d.content)) raw = String(d.text || d.title || d.content)
      }
      if (!raw) raw = firstText(s.deliveryTime, s.deliveryText, s.time, '')
    }
    return raw
  }

  function sellerDeliveryText(s) {
    return deliveryLabel(sellerDeliveryRaw(s))
  }

  function sellerRegionText(s) {
    if (!s) return ''
    if (s.region) return String(s.region)
    var creds = s.credentials
    if (Array.isArray(creds) && creds.length) {
      var cn = creds.some(function (e) {
        var t = String(e == null ? '' : e)
        return /^CN([,\s]|$)/i.test(t) || t.indexOf('中国') >= 0 || t.toUpperCase().indexOf('CHINA') >= 0
      })
      if (cn) return '中国'
      var ru = creds.some(function (e) {
        var t = String(e == null ? '' : e)
        var up = t.toUpperCase()
        return /^RU([,\s]|$)/i.test(t) || t.indexOf('俄罗斯') >= 0 || up.indexOf('RUSSIA') >= 0 || /РОССИ/i.test(t)
      })
      if (ru) return '俄罗斯'
      return '海外'
    }
    return firstText(s.country, s.countryName, s.location, '')
  }

  function pickUrlToken(v) {
    if (!v) return ''
    if (typeof v === 'string') return v
    if (typeof v === 'object') return firstText(v.url, v.src, v.link, v.href, '')
    return ''
  }

  function ozonAbsUrl(u) {
    var s = String(u || '').trim()
    if (!s) return ''
    if (s.charAt(0) === '/') s = 'https://www.ozon.ru' + s
    try {
      var x = new URL(s)
      if ((x.protocol === 'https:' || x.protocol === 'http:') && /(^|\.)ozon\.ru$/i.test(x.hostname)) return x.href
    } catch (e) { /* ignore */ }
    return ''
  }

  function parseSellerOffer(s, rate) {
    rate = rate || DEFAULT_RATE
    s = s || {}
    var priceObj = (s.price && typeof s.price === 'object') ? s.price : {}
    // 小熊 FETCH_SELLER_LIST：绿标=price.cardPrice.price，黑标=price.price（normalPrice），另存 originalPrice 但不作为列表列
    var cardTok = parseMoneyToken(
      firstDefined(priceObj.cardPrice && (priceObj.cardPrice.price || priceObj.cardPrice), s.cardPrice, s.greenPrice),
      rate
    )
    var normalTok = parseMoneyToken(
      firstDefined(
        typeof priceObj.price === 'string' || typeof priceObj.price === 'number' ? priceObj.price : (priceObj.price && priceObj.price.price),
        s.normalPrice,
        (typeof s.price === 'string' || typeof s.price === 'number') ? s.price : null
      ),
      rate
    )
    var origTok = parseMoneyToken(firstDefined(priceObj.originalPrice, s.originalPrice), rate)
    var cls = classifyOfferPrices(tokenCny(cardTok), tokenCny(normalTok))
    var greenFromCard = cls.mode === 'subsidy'
    var greenCny = cls.greenCny
    var grayCny = cls.grayCny
    var blackCny = cls.blackCny
    var originalCny = tokenCny(origTok)
    var est = estimateBackendPrice(greenCny, grayCny, blackCny)
    var sortCny = greenCny != null ? greenCny : blackCny
    var sellCny = est.value != null ? est.value : (sortCny != null ? sortCny : originalCny)
    var sellRub = (sellCny != null && rate) ? round2(sellCny * rate) : (cardTok.rub != null ? cardTok.rub : normalTok.rub)
    var sellerObj = (s.seller && typeof s.seller === 'object') ? s.seller : {}
    var productObj = (s.product && typeof s.product === 'object') ? s.product : {}
    var monthly = firstDefined(
      s.monthSales, s.monthlySales, s.soldCount, s.sales, s.ordersCount,
      s.salesCount, sellerObj.soldCount, sellerObj.monthSales, productObj.soldCount
    )
    var shelf = firstText(
      s.createDate, s.createdAt, s.nullableCreateDate, s.shelfDate, s.publishedAt, s.date,
      sellerObj.createDate, productObj.createDate, productObj.createdAt
    )
    var logo = firstText(
      s.logo, s.logoUrl, s.image, s.imageUrl, s.avatar, s.avatarUrl, s.logoImageUrl, s.icon,
      sellerObj.logo, sellerObj.logoUrl, sellerObj.avatar, sellerObj.image, sellerObj.icon, ''
    )
    var cover = firstText(
      s.coverImage, s.productImage, s.productCover, s.preview, s.cover, s.picture, s.photo,
      productObj.coverImage, productObj.image, productObj.preview,
      Array.isArray(s.images) && s.images[0], Array.isArray(s.pictures) && s.pictures[0], ''
    )
    if (cover && typeof cover === 'object') cover = pickUrlToken(cover)
    var sellerId = s.id != null ? String(s.id) : String(s.sellerId || sellerObj.id || '')
    var sku = s.sku != null && s.sku !== '' ? String(s.sku) : (productObj.sku != null ? String(productObj.sku) : '')
    var shopUrl = ozonAbsUrl(s.link || (s.seller && s.seller.link) || sellerObj.link || (sellerId && /^\d+$/.test(sellerId) ? ('/seller/' + sellerId + '/') : ''))
    var productUrl = ozonAbsUrl(s.productLink || productObj.link || productObj.url || (sku ? ('/product/' + sku + '/') : ''))
    var rating = s.rating && typeof s.rating === 'object' ? s.rating.totalScore : s.rating
    var reviewsCount = s.rating && typeof s.rating === 'object' ? s.rating.reviewsCount : s.reviewsCount
    return {
      name: firstText(s.name, s.sellerName, s.title, sellerObj.name, ''),
      sku: sku,
      sellerId: sellerId,
      logo: logo,
      coverImage: cover,
      subtitle: firstText(s.subtitle, s.productName, s.offerTitle, productObj.name, productObj.title, ''),
      link: shopUrl,
      productLink: productUrl,
      region: sellerRegionText(s),
      deliveryRaw: sellerDeliveryRaw(s),
      delivery: sellerDeliveryText(s),
      rating: rating == null || rating === '' ? null : num(rating),
      reviewsCount: reviewsCount == null || reviewsCount === '' ? null : num(reviewsCount),
      sellCny: sellCny != null ? Number(sellCny) : null,
      sellRub: sellRub != null ? Number(sellRub) : null,
      greenCny: greenCny != null ? Number(greenCny) : null,
      grayCny: grayCny != null ? Number(grayCny) : null,
      blackCny: blackCny != null ? Number(blackCny) : null,
      originalCny: originalCny != null ? Number(originalCny) : null,
      backendCny: est.value != null ? Number(est.value) : null,
      backendBranch: est.branch,
      backendFormula: est.formula,
      sortCny: sortCny != null ? Number(sortCny) : null,
      priceMode: cls.mode,
      greenFromCard: !!greenFromCard,
      monthlySales: monthly == null || monthly === '' ? null : num(monthly),
      shelfDate: shelf || '',
      credentials: Array.isArray(s.credentials) ? s.credentials : [],
    }
  }

  function extractOtherOffersSummaryFromDom(root, rate) {
    root = root || (typeof document !== 'undefined' ? document : null)
    rate = rate || DEFAULT_RATE
    var out = { count: 0, minPrice: null, productId: '' }
    if (!root) return out

    function parseSummaryText(raw) {
      var text = String(raw || '').replace(/\s+/g, ' ').trim()
      if (!text) return null
      var res = { count: 0, minPrice: null }
      var pm = text.match(/(?:从|от|from)\s*(\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?\s*(?:¥|￥|₽))/i)
      if (pm) {
        var tok = parseMoneyToken(pm[1], rate)
        var cny = tokenCny(tok)
        if (cny != null && cny > 0) res.minPrice = cny
      }
      var stripped = text.replace(/\d[\d\s\u00a0\u202f]*(?:[.,]\d{1,2})?\s*(?:¥|￥|₽)/g, ' ')
      var countPatterns = [
        /(?:低价推荐|更便宜还是更快|还有更低)[^\d]{0,24}(\d[\d\s]{0,5})/,
        /other offers[^\d]{0,12}(\d[\d\s]{0,6})/i,
        /(\d[\d\s]{0,6})\s*(?:предложен|предложени|продавц|seller|продавцов|offers?)/i,
        /还有\s*(\d[\d\s]{0,6})\s*个?(?:卖家|报价|跟卖)/,
        /跟卖[^\d]{0,8}(\d[\d\s]{0,6})/,
      ]
      for (var i = 0; i < countPatterns.length; i++) {
        var m = stripped.match(countPatterns[i])
        if (m) {
          var n = parseInt(String(m[1]).replace(/\s/g, ''), 10)
          if (n > 1 && n < 100000) { res.count = n; break }
        }
      }
      if (!res.count && /(?:低价推荐|更便宜还是更快|Дешевле\s+или\s+быстрее|Есть\s+дешевле|other\s+offers|cheaper)/i.test(text)) {
        var tail = stripped.match(/(\d{1,5})\s*[>›»]?\s*$/)
        if (tail) {
          var tn = parseInt(tail[1], 10)
          if (tn > 1 && tn < 100000) res.count = tn
        }
      }
      return (res.count || res.minPrice != null) ? res : null
    }

    if (root.querySelectorAll) {
      try {
        var links = root.querySelectorAll('a[href*="otherOffersFromSellers"]')
        for (var li = 0; li < links.length; li++) {
          var href = String((links[li].getAttribute && links[li].getAttribute('href')) || links[li].href || '')
          var pidM = href.match(/[?&]product_id=(\d{6,})/)
          if (pidM && !out.productId) out.productId = pidM[1]
          var ls = parseSummaryText(links[li].innerText || links[li].textContent || '')
          if (ls) {
            if (!out.count && ls.count) out.count = ls.count
            if (out.minPrice == null && ls.minPrice != null) out.minPrice = ls.minPrice
          }
        }
      } catch (eL) { /* ignore */ }
      try {
        var widgets = root.querySelectorAll('[data-widget="webBestSeller"], [data-widget="webOtherOffers"], [data-widget="webMoreSellers"], [data-widget="webLowPriceRecommendation"]')
        for (var wi = 0; wi < widgets.length; wi++) {
          var ws = parseSummaryText(widgets[wi].innerText || widgets[wi].textContent || '')
          if (ws) {
            if (ws.count > out.count) out.count = ws.count
            if (out.minPrice == null && ws.minPrice != null) out.minPrice = ws.minPrice
          }
        }
      } catch (eW) { /* ignore */ }
    }

    if ((!out.count || out.minPrice == null) && root.body) {
      var bodyText = (root.body.innerText || root.body.textContent || '').replace(/\s+/g, ' ')
      var zhBlock = bodyText.match(/(?:低价推荐|更便宜还是更快|还有更低)[\s\S]{0,60}/)
      if (zhBlock) {
        var bs = parseSummaryText(zhBlock[0])
        if (bs) {
          if (!out.count && bs.count) out.count = bs.count
          if (out.minPrice == null && bs.minPrice != null) out.minPrice = bs.minPrice
        }
      }
      if (!out.count) {
        var fallback = parseSummaryText(bodyText)
        if (fallback && fallback.count) out.count = fallback.count
        if (out.minPrice == null && fallback && fallback.minPrice != null) out.minPrice = fallback.minPrice
      }
    }
    return out
  }

  function extractSellerCountFromDom(root) {
    return extractOtherOffersSummaryFromDom(root).count
  }

  function formatFollowText(offers) {
    if (!offers || !offers.count) return '暂无数据'
    var names = (offers.sellers || []).map(function (s) {
      return typeof s === 'string' ? s : (s && s.name)
    }).filter(Boolean)
    var count = offers.count
    if (!names.length) return count + '个卖家'
    var head = names[0]
    if (head.length > 10) head = head.slice(0, 9) + '...'
    return head + '等' + count + '个卖家'
  }

  function volumetricWeightG(lengthCm, widthCm, heightCm, divisor) {
    var L = Math.max(0, num(lengthCm) || 0)
    var W = Math.max(0, num(widthCm) || 0)
    var H = Math.max(0, num(heightCm) || 0)
    var div = divisor || VOLUME_DIVISOR
    if (L <= 0 || W <= 0 || H <= 0 || div <= 0) return 0
    return Math.round(L * W * H / div * 1000)
  }

  /** 边长从大到小排序后：最长边≤200cm（2m），另两边≤80cm 则不算超长、OGL 可运。 */
  function sortDimsCm(lengthCm, widthCm, heightCm) {
    var arr = [num(lengthCm) || 0, num(widthCm) || 0, num(heightCm) || 0].sort(function (a, b) { return b - a })
    return { longest: arr[0], mid: arr[1], shortest: arr[2] }
  }

  function isOversized(lengthCm, widthCm, heightCm) {
    var d = sortDimsCm(lengthCm, widthCm, heightCm)
    if (!(d.longest > 0 || d.mid > 0 || d.shortest > 0)) return false
    return d.longest > 200 || d.mid > 80 || d.shortest > 80
  }

  function isOglShippable(lengthCm, widthCm, heightCm, weightG) {
    var w = num(weightG) || 0
    if (w > 35000) return false
    if (!(num(lengthCm) || num(widthCm) || num(heightCm))) return true
    return !isOversized(lengthCm, widthCm, heightCm)
  }

  /** 类目只保留中文名：如 "House & Garden/室内贴纸" → "室内贴纸"。无中文则原样。 */
  function categoryChineseName(v) {
    var s = String(v == null ? '' : v).trim()
    if (!s || s === '暂无数据') return ''
    var parts = s.split(/[\/|｜>›→]+/).map(function (x) { return x.trim() }).filter(Boolean)
    var cjk = parts.filter(function (p) { return /[\u4e00-\u9fff]/.test(p) })
    if (cjk.length) return cjk[cjk.length - 1]
    return parts.length ? parts[parts.length - 1] : s
  }

  function isCjkText(v) {
    return /[\u4e00-\u9fff]/.test(String(v == null ? '' : v))
  }

  function crumbName(v) {
    if (v == null) return ''
    if (typeof v === 'string') return v.trim()
    return String(v.name || v.text || v.title || '').trim()
  }

  function chineseCategoryTokens(list) {
    var skip = /^(ozon|home|главная|首页|主页|каталог|catalog|все категории|所有类目|ozon\.ru)$/i
    var out = []
    ;(Array.isArray(list) ? list : []).forEach(function (item) {
      var n = crumbName(item)
      if (!n || skip.test(n) || !isCjkText(n)) return
      if (out.indexOf(n) < 0) out.push(n)
    })
    return out
  }

  /**
   * 类目展示为「一级中文/三级中文」。只用官方已有的中文名，不翻译英文（如 House & Garden）。
   * 优先 PDP 面包屑中的中文节点，其次 what_to_sell 的中文 category1/category3。
   */
  function categoryZhPath(card, item) {
    card = card || {}
    item = item || {}
    var crumbs = []
    function pushAll(arr) {
      (Array.isArray(arr) ? arr : []).forEach(function (x) { crumbs.push(x) })
    }
    pushAll(card.breadcrumbs)
    pushAll(item.breadcrumbs)
    if (typeof card.category === 'string' && /[\/|｜>›→]/.test(card.category)) {
      pushAll(card.category.split(/[\/|｜>›→]+/))
    }
    var zhCrumbs = chineseCategoryTokens(crumbs)
    var l1Api = isCjkText(card.category1) ? String(card.category1).trim() : ''
    var l3Api = isCjkText(card.category3) ? String(card.category3).trim() : (isCjkText(card.category2) ? String(card.category2).trim() : '')
    var l1 = zhCrumbs.length ? zhCrumbs[0] : l1Api
    // 有完整中文面包屑时取一级/三级（下标 0 与 2）；仅两级则用一级/末级；不要把第四级叶子或品牌当成三级
    var l3 = ''
    if (zhCrumbs.length >= 3) l3 = zhCrumbs[2]
    else if (zhCrumbs.length === 2) l3 = zhCrumbs[1]
    else if (zhCrumbs.length === 1) l3 = zhCrumbs[0]
    else l3 = l3Api || categoryChineseName(card.category)
    var text = ''
    if (l1 && l3 && l1 !== l3) text = l1 + '/' + l3
    else text = l1 || l3 || ''
    var source = []
    if (zhCrumbs.length) source.push('breadcrumbs')
    if (l1Api || l3Api) source.push('what_to_sell')
    return {
      text: text,
      l1: l1 || '',
      l3: (l3 && l3 !== l1) ? l3 : (l3 || ''),
      source: source.join('+') || 'none',
      crumbs: zhCrumbs,
      rawCategory1: card.category1 || '',
      rawCategory3: card.category3 || '',
    }
  }

  function profitColorBand(ratePct, profitAmt) {
    var rate = (ratePct == null || ratePct === '') ? null : Number(ratePct)
    var amt = (profitAmt == null || profitAmt === '') ? null : Number(profitAmt)
    if ((amt != null && isFinite(amt) && amt < 0) || (rate != null && isFinite(rate) && rate < 10)) return 'red'
    if (rate == null || !isFinite(rate)) return ''
    if (rate <= 20) return 'yellow'
    if (rate <= 35) return 'green'
    return 'blue'
  }

  function shelfColorBand(days) {
    var d = Number(days)
    if (days == null || days === '' || !isFinite(d)) return ''
    if (d <= 90) return 'green'
    if (d <= 120) return 'yellow'
    return 'gray'
  }

  function redeemColorBand(v) {
    var n = Number(v)
    if (v == null || v === '' || !isFinite(n)) return ''
    if (n < 80) return 'red'
    if (n < 90) return 'yellow'
    if (n < 95) return 'green'
    return 'blue'
  }

  function ctrColorBand(v) {
    var n = Number(v)
    if (v == null || v === '' || !isFinite(n)) return ''
    if (n < 2) return 'red'
    if (n < 5) return 'yellow'
    if (n < 10) return 'green'
    return 'blue'
  }

  function atcColorBand(v) {
    var n = Number(v)
    if (v == null || v === '' || !isFinite(n)) return ''
    if (n < 10) return 'red'
    if (n < 20) return 'yellow'
    if (n < 30) return 'green'
    return 'blue'
  }

  function cvoColorBand(v) {
    var n = Number(v)
    if (v == null || v === '' || !isFinite(n)) return ''
    if (n < 0.3) return 'red'
    if (n < 1) return 'yellow'
    if (n < 2) return 'green'
    return 'blue'
  }

  function isBranded(brand) {
    var n = normalizeBrandName(brand)
    return !!(n && n !== '无品牌')
  }

  /**
   * 新品上限（天）：≤ 该天数算新品，超过算老品。
   * 全站唯一口径——列表卡丝带/徽标、详情页面板标签、上架时间配色都读这一个值。
   * 2026-12-04：按用户口径收紧到 90 天（列表卡右上角「新品」丝带也用这个值）。
   * 以后要放宽/收紧新品定义，只改这里。
   */
  var NEW_PRODUCT_MAX_DAYS = 90

  /**
   * 上架天数分桶（只看出创建/上架天数，不再要求 28 天内有订单）：
   * ≤30 30天新品；≤NEW_PRODUCT_MAX_DAYS（当前 90）90天新品；其余老品。
   */
  function productAgeTag(createDays) {
    var days = num(createDays)
    if (days == null || days < 0) return null
    if (days <= 30) return { key: 'new30', label: '30天新品', days: days }
    if (days <= NEW_PRODUCT_MAX_DAYS) return { key: 'new90', label: '90天新品', days: days }
    return { key: 'old', label: '老品', days: days }
  }

  /** 新品：商品卡创建于近 28 天内，且近 28 天订购量>0。超过 28 天即使仍有单也不打新品。 */
  function isNewProduct(createDays, soldCount) {
    var days = num(createDays)
    var sold = num(soldCount)
    return days != null && days >= 0 && days <= 28 && sold != null && sold > 0
  }

  /**
   * 统一的新/老品展示文案（列表卡徽标用）：新品返回「N天新品」，老品返回空串。
   * 老品判定完全复用 productAgeTag（>120 天为老品），保证全站一套口径。
   */
  function ageBadgeText(createDays) {
    var tag = productAgeTag(createDays)
    if (!tag || tag.key === 'old') return ''
    return tag.days + '天新品'
  }

  /**
   * 2026-12-28 列表卡右上角圆角生命周期标签：
   * ≤30天：N天新品（绿实心）；31–90天：N天新品（浅蓝）；91–180天：成长期（浅灰蓝）；>180天：老品（中性灰）。
   */
  function productAgeBadge(createDays) {
    var days = num(createDays)
    if (days == null || days < 0) return null
    var d = Math.round(days)
    if (d <= 30) return { key: 'new30', label: d + '天新品', cls: 'age-new30', tip: '30天内新品（已上架 ' + d + ' 天）' }
    if (d <= NEW_PRODUCT_MAX_DAYS) return { key: 'new90', label: d + '天新品', cls: 'age-new90', tip: '90天内新品（已上架 ' + d + ' 天）' }
    if (d <= 180) return { key: 'mid', label: '成长期', cls: 'age-mid', tip: '成长期商品（已上架 ' + d + ' 天，91–180天）' }
    return { key: 'old', label: '老品', cls: 'age-old', tip: '老品（已上架 ' + d + ' 天，>180天）' }
  }

  function rubToCny(rub, fxRate) {
    var r = num(rub)
    if (r == null || r <= 0) return null
    var fx = num(fxRate)
    var eff = (fx != null && fx > 0) ? fx : DEFAULT_FX_RUB_PER_CNY
    var cny = eff > 1 ? (r / eff) : (r * eff)
    return Math.round(cny * 100) / 100
  }

  /**
   * 跟卖建议三档文案，阈值与 scoreFollowWorth 的分档严格对齐：
   * ≥55 推荐跟卖（含「值得跟」「可以跟」）；40-54 一般；<40 不推荐跟卖。
   * 以后调分档只需改这里 + scoreFollowWorth，两处不会各说各话。
   */
  function followAdviceLabel(score, opts) {
    if (opts && opts.abnormalPrice) return { key: 'no', label: '异常低价·观望', mode: 'abnormal_price' }
    var s = num(score)
    if (s == null) return { key: 'wait', label: '暂缓打分', mode: 'wait' }
    var refined = !!(opts && opts.canCopy === false)
    var isLocal = !!(opts && (opts.isLocalProduct || opts.hasRussianLocalSeller))
    var highReturn = !!(opts && opts.highReturn)
    var branded = !!(opts && opts.isBranded)
    if (isLocal) {
      if (highReturn || branded || s < 55) return { key: 'no', label: '不推荐跟卖', mode: 'local_block' }
      return { key: 'mid', label: '本土·仅精铺', mode: 'local_refined' }
    }
    if (highReturn) {
      if (s >= 55) return { key: 'mid', label: refined ? '谨慎精铺·高退货' : '谨慎·高退货', mode: 'high_return' }
      return { key: 'no', label: refined ? '不推荐精铺' : '不推荐跟卖', mode: 'high_return' }
    }
    if (s >= 55) return { key: 'yes', label: refined ? '推荐精铺' : '推荐跟卖', mode: refined ? 'refined' : 'follow' }
    if (s >= 40) return { key: 'mid', label: refined ? '一般·可精铺' : '一般', mode: refined ? 'refined' : 'follow' }
    return { key: 'no', label: refined ? '不推荐精铺' : '不推荐跟卖', mode: refined ? 'refined' : 'follow' }
  }

  /**
   * 2026-12-28 风险与不推荐原因诊断（列表卡右上角「高退货率」+ 不推荐/本土禁跟卖原因标签）：
   * 退货/取消率 ≥20% 直接标「高退货率」；本土发货/本土卖家标「本土店·禁跟卖」；
   * 同时按优先级输出竞争过多/销量过低/转化偏低/流量过小/异常低价/有品牌。
   */
  function diagnoseCardRisks(card, worth, opts) {
    card = card || {}
    opts = opts || {}
    var cancelRate = null
    if (card.nullableRedemptionRate != null && card.nullableRedemptionRate !== '' && isFinite(Number(card.nullableRedemptionRate))) {
      cancelRate = Number(card.nullableRedemptionRate)
    } else {
      var redRaw = num(card.redemptionShare != null ? card.redemptionShare : card.redemptionRate)
      if (redRaw != null) {
        var redeem = redRaw > 1 ? redRaw : redRaw * 100
        cancelRate = Math.max(0, round2(100 - redeem))
      }
    }
    var sellers = num(card.sellerNum != null ? card.sellerNum : (card.follow_count != null ? card.follow_count : (opts.follow && opts.follow.count)))
    var sold = num(card.soldCount)
    var convRaw = num(card.convViewToOrder)
    var conv = convRaw == null ? null : (convRaw > 1 ? convRaw / 100 : convRaw)
    var views = num(card.views != null ? card.views : card.qtyViewPdp)
    var highReturn = cancelRate != null && cancelRate >= 20
    var isLocal = !!(opts.isLocalProduct || opts.hasRussianLocalSeller || (opts.follow && opts.follow.hasRussianLocalSeller === true))
    var branded = isBranded(card.brand)
    var scoreVal = worth && worth.score != null ? num(worth.score) : null
    var reasons = []
    if (worth && worth.abnormalPrice) {
      reasons.push({ key: 'abnormal_price', label: '异常低价', cls: 'risk', tip: '售价低于 300₽ 异常低价线' })
    }
    if (isLocal) {
      reasons.push({ key: 'local_seller', label: '本土店·禁跟卖', cls: 'risk', tip: '俄罗斯本土发货/本土卖家在售，严禁直接跟卖，如需切入仅可差异化精铺' })
    }
    if (highReturn) {
      reasons.push({ key: 'high_return', label: '高退货率', cls: 'risk', tip: '退货/取消率 ' + round2(cancelRate) + '%（≥20% 警戒线）' })
    }
    if (branded && (isLocal || highReturn || (scoreVal != null && scoreVal < 55))) {
      reasons.push({ key: 'branded', label: '有品牌', cls: 'warn', tip: '存在品牌（' + String(card.brand) + '），跟卖/精铺需防侵权' })
    }
    if (sellers != null && sellers > 50) {
      reasons.push({ key: 'high_comp', label: '竞争过多', cls: 'warn', tip: '已有 ' + Math.round(sellers) + ' 家跟卖，红海竞争' })
    }
    if (sold != null && sold < 10) {
      reasons.push({ key: 'low_sales', label: '销量过低', cls: 'warn', tip: '28天销量仅 ' + Math.round(sold) + ' 件（<10件）' })
    }
    if (conv != null && conv < 0.01) {
      reasons.push({ key: 'low_conv', label: '转化偏低', cls: 'warn', tip: '展示下单转化率 ' + (conv * 100).toFixed(2) + '%（<1%）' })
    }
    if (views != null && views < 1000) {
      reasons.push({ key: 'low_traffic', label: '流量过小', cls: 'warn', tip: '浏览量仅 ' + Math.round(views) + '（<1000）' })
    }
    return {
      highReturn: highReturn,
      isLocal: isLocal,
      isBranded: branded,
      cancelRate: cancelRate,
      reasons: reasons,
    }
  }

  function classifyOglTier(weightG, priceRub) {
    var w = Math.max(0, num(weightG) || 0)
    var rub = Math.max(0, num(priceRub) || 0)
    if (!w) return null
    var hits = []
    for (var i = 0; i < OGL_TIERS.length; i++) {
      var t = OGL_TIERS[i]
      if (w < t.minG || w > t.maxG) continue
      if (rub > 0 && (rub < t.minRub || rub > t.maxRub)) continue
      hits.push(t)
    }
    if (hits.length) return hits[0]
    // 货值未知时按重量落入对应最小货值档（≤500g → Extra Small）
    for (var j = 0; j < OGL_TIERS.length; j++) {
      var u = OGL_TIERS[j]
      if (w >= u.minG && w <= u.maxG) return u
    }
    return null
  }

  function sizeClassOf(weightG, lengthCm, widthCm, heightCm, priceRub) {
    var w = Math.max(0, num(weightG) || 0)
    var L = Math.max(0, num(lengthCm) || 0)
    var W = Math.max(0, num(widthCm) || 0)
    var H = Math.max(0, num(heightCm) || 0)
    if (!w && !L && !W && !H) return { code: '--', name: '未匹配物流类型', volumetric: false, tier: null }
    var tier = classifyOglTier(w, priceRub)
    if (!tier) return { code: '--', name: '未匹配物流类型', volumetric: false, tier: null }
    return { code: tier.name, name: tier.nameZh, volumetric: !!tier.volumetric, tier: tier, ruleCode: tier.code }
  }

  function rankAmongSellers(sellCny, sellerPrices, sellerCount, minPriceHint) {
    var n = Math.max(0, num(sellCny) || 0)
    var totalHint = Math.max(0, Math.floor(num(sellerCount) || 0))
    var hintLow = minPriceHint != null ? num(minPriceHint) : null
    if (hintLow != null && !(hintLow > 0)) hintLow = null
    var o = (sellerPrices || []).map(function (a) { return num(a) }).filter(function (a) { return a != null && a > 0 }).sort(function (a, b) { return a - b })
    if (!o.length) {
      if (totalHint > 0) {
        return { rank: 0, total: totalHint, previousPrice: null, lowestPrice: hintLow, rankCapped: false }
      }
      return { rank: n > 0 ? 1 : 0, total: n > 0 ? 1 : 0, previousPrice: null, lowestPrice: null, rankCapped: false }
    }
    var r = n > 0 ? o.filter(function (a) { return a < n }).length + 1 : o.length + 1
    var total = o.length + 1
    if (totalHint && totalHint + 1 > total) total = totalHint + 1
    var rankCapped = !!(totalHint && totalHint > o.length && r > o.length)
    return {
      rank: r,
      total: total,
      previousPrice: r > 1 ? o[Math.min(r - 2, o.length - 1)] : null,
      lowestPrice: o[0] != null ? o[0] : hintLow,
      rankCapped: rankCapped,
    }
  }

  /**
   * 2026-12-12：按跟卖列表当前排名（列表已按价格升序）取第 rankNo 名的后台价。
   * 后台价缺失时退回 sellCny / sortCny，避免快捷定价按钮无值可用。
   */
  function backendPriceAtRank(sellers, rankNo) {
    var idx = Math.floor(num(rankNo) || 0) - 1
    var list = Array.isArray(sellers) ? sellers : []
    if (idx < 0 || idx >= list.length) return null
    var s = list[idx]
    if (s == null) return null
    if (typeof s === 'number' || typeof s === 'string') return num(s)
    var backend = num(s.backendCny)
    if (backend != null && backend > 0) return backend
    var sell = num(s.sellCny)
    if (sell != null && sell > 0) return sell
    return num(sortPriceCny(s))
  }

  function salePriceTag(rankInfo, sellCny) {
    var idx = salePriceIndex(sellCny, rankInfo && rankInfo.lowestPrice)
    if (idx == null) return { label: '--', color: '#94a3b8', background: '#fff', index: null, indexText: '' }
    var label, color, bg
    if (idx <= 1.05) { label = '有利'; color = '#22c55e'; bg = '#f0fdf4' }
    else if (idx <= 1.15) { label = '中等'; color = '#f59e0b'; bg = '#fffbeb' }
    else { label = '不利'; color = '#ef4444'; bg = '#fff' }
    return { label: label, color: color, background: bg, index: idx, indexText: idx.toFixed(2) }
  }

  function parseWebSellerList(data, rate) {
    var empty = { count: 0, minPrice: null, maxPrice: null, sellers: [], sellerPrices: [], text: '暂无数据', rawCount: 0 }
    if (!data) return empty
    var keys = Object.keys(data.widgetStates || {})
    var sid = keys.find(function (k) { return k.indexOf('webSellerList') === 0 })
    if (!sid) sid = keys.find(function (k) { return /sellerList|otherOffer|OtherOffer|webSellers|pdpSellers/i.test(k) })
    if (!sid) {
      for (var wi = 0; wi < keys.length; wi++) {
        var wst = parseJsonMaybe(data.widgetStates[keys[wi]]) || data.widgetStates[keys[wi]]
        if (wst && (Array.isArray(wst.sellers) && wst.sellers.length || Array.isArray(wst.items) && wst.items.length && wst.sellers)) {
          sid = keys[wi]
          break
        }
      }
    }
    if (!sid) return empty
    var state = parseJsonMaybe(data.widgetStates[sid]) || data.widgetStates[sid]
    var list = (state && (state.sellers || state.items || state.offers)) || []
    // 2026-12-25 复刻卖小满 K()（已补西里尔文）+ Seerfar 实时跟卖国别叠加
    var CRED_RE = /^(CN|CHN|HK|HKG|RU|RUS|BY|BLR|KZ|KAZ|KG|KGZ|UZ|UZB|TR|TUR)\b|China|Hong Kong|Russia|Belarus|Kazakhstan|Kyrgyzstan|Uzbekistan|Turkey|Росси|Беларус|Казахстан|Кыргызстан|Узбекистан|Турци|Китай|Гонконг|中国|香港|俄罗斯|白俄罗斯|哈萨克|吉尔吉斯|乌兹别克|土耳其/i
    function detectCountry(obj) {
      if (!obj || typeof obj !== 'object') return { code: null, isRussianLocal: null }
      var vals = [obj.country, obj.region, obj.location, obj.sellerPlace, obj.warehouseCountry, obj.deliveryCountry, obj.city]
      if (Array.isArray(obj.credentials)) vals = vals.concat(obj.credentials)
      for (var ci = 0; ci < vals.length; ci++) {
        var s = String(vals[ci] == null ? '' : vals[ci]).trim()
        if (!s || s === '-' || !CRED_RE.test(s)) continue
        if (/^(HK|HKG)\b|Hong Kong|Гонконг|香港|^(CN|CHN)\b|China|Китай|中国/i.test(s)) return { code: 'CN', isRussianLocal: false }
        if (/^(RU|RUS)\b|Russia|Росси|俄罗斯/i.test(s)) return { code: 'RU', isRussianLocal: true }
        if (/^(BY|BLR)\b|Belarus|Беларус|白俄罗斯/i.test(s)) return { code: 'BY', isRussianLocal: false }
        if (/^(KZ|KAZ)\b|Kazakhstan|Казахстан|哈萨克/i.test(s)) return { code: 'KZ', isRussianLocal: false }
        if (/^(TR|TUR)\b|Turkey|Турци|土耳其/i.test(s)) return { code: 'TR', isRussianLocal: false }
        return { code: 'OTHER', isRussianLocal: false }
      }
      return { code: null, isRussianLocal: null }
    }
    var parsed = list.map(function (s) {
      var item = parseSellerOffer(s, rate)
      var cc = detectCountry(s)
      item.sellerCountry = cc.code
      item.isRussianLocal = cc.isRussianLocal
      return item
    })
    var hasRussianLocalSeller = parsed.some(function (s) { return s.isRussianLocal === true })
    parsed.sort(function (a, b) {
      var pa = sortPriceCny(a), pb = sortPriceCny(b)
      if (pa == null && pb == null) return 0
      if (pa == null) return 1
      if (pb == null) return -1
      return pa - pb
    })
    var prices = parsed.map(function (s) { return sortPriceCny(s) }).filter(function (n) { return n != null && n > 0 })
    var declared = num(state && (state.total || state.totalCount || state.sellersCount || state.count))
    var count = Math.max(parsed.length, declared || 0)
    var minPrice = prices.length ? prices[0] : null
    var maxPrice = prices.length ? prices[prices.length - 1] : null
    return {
      count: count,
      rawCount: parsed.length,
      minPrice: minPrice,
      maxPrice: maxPrice,
      sellers: parsed,
      sellerPrices: prices,
      hasRussianLocalSeller: hasRussianLocalSeller,
      text: formatFollowText({ count: count, sellers: parsed }),
      widgetKey: sid,
    }
  }

  function sellerIdentity(s) {
    return String(s && (s.sku || s.sellerId || s.name || '') || '') + '|' + String(s && s.sellCny || '')
  }

  async function fetchOtherOffers(sku, opts) {
    var empty = { count: 0, minPrice: null, maxPrice: null, sellers: [], sellerPrices: [], text: '暂无数据', rawCount: 0, loadedCount: 0 }
    if (!sku && !(opts && (opts.productId || opts.product_id))) return empty
    opts = opts || {}
    var rate = opts.rate || DEFAULT_RATE
    var maxSellers = Math.min(200, Math.max(1, num(opts.maxSellers) || 50))
    var maxPages = Math.min(20, Math.max(1, num(opts.maxPages) || 6))
    var skipDom = Boolean(opts.skipDom || (sku && !isProductPage()))
    var domSummary = { count: 0, minPrice: null, productId: '' }
    if (!skipDom) {
      try {
        domSummary = extractOtherOffersSummaryFromDom(typeof document !== 'undefined' ? document : null, rate)
      } catch (eDom) { /* ignore */ }
    }
    var ids = []
    function addOfferId(v) {
      var s = String(v || '').trim()
      if (/^\d{6,}$/.test(s) && ids.indexOf(s) < 0) ids.push(s)
    }
    // 优先使用页面 DOM 中 otherOffersFromSellers 链接携带的真实 product_id
    addOfferId(domSummary.productId)
    addOfferId(sku)
    addOfferId(opts.productId)
    addOfferId(opts.product_id)
    if (!skipDom) {
      try { addOfferId(extractSkuFromUrl(location.href)) } catch (eHref) { /* ignore */ }
    }
    if (!ids.length) {
      if (domSummary.count) {
        return {
          count: domSummary.count,
          rawCount: 0,
          loadedCount: 0,
          minPrice: domSummary.minPrice,
          maxPrice: null,
          sellers: [],
          sellerPrices: [],
          text: domSummary.count + '个卖家',
          pagesFetched: 0,
        }
      }
      return empty
    }
    var merged = []
    var seen = {}
    var declared = 0
    var lastKey = ''
    var pagesFetched = 0
    for (var ii = 0; ii < ids.length && !merged.length; ii++) {
      var usedId = ids[ii]
      declared = 0
      lastKey = ''
      for (var page = 1; page <= maxPages; page++) {
        var path = '/modal/otherOffersFromSellers?product_id=' + encodeURIComponent(usedId) + '&page_changed=true'
        if (page > 1) path += '&page=' + page
        var data = null
        try {
          data = await fetchPageJson(path, { timeoutMs: (opts && opts.timeoutMs) || 6000 })
        } catch (ePage) {
          // 某页超时/失败时保留前面已拉到的数据，不再整批清空成 1/1
          break
        }
        pagesFetched++
        var parsed = parseWebSellerList(data, rate)
        if (parsed.count > declared) declared = parsed.count
        var batch = parsed.sellers || []
        if (!batch.length) break
        var sig = batch.map(sellerIdentity).join(',')
        if (page > 1 && sig === lastKey) break
        lastKey = sig
        var added = 0
        for (var i = 0; i < batch.length; i++) {
          var id = sellerIdentity(batch[i])
          if (seen[id]) continue
          seen[id] = 1
          merged.push(batch[i])
          added++
        }
        if (merged.length >= maxSellers) break
        if (declared > 0 && merged.length >= declared) break
        if (page === 1 && declared > 0 && batch.length >= declared) break
        if (added === 0) break
      }
    }
    merged.sort(function (a, b) {
      var pa = sortPriceCny(a), pb = sortPriceCny(b)
      if (pa == null && pb == null) return 0
      if (pa == null) return 1
      if (pb == null) return -1
      return pa - pb
    })
    var totalCount = Math.max(merged.length, declared || 0, domSummary.count || 0)
    var capped = merged.slice(0, maxSellers)
    var prices = capped.map(function (s) { return sortPriceCny(s) }).filter(function (n) { return n != null && n > 0 })
    var out = {
      count: totalCount,
      rawCount: merged.length,
      loadedCount: capped.length,
      minPrice: prices.length ? prices[0] : (domSummary.minPrice != null ? domSummary.minPrice : null),
      maxPrice: prices.length ? prices[prices.length - 1] : null,
      sellers: capped,
      sellerPrices: prices,
      text: totalCount ? (totalCount + '个卖家') : '暂无数据',
      pagesFetched: pagesFetched,
    }
    out.text = formatFollowText(out)
    return out
  }

  async function requestOfficialPackaging(sku, opts) {
    if (!sku || typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      return { ok: false, error: 'NO_EXTENSION' }
    }
    try {
      return await chrome.runtime.sendMessage({
        type: 'ZL_OZON_READONLY_PACKAGING',
        sku: String(sku),
        forceLive: !!(opts && opts.forceLive),
      })
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) }
    }
  }

  async function requestSearchCopyFlag(sku) {
    if (!sku || typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      return { ok: false, error: 'NO_EXTENSION' }
    }
    try {
      return await chrome.runtime.sendMessage({ type: 'ZL_OZON_SEARCH_COPY_FLAG', sku: String(sku) })
    } catch (e) {
      return { ok: false, error: e && e.message ? e.message : String(e) }
    }
  }

  function fmtDash(v) {
    if (v == null || v === '' || v === '--' || v === '无') return '暂无数据'
    return String(v)
  }

  function fmtPct(v, digits) {
    if (v == null || v === '' || v === '--') return '暂无数据'
    var n = num(v)
    if (n == null) return fmtDash(v)
    return n.toFixed(digits == null ? 2 : digits) + '%'
  }

  function fmtMoneyRub(v) {
    var n = num(v)
    if (n == null) return '暂无数据'
    if (n >= 10000) return '₽' + (n / 10000).toFixed(2) + '万'
    return '₽' + (Math.round(n * 100) / 100)
  }

  function fmtMoneyCny(v) {
    var n = num(v)
    if (n == null) return ''
    return '¥' + (Math.round(n * 100) / 100)
  }

  function parseCreateDate(v) {
    if (v == null || v === '' || v === '--' || v === '无' || v === '暂无数据') return null
    if (v instanceof Date) return isNaN(v.getTime()) ? null : v
    if (typeof v === 'number' && isFinite(v)) {
      var ms = v < 1e12 ? v * 1000 : v
      var dNum = new Date(ms)
      return isNaN(dNum.getTime()) ? null : dNum
    }
    if (typeof v === 'object') {
      return parseCreateDate(v.date || v.value || v.iso || v.createdAt || v.createDate || v.nullableCreateDate)
    }
    var s = String(v).trim()
    if (!s) return null
    var m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})/)
    if (m) {
      var dDm = new Date(Number(m[3]), Number(m[2]) - 1, Number(m[1]))
      return isNaN(dDm.getTime()) ? null : dDm
    }
    if (/^\d{10,13}$/.test(s)) {
      var n = Number(s)
      var dTs = new Date(n < 1e12 ? n * 1000 : n)
      return isNaN(dTs.getTime()) ? null : dTs
    }
    var d = new Date(s)
    return isNaN(d.getTime()) ? null : d
  }

  function daysSince(iso) {
    var d = parseCreateDate(iso)
    if (!d) return null
    return Math.floor(Math.abs(Date.now() - d.getTime()) / 86400000)
  }

  function parseSalesDynamics(v) {
    if (v == null || v === '' || v === '--' || v === '无' || v === '暂无数据') return null
    if (typeof v === 'number' && isFinite(v)) return v
    if (typeof v === 'string') {
      var n = Number(String(v).replace(/[%+\s]/g, '').replace(',', '.'))
      return isFinite(n) ? n : null
    }
    if (typeof v === 'object') {
      return parseSalesDynamics(v.percent ?? v.percentage ?? v.value ?? v.dynamics ?? v.change ?? v.salesDynamics)
    }
    return null
  }

  function pickSearchConv(p) {
    if (!p || typeof p !== 'object') return null
    var keys = ['searchConv', 'searchConversion', 'searchConversionRate', 'convSearchToOrder', 'convToOrderSearch', 'searchToOrder', 'convSearch']
    for (var i = 0; i < keys.length; i++) {
      if (p[keys[i]] != null && p[keys[i]] !== '' && p[keys[i]] !== '--') {
        var n = num(p[keys[i]])
        return n
      }
    }
    return null
  }

  function compactRawFields(p) {
    var keys = p && typeof p === 'object' ? Object.keys(p) : []
    var pick = [
      'sku', 'soldCount', 'soldSum', 'salesDynamics', 'nullableCreateDate', 'createDate', 'createdAt',
      'qtyViewPdp', 'convToCartPdp', 'sessionCountSearch', 'convToCartSearch', 'convViewToOrder',
      'views', 'drr', 'daysInPromo', 'discount', 'promoRevenueShare', 'daysWithTrafarets', 'salesSchema',
      'brand', 'category1', 'category3', 'nullableRedemptionRate', 'searchConv', 'searchConversion',
      'searchConversionRate', 'convSearchToOrder', 'convToOrderSearch',
      'name', 'sellerName', 'sellerId', 'article', 'avgPrice', 'minSellerPrice', 'sumMissedGmv',
      'daysInStock', 'volume', 'localIndex', 'blockedBySeller', 'blockedAsYourGood', 'canCopy',
      'avgOrdersOnAccDays', 'avgGmvOnAccDays', 'meanPriceDiscount', 'convViewToPdp',
      'sources', 'accessibility', 'accessibilityByDays', 'sumItemsInStock', 'stock', 'gmvSum'
    ]
    var fields = {}
    for (var i = 0; i < pick.length; i++) {
      var k = pick[i]
      if (p && p[k] !== undefined) fields[k] = p[k]
    }
    return { keys: keys, fields: fields, attrCount: (p && p.attributes && p.attributes.length) || 0 }
  }

  var WTS_PERIOD_DAYS = 28

  function normalizeBrandName(v) {
    var s = String(v == null ? '' : v).trim()
    if (!s || s === '-' || s === '--' || s === '—' || s === '–' || s === '无' || s === 'null' || s === 'undefined') return '无品牌'
    var low = s.toLowerCase().replace(/\s+/g, ' ')
    if (/без\s*бренда|нет\s*бренда|no\s*brand|without\s*brand|не\s*указан|безбренда/.test(low)) return '无品牌'
    return s
  }

  function isAbsentValue(v) {
    if (v == null) return true
    if (typeof v === 'number') return !isFinite(v)
    if (typeof v === 'boolean') return false
    var s = String(v).trim()
    if (!s) return true
    return s === '暂无数据' || s === '--' || s === '—' || s === '–' || s === '无' || s === 'null' || s === 'undefined' || s === 'NaN'
  }

  function parseEventTags(sources) {
    if (isAbsentValue(sources)) return ''
    var list = sources
    if (typeof sources === 'string') {
      try { list = JSON.parse(sources) } catch (e) { return sources }
    }
    if (!Array.isArray(list)) {
      if (typeof list === 'object') list = [list]
      else return String(list)
    }
    var names = []
    for (var i = 0; i < list.length; i++) {
      var it = list[i]
      if (it == null) continue
      if (typeof it === 'string' || typeof it === 'number') {
        var s = String(it).trim()
        if (s && names.indexOf(s) < 0) names.push(s)
        continue
      }
      var n = it.title || it.name || it.text || it.label || it.type || it.code || it.event
      if (n) {
        var ns = String(n).trim()
        if (ns && names.indexOf(ns) < 0) names.push(ns)
      }
    }
    var schemaOnly = 0
    var kept = []
    for (var j = 0; j < names.length; j++) {
      if (/^(fbs|fbo|rfbs|r_fbs|cbs|fbp|retail)$/i.test(String(names[j]).trim())) { schemaOnly++; continue }
      kept.push(names[j])
    }
    var joined = kept.join('、')
    if (!joined || /暂无|нет\s*событ|no\s*event|без\s*событ|нет\s*данных/i.test(joined)) return ''
    return joined
  }

  function daysOfPeriodLabel(days) {
    if (isAbsentValue(days)) return ''
    if (typeof days === 'string' && /中的/.test(days)) return days
    var n = num(days)
    if (n == null) return ''
    return WTS_PERIOD_DAYS + '中的' + n
  }

  function outOfStockLabel(p) {
    if (!p) return ''
    if (typeof p.accessibility === 'string' && String(p.accessibility).trim()) return p.accessibility
    if (typeof p.accessibilityByDays === 'string' && String(p.accessibilityByDays).trim()) return p.accessibilityByDays
    var oos = num(p.daysOutOfStock != null ? p.daysOutOfStock : p.outOfStockDays)
    if (oos != null) return daysOfPeriodLabel(oos)
    // 不用 period-daysInStock 反推无库存天数：官方口径未核实前宁缺勿编
    return ''
  }

  function inferCanCopy(p, searchFlag) {
    p = p || {}
    var yours = p.blockedAsYourGood === true
    var seller = p.blockedBySeller === true
    var hasBlock = (p.blockedBySeller !== undefined && p.blockedBySeller !== null)
      || (p.blockedAsYourGood !== undefined && p.blockedAsYourGood !== null)
    // 官方「Ozon 上的商品」表复制按钮以 what_to_sell 的 blocked* 为准；搜索标记只作补充
    if (hasBlock && (yours || seller)) {
      var reason = yours ? '该品已在自己店铺中，后台不会给出复制按钮' : '品牌或卖家限制，官方表无「复制」按钮'
      if (searchFlag === true) reason += '（搜索接口另有可复制标记，未点官方复制核实，以官方表限制为准）'
      return { canCopy: false, source: 'what_to_sell.blocked', reason: reason }
    }
    if (searchFlag === true || searchFlag === false) {
      return {
        canCopy: searchFlag,
        source: 'search.is_copy_allowed',
        reason: searchFlag ? '卖家后台搜索接口标记该品可复制' : '卖家后台搜索接口标记该品不可复制',
      }
    }
    if (hasBlock) {
      return {
        canCopy: true,
        source: 'what_to_sell.blocked',
        reason: '官方允许一键复制跟卖（后台有「复制」按钮）',
      }
    }
    if (p.canCopy === true || p.canCopy === false) {
      return {
        canCopy: !!p.canCopy,
        source: p.copySource || 'what_to_sell.canCopy',
        reason: p.copyReason || (p.canCopy ? '官方允许一键复制跟卖（后台有「复制」按钮）' : '官方后台无「复制」按钮，当前不可跟卖'),
      }
    }
    return { canCopy: null, source: '', reason: '接口尚未返回复制权限，未擅自判定' }
  }

  function fmtRubMaybe(v, rate) {
    var n = num(v)
    if (n == null) return ''
    var rub = '₽' + (Math.abs(n) >= 10000 ? (Math.round(n / 100) / 100).toFixed(2).replace(/\.00$/, '') + '万' : (Math.round(n * 100) / 100).toLocaleString('ru-RU'))
    if (rate && rate > 0) return rub + ' / ¥' + (Math.round(n / rate * 100) / 100)
    return rub
  }

  var SELECTION_DIMS = [
    { key: 'sales', label: '销量健康度', weight: 25 },
    { key: 'conv', label: '转化质量', weight: 25 },
    { key: 'competition', label: '竞争空间', weight: 25 },
    { key: 'traffic', label: '流量规模', weight: 15 },
    { key: 'redeem', label: '履约签收率', weight: 10 },
  ]

  function scoreFollowWorth(card, opts) {
    opts = opts || {}
    card = card || {}
    var got = {}
    var details = {}
    var missing = []
    var parts = []

    // 1. 销量健康度（25分）
    var sold = num(card.soldCount)
    if (sold == null) missing.push('sales')
    else if (sold >= 30 && sold <= 500) { got.sales = 25; details.sales = '健康(30-500)'; parts.push('销量' + details.sales) }
    else if (sold >= 10 && sold < 30) { got.sales = 15; details.sales = '偏低(10-30)'; parts.push('销量' + details.sales) }
    else if (sold > 500 && sold <= 1000) { got.sales = 15; details.sales = '偏高(500-1000)'; parts.push('销量' + details.sales) }
    else if (sold < 10) { got.sales = 5; details.sales = '太低(<10)'; parts.push('销量' + details.sales) }
    else { got.sales = 10; details.sales = '过高(>1000)'; parts.push('销量' + details.sales) }

    // 2. 转化质量（25分）：>1 视为百分数，<=1 视为小数
    var convRaw = num(card.convViewToOrder)
    var conv = convRaw == null ? null : (convRaw > 1 ? convRaw / 100 : convRaw)
    if (conv == null) missing.push('conv')
    else if (conv >= 0.02 && conv <= 0.1) { got.conv = 25; details.conv = '优秀(2-10%)'; parts.push('转化' + details.conv) }
    else if (conv > 0.1) { got.conv = 15; details.conv = '过高(' + (conv * 100).toFixed(1) + '%)'; parts.push('转化' + details.conv) }
    else if (conv >= 0.01) { got.conv = 10; details.conv = '偏低(1-2%)'; parts.push('转化' + details.conv) }
    else { got.conv = 5; details.conv = '太低(' + (conv * 100).toFixed(2) + '%)'; parts.push('转化' + details.conv) }

    // 3. 竞争空间（25分）：单 SKU 跟卖数越少越好
    var sellers = num(card.sellerNum != null ? card.sellerNum : (card.follow_count != null ? card.follow_count : (opts.follow && opts.follow.count)))
    if (sellers == null) missing.push('competition')
    else if (sellers <= 10) { got.competition = 25; details.competition = '蓝海(≤10)'; parts.push('竞争' + details.competition) }
    else if (sellers <= 30) { got.competition = 18; details.competition = '良好(11-30)'; parts.push('竞争' + details.competition) }
    else if (sellers <= 50) { got.competition = 10; details.competition = '一般(31-50)'; parts.push('竞争' + details.competition) }
    else { got.competition = 5; details.competition = '红海(' + sellers + ')'; parts.push('竞争' + details.competition) }

    // 4. 流量规模（15分）
    var views = num(card.views != null ? card.views : card.qtyViewPdp)
    if (views == null) missing.push('traffic')
    else if (views >= 50000) { got.traffic = 15; details.traffic = '大(≥5万)'; parts.push('流量' + details.traffic) }
    else if (views >= 10000) { got.traffic = 10; details.traffic = '中(1-5万)'; parts.push('流量' + details.traffic) }
    else if (views >= 1000) { got.traffic = 5; details.traffic = '小(1千-1万)'; parts.push('流量' + details.traffic) }
    else { got.traffic = 2; details.traffic = '太小(<1千)'; parts.push('流量' + details.traffic) }

    // 5. 履约签收率（10分）：mapWhatToSellItem 的 redemptionShare 为原值，nullableRedemptionRate 为 100-签收率
    var redRaw = num(
      card.redemptionShare != null ? card.redemptionShare
        : (card.redemptionRate != null ? card.redemptionRate
          : (card.nullableRedemptionRaw != null ? card.nullableRedemptionRaw
            : (!card._raw && card.nullableRedemptionRate != null ? card.nullableRedemptionRate : null)))
    )
    var redeem = redRaw == null ? null : (redRaw > 1 ? redRaw : redRaw * 100)
    if (redeem == null) missing.push('redeem')
    else if (redeem >= 90) { got.redeem = 10; details.redeem = '优秀(≥90%)'; parts.push('签收' + details.redeem) }
    else if (redeem >= 80) { got.redeem = 8; details.redeem = '良好(80-90%)'; parts.push('签收' + details.redeem) }
    else if (redeem >= 70) { got.redeem = 5; details.redeem = '一般(70-80%)'; parts.push('签收' + details.redeem) }
    else { got.redeem = 2; details.redeem = '偏低(' + Math.round(redeem) + '%)'; parts.push('签收' + details.redeem) }

    var earned = 0
    var availMax = 0
    for (var di = 0; di < SELECTION_DIMS.length; di++) {
      var d = SELECTION_DIMS[di]
      if (got[d.key] == null) continue
      earned += got[d.key]
      availMax += d.weight
    }
    var coverage = Math.round((availMax / 100) * 100) / 100
    var score = availMax > 0 ? Math.round((earned / availMax) * 100) : 0

    // 统一汇率 12.5 与 <300₽ 异常低价强拦截
    var fxRate = pos(opts.fxRate) || pos(opts.cnyToRubRate) || pos(card.fxRate) || DEFAULT_FX_RUB_PER_CNY
    var priceRub = pos(card.priceRub) || pos(opts.priceRub) || pos(card.avgPrice) || pos(card.avg_price) || pos(card.sellPriceRub)
    if (priceRub == null) {
      var pCny = pos(card.priceCny) || pos(opts.priceCny) || pos(card.backendCny) || pos(card.greenCny) || pos(card.blackCny)
      if (pCny != null) priceRub = round2(pCny * fxRate)
    }
    var abnormalPrice = priceRub != null && priceRub > 0 && priceRub < ABNORMAL_PRICE_RUB

    // 跟卖策略标签（对齐 core/src/ozon-market.js classifyFollowStrategy）
    var schema = String(card.salesSchema || card.sales_schema || card.deliveryType || '').trim().toUpperCase().replace(/\s+/g, '')
    var isPureFbo = schema === 'FBO'
    var isFbmEligible = !isPureFbo && (schema.indexOf('FBS') >= 0 || schema === '')
    var isNoBrand = !isBranded(card.brand)
    var can = card.canCopy === false ? false : (card.canCopy === true ? true : null)
    var days = num(card.createDays)
    var atc = num(card.convToCartPdp) || 0
    var atcSearch = num(card.convToCartSearch) || 0
    var gmv = num(card.soldSum != null ? card.soldSum : card.gmv) || 0
    var soldNum = sold || 0
    var strategyTag = 'watch'
    if (!abnormalPrice && isFbmEligible && isNoBrand && can !== false) {
      var hasFreshWindow = days != null && days <= 45
      var hasConvSignal = (conv || 0) >= 0.015 || atc >= 3 || atcSearch >= 0.5
      var isUltraFreshHit = days != null && days <= 14 && soldNum >= 1 && ((conv || 0) >= 0.01 || atc >= 10)
      if ((hasFreshWindow && soldNum >= 3 && hasConvSignal) || isUltraFreshHit) {
        strategyTag = 'new_fast_follow'
      } else if ((soldNum >= 20 || gmv >= 30000) && (redeem == null || redeem === 0 || redeem >= 70)) {
        strategyTag = 'mature_refined'
      }
    }

    if (isNewProduct(card.createDays, card.soldCount)) {
      parts.push('新品：创建于近 28 天且已有订单')
    }

    var grade, advice
    if (abnormalPrice) {
      score = Math.min(score, 30)
      strategyTag = 'watch'
      grade = '观望'
      advice = '⚠ 异常低价（' + Math.round(priceRub) + '₽ < 300₽），已强制降级观望并封顶 ≤30 分，不建议直接跟卖。'
      parts.unshift('⚠ 异常低价(' + Math.round(priceRub) + '₽ < 300₽)')
    } else {
      if (score >= 75) { grade = '值得跟'; advice = '五维综合表现较好，可优先考虑跟卖，但仍需按采购与运费核对利润。' }
      else if (score >= 55) { grade = '可以跟'; advice = '有跟卖价值，建议先核对件重尺、竞争价和签收率后再决定。' }
      else if (score >= 40) { grade = '一般'; advice = '亮点不多，适合观望或只在采购成本很低时尝试。' }
      else { grade = '观望'; advice = '按现有五维数据不建议优先跟卖，除非有明确的成本或差异化优势。' }
      if (can === false) advice = '当前不能一键复制跟卖。' + advice
      else if (can === true) advice = '可以一键复制跟卖。' + advice
    }

    return {
      score: score,
      grade: grade,
      advice: advice,
      parts: parts,
      canCopy: can,
      strategyTag: strategyTag,
      followScore: score,
      abnormalPrice: abnormalPrice,
      priceRub: priceRub,
      fxRate: fxRate,
      dims: details,
      details: details,
      missing: missing,
      availMax: availMax,
      coverage: coverage,
      dimsUsed: SELECTION_DIMS.length - missing.length,
      dimsTotal: SELECTION_DIMS.length,
      modelVersion: SCORING_MODEL_VERSION,
    }
  }

  function mapWhatToSellItem(item, extras) {
    extras = extras || {}
    var p = item || {}
    var attrs = dimsFromWhatToSellAttributes(p.attributes || extras.attributes)
    var views = Number(p.views) || 0
    var qtyViewPdp = Number(p.qtyViewPdp) || 0
    var clickRate = views > 0 ? (qtyViewPdp / views * 100) : null
    var created = p.nullableCreateDate || p.createDate || p.createdAt || p.creationDate || p.publishedAt || p.firstSaleDate
    var createdDate = parseCreateDate(created)
    var days = createdDate ? daysSince(createdDate) : daysSince(created)
    var createdText = createdDate
      ? (createdDate.toISOString().slice(0, 10) + (days != null ? '(' + days + '天)' : ''))
      : (created ? fmtDash(created) : '')
    var salesDyn = parseSalesDynamics(p.salesDynamics != null ? p.salesDynamics : p.sales_dynamics)
    var searchConv = pickSearchConv(p)
    var redeem = num(p.nullableRedemptionRate)
    // 毛子：API 为成交/兑付率，展示退货取消率 = 100 - 兑付率
    var cancelRate = redeem == null || redeem === 0 ? null : Math.round((100 - redeem) * 10) / 10
    var cat = ''
    if (p.category1 && p.category3) cat = p.category1 + '/' + p.category3
    else if (p.category1 && p.category2) cat = p.category1 + '/' + p.category2
    else cat = firstText(p.category, p.categoryName, extras.category)
    var comm = p.category_commission || extras.category_commission || {}
    var follow = extras.follow || {}
    var brand = normalizeBrandName(p.brand || extras.brand || '')
    var copyInfo = inferCanCopy(p, extras.isCopyAllowed)
    var eventText = parseEventTags(p.sources || p.events || p.badges)
    var volumeL = num(p.volume)
    var oosLabel = outOfStockLabel(p)
    var searchPos = p.localIndex != null && p.localIndex !== '' ? p.localIndex : (p.searchPosition != null ? p.searchPosition : '')
    var redeemRaw = num(p.nullableRedemptionRate)

    var soldSum = num(p.soldSum)
    var rate = extras.cnyToRubRate || DEFAULT_RATE
    var soldSumCny = soldSum != null ? Math.round(soldSum / rate * 100) / 100 : null

    return {
      sku: String(p.sku || extras.sku || ''),
      category: cat || '',
      category1: p.category1 || extras.category1 || '',
      category2: p.category2 || extras.category2 || '',
      category3: p.category3 || extras.category3 || '',
      breadcrumbs: extras.breadcrumbs || p.breadcrumbs || [],
      rfbs_leq_1500: num(comm.rfbs_leq_1500),
      rfbs_leq_5000: num(comm.rfbs_leq_5000),
      rfbs_gt_5000: num(comm.rfbs_gt_5000),
      _commissionFromApi: !!(num(comm.rfbs_leq_1500) != null || num(comm.rfbs_leq_5000) != null || num(comm.rfbs_gt_5000) != null),
      fbp_leq_1500: num(comm.fbp_leq_1500),
      brand: brand || '无品牌',
      soldCount: p.soldCount != null ? p.soldCount : null,
      soldSum: soldSum,
      soldSumCny: soldSumCny,
      salesDynamics: salesDyn,
      drr: p.drr != null ? p.drr : null,
      daysInPromo: p.daysInPromo != null ? p.daysInPromo : null,
      discount: p.discount != null ? p.discount : null,
      promoRevenueShare: p.promoRevenueShare != null ? p.promoRevenueShare : null,
      daysWithTrafarets: p.daysWithTrafarets != null ? p.daysWithTrafarets : null,
      qtyViewPdp: p.qtyViewPdp != null ? p.qtyViewPdp : null,
      convToCartPdp: p.convToCartPdp != null ? p.convToCartPdp : null,
      sessionCountSearch: p.sessionCountSearch != null ? p.sessionCountSearch : null,
      convToCartSearch: p.convToCartSearch != null ? p.convToCartSearch : null,
      convViewToOrder: p.convViewToOrder != null ? p.convViewToOrder : null,
      searchConv: searchConv,
      custom_click_rate: clickRate,
      salesSchema: p.salesSchema || p.deliverySchema || '',
      nullableRedemptionRate: cancelRate,
      custom_volume: attrs.volumeText || extras.volumeText || '',
      custom_weight: attrs.weightText || extras.weightText || '',
      lengthCm: attrs.lengthCm != null ? attrs.lengthCm : extras.lengthCm,
      widthCm: attrs.widthCm != null ? attrs.widthCm : extras.widthCm,
      heightCm: attrs.heightCm != null ? attrs.heightCm : extras.heightCm,
      weightG: attrs.weightG != null ? attrs.weightG : extras.weightG,
      nullableCreateDate: createdText,
      createDays: days,
      follow_info: follow.text || '',
      follow_min_price: follow.minPrice,
      follow_max_price: follow.maxPrice,
      follow_count: follow.count || 0,
      name: p.name || p.skuName || extras.name || '',
      sellerName: p.sellerName || p.seller || '',
      sellerId: p.sellerId || '',
      article: p.article || p.vendorCode || p.offer_id || '',
      events: eventText,
      avgPrice: num(p.avgPrice),
      minSellerPrice: num(p.minSellerPrice),
      redemptionShare: redeemRaw,
      sumMissedGmv: num(p.sumMissedGmv),
      avgOrdersOnAccDays: num(p.avgOrdersOnAccDays),
      avgGmvOnAccDays: num(p.avgGmvOnAccDays),
      volumeL: volumeL,
      views: p.views != null ? num(p.views) : null,
      localIndex: searchPos,
      outOfStockText: oosLabel,
      daysInStock: num(p.daysInStock),
      sumItemsInStock: num(p.sumItemsInStock != null ? p.sumItemsInStock : p.stock),
      meanPriceDiscount: num(p.meanPriceDiscount != null ? p.meanPriceDiscount : p.discount),
      convViewToPdp: num(p.convViewToPdp != null ? p.convViewToPdp : p.custom_click_rate),
      daysInPromoLabel: daysOfPeriodLabel(p.daysInPromo),
      daysWithTrafaretsLabel: daysOfPeriodLabel(p.daysWithTrafarets),
      blockedBySeller: (p.blockedBySeller === undefined || p.blockedBySeller === null) ? null : (p.blockedBySeller === true),
      blockedAsYourGood: (p.blockedAsYourGood === undefined || p.blockedAsYourGood === null) ? null : (p.blockedAsYourGood === true),
      canCopy: copyInfo.canCopy,
      copySource: copyInfo.source,
      copyReason: copyInfo.reason,
      _raw: p,
      _rawPresence: compactRawFields(p),
      _hasSales: p.soldCount != null || p.qtyViewPdp != null || p.soldSum != null,
    }
  }

  var DATA_FIELDS = [
    { key: 'name', name: '商品名称', layout: 'full' },
    { key: 'sellerName', name: '卖家', layout: 'half', group: 'id' },
    { key: 'brand', name: '品牌', layout: 'half', group: 'id', color: '#005bff' },
    { key: 'article', name: '货号', layout: 'half', group: 'id', copy: true },
    { key: 'sku', name: 'SKU', layout: 'half', group: 'id', copy: true },
    { key: 'category', name: '类目', layout: 'full' },
    { key: 'events', name: '事件', layout: 'full' },
    { key: 'salesSchema', name: '工作模式', layout: 'half' },
    { key: 'soldCount', firstScreen: true, name: '订购量', layout: 'full', emphasis: true, color: '#005bff' },
    { key: 'convViewToOrder', firstScreen: true, name: '展示至下单的转化率', layout: 'full', emphasis: true, suffix: '%' },
    { key: 'custom_weight', firstScreen: true, name: '毛重', layout: 'full', emphasis: true },
    { key: 'custom_volume', firstScreen: true, name: '包装尺寸', layout: 'full', emphasis: true },
    { key: 'nullableCreateDate', firstScreen: true, name: '商品卡创建日期', layout: 'full', emphasis: true },
    { key: 'soldSum', name: '订购金额', layout: 'half', color: '#005bff' },
    { key: 'avgOrdersOnAccDays', name: '日订购量', layout: 'half' },
    { key: 'avgGmvOnAccDays', name: '每日平均销售额', layout: 'half' },
    { key: 'avgPrice', name: '平均价格', layout: 'half' },
    { key: 'minSellerPrice', name: '最低价格', layout: 'half' },
    { key: 'redemptionShare', firstScreen: true, name: '认购份额', layout: 'half', suffix: '%' },
    { key: 'salesDynamics', name: '动态', layout: 'half' },
    { key: 'views', name: '总展示次数', layout: 'half' },
    { key: 'sessionCountSearch', name: '搜索结果中的展示次数', layout: 'half' },
    { key: 'qtyViewPdp', name: '商品卡访问量', layout: 'half' },
    { key: 'convToCartSearch', name: '搜索至加入购物车的转化率', layout: 'half', suffix: '%' },
    { key: 'convToCartPdp', firstScreen: true, name: '从商品卡加入购物车的转化率', layout: 'half', suffix: '%' },
    { key: 'custom_click_rate', firstScreen: true, name: '商品点击率', layout: 'half', color: '#ff7900' },
    { key: 'localIndex', name: '搜索结果中的位置', layout: 'half' },
    { key: 'meanPriceDiscount', name: '从中价位计算的折扣', layout: 'half', suffix: '%' },
    { key: 'promoRevenueShare', name: '促销订单金额占比', layout: 'half', suffix: '%' },
    { key: 'daysInPromoLabel', name: '天在促销中占比', layout: 'half' },
    { key: 'daysWithTrafaretsLabel', name: '推广天数', layout: 'half' },
    { key: 'drr', name: '广告费用份额', layout: 'half', suffix: '%' },
    { key: 'outOfStockText', name: '无库存天数', layout: 'half' },
    { key: 'sumItemsInStock', name: '期末库存', layout: 'half' },
    { key: 'sumMissedGmv', name: '错失的销售', layout: 'half' },
    { key: 'volumeL', name: '商品体积', layout: 'half' },
    { key: 'follow_info', name: '跟卖列表', layout: 'full' },
    { key: 'follow_min_price', name: '跟卖最低价', layout: 'half', color: '#005bff' },
    { key: 'follow_max_price', name: '跟卖最高价', layout: 'half' },
    { key: 'rfbs', name: 'rFBS佣金', layout: 'full' },
  ]

  function displayField(card, key, rate) {
    if (!card) return ''
    if (key === 'rfbs') {
      var a = card.rfbs_leq_1500, b = card.rfbs_leq_5000, c = card.rfbs_gt_5000
      if (a == null && b == null && c == null) return ''
      return (a ?? '--') + '% / ' + (b ?? '--') + '% / ' + (c ?? '--') + '%'
    }
    if (key === 'soldSum') {
      if (card.soldSum == null) return ''
      var rub = fmtMoneyRub(card.soldSum)
      var cny = card.soldSumCny != null ? ' / ' + fmtMoneyCny(card.soldSumCny) : ''
      return rub + cny
    }
    if (key === 'salesDynamics') {
      var dyn = parseSalesDynamics(card.salesDynamics)
      if (dyn == null) return ''
      var sign = dyn > 0 ? '+' : ''
      return sign + dyn + '%'
    }
    if (key === 'searchConv') {
      if (card.searchConv != null) return fmtPct(card.searchConv)
      return ''
    }
    if (key === 'redemptionShare') {
      if (card.redemptionShare == null) return ''
      return (Math.round(Number(card.redemptionShare) * 10) / 10) + '%'
    }
    if (key === 'avgPrice' || key === 'minSellerPrice' || key === 'avgGmvOnAccDays' || key === 'sumMissedGmv') {
      return fmtRubMaybe(card[key], rate)
    }
    if (key === 'volumeL') {
      if (card.volumeL == null) return ''
      return card.volumeL + ' 升'
    }
    if (key === 'avgOrdersOnAccDays') {
      if (card.avgOrdersOnAccDays == null) return ''
      return String(card.avgOrdersOnAccDays) + ' 件/天'
    }
    if (key === 'localIndex') {
      if (isAbsentValue(card.localIndex) || Number(card.localIndex) === 0) return ''
      return String(card.localIndex)
    }
    if (key === 'views' || key === 'sessionCountSearch' || key === 'qtyViewPdp' || key === 'soldCount' || key === 'sumItemsInStock') {
      if (isAbsentValue(card[key])) return ''
      return String(card[key])
    }
    if (key === 'nullableCreateDate') {
      return isAbsentValue(card.nullableCreateDate) ? '' : String(card.nullableCreateDate)
    }
    if (key === 'category') {
      var path = categoryZhPath(card)
      return path.text || categoryChineseName(card.category)
    }
    if (key === 'follow_info') {
      return isAbsentValue(card.follow_info) ? '' : String(card.follow_info)
    }
    if (key === 'follow_min_price' || key === 'follow_max_price') {
      var p = card[key]
      if (p == null) return ''
      // fetchOtherOffers 已换算为人民币，不再除汇率
      return '¥' + (Math.round(Number(p) * 100) / 100)
    }
    if (key === 'custom_click_rate' || key === 'convToCartPdp' || key === 'convToCartSearch'
      || key === 'convViewToOrder' || key === 'drr' || key === 'discount' || key === 'promoRevenueShare'
      || key === 'meanPriceDiscount' || key === 'convViewToPdp') {
      if (card[key] == null) return ''
      return fmtPct(card[key], key === 'drr' || key === 'discount' ? 1 : 2)
    }
    if (key === 'nullableRedemptionRate') {
      return card.nullableRedemptionRate == null ? '' : (card.nullableRedemptionRate + '%')
    }
    var v = card[key]
    if (isAbsentValue(v)) return ''
    return fmtDash(v)
  }

  function lookupCommissionTiers(categoryText, apiTiers) {
    var api = apiTiers || {}
    if (api.lte1500 != null || api.lte5000 != null || api.gt5000 != null) {
      return {
        lte1500: api.lte1500 != null ? api.lte1500 : DEFAULT_TIERS.lte1500,
        lte5000: api.lte5000 != null ? api.lte5000 : DEFAULT_TIERS.lte5000,
        gt5000: api.gt5000 != null ? api.gt5000 : DEFAULT_TIERS.gt5000,
        source: 'what_to_sell.category_commission',
        matched: true,
      }
    }
    var table = (typeof globalThis !== 'undefined' && globalThis.__zlOzonCommissionRates) || null
    if (table && table.lookup) return table.lookup(categoryText || '')
    return { lte1500: DEFAULT_TIERS.lte1500, lte5000: DEFAULT_TIERS.lte5000, gt5000: DEFAULT_TIERS.gt5000, source: 'default-12-14-20', matched: false }
  }

  function commissionThresholdCny(rate) {
    var fx = Number(rate) || DEFAULT_RATE
    if (!(fx > 0)) fx = DEFAULT_RATE
    return { t1500: round2(1500 / fx), t5000: round2(5000 / fx), fx: fx }
  }

  function pickCommissionRate(sellPriceRub, tiers) {
    var t = tiers || DEFAULT_TIERS
    var p = Math.max(0, num(sellPriceRub) || 0)
    var rate = p <= 1500 ? (t.lte1500 ?? 12) : p <= 5000 ? (t.lte5000 ?? 14) : (t.gt5000 ?? 18)
    return rate > 0 ? rate : (p <= 1500 ? 12 : p <= 5000 ? 14 : 18)
  }

  // 2026-12-10 口径收口：统一费用口径唯一事实源（fee-model.cjs，manifest 里先于 ozon-core 加载）。
  // 改公式/费率只改 packages/core/src/fee-model.cjs → npm run sync:fee-model → npm run check:fee-model。
  function feeModel() {
    var fm = (typeof globalThis !== 'undefined') && globalThis.ZLFeeModel
    if (!fm || typeof fm.calcProfit !== 'function') {
      throw new Error('ZLFeeModel 未加载：请确认 manifest content_scripts 先加载 fee-model.cjs（见 npm run sync:fee-model）')
    }
    return fm
  }

  // 2026-12-10 口径收口：OGL 电子接入服务费公式唯一事实源 = fee-model.cjs（本函数只转发）。
  function calcOglServiceFee(sellPriceRub, cnyToRubRate, cfg) {
    return feeModel().calcOglServiceFee(sellPriceRub, cnyToRubRate, cfg || OGL_VALUE_FEE)
  }

  function calcItoHireFee(sellPriceCny, rate) {
    var t = Math.max(0, num(sellPriceCny) || 0)
    var r = rate != null ? Number(rate) : ITO_HIRE_RATE
    return round2(t * Math.max(0, r))
  }

  function estimateFreightCny(weightG, lengthCm, widthCm, heightCm, carrier, priceRub) {
    var w = Math.max(0, num(weightG) || 0)
    var L = Math.max(0, num(lengthCm) || 0)
    var W = Math.max(0, num(widthCm) || 0)
    var H = Math.max(0, num(heightCm) || 0)
    var rub = num(priceRub)
    if (rub == null && carrier && typeof carrier === 'object') rub = num(carrier.priceRub)
    var forcedMode = carrier && typeof carrier === 'object' ? carrier.volumeMode : null
    var volG = volumetricWeightG(L, W, H, VOLUME_DIVISOR)
    var tier = classifyOglTier(w, rub)
    if (!w) return {
      freightCny: null, chargeableWeightG: 0, volumetricWeightG: volG,
      volumetricWeightFreightG: volG, actualWeightG: w,
      estimated: true, carrierName: 'OGL', reason: '未匹配物流类型',
      billable: false, volumeMode: 'actual', sizeClass: null, tier: null,
    }
    var oversized = isOversized(L, W, H)
    var shippable = isOglShippable(L, W, H, w)
    var useVol = tier ? !!tier.volumetric : false
    if (forcedMode === 'volumetric' || forcedMode === '计抛') useVol = true
    if (forcedMode === 'actual' || forcedMode === '不计抛') useVol = false
    var chargeG = useVol ? Math.max(w, volG) : w
    var fixed = tier ? Number(tier.fixed) : 2.9
    var perGram = tier ? Number(tier.perGram) : 0.0247
    var freight = round2(fixed + chargeG * perGram)
    var size = sizeClassOf(w, L, W, H, rub)
    var dims = sortDimsCm(L, W, H)
    return {
      freightCny: freight,
      chargeableWeightG: Math.round(chargeG),
      volumetricWeightG: volG,
      volumetricWeightFreightG: volG,
      actualWeightG: w,
      estimated: true,
      carrierName: 'OGL ' + ((size && size.code) || ''),
      reason: shippable ? '' : '超出 OGL 可运尺寸（最长边≤2m，另两边≤80cm）或超重 35kg',
      billable: useVol && volG > w,
      volumeMode: useVol ? 'volumetric' : 'actual',
      sizeClass: size,
      tier: tier,
      oversized: oversized,
      shippable: shippable,
      dimsSorted: dims,
      formula: (tier ? (tier.fixed + ' + ' + tier.perGram + '×' + Math.round(chargeG) + 'g') : ''),
    }
  }

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100
  }

  /**
   * 利润核算（2026-12-10 口径收口：公式唯一事实源 = fee-model.cjs，全端统一，禁止本地重写）。
   * 统一利润公式（fee-model.PROFIT_FORMULA_TEXT）：
   *   利润 = 售价 − 采购成本 − 国内运费 − 贴单费 − 跨境运费 − 平台佣金
   *          − OGL 电子接入服务费（OGL 渠道，=货值₽×2%，15–200₽/单，即 Ozon 代理费）
   *          − 信用卡手续费 − 提现手续费 − 广告费 − 货损/退货杂费 − VAT 价内税
   *   销售利润率 = 利润 / 售价
   * 与旧口径的差别：①「尾程派送费」即 OGL 电子接入服务费，只收一次（OGL 渠道无独立尾程），
   * includeServiceFee 开关废除、该费恒计入；②ITO 0.3% 私有费项废除（无实账依据）；
   * ③信用卡 1%/提现 1.2% 按 fee-model.DEFAULT_RATES 单列（旧「其他%」杂费 = 货损/退货）。
   */
  function calculateProfit(input) {
    input = input || {}
    var rate = Math.max(1e-4, num(input.cnyToRubRate) || DEFAULT_RATE)
    var sellCny = input.sellPriceCny != null ? Math.max(0, num(input.sellPriceCny) || 0) : 0
    var sellRub = input.sellPriceRub != null && num(input.sellPriceRub) > 0
      ? Math.max(0, num(input.sellPriceRub) || 0)
      : round2(sellCny * rate)
    if (!sellCny && sellRub) sellCny = sellRub / rate
    var purchase = Math.max(0, num(input.purchasePriceCny) || 0)
    var domestic = Math.max(0, num(input.domesticFreightCny) || 0)
    var labeling = Math.max(0, num(input.labelingFeeCny) || 0)
    var freight = Math.max(0, num(input.freightCny) || 0)
    var commRate = Math.max(0, num(input.commissionRate) || 0)
    var adRate = (input.adRate != null && input.adRate !== '') ? Math.max(0, num(input.adRate) || 0) : null
    var miscRate = (input.miscRate != null && input.miscRate !== '') ? Math.max(0, num(input.miscRate) || 0) : null

    var r = feeModel().calcProfit({
      sellPriceCny: sellCny, sellPriceRub: sellRub, fx: rate,
      channel: String(input.channel || 'ogl').toLowerCase(),
      purchaseCny: purchase,
      purchaseShippingCny: domestic,
      labelFeeCny: labeling,
      freightCny: freight,
      commissionPct: commRate > 0 ? commRate : undefined,
      commissionTiers: input.tiers || undefined,
      orderFeePct: num(input.orderFeePct),
      creditCardPct: num(input.creditCardPct),
      withdrawPct: num(input.withdrawPct),
      adPct: adRate,
      miscPct: miscRate,
      vatSharePct: num(input.vatSharePct),
    })

    var purchaseCost = round2(purchase + labeling) // 旧口径：采购成本利润率分母 = 采购 + 贴单
    return {
      sellPriceCny: r.sellPriceCny,
      sellPriceRub: r.sellPriceRub,
      purchasePriceCny: r.fees.purchaseCny,
      freightCny: r.fees.freightCny,
      domesticFreightCny: r.fees.purchaseShippingCny,
      commissionFee: r.fees.commissionCny,
      adFee: r.fees.adFeeCny,
      miscFee: r.fees.miscFeeCny,
      // OGL 电子接入服务费（旧名「尾程」的那笔钱，只收一次；serviceFee 字段名保留兼容）
      serviceFee: r.fees.oglServiceFeeCny,
      serviceFeeRub: r.fees.oglServiceFeeRub,
      tailFeeCny: r.fees.tailFeeCny,
      orderFeeCny: r.fees.orderFeeCny,
      creditCardFeeCny: r.fees.creditCardFeeCny,
      withdrawFeeCny: r.fees.withdrawFeeCny,
      vatCny: r.fees.vatCny,
      internationalTransportServiceFee: 0, // 2026-12-10 口径收口：ITO 私有费项废除
      labelingFeeCny: r.fees.labelFeeCny,
      totalCost: r.totalCostCny,
      profit: r.profitCny,
      saleProfitRate: r.marginPct,
      costProfitRate: r.totalCostCny > 0 ? round2((r.profitCny / r.totalCostCny) * 100) : 0,
      purchaseProfitRate: purchaseCost > 0 ? round2((r.profitCny / purchaseCost) * 100) : 0,
      commissionRate: r.fees.commissionPct,
      cnyToRubRate: rate,
      items: r.items, // 统一费项明细（各端渲染同一公式用）
    }
  }

  /**
   * 2026-12-28 T2.1：采购空间反推上限（与 cloud-erp/src/services/purchaseCeiling.js 同源口径，含 VAT22%）。
   * 给定售价、目标利润率与分母口径（sale=÷售价 | cost=÷总成本 | purchase=÷采购成本），
   * 复用 calculateProfit(purchase=0) 得出非采购成本，零公式漂移反推最高可承受采购成本上限。
   */
  function computePurchaseCeiling(input) {
    input = input || {}
    var marginBase = String(input.marginBase || 'sale').trim().toLowerCase()
    var targetRatePct = (input.targetRatePct === undefined || input.targetRatePct === null || input.targetRatePct === '')
      ? 15
      : Number(input.targetRatePct)
    var domesticFreightIncluded = input.domesticFreightIncluded !== false
    var base = calculateProfit(Object.assign({}, input, {
      purchasePriceCny: 0,
      domesticFreightCny: 0,
    }))
    var sellCny = base.sellPriceCny
    var invalidBase = marginBase !== 'sale' && marginBase !== 'cost' && marginBase !== 'purchase'
    var invalidRate = !isFinite(targetRatePct) || targetRatePct < 0 || (marginBase === 'sale' && targetRatePct >= 100)
    if (!(sellCny > 0) || invalidBase || invalidRate) {
      return {
        ok: false,
        feasible: false,
        reason: 'INVALID_INPUT_OR_DENOMINATOR',
        marginBase: marginBase,
        targetRatePct: targetRatePct,
        sellPriceCny: sellCny,
        nonPurchaseCostCny: null,
        maxTotalPurchaseCny: null,
        maxGoodsCny: null,
        domesticFreightCny: 0,
        domesticFreightIncluded: domesticFreightIncluded,
        purchaseSpacePct: null,
        vatCny: null,
        freightCny: null,
      }
    }
    var nonPurchaseCostCny = base.totalCost
    var rawMax = 0
    if (marginBase === 'sale') {
      rawMax = sellCny * (1 - targetRatePct / 100) - nonPurchaseCostCny
    } else if (marginBase === 'cost') {
      rawMax = (sellCny / (1 + targetRatePct / 100)) - nonPurchaseCostCny
    } else {
      rawMax = (sellCny - nonPurchaseCostCny) / (1 + targetRatePct / 100)
    }
    var maxTotalPurchaseCny = round2(rawMax)
    var domFreight = domesticFreightIncluded ? 0 : Math.max(0, num(input.domesticFreightCny) || 0)
    var maxGoodsCny = round2(maxTotalPurchaseCny - domFreight)
    var purchaseSpacePct = sellCny > 0 ? round2((maxTotalPurchaseCny / sellCny) * 100) : null
    return {
      ok: true,
      feasible: maxTotalPurchaseCny > 0,
      marginBase: marginBase,
      targetRatePct: targetRatePct,
      sellPriceCny: sellCny,
      nonPurchaseCostCny: nonPurchaseCostCny,
      maxTotalPurchaseCny: maxTotalPurchaseCny,
      maxGoodsCny: maxGoodsCny,
      domesticFreightCny: domFreight,
      domesticFreightIncluded: domesticFreightIncluded,
      purchaseSpacePct: purchaseSpacePct,
      vatCny: base.vatCny,
      freightCny: base.freightCny,
    }
  }

  /**
   * 建议售价：max(3.5×(采购+已知运费+国内运费), 目标利润率 30% 反推)
   * 同时给出 15% 销售利润率底线对应售价，便于提示风险。
   */
  function suggestSellPrice(input) {
    var rate = Math.max(1e-4, num(input.cnyToRubRate) || DEFAULT_RATE)
    var purchase = Math.max(0, num(input.purchasePriceCny) || 0)
    var domestic = Math.max(0, num(input.domesticFreightCny) || 0)
    var labeling = Math.max(0, num(input.labelingFeeCny) || 0)
    var freight = Math.max(0, num(input.freightCny) || 0)
    var adRate = Math.max(0, num(input.adRate) || 0) / 100
    var miscRate = Math.max(0, num(input.miscRate) || 0) / 100
    var tiers = input.tiers || DEFAULT_TIERS
    var target = input.targetMargin != null ? Number(input.targetMargin) : 30
    var floor = input.floorMargin != null ? Number(input.floorMargin) : 15
    var multiple = input.minMultiple != null ? Number(input.minMultiple) : 3.5
    var baseCost = purchase + freight + domestic + labeling
    var minByMultiple = (purchase + (freight || 0) + domestic) * multiple
    var itoRate = input.itoHireRate != null ? Number(input.itoHireRate) : ITO_HIRE_RATE

    function invert(marginPct) {
      // 2026-12-10 口径收口：与 calculateProfit 同一成本模型（invertSellCore 二分核，
      // 含 OGL 服务费 clamp、佣金随售价分档）
      var v = invertSellCore(input, marginPct, 'sale')
      return v && v.ok ? v.sellCny : null
    }
    var byTarget = invert(target)
    var byFloor = invert(floor)
    var suggestedCny = Math.max(minByMultiple, byTarget != null ? byTarget : 0)
    if (!purchase) {
      return {
        suggestedCny: null,
        suggestedRub: null,
        minByMultipleCny: null,
        byTargetCny: byTarget,
        byFloorCny: byFloor,
        reason: '请先填写采购价',
        ready: false,
      }
    }
    var reason = '目标利润率 ' + target + '%'
    if (suggestedCny === minByMultiple || (byTarget != null && minByMultiple >= byTarget - 0.05)) {
      reason = '保底 ' + multiple + ' 倍采购成本（含运费）'
    }
    return {
      suggestedCny: round2(suggestedCny),
      suggestedRub: round2(suggestedCny * rate),
      minByMultipleCny: round2(minByMultiple),
      byTargetCny: byTarget != null ? round2(byTarget) : null,
      byFloorCny: byFloor != null ? round2(byFloor) : null,
      reason: reason,
      ready: true,
    }
  }

  function isProductPage(pathname) {
    var p = pathname || (typeof location !== 'undefined' ? location.pathname : '')
    return /\/product\//.test(p) && /(\d{6,})\/?$/.test(p)
  }

  function isListPage(pathname) {
    var p = pathname || (typeof location !== 'undefined' ? location.pathname : '')
    if (isProductPage(p)) return false
    return /\/(search|category|highlight|seller|brand|highlights|promo|template)\//.test(p)
      || /\/(search|category)\b/.test(p)
      || (typeof location !== 'undefined' && /[?&]text=/.test(location.search || ''))
  }

  async function requestSellerAnalytics(sku, opts) {
    if (typeof chrome === 'undefined' || !chrome.runtime || !chrome.runtime.sendMessage) {
      return { ok: false, error: 'NO_EXTENSION', message: '扩展通道不可用' }
    }
    try {
      var resp = await chrome.runtime.sendMessage({
        type: 'ZL_OZON_SELLER_ANALYTICS',
        sku: String(sku || ''),
        forceLive: !!(opts && opts.forceLive),
      })
      return resp || { ok: false, error: 'NO_RESPONSE' }
    } catch (e) {
      return { ok: false, error: String(e && e.message || e) }
    }
  }

  function shelfDateOnly(v) {
    if (v == null || v === '') return ''
    var s = String(v).trim()
    var m = s.match(/(\d{4}-\d{2}-\d{2})/)
    if (m) return m[1]
    var d = parseCreateDate(s)
    return d ? d.toISOString().slice(0, 10) : s.replace(/[（(]\s*\d+\s*天\s*[)）]/g, '').trim()
  }

  function statsFromWhatToSellRaw(raw) {
    var rec = { sales: null, dateStr: '', days: null, ok: false, error: '', source: 'what_to_sell' }
    if (!raw) return rec
    var mapped = mapWhatToSellItem(raw, {})
    rec.sales = mapped.soldCount != null ? mapped.soldCount : num(raw.soldCount)
    rec.dateStr = shelfDateOnly(mapped.nullableCreateDate || raw.nullableCreateDate)
    rec.days = mapped.createDays
    rec.redemption = mapped.redemptionShare != null ? mapped.redemptionShare : num(raw.nullableRedemptionRate)
    rec.ctr = mapped.custom_click_rate != null ? mapped.custom_click_rate : null
    rec.atc = mapped.convToCartPdp != null ? mapped.convToCartPdp : num(raw.convToCartPdp)
    rec.cvo = mapped.convViewToOrder != null ? mapped.convViewToOrder : num(raw.convViewToOrder)
    rec.ok = rec.sales != null || !!rec.dateStr || rec.redemption != null || rec.ctr != null || rec.atc != null || rec.cvo != null
    return rec
  }

  /** 按 SKU 拉 what_to_sell（官方月销 soldCount、上架 nullableCreateDate）。严格最多前 20 名，轻并发 2 + 间隔 250ms。 */
  async function enrichFollowStats(skus, opts) {
    opts = opts || {}
    var limit = Math.min(20, Math.max(0, num(opts.limit) != null ? num(opts.limit) : 20))
    var delay = Math.max(150, num(opts.delayMs) || 250)
    var concurrency = Math.max(1, Math.min(3, Number(opts.concurrency) || 2))
    var cache = opts.cache || {}
    var list = []
    var seen = {}
    ;(skus || []).forEach(function (s) {
      var id = String(s || '').trim()
      if (!id || seen[id]) return
      seen[id] = 1
      list.push(id)
    })
    list = list.slice(0, limit)
    var out = {}
    var cursor = 0
    var gate = Promise.resolve()
    function schedule() {
      var job = gate.then(function () { return delay ? new Promise(function (resolve) { setTimeout(resolve, delay) }) : null })
      gate = job.catch(function () {})
      return job
    }
    async function worker() {
      while (true) {
        if (opts.aborted && opts.aborted()) return
        var idx = cursor++
        if (idx >= list.length) return
        var sku = list[idx]
        if (cache[sku]) {
          out[sku] = cache[sku]
          if (opts.onEach) opts.onEach(sku, cache[sku], idx, list.length, 'cache')
          continue
        }
        await schedule()
        if (opts.aborted && opts.aborted()) return
        var resp = await requestSellerAnalytics(sku)
        var raw = resp && resp.ok ? (resp.item || (resp.data && resp.data.items && resp.data.items[0]) || null) : null
        var rec = statsFromWhatToSellRaw(raw)
        rec.via = resp && resp.via
        if (raw && raw.sku && String(raw.sku) !== String(sku)) {
          rec = { sales: null, dateStr: '', days: null, ok: false, error: 'SKU_MISMATCH', source: 'what_to_sell', via: rec.via, rawSku: String(raw.sku) }
        } else if (!(resp && resp.ok)) {
          rec.error = (resp && (resp.error || resp.message)) || 'NO_RESPONSE'
        }
        cache[sku] = rec
        out[sku] = rec
        if (opts.onEach) opts.onEach(sku, rec, idx, list.length, rec.ok ? 'ok' : 'miss')
      }
    }
    var workers = []
    for (var w = 0; w < Math.min(concurrency, Math.max(list.length, 0)); w++) workers.push(worker())
    await Promise.all(workers)
    return { results: out, cache: cache, requested: list.length }
  }

  function loadPrefs() {
    return new Promise(function (resolve) {
      try {
        chrome.storage.local.get([STORAGE_KEYS.rate, STORAGE_KEYS.prefs], function (obj) {
          resolve({
            cnyToRubRate: num(obj && obj[STORAGE_KEYS.rate]) || DEFAULT_RATE,
            prefs: (obj && obj[STORAGE_KEYS.prefs]) || {},
          })
        })
      } catch (e) {
        resolve({ cnyToRubRate: DEFAULT_RATE, prefs: {} })
      }
    })
  }

  function savePrefs(patch) {
    patch = patch || {}
    loadPrefs().then(function (cur) {
      var data = {}
      if (patch.cnyToRubRate != null) data[STORAGE_KEYS.rate] = Number(patch.cnyToRubRate)
      if (patch.prefs) data[STORAGE_KEYS.prefs] = Object.assign({}, cur.prefs || {}, patch.prefs)
      try { chrome.storage.local.set(data) } catch (e) { /* ignore */ }
    })
  }


  /* 采购链接解析：与金核订单列表/在售/采集箱共用的 parsePurchaseInput 逻辑对齐
   * 源：packages/desktop/src/renderer/utils/purchaseLink.js
   * 从混合文本（标题+链接+跟踪参数）抽出纯 URL，1688 归一化为裸详情页。 */
  var PLATFORM_LABELS = { '1688': '1688', taobao: '淘宝', pdd: '拼多多', jd: '京东', other: '其他' }
  function extractUrlFromText(text) {
    if (!text) return ''
    var s = String(text)
    var m = s.match(/https?:\/\/[^\s\u4e00-\u9fff\u3000-\u303f\u201c\u201d\u2018\u2019「」【】"'<>（）()《》、，。；：？！]+/i)
    if (m) return m[0].trim().replace(/[),.;，。：]+$/, '')
    // 2026-12-04：兼容「没有 http:// 前缀」的站内短链（复制分享文案时常见）
    // 例：m.tb.cn/h.gXxxx?tk=abc、detail.1688.com/offer/123.html?spm=...
    var m2 = s.match(/(?:^|[\s，。、；：【】「」（）()<>《》])((?:[a-z0-9-]+\.)*(?:1688\.com|taobao\.com|tmall\.com|tb\.cn|yangkeduo\.com|pinduoduo\.com|jd\.com|3\.cn)\/[^\s\u4e00-\u9fff\u3000-\u303f]+)/i)
    if (m2) return ('https://' + m2[1]).replace(/[),.;，。：]+$/, '')
    return ''
  }
  function normalize1688Url(url) {
    if (!url) return url
    var u = String(url).trim()
    var mPage = u.match(/https?:\/\/[^/]*m\.1688\.com\/page\/index\.htm\?offerId=(\d+)/i)
    if (mPage) return 'https://detail.1688.com/offer/' + mPage[1] + '.html'
    var detail = u.match(/https?:\/\/detail\.1688\.com\/offer\/(\d+)(?:\.html)?/i)
    if (detail) return 'https://detail.1688.com/offer/' + detail[1] + '.html'
    var mOffer = u.match(/https?:\/\/[^/]*m\.1688\.com\/offer\/(\d+)(?:\.html)?/i)
    if (mOffer) return 'https://detail.1688.com/offer/' + mOffer[1] + '.html'
    if (/1688\.com/i.test(u)) {
      var q = u.indexOf('?')
      return q > 0 ? u.slice(0, q) : u
    }
    return u
  }
  function normalizePurchaseUrl(url) {
    if (!url) return ''
    var u = String(url).trim()
    if (/1688\.com/i.test(u)) return normalize1688Url(u)
    return u
  }
  function detectPurchasePlatform(url) {
    if (!url) return ''
    var u = String(url).toLowerCase()
    if (u.indexOf('1688.com') >= 0) return '1688'
    if (u.indexOf('taobao.com') >= 0 || u.indexOf('tmall.com') >= 0 || u.indexOf('tb.cn') >= 0 || u.indexOf('etao.com') >= 0) return 'taobao'
    if (u.indexOf('yangkeduo.com') >= 0 || u.indexOf('pinduoduo.com') >= 0) return 'pdd'
    if (u.indexOf('jd.com') >= 0 || u.indexOf('3.cn') >= 0) return 'jd'
    return ''
  }
  function parsePurchaseInput(text) {
    if (!text || !String(text).trim()) return null
    var raw = extractUrlFromText(String(text))
    if (!raw) return null
    var url = normalizePurchaseUrl(raw)
    var platform = detectPurchasePlatform(url)
    return { url: url, platform: platform, platformLabel: platform ? PLATFORM_LABELS[platform] : '' }
  }

  function sleepMs(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, Math.max(0, ms || 0)) })
  }

  /**
   * 用官方 entrypoint page/json/v2 读取某 SKU 的 PDP 价格组件（webPrice / webSale）。
   * 用于跟卖列表 only-cardPrice 行补齐灰标。不调用任何私有主机。
   */
  function pickPdpPriceState(components, rate) {
    var order = ['webPrice', 'webSale', 'webMarketingPrice', 'webSinglePrice', 'webPriceView']
    var best = null
    var bestName = ''
    function consider(name, st) {
      if (!st || typeof st !== 'object') return
      var pdp = parsePdpPriceFields(st, rate)
      if (!pdp || (pdp.greenCny == null && pdp.grayCny == null && pdp.blackCny == null)) return
      if (!best) { best = pdp; bestName = name; return }
      if (best.grayCny == null && pdp.grayCny != null) { best = pdp; bestName = name }
    }
    for (var i = 0; i < order.length; i++) consider(order[i], components.getState(order[i]))
    if (!(best && best.grayCny != null) && components.statesByName) {
      Object.keys(components.statesByName).forEach(function (name) {
        (components.getStates(name) || []).forEach(function (st) { consider(name, st) })
      })
    }
    if (best) best._widgetName = bestName
    return best
  }

  var ANALYTICS_HINT_KEYS = [
    'soldCount', 'soldSum', 'qtyViewPdp', 'sessionCountSearch', 'views',
    'nullableRedemptionRate', 'redemptionRate', 'convToCartPdp', 'convViewToOrder',
    'convToCartSearch', 'nullableCreateDate', 'createDate', 'daysOnSite', 'shelfDays',
  ]

  function inspectPdpAnalyticsFields(data) {
    var found = {}
    var widgets = []
    var together = null
    function scan(obj, depth, widget) {
      if (!obj || typeof obj !== 'object' || depth > 8) return
      if (Array.isArray(obj)) {
        obj.slice(0, 40).forEach(function (it) { scan(it, depth + 1, widget) })
        return
      }
      var hits = []
      ANALYTICS_HINT_KEYS.forEach(function (k) {
        if (obj[k] != null && obj[k] !== '') {
          if (!found[k]) found[k] = { widget: widget || '', sample: obj[k] }
          hits.push(k)
        }
      })
      if (hits.length >= 3 && !together) {
        together = { widget: widget || '', keys: hits.slice() }
      }
      Object.keys(obj).forEach(function (k) {
        if (k === 'widgetStates') return
        var child = obj[k]
        if (child && typeof child === 'object') scan(child, depth + 1, widget)
      })
    }
    var components = parseWidgetComponents(data || {})
    var names = components.statesByName ? Object.keys(components.statesByName) : []
    names.forEach(function (name) {
      widgets.push(name)
      ;(components.getStates(name) || []).forEach(function (st) { scan(st, 0, name) })
    })
    return {
      hasAnalyticsBundle: !!together,
      together: together,
      foundKeys: Object.keys(found),
      found: found,
      widgetNames: widgets,
    }
  }

  async function fetchPdpPriceFieldsForSku(sku, rate) {
    var tried = []
    var id = String(sku || '').trim()
    if (!/^\d{6,}$/.test(id)) return { ok: false, tried: tried, reason: 'bad-sku' }
    var paths = [
      '/product/' + id + '/',
      '/product/' + id + '/?layout_container=pdpPage2column&layout_page_index=2',
    ]
    var last = null
    var analytics = null
    for (var i = 0; i < paths.length; i++) {
      var rec = { endpoint: 'GET /api/entrypoint-api.bx/page/json/v2?url=' + paths[i], ok: false }
      try {
        var data = await fetchPageJson(paths[i])
        rec.ok = true
        rec.http = 200
        rec.hasWidgetStates = !!(data && data.widgetStates)
        var components = parseWidgetComponents(data || {})
        var pdp = pickPdpPriceState(components, rate || DEFAULT_RATE)
        rec.hasWebPrice = !!(components.getState('webPrice') || components.getState('webSale'))
        rec.widgetName = pdp && pdp._widgetName
        rec.widgetNames = components.statesByName ? Object.keys(components.statesByName) : []
        if (!analytics) analytics = inspectPdpAnalyticsFields(data)
        rec.analyticsKeys = analytics && analytics.foundKeys
        rec.hasAnalyticsBundle = !!(analytics && analytics.hasAnalyticsBundle)
        if (pdp) {
          rec.greenCny = pdp.greenCny
          rec.grayCny = pdp.grayCny
          rec.blackCny = pdp.blackCny
          rec.backendCny = pdp.backendCny
          rec.mode = pdp.mode
          last = pdp
        }
        tried.push(rec)
        if (pdp && pdp.grayCny != null) {
          pdp.ok = true
          pdp.source = rec.endpoint
          pdp.tried = tried
          pdp.analytics = analytics
          return pdp
        }
      } catch (err) {
        rec.ok = false
        rec.error = String(err && err.message || err)
        tried.push(rec)
      }
    }
    if (last) {
      last.ok = !!(last.grayCny != null)
      last.tried = tried
      last.analytics = analytics
      last.reason = last.grayCny != null ? '' : 'no-gray'
      return last
    }
    return { ok: false, greenCny: null, grayCny: null, blackCny: null, backendCny: null, tried: tried, analytics: analytics, reason: 'no-gray' }
  }

    function applyPdpPricesToOffer(offer, pdp) {
    if (!offer || !pdp) return offer
    if (pdp.greenCny != null && !(offer.greenCny > 0)) offer.greenCny = pdp.greenCny
    if (pdp.grayCny != null) offer.grayCny = pdp.grayCny
    if (pdp.blackCny != null && offer.greenCny == null && offer.grayCny == null) offer.blackCny = pdp.blackCny
    var est = estimateBackendPrice(offer.greenCny, offer.grayCny, offer.blackCny)
    offer.backendCny = est.value
    offer.backendBranch = est.branch
    offer.backendFormula = est.formula
    offer.sortCny = offer.greenCny != null ? offer.greenCny : offer.blackCny
    if (est.value != null) offer.sellCny = est.value
    offer.priceMode = offer.greenCny != null ? 'subsidy' : (offer.blackCny != null ? 'black' : offer.priceMode)
    offer.graySource = pdp.source || ''
    return offer
  }

  var grayPriceMem = {}
  var GRAY_CACHE_KEY = 'zl_jinhe_gray_price_v1'

  function grayCacheGet(sku) {
    return grayPriceMem[String(sku || '')] || null
  }
  function grayCacheSet(sku, rec) {
    if (!sku || !rec) return
    grayPriceMem[String(sku)] = {
      grayCny: rec.grayCny,
      greenCny: rec.greenCny,
      blackCny: rec.blackCny,
      backendCny: rec.backendCny,
      backendBranch: rec.backendBranch,
      source: rec.source || rec.graySource || '',
      ts: Date.now(),
    }
  }
  function loadGrayCacheMap(map) {
    if (!map || typeof map !== 'object') return 0
    var n = 0
    Object.keys(map).forEach(function (k) {
      if (map[k] && (map[k].grayCny != null || map[k].blackCny != null)) {
        grayPriceMem[k] = map[k]
        n++
      }
    })
    return n
  }
  function dumpGrayCacheMap() {
    return grayPriceMem
  }
  function applyGrayCacheToOffer(offer) {
    if (!offer || !offer.sku) return false
    var rec = grayCacheGet(offer.sku)
    if (!rec) return false
    if (offer.grayCny == null && rec.grayCny != null) {
      applyPdpPricesToOffer(offer, rec)
      offer.graySource = rec.source || 'cache'
      return true
    }
    return false
  }
  function applyGrayCacheToSellers(sellers) {
    var n = 0
    ;(sellers || []).forEach(function (s) { if (applyGrayCacheToOffer(s)) n++ })
    return n
  }

  /**
   * 对「有绿无灰」的跟卖行补齐灰标。先走内存缓存，再小并发请求官方 PDP。
   * concurrency 默认 3，minIntervalMs 默认 200，不调私有接口。
   * 仅黑标行不请求。
   */
  async function enrichMissingGrayPrices(sellers, opts) {
    opts = opts || {}
    var rate = opts.rate || DEFAULT_RATE
    var delay = opts.minIntervalMs != null ? Number(opts.minIntervalMs) : (opts.delayMs != null ? Number(opts.delayMs) : 200)
    var concurrency = Math.max(1, Math.min(5, Number(opts.concurrency) || 3))
    var list = Array.isArray(sellers) ? sellers : []
    var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()
    var cached = 0
    list.forEach(function (s) { if (applyGrayCacheToOffer(s)) cached++ })
    var need = list.filter(function (s) { return s && s.sku && s.greenCny != null && s.grayCny == null })
    var report = {
      total: list.length, need: need.length, filled: 0, miss: 0, cached: cached,
      rows: [], requests: 0, concurrency: concurrency, minIntervalMs: delay,
      analytics: { scanned: 0, hasBundle: 0, keys: {} },
    }
    var cursor = 0
    var gate = Promise.resolve()
    function schedule() {
      var wait = delay > 0 ? delay : 0
      var job = gate.then(function () { return wait ? sleepMs(wait) : null })
      gate = job.catch(function () {})
      return job
    }
    async function runOne(offer, idx) {
      if (opts.aborted && opts.aborted()) return
      await schedule()
      if (opts.aborted && opts.aborted()) return
      var pdp = await fetchPdpPriceFieldsForSku(offer.sku, rate)
      report.requests += 1
      if (pdp && pdp.tried) report.requests += Math.max(0, pdp.tried.length - 1)
      if (pdp && pdp.analytics) {
        report.analytics.scanned++
        if (pdp.analytics.hasAnalyticsBundle) report.analytics.hasBundle++
        ;(pdp.analytics.foundKeys || []).forEach(function (k) { report.analytics.keys[k] = (report.analytics.keys[k] || 0) + 1 })
        offer.pdpAnalytics = pdp.analytics
      }
      var row = {
        sku: String(offer.sku),
        ok: !!(pdp && pdp.grayCny != null),
        source: pdp && pdp.source,
        tried: pdp && pdp.tried,
        green: offer.greenCny,
        gray: pdp && pdp.grayCny,
        reason: pdp && pdp.reason,
        analyticsKeys: pdp && pdp.analytics && pdp.analytics.foundKeys,
      }
      if (pdp && pdp.grayCny != null) {
        applyPdpPricesToOffer(offer, pdp)
        grayCacheSet(offer.sku, offer)
        report.filled++
        row.backend = offer.backendCny
        row.branch = offer.backendBranch
      } else {
        report.miss++
      }
      report.rows.push(row)
      if (opts.onEach) opts.onEach(offer, row, idx, need.length)
    }
    var workers = []
    for (var w = 0; w < Math.min(concurrency, Math.max(need.length, 0)); w++) {
      workers.push((async function () {
        while (true) {
          if (opts.aborted && opts.aborted()) return
          var idx = cursor++
          if (idx >= need.length) return
          await runOne(need[idx], idx)
        }
      })())
    }
    await Promise.all(workers)
    var t1 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now()
    report.elapsedMs = Math.round(t1 - t0)
    if (opts.onCachePersist) {
      try { opts.onCachePersist(dumpGrayCacheMap()) } catch (e2) { /* ignore */ }
    }
    return report
  }

    var Core = {
    DEFAULT_RATE: DEFAULT_RATE,
    DEFAULT_TIERS: DEFAULT_TIERS,
    SCORING_MODEL_VERSION: SCORING_MODEL_VERSION,
    DEFAULT_FX_RUB_PER_CNY: DEFAULT_FX_RUB_PER_CNY,
    ABNORMAL_PRICE_RUB: ABNORMAL_PRICE_RUB,
    rubToCny: rubToCny,
    OGL: OGL,
    DATA_FIELDS: DATA_FIELDS,
    clean: clean,
    cleanTitle: cleanTitle,
    num: num,
    pos: pos,
    esc: esc,
    extractSkuFromUrl: extractSkuFromUrl,
    classifyOfferPrices: classifyOfferPrices,
    estimateBackendPrice: estimateBackendPrice,
    parsePdpPriceFields: parsePdpPriceFields,
    pickPdpPriceState: pickPdpPriceState,
    invertSellForMargin: invertSellForMargin,
    invertSellForKind: invertSellForKind,
    buildOfferSku: buildOfferSku,
    vatRateToShare: vatRateToShare,
    normalizeOfferPrefix: normalizeOfferPrefix,
    shopCodeToShort: shopCodeToShort,
    buildOfferBase: buildOfferBase,
    buildOfferIdV2: buildOfferIdV2,
    deriveStoreOfferId: deriveStoreOfferId,
    VAT22_RATE_PCT: VAT22_RATE_PCT,
    VAT22_SHARE_PCT: VAT22_SHARE_PCT,
    salePriceIndex: salePriceIndex,
    salePriceTag: salePriceTag,
    sortPriceCny: sortPriceCny,
    parseMoneyToken: parseMoneyToken,
    collectFromPage: collectFromPage,
    extractDimsFromDom: extractDimsFromDom,
    fetchOtherOffers: fetchOtherOffers,
    requestOfficialPackaging: requestOfficialPackaging,
    requestSearchCopyFlag: requestSearchCopyFlag,
    parseSellerOffer: parseSellerOffer,
    parseWebSellerList: parseWebSellerList,
    formatFollowText: formatFollowText,
    extractOtherOffersSummaryFromDom: extractOtherOffersSummaryFromDom,
    extractSellerCountFromDom: extractSellerCountFromDom,
    volumetricWeightG: volumetricWeightG,
    sortDimsCm: sortDimsCm,
    isOversized: isOversized,
    isOglShippable: isOglShippable,
    isNewProduct: isNewProduct,
    lookupCommissionTiers: lookupCommissionTiers,
    commissionThresholdCny: commissionThresholdCny,
    sizeClassOf: sizeClassOf,
    classifyOglTier: classifyOglTier,
    calcOglServiceFee: calcOglServiceFee,
    calcItoHireFee: calcItoHireFee,
    OGL_TIERS: OGL_TIERS,
    OGL_VALUE_FEE: OGL_VALUE_FEE,
    ITO_HIRE_RATE: ITO_HIRE_RATE,
    OGL_SETTLEMENT_RATE: OGL_SETTLEMENT_RATE,
    rankAmongSellers: rankAmongSellers,
    backendPriceAtRank: backendPriceAtRank,
    VOLUME_DIVISOR: VOLUME_DIVISOR,
    parseWidgetComponents: parseWidgetComponents,
    parseCharacteristics: parseCharacteristics,
    normalizeWeightG: normalizeWeightG,
    normalizeDimsCm: normalizeDimsCm,
    dimsFromWhatToSellAttributes: dimsFromWhatToSellAttributes,
    mapWhatToSellItem: mapWhatToSellItem,
    compactRawFields: compactRawFields,
    normalizeBrandName: normalizeBrandName,
    isBranded: isBranded,
    categoryChineseName: categoryChineseName,
    extractBreadcrumbsFromDom: extractBreadcrumbsFromDom,
    chineseCategoryTokens: chineseCategoryTokens,
    categoryZhPath: categoryZhPath,
    profitColorBand: profitColorBand,
    shelfColorBand: shelfColorBand,
    redeemColorBand: redeemColorBand,
    ctrColorBand: ctrColorBand,
    atcColorBand: atcColorBand,
    cvoColorBand: cvoColorBand,
    productAgeTag: productAgeTag,
    productAgeBadge: productAgeBadge,
    ageBadgeText: ageBadgeText,
    followAdviceLabel: followAdviceLabel,
    diagnoseCardRisks: diagnoseCardRisks,
    parseDeliveryInfo: parseDeliveryInfo,
    deliveryLabel: deliveryLabel,
    NEW_PRODUCT_MAX_DAYS: NEW_PRODUCT_MAX_DAYS,
    parsePurchaseInput: parsePurchaseInput,
    extractUrlFromText: extractUrlFromText,
    normalizePurchaseUrl: normalizePurchaseUrl,
    detectPurchasePlatform: detectPurchasePlatform,
    fetchPageJson: fetchPageJson,
    productPathFromUrl: productPathFromUrl,
    parsePdpPriceFields: parsePdpPriceFields,
    parseWebPriceText: parseWebPriceText,
    extractPdpPricesFromDom: extractPdpPricesFromDom,
    pickPdpPriceState: pickPdpPriceState,
    fetchPdpPriceFieldsForSku: fetchPdpPriceFieldsForSku,
    enrichMissingGrayPrices: enrichMissingGrayPrices,
    applyGrayCacheToSellers: applyGrayCacheToSellers,
    loadGrayCacheMap: loadGrayCacheMap,
    dumpGrayCacheMap: dumpGrayCacheMap,
    grayCacheGet: grayCacheGet,
    GRAY_CACHE_KEY: GRAY_CACHE_KEY,
    inspectPdpAnalyticsFields: inspectPdpAnalyticsFields,
    applyPdpPricesToOffer: applyPdpPricesToOffer,
    isAbsentValue: isAbsentValue,
    inferCanCopy: inferCanCopy,
    scoreFollowWorth: scoreFollowWorth,
    WTS_PERIOD_DAYS: WTS_PERIOD_DAYS,
    parseSalesDynamics: parseSalesDynamics,
    parseCreateDate: parseCreateDate,
    displayField: displayField,
    pickCommissionRate: pickCommissionRate,
    estimateFreightCny: estimateFreightCny,
    calculateProfit: calculateProfit,
    computePurchaseCeiling: computePurchaseCeiling,
    suggestSellPrice: suggestSellPrice,
    isProductPage: isProductPage,
    isListPage: isListPage,
    requestSellerAnalytics: requestSellerAnalytics,
    enrichFollowStats: enrichFollowStats,
    statsFromWhatToSellRaw: statsFromWhatToSellRaw,
    shelfDateOnly: shelfDateOnly,
    ozonAbsUrl: ozonAbsUrl,
    loadPrefs: loadPrefs,
    savePrefs: savePrefs,
    fmtDash: fmtDash,
    fmtPct: fmtPct,
    fmtMoneyRub: fmtMoneyRub,
    fmtMoneyCny: fmtMoneyCny,
    round2: round2,
  }
  global.__zlOzonCore = Core
  if (typeof module !== 'undefined' && module.exports) module.exports = Core
})(typeof window !== 'undefined' ? window : globalThis)

/**
 * ozon-pdp-translate.js — OZON 详情页零成本、零污染局部中文旁注
 *
 * 硬约束：
 *   1. 绝不改写页面原有俄文 DOM 文本节点；所有中文副行/徽标均独立插入并带 data-zl-tr="1"。
 *   2. ozon-core.js 的 DOM 兜底采集已显式跳过 [data-zl-tr]，眼睛看中文、底层采 100% 纯俄文。
 *   3. 三层分级：
 *      - L1（默认免费零请求）：发货地（本土/跨境/FBO 红绿标）、送达日期+天数（≤3天预警）、库存/退货、120+ 常用属性名
 *      - L2（免费机翻+本地缓存）：面包屑类目（优先本地 ozon-categories.json）、俄文标题、含西里尔字母的参数值
 *      - L3（未来按次扣积分）：整段长描述精翻 / 图片 OCR 翻译（本文件不调用任何付费大模型）
 */
;(function () {
  'use strict'
  if (window.__zlOzonTranslate) return

  var C = function () { return window.__zlOzonCore }
  var TR_ATTR = 'data-zl-tr'
  var TR_STYLE_ID = '__zl-tr-style'
  var PREFS_KEY = 'zl_pdp_translate_prefs_v1'
  var CACHE_KEY = 'zl_pdp_tr_cache_v1'
  var MAX_CACHE = 400

  var prefs = { enabled: true, l1Auto: true, l2Auto: true }
  var localCache = {}
  var inFlightTexts = {}
  var lastHref = ''
  var scanTimer = 0
  var observer = null
  var cacheSaveTimer = 0

  var CSS = (
    '.zl-tr-crumbs{margin:6px 0 8px;padding:6px 10px;border-radius:8px;background:#f0f6ff;border:1px solid #dbeafe;text-align:left;'
    + 'color:#1e40af;font:600 12.5px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;word-break:break-word}'
    + '.zl-tr-title{margin:6px 0 4px;padding:6px 10px;border-left:3.5px solid #2563eb;background:#f8fafc;border-radius:0 7px 7px 0;text-align:left;'
    + 'color:#0f172a;font:700 14px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif}'
    + '.zl-tr-k{display:block;font:500 11.5px/1.3 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#64748b;margin-top:2px;text-align:left}'
    + '.zl-tr-v{display:block;font:600 12px/1.35 -apple-system,"PingFang SC","Microsoft YaHei",sans-serif;color:#2563eb;margin-top:2px;text-align:left}'
    + '.zl-tr-deliv-card{margin:8px 0 10px;padding:11px 13px;border-radius:11px;border:1px solid #cbd5e1;border-left:4px solid #64748b;background:#f8fafc;text-align:left;'
    + 'font:500 12px/1.45 -apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;display:flex;flex-direction:column;align-items:flex-start;gap:8px;box-sizing:border-box;width:100%}'
    + '.zl-tr-deliv-card.loc{background:#fef2f2;border-color:#fca5a5;border-left-color:#dc2626}'
    + '.zl-tr-deliv-card.cb{background:#ecfdf5;border-color:#6ee7b7;border-left-color:#059669}'
    + '.zl-tr-deliv-card.warn{background:#fff7ed;border-color:#fdba74;border-left-color:#ea580c}'
    + '.zl-tr-top{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:6px;width:100%;text-align:left}'
    + '.zl-tr-tag{display:inline-flex;align-items:center;padding:2px 7px;border-radius:5px;font-size:11.5px;font-weight:800;line-height:1.35;color:#fff;white-space:nowrap;flex:none;background:#475569}'
    + '.zl-tr-tag.cb{background:#059669}'
    + '.zl-tr-tag.loc{background:#dc2626}'
    + '.zl-tr-tag.warn{background:#ea580c}'
    + '.zl-tr-tag.unk{background:#475569}'
    + '.zl-tr-origin{font-size:15px;font-weight:900;letter-spacing:-.01em;line-height:1.3;text-align:left;color:#0f172a}'
    + '.zl-tr-origin.loc{color:#b91c1c}'
    + '.zl-tr-origin.cb{color:#065f46}'
    + '.zl-tr-origin.warn{color:#c2410c}'
    + '.zl-tr-origin.unk{color:#334155}'
    + '.zl-tr-deliv-row{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:7px;width:100%;text-align:left}'
    + '.zl-tr-deliv-btn{display:inline-flex;align-items:center;gap:4px;padding:5px 11px;border-radius:7px;font-size:13px;font-weight:800;line-height:1.25;white-space:nowrap;flex:none;background:#2563eb;color:#fff;box-shadow:0 2px 6px rgba(37,99,235,.22)}'
    + '.zl-tr-deliv-btn.fast{background:#dc2626;box-shadow:0 2px 6px rgba(220,38,38,.25)}'
    + '.zl-tr-deliv-btn.soon{background:#ea580c;box-shadow:0 2px 6px rgba(234,88,12,.25)}'
    + '.zl-tr-sub{display:flex;align-items:center;justify-content:flex-start;flex-wrap:wrap;gap:6px;width:100%;text-align:left}'
    + '.zl-tr-badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:6px;font-size:11.5px;font-weight:800;line-height:1.35}'
    + '.zl-tr-badge.stock{background:#fef3c7;color:#b45309;border:1px solid #fde68a}'
    + '.zl-tr-note{font-size:11.5px;color:#475569;text-align:left;line-height:1.4}'
  )

  var RU_MONTHS = {
    'январ': 1, 'феврал': 2, 'март': 3, 'апрел': 4, 'ма': 5, 'мая': 5, 'май': 5,
    'июн': 6, 'июл': 7, 'август': 8, 'сентябр': 9, 'октябр': 10, 'ноябр': 11, 'декабр': 12,
  }

  var RU_REGIONS = [
    [/московск/i, '莫斯科州'], [/москв/i, '莫斯科'],
    [/ленинградск/i, '列宁格勒州'], [/санкт-петербург|петербург|спб/i, '圣彼得堡'],
    [/кировск/i, '基洛夫州'], [/краснодарск/i, '克拉斯诺达尔'],
    [/свердловск/i, '斯维尔德洛夫斯克州'], [/екатеринбург/i, '叶卡捷琳堡'],
    [/татарстан/i, '鞑靼斯坦'], [/казан/i, '喀山'],
    [/ростовск/i, '罗斯托夫州'], [/новосибирск/i, '新西伯利亚'],
    [/самарск/i, '萨马拉州'], [/нижегородск|нижний новгород/i, '下诺夫哥罗德'],
    [/челябинск/i, '车里雅宾斯克'], [/воронежск/i, '沃罗涅日州'],
    [/пермск/i, '彼尔姆边疆区'], [/башкортостан|уфа/i, '巴什科尔托斯坦'],
    [/волгоградск/i, '伏尔加格勒州'], [/саратовск/i, '萨拉托夫州'],
    [/омск/i, '鄂木斯克'], [/тюменск/i, '秋明州'],
    [/иркутск/i, '伊尔库茨克'], [/красноярск/i, '克拉斯诺亚尔斯克'],
    [/приморск|владивосток/i, '滨海边疆区'], [/хабаровск/i, '哈巴罗夫斯克'],
    [/калининградск/i, '加里宁格勒'], [/ставропольск/i, '斯塔夫罗波尔'],
    [/тульск/i, '图拉州'], [/тверск/i, '特维尔州'],
    [/ярославск/i, '雅罗斯拉夫尔州'], [/рязанск/i, '梁赞州'],
    [/владимирск/i, '弗拉基米尔州'], [/калужск/i, '卡卢加州'],
    [/ивановск/i, '伊万诺沃州'], [/костромск/i, '科斯特罗马州'],
    [/смоленск/i, '斯摩棱斯克州'], [/брянск/i, '布良斯克州'],
    [/курск/i, '库尔斯克州'], [/белгородск/i, '别尔哥罗德州'],
    [/липецк/i, '利佩茨克州'], [/тамбовск/i, '坦波夫州'],
    [/орловск/i, '奥廖尔州'], [/пензенск/i, '奔萨州'],
    [/ульяновск/i, '乌里扬诺夫斯克'], [/оренбургск/i, '奥伦堡州'],
    [/удмурт|ижевск/i, '乌德穆尔特'], [/чуваш|чебоксар/i, '楚瓦什'],
    [/вологодск/i, '沃洛格达州'], [/архангельск/i, '阿尔汉格尔斯克'],
    [/мурманск/i, '摩尔曼斯克'], [/карел/i, '卡累利阿'],
    [/псковск/i, '普斯科夫州'], [/новгородск/i, '诺夫哥罗德州'],
    [/крым/i, '克里米亚'], [/дагестан/i, '达吉斯坦'],
    [/алтай/i, '阿尔泰'], [/кемеровск|кузбасс/i, '克麦罗沃州'],
    [/томск/i, '托木斯克州'], [/амурск/i, '阿穆尔州'],
    [/бурят/i, '布里亚特'], [/сахалин/i, '萨哈林'],
    [/хакас/i, '哈卡斯'], [/марий эл/i, '马里埃尔'],
    [/мордов/i, '莫尔多瓦'], [/беларусь|белорусс|минск/i, '白俄罗斯'],
    [/казахстан|алматы|астана/i, '哈萨克斯坦'],
  ]

  var SPEC_KEY_DICT = {
    'тип': '类型',
    'партномер (артикул производителя)': '制造商零件号',
    'артикул производителя': '制造商零件号',
    'артикул': '货号/SKU',
    'вид мототехники': '适用摩托车型',
    'марка мототехники': '摩托品牌',
    'марка тс': '车辆品牌',
    'модель тс': '车辆型号',
    'количество, штук': '数量（件）',
    'количество в упаковке, шт': '包装数量（件）',
    'бренд': '品牌',
    'цвет': '颜色',
    'название цвета': '颜色名称',
    'материал': '材质',
    'страна-изготовитель': '产地/制造国',
    'гарантийный срок': '质保期',
    'срок годности в днях': '保质期（天）',
    'вес товара, г': '商品重量（克）',
    'вес с упаковкой, г': '含包装重量（克）',
    'длина, см': '长度（cm）',
    'ширина, см': '宽度（cm）',
    'высота, см': '高度（cm）',
    'размер': '尺寸/尺码',
    'размеры, мм': '尺寸（mm）',
    'модель': '型号',
    'назначение': '用途',
    'комплектация': '配件清单',
    'особенности': '特点',
    'мощность, вт': '功率（W）',
    'напряжение, в': '电压（V）',
    'емкость, мач': '容量（mAh）',
    'пол': '适用性别',
    'сезон': '季节',
    'стиль': '风格',
    'состав материала': '面料成分',
    'диаметр, мм': '直径（mm）',
    'длина, мм': '长度（mm）',
    'ширина, мм': '宽度（mm）',
    'толщина, мм': '厚度（mm）',
    'объем, мл': '容量（ml）',
    'объем, л': '容积（L）',
    'форма': '形状',
    'покрытие': '涂层',
    'вид выпуска товара': '生产类型',
    'год выпуска': '生产年份',
    'упаковка': '包装方式',
    'тип крепления': '安装/固定方式',
    'место установки': '安装位置',
    'расположение': '安装位置',
    'рабочее напряжение, в': '工作电压（V）',
    'температурный диапазон, °c': '温度范围（°C）',
    'степень защиты': '防护等级',
    'максимальная нагрузка, кг': '最大承重（kg）',
    'номер детали': '零件编号',
    'oem-номер': 'OEM 编号',
    'состояние': '成色/状态',
    'вес, кг': '重量（kg）',
    'длина кабеля, м': '线长（m）',
    'интерфейс': '接口',
    'питание': '供电方式',
    'источник питания': '电源类型',
    'скорость': '速度',
    'частота': '频率',
    'разрешение': '分辨率',
    'совместимость': '兼容性',
    'подходит для': '适用于',
    'применение': '应用范围',
    'коллекция': '系列',
    'узор': '图案',
    'фактура': '纹理',
    'тип застежки': '闭合方式',
    'декоративные элементы': '装饰元素',
    'уход': '护理方式',
    'инструкция': '说明书',
    'возрастные ограничения': '年龄限制',
    'минимальный возраст ребенка': '适用最小年龄',
    'количество предметов': '件数',
    'количество': '数量',
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
    })
  }

  function hasCyrillic(s) {
    return /[а-яё]/i.test(String(s || ''))
  }

  function cleanOrigText(el) {
    if (!el) return ''
    if (el.closest && el.closest('[' + TR_ATTR + ']')) return ''
    if (el.querySelector && el.querySelector('[' + TR_ATTR + ']')) {
      try {
        var c = el.cloneNode(true)
        var rs = c.querySelectorAll('[' + TR_ATTR + ']')
        for (var i = 0; i < rs.length; i++) rs[i].remove()
        return String(c.textContent || '').replace(/\s+/g, ' ').trim()
      } catch (e) {}
    }
    return String(el.textContent || '').replace(/\s+/g, ' ').trim()
  }

  function ensureStyle() {
    if (document.getElementById(TR_STYLE_ID)) return
    var st = document.createElement('style')
    st.id = TR_STYLE_ID
    st.textContent = CSS
    document.documentElement.appendChild(st)
  }

  function clearOverlays() {
    var nodes = document.querySelectorAll('[' + TR_ATTR + '="1"]')
    for (var i = 0; i < nodes.length; i++) nodes[i].remove()
  }

  function loadState(cb) {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        chrome.storage.local.get([PREFS_KEY, CACHE_KEY], function (res) {
          var p = res && res[PREFS_KEY]
          if (p && typeof p === 'object') {
            prefs.enabled = p.enabled !== false
            prefs.l1Auto = p.l1Auto !== false
            prefs.l2Auto = p.l2Auto !== false
          }
          var c = res && res[CACHE_KEY]
          if (c && typeof c === 'object') localCache = c
          if (cb) cb()
        })
        return
      }
    } catch (e) {}
    if (cb) cb()
  }

  function savePrefs() {
    try {
      if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
        var obj = {}
        obj[PREFS_KEY] = { enabled: prefs.enabled, l1Auto: prefs.l1Auto, l2Auto: prefs.l2Auto }
        chrome.storage.local.set(obj)
      }
    } catch (e) {}
  }

  function saveCacheSoon() {
    if (cacheSaveTimer) clearTimeout(cacheSaveTimer)
    cacheSaveTimer = setTimeout(function () {
      try {
        var keys = Object.keys(localCache)
        if (keys.length > MAX_CACHE) {
          keys.slice(0, keys.length - MAX_CACHE).forEach(function (k) { delete localCache[k] })
        }
        if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
          var obj = {}
          obj[CACHE_KEY] = localCache
          chrome.storage.local.set(obj)
        }
      } catch (e) {}
    }, 600)
  }

  function parseRuMonth(word) {
    var w = String(word || '').toLowerCase()
    var keys = Object.keys(RU_MONTHS)
    for (var i = 0; i < keys.length; i++) {
      if (w.indexOf(keys[i]) === 0) return RU_MONTHS[keys[i]]
    }
    return 0
  }

  function parseDeliveryDate(text) {
    var s = String(text || '').toLowerCase()
    if (!s) return null
    var now = new Date()
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    if (/сегодня/.test(s)) return { label: '今天', days: 0 }
    if (/послезавтра/.test(s)) {
      var d2 = new Date(today.getTime() + 2 * 86400000)
      return { label: (d2.getMonth() + 1) + '月' + d2.getDate() + '日', days: 2 }
    }
    if (/завтра/.test(s)) {
      var d1 = new Date(today.getTime() + 86400000)
      return { label: (d1.getMonth() + 1) + '月' + d1.getDate() + '日', days: 1 }
    }
    var mDays = s.match(/через\s+(\d{1,2})\s*(?:дн|день)/)
    if (mDays) {
      var n = parseInt(mDays[1], 10)
      var dn = new Date(today.getTime() + n * 86400000)
      return { label: (dn.getMonth() + 1) + '月' + dn.getDate() + '日', days: n }
    }
    var mDate = s.match(/(\d{1,2})\s+(январ[а-я]*|феврал[а-я]*|март[а-я]*|апрел[а-я]*|ма[яй]|июн[а-я]*|июл[а-я]*|август[а-я]*|сентябр[а-я]*|октябр[а-я]*|ноябр[а-я]*|декабр[а-я]*)/i)
    if (mDate) {
      var day = parseInt(mDate[1], 10)
      var mon = parseRuMonth(mDate[2])
      if (mon >= 1 && mon <= 12 && day >= 1 && day <= 31) {
        var yr = today.getFullYear()
        var target = new Date(yr, mon - 1, day)
        if (target.getTime() < today.getTime() - 10 * 86400000) target = new Date(yr + 1, mon - 1, day)
        var diff = Math.round((target.getTime() - today.getTime()) / 86400000)
        return { label: mon + '月' + day + '日', days: diff >= 0 ? diff : null }
      }
    }
    return null
  }

  function translateRegion(raw) {
    var s = String(raw || '').trim()
    for (var i = 0; i < RU_REGIONS.length; i++) {
      if (RU_REGIONS[i][0].test(s)) return RU_REGIONS[i][1]
    }
    return s.slice(0, 18)
  }

  function classifyOrigin(text) {
    var s = String(text || '')
    if (/из-за рубежа|из китая|китай|гонконг|ozon global|зарубежн/i.test(s)) {
      return { kind: 'crossborder', cls: 'cb', tag: '跨境商品', headline: '中国跨境卖家 · 跨境直发' }
    }
    if (/со склада ozon|склад ozon/i.test(s)) {
      return { kind: 'local_fbo', cls: 'loc', tag: '本土仓', headline: '俄罗斯本土 · OZON FBO 仓' }
    }
    var mSeller = s.match(/со склада продавца[,:\s]+([^\n•]+)/i)
    if (mSeller) {
      var reg = translateRegion(mSeller[1])
      return { kind: 'local_fbs', cls: 'loc', tag: '本土卖家', headline: '俄罗斯本土卖家 · ' + reg + '发货' }
    }
    if (/со склада продавца/i.test(s)) {
      return { kind: 'local_fbs', cls: 'loc', tag: '本土卖家', headline: '俄罗斯本土卖家仓（核实发货地）' }
    }
    return null
  }

  function requestFreeTranslate(texts, cb) {
    var out = {}
    var need = []
    var seen = {}
    texts.forEach(function (t) {
      var s = String(t || '').replace(/\s+/g, ' ').trim()
      if (!s || seen[s] || !hasCyrillic(s)) return
      seen[s] = 1
      var lk = s.toLowerCase()
      if (localCache[lk]) out[s] = localCache[lk]
      else if (!inFlightTexts[lk]) need.push(s)
    })
    if (!need.length) {
      if (Object.keys(out).length) cb(out)
      return
    }
    need.forEach(function (s) { inFlightTexts[s.toLowerCase()] = 1 })
    try {
      if (typeof chrome !== 'undefined' && chrome.runtime && chrome.runtime.sendMessage) {
        chrome.runtime.sendMessage({ type: 'ZL_OZON_FREE_TRANSLATE', payload: { texts: need } }, function (resp) {
          need.forEach(function (s) { delete inFlightTexts[s.toLowerCase()] })
          if (resp && resp.ok && resp.map) {
            Object.keys(resp.map).forEach(function (k) {
              var zh = String(resp.map[k] || '').trim()
              if (zh) {
                out[k] = zh
                localCache[k.toLowerCase()] = zh
              }
            })
            saveCacheSoon()
          }
          if (Object.keys(out).length) cb(out)
        })
        return
      }
    } catch (e) {}
    need.forEach(function (s) { delete inFlightTexts[s.toLowerCase()] })
    if (Object.keys(out).length) cb(out)
  }

  function injectAtcDelivery() {
    // 不再向 [data-widget="webAddToCart"] 内部插入子节点，避免挤压蓝底加购按钮；
    // 若页面暂时还没出现「Доставка и возврат」卡片，则在加购按钮容器外下方展示全宽左对齐提示卡，
    // 一旦配送卡片渲染完成会自动移除 fallback。
    var oldInside = document.querySelectorAll('.zl-tr-atc-deliv[' + TR_ATTR + '="1"]')
    for (var i = 0; i < oldInside.length; i++) oldInside[i].remove()
  }

  function findDeliveryCard() {
    var w = document.querySelector('[data-widget="webDelivery"]')
    if (w) return w
    var nodes = document.querySelectorAll('h2, h3, div, span')
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i]
      if (n.children && n.children.length > 0) continue
      var t = String(n.textContent || '').trim()
      if (/^Доставка и возврат$/i.test(t)) {
        var box = n.closest('[data-widget]') || n.parentElement && n.parentElement.parentElement
        if (box) return box
      }
    }
    return null
  }

  function injectDeliveryCard() {
    if (!prefs.l1Auto) return
    var box = findDeliveryCard()
    var atc = document.querySelector('[data-widget="webAddToCart"]')
    var fallbackHost = !box && atc && atc.parentNode ? atc.parentNode : null
    if (!box && !fallbackHost) return
    var txt = box ? cleanOrigText(box) : ''
    var atcTxt = atc ? cleanOrigText(atc) : ''
    var origin = classifyOrigin(txt || atcTxt)
    var d = parseDeliveryDate(txt) || parseDeliveryDate(atcTxt)
    var mStock = (txt || '').match(/осталось\s+(\d+)\s+штук/i)
    var mRet = (txt || '').match(/вернуть в течение\s+(\d+)\s+дн/i)
    if (!origin && !d && !mStock) return
    var originObj = origin || (d && d.days != null && d.days <= 7
      ? { cls: 'warn', tag: '疑似本土', headline: '7天内送达 · 疑似俄罗斯本土发货' }
      : { cls: 'unk', tag: '待核实', headline: '发货地待确认' })
    var sig = 'dlv2:' + originObj.tag + '|' + originObj.headline + '|' + (d ? d.label + d.days : '') + '|' + (mStock ? mStock[1] : '')
    if (box) {
      var oldFb = document.querySelectorAll('.zl-tr-deliv-card[data-zl-tr-fb="1"]')
      for (var f = 0; f < oldFb.length; f++) oldFb[f].remove()
      var old = box.querySelector('.zl-tr-deliv-card[' + TR_ATTR + '="1"]')
      if (old && old.getAttribute('data-zl-tr-sig') === sig) return
      if (old) old.remove()
    } else {
      var oldF = fallbackHost.querySelector('.zl-tr-deliv-card[data-zl-tr-fb="1"]')
      if (oldF && oldF.getAttribute('data-zl-tr-sig') === sig) return
      if (oldF) oldF.remove()
    }
    var card = document.createElement('div')
    card.className = 'zl-tr-deliv-card ' + originObj.cls
    card.setAttribute(TR_ATTR, '1')
    card.setAttribute('data-zl-tr-sig', sig)
    if (!box) card.setAttribute('data-zl-tr-fb', '1')
    var topHtml = '<div class="zl-tr-top">'
      + '<span class="zl-tr-tag ' + originObj.cls + '">' + esc(originObj.tag) + '</span>'
      + '<span class="zl-tr-origin ' + originObj.cls + '">' + esc(originObj.headline) + '</span>'
      + '</div>'
    var midHtml = ''
    if (d || mStock) {
      midHtml = '<div class="zl-tr-deliv-row">'
      if (d) {
        var btnCls = ''
        var btnTxt = ''
        if (d.days != null && d.days <= 3) {
          btnCls = ' fast'
          btnTxt = '⚠️ 送达时间：' + d.label + '（仅' + d.days + '天 · 本土预警）'
        } else if (d.days != null && d.days <= 7) {
          btnCls = ' soon'
          btnTxt = '⚠️ 送达时间：' + d.label + '（约' + d.days + '天 · 疑似本土）'
        } else {
          btnTxt = '🚚 送达时间：' + d.label + (d.days != null ? ('（约' + d.days + '天）') : '')
        }
        midHtml += '<span class="zl-tr-deliv-btn' + btnCls + '">' + esc(btnTxt) + '</span>'
      }
      if (mStock) midHtml += '<span class="zl-tr-badge stock">仅剩 ' + esc(mStock[1]) + ' 件</span>'
      midHtml += '</div>'
    }
    var parts = []
    if (/курьером/i.test(txt)) parts.push('Ozon 快递')
    if (/пункты выдачи|постаматы/i.test(txt)) parts.push('自提点/快递柜')
    if (mRet) parts.push('支持 ' + mRet[1] + ' 天退货')
    var subHtml = parts.length
      ? ('<div class="zl-tr-sub"><span class="zl-tr-note">' + esc(parts.join(' · ')) + '</span></div>')
      : ''
    card.innerHTML = topHtml + midHtml + subHtml
    if (box) box.insertBefore(card, box.firstChild)
    else fallbackHost.insertBefore(card, atc.nextSibling)
  }

  function injectBreadcrumbs() {
    if (!prefs.l2Auto) return
    var w = document.querySelector('[data-widget="breadCrumbs"], [data-widget*="readcrumb" i]')
    if (!w) return
    var links = w.querySelectorAll('a, li, [itemprop="name"]')
    var ruParts = []
    for (var i = 0; i < links.length; i++) {
      if (links[i].closest && links[i].closest('[' + TR_ATTR + ']')) continue
      var t = cleanOrigText(links[i])
      if (!t || !hasCyrillic(t) || ruParts.indexOf(t) >= 0) continue
      if (t.length <= 60) ruParts.push(t)
    }
    if (!ruParts.length) return
    var sig = 'bc:' + ruParts.join('|')
    var next = w.nextElementSibling
    if (next && next.matches && next.matches('.zl-tr-crumbs[' + TR_ATTR + '="1"]') && next.getAttribute('data-zl-tr-sig') === sig) return
    requestFreeTranslate(ruParts, function (map) {
      if (!prefs.enabled || !prefs.l2Auto) return
      var zhParts = ruParts.map(function (r) { return map[r] || r })
      var existing = w.nextElementSibling
      if (existing && existing.matches && existing.matches('.zl-tr-crumbs[' + TR_ATTR + '="1"]')) existing.remove()
      var bar = document.createElement('div')
      bar.className = 'zl-tr-crumbs'
      bar.setAttribute(TR_ATTR, '1')
      bar.setAttribute('data-zl-tr-sig', sig)
      bar.textContent = '📂 类目：' + zhParts.join(' › ')
      w.parentNode.insertBefore(bar, w.nextSibling)
    })
  }

  function injectTitle() {
    if (!prefs.l2Auto) return
    var h1 = document.querySelector('[data-widget="webProductHeading"] h1') || document.querySelector('h1')
    if (!h1) return
    var txt = cleanOrigText(h1)
    if (!txt || !hasCyrillic(txt)) return
    var sig = 'ti:' + txt
    var next = h1.nextElementSibling
    if (next && next.matches && next.matches('.zl-tr-title[' + TR_ATTR + '="1"]') && next.getAttribute('data-zl-tr-sig') === sig) return
    requestFreeTranslate([txt], function (map) {
      if (!prefs.enabled || !prefs.l2Auto) return
      var zh = map[txt]
      if (!zh) return
      var ex = h1.nextElementSibling
      if (ex && ex.matches && ex.matches('.zl-tr-title[' + TR_ATTR + '="1"]')) ex.remove()
      var div = document.createElement('div')
      div.className = 'zl-tr-title'
      div.setAttribute(TR_ATTR, '1')
      div.setAttribute('data-zl-tr-sig', sig)
      div.textContent = zh
      h1.parentNode.insertBefore(div, h1.nextSibling)
    })
  }

  function injectShortSpecs() {
    if (!prefs.l1Auto && !prefs.l2Auto) return
    var w = document.querySelector('[data-widget="webShortCharacteristics"]')
    if (!w) return
    var pairs = []
    var dts = w.querySelectorAll('dt')
    if (dts.length) {
      for (var i = 0; i < dts.length; i++) {
        var dt = dts[i]
        if (dt.closest && dt.closest('[' + TR_ATTR + ']')) continue
        var dd = dt.nextElementSibling
        if (dd && dd.tagName && dd.tagName.toLowerCase() === 'dd') pairs.push([dt, dd])
      }
    }
    if (!pairs.length) {
      var rows = w.querySelectorAll('dl, tr, [class*="row"], div')
      for (var r = 0; r < rows.length; r++) {
        var el = rows[r]
        if (el.closest && el.closest('[' + TR_ATTR + ']')) continue
        var kids = []
        for (var c = 0; c < el.children.length; c++) {
          if (!el.children[c].hasAttribute(TR_ATTR)) kids.push(el.children[c])
        }
        if (kids.length === 2 && !kids[0].querySelector('[' + TR_ATTR + ']') && kids[0].children.length <= 2) {
          var k0 = cleanOrigText(kids[0])
          var v0 = cleanOrigText(kids[1])
          if (/^о товаре$/i.test(k0) || /перейти к характеристикам/i.test(v0)) continue
          if (k0 && v0 && k0.length <= 50 && v0.length <= 80 && hasCyrillic(k0)) {
            pairs.push([kids[0], kids[1]])
          }
        }
        if (pairs.length >= 16) break
      }
    }
    if (!pairs.length) return

    var toTranslate = []
    pairs.forEach(function (pair) {
      var kEl = pair[0]
      var vEl = pair[1]
      var kTxt = cleanOrigText(kEl)
      var vTxt = cleanOrigText(vEl)
      var kDict = SPEC_KEY_DICT[kTxt.toLowerCase()]
      if (prefs.l1Auto && kDict && !kEl.querySelector('.zl-tr-k[' + TR_ATTR + '="1"]')) {
        var sk = document.createElement('span')
        sk.className = 'zl-tr-k'
        sk.setAttribute(TR_ATTR, '1')
        sk.textContent = kDict
        kEl.appendChild(sk)
      } else if (prefs.l2Auto && !kDict && hasCyrillic(kTxt) && !kEl.querySelector('.zl-tr-k[' + TR_ATTR + '="1"]')) {
        toTranslate.push(kTxt)
      }
      if (prefs.l2Auto && hasCyrillic(vTxt) && !vEl.querySelector('.zl-tr-v[' + TR_ATTR + '="1"]')) {
        toTranslate.push(vTxt)
      }
    })
    if (prefs.l2Auto && toTranslate.length) {
      requestFreeTranslate(toTranslate, function (map) {
        if (!prefs.enabled || !prefs.l2Auto) return
        pairs.forEach(function (pair) {
          var kEl = pair[0]
          var vEl = pair[1]
          var kTxt = cleanOrigText(kEl)
          var vTxt = cleanOrigText(vEl)
          if (map[kTxt] && !kEl.querySelector('.zl-tr-k[' + TR_ATTR + '="1"]')) {
            var sk2 = document.createElement('span')
            sk2.className = 'zl-tr-k'
            sk2.setAttribute(TR_ATTR, '1')
            sk2.textContent = map[kTxt]
            kEl.appendChild(sk2)
          }
          if (map[vTxt] && !vEl.querySelector('.zl-tr-v[' + TR_ATTR + '="1"]')) {
            var sv = document.createElement('span')
            sv.className = 'zl-tr-v'
            sv.setAttribute(TR_ATTR, '1')
            sv.textContent = map[vTxt]
            vEl.appendChild(sv)
          }
        })
      })
    }
  }

  function runScan() {
    if (!prefs.enabled) return
    var core = C()
    if (!core || !core.isProductPage || !core.isProductPage()) return
    ensureStyle()
    if (location.href !== lastHref) {
      lastHref = location.href
      clearOverlays()
    }
    try { injectAtcDelivery() } catch (e) {}
    try { injectDeliveryCard() } catch (e) {}
    try { injectBreadcrumbs() } catch (e) {}
    try { injectTitle() } catch (e) {}
    try { injectShortSpecs() } catch (e) {}
  }

  function scheduleScan(delay) {
    if (scanTimer) clearTimeout(scanTimer)
    scanTimer = setTimeout(runScan, delay == null ? 350 : delay)
  }

  function isOurNode(n) {
    if (!n || n.nodeType !== 1) return false
    return (n.hasAttribute && n.hasAttribute(TR_ATTR)) || (n.closest && !!n.closest('[' + TR_ATTR + ']'))
  }

  function startObserver() {
    if (observer || !document.body) return
    observer = new MutationObserver(function (muts) {
      if (!prefs.enabled) return
      var relevant = false
      for (var i = 0; i < muts.length && !relevant; i++) {
        var m = muts[i]
        if (isOurNode(m.target)) continue
        var list = Array.prototype.slice.call(m.addedNodes || []).concat(Array.prototype.slice.call(m.removedNodes || []))
        if (list.length && list.every(isOurNode)) continue
        relevant = true
      }
      if (relevant) scheduleScan(500)
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }

  function setPrefs(patch) {
    if (patch && typeof patch === 'object') {
      if (typeof patch.enabled === 'boolean') prefs.enabled = patch.enabled
      if (typeof patch.l1Auto === 'boolean') prefs.l1Auto = patch.l1Auto
      if (typeof patch.l2Auto === 'boolean') prefs.l2Auto = patch.l2Auto
    }
    savePrefs()
    clearOverlays()
    if (prefs.enabled) scheduleScan(80)
  }

  function toggle() {
    setPrefs({ enabled: !prefs.enabled })
    return prefs.enabled
  }

  window.__zlOzonTranslate = {
    refresh: function () { scheduleScan(100) },
    toggle: toggle,
    setPrefs: setPrefs,
    getPrefs: function () { return { enabled: prefs.enabled, l1Auto: prefs.l1Auto, l2Auto: prefs.l2Auto } },
    clear: clearOverlays,
    isEnabled: function () { return !!prefs.enabled },
  }

  loadState(function () {
    lastHref = location.href
    startObserver()
    if (prefs.enabled) scheduleScan(600)
  })
})()

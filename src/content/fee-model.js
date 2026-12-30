/**
 * fee-model.js —— 金核统一费用/利润口径（全端唯一事实源，ESM）
 *
 * 【这是什么】所有端（浏览器扩展 / 桌面端 / bridge / toolchain 流水线）算钱必须用本文件的
 * 费项定义与公式。任何费用公式改动只允许改这一个文件，然后跑：
 *     npm run sync:fee-model    # 由本 ESM 生成 CJS / 扩展全局副本
 *     npm run check:fee-model   # 校验副本一致 + 全端行为一致（不一致 exit 1）
 *
 * 【同源副本（sync:fee-model 自动覆盖，禁止手改副本）】
 *   1) packages/core/src/fee-model.cjs              （Node CJS require 副本）
 *   2) toolchain/modules/fee-model.cjs              （toolchain 流水线 CJS 副本）
 *   3) packages/extension/src/content/fee-model.cjs  （浏览器扩展全局副本）
 *   4) zl-ext-active/src/content/fee-model.cjs      （扩展加载目录全局副本）
 * ESM 消费方（桌面端 renderer / Node ESM / core ogl-service-fee）直接 import 本文件。
 *
 * 【口径裁决（2026-12-10 用户拍板 + 熊掌源码实证）】
 *   - 「尾程派送费」与「OGL 电子接入服务费（Ozon 代理费）」是同一笔钱的两个名字：
 *     熊掌 profit-calculator 的 lastMile = clamp(售价₽×2%, 15₽, 200₽/单) 就是 OGL 费。
 *     该费【只收一次】：OGL 渠道收「OGL 电子接入服务费」；旧链路「尾程+OGL 服务费」双扣是 bug。
 *   - OGL（欧众官方物流 / GLS）没有独立「尾程派送费」——俄罗斯境内派送已含在干线运费里。
 *     非 OGL 渠道（GUOO/ZTO 等）才有尾程派送费（与 OGL 费互斥二选一）。
 *
 * 【统一利润公式（各端展示必须逐字一致，用 PROFIT_FORMULA_TEXT）】
 *   利润 = 售价 − 采购成本 − 国内运费 − 贴单费 − 跨境运费 − 平台佣金
 *          − OGL 电子接入服务费（OGL 渠道）/ 尾程派送费（非 OGL 渠道，互斥）
 *          − 接单/收单费 − 信用卡手续费 − 提现手续费 − 广告费 − 货损/退货杂费 − VAT 价内税
 *          − 采购杂费（采购成本%，可选） − 固定杂费（¥/单，可选）
 *   销售利润率 = 利润 ÷ 售价
 *   （2026-12-20 用户拍板：全系统统一按 pricing-calc 保守口径收口，对齐 freight_rules 启用费率）
 *
 * 【环境】纯函数、零依赖：本文件为 ESM，供 Node ESM / Vite / 浏览器渲染层直接 import；
 * CJS 与扩展 content script 副本由 npm run sync:fee-model 从本文件生成。
 */
'use strict'

/** 口径版本号：公式/费项/默认费率任何变更必须升版本（verify 会比对副本版本） */
const FEE_MODEL_VERSION = '2026-12-22.1'

/** OGL 结算合同汇率（₽/¥）：1¥ = 12.5₽。非市场汇率，不随行情变动。 */
const OGL_SETTLEMENT_RATE = 12.5

/** OGL 电子接入服务费（= Ozon 代理费 = 熊掌「尾程」）：货值×2%，15~200₽/单 */
const OGL_VALUE_FEE = { pct: 2, minRub: 15, maxRub: 200 }

/** 统一默认费率（各端配置可覆盖；2026-12-20 按 pricing-calc / freight_rules 保守口径收口——改费率只改这一处） */
const DEFAULT_RATES = Object.freeze({
  labelFeeCny: 1.5,      // 贴单费 ¥/单
  orderFeePct: 0,        // 2026-12-22 口径纠偏：Ozon 无独立接单费，银行卡收单(эквайринг)已计入 creditCardPct=2%，避免重复扣 2%
  creditCardPct: 2,      // 信用卡 / 银行收单手续费（эквайринг 1%–2%，按 2% 保守算）
  withdrawPct: 1.2,      // 提现手续费（售价%，对齐 freight_rules.withdraw_fee_rate=0.012）
  adPct: 5,              // 广告费（售价%，对齐 freight_rules.ad_fee_rate=0.05）
  miscPct: 2,            // 货损/退货杂费（售价%，对齐 freight_rules.damage_rate=0.02）
  purchaseMiscPct: 0,    // 采购杂费（采购成本%，对齐 pricing-calc miscFeeRate，默认 0）
  fixedMiscFeeCny: 0,    // 固定杂费（¥/单，对齐 pricing-calc miscFeeCny，默认 0）
  tailPct: 2,            // 尾程派送费（售价%，仅非 OGL 渠道）
  vatSharePct: 0,        // VAT 价内税（占售价比例%，默认 0；法定 22% VAT 自动换算为 22/122=18.03%）
})

/** 佣金三档默认（卢布售价分档）：≤1500₽→12% / ≤5000₽→14% / >5000₽→20% */
const DEFAULT_COMMISSION_TIERS = Object.freeze({ lte1500: 12, lte5000: 14, gt5000: 20 })

/** 六档物流费率（GLS/OGL 官方 2026-08-24 生效，对齐 products.db.freight_rules；Big/Premium Big 计抛 ÷12000） */
const OGL_RATES = Object.freeze({
  'Extra Small': { fixed: 2.9, perGram: 0.0247, maxWeightG: 500, minWeightG: 1, maxValueRub: 1500, volumetric: false },
  'Budget': { fixed: 22.25, perGram: 0.0164, maxWeightG: 35000, minWeightG: 501, maxValueRub: 1500, volumetric: false },
  'Small': { fixed: 15.48, perGram: 0.0242, maxWeightG: 2000, minWeightG: 1, minValueRub: 1501, maxValueRub: 7000, volumetric: false },
  'Big': { fixed: 34.82, perGram: 0.0164, maxWeightG: 35000, minWeightG: 2001, minValueRub: 1501, maxValueRub: 7000, volumetric: true, divisor: 12000 },
  'Premium Small': { fixed: 21.28, perGram: 0.0242, maxWeightG: 5000, minWeightG: 1, minValueRub: 7001, maxValueRub: 250000, volumetric: false },
  'Premium Big': { fixed: 59.97, perGram: 0.0222, maxWeightG: 35000, minWeightG: 5001, minValueRub: 7001, maxValueRub: 250000, volumetric: true, divisor: 12000 },
})

/** GUOO 经济线六档（仅存量非 OGL 渠道核对用；2026-10-31 起业务已全量切 OGL） */
const GUOO_ECONOMY_RATES = Object.freeze({
  'Extra Small': { fixed: 3.37, perGram: 0.0281, volumetric: false },
  'Budget': { fixed: 25.83, perGram: 0.0191, volumetric: false },
  'Small': { fixed: 17.97, perGram: 0.0281, volumetric: false },
  'Big': { fixed: 40.44, perGram: 0.0191, volumetric: true, divisor: 12000 },
  'Premium Small': { fixed: 24.71, perGram: 0.0281, volumetric: false },
  'Premium Big': { fixed: 69.64, perGram: 0.0258, volumetric: true, divisor: 12000 },
})

const GROUP_MATRIX = Object.freeze([
  ['Extra Small', 'Small', 'Premium Small', null],
  ['Budget', 'Small', 'Premium Small', null],
  ['Budget', 'Big', 'Premium Small', null],
  ['Budget', 'Big', 'Premium Big', null],
])

/** 统一费项显示顺序（各端渲染利润明细必须按此顺序、用此名称） */
const FEE_ITEMS = Object.freeze([
  { key: 'purchaseCny', label: '采购成本' },
  { key: 'purchaseShippingCny', label: '国内运费' },
  { key: 'labelFeeCny', label: '贴单费' },
  { key: 'freightCny', label: '跨境运费（含俄罗斯境内派送）' },
  { key: 'commissionCny', label: '平台佣金' },
  { key: 'oglServiceFeeCny', label: 'OGL 电子接入服务费（货值₽×2%，15–200₽/单）', channels: ['ogl'] },
  { key: 'tailFeeCny', label: '尾程派送费（非 OGL 渠道）', channels: ['non-ogl'] },
  { key: 'orderFeeCny', label: '接单/收单费', optional: true },
  { key: 'creditCardFeeCny', label: '信用卡 / 收单手续费' },
  { key: 'withdrawFeeCny', label: '提现手续费' },
  { key: 'adFeeCny', label: '广告费' },
  { key: 'miscFeeCny', label: '货损/退货杂费' },
  { key: 'vatCny', label: 'VAT 价内税' },
  { key: 'purchaseMiscFeeCny', label: '采购杂费', optional: true },
  { key: 'fixedMiscFeeCny', label: '固定杂费', optional: true },
])

/** 各端展示「利润怎么算」时必须逐字引用的统一公式文本 */
const PROFIT_FORMULA_TEXT = '利润 = 售价 − 采购成本 − 国内运费 − 贴单费 − 跨境运费 − 平台佣金 − OGL 电子接入服务费（OGL 渠道）/ 尾程派送费（非 OGL 渠道，二选一） − 信用卡/收单手续费 − 提现手续费 − 广告费 − 货损/退货杂费 − VAT 价内税'
const PROFIT_FORMULA_NOTES = Object.freeze([
  'OGL 电子接入服务费 = 货值₽×2%（15–200₽/单，结算汇率 12.5），即 Ozon 代理费——旧口径叫「尾程」的那笔钱就是它，只收一次，不再另列「尾程派送费」。',
  'OGL（欧众官方物流/GLS）俄罗斯境内派送已含在跨境运费里，无独立尾程派送费；非 OGL 渠道才收尾程派送费（与 OGL 服务费互斥）。',
  '2026-12-22 官方核验纠偏：Ozon 无独立 2% 接单费，银行卡收单费（эквайринг 1%–2%）已并入信用卡/收单手续费 2% 计提，不再重复扣减；贴单 ¥1.5/单，提现 1.2% / 广告 5% / 货损 2% 可在后台自定义。',
  '销售利润率 = 利润 ÷ 售价；法定 VAT 22% 按价内税换算为 22 ÷ 122 = 18.03%。',
])

/** 金额保留 2 位小数 */
function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100
}

/**
 * OGL 电子接入服务费（全链路唯一公式）。
 * @param {number} sellPriceRub 售价（₽）；≤0 视为「价格未定」不计费（不按 15₽ 下限凭空收）
 * @param {number} [cnyToRubRate=OGL_SETTLEMENT_RATE] 汇率 ₽/¥
 * @param {object} [cfg] { pct=2, minRub=15, maxRub=200 }
 * @returns {{feeRub:number, feeCny:number}}
 */
function calcOglServiceFee(sellPriceRub, cnyToRubRate, cfg) {
  const fx = Number(cnyToRubRate) > 0 ? Number(cnyToRubRate) : OGL_SETTLEMENT_RATE
  const rub = Number(sellPriceRub)
  if (!(rub > 0) || !(fx > 0)) return { feeRub: 0, feeCny: 0 }
  const c = cfg || OGL_VALUE_FEE
  const pct = Number(c.pct != null ? c.pct : (c.ratePct != null ? c.ratePct : (c.rate != null ? (Number(c.rate) > 1 ? Number(c.rate) : Number(c.rate) * 100) : OGL_VALUE_FEE.pct)))
  const minRub = Number(c.minRub != null ? c.minRub : OGL_VALUE_FEE.minRub)
  const maxRub = Number(c.maxRub != null ? c.maxRub : OGL_VALUE_FEE.maxRub)
  const feeRub = Math.min(maxRub, Math.max(minRub, rub * (pct / 100)))
  return { feeRub: round2(feeRub), feeCny: round2(feeRub / fx) }
}

/**
 * 尾程派送费（与 OGL 服务费互斥）：OGL 渠道恒 0；非 OGL 渠道 = 售价¥ × tailPct%。
 * 2026-12-10 用户拍板：欧众官方物流没有尾程派送费。
 */
function calcTailFee({ channel, sellPriceCny, tailPct } = {}) {
  const isOgl = String(channel || 'ogl').toLowerCase() === 'ogl'
  if (isOgl) return 0
  return round2(Math.max(0, Number(sellPriceCny) || 0) * ((Number(tailPct) > 0 ? Number(tailPct) : DEFAULT_RATES.tailPct) / 100))
}

/** 佣金率：显式值优先；缺失按卢布售价三档回落（≤1500→12 / ≤5000→14 / >5000→20） */
function pickCommissionRate(sellPriceRub, tiers) {
  const t = tiers || DEFAULT_COMMISSION_TIERS
  const p = Math.max(0, Number(sellPriceRub) || 0)
  const r = p <= 1500 ? (t.lte1500 ?? 12) : p <= 5000 ? (t.lte5000 ?? 14) : (t.gt5000 ?? 20)
  return r > 0 ? r : (p <= 1500 ? 12 : p <= 5000 ? 14 : 20)
}

/** 六档物流分组（重量 × 货值₽） */
function classifyShippingGroup(weightG, salePriceRub) {
  const w = Number(weightG)
  const v = Number(salePriceRub)
  if (!Number.isFinite(w) || w <= 0) return null
  const row = w <= 500 ? 0 : w <= 2000 ? 1 : w <= 5000 ? 2 : w <= 30000 ? 3 : null
  if (row == null) return null
  const effRub = Number.isFinite(v) && v > 0 ? v : 1500
  const col = effRub <= 1500 ? 0 : effRub <= 7000 ? 1 : effRub <= 250000 ? 2 : null
  if (col == null) return null
  return GROUP_MATRIX[row][col]
}

/**
 * 统一跨境运费估算（¥）：OGL 六档优先，超档回落 GUOO 六档（大件计抛 ÷12000）。
 * 与 Orders.vue / order-cost-source.mjs / 桌面 profitModel 同一口径。
 */
function calcShippingCny({ weightG, priceCny = 0, fxRate, logistics = 'ogl', dims = null, volQtyFactor = 1 } = {}) {
  const w = Number(weightG)
  const rate = Number(fxRate) > 0 ? Number(fxRate) : OGL_SETTLEMENT_RATE
  const logisticsName = String(logistics || 'ogl').toLowerCase()
  if (!Number.isFinite(w) || w <= 0) {
    return { feeCny: 0, group: null, logistics: logisticsName, chargeG: 0, volumetricUsed: false }
  }
  const salePriceRub = Number(priceCny) > 0 ? Number(priceCny) * rate : 0
  const group = classifyShippingGroup(w, salePriceRub)
  if (!group) {
    return { feeCny: round2((w / 1000) * 35), group: null, logistics: logisticsName, chargeG: Math.ceil(w), volumetricUsed: false }
  }
  if (logisticsName === 'ogl') {
    const r = OGL_RATES[group]
    if (r && w <= r.maxWeightG && w >= r.minWeightG
      && (!r.maxValueRub || salePriceRub <= 0 || salePriceRub <= r.maxValueRub)
      && (!r.minValueRub || salePriceRub <= 0 || salePriceRub >= r.minValueRub)) {
      let chargeG = Math.max(Math.ceil(w), 10)
      let volumetricUsed = false
      if (r.volumetric && dims) {
        const l = Number(dims.l ?? dims.length_cm) || 0
        const wd = Number(dims.w ?? dims.width_cm) || 0
        const h = Number(dims.h ?? dims.height_cm) || 0
        if (l > 0 && wd > 0 && h > 0) {
          const volG = Math.ceil(((l * wd * h) / (r.divisor || 12000)) * 1000 * (Number(volQtyFactor) || 1))
          if (volG > chargeG) { chargeG = volG; volumetricUsed = true }
        }
      }
      return { feeCny: round2(r.fixed + chargeG * r.perGram), group, logistics: 'ogl', chargeG, volumetricUsed }
    }
  }
  const gRate = GUOO_ECONOMY_RATES[group]
  if (gRate) {
    let chargeG = Math.ceil(w)
    let volumetricUsed = false
    if (gRate.volumetric && dims) {
      const l = Number(dims.l ?? dims.length_cm) || 0
      const wd = Number(dims.w ?? dims.width_cm) || 0
      const h = Number(dims.h ?? dims.height_cm) || 0
      if (l > 0 && wd > 0 && h > 0) {
        const volG = Math.ceil(((l * wd * h) / gRate.divisor) * 1000 * (Number(volQtyFactor) || 1))
        if (volG > chargeG) { chargeG = volG; volumetricUsed = true }
      }
    }
    return { feeCny: round2(gRate.fixed + chargeG * gRate.perGram), group, logistics: logisticsName === 'zto' ? 'zto' : 'guoo', chargeG, volumetricUsed }
  }
  return { feeCny: round2((w / 1000) * 35), group, logistics: logisticsName, chargeG: Math.ceil(w), volumetricUsed: false }
}

/**
 * 统一利润核算（全端唯一公式）。
 * @param {object} o
 *   sellPriceRub / sellPriceCny   售价（两者给一；都给以 Rub 为准）
 *   fx                            汇率 ₽/¥（默认 12.5）
 *   channel                       'ogl'（默认）| 'guoo' | 'zto'
 *   purchaseCny                   采购成本
 *   purchaseShippingCny           国内运费（默认 0）
 *   labelFeeCny                   贴单费（默认 DEFAULT_RATES.labelFeeCny）
 *   freightCny                    跨境运费（必给；估费用 calcShippingCny）
 *   commissionPct                 佣金率%（缺省按三档回落）
 *   orderFeePct/creditCardPct/withdrawPct/adPct/miscPct/purchaseMiscPct/fixedMiscFeeCny/tailPct/vatSharePct  费率覆盖
 *   oglFeeCfg                     OGL 费率覆盖 {pct,minRub,maxRub}
 * @returns {{fees, totalCostCny, profitCny, marginPct, roiPct, purchaseMarginPct, items}}
 */
function calcProfit(o) {
  o = o || {}
  const fx = Number(o.fx) > 0 ? Number(o.fx) : OGL_SETTLEMENT_RATE
  const channel = String(o.channel || 'ogl').toLowerCase()
  const isOgl = channel === 'ogl'
  let sellCny = Number(o.sellPriceCny) || 0
  const sellRub = Number(o.sellPriceRub) > 0 ? Number(o.sellPriceRub) : round2(sellCny * fx)
  if (!(sellCny > 0) && sellRub > 0) sellCny = round2(sellRub / fx)

  const purchaseCny = Math.max(0, Number(o.purchaseCny) || 0)
  const purchaseShippingCny = Math.max(0, Number(o.purchaseShippingCny) || 0)
  const labelFeeCny = Number(o.labelFeeCny) > 0 ? Number(o.labelFeeCny) : DEFAULT_RATES.labelFeeCny
  const freightCny = Math.max(0, Number(o.freightCny) || 0)

  const commissionPct = Number(o.commissionPct) > 0 ? Number(o.commissionPct) : pickCommissionRate(sellRub, o.commissionTiers)
  const commissionCny = round2(sellCny * commissionPct / 100)

  const ogl = isOgl ? calcOglServiceFee(sellRub, fx, o.oglFeeCfg) : { feeRub: 0, feeCny: 0 }
  const tailFeeCny = calcTailFee({ channel, sellPriceCny: sellCny, tailPct: o.tailPct })

  const pick = (v, def) => (v == null || v === '' || !(Number(v) >= 0) ? def : Number(v))
  const orderFeePct = pick(o.orderFeePct, DEFAULT_RATES.orderFeePct)
  const creditCardPct = pick(o.creditCardPct, DEFAULT_RATES.creditCardPct)
  const withdrawPct = pick(o.withdrawPct, DEFAULT_RATES.withdrawPct)
  const adPct = pick(o.adPct, DEFAULT_RATES.adPct)
  const miscPct = pick(o.miscPct, DEFAULT_RATES.miscPct)
  const purchaseMiscPct = pick(o.purchaseMiscPct, DEFAULT_RATES.purchaseMiscPct)
  const fixedMiscFeeCny = pick(o.fixedMiscFeeCny, DEFAULT_RATES.fixedMiscFeeCny)
  const vatSharePct = pick(o.vatSharePct, DEFAULT_RATES.vatSharePct)

  const orderFeeCny = round2(sellCny * orderFeePct / 100)
  const creditCardFeeCny = round2(sellCny * creditCardPct / 100)
  const withdrawFeeCny = round2(sellCny * withdrawPct / 100)
  const adFeeCny = round2(sellCny * adPct / 100)
  const miscFeeCny = round2(sellCny * miscPct / 100)
  const purchaseMiscFeeCny = round2((purchaseCny + purchaseShippingCny) * purchaseMiscPct / 100)
  const fixedMiscFeeCnyVal = round2(fixedMiscFeeCny)
  const vatCny = round2(sellCny * vatSharePct / 100)

  const fees = {
    purchaseCny: round2(purchaseCny),
    purchaseShippingCny: round2(purchaseShippingCny),
    labelFeeCny: round2(labelFeeCny),
    freightCny: round2(freightCny),
    commissionPct,
    commissionCny,
    oglServiceFeeCny: ogl.feeCny,
    oglServiceFeeRub: ogl.feeRub,
    tailFeeCny,
    orderFeeCny,
    creditCardFeeCny,
    withdrawFeeCny,
    adFeeCny,
    miscFeeCny,
    purchaseMiscFeeCny,
    fixedMiscFeeCny: fixedMiscFeeCnyVal,
    vatCny,
  }
  const totalCostCny = round2(purchaseCny + purchaseShippingCny + labelFeeCny + freightCny
    + commissionCny + ogl.feeCny + tailFeeCny + orderFeeCny + creditCardFeeCny + withdrawFeeCny
    + adFeeCny + miscFeeCny + purchaseMiscFeeCny + fixedMiscFeeCnyVal + vatCny)
  const profitCny = round2(sellCny - totalCostCny)
  const marginPct = sellCny > 0 ? round2((profitCny / sellCny) * 100) : 0
  const fixedCostCny = round2(purchaseCny + purchaseShippingCny + labelFeeCny)
  const roiPct = (fixedCostCny + freightCny) > 0 ? round2((profitCny / (fixedCostCny + freightCny)) * 100) : 0
  const purchaseCostCny = round2(purchaseCny + purchaseShippingCny)
  const purchaseMarginPct = purchaseCostCny > 0 ? round2((profitCny / purchaseCostCny) * 100) : null

  const items = FEE_ITEMS
    .filter((it) => {
      if (it.optional && !(fees[it.key] > 0)) return false
      if (!it.channels) return true
      return it.channels.includes('ogl') ? isOgl : !isOgl
    })
    .map((it) => ({ key: it.key, label: it.label, valueCny: fees[it.key] ?? 0 }))

  return {
    sellPriceCny: round2(sellCny), sellPriceRub: round2(sellRub), fx, channel,
    fees, totalCostCny, profitCny, marginPct, roiPct, purchaseMarginPct,
    items,
  }
}

/**
 * 统一售价反推：给定目标销售利润率%，反推最低售价（¥→₽ 返回两者）。
 * 二分法（与桌面 profitModel 同法），佣金随售价分档自动跳档，OGL 费随售价 clamp。
 * @returns {{ok:boolean, sellPriceCny:number, sellPriceRub:number, marginPct:number}|{ok:false}}
 */
function solveSellPriceForMargin(targetMarginPct, costInput) {
  const t = Number(targetMarginPct)
  if (!(t >= 0) || t >= 100) return { ok: false }
  const base = costInput || {}
  const fx = Number(base.fx) > 0 ? Number(base.fx) : OGL_SETTLEMENT_RATE
  let lo = 0.01
  let hi = 1
  const marginAt = (pCny) => calcProfit({ ...base, fx, sellPriceCny: round2(pCny), sellPriceRub: round2(pCny * fx) }).marginPct
  // 先扩界到可行
  let guard = 0
  while (marginAt(hi) < t && guard++ < 40) hi *= 1.6
  if (marginAt(hi) < t) return { ok: false }
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2
    if (marginAt(mid) >= t) hi = mid; else lo = mid
  }
  const sellPriceCny = round2(Math.ceil(hi * 100) / 100)
  return { ok: true, sellPriceCny, sellPriceRub: round2(sellPriceCny * fx), marginPct: marginAt(sellPriceCny) }
}



const ZLFeeModel = {
  FEE_MODEL_VERSION,
  OGL_SETTLEMENT_RATE,
  OGL_VALUE_FEE,
  DEFAULT_RATES,
  DEFAULT_COMMISSION_TIERS,
  OGL_RATES,
  GUOO_ECONOMY_RATES,
  FEE_ITEMS,
  PROFIT_FORMULA_TEXT,
  PROFIT_FORMULA_NOTES,
  round2,
  calcOglServiceFee,
  calcTailFee,
  pickCommissionRate,
  classifyShippingGroup,
  calcShippingCny,
  calcProfit,
  solveSellPriceForMargin,
}
// Node CJS：module.exports（require 取用）；浏览器 content script：挂全局
if (typeof module === 'object' && module.exports) module.exports = ZLFeeModel
if (typeof globalThis !== 'undefined') globalThis.ZLFeeModel = ZLFeeModel

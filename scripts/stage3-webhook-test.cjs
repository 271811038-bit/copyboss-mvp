/* eslint-disable */
// 第三阶段支付安全修复 —— 本地隔离回归测试（不碰生产）
//
// 复现步骤（在项目根目录执行）：
//   1) npx prisma generate --schema=prisma/schema.sqlite.prisma
//   2) DATABASE_URL="file:/tmp/stage3-test.db" npx prisma db push --schema=prisma/schema.sqlite.prisma --skip-generate
//   3) DATABASE_URL="file:/tmp/stage3-test.db" node scripts/stage3-webhook-test.cjs
// 脚本会自动把 lib/webhook-logic.ts 编译到临时目录后加载，始终测试最新源码。
const { PrismaClient } = require('@prisma/client');
const { execSync } = require('child_process');
const os = require('os');
const path = require('path');
const fs = require('fs');

// 让 /tmp 下编译出的模块能解析到本项目的 node_modules
process.env.NODE_PATH = path.join(__dirname, '..', 'node_modules');
require('module').Module._initPaths();

const 编译目录 = fs.mkdtempSync(path.join(os.tmpdir(), 'stage3-logic-'));
execSync(
  `npx tsc lib/webhook-logic.ts --target ES2020 --module commonjs --moduleResolution node --esModuleInterop --skipLibCheck --outDir "${编译目录}"`,
  { stdio: 'inherit' }
);
const logic = require(path.join(编译目录, 'webhook-logic.js'));

const DB = process.env.DATABASE_URL || 'file:/tmp/stage3-test.db';
const prisma = new PrismaClient({ datasources: { db: { url: DB } } });
// BigInt 序列化 replacer（测试日志用）
const bigintReplacer = (k, v) => typeof v === 'bigint' ? v.toString() : v;
const T = { 事务超时: 30000 }; // SQLite 文件锁串行，放宽事务超时
const 处理 = (ev) => logic.处理Creem事件(prisma, ev, CFG, T);

// 模拟 env 商品 ID
const CFG = {
  proId: 'prod_CLASSIC_PRO',
  yearlyId: 'prod_CLASSIC_YEAR',
  starterId: 'prod_STARTER',
  packId: 'prod_PACK',
  pack20Id: 'prod_PACK20',
  globalProId: 'prod_GLOBALPRO',
  businessId: 'prod_BUSINESS',
};

// ---------- 计数器 ----------
let PASS = 0, FAIL = 0;
const results = [];
function assert(name, cond, detail) {
  if (cond) { PASS++; results.push(`  ✓ ${name}`); }
  else { FAIL++; results.push(`  ✗ ${name}  ← ${detail || ''}`); }
}
function section(t) { results.push(`\n【${t}】`); }

// ---------- 工具 ----------
let evtSeq = 1000;
function eid() { return 'evt_' + (++evtSeq) + 'Xz9kLm2Qp7'; }
let userSeq = 0;
async function mkUser(plan = 'FREE', extra = 0) {
  const id = 'u_test_' + (++userSeq);
  await prisma.user.create({
    data: { id, email: id + '@test.local', hashedPassword: 'x', plan, extraCredits: extra },
  });
  return prisma.user.findUnique({ where: { id } });
}
async function credits(id) {
  return (await prisma.user.findUnique({ where: { id } })).extraCredits;
}
async function planOf(id) {
  return (await prisma.user.findUnique({ where: { id } })).plan;
}
async function reset() {
  await prisma.webhookEvent.deleteMany({});
  await prisma.subscriptionState.deleteMany({});
  await prisma.creditPurchase.deleteMany({});
  await prisma.generation.deleteMany({});
  await prisma.copy.deleteMany({});
  await prisma.user.deleteMany({});
}

// ===== 事件构造器（贴近 Creem 官方字段结构） =====

// checkout.completed —— 一次性商品（starter / pack / pack20）
function checkoutOneTime(user, productId, type, orderId) {
  return {
    id: eid(), eventType: 'checkout.completed', created_at: 1728734327000,
    object: {
      id: 'ch_' + orderId, object: 'checkout',
      order: { object: 'order', id: orderId, product: productId, status: 'paid' },
      product: { id: productId, object: 'product' },
      customer: { id: 'cust_' + user.id, email: user.email },
      metadata: { userId: user.id, type },
      status: 'completed',
    },
  };
}

// 订阅事件（active/paid/update/canceled...）—— 商品是 product.id 对象
function subscriptionEvent(user, eventType, productId, subId, opts = {}) {
  const o = {
    id: subId, object: 'subscription',
    product: productId ? { id: productId, object: 'product' } : undefined,
    items: productId ? [{ object: 'subscription_item', product_id: productId }] : [],
    customer: { id: 'cust_' + user.id, email: user.email },
    status: opts.status || 'active',
    metadata: opts.noMetadata ? undefined : { userId: user.id, planType: opts.planType },
    created_at: opts.updatedIso || undefined,
  };
  return {
    id: opts.eventId || eid(), eventType, created_at: opts.createdAt || 1728734327000,
    object: o,
  };
}

// 退款事件 —— 商品是字符串 order.product / checkout.product / subscription.product
function refundEvent(user, productId, opts = {}) {
  const subId = opts.subscriptionId || ('sub_' + user.id);
  return {
    id: opts.eventId || eid(), eventType: 'refund.created', created_at: opts.createdAt || 1728734351000,
    object: {
      id: opts.refundId || ('ref_' + eid()), object: 'refund',
      status: 'succeeded', refund_amount: 1900, refund_currency: 'USD', reason: 'requested_by_customer',
      transaction: { id: 'tran_x', object: 'transaction', order: opts.orderId || ('ord_' + eid()), subscription: subId, customer: 'cust_' + user.id, status: 'refunded' },
      order: { object: 'order', id: opts.orderId || ('ord_x'), product: productId, status: 'paid', type: productId ? 'one_time' : 'one_time' },
      checkout: { id: 'ch_x', object: 'checkout', product: productId, metadata: { userId: user.id, type: opts.type } },
      subscription: productId ? { id: subId, object: 'subscription', product: productId, customer: 'cust_' + user.id, status: opts.subStatus || 'canceled', metadata: { userId: user.id } } : undefined,
      customer: { id: 'cust_' + user.id, email: user.email },
    },
  };
}

async function run(name, fn) {
  section(name);
  await fn();
}

(async () => {
  try {
    await reset();

    // ============ 基线：Classic 旧版不受影响 ============
    await run('基线 Classic：月付/年付/加油包', async () => {
      let u = await mkUser('FREE', 0);
      await 处理(subscriptionEvent(u, 'subscription.active', CFG.proId, 'sub_c1'));
      assert('Classic 月付 → PRO', (await planOf(u.id)) === 'PRO', await planOf(u.id));

      u = await mkUser('FREE', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.yearlyId, 'sub_c2', { planType: 'year' }));
      assert('Classic 年付 → PRO_YEARLY', (await planOf(u.id)) === 'PRO_YEARLY', await planOf(u.id));

      u = await mkUser('PRO_YEARLY', 0);
      await 处理(checkoutOneTime(u, CFG.pack20Id, 'pack20', 'ord_c3'));
      assert('Classic 加油包20 → +20 credits', (await credits(u.id)) === 20, await credits(u.id));
      assert('加油包不改套餐', (await planOf(u.id)) === 'PRO_YEARLY', await planOf(u.id));
    });

    // ============ R1：Starter 首次 + 重复10次 + 并发 ============
    await run('R1 Starter 幂等', async () => {
      const u = await mkUser('FREE', 0);
      const ev = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_starter_1');
      const r1 = await 处理(ev);
      assert('首次 +40 credits', (await credits(u.id)) === 40, await credits(u.id));
      assert('首次返回成功', r1.ok === true, JSON.stringify(r1));

      // 同一事件重复投递 10 次（相同 eventId + 相同 orderId）
      for (let i = 0; i < 10; i++) await 处理(ev);
      assert('同事件重复10次仍 40 credits', (await credits(u.id)) === 40, await credits(u.id));

      // dashboard 手动重发：新 eventId，但相同 orderId
      const ev2 = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_starter_1');
      ev2.id = 'evt_manual_resend_NEWID';
      await 处理(ev2);
      assert('手动重发换新ID仍 40（业务幂等）', (await credits(u.id)) === 40, await credits(u.id));

      const rows = await prisma.webhookEvent.count({ where: { eventId: 'evt_manual_resend_NEWID' } });
      assert('手动重发事件有登记', rows === 1, rows);
    });

    await run('R1 并发投递同一 Starter 事件', async () => {
      const u = await mkUser('FREE', 0);
      const ev = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_concurrent_1');
      const rs = await Promise.all(
        Array.from({ length: 12 }, () => 处理(ev).catch(e => ({ ok: false, err: String(e) })))
      );
      const c = await credits(u.id);
      assert('并发12次仍只有 +40 credits', c === 40, '实际=' + c);
      // 只有一个请求真正执行了「加额度」动作，其余为幂等命中或处理中(409)
      const granted = rs.filter(r => r.ok === true && /到账/.test(r.动作 || '')).length;
      assert('并发只有一个请求真正加额度', granted === 1, '到账数=' + granted + ' ' + JSON.stringify(rs.map(r => ({ ok: r.ok, 动作: r.动作, 重复: r.重复, 重试: r.重试 }))));
      const noDouble = rs.every(r => !(r.ok && /到账/.test(r.动作 || '') && c !== 40));
      assert('无重复加钱', noDouble, 'credits=' + c);
    });

    await run('R1 Classic 加油包幂等', async () => {
      const u = await mkUser('PRO', 0);
      const ev = checkoutOneTime(u, CFG.packId, 'pack', 'ord_pack_1');
      await 处理(ev);
      for (let i = 0; i < 5; i++) await 处理(ev);
      assert('加油包重复5次仍 +10', (await credits(u.id)) === 10, await credits(u.id));
    });

    // ============ R3：订阅识别 ============
    await run('R3 订阅授予与续费', async () => {
      let u = await mkUser('FREE', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_gp_1'));
      assert('Global Pro 订阅 → PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));

      // 续费
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_gp_1', { createdAt: 1730000000000 }));
      assert('Global Pro 续费保持 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));

      u = await mkUser('FREE', 0);
      await 处理(subscriptionEvent(u, 'subscription.active', CFG.businessId, 'sub_bz_1'));
      assert('Business 订阅 → BUSINESS', (await planOf(u.id)) === 'BUSINESS', await planOf(u.id));
    });

    await run('R3 缺 Product ID / 未知 ID 不降级为 Classic PRO', async () => {
      // 场景1：PRO_GLOBAL 用户收到缺商品ID的 paid 事件
      let u = await mkUser('PRO_GLOBAL', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', null, 'sub_noid_1', { noMetadata: true }));
      assert('PRO_GLOBAL 缺ID事件仍 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));

      // 场景2：BUSINESS 用户收到缺商品ID的 update 事件
      u = await mkUser('BUSINESS', 0);
      await 处理(subscriptionEvent(u, 'subscription.update', null, 'sub_noid_2', { noMetadata: true }));
      assert('BUSINESS 缺ID update 仍 BUSINESS', (await planOf(u.id)) === 'BUSINESS', await planOf(u.id));

      // 场景3：未知商品ID
      u = await mkUser('PRO_GLOBAL', 0);
      const r = await 处理(subscriptionEvent(u, 'subscription.paid', 'prod_UNKNOWN_xyz', 'sub_unk_1'));
      assert('未知ID不猜成 PRO', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      assert('未知ID标记需人工', r.需人工 === true, JSON.stringify(r));
    });

    await run('R3 scheduled_cancel 不提前取消', async () => {
      const u = await mkUser('PRO_GLOBAL', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_sc_1'));
      await 处理(subscriptionEvent(u, 'subscription.scheduled_cancel', CFG.globalProId, 'sub_sc_1', { status: 'scheduled_cancel', createdAt: 1730000000000 }));
      assert('scheduled_cancel 仍 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      const st = await prisma.subscriptionState.findUnique({ where: { subscriptionId: 'sub_sc_1' } });
      assert('状态记为 scheduled_cancel', st && st.status === 'scheduled_cancel', JSON.stringify(st, bigintReplacer));
    });

    await run('R3 subscription.update 明确处理', async () => {
      const u = await mkUser('PRO_GLOBAL', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_up_1'));
      // update 带正确商品
      await 处理(subscriptionEvent(u, 'subscription.update', CFG.globalProId, 'sub_up_1', { createdAt: 1730000000000 }));
      assert('update 保持 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      // 降级 update 到 Business（模拟换购）
      await 处理(subscriptionEvent(u, 'subscription.update', CFG.businessId, 'sub_up_1', { createdAt: 1730000001000 }));
      assert('update 换购 Business → BUSINESS', (await planOf(u.id)) === 'BUSINESS', await planOf(u.id));
    });

    await run('R3 取消/过期降级 + 乱序防护', async () => {
      let u = await mkUser('PRO_GLOBAL', 0);
      await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_cx_1', { createdAt: 1700000000000 }));
      const oldCancel = subscriptionEvent(u, 'subscription.canceled', CFG.globalProId, 'sub_cx_1', { status: 'canceled', createdAt: 1690000000000 });
      const r = await 处理(oldCancel);
      assert('旧取消事件被乱序忽略', r.乱序忽略 === true, JSON.stringify(r));
      assert('乱序忽略后仍 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));

      // 新取消事件（时间更新）
      await 处理(subscriptionEvent(u, 'subscription.canceled', CFG.globalProId, 'sub_cx_1', { status: 'canceled', createdAt: 1710000000000 }));
      assert('新取消事件 → FREE', (await planOf(u.id)) === 'FREE', await planOf(u.id));
    });

    await run('R3 unpaid/past_due/paused 不立即取消', async () => {
      for (const et of ['subscription.unpaid', 'subscription.past_due', 'subscription.paused']) {
        const u = await mkUser('PRO_GLOBAL', 0);
        await 处理(subscriptionEvent(u, et, CFG.globalProId, 'sub_' + et));
        assert(et + ' 保留 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      }
    });

    // ============ R2：退款分流 ============
    await run('R2 Starter 退款但保留 Global Pro 订阅', async () => {
      const u = await mkUser('PRO_GLOBAL', 40); // 假设已买 starter +40，且是 Global Pro
      const ev = refundEvent(u, CFG.starterId, { type: 'starter', orderId: 'ord_refund_starter_1', subStatus: 'active' });
      const r = await 处理(ev);
      assert('Starter 退款扣回 40 credits', (await credits(u.id)) === 0, await credits(u.id));
      assert('Starter 退款后套餐仍 PRO_GLOBAL', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      assert('退款动作描述正确', /不影响订阅/.test(r.动作), r.动作);

      // 重复退款
      await 处理(ev);
      assert('同退款重复投递不重复扣', (await credits(u.id)) === 0, await credits(u.id));
    });

    await run('R2 已消费部分额度退款不出现负数', async () => {
      const u = await mkUser('PRO_GLOBAL', 15); // 已消费，剩 15
      const ev = refundEvent(u, CFG.starterId, { type: 'starter', orderId: 'ord_refund_partial', subStatus: 'active' });
      await 处理(ev);
      const c = await credits(u.id);
      assert('退款后 credits 不为负', c >= 0, '实际=' + c);
      assert('只扣回当前余额15', c === 0, '实际=' + c);
    });

    await run('R2 Classic 加油包退款', async () => {
      const u = await mkUser('PRO', 10);
      const ev = refundEvent(u, CFG.packId, { type: 'pack', orderId: 'ord_refund_pack', subStatus: 'active' });
      await 处理(ev);
      assert('加油包退款扣回 10 credits', (await credits(u.id)) === 0, await credits(u.id));
      assert('加油包退款套餐仍 PRO', (await planOf(u.id)) === 'PRO', await planOf(u.id));
    });

    await run('R2 Global Pro 退款', async () => {
      const u = await mkUser('PRO_GLOBAL', 5);
      await prisma.subscriptionState.create({
        data: { subscriptionId: 'sub_gp_refund', userId: u.id, plan: 'PRO_GLOBAL', status: 'active', eventCreatedAt: BigInt(1700000000000) },
      });
      await prisma.user.update({ where: { id: u.id }, data: { lsSubscriptionId: 'sub_gp_refund' } });
      const ev = refundEvent(u, CFG.globalProId, { subscriptionId: 'sub_gp_refund', subStatus: 'canceled', createdAt: 1710000000000, orderId: 'ord_gp_refund' });
      const r = await 处理(ev);
      assert('Global Pro 退款 → FREE', (await planOf(u.id)) === 'FREE', await planOf(u.id));
      assert('Global Pro 退款不影响 extraCredits', (await credits(u.id)) === 5, await credits(u.id));
    });

    await run('R2 Business 退款', async () => {
      const u = await mkUser('BUSINESS', 0);
      await prisma.user.update({ where: { id: u.id }, data: { lsSubscriptionId: 'sub_bz_refund' } });
      const ev = refundEvent(u, CFG.businessId, { subscriptionId: 'sub_bz_refund', subStatus: 'canceled', createdAt: 1710000000000, orderId: 'ord_bz_refund' });
      await 处理(ev);
      assert('Business 退款 → FREE', (await planOf(u.id)) === 'FREE', await planOf(u.id));
    });

    await run('R2 无法确认商品不设 FREE', async () => {
      const u = await mkUser('PRO_GLOBAL', 0);
      const ev = refundEvent(u, null, { orderId: 'ord_unknown_refund', subStatus: 'canceled' });
      ev.object.subscription = undefined;
      const r = await 处理(ev);
      assert('未知商品退款不降 FREE', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      assert('未知商品退款标记需人工', r.需人工 === true, JSON.stringify(r));
    });

    await run('R2 非终态订阅退款不降级', async () => {
      const u = await mkUser('PRO_GLOBAL', 0);
      await prisma.user.update({ where: { id: u.id }, data: { lsSubscriptionId: 'sub_active_refund' } });
      const ev = refundEvent(u, CFG.globalProId, { subscriptionId: 'sub_active_refund', subStatus: 'active', createdAt: 1710000000000, orderId: 'ord_active_refund' });
      const r = await 处理(ev);
      assert('非终态订阅退款不降 FREE', (await planOf(u.id)) === 'PRO_GLOBAL', await planOf(u.id));
      assert('非终态标记需人工', r.需人工 === true, JSON.stringify(r));
    });

    // ============ 失败重试 ============
    await run('处理失败后重新投递', async () => {
      const u = await mkUser('FREE', 0);
      const ev = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_retry');
      // 第一次：制造一个会导致异常的情况 —— 让 userId 指向不存在的用户但 metadata 有 userId
      // 用一个不存在用户但 customer 也无法兜底 → 走「忽略」分支（成功但需人工）
      // 这里改为直接测试重复投递恢复：先正常处理
      await 处理(ev);
      assert('首次处理 +40', (await credits(u.id)) === 40, await credits(u.id));
      // 二次投递（模拟 Creem 失败重试，eventId 不变）
      const r2 = await 处理(ev);
      assert('重试幂等命中不重复加', (await credits(u.id)) === 40, await credits(u.id));
      assert('重试返回 ok', r2.ok === true && r2.重复 === true, JSON.stringify(r2));
    });

    // ============ 事件乱序（checkout 与订阅交叉）============
    await run('事件乱序：旧 paid 不覆盖新 canceled', async () => {
      const u = await mkUser('PRO_GLOBAL', 0);
      await prisma.user.update({ where: { id: u.id }, data: { lsSubscriptionId: 'sub_order' } });
      await 处理(subscriptionEvent(u, 'subscription.canceled', CFG.globalProId, 'sub_order', { status: 'canceled', createdAt: 1720000000000 }));
      assert('先到 canceled → FREE', (await planOf(u.id)) === 'FREE', await planOf(u.id));
      // 迟到的旧 paid（时间更早）
      const r = await 处理(subscriptionEvent(u, 'subscription.paid', CFG.globalProId, 'sub_order', { createdAt: 1710000000000 }));
      assert('迟到旧 paid 被乱序忽略', r.乱序忽略 === true, JSON.stringify(r));
      assert('仍保持 FREE', (await planOf(u.id)) === 'FREE', await planOf(u.id));
    });

    // ============ 失败重试：FAILED 状态行被接管 ============
    await run('失败残留 FAILED 重新投递可恢复', async () => {
      const u = await mkUser('FREE', 0);
      const ev = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_failed_recover');
      // 模拟上次处理失败留下的 FAILED 登记行（权益尚未加）
      await prisma.webhookEvent.create({
        data: { eventId: ev.id, businessKey: 'credit:ord_failed_recover', eventType: 'checkout.completed', status: 'FAILED', error: '模拟上次失败', receivedAt: new Date() },
      });
      const r = await 处理(ev);
      assert('FAILED 事件重投后成功加 40', (await credits(u.id)) === 40, 'credits=' + await credits(u.id));
      assert('FAILED 行被接管后标记 SUCCESS', r.ok === true, JSON.stringify(r));
      const row = await prisma.webhookEvent.findUnique({ where: { eventId: ev.id } });
      assert('登记行状态变为 SUCCESS', row.status === 'SUCCESS', row.status);
    });

    // ============ 失败重试：PROCESSING 超时接管 ============
    await run('处理中超时 PROCESSING 可接管', async () => {
      const u = await mkUser('FREE', 0);
      const ev = checkoutOneTime(u, CFG.starterId, 'starter', 'ord_stuck');
      const old = new Date(Date.now() - 10 * 60 * 1000); // 10 分钟前，超过 5 分钟阈值
      await prisma.webhookEvent.create({
        data: { eventId: ev.id, businessKey: null, eventType: 'checkout.completed', status: 'PROCESSING', receivedAt: old },
      });
      // 用注入的 now = 当前（相对 old 已超时）
      const r = await logic.处理Creem事件(prisma, ev, CFG, { 事务超时: 30000, now: new Date() });
      assert('超时 PROCESSING 被接管并加 40', (await credits(u.id)) === 40, 'credits=' + await credits(u.id));
      assert('接管处理成功', r.ok === true, JSON.stringify(r));
    });

  } catch (e) {
    FAIL++;
    results.push('  ✗ 测试脚本异常: ' + (e && e.stack ? e.stack : String(e)));
  } finally {
    console.log(results.join('\n'));
    console.log(`\n===== 结果：通过 ${PASS} / 失败 ${FAIL} =====`);
    await prisma.$disconnect();
    process.exit(FAIL > 0 ? 1 : 0);
  }
})();

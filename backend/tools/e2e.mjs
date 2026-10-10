import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../dist/backend/src/app.js';
import { connect } from '../dist/backend/src/database/client.js';
import { ensureIndexes } from '../dist/backend/src/database/indexes.js';
const frontendRequire = createRequire(new URL('../../frontend/package.json', import.meta.url));
const { chromium, expect } = frontendRequire('@playwright/test');
const { createServer } = await import(pathToFileURL(frontendRequire.resolve('vite')).href);
const { default: react } = await import(pathToFileURL(frontendRequire.resolve('@vitejs/plugin-react')).href);
let repl, db, server, vite, browser;
const mails = [], errors = [];
try {
  repl = await MongoMemoryReplSet.create({ binary: { downloadDir: fileURLToPath(new URL('../.local/mongodb-binaries', import.meta.url)) }, replSet: { count: 1, storageEngine: 'wiredTiger' } });
  const config = { NODE_ENV: 'test', HOST: '127.0.0.1', PORT: 0, FRONTEND_ORIGIN: '',
    MONGODB_URI: repl.getUri(), MONGODB_DB: 'splitwise_e2e', AUTH_SECRET: 'only-for-isolated-e2e-tests-32-characters',
    MAIL_MODE: 'file', MAIL_FROM: 'test@example.test', SMTP_HOST: '', SMTP_PORT: 587, SMTP_SECURE: false, SMTP_USER: '', SMTP_PASS: '' };
  db = await connect(config); await ensureIndexes(db);
  const app = createApp(db, config, { async send(mail) { mails.push(mail); } });
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const apiOrigin = `http://127.0.0.1:${server.address().port}`;
  vite = await createServer({ configFile: false, root: fileURLToPath(new URL('../../frontend', import.meta.url)), plugins: [react()],
    mode: 'test', define: { 'import.meta.env.VITE_API_URL': JSON.stringify('/api') },
    server: { host: '127.0.0.1', port: 0, proxy: { '/api': { target: apiOrigin, changeOrigin: true, configure(proxy) {
      // Production uses an explicit origin allowlist; the isolated test proxy supplies no Origin header.
      proxy.on('proxyReq', req => req.removeHeader('origin'));
    } } } }, logLevel: 'error' });
  await vite.listen();
  const origin = `http://127.0.0.1:${vite.httpServer.address().port}`;
  browser = await chromium.launch({ channel: process.env.E2E_BROWSER === 'msedge' ? 'msedge' : 'chrome', headless: true });
  const aliceContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const bobContext = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
  const alice = await aliceContext.newPage(), bob = await bobContext.newPage();
  for (const p of [alice, bob]) { p.setDefaultTimeout(12000); p.on('pageerror', e => errors.push(e.message)); }
  async function login(page, email) {
    await page.getByLabel('Địa chỉ email').fill(email);
    await page.getByRole('button', { name: 'Gửi mã đăng nhập', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Kiểm tra hộp thư' })).toBeVisible();
    const code = mails.findLast(m => m.to === email)?.text.match(/\b\d{6}\b/)?.[0];
    assert.ok(code, 'OTP captured from test mailer');
    await page.getByLabel('Chữ số 1', { exact: true }).fill(code);
    await page.getByRole('button', { name: 'Xác nhận và đăng nhập', exact: true }).click();
  }
  await alice.goto(`${origin}/groups`);
  await expect(alice).toHaveURL(/\/login$/);
  await login(alice, 'owner@example.test');
  await expect(alice.getByText('Hãy tạo nhóm đầu tiên.')).toBeVisible();
  await alice.getByRole('link', { name: 'Tạo nhóm', exact: true }).click();
  await alice.getByLabel(/^Tên nhóm/).fill('Nhóm kiểm thử kết nối');
  await alice.getByLabel('Tên thành viên', { exact: true }).fill('Bạn B');
  await alice.getByRole('button', { name: 'Thêm thành viên vào nhóm', exact: true }).click();
  await alice.getByRole('button', { name: 'Tạo nhóm', exact: true }).click();
  await expect(alice).toHaveURL(/\/groups\/[0-9a-f-]{36}$/);
  const groupId = new URL(alice.url()).pathname.split('/')[2];
  await alice.getByRole('link', { name: 'Thành viên', exact: true }).click();
  await alice.getByLabel('Email người nhận').fill('member@example.test');
  await alice.getByLabel('Liên kết với thành viên').selectOption({ label: 'Bạn B' });
  await alice.getByRole('button', { name: 'Tạo liên kết mời' }).click();
  const inviteInput = alice.getByLabel('Liên kết vừa tạo');
  await expect(inviteInput).toBeVisible();
  const inviteLink = await inviteInput.inputValue();
  await bob.goto(inviteLink);
  await login(bob, 'member@example.test');
  await expect(bob.getByRole('button', { name: 'Chấp nhận lời mời' })).toBeVisible();
  await bob.getByRole('button', { name: 'Chấp nhận lời mời' }).click();
  await expect(bob).toHaveURL(new RegExp(`/groups/${groupId}/members$`));
  await alice.getByRole('button', { name: 'Làm mới', exact: true }).click();
  await alice.goto(`${origin}/groups/${groupId}/expenses/new`);
  await alice.getByLabel('Tên khoản chi *', { exact: true }).fill('Bữa tối kiểm thử');
  await alice.getByLabel('Số tiền *').fill('100000');
  await alice.getByRole('button', { name: 'Lưu khoản chi' }).click();
  await expect(alice).toHaveURL(/\/expenses\/[0-9a-f-]{36}$/);
  const expenseId = new URL(alice.url()).pathname.split('/').at(-1);
  assert.equal(await db.expenses.countDocuments({ groupId }), 1);
  await alice.reload();
  await expect(alice.getByRole('heading', { name: 'Bữa tối kiểm thử', exact: true })).toBeVisible();
  await bob.goto(`${origin}/groups/${groupId}/expenses/${expenseId}`);
  await expect(bob.getByRole('button', { name: 'Hủy khoản chi', exact: true })).toBeDisabled();
  await bob.goto(`${origin}/groups/${groupId}/settlements/new`);
  await bob.getByLabel('Số tiền hoàn trả').fill('20000');
  await bob.getByRole('button', { name: 'Gửi để xác nhận' }).click();
  await expect(bob).toHaveURL(new RegExp(`/groups/${groupId}/pending$`));
  await expect(bob.getByRole('button', { name: 'Đã nhận tiền', exact: true })).toHaveCount(0);
  await alice.goto(`${origin}/groups/${groupId}/pending`);
  await alice.getByRole('button', { name: 'Đã nhận tiền', exact: true }).click();
  await expect(alice.getByRole('heading', { name: /Hoàn trả/ })).toBeVisible();
  assert.equal(await db.settlements.countDocuments({ groupId, status: 'confirmed' }), 1);
  await alice.goto(`${origin}/groups/${groupId}/settlements`);
  await expect(alice.getByRole('heading', { name: '1 lần chuyển để cân bằng' })).toBeVisible();
  await expect(alice.locator('.transfer .amount')).toContainText('30.000');
  await alice.goto(`${origin}/groups/${groupId}/settlements/collector`);
  await alice.getByLabel('Thành viên gom tiền').selectOption({ label: 'owner' });
  await expect(alice.getByRole('heading', { name: 'Thu tiền về owner' })).toBeVisible();
  await alice.goto(`${origin}/groups/${groupId}/reports`);
  await expect(alice.getByText('Hiển thị 2 bản ghi', { exact: false })).toBeVisible();
  const download = alice.waitForEvent('download');
  await alice.getByRole('button', { name: 'Xuất CSV' }).click();
  assert.ok((await download).suggestedFilename().endsWith('.csv'));
  await mkdir(new URL('../../frontend/artifacts/integration/', import.meta.url), { recursive: true });
  await alice.screenshot({ path: fileURLToPath(new URL('../../frontend/artifacts/integration/reports-desktop.png', import.meta.url)), fullPage: true });
  await alice.setViewportSize({ width: 360, height: 800 });
  await alice.screenshot({ path: fileURLToPath(new URL('../../frontend/artifacts/integration/reports-mobile.png', import.meta.url)), fullPage: true });
  const overflow = await alice.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  assert.equal(overflow, false, 'No horizontal page overflow on mobile');
  await alice.setViewportSize({ width: 1440, height: 1000 });
  // Week 3: a second payer approves both activation and cancellation.
  await alice.goto(`${origin}/groups/${groupId}/expenses/new`);
  await alice.getByLabel('Tên khoản chi *', {exact:true}).fill('Khoản chi hai người trả');
  await alice.getByLabel('Số tiền *').fill('100');
  await alice.getByRole('button',{name:'Thêm người trả',exact:true}).click();
  await alice.getByLabel('Số tiền người trả 1',{exact:true}).fill('60');
  await alice.getByLabel('Số tiền người trả 2',{exact:true}).fill('40');
  await alice.getByRole('button',{name:'Lưu khoản chi',exact:true}).click();
  await expect(alice.getByText('Khoản chi chưa có hiệu lực, chưa tính vào công nợ.')).toBeVisible();
  const multiUrl=alice.url(), multiId=new URL(multiUrl).pathname.split('/').at(-1);
  assert.equal((await db.expenses.findOne({_id:multiId})).effective,false);
  await bob.goto(multiUrl);
  await bob.getByRole('button',{name:'Xác nhận phần tôi trả',exact:true}).click();
  await expect(bob.getByText('ĐANG HOẠT ĐỘNG',{exact:true})).toBeVisible();
  await alice.goto(multiUrl);
  await alice.getByRole('button',{name:'Hủy khoản chi',exact:true}).click();
  await alice.getByLabel('Lý do hủy khoản chi').fill('Hai người đồng ý hủy');
  await alice.getByRole('button',{name:'Xác nhận hủy',exact:true}).click();
  await expect(alice.getByRole('heading',{name:'Đề xuất chờ xác nhận'})).toBeVisible();
  assert.equal((await db.expenses.findOne({_id:multiId})).canceled,false);
  await bob.goto(multiUrl);
  await bob.getByRole('button',{name:'Xác nhận phần tôi trả',exact:true}).click();
  await expect(bob.getByText('ĐÃ HỦY',{exact:true})).toBeVisible();
  // Both parties must agree before the original confirmed transfer loses its effect.
  await bob.goto(`${origin}/groups/${groupId}/pending`);
  await bob.locator('.request').first().click();
  await bob.getByLabel('Lý do hủy hoặc điều chỉnh').fill('Đối chiếu và sửa bản ghi sai');
  await bob.getByRole('button',{name:'Yêu cầu điều chỉnh',exact:true}).click();
  await expect(bob.getByRole('button',{name:'Rút yêu cầu điều chỉnh',exact:true})).toBeVisible();
  await expect(bob.getByRole('button',{name:'Đồng ý điều chỉnh',exact:true})).toHaveCount(0);
  await alice.goto(`${origin}/groups/${groupId}/pending`);
  await alice.locator('.request').first().click();
  await alice.getByRole('button',{name:'Đồng ý điều chỉnh',exact:true}).click();
  await expect(alice.getByText('Bản gốc được giữ để đối chiếu',{exact:true})).toBeVisible();
  assert.equal(await db.settlements.countDocuments({groupId,adjusted:true}),1);
  await bob.goto(`${origin}/groups/${groupId}/settlements/new`);
  await bob.getByLabel('Số tiền hoàn trả').fill('10000');
  await bob.getByRole('button',{name:'Gửi để xác nhận',exact:true}).click();
  await expect(bob.getByRole('button',{name:'Hủy khai báo',exact:true})).toBeVisible();
  await bob.getByLabel('Lý do hủy hoặc điều chỉnh').fill('Khai báo nhầm');
  await bob.getByRole('button',{name:'Hủy khai báo',exact:true}).click();
  await expect(bob.getByText('ĐÃ HỦY',{exact:true})).toBeVisible();
  await alice.goto(`${origin}/groups/${groupId}/members`);
  await alice.getByLabel('Lý do thay đổi quản lý').fill('Kết thúc nhóm thử');
  await alice.getByRole('checkbox',{name:'Tôi chấp nhận lưu trữ kể cả khi nhóm chưa cân bằng.'}).check();
  await alice.getByRole('button',{name:'Lưu trữ nhóm',exact:true}).click();
  await expect(alice.getByText('Nhóm đã lưu trữ — chỉ đọc',{exact:true})).toBeVisible();
  await alice.getByRole('button',{name:'Mở lại nhóm',exact:true}).click();
  await expect(alice.getByText('Nhóm đang hoạt động',{exact:true})).toBeVisible();
  await alice.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(alice).toHaveURL(/\/login$/);
  await alice.goto(`${origin}/groups/${groupId}`);
  await expect(alice).toHaveURL(/\/login$/);
  assert.deepEqual(errors, [], 'No uncaught browser errors');
  console.log('E2E passed: OTP, empty account, group, invite/login redirect, expense persistence/permissions, partial settlement/confirmation, both plans, CSV, mobile, payer approvals, cancellation consent, two-party adjustment, sender cancellation, archive/reopen and logout.');
} catch (error) {
  if (browser) {
    await mkdir(new URL('../.local/e2e/', import.meta.url), { recursive: true });
    for (const [index, context] of browser.contexts().entries()) {
      const page = context.pages()[0];
      if (page) await page.screenshot({ path: fileURLToPath(new URL(`../.local/e2e/failure-${index}.png`, import.meta.url)), fullPage: true }).catch(() => {});
    }
  }
  throw error;
} finally {
  await browser?.close();
  await vite?.close();
  if (server) await new Promise(resolve => server.close(resolve));
  await db?.client.close();
  await repl?.stop();
}

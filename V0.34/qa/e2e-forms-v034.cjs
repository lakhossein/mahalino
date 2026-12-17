'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const base=process.env.QA_BASE_URL||'http://127.0.0.1:8731/Mahalino%2BV0.34.html';
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.QA_CHROMIUM_EXECUTABLE||undefined});
  try{
    for(const width of [390,1280]){
      const page=await browser.newPage({viewport:{width,height:844}}),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.goto(base);
      await page.locator('.spl-heroacts [data-view="auth"]').click();
      const phone=page.locator('#au-phone');
      for(const value of ['abcdefghijk','02112345678','0912000000','091200000000']){
        await phone.fill(value);await phone.press('Enter');
        assert.ok(await phone.isVisible()&&!await page.locator('#au-otp').isVisible(),value);
        assert.equal(await phone.getAttribute('aria-invalid'),'true');
      }
      await phone.fill(width===390?'۰۹۱۲۰۰۰۰۰۰۰':'+98 912 000 0000');await phone.press('Enter');
      await page.locator('#au-otp').fill('۱۲۳۴');await page.locator('#au-otp').press('Enter');
      await page.locator('#au-name').fill('آزمایش');await page.locator('#au-name').press('Enter');
      await page.locator('#chatIn').waitFor();
      assert.equal(await page.evaluate(()=>S.auth.phone),'09120000000');
      const text='ب'.repeat(504)+'پایان',ids=['visit','legal','escrow','services','guaranteed'];
      for(const [index,id] of ids.entries()){
        await page.locator('#chatB [data-cba="e33Service"][data-service="'+id+'"]').last().click();
        const form=page.locator('#chatB .msg.bot').last();
        const button=form.locator('button[data-draft-id]');
        const rid=await button.getAttribute('data-draft-id');
        await button.click();
        assert.equal(await page.evaluate(()=>S.reqs.length),index);
        const field=form.locator(id==='guaranteed'?'#e30-grt-address':'textarea');
        await field.fill(text);
        if(id==='guaranteed')await form.locator('#e30-grt-area').fill('85');
        if(id==='visit'){
          await page.evaluate(()=>{window.restoreStorage=Storage.prototype.setItem;Storage.prototype.setItem=()=>{throw Error('simulated full storage')}});
          await button.click();
          assert.equal(await field.inputValue(),text);
          assert.equal(await page.evaluate(()=>S.reqs.length),0);
          await page.evaluate(()=>{Storage.prototype.setItem=window.restoreStorage;delete window.restoreStorage});
        }
        await button.click();
        assert.equal(await page.locator('[data-draft-id="'+rid+'"]').count(),0);
        const saved=await page.evaluate(()=>S.reqs);
        assert.equal(saved.length,index+1);assert.equal(saved[0].id,rid);assert.ok(saved[0].detail.includes(text));
        assert.ok((await form.innerText()).includes(rid));
      }
      await page.reload();await page.locator('#chatIn').waitFor();
      assert.equal(await page.locator('#chatB [data-draft-id]').count(),0);
      const requests=await page.evaluate(()=>S.reqs);
      assert.equal(new Set(requests.map(r=>r.id)).size,5);
      assert.ok(requests.every(r=>r.detail.includes(text)));
      const contracts=await page.evaluate(()=>{
        const rental={B:{depB:30000000000,rentB:700000000}},purchase={budg:12300000000};
        conInit(rental,'rent');conInit(purchase,'buy');
        rental.listing='r1';purchase.blist='b1';
        const r=findL('r1'),b=findB('b1');
        const terms=()=>{const c=conInit(rental,'rent');return [c.terms.deposit,c.terms.rent]};
        const selected=terms(),price=conInit(purchase,'buy').terms.price;
        const cards=[chatListCard(r,false),lcard2(r,rental,false,90,false),chatBCard(b,false),blcard(b,purchase,false,90,false)].map(html=>{
          const div=document.createElement('div');div.innerHTML=html;return div.querySelector('.pcard-price').textContent;
        });
        const invalid=conSnapshot({listing:'missing'},'rent');
        const zero=Object.assign({},r,{id:'zero',rent:0});
        RLIST.push(zero);
        let fullDeposit;
        try{fullDeposit=conInit({listing:'zero',B:rental.B},'rent').terms.rent}finally{RLIST.pop()}
        rental.ctr.terms.rent=0;rental.ctr.terms.deposit=42;
        const edited=terms();
        purchase.ctr.finalized=true;purchase.blist='b2';
        const signed=conInit(purchase,'buy').terms.price;
        return {selected,price,signed,expected:b.m2*b.ppm,fullDeposit,edited,invalid:invalid.property.area,cards,
          rentLabel:rial(r.rent)+' در ماه',buyLabel:rial(b.m2*b.ppm)+' قیمت کل'};
      });
      assert.deepEqual(contracts.selected,[15000000000,450000000]);
      assert.equal(contracts.price,contracts.expected);assert.equal(contracts.signed,contracts.expected);
      assert.equal(contracts.fullDeposit,0);assert.deepEqual(contracts.edited,[42,0]);assert.equal(contracts.invalid,'');
      assert.deepEqual(contracts.cards,[contracts.rentLabel,contracts.rentLabel,contracts.buyLabel,contracts.buyLabel]);
      console.log('PASS',width,'contract defaults, zero rent, edited and signed terms, listing card units');
      assert.deepEqual(errors,[]);
      console.log('PASS',width,'phone validation, five one-time draft receipts, storage failure/retry and reload');
      await page.close();
    }
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

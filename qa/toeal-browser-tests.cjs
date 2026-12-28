const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const base=process.env.KNIL_TEST_URL||'http://127.0.0.1:8765/';
(async()=>{
 const browser=await chromium.launch({headless:true,executablePath:process.env.KNIL_CHROMIUM||(fs.existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),args:['--no-sandbox']});
 try{
  for(const width of [1440,390,360]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'#context/toeal',{waitUntil:'domcontentloaded'});
   const gallery=page.locator('#toeal-photos');
   await gallery.waitFor({state:'visible'});
   assert.equal(await gallery.locator('img').count(),4);
   for(const image of await gallery.locator('img').all()){
    await image.evaluate(i=>{i.loading='eager';return i.decode()});
    assert.ok(await image.evaluate(i=>i.naturalWidth>=2000));
    assert.ok(await image.evaluate(i=>i.parentElement.href===i.src));
   }
   assert.equal(await gallery.locator('figure').count(),4);
   const text=await gallery.innerText();
   for(const label of ['Originele archieffoto','AI-kleurreconstructie','12 november 1942','12 december 1942','tonen niet aan waar Daniël persoonlijk verbleef'])assert.ok(text.includes(label),label);
   assert.equal(await gallery.locator('a[href="https://collections.monash.edu/nodes/view/76568"]').count(),2);
   const rects=await gallery.locator('.toeal-pictures').first().locator('figure').evaluateAll(xs=>xs.map(x=>({top:x.getBoundingClientRect().top,left:x.getBoundingClientRect().left})));
   assert.ok(width>680?Math.abs(rects[0].top-rects[1].top)<2:rects[1].top>rects[0].top);
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'No horizontal overflow');
   await page.locator('[data-period="1"]').click();
   await gallery.waitFor({state:'hidden'});
   await page.locator('[data-period="0"]').click();
   await gallery.waitFor({state:'visible'});
   await page.goto(base+'#loopbaan/1',{waitUntil:'domcontentloaded'});
   await page.locator('a[href="#context/toeal"]').click();
   await gallery.waitFor({state:'visible'});
   assert.deepEqual(errors,[]);
   if(process.env.TOEAL_SCREENSHOTS) await gallery.screenshot({path:process.env.TOEAL_SCREENSHOTS+'/toeal-'+width+'.png'});
   await page.close();
   console.log('PASS Toeal gallery, labels, source links, navigation, responsive images at '+width+' px');
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});

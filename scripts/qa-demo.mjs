// End-to-end QA over every product in the "Try a real product" menu:
// live Catalog, policies and checkout, plus a typical buyer checklist.
// Prints what the buyer would see, in order, so a human can judge each line.
// Usage: node scripts/qa-demo.mjs > docs/qa-runs/qa-demo.txt
import { pathToFileURL } from 'node:url';
import { check } from '../lib/forewise.mjs';

export const DEMO = [
  ['Sofa', 'https://accentsathome.ca/products/velmora-upholstered-2-seater-sofa'],
  ['Dresser', 'https://www.megsu.ca/products/acacia-elara-dresser-6-drawers'],
  ['Standing desk', 'https://motiongrey.com/products/motion-ergo2-series-single-motor-standing-desk-with-tabletop'],
  ['Mattress', 'https://cloudcomfort.ca/products/memory-foam-gel-mattress-bed-in-a-box-certipur-us-certified'],
  ['Floor lamp', 'https://www.bouclair.com/products/gold-floor-lamp-pleated-shade-9408986m'],
  ['Blackout curtain', 'https://www.bouclair.com/products/bryce-blackout-curtain-9406367m'],
  ['Washable rug', 'https://therugmarket.ca/products/velvet-crescent-washable-rug'],
  ['Sweater', 'https://www.changeapparel.ca/products/tentree-rambler-sweater'],
  ['Stanley tumbler', 'https://ca.stanley1913.com/products/quencher-protour-flip-straw-tumbler-40-oz-1-18-l?variant=45613105545268'],
  ['Gymshark leggings', 'https://ca.checkout.gymshark.com/products/gymshark-everyday-seamless-leggings-black-aw23?variant=39654652018891'],
  ['Kylie lip kit', 'https://kyliecosmetics.com/products/matte-lip-kit?variant=43927622746354'],
  ['Barbie doll', 'https://creations.mattel.com/products/barbie-signature-lunar-new-year-doll-jpt87?variant=48868970037453'],
  ['SKIMS tee', 'https://skims.com/products/fits-everybody-t-shirt-cocoa'],
  ['Cookware set', 'https://meyercanada.ca/products/11-piece-meyer-confederation-cookware-set'],
  ['Kettle', 'https://eightouncecoffee.ca/products/fellow-stagg-ekg-pro-electric-pour-over-kettle-120v'],
];

const home = {
  city: 'Vancouver', region: 'BC', floor: 3, elevator: false, assemble: 'no',
  wash: 'cold', dry: 'tumble_low', stove: 'induction', dishwasher: 'yes',
  custom: ['Made in USA', 'Free returns', 'Comes with a warranty', 'Under 60 lbs', 'Can I return it after opening it?'],
};

// Importing DEMO (scripts/health.mjs does) must not run the checks.
const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) for (const [name, url] of DEMO) {
  try {
    const r = await check(url, home);
    console.log(`\n=== ${name}: ${r.product.title} · ${r.product.seller.name} · ${r.category}`);
    for (const f of r.findings) {
      console.log(`  [${f.lead ? 'LEAD ' : ''}${f.status}] ${f.mine ? 'Yours · ' : ''}${f.topic}: ${f.title}`);
      if (f.evidence[0]) console.log(`        “${f.evidence[0].quote.slice(0, 150)}”`);
    }
  } catch (e) {
    console.log(`\n=== ${name}: ERROR ${e.message}`);
  }
}

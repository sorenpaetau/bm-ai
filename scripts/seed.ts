import { sql } from "../src/lib/db";
import { randomCode } from "../src/lib/codes";
import { DEMO_COMPANY, DEMO_CONTENT, DEMO_PRODUCT } from "../src/lib/demo";
import { DEMO_MARKETS } from "../src/lib/demo-markets";
import { DEMO_WINERY_PRODUCT, DEMO_WINERY_STYLE, DEMO_WINERY_TAG, OLD_WINERY_IDS, WINERY_STORY_IDS, demoWineryContent } from "../src/lib/demo-winery";
import bcrypt from "bcryptjs";

// Seeds a demo manufacturer, a published demo product with 10 tags and some sample taps,
// plus a B&M admin. Safe to re-run: it skips anything that already exists.
//
// Logins. Locally they default to the passwords below. On a public deploy (VERCEL is set) a login is
// only created when its password env var is set, so a preview never ships a well-known admin password.
//   demo@ridgeline.example / demo1234   (manufacturer admin)  DEMO_PASSWORD
//   admin@bm.example       / admin1234  (B&M staff)        ADMIN_PASSWORD

async function main() {
  let [company] = await sql<{ id: string }[]>`SELECT id FROM companies WHERE name = ${DEMO_COMPANY.name}`;
  if (!company) {
    [company] = await sql<{ id: string }[]>`
      INSERT INTO companies (name, vertical, city, state, website, verified_at, plan)
      VALUES (${DEMO_COMPANY.name}, ${DEMO_COMPANY.vertical}, ${DEMO_COMPANY.city}, ${DEMO_COMPANY.state},
              ${DEMO_COMPANY.website}, now(), 'silver')
      RETURNING id`;
  }

  const deployed = Boolean(process.env.VERCEL);
  const demoPassword = process.env.DEMO_PASSWORD ?? (deployed ? undefined : "demo1234");
  const adminPassword = process.env.ADMIN_PASSWORD ?? (deployed ? undefined : "admin1234");

  const users = [
    { email: "demo@ridgeline.example", password: demoPassword, role: "admin", companyId: company.id, first: "Maria", last: "Alvarez" },
    { email: "admin@bm.example", password: adminPassword, role: "bm_admin", companyId: null, first: "B&M", last: "Admin" },
  ];
  for (const u of users) {
    if (!u.password) continue;
    await sql`
      INSERT INTO users (company_id, email, password_hash, first_name, last_name, role)
      VALUES (${u.companyId}, ${u.email}, ${await bcrypt.hash(u.password, 10)}, ${u.first}, ${u.last}, ${u.role})
      ON CONFLICT (email) DO NOTHING`;
  }

  let [product] = await sql<{ id: string }[]>`SELECT id FROM products WHERE slug = ${DEMO_PRODUCT.slug}`;
  if (product && DEMO_CONTENT.hero.imageUrl) {
    // Demo databases seeded before the bottle illustration existed get it added, without touching edits.
    const image = sql.json(DEMO_CONTENT.hero.imageUrl);
    await sql`
      UPDATE products SET
        content = CASE WHEN content->'hero' ? 'imageUrl' THEN content ELSE jsonb_set(content, '{hero,imageUrl}', ${image}) END,
        published_content = CASE WHEN published_content->'hero' ? 'imageUrl' THEN published_content
                                 ELSE jsonb_set(published_content, '{hero,imageUrl}', ${image}) END
      WHERE id = ${product.id}`;
  }
  if (product) {
    // Demo databases seeded before the full wine page (tasting notes, memberships, estate, visit info)
    // get the new demo content once. After that, edits made in the portal are left alone.
    const json = sql.json(DEMO_CONTENT);
    await sql`
      UPDATE products SET content = ${json}, published_content = ${json}, published_at = now(), updated_at = now()
      WHERE id = ${product.id}
        AND NOT coalesce(published_content->'sections', '[]'::jsonb) @> '[{"type":"tasting"}]'::jsonb`;
  }
  if (!product) {
    [product] = await sql<{ id: string }[]>`
      INSERT INTO products (company_id, sku, name, description, slug, status, content, published_content, published_at)
      VALUES (${company.id}, ${DEMO_PRODUCT.sku}, ${DEMO_PRODUCT.name}, ${DEMO_PRODUCT.description}, ${DEMO_PRODUCT.slug},
              'published', ${sql.json(DEMO_CONTENT)}, ${sql.json(DEMO_CONTENT)}, now())
      RETURNING id`;

    const [batch] = await sql<{ id: string }[]>`
      INSERT INTO tag_batches (company_id, product_id, tag_type, quantity, label)
      VALUES (${company.id}, ${product.id}, 'standard', 10, 'Starter kit')
      RETURNING id`;
    const codes = Array.from({ length: 10 }, () => randomCode());
    // A fixed, memorable code makes local testing easy: http://localhost:3000/t/DEMO2023
    codes[0] = "DEMO2023";
    for (const code of codes) {
      await sql`INSERT INTO tags (code, batch_id, company_id, product_id) VALUES (${code}, ${batch.id}, ${company.id}, ${product.id})`;
    }

    // 90 days of fake taps with gentle growth, so every dashboard range has a sensible comparison.
    const devices = [
      ["mobile", "ios"],
      ["mobile", "ios"],
      ["mobile", "android"],
      ["tablet", "ios"],
    ];
    const cities = [
      ["US", "CA", "San Francisco"],
      ["US", "CA", "Los Angeles"],
      ["US", "CA", "Napa"],
      ["US", "NY", "New York"],
      ["US", "TX", "Austin"],
      ["US", "IL", "Chicago"],
    ];
    const rows = [];
    for (let day = 90; day >= 0; day--) {
      const trend = 4 + Math.round((90 - day) / 12);
      const count = trend + Math.floor(Math.random() * 6);
      for (let i = 0; i < count; i++) {
        const [deviceType, os] = devices[Math.floor(Math.random() * devices.length)];
        const [country, region, city] = cities[Math.floor(Math.random() * cities.length)];
        rows.push({
          tag_code: codes[Math.floor(Math.random() * codes.length)],
          product_id: product.id,
          company_id: company.id,
          source: Math.random() < 0.75 ? "nfc" : "qr",
          visitor_id: "v" + Math.floor(Math.random() * 400),
          device_type: deviceType,
          os,
          country,
          region,
          city,
          created_at: new Date(Date.now() - day * 86_400_000 - Math.floor(Math.random() * 86_400_000)),
        });
      }
    }
    await sql`INSERT INTO taps ${sql(rows)}`;

    // A few sample sign-ups (example.com addresses, never real people).
    const names = ["Ana", "Ben", "Chloe", "Dev", "Elena", "Frank", "Grace", "Hiro", "Isla", "Jon", "Kemi", "Liam", "Maya", "Noah"];
    const consent = DEMO_CONTENT.optin.consentText;
    for (const [i, name] of names.entries()) {
      const at = new Date(Date.now() - Math.floor(Math.random() * 60) * 86_400_000);
      await sql`
        INSERT INTO optins (product_id, company_id, email, first_name, consent_text, tag_code, visitor_id, created_at)
        VALUES (${product.id}, ${company.id}, ${`${name.toLowerCase()}${i}@example.com`}, ${name}, ${consent},
                ${codes[i % codes.length]}, ${"v" + i}, ${at})`;
    }
  }

  await seedMarketDemos();
  await seedWineryDemo(company.id);
  // Made-up brands never owe page fees (src/lib/page-fees.ts).
  const demoNames = [DEMO_COMPANY.name, ...DEMO_MARKETS.map((d) => d.company.name)];
  await sql`UPDATE companies SET demo = true WHERE name IN ${sql(demoNames)} AND NOT demo`;

  console.log("Seeded demo data. Try http://localhost:3000/t/DEMO2023");
  await sql.end();
}

/**
 * One published demo page per market (retail, cosmetics, electronics), each with one fixed tag code.
 * These made-up brands have no logins, so nobody edits them in the portal: the page is refreshed from
 * src/lib/demo-markets.ts on every deploy.
 */
async function seedMarketDemos() {
  for (const demo of DEMO_MARKETS) {
    const c = demo.company;
    let [company] = await sql<{ id: string }[]>`SELECT id FROM companies WHERE name = ${c.name}`;
    if (!company) {
      [company] = await sql<{ id: string }[]>`
        INSERT INTO companies (name, vertical, city, state, website, verified_at, plan)
        VALUES (${c.name}, ${c.vertical}, ${c.city}, ${c.state}, ${c.website}, now(), 'silver')
        RETURNING id`;
    }
    const json = sql.json(demo.content);
    let [product] = await sql<{ id: string }[]>`SELECT id FROM products WHERE slug = ${demo.product.slug}`;
    if (product) {
      await sql`
        UPDATE products SET content = ${json}, published_content = ${json}, status = 'published', updated_at = now()
        WHERE id = ${product.id}`;
    } else {
      [product] = await sql<{ id: string }[]>`
        INSERT INTO products (company_id, sku, name, description, slug, status, content, published_content, published_at)
        VALUES (${company.id}, ${demo.product.sku}, ${demo.product.name}, ${demo.product.description}, ${demo.product.slug},
                'published', ${json}, ${json}, now())
        RETURNING id`;
    }
    const [tag] = await sql`SELECT code FROM tags WHERE code = ${demo.tagCode}`;
    if (!tag) {
      const [batch] = await sql<{ id: string }[]>`
        INSERT INTO tag_batches (company_id, product_id, tag_type, quantity, label)
        VALUES (${company.id}, ${product.id}, 'standard', 1, 'Demo tag')
        RETURNING id`;
      await sql`INSERT INTO tags (code, batch_id, company_id, product_id) VALUES (${demo.tagCode}, ${batch.id}, ${company.id}, ${product.id})`;
    }
  }
}

/**
 * The website-first wine page (Jens, Nov 16) as a finished, published demo for Ridgeline Cellars, with
 * its own tag (/t/DEMOWINE). It belongs to the demo login, so it's only added once: edits made in the
 * portal are kept. A demo still in an older wine layout (the twelve "enter if applicable" boxes of Nov 16
 * morning), or without the winery's story (Dec 14), is upgraded to the current one once.
 */
async function seedWineryDemo(companyId: string) {
  let [product] = await sql<{ id: string; content: { sections?: Array<{ id: string }> } | null }[]>`
    SELECT id, content FROM products WHERE slug = ${DEMO_WINERY_PRODUCT.slug}`;
  const ids = (product?.content?.sections ?? []).map((s) => s.id);
  // Older layouts, or a demo from before the winery's story, photo wall and visit (Dec 14 2026).
  const outdated = ids.some((id) => OLD_WINERY_IDS.includes(id)) || !WINERY_STORY_IDS.some((id) => ids.includes(id));
  if (product && outdated) {
    const json = sql.json(demoWineryContent());
    await sql`
      UPDATE products SET content = ${json}, published_content = ${json}, vertical = 'wine_spirits', updated_at = now()
      WHERE id = ${product.id}`;
  }
  // A demo that never had a page look chosen moves to the Journal look once (Dec 2026). A look picked
  // in the portal since is kept.
  if (product && !outdated) {
    await sql`
      UPDATE products
      SET content = jsonb_set(content, '{theme,style}', to_jsonb(${DEMO_WINERY_STYLE}::text)),
          published_content = jsonb_set(published_content, '{theme,style}', to_jsonb(${DEMO_WINERY_STYLE}::text)),
          updated_at = now()
      WHERE id = ${product.id} AND content->'theme'->>'style' IS NULL AND published_content ? 'theme'`;
  }
  if (!product) {
    const json = sql.json(demoWineryContent());
    const p = DEMO_WINERY_PRODUCT;
    [product] = await sql<{ id: string; content: null }[]>`
      INSERT INTO products (company_id, sku, name, description, slug, status, content, published_content, published_at, brand_links, vertical)
      VALUES (${companyId}, ${p.sku}, ${p.name}, ${p.description}, ${p.slug}, 'published', ${json}, ${json}, now(), ${["https://example.com/"]}, 'wine_spirits')
      ON CONFLICT (company_id, sku) DO NOTHING
      RETURNING id, NULL::jsonb AS content`;
    if (!product) return;
  }
  const [tag] = await sql`SELECT code FROM tags WHERE code = ${DEMO_WINERY_TAG}`;
  if (!tag) {
    const [batch] = await sql<{ id: string }[]>`
      INSERT INTO tag_batches (company_id, product_id, tag_type, quantity, label)
      VALUES (${companyId}, ${product.id}, 'standard', 1, 'Demo tag')
      RETURNING id`;
    await sql`INSERT INTO tags (code, batch_id, company_id, product_id) VALUES (${DEMO_WINERY_TAG}, ${batch.id}, ${companyId}, ${product.id})`;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

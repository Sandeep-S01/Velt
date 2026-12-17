import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const publicRoutes = [
  { path: '/', name: 'landing' },
  { path: '/login', name: 'login' },
  { path: '/signup', name: 'signup' },
  { path: '/privacy', name: 'privacy policy' },
  { path: '/terms', name: 'terms of service' },
  { path: '/data-retention', name: 'data retention policy' },
  { path: '/support', name: 'support' },
  { path: '/docs', name: 'api documentation' },
];

for (const route of publicRoutes) {
  test(`${route.name} is accessible and fits the viewport`, async ({ page }) => {
    await page.goto(route.path, { waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1').first()).toBeVisible();

    const overflow = await page.evaluate(() => ({
      viewportWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
    }));
    expect(overflow.documentWidth).toBeLessThanOrEqual(overflow.viewportWidth + 1);

    const scan = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    const seriousViolations = scan.violations.filter(
      (violation) => violation.impact === 'serious' || violation.impact === 'critical',
    );

    expect(seriousViolations).toEqual([]);
  });
}

test('login and signup inputs have explicit accessible labels', async ({ page }) => {
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await expect(page.getByLabel('Password')).toBeVisible();

  await page.goto('/signup', { waitUntil: 'domcontentloaded' });
  await expect(page.getByLabel('Full Name')).toBeVisible();
  await expect(page.getByLabel('Email Address')).toBeVisible();
  await expect(page.getByLabel('Password (8+ characters)')).toBeVisible();
  await expect(page.getByLabel('Beta Invite Code')).toBeVisible();
});

test('landing mobile navigation toggle is accessible without ligature icon text', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.material-symbols-outlined')).toHaveCount(0);
  const toggle = page.getByRole('button', { name: /navigation menu/i });
  await expect(toggle).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(toggle).toBeFocused();
});

test('primary CTA navigates to beta invite signup and 320px / 200% zoom reflow cleanly', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const overflow320 = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(overflow320.documentWidth).toBeLessThanOrEqual(overflow320.viewportWidth + 1);

  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  const overflowZoom = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(overflowZoom.documentWidth).toBeLessThanOrEqual(overflowZoom.viewportWidth + 1);

  await page.goto('/privacy', { waitUntil: 'domcontentloaded' });
  const overflowPrivacy = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));
  expect(overflowPrivacy.documentWidth).toBeLessThanOrEqual(overflowPrivacy.viewportWidth + 1);

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: /Redeem beta invite/i }).first().click();
  await expect(page).toHaveURL(/\/signup$/);
});

test('unknown routes render an accessible 404 view and SEO assets exist', async ({ page, request }) => {
  const robotsResp = await request.get('/robots.txt');
  expect(robotsResp.status()).toBe(200);
  expect(await robotsResp.text()).toContain('User-agent:');

  const sitemapResp = await request.get('/sitemap.xml');
  expect(sitemapResp.status()).toBe(200);
  expect(await sitemapResp.text()).toContain('<urlset');

  await page.goto('/nonexistent-route-check', { waitUntil: 'domcontentloaded' });
  expect(new URL(page.url()).pathname).toBe('/nonexistent-route-check');
  await expect(page.getByRole('heading', { name: /page not found/i })).toBeVisible();

  const scan = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  expect(scan.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

test('landing page has genuine product copy, zero idle pulse animations, and FAQ aria-expanded', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });

  await expect(page.locator('.animate-pulse, .animate-ping')).toHaveCount(0);
  await expect(page.getByText(/Aura-Mini/i)).toHaveCount(0);
  await expect(page.getByText('Example merchant dashboard')).toHaveCount(0);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', /Velt/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

  const firstFaq = page.getByRole('button', { name: /What makes Velt different/i });
  await expect(firstFaq).toHaveAttribute('aria-expanded', 'false');
  await firstFaq.click();
  await expect(firstFaq).toHaveAttribute('aria-expanded', 'true');
});

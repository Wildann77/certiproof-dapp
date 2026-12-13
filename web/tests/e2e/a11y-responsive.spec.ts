import { type ChildProcess, spawn } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, test } from '@playwright/test'
import { E2E_ACCOUNTS, resetE2ESnapshotState, stopProcess, waitForHttpReady } from './anvil-setup'
import { installEip6963Wallet, switchMockWalletAccount } from './wallet-mock'

const CURRENT_DIR = path.dirname(fileURLToPath(import.meta.url))
const WEB_DIR = path.resolve(CURRENT_DIR, '../..')
const DIST_ASSETS_DIR = path.join(WEB_DIR, 'dist', 'client', 'assets')
const E2E_PREVIEW_PORT = 15174
const E2E_PREVIEW_URL = `http://127.0.0.1:${E2E_PREVIEW_PORT}`
const E2E_BUILD_MARKER_FILE = path.join(tmpdir(), 'certiproof-e2e-preview-build.json')

const BREAKPOINTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 800 },
  { name: 'wide', width: 1440, height: 900 },
] as const

const WCAG22_AA_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

function makeCertificatePdfBuffer(tag: string): Buffer {
  return Buffer.from(`%PDF-1.4\n% CertiProof A11y Fixture: ${tag}\n%%EOF\n`, 'utf8')
}

async function setThemeMode(page: Page, targetMode: 'dark' | 'light'): Promise<void> {
  const toggle = page.getByTestId('theme-toggle')
  await expect(toggle).toBeVisible()
  const current = await toggle.getAttribute('data-theme')
  if (current !== targetMode) {
    await toggle.click()
  }
  await expect(toggle).toHaveAttribute('data-theme', targetMode)
  if (targetMode === 'dark') {
    await expect(page.locator('html')).toHaveClass(/\bdark\b/)
  } else {
    await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
  }
}

async function assertNoHorizontalOverflow(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }))
  expect(
    metrics.scrollWidth,
    `Horizontal overflow detected at ${contextLabel}: scrollWidth=${metrics.scrollWidth} > innerWidth=${metrics.innerWidth}`,
  ).toBeLessThanOrEqual(metrics.innerWidth)
}

async function runAxeWcag22Audit(page: Page, contextLabel: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(WCAG22_AA_TAGS).analyze()
  const formattedViolations = results.violations.map((v) => ({
    id: v.id,
    impact: v.impact,
    description: v.description,
    targets: v.nodes.map((n) => n.target.join(' ')),
  }))
  expect(
    formattedViolations,
    `WCAG 2.2 AA violations on ${contextLabel}: ${JSON.stringify(formattedViolations, null, 2)}`,
  ).toEqual([])
}

async function assertTouchTargetSize(
  page: Page,
  selector: string,
  minPx: number,
  label: string,
): Promise<void> {
  const locator = page.locator(selector).first()
  await expect(locator, `Missing control for target size check: ${label}`).toBeVisible()
  const box = await locator.boundingBox()
  expect(box, `No bounding box for ${label}`).not.toBeNull()
  if (!box) return
  expect(box.width, `${label} width ${box.width}px < ${minPx}px`).toBeGreaterThanOrEqual(minPx)
  expect(box.height, `${label} height ${box.height}px < ${minPx}px`).toBeGreaterThanOrEqual(minPx)
}

async function assertNewsreaderMaxWeight(page: Page, contextLabel: string): Promise<void> {
  const invalidWeights = await page.evaluate(() => {
    const violations: Array<{ tag: string; text: string; fontWeight: string }> = []
    for (const el of document.querySelectorAll('h1, h2, h3, h4, .font-display')) {
      const style = window.getComputedStyle(el)
      if (!style.fontFamily.toLowerCase().includes('newsreader')) continue
      const weight = Number.parseFloat(style.fontWeight)
      if (Number.isFinite(weight) && weight > 500) {
        violations.push({
          tag: el.tagName,
          text: (el.textContent ?? '').trim().slice(0, 40),
          fontWeight: style.fontWeight,
        })
      }
    }
    return violations
  })
  expect(
    invalidWeights,
    `Newsreader font-weight > 500 on ${contextLabel}: ${JSON.stringify(invalidWeights)}`,
  ).toEqual([])
}

async function assertQrQuietZone(page: Page, contextLabel: string): Promise<void> {
  const quietZone = page.getByTestId('qr-quiet-zone')
  await expect(quietZone).toBeVisible()
  await expect(quietZone.locator('svg')).toBeVisible()

  const styles = await quietZone.evaluate((el) => {
    const cs = window.getComputedStyle(el)
    return {
      backgroundColor: cs.backgroundColor,
      paddingTop: Number.parseFloat(cs.paddingTop),
      paddingRight: Number.parseFloat(cs.paddingRight),
      paddingBottom: Number.parseFloat(cs.paddingBottom),
      paddingLeft: Number.parseFloat(cs.paddingLeft),
    }
  })

  expect(styles.backgroundColor, `QR quiet zone background on ${contextLabel}`).toBe(
    'rgb(255, 255, 255)',
  )
  expect(styles.paddingTop, `QR top quiet zone on ${contextLabel}`).toBeGreaterThanOrEqual(16)
  expect(styles.paddingRight, `QR right quiet zone on ${contextLabel}`).toBeGreaterThanOrEqual(16)
  expect(styles.paddingBottom, `QR bottom quiet zone on ${contextLabel}`).toBeGreaterThanOrEqual(16)
  expect(styles.paddingLeft, `QR left quiet zone on ${contextLabel}`).toBeGreaterThanOrEqual(16)
}

async function runCommand(
  command: string,
  args: readonly string[],
  options: { cwd: string; env: NodeJS.ProcessEnv },
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, [...args], {
      cwd: options.cwd,
      env: options.env,
      stdio: 'pipe',
    })
    let stderr = ''
    child.stderr?.on('data', (chunk: Buffer) => {
      stderr += chunk.toString()
    })
    child.once('error', reject)
    child.once('exit', (code) => {
      if (code === 0) {
        resolve()
      } else {
        reject(new Error(`${command} ${args.join(' ')} exited with ${code}: ${stderr}`))
      }
    })
  })
}

test.describe
  .serial('T035 Accessibility (WCAG 2.2 AA), Responsive Breakpoints & SPA Performance', () => {
    let rpcUrl = ''
    let contractAddress = ''
    let deployBlock = ''

    test.beforeAll(async () => {
      const state = await resetE2ESnapshotState()
      rpcUrl = state.rpcUrl
      contractAddress = state.contractAddress
      deployBlock = state.deployBlock
    })

    test('1. Public / & /verify pass WCAG 2.2 AA (Dark & Light), zero-wallet rule, Newsreader weight & responsive layout', async ({
      page,
    }) => {
      await page.goto('/verify')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      // Zero-wallet negative constraint (DESIGN.md §7)
      await expect(
        page.getByRole('button', { name: /Hubungkan Wallet|Connect Wallet/i }),
      ).toHaveCount(0)

      // Check all 4 breakpoints (DESIGN.md §8)
      for (const bp of BREAKPOINTS) {
        await page.setViewportSize({ width: bp.width, height: bp.height })
        await assertNoHorizontalOverflow(page, `/verify @ ${bp.name} (${bp.width}px)`)

        const sectionNav = page.getByRole('navigation', { name: 'Seksi halaman' })
        if (bp.width < 768) {
          await expect(sectionNav).toBeHidden()
        } else {
          await expect(sectionNav).toBeVisible()
        }

        if (bp.width >= 1440) {
          const mainInnerWidth = await page.evaluate(() => {
            const container = document.querySelector('main > div, main section')
            return container ? container.getBoundingClientRect().width : 0
          })
          expect(mainInnerWidth).toBeLessThanOrEqual(1200)
        }
      }

      // Check 44x44px touch target minimum on primary controls at mobile width
      await page.setViewportSize({ width: 375, height: 812 })
      await assertTouchTargetSize(page, '[data-testid="theme-toggle"]', 44, 'ThemeToggle mobile')
      await assertTouchTargetSize(page, 'a[href="/issuer"]', 44, 'Public header Portal CTA mobile')

      // Trigger a verification result so ProofInspector dark panel is also audited
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.getByRole('tab', { name: 'Certificate ID & Scan QR' }).click()
      await page.locator('#verify-certificate-id').fill('999')
      await page.getByRole('button', { name: 'Periksa Sertifikat' }).click()
      await expect(page.getByTestId('verification-result')).toBeVisible({ timeout: 15_000 })

      // WCAG 2.2 AA in Dark Mode & Light Mode + Newsreader font weight check
      await setThemeMode(page, 'dark')
      await assertNewsreaderMaxWeight(page, '/verify Dark')
      await runAxeWcag22Audit(page, '/verify Dark (with ProofInspector)')

      await setThemeMode(page, 'light')
      await assertNewsreaderMaxWeight(page, '/verify Light')
      await runAxeWcag22Audit(page, '/verify Light (with ProofInspector)')

      // Sanity check root `/` matches Light/Dark audit
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await assertNoHorizontalOverflow(page, '/ @ 1280px')
      await runAxeWcag22Audit(page, '/ Light')
    })

    test('2. Portal /issuer & /admin pass responsive dual-shell invariants, WCAG 2.2 AA (Dark & Light) & QR quiet zone', async ({
      page,
    }) => {
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.owner,
        initialChainId: 31337,
      })

      // Disconnected guard audit on /issuer
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/issuer')
      await expect(page.getByTestId('wallet-guard-disconnected')).toBeVisible()
      await setThemeMode(page, 'dark')
      await runAxeWcag22Audit(page, '/issuer disconnected Dark')
      await setThemeMode(page, 'light')
      await runAxeWcag22Audit(page, '/issuer disconnected Light')

      // Connect as Owner on /admin and grant Owner as Authorized Issuer so we can audit full Issuer & Admin UI
      await page.goto('/admin')
      await page
        .getByTestId('wallet-guard-disconnected')
        .getByRole('button', { name: 'Hubungkan Wallet' })
        .click()

      const issuersPanel = page.getByTestId('admin-issuers-panel')
      await expect(issuersPanel).toBeVisible({ timeout: 15_000 })
      await issuersPanel.locator('input[name="issuerAddress"]').fill(E2E_ACCOUNTS.owner)
      await issuersPanel.getByRole('button', { name: 'Tambah Issuer' }).click()
      await expect(issuersPanel.getByTestId('grant-issuer-success')).toBeVisible({
        timeout: 15_000,
      })

      // Check /admin across all 4 breakpoints + dual-shell invariants
      for (const bp of BREAKPOINTS) {
        await page.setViewportSize({ width: bp.width, height: bp.height })
        await assertNoHorizontalOverflow(page, `/admin @ ${bp.name} (${bp.width}px)`)

        const sidebar = page.locator('aside[aria-label="Sidebar portal"]')
        const drawerTrigger = page.getByRole('button', { name: 'Buka menu navigasi portal' })

        if (bp.width >= 1024) {
          await expect(sidebar).toBeVisible()
          await expect(drawerTrigger).toBeHidden()
          const sidebarBox = await sidebar.boundingBox()
          expect(sidebarBox?.width).toBe(288)
          expect(sidebarBox?.x).toBe(0)

          const mainInnerWidth = await page.evaluate(() => {
            const inner = document.querySelector('main > div')
            return inner ? inner.getBoundingClientRect().width : 0
          })
          expect(mainInnerWidth).toBeLessThanOrEqual(1120)
        } else {
          await expect(sidebar).toBeHidden()
          await expect(drawerTrigger).toBeVisible()
          await assertTouchTargetSize(
            page,
            'button[aria-label="Buka menu navigasi portal"]',
            44,
            `Portal drawer trigger @ ${bp.name}`,
          )
        }
      }

      // WCAG 2.2 AA on /admin tabs (Dark & Light)
      await page.setViewportSize({ width: 1280, height: 800 })
      for (const theme of ['dark', 'light'] as const) {
        await setThemeMode(page, theme)
        await runAxeWcag22Audit(page, `/admin issuers ${theme}`)

        await page.goto('/admin?tab=ownership')
        await expect(page.getByTestId('admin-ownership-panel')).toBeVisible({ timeout: 15_000 })
        await runAxeWcag22Audit(page, `/admin ownership ${theme}`)

        await page.goto('/admin?tab=audit')
        await expect(page.getByTestId('admin-audit-table')).toBeVisible({ timeout: 15_000 })
        await runAxeWcag22Audit(page, `/admin audit ${theme}`)
        await page.goto('/admin')
        await expect(page.getByTestId('admin-issuers-panel')).toBeVisible({ timeout: 15_000 })
      }

      // Switch to /issuer, issue a certificate, audit form + QR quiet zone in Dark & Light
      await switchMockWalletAccount(page, E2E_ACCOUNTS.owner)
      await page.goto('/issuer')
      const form = page.getByTestId('issue-certificate-form')
      await expect(form).toBeVisible({ timeout: 15_000 })

      for (const bp of BREAKPOINTS) {
        await page.setViewportSize({ width: bp.width, height: bp.height })
        await assertNoHorizontalOverflow(page, `/issuer @ ${bp.name} (${bp.width}px)`)
      }

      await page.setViewportSize({ width: 1280, height: 800 })
      await setThemeMode(page, 'dark')
      await runAxeWcag22Audit(page, '/issuer form Dark')
      await setThemeMode(page, 'light')
      await runAxeWcag22Audit(page, '/issuer form Light')

      await form.locator('input[type="file"]').setInputFiles({
        name: 'a11y-cert.pdf',
        mimeType: 'application/pdf',
        buffer: makeCertificatePdfBuffer('a11y-qr-check'),
      })
      await expect(form.getByText('Hash unik — siap didaftarkan')).toBeVisible({ timeout: 15_000 })
      await form.locator('input[name="recipientName"]').fill('Kartini Wijaya')
      await form.locator('input[name="issuerName"]').fill('Institut CertiProof')
      await form.locator('input[name="courseTitle"]').fill('Audit Aksesibilitas WCAG 2.2')
      await form
        .getByLabel(
          /Saya memastikan penerima sertifikat telah diberi tahu dan menyetujui publikasi/i,
        )
        .check()
      await form.getByRole('button', { name: 'Terbitkan Sertifikat On-Chain' }).click()

      const successPanel = page.getByTestId('issue-success-panel')
      await expect(successPanel).toBeVisible({ timeout: 20_000 })

      // QR quiet zone (#ffffff + >=16px padding) & WCAG 2.2 AA in BOTH Dark and Light modes
      await setThemeMode(page, 'dark')
      await assertQrQuietZone(page, 'Issuer success Dark')
      await runAxeWcag22Audit(page, '/issuer success + QR Dark')

      await setThemeMode(page, 'light')
      await assertQrQuietZone(page, 'Issuer success Light')
      await runAxeWcag22Audit(page, '/issuer success + QR Light')

      // Check history table & RevokeCertificateDialog accessibility
      await page.goto('/issuer?tab=history')
      await expect(page.getByTestId('issuer-history-table')).toBeVisible({ timeout: 15_000 })
      await page.getByRole('button', { name: /Cabut/ }).first().click()
      await expect(page.getByTestId('revoke-certificate-dialog')).toBeVisible()
      await runAxeWcag22Audit(page, '/issuer revoke dialog Light')
      await page.keyboard.press('Escape')
      await expect(page.getByTestId('revoke-certificate-dialog')).toBeHidden()
    })

    test('3. Full keyboard navigation, focus restoration, 200% zoom reflow & prefers-reduced-motion', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 1280, height: 800 })
      await page.goto('/verify')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

      // Keyboard-only: Tab to ThemeToggle and activate with Space
      const themeToggle = page.getByTestId('theme-toggle')
      let reachedThemeToggle = false
      for (let i = 0; i < 15; i += 1) {
        await page.keyboard.press('Tab')
        const isFocused = await themeToggle.evaluate((el) => document.activeElement === el)
        if (isFocused) {
          reachedThemeToggle = true
          break
        }
      }
      expect(reachedThemeToggle, 'Should reach ThemeToggle via keyboard Tab').toBe(true)

      // Focus indicator must be visible
      const focusRingStyle = await themeToggle.evaluate((el) => {
        const cs = window.getComputedStyle(el)
        return { outlineStyle: cs.outlineStyle, boxShadow: cs.boxShadow }
      })
      expect(
        focusRingStyle.outlineStyle !== 'none' || focusRingStyle.boxShadow !== 'none',
        'ThemeToggle should display visible focus indicator',
      ).toBe(true)

      await page.keyboard.press('Space')
      await expect(themeToggle).toHaveAttribute('data-theme', 'light')

      // Keyboard-only tab switching using ArrowRight on TabsList
      const fileTab = page.getByRole('tab', { name: 'File Sertifikat' })
      await fileTab.focus()
      await page.keyboard.press('ArrowRight')
      const idTab = page.getByRole('tab', { name: 'Certificate ID & Scan QR' })
      await expect(idTab).toBeFocused()
      await expect(idTab).toHaveAttribute('aria-selected', 'true')

      // Submit via Enter on #verify-certificate-id
      const idInput = page.locator('#verify-certificate-id')
      await idInput.focus()
      await page.keyboard.type('999')
      await page.keyboard.press('Enter')
      await expect(page.getByTestId('verification-result')).toBeVisible({ timeout: 15_000 })

      // Mobile Sheet drawer keyboard focus & Escape focus restoration (requires connected authorized wallet per T037)
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.owner,
        initialChainId: 31337,
      })
      await page.setViewportSize({ width: 375, height: 812 })
      await page.goto('/issuer')
      const connectBtn = page
        .getByTestId('wallet-guard-disconnected')
        .getByRole('button', { name: 'Hubungkan Wallet' })
      await connectBtn.click()
      const drawerTrigger = page.getByRole('button', { name: 'Buka menu navigasi portal' })
      await expect(drawerTrigger).toBeVisible({ timeout: 15_000 })
      await drawerTrigger.focus()
      await page.keyboard.press('Enter')
      const drawerDialog = page.getByRole('dialog')
      await expect(drawerDialog).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(drawerDialog).toBeHidden()
      await expect(drawerTrigger).toBeFocused()

      // WCAG 1.4.10 Reflow (320px = 400% zoom on 1280px, 640px = 200% zoom on 1280px) & 1.4.4 200% text scaling
      await page.setViewportSize({ width: 320, height: 568 })
      await page.goto('/verify')
      await assertNoHorizontalOverflow(page, '/verify @ 320px (WCAG 1.4.10 reflow)')

      await page.setViewportSize({ width: 640, height: 400 })
      await assertNoHorizontalOverflow(page, '/verify @ 640px (200% zoom reflow)')
      await expect(page.getByRole('tab', { name: 'File Sertifikat' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Certificate ID & Scan QR' })).toBeVisible()

      await page.setViewportSize({ width: 1280, height: 800 })
      await page.addStyleTag({ content: 'html { font-size: 200% !important; }' })
      await assertNoHorizontalOverflow(page, '/verify @ 1280px + 200% root font scaling')

      // prefers-reduced-motion: reduce
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('/verify')
      await page.getByRole('tab', { name: 'Certificate ID & Scan QR' }).click()
      await page.locator('#verify-certificate-id').fill('999')
      await page.getByRole('button', { name: 'Periksa Sertifikat' }).click()
      const resultCard = page.getByTestId('verification-result')
      await expect(resultCard).toBeVisible({ timeout: 15_000 })

      const motionDurations = await page.evaluate(() => {
        const resultEl = document.querySelector('[data-testid="verification-result"]')
        const toggleEl = document.querySelector('[data-testid="theme-toggle"]')
        return {
          resultAnimationDuration: resultEl
            ? window.getComputedStyle(resultEl).animationDuration
            : '0s',
          toggleTransitionDuration: toggleEl
            ? window.getComputedStyle(toggleEl).transitionDuration
            : '0s',
        }
      })
      const parseSeconds = (raw: string): number => {
        if (raw.endsWith('ms')) return Number.parseFloat(raw) / 1000
        return Number.parseFloat(raw)
      }
      expect(parseSeconds(motionDurations.resultAnimationDuration)).toBeLessThanOrEqual(0.001)
      expect(parseSeconds(motionDurations.toggleTransitionDuration)).toBeLessThanOrEqual(0.001)
    })

    test('4. Production bundle meets chunk limits, lazy route split & CWV targets (LCP <= 2.5s, CLS <= 0.1, INP <= 100ms)', async ({
      page,
    }) => {
      // Build production SPA with Anvil E2E env if missing or stale for this proxy deployment
      let needsBuild = true
      if (existsSync(E2E_BUILD_MARKER_FILE) && existsSync(DIST_ASSETS_DIR)) {
        try {
          const marker = JSON.parse(readFileSync(E2E_BUILD_MARKER_FILE, 'utf8')) as {
            contractAddress?: string
            deployBlock?: string
            rpcUrl?: string
          }
          const hasBundledRuntimeEnv = readdirSync(DIST_ASSETS_DIR)
            .filter((name) => name.endsWith('.js'))
            .some((name) => {
              const body = readFileSync(path.join(DIST_ASSETS_DIR, name), 'utf8')
              return (
                body.toLowerCase().includes(contractAddress.toLowerCase()) && body.includes(rpcUrl)
              )
            })
          if (
            marker.contractAddress === contractAddress &&
            marker.deployBlock === deployBlock &&
            marker.rpcUrl === rpcUrl &&
            hasBundledRuntimeEnv
          ) {
            needsBuild = false
          }
        } catch {
          needsBuild = true
        }
      }

      if (needsBuild) {
        await runCommand('bun', ['run', 'build'], {
          cwd: WEB_DIR,
          env: {
            ...process.env,
            VITE_CHAIN_ID: '31337',
            VITE_RPC_URL: rpcUrl,
            VITE_CONTRACT_ADDRESS: contractAddress,
            VITE_DEPLOY_BLOCK: deployBlock,
            VITE_EXPLORER_URL: '',
            VITE_LOG_CHUNK_SIZE: '',
          },
        })
        writeFileSync(
          E2E_BUILD_MARKER_FILE,
          JSON.stringify({ contractAddress, deployBlock, rpcUrl }),
          'utf8',
        )
      }

      // Verify static Vite 8 Rolldown chunk splitting & <= 500 kB chunk budget
      const jsAssets = readdirSync(DIST_ASSETS_DIR).filter((name) => name.endsWith('.js'))
      expect(jsAssets.some((name) => name.startsWith('react-vendor-'))).toBe(true)
      expect(jsAssets.some((name) => name.startsWith('web3-vendor-'))).toBe(true)
      expect(jsAssets.some((name) => name.startsWith('issuer.lazy-'))).toBe(true)
      expect(jsAssets.some((name) => name.startsWith('admin.lazy-'))).toBe(true)

      for (const fileName of jsAssets) {
        const sizeBytes = statSync(path.join(DIST_ASSETS_DIR, fileName)).size
        expect(
          sizeBytes,
          `Chunk ${fileName} exceeds 500 kB budget (${(sizeBytes / 1024).toFixed(1)} kB)`,
        ).toBeLessThanOrEqual(500 * 1024)
      }

      let previewProc: ChildProcess | null = null
      try {
        previewProc = spawn(
          'bunx',
          [
            'vite',
            'preview',
            '--host',
            '127.0.0.1',
            '--port',
            String(E2E_PREVIEW_PORT),
            '--strictPort',
          ],
          { cwd: WEB_DIR, stdio: 'pipe' },
        )
        await waitForHttpReady(`${E2E_PREVIEW_URL}/verify`)

        const loadedJsUrls: string[] = []
        page.on('response', (res) => {
          const url = res.url()
          if (url.endsWith('.js')) loadedJsUrls.push(url)
        })

        await page.addInitScript(() => {
          const win = window as Window & {
            __cwv?: {
              lcp: number
              cls: number
              maxInteractionMs: number
            }
          }
          win.__cwv = { lcp: 0, cls: 0, maxInteractionMs: 0 }

          new PerformanceObserver((list) => {
            const entries = list.getEntries()
            const last = entries[entries.length - 1]
            if (last && win.__cwv) {
              win.__cwv.lcp = last.startTime
            }
          }).observe({ type: 'largest-contentful-paint', buffered: true })

          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const shift = entry as PerformanceEntry & {
                value?: number
                hadRecentInput?: boolean
              }
              if (!shift.hadRecentInput && win.__cwv) {
                win.__cwv.cls += shift.value ?? 0
              }
            }
          }).observe({ type: 'layout-shift', buffered: true })

          new PerformanceObserver((list) => {
            for (const entry of list.getEntries()) {
              const eventEntry = entry as PerformanceEntry & { interactionId?: number }
              if (
                (eventEntry.interactionId ?? 0) > 0 &&
                win.__cwv &&
                entry.duration > win.__cwv.maxInteractionMs
              ) {
                win.__cwv.maxInteractionMs = entry.duration
              }
            }
          }).observe({
            type: 'event',
            buffered: true,
            durationThreshold: 16,
          } as PerformanceObserverInit)
        })

        await page.setViewportSize({ width: 1280, height: 800 })
        await page.goto(`${E2E_PREVIEW_URL}/verify`, { waitUntil: 'networkidle' })
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible()

        // Public /verify must NOT eagerly load lazy portal chunks
        expect(loadedJsUrls.some((url) => url.includes('issuer.lazy'))).toBe(false)
        expect(loadedJsUrls.some((url) => url.includes('admin.lazy'))).toBe(false)

        // Interact with tabs & submit verify to measure CLS and real browser INP (event duration)
        await page.getByRole('tab', { name: 'Certificate ID & Scan QR' }).click()
        await page.getByTestId('theme-toggle').click()

        await page.locator('#verify-certificate-id').fill('999')
        await page.getByRole('button', { name: 'Periksa Sertifikat' }).click()
        await expect(page.getByTestId('verification-result')).toBeVisible({ timeout: 15_000 })

        // Allow observers to flush one frame
        await page.waitForTimeout(150)

        const cwv = await page.evaluate(() => {
          const win = window as Window & {
            __cwv?: { lcp: number; cls: number; maxInteractionMs: number }
          }
          return win.__cwv ?? { lcp: -1, cls: -1, maxInteractionMs: -1 }
        })

        expect(cwv.lcp, `LCP ${cwv.lcp}ms > 2500ms`).toBeGreaterThan(0)
        expect(cwv.lcp, `LCP ${cwv.lcp}ms > 2500ms`).toBeLessThanOrEqual(2500)
        expect(cwv.cls, `CLS ${cwv.cls} > 0.1`).toBeLessThanOrEqual(0.1)
        expect(
          cwv.maxInteractionMs,
          'Expected real user interactions to be measured',
        ).toBeGreaterThan(0)
        expect(
          cwv.maxInteractionMs,
          `INP max interaction duration ${cwv.maxInteractionMs}ms > 100ms`,
        ).toBeLessThanOrEqual(100)

        // Navigating to /issuer dynamically loads the lazy portal chunk
        await page.goto(`${E2E_PREVIEW_URL}/issuer`, { waitUntil: 'networkidle' })
        await expect(page.getByTestId('wallet-guard-disconnected')).toBeVisible()
        expect(loadedJsUrls.some((url) => url.includes('issuer.lazy'))).toBe(true)
      } finally {
        await stopProcess(previewProc)
      }
    })
  })

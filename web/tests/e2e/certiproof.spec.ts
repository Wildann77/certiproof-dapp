import { expect, type Page, test } from '@playwright/test'
import { advanceAnvilTime, E2E_ACCOUNTS, resetE2ESnapshotState } from './anvil-setup'
import {
  installEip6963Wallet,
  setMockWalletRejectNextTx,
  switchMockWalletAccount,
} from './wallet-mock'

function makeCertificatePdfBuffer(tag: string): Buffer {
  return Buffer.from(`%PDF-1.4\n% CertiProof E2E Fixture: ${tag}\n%%EOF\n`, 'utf8')
}

function getTomorrowLocalDateInfo(): {
  readonly isoDate: string
  readonly endOfDaySeconds: number
} {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000)
  const year = tomorrow.getFullYear()
  const month = tomorrow.getMonth() + 1
  const day = tomorrow.getDate()
  const isoDate = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
  const endOfDaySeconds = Math.floor(new Date(year, month - 1, day, 23, 59, 59, 0).getTime() / 1000)
  return { isoDate, endOfDaySeconds }
}

function isMobileViewport(page: Page): boolean {
  return (page.viewportSize()?.width ?? 1280) < 768
}

async function connectWalletViaGuard(page: Page): Promise<void> {
  const disconnectedGuard = page.getByTestId('wallet-guard-disconnected')
  await expect(disconnectedGuard).toBeVisible()
  await disconnectedGuard.getByRole('button', { name: 'Hubungkan Wallet' }).click()
}

async function openHistoryRowAndRevoke(
  page: Page,
  certificateId: string,
  reason: string,
): Promise<void> {
  const rowSelector = isMobileViewport(page)
    ? `history-card-${certificateId}`
    : `history-row-${certificateId}`
  const container = page.getByTestId(rowSelector)
  await expect(container).toBeVisible({ timeout: 15_000 })
  const revokeButton = container.getByRole('button', { name: /Cabut/ })
  await revokeButton.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await revokeButton.click()

  const dialog = page.getByTestId('revoke-certificate-dialog')
  await expect(dialog).toBeVisible()
  await dialog.locator('input[name="revocationReason"]').fill(reason)
  const confirmButton = dialog.getByRole('button', { name: 'Cabut Sertifikat Permanen' })
  await confirmButton.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await confirmButton.click()

  await expect(dialog.getByTestId('revoke-success-state')).toBeVisible({ timeout: 15_000 })
  const closeButton = dialog
    .getByTestId('revoke-success-state')
    .getByRole('button', { name: 'Tutup', exact: true })
  await closeButton.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await closeButton.click()
  await expect(dialog).toBeHidden()
}

async function issueCertificateViaUi(
  page: Page,
  params: {
    readonly fileName: string
    readonly fileBuffer: Buffer
    readonly recipientName: string
    readonly issuerName: string
    readonly courseTitle: string
    readonly expirationIsoDate?: string
  },
): Promise<string> {
  const form = page.getByTestId('issue-certificate-form')
  await expect(form).toBeVisible()

  await form.locator('input[type="file"]').setInputFiles({
    name: params.fileName,
    mimeType: 'application/pdf',
    buffer: params.fileBuffer,
  })

  await expect(form.getByTestId('issue-hash-preview')).toBeVisible()
  await expect(form.getByText('Hash unik — siap didaftarkan')).toBeVisible({ timeout: 15_000 })

  await form.locator('input[name="recipientName"]').fill(params.recipientName)
  await form.locator('input[name="issuerName"]').fill(params.issuerName)
  await form.locator('input[name="courseTitle"]').fill(params.courseTitle)

  if (params.expirationIsoDate) {
    await form.getByLabel('Tetapkan tanggal kedaluwarsa (opsional)').check()
    await form.locator('input[name="expirationDate"]').fill(params.expirationIsoDate)
  }

  await form
    .getByLabel(/Saya memastikan penerima sertifikat telah diberi tahu dan menyetujui publikasi/i)
    .check()

  const submitButton = form.getByRole('button', { name: 'Terbitkan Sertifikat On-Chain' })
  await submitButton.evaluate((el) => el.scrollIntoView({ behavior: 'instant', block: 'center' }))
  await submitButton.click()

  const successPanel = page.getByTestId('issue-success-panel')
  await expect(successPanel).toBeVisible({ timeout: 20_000 })
  await expect(successPanel.getByTestId('qr-quiet-zone')).toBeVisible()
  await expect(successPanel.getByTestId('qr-quiet-zone').locator('svg')).toBeVisible()

  const idBadgeText = await successPanel.getByText(/Certificate ID #\d+/).textContent()
  const match = idBadgeText?.match(/#(\d+)/)
  if (!match?.[1]) {
    throw new Error(`Unable to extract Certificate ID from badge text: "${idBadgeText ?? ''}"`)
  }
  return match[1]
}

test.describe
  .serial('CertiProof DApp End-to-End Flow (Anvil 31337)', () => {
    const certOneFile = makeCertificatePdfBuffer('certificate-001-original')
    const certOneModifiedFile = makeCertificatePdfBuffer('certificate-001-tampered')
    const certTwoFile = makeCertificatePdfBuffer('certificate-002-expiring')
    const certThreeFile = makeCertificatePdfBuffer('certificate-003-immutable')

    let rpcUrl = ''
    let certOneId = ''
    let certTwoId = ''
    let certThreeId = ''
    let certTwoExpirySeconds = 0

    test.beforeAll(async () => {
      const state = await resetE2ESnapshotState()
      rpcUrl = state.rpcUrl
    })

    test('1. Public verification works without Wallet and returns NOT_FOUND for unknown ID', async ({
      page,
    }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      await expect(page.getByText('Tanpa akun · Tanpa Wallet · Read-only')).toBeVisible()

      await page.getByRole('tab', { name: 'Certificate ID & Scan QR' }).click()
      await page.locator('#verify-certificate-id').fill('999')
      await page.getByRole('button', { name: 'Periksa Sertifikat' }).click()

      const result = page.getByTestId('verification-result')
      await expect(result).toBeVisible({ timeout: 15_000 })
      await expect(result).toHaveAttribute('data-status', 'NOT_FOUND')
      await expect(result).toHaveAttribute('data-mode', 'id')
      await expect(
        result.getByText('Certificate ID #999 belum terdaftar pada kontrak aktif.'),
      ).toBeVisible()
    })

    test('2. Guards block unauthorized wallets, Owner non-Issuer on /issuer, and allow switching from wrong network', async ({
      page,
    }) => {
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.guest,
        initialChainId: 11155111,
        targetChainId: 31337,
      })

      // Wrong network guard -> switch network to Anvil (31337)
      await page.goto('/admin')
      await connectWalletViaGuard(page)

      const wrongChainGuard = page.getByTestId('wallet-guard-wrong-chain')
      await expect(wrongChainGuard).toBeVisible()
      await wrongChainGuard.getByRole('button', { name: 'Pindah Jaringan' }).click()

      // Guest is unauthorized on /admin
      const unauthorizedAdmin = page.getByTestId('wallet-guard-unauthorized')
      await expect(unauthorizedAdmin).toBeVisible({ timeout: 15_000 })
      await expect(unauthorizedAdmin.getByText('Akses Portal Tidak Diizinkan')).toBeVisible()

      // Guest is also unauthorized on /issuer (session persists across navigation)
      await page.goto('/issuer')
      await expect(page.getByTestId('wallet-guard-unauthorized')).toBeVisible({ timeout: 15_000 })

      // Owner who is NOT granted Issuer yet sees explicit Owner-not-Issuer guidance on /issuer
      await switchMockWalletAccount(page, E2E_ACCOUNTS.owner)
      await expect(page.getByText('Owner Belum Terdaftar sebagai Authorized Issuer')).toBeVisible({
        timeout: 15_000,
      })
    })

    test('3. TX rejection (4001) surfaces recoverable warning, then Owner grants Authorized Issuer on /admin', async ({
      page,
    }) => {
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.owner,
        initialChainId: 31337,
      })

      await page.goto('/admin')
      await connectWalletViaGuard(page)

      const issuersPanel = page.getByTestId('admin-issuers-panel')
      await expect(issuersPanel).toBeVisible({ timeout: 15_000 })

      // Simulate user rejecting TX in Wallet (EIP-1193 code 4001)
      await setMockWalletRejectNextTx(page, true)
      await issuersPanel.locator('input[name="issuerAddress"]').fill(E2E_ACCOUNTS.issuer)
      await issuersPanel.getByRole('button', { name: 'Tambah Issuer' }).click()

      const rejectedBanner = issuersPanel.locator('[data-error-code="USER_REJECTED"]')
      await expect(rejectedBanner).toBeVisible({ timeout: 15_000 })
      await expect(
        rejectedBanner.getByText('Transaksi atau permintaan jaringan dibatalkan melalui Wallet.'),
      ).toBeVisible()

      // Retry TX and approve
      await rejectedBanner.getByRole('button', { name: 'Coba Lagi' }).click()

      await expect(issuersPanel.getByTestId('grant-issuer-success')).toBeVisible({
        timeout: 15_000,
      })
      await expect(
        issuersPanel.getByTestId(`active-issuer-${E2E_ACCOUNTS.issuer.toLowerCase()}`),
      ).toBeVisible({ timeout: 15_000 })
      await expect(
        issuersPanel.getByTestId(`issuer-log-granted-${E2E_ACCOUNTS.issuer.toLowerCase()}`),
      ).toBeVisible()
    })

    test('4. Authorized Issuer issues certificates, blocks duplicate hash pre-check, and public verifies VALID & NOT_FOUND without Wallet', async ({
      page,
      context,
    }) => {
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.issuer,
        initialChainId: 31337,
      })

      await page.goto('/issuer')
      await connectWalletViaGuard(page)

      // Issue Certificate #1 (no expiration)
      certOneId = await issueCertificateViaUi(page, {
        fileName: 'cert-001.pdf',
        fileBuffer: certOneFile,
        recipientName: 'Siti Rahmawati',
        issuerName: 'Akademi Kriptografi Nusantara',
        courseTitle: 'Bootcamp Smart Contract Security 2026',
      })

      // Duplicate hash pre-check blocks submitting the same file again
      await page.getByRole('button', { name: 'Terbitkan Sertifikat Lain' }).click()
      const form = page.getByTestId('issue-certificate-form')
      await form.locator('input[type="file"]').setInputFiles({
        name: 'cert-001-copy.pdf',
        mimeType: 'application/pdf',
        buffer: certOneFile,
      })
      await expect(form.getByText('Hash sudah terdaftar')).toBeVisible({ timeout: 15_000 })
      await expect(
        form.getByRole('button', { name: 'Terbitkan Sertifikat On-Chain' }),
      ).toBeDisabled()

      // Issue Certificate #2 (with expiration date = tomorrow)
      const tomorrow = getTomorrowLocalDateInfo()
      certTwoExpirySeconds = tomorrow.endOfDaySeconds
      await form.getByRole('button', { name: 'Reset Formulir' }).click()
      certTwoId = await issueCertificateViaUi(page, {
        fileName: 'cert-002.pdf',
        fileBuffer: certTwoFile,
        recipientName: 'Budi Santoso',
        issuerName: 'Akademi Kriptografi Nusantara',
        courseTitle: 'Audit UUPS Proxy & ERC-7201',
        expirationIsoDate: tomorrow.isoDate,
      })

      // Issue Certificate #3 (no expiration, kept unrevoked to test Issuer revocation invariance)
      await page.getByRole('button', { name: 'Terbitkan Sertifikat Lain' }).click()
      certThreeId = await issueCertificateViaUi(page, {
        fileName: 'cert-003.pdf',
        fileBuffer: certThreeFile,
        recipientName: 'Dewi Lestari',
        issuerName: 'Akademi Kriptografi Nusantara',
        courseTitle: 'Kriptografi Terapan & Hash SHA-256',
      })

      // Zero-Wallet public verification in a clean page without EIP-6963 provider
      const publicPage = await context.newPage()
      await publicPage.goto(`/verify?id=${certOneId}`)

      const idResult = publicPage.getByTestId('verification-result')
      await expect(idResult).toBeVisible({ timeout: 15_000 })
      await expect(idResult).toHaveAttribute('data-status', 'VALID')
      await expect(idResult).toHaveAttribute('data-mode', 'id')
      await expect(idResult.getByText('Siti Rahmawati')).toBeVisible()
      await expect(idResult.getByText(/tidak memvalidasi kecocokan byte file fisik/i)).toBeVisible()

      // Optional on-demand TX proof lookup via getLogs
      await idResult.getByRole('button', { name: /Cari Bukti TX/ }).click()
      await expect(idResult.getByText('TRANSACTION HASH')).toBeVisible({ timeout: 15_000 })

      // Verify original file via File Sertifikat tab -> VALID
      await publicPage.getByRole('tab', { name: 'File Sertifikat' }).click()
      await publicPage.locator('#verify-file-input').setInputFiles({
        name: 'cert-001.pdf',
        mimeType: 'application/pdf',
        buffer: certOneFile,
      })

      const fileValidResult = publicPage.getByTestId('verification-result')
      await expect(fileValidResult).toBeVisible({ timeout: 15_000 })
      await expect(fileValidResult).toHaveAttribute('data-status', 'VALID')
      await expect(fileValidResult).toHaveAttribute('data-mode', 'file')
      await expect(
        fileValidResult.getByText(/Hash SHA-256 file Anda identik byte-demi-byte/i),
      ).toBeVisible()

      // Verify modified file (bytes altered) -> NOT_FOUND
      await publicPage.getByRole('button', { name: 'Hapus file terpilih' }).click()
      await publicPage.locator('#verify-file-input').setInputFiles({
        name: 'cert-001-tampered.pdf',
        mimeType: 'application/pdf',
        buffer: certOneModifiedFile,
      })

      const fileTamperedResult = publicPage.getByTestId('verification-result')
      await expect(fileTamperedResult).toBeVisible({ timeout: 15_000 })
      await expect(fileTamperedResult).toHaveAttribute('data-status', 'NOT_FOUND')
      await expect(fileTamperedResult).toHaveAttribute('data-mode', 'file')
      await publicPage.close()
    })

    test('5. Time-advanced certificate becomes EXPIRED, Issuer revokes cert #1, and Owner revokes cert #2 cross-issuer', async ({
      page,
      context,
    }) => {
      // Advance Anvil time past cert #2 expiration -> verify EXPIRED without Wallet
      await advanceAnvilTime(rpcUrl, certTwoExpirySeconds + 120)

      const publicPage = await context.newPage()
      await publicPage.goto(`/verify?id=${certTwoId}`)
      const expiredResult = publicPage.getByTestId('verification-result')
      await expect(expiredResult).toBeVisible({ timeout: 15_000 })
      await expect(expiredResult).toHaveAttribute('data-status', 'EXPIRED')
      await expect(expiredResult.getByText(/masa berlakunya telah berakhir/i)).toBeVisible()
      await publicPage.close()

      // Issuer revokes Certificate #1 via /issuer?tab=history
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.issuer,
        initialChainId: 31337,
      })
      await page.goto('/issuer?tab=history')
      await connectWalletViaGuard(page)
      await expect(page.getByTestId('issuer-history-table')).toBeVisible({ timeout: 15_000 })

      const issuerRevokeReason = 'Kesalahan input ejaan nama peserta pada batch 2026'
      await openHistoryRowAndRevoke(page, certOneId, issuerRevokeReason)

      // Verify Certificate #1 is now REVOKED with reason (both by ID and by original file)
      const verifyRevokedPage = await context.newPage()
      await verifyRevokedPage.goto(`/verify?id=${certOneId}`)
      const revokedById = verifyRevokedPage.getByTestId('verification-result')
      await expect(revokedById).toBeVisible({ timeout: 15_000 })
      await expect(revokedById).toHaveAttribute('data-status', 'REVOKED')
      await expect(revokedById.getByText(issuerRevokeReason)).toBeVisible()

      await verifyRevokedPage.getByRole('tab', { name: 'File Sertifikat' }).click()
      await verifyRevokedPage.locator('#verify-file-input').setInputFiles({
        name: 'cert-001.pdf',
        mimeType: 'application/pdf',
        buffer: certOneFile,
      })
      const revokedByFile = verifyRevokedPage.getByTestId('verification-result')
      await expect(revokedByFile).toHaveAttribute('data-status', 'REVOKED', { timeout: 15_000 })
      await expect(revokedByFile.getByText(issuerRevokeReason)).toBeVisible()
      await verifyRevokedPage.close()

      // Owner revokes expired Certificate #2 cross-issuer on /admin?tab=audit (REVOKED > EXPIRED priority)
      await switchMockWalletAccount(page, E2E_ACCOUNTS.owner)
      await page.goto('/admin?tab=audit')
      await expect(page.getByTestId('admin-audit-table')).toBeVisible({ timeout: 15_000 })

      const adminRevokeReason = 'Pencabutan administratif lintas Issuer oleh Super Admin'
      await openHistoryRowAndRevoke(page, certTwoId, adminRevokeReason)

      const verifyOverridePage = await context.newPage()
      await verifyOverridePage.goto(`/verify?id=${certTwoId}`)
      const overrideResult = verifyOverridePage.getByTestId('verification-result')
      await expect(overrideResult).toHaveAttribute('data-status', 'REVOKED', { timeout: 15_000 })
      await expect(overrideResult.getByText(adminRevokeReason)).toBeVisible()
      await verifyOverridePage.close()
    })

    test('6. Revoking Issuer blocks new /issuer access while older certificate remains VALID, and RPC error recovers on retry', async ({
      page,
      context,
    }) => {
      await installEip6963Wallet(page, {
        rpcUrl,
        initialAccount: E2E_ACCOUNTS.owner,
        initialChainId: 31337,
      })

      await page.goto('/admin')
      await connectWalletViaGuard(page)

      const issuerCard = page.getByTestId(`active-issuer-${E2E_ACCOUNTS.issuer.toLowerCase()}`)
      await expect(issuerCard).toBeVisible({ timeout: 15_000 })
      await issuerCard.getByRole('button', { name: 'Cabut Akses' }).click()

      const revokeIssuerDialog = page.getByTestId('revoke-issuer-dialog')
      await expect(revokeIssuerDialog).toBeVisible()
      await revokeIssuerDialog.getByRole('button', { name: 'Konfirmasi Cabut Issuer' }).click()
      await expect(page.getByTestId('revoke-issuer-success')).toBeVisible({ timeout: 15_000 })
      await expect(
        page.getByTestId(`issuer-log-revoked-${E2E_ACCOUNTS.issuer.toLowerCase()}`),
      ).toBeVisible()

      // Revoked Issuer is now blocked from /issuer
      await switchMockWalletAccount(page, E2E_ACCOUNTS.issuer)
      await page.goto('/issuer')
      await expect(page.getByTestId('wallet-guard-unauthorized')).toBeVisible({ timeout: 15_000 })

      // Existing non-revoked Certificate #3 from revoked Issuer remains VALID
      const publicPage = await context.newPage()
      await publicPage.goto(`/verify?id=${certThreeId}`)
      const validLegacy = publicPage.getByTestId('verification-result')
      await expect(validLegacy).toBeVisible({ timeout: 15_000 })
      await expect(validLegacy).toHaveAttribute('data-status', 'VALID')
      await expect(validLegacy.getByText('Dewi Lestari')).toBeVisible()
      await publicPage.close()

      // RPC network error handling + recovery on retry
      const rpcFailurePage = await context.newPage()
      let failRpc = true
      await rpcFailurePage.route(`${rpcUrl}/**`, async (route) => {
        if (failRpc) {
          await route.abort('connectionrefused')
          return
        }
        await route.continue()
      })
      await rpcFailurePage.route(rpcUrl, async (route) => {
        if (failRpc) {
          await route.abort('connectionrefused')
          return
        }
        await route.continue()
      })

      await rpcFailurePage.goto(`/verify?id=${certThreeId}`)
      const rpcBanner = rpcFailurePage.locator('[data-error-code="RPC_NETWORK_ERROR"]')
      await expect(rpcBanner).toBeVisible({ timeout: 15_000 })

      failRpc = false
      await rpcBanner.getByRole('button', { name: 'Coba Lagi' }).click()
      const recoveredResult = rpcFailurePage.getByTestId('verification-result')
      await expect(recoveredResult).toBeVisible({ timeout: 15_000 })
      await expect(recoveredResult).toHaveAttribute('data-status', 'VALID')
      await rpcFailurePage.close()
    })
  })
